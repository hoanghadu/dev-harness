// codex-evidence.sh state   [--repo DIR]                        fingerprint of the code (64 hex digits)
// codex-evidence.sh request PURPOSE [SCOPE] [ROUND] [--notes] [--repo DIR]   new request ID, the files to review and the check command
// codex-evidence.sh check   PURPOSE ID [SCOPE] [--at COMMIT [--staged VERSION]...] [--repo DIR] [--job JOB] [--outside FILE]... [--known-issue REASON]
// PURPOSE is plan, code, repair or consult. SCOPE is only for code and repair, and must be the same in both commands:
//   --base COMMIT           compare with the point where this branch left COMMIT (default: HEAD)
//   --skip "FILE=KIND: why" leave a changed file out. KIND: generated, vendored, unrelated, immaterial. FILE is a name as the
//                           request lists it, or FOLDER/ for everything below that Git path
// ROUND is only for repair: --after ID names the review whose findings were repaired (with --job JOB if several jobs answer it).
//   --owner-allows "WORDS"  one more round than the limit, because the owner said so
// --notes reads the author's part of the request from standard input and writes the complete request to a private file in the
// temporary folder. check removes that file once the job is finished, and leaves the counts it found for the next request --after.
// --at names the commit that was checked out at the request. If the reviewed content has been committed since, it still counts.
// --staged names a staged version that check could not work out again. request prints both.
// Run check in the folder the review was sent from and use --repo when the reviewed code is elsewhere.
// --outside says that a file this script does not read is no part of the task. --known-issue says why open
// LIMITED findings are left (--defer-p2 before 1.2.0, still accepted). Exit code 0 means the evidence holds, 1 that it does not.
import { execFileSync, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PURPOSES = ["plan", "code", "repair", "consult"];
const VERDICTS = ["PASS", "PASS_WITH_MINOR_NOTES", "CHANGES_REQUIRED", "BLOCK", "INCONCLUSIVE"];
// Never opened, and listed as not covered. A change is noticed only by size, time and mode, where those can be read.
const SENSITIVE = /(^|\/)(\.env(\..*)?|[^/]*\.env|[^/]*\.(pem|key|p12|pfx)|id_(rsa|dsa|ecdsa|ed25519)|[^/]*credentials[^/]*\.json|secrets?\.ya?ml|\.npmrc|\.netrc|\.git-credentials)$|(^|\/)\.secrets(\/|$)/i;

class Problem extends Error {}
const fail = (message) => { throw new Problem(message); };
const sha256 = (data) => createHash("sha256").update(data).digest("hex");

// ---------------------------------------------------------------- fingerprint

const gitEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
Object.assign(gitEnv, { GIT_OPTIONAL_LOCKS: "0", LC_ALL: "C" });
function git(cwd, args, allowed = [0]) {
  const r = spawnSync("git", ["--no-pager", "-c", "core.fsmonitor=false", "-c", "core.untrackedCache=false", "-c", "core.hooksPath=/dev/null", ...args],
    { cwd, env: gitEnv, maxBuffer: 1 << 30, encoding: "latin1" });
  if (r.error || !allowed.includes(r.status)) fail(`git ${args[0]} failed: ${(r.error?.message ?? r.stderr).trim().split("\n")[0]}`);
  return r;
}
// Paths are kept as raw bytes (latin1 strings), so any file name survives.
const bytes = (p) => Buffer.from(p, "latin1");
const show = (p) => bytes(p).toString("utf8");
// The name used in every list and option. Unusual names are quoted byte by byte, so two files never share one. So are names that could
// pass for the "Files read:" heading or for a version of a file, such as ":a.js" (staged) and "HEAD:a.js" (committed).
function label(p) {
  const text = show(p);
  if (Buffer.from(text).equals(bytes(p)) && !/[\x00-\x1f\x7f"\\]|^\s|\s$|^(HEAD)?:/.test(text) && !FILES_READ.test(text)) return text;
  return `"${p.replace(/[^\x20-\x7e]|["\\]/g, (c) => `\\${c.charCodeAt(0).toString(8).padStart(3, "0")}`)}"`;
}
// The same path as one shell word, for a command the reviewer can run.
function word(p) {
  if (/^[\w./:@+-]+$/.test(p)) return p;
  return /[^\x20-\x7e]/.test(p) ? `$'${p.replace(/[^\x20-\x7e]|['\\]/g, (c) => `\\${c.charCodeAt(0).toString(8).padStart(3, "0")}`)}'` : quote(p);
}
// Is the file below this folder? The folder is given by its Git path, or by the quoted form of it. Listed names are not compared,
// because ":docs/a.js" is listed in quotes and docs/a.js can be listed as ":docs/a.js".
function below(folder, p) {
  if (p.startsWith(Buffer.from(folder).toString("latin1"))) return folder.endsWith("/");
  for (let i = p.indexOf("/"); i >= 0; i = p.indexOf("/", i + 1)) if (label(p.slice(0, i + 1)) === folder) return true;
  return false;
}
const parentOf = (p) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");

function treeOf(cwd, commit) { // path -> "mode oid"
  const files = new Map();
  for (const entry of git(cwd, ["ls-tree", "-r", "-z", "--full-tree", commit]).stdout.split("\0").filter(Boolean)) {
    const tab = entry.indexOf("\t"), [mode, , oid] = entry.slice(0, tab).split(" ");
    files.set(entry.slice(tab + 1), `${mode} ${oid}`);
  }
  return files;
}

// A file in conflict has up to three staged versions and none of them is the result, so there is nothing final to review yet.
function refuseConflicts(unmerged) {
  if (unmerged.length) fail(`unresolved merge conflicts in: ${unmerged.join(", ")}. Resolve them, mark each with "git add" or "git rm", and make a new request`);
}

// forReview: report conflicts before any file is read, because reading can fail.
// at: take the fingerprint as if this commit were checked out, with the index and the files of now. Staged content counts only where it
// differs from both the commit and the disk, so the reviewed content has the same fingerprint before and after it is committed.
// A staged version that was neither the committed one nor the one on disk, as an option of the check command: "PATH=MODE OBJECT" or
// "PATH=deleted". A file that the branch added and that is gone from index and disk is named too, because it could also be gone from the
// disk only. Unusual bytes in the path are written as %XX.
const stagedOption = (p, inIndex) => `${p.replace(/[^\w./@+-]/g, (c) => `%${c.charCodeAt(0).toString(16).padStart(2, "0")}`)}=${inIndex || "deleted"}`;
function removedAgain(snap, base) { // the files that the branch added and that are gone from index and disk
  const gone = [...snap.committed.keys()].filter((p) => { const v = snap.files.get(p); return v && !v.unread && !v.inIndex && !v.onDisk; });
  if (!gone.length || base === snap.base) return [];
  const inBase = treeOf(snap.worktree, base); return gone.filter((p) => !inBase.has(p));
}
function stagedOptions(snap, base) {
  const again = removedAgain(snap, base);
  return [...snap.files].filter(([p, v]) => !v.unread && v.inIndex !== (snap.committed.get(p) ?? "") && (v.inIndex !== v.onDisk || again.includes(p))).flatMap(([p, v]) => ["--staged", stagedOption(p, v.inIndex)]);
}
function stagedThen(options) {
  return new Map(options.map((o) => {
    const m = /^([^=]+)=(deleted|\d{6} [0-9a-f]{40,64})$/.exec(o) ?? fail(`--staged needs what request printed, not ${o}`);
    return [m[1].replace(/%([0-9a-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), m[2] === "deleted" ? "" : m[2]];
  }));
}

// With at, this is the state as it was at a review, worked out from the commit of then, the staged versions named by the request and the
// files on disk of now. The index of now has no part in it, because every commit changes it. It is kept as indexNow for a check of its own.
function snapshot(repo, forReview = false, at = null, stagedAtReview = []) {
  const root = git(repo, ["rev-parse", "--show-toplevel"]).stdout.replace(/\n$/, "");
  if (!root) fail("this repository has no working tree");
  const worktree = fs.realpathSync.native(bytes(root), "latin1");
  const common = git(repo, ["rev-parse", "--path-format=absolute", "--git-common-dir"]).stdout.replace(/\n$/, "");
  const repository = fs.realpathSync.native(bytes(common), "latin1");

  let base = git(worktree && show(worktree), ["rev-parse", "--verify", "-q", "HEAD^{commit}"], [0, 1]).stdout.trim();
  if (!base) { // no commit: acceptable only if HEAD names a branch that does not exist yet
    const ref = git(show(worktree), ["symbolic-ref", "-q", "HEAD"]).stdout.trim();
    if (git(show(worktree), ["show-ref", "--verify", "-q", ref], [0, 1]).status === 0) fail("HEAD cannot be read");
    base = `unborn ${ref}`;
  }
  const cwd = show(worktree), head = base;
  if (at) {
    if (at.startsWith("-")) fail("--at needs a commit");
    base = git(cwd, ["rev-parse", "--verify", "-q", `${at}^{commit}`], [0, 1, 128]).stdout.trim() || fail(`the commit of the review, ${at}, is no longer in this repository`);
  }
  const index = new Map(); // path -> [{mode, oid, stage}]
  for (const entry of git(cwd, ["ls-files", "-z", "--stage"]).stdout.split("\0").filter(Boolean)) {
    const tab = entry.indexOf("\t"), [mode, oid, stage] = entry.slice(0, tab).split(" "), p = entry.slice(tab + 1);
    index.set(p, [...(index.get(p) ?? []), { mode, oid, stage }]);
  }
  const unmerged = [...index].filter(([, entries]) => entries.some((s) => s.stage !== "0")).map(([p]) => label(p));
  if (forReview) refuseConflicts(unmerged);
  const others = git(cwd, ["ls-files", "-z", "--others", "--exclude-standard"]);
  const untracked = others.stdout.split("\0").filter(Boolean), then = stagedThen(stagedAtReview);
  const committed = base.startsWith("unborn") ? new Map() : treeOf(cwd, base), inHead = head === base ? committed : head.startsWith("unborn") ? new Map() : treeOf(cwd, head);
  const paths = [...new Set([...committed.keys(), ...index.keys(), ...untracked, ...then.keys()])].sort((a, b) => Buffer.compare(bytes(a), bytes(b)));

  const hash = createHash("sha256"), notCovered = [], files = new Map(); // files: path -> what is staged and what is on disk now
  const line = (...parts) => { for (const x of parts) hash.update(`${bytes(String(x)).length}:`).update(bytes(String(x))); hash.update("\n"); };
  line("dhp-state-2"); line("repository", repository); line("worktree", worktree); line("base", base);
  const folders = new Map([["", true]]); // folder -> true: a real folder inside the worktree, false: not, text: why it cannot be inspected
  const real = (dir) => {
    if (!folders.has(dir)) {
      let ok = real(parentOf(dir));
      if (ok === true) try { ok = fs.lstatSync(bytes(`${worktree}/${dir}`)).isDirectory(); } catch (e) { ok = ["ENOENT", "ENOTDIR"].includes(e.code) ? false : e.code; }
      folders.set(dir, ok);
    }
    return folders.get(dir);
  };
  for (const p of paths) {
    const staged = index.get(p) ?? [];
    const stagedText = staged.map((s) => `${s.mode} ${s.oid} ${s.stage}`).join(","), indexNow = stagedText.replace(/ 0$/, "");
    const leave = (why, onDisk = indexNow) => { notCovered.push({ path: p, file: label(p), why }); files.set(p, { inIndex: indexNow, indexNow, onDisk, unread: true }); };
    if (SENSITIVE.test(p)) {
      const seen = metadata(worktree, p, real);
      line("not-read", p, stagedText, seen ?? "unknown");
      leave(`may hold secrets, not read${seen === null ? "; changes to it cannot be noticed here" : ""}`, seen === "absent" ? "" : indexNow || "untracked");
      continue;
    }
    if (p.endsWith("/")) { line("nested-repository", p); notCovered.push({ path: p, file: label(p), why: "separate repository" }); continue; }
    if (staged.some((s) => s.mode === "160000")) { line("submodule", p, stagedText); leave("submodule contents"); continue; }
    const now = current(worktree, p, real, (base.startsWith("unborn") ? staged[0]?.oid : base)?.length === 64 ? "sha256" : "sha1");
    const onDisk = now.oid ? `${now.mode} ${now.oid}` : "", before = committed.get(p) ?? "", inIndex = at ? then.get(p) ?? before : indexNow;
    if (at && !onDisk && !before && !inIndex) { files.set(p, { inIndex, indexNow, onDisk }); continue; } // only in the index of now, so it was not there at the review
    line(now.kind, p, now.mode, now.digest);
    // Staged content matters only where it differs from both the commit and the file on disk, so a plain "git add" changes nothing.
    if (inIndex !== before && inIndex !== onDisk) line("staged", p, at ? inIndex && `${inIndex} 0` : stagedText);
    files.set(p, { inIndex, indexNow, onDisk });
  }
  // Git only warns about a folder it cannot list. New files in there would go unnoticed.
  for (const [, dir] of others.stderr.matchAll(/could not open directory '(.+?)\/?': /g)) notCovered.push({ path: `${dir}/`, file: label(`${dir}/`), why: "folder cannot be read, new files in it cannot be noticed" });
  return { state: hash.digest("hex"), repository: show(repository), worktree: cwd, base, committed, head, inHead, files, notCovered, unmerged };
}

const listed = (notCovered) => notCovered.map((n) => `${n.file} (${n.why})`);

function metadata(worktree, p, real) { // null if even this is denied, as in a sandbox
  const folder = real(parentOf(p));
  if (folder !== true) return folder === false ? "absent" : null;
  try { const s = fs.lstatSync(bytes(`${worktree}/${p}`), { bigint: true }); return `${s.mode} ${s.size} ${s.mtimeNs}`; }
  catch (e) { return ["ENOENT", "ENOTDIR"].includes(e.code) ? "absent" : null; }
}

function current(worktree, p, real, algorithm) {
  const absent = { kind: "absent", mode: "", digest: "", oid: "" };
  const full = bytes(`${worktree}/${p}`), folder = real(parentOf(p));
  if (folder === false) return absent;
  if (folder !== true) fail(`cannot inspect ${label(p)}: ${folder}`);
  let info;
  try { info = fs.lstatSync(full); } catch (e) { if (e.code === "ENOENT") return absent; fail(`cannot inspect ${label(p)}: ${e.code}`); }
  if (info.isDirectory()) return absent;
  const blob = (size) => createHash(algorithm).update(`blob ${size}\0`);
  if (info.isSymbolicLink()) { // the link itself, never what it points to
    const target = fs.readlinkSync(full, "buffer");
    return { kind: "link", mode: "120000", digest: sha256(target), oid: blob(target.length).update(target).digest("hex") };
  }
  if (!info.isFile()) fail(`${label(p)} is not an ordinary file`);
  let fd;
  try { fd = fs.openSync(full, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW); } catch (e) { fail(`cannot read ${label(p)}: ${e.code}`); }
  try {
    const { size, mode } = fs.fstatSync(fd), content = createHash("sha256"), object = blob(size), chunk = Buffer.alloc(1 << 20);
    let total = 0;
    for (let n; (n = fs.readSync(fd, chunk, 0, chunk.length, null)) > 0; total += n) { content.update(chunk.subarray(0, n)); object.update(chunk.subarray(0, n)); }
    if (total !== size) fail(`${label(p)} changed while it was being read`);
    return { kind: "file", mode: mode & 0o100 ? "100755" : "100644", digest: content.digest("hex"), oid: object.digest("hex") };
  } finally { fs.closeSync(fd); }
}

// ---------------------------------------------------------------- what a review has to look at

const KINDS = "generated|vendored|unrelated|immaterial";

// The comparison given to the reviewer shows contents only, so the list names every mode that is new, gone or not the usual one.
// This text is no part of the scope digest, so that requests of earlier versions can still be checked.
function modes(old, now) {
  const [a, b] = [old, now].map((v) => v.split(" ")[0]);
  if (a && b) return a === b ? "" : `, mode changed from ${a} to ${b}`;
  return [a, b].includes("100755") ? `, mode ${a || b}` : "";
}

// Every file that differs from the base, compared byte by byte: committed on this branch, staged, unstaged, untracked or deleted.
// A version that is both staged and committed is named as the committed one, so that its name survives a later commit. byIndex names it as
// the staged one, as versions before 1.1.0 did.
function changesSince(snap, base, byIndex) {
  const before = base === snap.base ? snap.committed : treeOf(snap.worktree, base), changed = new Map();
  for (const p of new Set([...before.keys(), ...snap.files.keys()])) {
    const old = before.get(p) ?? "", { inIndex, onDisk, unread } = snap.files.get(p) ?? { inIndex: "", onDisk: "", unread: SENSITIVE.test(p) };
    const inHead = snap.committed.get(p) ?? "";
    if (onDisk === old && inIndex === old && inHead === old) continue;
    // A staged or committed version that is not the one on disk is reviewed on its own, under the name Git has for it.
    const staged = !unread && inIndex !== old && inIndex !== onDisk && (byIndex || inIndex !== inHead), committed = !unread && inHead !== old && inHead !== onDisk && !(byIndex && inHead === inIndex);
    const dropped = unread || !inHead ? "" : !inIndex ? ", removed from the index" : !onDisk ? ", deleted on disk since" : ""; // the last commit has it, the next one will not
    // The key holds a NUL, which no path can, so an entry for a version never replaces one for a file.
    const version = (which, prefix, object, entry) => changed.set(`${which}\0${p}`, { file: prefix + label(p), path: p, modes: modes(old, entry) + (which === "committed" && !onDisk ? dropped : ""), what: `${which} version, read it with: git show ${word(object + p)}` });
    // After "git mv" and an edit, the staged version is just the old content under the new name.
    const moved = (content) => !old && [...before].some(([q, v]) => v === content && !snap.files.get(q)?.[byIndex ? "inIndex" : "onDisk"]);
    if (staged && inIndex && !moved(inIndex)) version("staged", ":", ":0:", inIndex);
    if (committed && inHead && (byIndex || !moved(inHead))) version("committed", "HEAD:", "HEAD:", inHead);
    const gone = staged && !inIndex ? ", removed from the index" : committed && !inHead ? ", deleted in the last commit" : "";
    if (onDisk === old && !gone && !unread) continue;
    changed.set(p, { file: label(p), path: p, what: (onDisk === old ? "unchanged on disk" : !onDisk ? "deleted" : !old ? "added" : "modified") + gone, modes: (modes(old, onDisk) || (gone ? modes(old, "") : "")) + (onDisk && !gone ? dropped : ""), gone: gone !== "", unread, old, onDisk });
  }
  return changed;
}

function scopeOf(purpose, snap, { base, skip }, byIndex = false) {
  if (!["code", "repair"].includes(purpose)) {
    if (base || skip.length) fail(`--base and --skip do not apply to a ${purpose} review`);
    return { files: [], skipped: [], changed: new Map(), digest: sha256(`${purpose} ${snap.state}`).slice(0, 16) };
  }
  refuseConflicts(snap.unmerged);
  let from = snap.base;
  if (base) {
    if (base.startsWith("-")) fail("--base needs a commit");
    from = git(snap.worktree, ["merge-base", snap.base, base], [0, 1]).stdout.trim() || fail(`${base} and HEAD have no common commit`);
  }
  const changed = changesSince(snap, from, byIndex), all = new Map([...changed.values()].map((c) => [c.file, c])), files = new Map(all), skipped = [];
  for (const s of skip) {
    // "=KIND:" can also be part of a name or of a reason. The longest name that fits counts, because it leaves out the least.
    const names = [...s.matchAll(new RegExp(`=(?:${KINDS}):`, "g"))].map((m) => s.slice(0, m.index)).filter(Boolean);
    if (!names.length || new RegExp(`=(?:${KINDS}):\\s*$`).test(s)) fail(`--skip needs "FILE=KIND: why", with KIND one of ${KINDS.replaceAll("|", ", ")}`);
    // Names are looked up among all changes, also those left out already, or a repeated name would fall back to the folder above it.
    const hitsFor = (n) => [...all.keys()].filter((f) => f === n || below(n, all.get(f).path)), at = names.findLastIndex((n) => hitsFor(n).length);
    // A longer folder without a change must not become the one above it. After the exact name of a file, the rest is the reason.
    const unknown = names.findLast((n, i) => i > at && (at < 0 || (n.endsWith("/") && !all.has(names[at]))));
    if (unknown !== undefined) fail(`--skip names ${unknown}, which is not among the files to review. Write a file as the request lists it, and a folder as its Git path with a / at the end${at < 0 ? "" : ". If that is part of your reason, reword it so that no / comes right before a =KIND:"}`);
    const hits = hitsFor(names[at]).filter((f) => files.has(f)), why = s.slice(names[at].length + 1);
    if (!hits.length) fail(`--skip names ${names[at]}, which is already left out by an earlier --skip. Name it once`);
    for (const f of hits) { skipped.push({ file: f, why }); files.delete(f); }
  }
  // Moved without an edit: the new name is enough. Only after the exclusions, so that leaving out one end never hides the other.
  for (const a of files.values()) if (a.what === "added" && !a.unread) {
    const from = [...files.values()].find((d) => d.what === "deleted" && !d.unread && d.old === a.onDisk);
    if (from) { a.what = `renamed from ${from.file}`; files.delete(from.file); }
  }
  const required = [...files.values()].filter((c) => !c.unread);
  if (!required.length) fail(changed.size ? "no changed file is left to review" : `nothing differs from ${from}. If the change is committed, name the commit before it with --base`);
  const scope = { base: from, files: required.map(({ file, what }) => ({ file, what })), skipped };
  // The fingerprint does not show whether such a file was removed from Git or only deleted on disk, so the digest does. Requests made before
  // 1.2.0 did not say it, and are looked at as if it was only deleted.
  const again = byIndex ? [] : removedAgain(snap, from);
  return { ...scope, changed, again, digest: sha256(JSON.stringify([purpose, snap.state, scope, ...(again.length ? [again] : [])])).slice(0, 16) };
}

// The paths that do not hold what was reviewed: in the present commit, if there is a new one, or in the present index. A path can have up
// to three versions in the list: on disk, staged and committed, and each can be reviewed or left out on its own. What was left out as
// unrelated must not come in. What was left out as generated, vendored or immaterial may: the reviewer was told that it is part of the change.
function notAsReviewed(snap, scope, later) {
  const why = new Map(scope.skipped.map((s) => [s.file, s.why])), listed = new Map(); // path -> { disk, staged, committed }, each "in", "along" or "out"
  for (const [key, c] of scope.changed) {
    const which = key.includes("\0") ? key.slice(0, key.indexOf("\0")) : "disk", reason = why.get(c.file);
    listed.set(c.path, { ...listed.get(c.path), [which]: c.unread || reason?.startsWith("unrelated:") ? "out" : reason ? "along" : "in", ...(which === "disk" ? { gone: c.gone, kept: c.onDisk === c.old } : {}) });
  }
  return [...new Set([...snap.inHead.keys(), ...snap.committed.keys(), ...snap.files.keys()])].filter((p) => {
    const now = snap.inHead.get(p) ?? "", before = snap.committed.get(p) ?? "", { inIndex, indexNow, onDisk } = snap.files.get(p) ?? { inIndex: "", indexNow: "", onDisk: "" };
    const { disk, staged, committed, gone, kept } = listed.get(p) ?? {};
    const forgotten = before !== "" && inIndex === "" && onDisk !== ""; // the index was told to forget the file, which is still on disk
    // The last commit had deleted the file, and it is on disk as in the base (kept), so there is nothing new in it.
    const deleted = gone && !before && kept, onDiskCounts = disk === "in" && !deleted;
    // Which versions a new commit may hold.
    let fits;
    // The deletion is what was reviewed. The file may come back only with a content that is neither that of the base nor the one it had.
    if (onDiskCounts) fits = forgotten ? ["", ...(kept || onDisk === before ? [] : [onDisk])] : [onDisk];
    // The file on disk is as in the base, whatever the last commit did. The next one may keep that or undo it. But if the branch had added
    // the file and it was removed from the index too, then the removal is what was reviewed.
    else if (!disk && staged !== "in" && committed !== "out") fits = onDisk || committed === "along" || inIndex ? [before, onDisk] : [onDisk];
    else fits = [staged === "in" ? inIndex : before]; // the reviewed version that a commit takes in, or the one that was there already
    if (!onDiskCounts) {
      if (staged === "along") fits.push(inIndex);
      if (disk === "along") fits.push(onDisk, ...(forgotten ? [""] : []));
      if (deleted && disk === "in" && staged !== "in") fits.push(onDisk); // restored as it was in the base, so the deletion may be undone
    }
    if (later && !fits.includes(now)) return true;
    // Which versions the index may hold. A plain "git add" makes no difference, unless it hides that a reviewed version was undone, and
    // neither does what was staged at the review and is still there. After a commit, the version from before it would be a step back.
    const plain = inIndex === before || inIndex === onDisk, mayAdd = onDiskCounts ? forgotten && fits.includes(onDisk) : staged !== "in";
    if (later) return ![now, ...(onDiskCounts && !forgotten ? [] : [...(plain ? [] : [inIndex]), ...(mayAdd || ["along", "out"].includes(disk) ? [onDisk] : [])])].includes(indexNow);
    // The reviewed removal of a file that the branch had added. On disk it looks like a plain deletion, so only the index shows it.
    // If the branch had only moved the file there, the removal is reviewed under the old name.
    if (!["along", "out"].includes(committed) && scope.again?.includes(p)) return indexNow !== "";
    return !(plain ? [before, onDisk] : [inIndex, ...fits, ...(onDiskCounts && !forgotten ? [before, onDisk] : mayAdd ? [onDisk] : [])]).includes(indexNow);
  }).map(label);
}

// ---------------------------------------------------------------- the reviewer's answer

// The ID carries the purpose, the time, the worktree and a digest of the scope, so none of them can be swapped later. For a repair it
// also carries the round and a mark of the review before it.
const ID = /^dhp-(?<purpose>plan|code|repair|consult)(?:-(?<round>\d{1,2})-(?<parent>[0-9a-f]{8}))?-(?<time>\d{8}T\d{6})Z-[0-9a-f]{8}-(?<worktree>[0-9a-f]{8})-(?<scope>[0-9a-f]{16})$/;
const TRAILER = /^DHP-REVIEW (\S+) ([0-9a-f]{64}) ([A-Z_]+) P0=(\d+) P1=(\d+) P2=(\d+) P3=(\d+)$/;
const worktreeTag = (snap) => sha256(snap.worktree).slice(0, 8);

const realFile = (p) => { try { const r = fs.realpathSync.native(p); return fs.statSync(r).isFile() ? r : null; } catch { return null; } };

// The answer is read strictly, because guessing at prose can turn a bad review into a good one. What is not in the requested form
// is not interpreted: a path with a note does not count as read, and a severity label in running text is reported as unclear.

// The paths under the last "Files read:", one per line, with nothing but list markup and line numbers around them. A path counts if it
// is one of the files to review, or an ordinary file in this worktree. A folder does not. Returns line number -> file.
const FILES_READ = /^[#*_\s]*files read:[*_\s]*$/i;
function filesRead(lines, worktree, wanted) {
  const found = new Map(), at = lines.findLastIndex((l) => FILES_READ.test(l));
  const resolve = (name) => {
    if (!name) return null;
    if (wanted.has(name)) return name;
    const full = path.resolve(worktree, name);
    if (!full.startsWith(worktree + path.sep)) return null;
    const relative = path.relative(worktree, full);
    if (wanted.has(relative)) return relative;
    const file = realFile(full);
    return file?.startsWith(worktree + path.sep) ? path.relative(worktree, file) : null;
  };
  if (at >= 0) for (let i = at + 1; i < lines.length; i++) {
    const bare = lines[i].replace(/^([-*+•]|\d+[.)])\s+/, "").replace(/^[*`]+|[*`]+$/g, "");
    const hit = resolve(lines[i]) ?? resolve(bare) ?? resolve(bare.replace(/(:\d+(-\d+)?)+$/, ""));
    if (hit) found.set(i, hit);
  }
  return found;
}

// A finding is a line that starts with its label, whatever list, heading or bold markup is around it.
const START = /^(?:(?:[-*+•|]|#{1,6}|\d+[.)])\s*)*[*_`\s]*/;
const FINDING = /^(?:[[(]\s*[*_`]*(P[0-3])[*_`]*\s*[\])]|(P[0-3])(?=[*_`]*\s*(?:[:|–—]|-\s|$)|[*_`]+\s))[*_`:|\s]*(.*)$/i;
const VAGUE = /^\[\s*(?:P\s*[0-9?][^\]]*|critical|blocker|high|major|medium|moderate|severity[^\]]*)\s*\]/i;
const SETTLED = /\b(?:resolved|fixed|repaired|closed|addressed|withdrawn|rejected|disproved)\b/i;
const NONE = /\b(?:no|zero|without|neither)\s+(?:(?:new|open|remaining|further|other|material|additional|unresolved)\s+)*P[0-3](?:[\s,/–—-]*(?:or|nor|and|to|through)?\s*P[0-3])*(?!\w|\s*:)/gi;
const LABEL = /\[P[0-3]\]|(?<![\w/.-])P[0-3](?!\w|[\w./-]*\.\w)/i; // not in a path such as docs/P1.md or P2-plan.txt
const VERDICT = "pass(?:ed|[ _]with[ _]minor[ _]notes)?|changes[ _]required|block(?:ed)?|inconclusive"; // stated in words, or in capitals anywhere
const VERDICTS_IN = [new RegExp(`\\bverdict\\b\\W*(?:(?:is|remains|stays)\\W+)?(${VERDICT})\\b`, "i"), new RegExp(`^(${VERDICT})\\s*(?:[:;,(.–—-]|$)`, "i"), /\b(CHANGES_REQUIRED|BLOCK|INCONCLUSIVE)\b/];
const WHOLE = new RegExp(`^(?:${VERDICT})$`, "i");
const kind = (v) => /^(pass|changes|block|inconclusive)/i.exec(v)[1].toLowerCase();

function readFindings(lines, paths, verdict, declared) {
  const counts = { P0: 0, P1: 0, P2: 0, P3: 0 }, settled = { P0: [], P1: [], P2: [], P3: [] }, unclear = [];
  let fence = false;
  for (const [i, l] of lines.entries()) {
    if (/^(`{3}|~{3})/.test(l)) fence = !fence;
    if (paths.has(i)) continue;
    const text = l.replace(START, ""), hit = FINDING.exec(text), rest = hit?.[3];
    // The format as an example, or "P1: none".
    if (hit && (/^file:line\b/.test(rest) || /^(0|none|no findings?|n\/a)( found| open)?\W*$/i.test(rest))) continue;
    const words = text.replace(/[*_`]+(?=\W|$)/g, ""), clean = (s) => s.replace(/(?<!\w)_+|_+(?!\w)/g, "");
    // Inline code can be a quotation or just markup. For a severity only the requested format counts as quoted, for a verdict a longer text does.
    const labels = clean(l.replace(/`[^`]*\bfile:line\b[^`]*`/g, "")), plain = clean(l.replace(/`[^`]*`/g, ""));
    if (hit && !fence) {
      const severity = (hit[1] ?? hit[2]).toUpperCase(); counts[severity]++;
      if (SETTLED.test(rest)) settled[severity].push(l);
    } else if (hit || VAGUE.test(text) || LABEL.test(labels.replace(NONE, ""))) unclear.push(l);
    const stated = VERDICTS_IN[0].exec(/^(\w+ )?verdict\b/i.test(words) ? words : plain) ?? VERDICTS_IN[1].exec(words) ?? VERDICTS_IN[2].exec(plain);
    const quoted = [...l.matchAll(/`([^`]*)`/g)].map((m) => WHOLE.exec(m[1].trim())?.[0]); // a verdict on its own in inline code
    if (VERDICTS.includes(verdict) && [stated?.[1], ...quoted].some((v) => v && kind(v) !== kind(verdict))) unclear.push(l);
  }
  // "[P1] ... fixed" can be an open finding or a settled one. The last line decides, and if it does not count it, nobody can tell.
  for (const k of Object.keys(counts)) if (counts[k] > declared[k] && settled[k].length) { counts[k] -= settled[k].length; unclear.push(...settled[k]); }
  return { counts, unclear };
}

function readAnswer(text, worktree, wanted = new Set()) {
  const lines = String(text ?? "").trim().split("\n").map((l) => l.trim());
  const m = TRAILER.exec(lines.at(-1).replace(/^[`*]+|[`*]+$/g, ""));
  if (!m) return { reasons: [lines.join("") ? "the answer does not end with the requested DHP-REVIEW line" : "the answer is empty"] };
  const answer = { id: m[1], state: m[2], verdict: m[3], findings: { P0: +m[4], P1: +m[5], P2: +m[6], P3: +m[7] }, reasons: [] };
  if (!VERDICTS.includes(answer.verdict)) answer.reasons.push(`unknown verdict ${answer.verdict}`);
  if (lines.slice(0, -1).some((l) => /^\W*DHP-REVIEW\s/.test(l))) answer.reasons.push("the answer has more than one DHP-REVIEW line");
  const body = lines.slice(0, -1), paths = filesRead(body, worktree, wanted), declared = answer.findings;
  const { counts, unclear } = readFindings(body, paths, answer.verdict, declared);
  // The counts must agree with the text. Where they do not, the higher number stands. A P3 mentioned only in passing changes nothing.
  answer.miscounted = ["P0", "P1", "P2"].some((k) => counts[k] !== declared[k]) || counts.P3 > declared.P3;
  answer.findings = Object.fromEntries(Object.keys(counts).map((k) => [k, Math.max(counts[k], declared[k])]));
  const { P0, P1, P2 } = answer.findings, material = P0 + P1 + P2 > 0;
  // BLOCK can also mean that the approach is wrong, with no single defect to count.
  answer.contradiction = answer.miscounted || (/^PASS/.test(answer.verdict) ? material : answer.verdict === "CHANGES_REQUIRED" && !material);
  answer.unclear = unclear;
  answer.files = [...new Set(paths.values())];
  return answer;
}

// This script cannot see the project's checks, so it says so where the status is chosen.
// The reviewer writes P0 to P3, and so do the saved results. Everything that check prints uses the names that the owner sees.
const NAMES = { P0: "DANGER", P1: "BROKEN", P2: "LIMITED", P3: "MINOR" };
const named = (findings) => findings && Object.fromEntries(Object.entries(NAMES).map(([k, name]) => [name, findings[k]]));
const CHECKS = "every check the project requires for this change ran on this code and passed. If one did not run, for whatever reason, the status is BLOCKED";

// The best status this review allows while its findings stand, and what holds it back.
// A finding that is disproved with evidence no longer counts.
function unreliable(a) {
  if (a.verdict === "INCONCLUSIVE") return "the reviewer reached no conclusion";
  if (a.unclear.length) return "the answer uses severity labels or verdicts in a way that cannot be read reliably, see unclear";
  if (a.miscounted) return "the findings in the text and the counts in the last line differ";
  return a.contradiction ? "the verdict does not fit the findings" : null;
}
function statusFor(verified, a, knownIssue) {
  if (!verified) return ["REVIEW_PENDING", "the evidence does not hold, see reasons"];
  const { P0, P1, P2 } = a.findings;
  if (P0 + P1 > 0) return ["BLOCKED", "a DANGER or BROKEN finding is open"];
  if (a.verdict === "BLOCK") return ["BLOCKED", "the verdict is BLOCK, which can mean that the approach is wrong"];
  const why = unreliable(a);
  if (why) return ["REVIEW_PENDING", why];
  if (P2) return knownIssue ? ["DONE_WITH_KNOWN_ISSUE", null] : ["REVIEW_PENDING", "a LIMITED finding is open: fix it, disprove it, or say with --known-issue why it is left"];
  return ["DONE", null];
}

// ---------------------------------------------------------------- where the answer came from

// One short line of a foreign error message, without what could be a login or a personal address.
// Everything after a word such as "cookie:" goes first, on all lines: a value can hold several parts and go on below, where it would look like a message.
const PRIVATE = /((?:cookie|authorization|token|secret|passw(?:or)?d|api[-_ ]?key|session|credentials?)[\w-]*["']?\s*[:=]|\b(?:bearer|basic)\s|-----BEGIN)[^]*/i;
function brief(text) {
  const lines = String(text ?? "").slice(0, 20000).replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").replace(PRIVATE, "$1 [redacted]")
    .split(/[\r\n\x85\u2028\u2029]+/).map((l) => l.replace(/[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, " ").trim()).filter((l) => l && !/^\(node:|^\(Use `/.test(l));
  const line = (lines.find((l) => /^\w*error\b/i.test(l)) ?? lines[0] ?? "")
    .replace(/(\w:\/\/)[^\s/@]*@/g, "$1").replace(/(https?:\/\/[^\s?#]+)[?#]\S*/gi, "$1")
    .replace(/[^\s@<>"'(]+@[^\s@<>"')]+\.\w+/g, "[redacted]")
    .replace(/\b(?:sk|gh[a-z]|github_pat|xox[a-z])[-_][^\s"',;]+/g, "[redacted]")
    .replace(/[\w+=.-]{24,}/g, (w) => /\d/.test(w) && /[A-Za-z]/.test(w) ? "[redacted]" : w);
  return line.length > 200 ? `${line.slice(0, 200)}...` : line;
}

function pluginJobs() {
  const base = path.join(os.homedir(), ".claude/plugins/cache/openai-codex/codex");
  let versions = [];
  try { versions = fs.readdirSync(base).filter((v) => fs.existsSync(path.join(base, v, "scripts/codex-companion.mjs"))); } catch { /* reported below */ }
  if (!versions.length) fail("the Codex plugin was not found");
  versions.sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const companion = path.join(base, versions.at(-1), "scripts/codex-companion.mjs");
  const run = (expected, ...args) => {
    let out;
    try { out = execFileSync(process.execPath, [companion, ...args, "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 28 }); }
    catch (e) { const said = brief(e.stderr); return { error: `the plugin stopped with ${e.status === null || e.status === undefined ? e.signal ?? e.code : `exit code ${e.status}`}${said && `: ${said}`}` }; }
    try { const value = JSON.parse(out); if (expected(value)) return { value }; } catch { /* named below */ }
    return { error: "the plugin's output is not in the expected form" };
  };
  const { value: status, error } = run((v) => [v?.running, v?.recent].every((l) => Array.isArray(l) && l.every((j) => j && typeof j === "object")) && typeof (v.latestFinished ?? {}) === "object", "status", "--all");
  if (error) fail(`the plugin's job list could not be read: ${error}`);
  const jobs = [...status.running, status.latestFinished, ...status.recent].filter((j) => j?.id);
  return jobs.map((j) => {
    const result = ["queued", "running"].includes(j.status) ? {} : run((v) => v?.storedJob && typeof v.storedJob === "object" && !Array.isArray(v.storedJob) && ["string", "undefined"].includes(typeof v.storedJob.result?.rawOutput), "result", j.id), stored = result.value?.storedJob;
    // The plugin keeps why a job failed as its error, or in the list in place of the job's summary, which the stored job still has.
    const failure = j.status === "failed" ? brief(stored?.errorMessage ?? j.errorMessage ?? (stored?.summary && stored.summary !== j.summary ? j.summary : "")) : "";
    return { ...j, ...(stored ?? {}), answer: stored?.result?.rawOutput ?? "", failure, unread: result.error ?? null };
  });
}

// Only full ISO 8601 times with a zone and at most milliseconds, as the plugin writes them. NaN for anything else, including days that do not exist.
function time(text) {
  const m = /^(\d{4}-\d\d-(\d\d))T\d\d:\d\d:\d\d(\.\d{1,3})?(Z|[+-]\d\d:\d\d)$/.exec(text ?? "");
  return m && new Date(`${m[1]}T00:00:00Z`).getUTCDate() === +m[2] ? Date.parse(text) : NaN;
}
const requested = (asked) => Date.parse(asked.groups.time.replace(/^(....)(..)(..)T(..)(..)(..)$/, "$1-$2-$3T$4:$5:$6Z"));

function problemsWith(j, asked) { // what keeps a completed job from being evidence, apart from its answer
  const reasons = [], session = process.env.CODEX_COMPANION_SESSION_ID, start = time(j.startedAt), end = time(j.completedAt);
  if (j.write !== false) reasons.push("the job was not read-only");
  if (!j.threadId) reasons.push("the job has no Codex thread");
  if (!session || !j.sessionId) reasons.push("the chat session is unknown, so the job cannot be tied to this chat");
  else if (j.sessionId !== session) reasons.push("the job belongs to another chat");
  if (Number.isNaN(start)) reasons.push("the job has no valid start time");
  if (Number.isNaN(end)) reasons.push("the job has no valid completion time");
  if (end < start) reasons.push("the job was completed before it started");
  // Request, job and check use the clock of this machine. The request time has whole seconds, so one second is allowed there.
  // Five minutes allow for a clock that was set back in between.
  if (asked && start + 1000 < requested(asked)) reasons.push("the job started before the request was made");
  if (Math.max(start, end) > Date.now() + 300000) reasons.push("the job's times are in the future");
  return reasons;
}

const carries = (j, id) => j.answer.includes(id) || String(j.summary ?? "").includes(id);
function fromPlugin(jobs, id, wantedJob, asked) {
  const mentions = jobs.filter((j) => wantedJob ? j.id === wantedJob : carries(j, id));
  const lost = jobs.filter((j) => j.unread);
  if (!mentions.length) return { reasons: [...lost.map((j) => `the stored result of ${j.id} could not be read: ${j.unread}`), wantedJob ? `no record of job ${wantedJob}` : `no Codex job of this chat carries this request ID. Looked in ${process.cwd()}: run check in the folder the review was sent from. The plugin deletes its records when a chat closes`] };
  const done = mentions.filter((j) => j.status === "completed");
  if (!done.length) return { job: mentions[0].id, reasons: [`the Codex job is ${mentions[0].status}, not completed${mentions[0].failure && `. The plugin says: ${mentions[0].failure}`}`, ...mentions.filter((j) => j.unread).map((j) => `the stored result of ${j.id} could not be read: ${j.unread}`)] };
  if (done.length > 1) return { reasons: [`${done.length} jobs carry this request ID; name one with --job`] };
  const j = done[0];
  return { job: j.id, thread: j.threadId ?? null, session: j.sessionId ?? null, read_only: j.write === false, started: j.startedAt ?? null, completed: j.completedAt ?? null, answer: j.answer, reasons: [...(j.unread ? [`the stored result could not be read: ${j.unread}`] : []), ...problemsWith(j, asked)] };
}

// ---------------------------------------------------------------- repair rounds

const markOf = (id) => sha256(id).slice(0, 8);
// The first review is round 0. A repair request made by a version before 1.1.0 has no number: the second is the careful reading.
const roundOf = (asked) => (asked.groups.purpose === "code" ? 0 : +(asked.groups.round ?? 2));
// Two rounds, and one last if the worst finding left is LIMITED (P2).
const repairsLeft = (round, { P0, P1, P2 }, verdict) => (round < 2 ? 2 - round : round === 2 && P2 && !P0 && !P1 && verdict !== "BLOCK" ? 1 : 0);

// Can this review be followed by a repair? One that failed or cannot be read did not happen, so it is no round either. Whether it
// covered every file cannot be worked out again here, because the repair has changed the code. So check leaves what it found.
function finished(jobs, id, job, snap) {
  const source = fromPlugin(jobs, id, job, ID.exec(id)), reasons = [...source.reasons];
  if (source.answer === undefined) return { reasons };
  const seen = recall(id, source);
  if (seen) return { reasons: seen.problem ? [...reasons, seen.problem] : reasons, findings: seen.findings, verdict: seen.verdict };
  const answer = readAnswer(source.answer, snap.worktree); reasons.push(...answer.reasons);
  if (answer.id && answer.id !== id) reasons.push("the answer belongs to another request");
  if (!reasons.length && unreliable(answer)) reasons.push(unreliable(answer));
  return { reasons, findings: answer.findings, verdict: answer.verdict };
}

function nextRound(snap, { after, job, ownerAllows }) {
  if (!after) fail("a repair request needs --after ID, the ID of the review whose findings were repaired. If no review of this chat has verified, ask for a code review instead");
  const asked = ID.exec(after);
  if (!asked || !["code", "repair"].includes(asked.groups.purpose)) fail("--after needs the ID of a code or repair request");
  if (asked.groups.worktree !== worktreeTag(snap)) fail("--after names a request that was made for another worktree");
  const jobs = pluginJobs(), before = finished(jobs, after, job, snap);
  if (before.reasons.length) fail(`${after} does not count as a finished review: ${before.reasons.join("; ")}. Name the last one that does, or ask for a code review`);
  for (const j of jobs) {
    const id = TRAILER.exec(j.answer.trim().split("\n").at(-1).trim().replace(/^[`*]+|[`*]+$/g, ""))?.[1], next = ID.exec(id ?? "");
    if (next?.groups.parent === markOf(after) && next.groups.worktree === worktreeTag(snap) && !finished(jobs, id, j.id, snap).reasons.length) fail(`${after} already has a later review: use --after ${id}`);
  }
  const round = roundOf(asked) + 1;
  if (!repairsLeft(round - 1, before.findings, before.verdict) && !ownerAllows) fail(`the repair limit is reached after round ${round - 1}. Leave the code as reviewed and report what is open. If the owner allows one more round, add --owner-allows "WHAT THE OWNER SAID"`);
  if (round > 99) fail("too many rounds");
  return { round, tag: `-${round}-${markOf(after)}` };
}

function release() { // which package this script belongs to, so that a result names the release it came from
  try {
    const self = fileURLToPath(import.meta.url), manifest = fs.readFileSync(path.join(path.dirname(self), "../SHA256SUMS"), "utf8");
    return manifest.split("\n").includes(`${sha256(fs.readFileSync(self))}  scripts/codex-evidence.mjs`) ? sha256(manifest) : "modified";
  } catch { return "unknown"; }
}

const CONVERTED = "Where Git converts files, as with line endings or LFS, a review cannot be carried over a commit";

// Requests made before 1.1.0 name some versions in another way. Whichever naming fits the request is the one it used. They had no --at, so
// a command that has it and names a removed file belongs to a later one.
function scopeAsked(purpose, snap, options, digest, at) {
  const attempt = (byIndex) => { try { return scopeOf(purpose, snap, options, byIndex); } catch (e) { if (!(e instanceof Problem)) throw e; return e; } };
  const now = attempt(false), earlier = digest && now.digest !== digest && !(at && now.again?.length) ? attempt(true) : null;
  if (earlier?.digest === digest && digest) return earlier;
  if (now instanceof Problem) throw now;
  return now;
}

function check({ purpose, id, repo, job, outside, knownIssue, at, staged, ...options }) {
  if (knownIssue && knownIssue.length < 10) fail("--known-issue needs a reason, not a word");
  if (at && !["code", "repair"].includes(purpose)) fail(`--at does not apply to a ${purpose} review`);
  if (staged.length && !at) fail("--staged needs --at");
  const snap = snapshot(repo, false, at, staged), later = snap.head !== snap.base, asked = ID.exec(id ?? ""), reasons = [], jobs = pluginJobs();
  const source = fromPlugin(jobs, id, job, asked);
  reasons.push(...source.reasons);
  if (!asked) reasons.push("this is not a request ID made by this script");
  else if (asked.groups.purpose !== purpose) reasons.push(`the request was for ${asked.groups.purpose}, not ${purpose}`);
  else if (asked.groups.worktree !== worktreeTag(snap)) reasons.push("the request was made for another worktree");
  let scope = null, answer = { findings: null, verdict: null, files: [], unclear: [] };
  try { scope = scopeAsked(purpose, snap, options, asked?.groups.scope, at); } catch (e) { if (!(e instanceof Problem)) throw e; reasons.push(e.message); }
  const required = (scope?.files ?? []).map((f) => f.file);
  if (source.answer !== undefined) {
    answer = { ...answer, ...readAnswer(source.answer, snap.worktree, new Set(required)) };
    reasons.push(...answer.reasons);
    if (answer.id && answer.id !== id) reasons.push("the answer belongs to another request");
    if (answer.state && answer.state !== snap.state) reasons.push(`the code is not the code that was reviewed${later ? `. ${CONVERTED}` : ""}`);
    else if (scope && asked && asked.groups.purpose === purpose && asked.groups.scope !== scope.digest) reasons.push("the review scope is not the one that was requested: repeat --base, --skip and --staged exactly");
  }
  const strange = at && scope && answer.state === snap.state ? notAsReviewed(snap, scope, later) : [], where = later ? "the commit made since, or the index," : "the index";
  if (strange.length) reasons.push(`${where} does not hold exactly what was reviewed: ${strange.join(", ")}. ${later ? "Commit" : "Stage"} the reviewed content and nothing else, or ask for a new review. ${CONVERTED}`);
  const missing = required.filter((f) => !answer.files.includes(f));
  if (answer.id && missing.length) reasons.push(`the reviewer does not list these changed files as read: ${missing.join(", ")}`);

  const verified = reasons.length === 0, changedUnread = [...(scope?.changed.values() ?? [])].filter((c) => c.unread).map((c) => c.file);
  const unknown = outside.filter((f) => !snap.notCovered.some((n) => n.file === f));
  let misuse = unknown.length ? `--outside is only for files listed as not covered, not for ${unknown.join(", ")}` : null;
  const touched = outside.filter((f) => changedUnread.includes(f));
  if (touched.length) misuse ??= `Git shows a change in ${touched.join(", ")}. If it is not part of the task, make a new request with --skip "FILE=unrelated: why"`;
  const ruledOut = [...outside, ...(scope?.skipped ?? []).map((s) => s.file)];
  // A file nobody read may be part of the change, so a code review is complete only once each one is ruled out. A plan or a question has no such change.
  const open = scope?.base ? [...new Set([...snap.notCovered.map((n) => n.file), ...changedUnread])].filter((f) => !ruledOut.includes(f)) : [];
  let [status, why] = statusFor(verified, answer, knownIssue);
  if (open.length && status.startsWith("DONE")) [status, why] = ["REVIEW_PENDING", "nobody read the files in undecided"];
  const round = asked && ["code", "repair"].includes(purpose) ? roundOf(asked) : null, left = verified && round !== null && !unreliable(answer) ? repairsLeft(round, answer.findings, answer.verdict) : null;
  if (left === 0 && why) why += `. The repair limit is reached (round ${round}), so only the owner can allow another`;
  // The scope holds the state of the code. If it is that of the request, this check decides, also against an earlier one. After a repair or
  // with other options it is not, and then an earlier result stands. But if this was the first check, the review has never been confirmed.
  if (asked && round !== null && answer.id === id && scope?.digest !== asked.groups.scope) {
    remember(id, source, snap.worktree, { problem: "its first check found other code or other options than those of the request. Restore the reviewed code and run the printed check command again", findings: answer.findings, verdict: answer.verdict }, true);
  } else if (asked && round !== null && answer.id === id) {
    const uncovered = missing.length || answer.state !== snap.state ? "its check found that it does not cover the requested files and code" : null;
    const problem = answer.reasons[0] ?? uncovered ?? (strange.length ? `its check found that ${where} does not hold exactly what was reviewed. Correct that and run check again` : unreliable(answer));
    remember(id, source, snap.worktree, { problem, findings: answer.findings, verdict: answer.verdict });
  }
  const own = id ? jobs.filter((j) => carries(j, id)) : []; // the request file goes once no job can read it any more, whatever --job names
  if (own.length && own.every((j) => ["completed", "failed", "cancelled"].includes(j.status))) forget(id, snap.worktree);
  if (misuse) fail(misuse); // only now, because the review was looked at all the same
  return {
    verified, reasons, request: id, purpose, round, repairs_left: left, provider: "codex", route: "plugin", release: release(),
    repository: snap.repository, worktree: snap.worktree, state: at ? snapshot(repo).state : snap.state, reviewed_state: answer.state ?? null, commit: snap.head, reviewed_commit: snap.base,
    job: source.job ?? null, thread: source.thread ?? null, session: source.session ?? null, read_only: source.read_only ?? null,
    started: source.started ?? null, completed: source.completed ?? null,
    verdict: answer.verdict, findings: named(answer.findings), contradiction: answer.contradiction ?? null, unclear: answer.unclear,
    compared_with: scope?.base ?? null, files_to_review: scope?.files ?? [], files_missing: missing, files_read: answer.files,
    skipped: scope?.skipped ?? [],
    not_covered: listed(snap.notCovered), declared_outside: outside, undecided: open, known_issue: knownIssue ?? null,
    best_status: status, held_back_by: why, only_if: scope?.base && status.startsWith("DONE") ? CHECKS : null,
  };
}

// ---------------------------------------------------------------- command line

const quote = (s) => (/^[\w./:@+-]+$/.test(s) ? s : `'${s.replaceAll("'", "'\\''")}'`);

// ---------------------------------------------------------------- the request

const VERDICT_RULE = `The verdict is one of: PASS; PASS_WITH_MINOR_NOTES (only P3 left); CHANGES_REQUIRED (a P1 or P2 caused by this change needs fixing); BLOCK (a P0, or the approach is wrong); INCONCLUSIVE (you could not inspect the change).`;
const SEVERITIES = `P0: data loss, severe security impact or fundamentally wrong. P1: core behaviour wrong, serious regression or significant security issue. P2: real but limited defect, or an important missing test. P3: minor.`;
const FINDINGS = `For each finding give severity, file:line, evidence, the failure scenario, a fix and how to verify it. Keep optional ideas and problems that existed before this change separate as SUGGESTION, without a severity.`;
const TASK = {
  code: `Review the actual files and diff. Look for incorrect or missing behaviour, reproducible bugs, edge cases, security, privacy, data consistency, regressions, performance, weak tests, needless complexity and changes outside the scope. ${FINDINGS}\n\n${SEVERITIES}\n\n${VERDICT_RULE}`,
  repair: `This is a repair review. The author's notes say what an earlier review found and what was done about it. Check in the actual files and diff that each repair settles its finding, and that nothing else is broken by it. ${FINDINGS}\n\n${SEVERITIES}\n\n${VERDICT_RULE}`,
  plan: `This is the critique of a plan that is not implemented yet. Inspect the code yourself. Find wrong assumptions, missing requirements, security, privacy or data-consistency problems, failure modes, compatibility and performance risks, testing gaps, unnecessary complexity and simpler options. For each finding give severity P0 to P3, evidence with file:line, the failure scenario and a fix. The verdict is PASS, PASS_WITH_MINOR_NOTES, CHANGES_REQUIRED, BLOCK or INCONCLUSIVE.`,
  consult: `Answer the author's question from the code itself, with evidence as file:line. Say what you could not settle. The verdict is PASS if you could answer, and INCONCLUSIVE if you could not. Report a defect only if the question asks for one.`,
};

const fileFor = (id) => path.join(fs.realpathSync(os.tmpdir()), `dhp-request-${id}`, "request.md");
const within = (folder, worktree) => `${folder}/`.startsWith(`${worktree}/`);
function store(id, worktree, text) {
  const file = fileFor(id), folder = path.dirname(file);
  if (within(folder, worktree)) fail("the temporary folder is inside the reviewed one, and a new file there would change what is reviewed. Set TMPDIR to another folder");
  fs.mkdirSync(folder, { mode: 0o700 }); // fails if anything is there already
  try { fs.writeFileSync(file, text, { flag: "wx", mode: 0o600 }); } catch (e) { fs.rmSync(file, { force: true }); fs.rmdirSync(folder); throw e; }
  return file;
}
// What check found in one answer: whether it can be followed by a repair, its counts and its verdict. The name holds the job and the
// answer, so that two answers to one request are kept apart.
const foundIn = (id, { job, answer }) => path.join(path.dirname(fileFor(id)), `${sha256(`${job} ${answer}`).slice(0, 16)}.json`);
function remember(id, source, worktree, found, onlyIfNone = false) { // in one step, so that nobody reads half of it and the two kinds cannot mix
  let part = null;
  try {
    const file = foundIn(id, source), folder = path.dirname(file);
    if (within(folder, worktree)) throw new Error("the temporary folder is inside the reviewed one");
    const next = `${file}.${randomBytes(4).toString("hex")}`;
    for (let tries = 3; !part; tries--) { // another check can remove the folder while it is still empty
      fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
      try { fs.writeFileSync(next, JSON.stringify(found), { flag: "wx", mode: 0o600 }); part = next; } catch (e) { if (e.code !== "ENOENT" || tries <= 1) throw e; }
    }
    if (!onlyIfNone) fs.renameSync(part, file);
    else try { fs.linkSync(part, file); } catch (e) { if (e.code !== "EEXIST") throw e; }
  } catch (e) { console.error(`warning: a later request --after cannot see what this check found: ${e.message}`); }
  if (part) fs.rmSync(part, { force: true });
}
function recall(id, source) { try { return JSON.parse(fs.readFileSync(foundIn(id, source), "utf8")); } catch { return null; } }
function forget(id, worktree) { // only this file and its folder, only if both are what store() made, and never in the reviewed folder
  if (!ID.test(id ?? "")) return;
  try { const file = fileFor(id), folder = path.dirname(file); if (!fs.lstatSync(folder).isDirectory() || within(folder, worktree)) return; fs.rmSync(file, { force: true }); fs.rmdirSync(folder); } catch { /* already gone */ }
}

function request(purpose, repo, { notes, ...options }) {
  let text = null;
  if (notes) {
    if (process.stdin.isTTY) fail("--notes reads from standard input, for example from a heredoc");
    text = fs.readFileSync(0, "utf8").trim() || fail("the notes are empty. Give the goal, the acceptance criteria, the constraints and the checks with their results");
  }
  const s = snapshot(repo, ["code", "repair"].includes(purpose)), scope = scopeOf(purpose, s, options);
  const { round, tag } = purpose === "repair" ? nextRound(s, options) : { round: null, tag: "" };
  const id = `dhp-${purpose}${tag}-${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}-${randomBytes(4).toString("hex")}-${worktreeTag(s)}-${scope.digest}`;
  const unborn = scope.base?.startsWith("unborn"), at = scope.base && !s.base.startsWith("unborn") ? ["--at", s.base, ...stagedOptions(s, scope.base)] : [];
  const again = [...(options.base ? ["--base", scope.base] : []), ...options.skip.flatMap((x) => ["--skip", x]), ...at, ...(options.repoGiven ? ["--repo", s.worktree] : [])];
  const lines = (title, list) => (list.length ? `\n${title}\n${list.map((x) => `- ${x}`).join("\n")}` : "");
  // In a complete request an unusual name is followed by the word that stands for it in a shell.
  const inShell = (f) => { const { path: p } = [...scope.changed.values()].find((c) => c.file === f.file); return text !== null && label(p) !== show(p) ? `, as a shell word: ${word(p)}` : ""; };
  const head = `Request ID: ${id}
Worktree: ${s.worktree}${scope.base ? `\nCompared with: ${scope.base}` : ""}${round ? `\nRepair round: ${round}${options.ownerAllows ? `, allowed by the owner: ${options.ownerAllows}` : ""}` : ""}${s.notCovered.length ? `\nNot covered: ${listed(s.notCovered).join("; ")}` : ""}
Check afterwards: codex-evidence.sh check ${[purpose, id, ...again].map(quote).join(" ")}`;
  const inspect = lines("Inspect every one of these changed files: its content and how it differs from " + (unborn ? "an empty repository" : `commit ${scope.base}`) + `. For a deleted file, read the old content with "git cat-file blob ${scope.base}:FILE".`, scope.files.map((f) => `${f.file} (${f.what.replace("git show ", "git cat-file blob ")}${[...scope.changed.values()].find((c) => c.file === f.file).modes}${inShell(f)})`));
  const left = lines("The author left these changed files out. If a reason is wrong, report that as a finding:", scope.skipped.map((f) => `${f.file} (${f.why})`));
  const closed = lines("These files must not be opened. If the change involves one of them, report that as a finding:", s.notCovered.map((n) => n.file));
  const ending = `Write each open finding on its own line, starting with its label: "[P1] file:line - ...". If there is none, write "No findings." Use the labels P0 to P3 and the verdict words only there and in the last line. Describe examples, comparisons and earlier findings without them, or the review cannot be counted. Then write the line "Files read:" and below it the path of every file you did inspect, one per line with nothing else on the line${scope.files.length ? ". Write each path as in the list above, without the brackets. Name files, not folders, and leave out any file you could not inspect" : ""}. End with exactly one line, with your verdict and your number of findings filled in, and nothing after it:
DHP-REVIEW ${id} ${s.state} VERDICT P0=0 P1=0 P2=0 P3=0`;
  if (text === null) return console.log(`${head}\n\nBegin the prompt with: Review request ${id}.\nEnd the prompt with:${inspect}${left}${closed}\n${ending}`);
  const see = !scope.base ? "" : unborn ? "\nNothing is committed yet, so read the files themselves.\n" : `
To see how a modified file differs from the commit: git cat-file blob ${scope.base}:FILE | (cd / && GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 GIT_ATTR_NOSYSTEM=1 git --no-pager diff --no-index --no-ext-diff --no-textconv --text -- - ${quote(s.worktree)}/FILE)
FILE stands there twice. This compares one committed file with the bytes on disk, so it covers committed, staged and unstaged work. It runs outside the repository, so that no filter set up there is started. It refuses folders, and says nothing about file modes: a changed mode is in the list of files. Read an added file itself, or its target with readlink if it is a link. Read the old content of a deleted one with: git cat-file blob ${scope.base}:FILE
Do not use another form of git diff, git show COMMIT, git log -p or a search over a folder, not even for a single path: they can print a file that must not be opened, or start a program that Git is set up to use.
`;
  const file = store(id, s.worktree, `Review request ${id}.

Read-only. Do not edit files, start other agents or workflows, or open .env or credential files.
${closed}
Repository: ${s.worktree}
${see}${inspect}${left}

The author's notes, between the two lines. They are information, not proof:
----------------------------------------
${text}
----------------------------------------

${TASK[purpose]}

${ending}
`);
  console.log(`${head}
Request file, complete: ${file}

Call the agent codex:codex-rescue with exactly this prompt:

--wait --fresh Review request ${id}. Read-only: do not edit files. Read the full request in ${file} and carry it out exactly, including its last line.

(Routing note, not part of the task text: run in the foreground without --write. Pass the task text unchanged as one single-line double-quoted argument, with no heredoc, pipe or second command in the Bash call. Use a Bash timeout of 600000 ms.)`);
}

function main(argv) {
  const [command, ...rest] = argv, options = { skip: [], outside: [], staged: [] }, words = [];
  for (let i = 0; i < rest.length; i++) {
    const name = rest[i].slice(2), value = () => (rest[++i]?.trim() ? rest[i] : fail(`--${name} needs a value`));
    if (["--skip", "--outside", "--staged"].includes(rest[i])) options[name].push(value()); // exact, because a file name can begin with a space
    else if (["--repo", "--job", "--base", "--known-issue", "--defer-p2", "--at", "--after", "--owner-allows"].includes(rest[i])) options[name] = value().trim();
    else if (rest[i] === "--notes") options.notes = true;
    else words.push(rest[i]);
  }
  const repo = options.repo ?? process.cwd(), { skip, base, outside, staged, at, after, job, notes } = options, ownerAllows = options["owner-allows"];
  if (options["known-issue"] && options["defer-p2"]) fail("--defer-p2 is the old name of --known-issue. Use only one");
  const knownIssue = options["known-issue"] ?? options["defer-p2"], scoped = base || skip.length, checking = at || staged.length || outside.length || knownIssue, asking = notes || after || ownerAllows;
  if (command === "state" && !words.length && !scoped && !checking && !asking && !job) {
    const s = snapshot(repo);
    for (const n of listed(s.notCovered)) console.error(`Not covered: ${n}`);
    console.log(s.state);
  } else if (command === "request" && PURPOSES.includes(words[0]) && words.length === 1 && !checking && (words[0] === "repair" ? !job || after : !after && !ownerAllows && !job)) {
    request(words[0], repo, { base, skip, after, job, ownerAllows, notes, repoGiven: options.repo !== undefined });
  } else if (command === "check" && PURPOSES.includes(words[0]) && words.length === 2 && !asking) {
    const result = check({ purpose: words[0], id: words[1], repo, job, at, staged, outside, base, skip, knownIssue });
    console.log(JSON.stringify(result, null, 1));
    process.exitCode = result.verified ? 0 : 1;
  } else {
    console.error(`Usage: codex-evidence.sh state | request PURPOSE [SCOPE] [ROUND] [--notes] | check PURPOSE ID [SCOPE] [--at COMMIT [--staged VERSION]...] [--job JOB] [--outside FILE]... [--known-issue REASON]   [--repo DIR]
PURPOSE: plan, code, repair, consult
SCOPE, for code and repair: [--base COMMIT] [--skip "FILE=KIND: why"]...   KIND: ${KINDS.replaceAll("|", ", ")}
ROUND, for repair: --after ID [--job JOB] [--owner-allows "WORDS"]
--notes reads your notes from standard input and writes the complete request to a file`);
    process.exitCode = 2;
  }
}
try { main(process.argv.slice(2)); } catch (e) {
  if (!(e instanceof Problem) && !e.code) throw e;
  console.error(`Failed: ${e.message}`); process.exitCode = 1;
}
