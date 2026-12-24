// codex-evidence.sh state   [--repo DIR]                        fingerprint of the code (64 hex digits)
// codex-evidence.sh request PURPOSE [SCOPE] [--repo DIR]        new request ID, the files to review and the text for the prompt
// codex-evidence.sh check   PURPOSE ID [SCOPE] [--repo DIR] [--job JOB] [--outside FILE]... [--defer-p2 REASON]
// PURPOSE is plan, code, repair or consult. SCOPE is only for code and repair, and must be the same in both commands:
//   --base COMMIT           compare with the point where this branch left COMMIT (default: HEAD)
//   --skip "FILE=KIND: why" leave a changed file out. KIND: generated, vendored, unrelated, immaterial. FILE is a name as the
//                           request lists it, or FOLDER/ for everything below that Git path
// Run check in the folder the review was sent from and use --repo when the reviewed code is elsewhere.
// --outside says that a file this script does not read is no part of the task. --defer-p2 says why open P2
// findings are left. Exit code 0 means the evidence holds, 1 that it does not.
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

function snapshot(repo, forReview = false) { // forReview: report conflicts before any file is read, because reading can fail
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
  const cwd = show(worktree);
  const index = new Map(); // path -> [{mode, oid, stage}]
  for (const entry of git(cwd, ["ls-files", "-z", "--stage"]).stdout.split("\0").filter(Boolean)) {
    const tab = entry.indexOf("\t"), [mode, oid, stage] = entry.slice(0, tab).split(" "), p = entry.slice(tab + 1);
    index.set(p, [...(index.get(p) ?? []), { mode, oid, stage }]);
  }
  const unmerged = [...index].filter(([, entries]) => entries.some((s) => s.stage !== "0")).map(([p]) => label(p));
  if (forReview) refuseConflicts(unmerged);
  const others = git(cwd, ["ls-files", "-z", "--others", "--exclude-standard"]);
  const untracked = others.stdout.split("\0").filter(Boolean);
  const committed = base.startsWith("unborn") ? new Map() : treeOf(cwd, "HEAD");
  const paths = [...new Set([...committed.keys(), ...index.keys(), ...untracked])].sort((a, b) => Buffer.compare(bytes(a), bytes(b)));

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
    const stagedText = staged.map((s) => `${s.mode} ${s.oid} ${s.stage}`).join(","), inIndex = stagedText.replace(/ 0$/, "");
    const leave = (why, onDisk = inIndex) => { notCovered.push({ path: p, file: label(p), why }); files.set(p, { inIndex, onDisk, unread: true }); };
    if (SENSITIVE.test(p)) {
      const seen = metadata(worktree, p, real);
      line("not-read", p, stagedText, seen ?? "unknown");
      leave(`may hold secrets, not read${seen === null ? "; changes to it cannot be noticed here" : ""}`, seen === "absent" ? "" : inIndex || "untracked");
      continue;
    }
    if (p.endsWith("/")) { line("nested-repository", p); notCovered.push({ path: p, file: label(p), why: "separate repository" }); continue; }
    if (staged.some((s) => s.mode === "160000")) { line("submodule", p, stagedText); leave("submodule contents"); continue; }
    const now = current(worktree, p, real, (staged[0]?.oid.length ?? 40) === 64 ? "sha256" : "sha1");
    line(now.kind, p, now.mode, now.digest);
    // Staged content matters only where it differs from both the commit and the file on disk, so a plain "git add" changes nothing.
    const onDisk = now.oid ? `${now.mode} ${now.oid}` : "";
    if (inIndex !== (committed.get(p) ?? "") && inIndex !== onDisk) line("staged", p, stagedText);
    files.set(p, { inIndex, onDisk });
  }
  // Git only warns about a folder it cannot list. New files in there would go unnoticed.
  for (const [, dir] of others.stderr.matchAll(/could not open directory '(.+?)\/?': /g)) notCovered.push({ path: `${dir}/`, file: label(`${dir}/`), why: "folder cannot be read, new files in it cannot be noticed" });
  return { state: hash.digest("hex"), repository: show(repository), worktree: cwd, base, committed, files, notCovered, unmerged };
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

// Every file that differs from the base, compared byte by byte: committed on this branch, staged, unstaged, untracked or deleted.
function changesSince(snap, base) {
  const before = base === snap.base ? snap.committed : treeOf(snap.worktree, base), changed = new Map();
  for (const p of new Set([...before.keys(), ...snap.files.keys()])) {
    const old = before.get(p) ?? "", { inIndex, onDisk, unread } = snap.files.get(p) ?? { inIndex: "", onDisk: "", unread: SENSITIVE.test(p) };
    const inHead = snap.committed.get(p) ?? "";
    if (onDisk === old && inIndex === old && inHead === old) continue;
    // A staged or committed version that is not the one on disk is reviewed on its own, under the name Git has for it.
    const staged = !unread && inIndex !== old && inIndex !== onDisk, committed = !unread && inHead !== old && inHead !== inIndex && inHead !== onDisk;
    // The key holds a NUL, which no path can, so an entry for a version never replaces one for a file.
    const version = (which, prefix, object) => changed.set(`${which}\0${p}`, { file: prefix + label(p), path: p, what: `${which} version, read it with: git show ${word(object + p)}` });
    // After "git mv" and an edit, the staged version is just the old content under the new name.
    const moved = !old && [...before].some(([q, v]) => v === inIndex && !snap.files.get(q)?.inIndex);
    if (staged && inIndex && !moved) version("staged", ":", ":0:");
    if (committed && inHead) version("committed", "HEAD:", "HEAD:");
    const gone = staged && !inIndex ? ", removed from the index" : committed && !inHead ? ", deleted in the last commit" : "";
    if (onDisk === old && !gone && !unread) continue;
    changed.set(p, { file: label(p), path: p, what: (onDisk === old ? "unchanged on disk" : !onDisk ? "deleted" : !old ? "added" : "modified") + gone, unread, old, onDisk });
  }
  return changed;
}

function scopeOf(purpose, snap, { base, skip }) {
  if (!["code", "repair"].includes(purpose)) {
    if (base || skip.length) fail(`--base and --skip do not apply to a ${purpose} review`);
    return { files: [], skipped: [], changed: new Map(), digest: sha256(`${purpose} ${snap.state}`).slice(0, 16) };
  }
  refuseConflicts(snap.unmerged);
  let from = snap.base;
  if (base) {
    if (base.startsWith("-")) fail("--base needs a commit");
    from = git(snap.worktree, ["merge-base", "HEAD", base], [0, 1]).stdout.trim() || fail(`${base} and HEAD have no common commit`);
  }
  const changed = changesSince(snap, from), all = new Map([...changed.values()].map((c) => [c.file, c])), files = new Map(all), skipped = [];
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
  return { ...scope, changed, digest: sha256(JSON.stringify([purpose, snap.state, scope])).slice(0, 16) };
}

// ---------------------------------------------------------------- the reviewer's answer

// The ID carries the purpose, the time, the worktree and a digest of the scope, so none of them can be swapped later.
const ID = /^dhp-(plan|code|repair|consult)-(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z-[0-9a-f]{8}-([0-9a-f]{8})-([0-9a-f]{16})$/;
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
  answer.contradiction = answer.miscounted || (/^PASS/.test(answer.verdict) ? material : ["CHANGES_REQUIRED", "BLOCK"].includes(answer.verdict) && !material);
  answer.unclear = unclear;
  answer.files = [...new Set(paths.values())];
  return answer;
}

// This script cannot see the project's checks, so it says so where the status is chosen.
const CHECKS = "every check the project requires for this change ran on this code and passed. If one did not run, for whatever reason, the status is BLOCKED";

// The best status this review allows while its findings stand, and what holds it back.
// A finding that is disproved with evidence no longer counts.
function statusFor(verified, a, deferred) {
  if (!verified) return ["REVIEW_PENDING", "the evidence does not hold, see reasons"];
  const { P0, P1, P2 } = a.findings;
  if (P0 + P1 > 0) return ["BLOCKED", "a P0 or P1 is open"];
  if (a.verdict === "BLOCK") return ["BLOCKED", "the verdict is BLOCK, which can mean that the approach is wrong"];
  if (a.verdict === "INCONCLUSIVE") return ["REVIEW_PENDING", "the reviewer reached no conclusion"];
  if (a.unclear.length) return ["REVIEW_PENDING", "the answer uses severity labels or verdicts in a way that cannot be read reliably, see unclear"];
  if (a.miscounted) return ["REVIEW_PENDING", "the findings in the text and the counts in the last line differ"];
  if (a.contradiction) return ["REVIEW_PENDING", "the verdict does not fit the findings"];
  if (P2) return deferred ? ["DONE_WITH_OPEN_P2", null] : ["REVIEW_PENDING", "a P2 is open: fix it, disprove it, or say with --defer-p2 why it is left"];
  return ["DONE", null];
}

// ---------------------------------------------------------------- where the answer came from

function pluginJobs() {
  const base = path.join(os.homedir(), ".claude/plugins/cache/openai-codex/codex");
  let versions = [];
  try { versions = fs.readdirSync(base).filter((v) => fs.existsSync(path.join(base, v, "scripts/codex-companion.mjs"))); } catch { /* reported below */ }
  if (!versions.length) fail("the Codex plugin was not found");
  versions.sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  const companion = path.join(base, versions.at(-1), "scripts/codex-companion.mjs");
  const run = (...args) => {
    try { return JSON.parse(execFileSync(process.execPath, [companion, ...args, "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 28 })); }
    catch { return null; }
  };
  const status = run("status", "--all") ?? fail("the plugin's job list could not be read");
  const jobs = [...(status.running ?? []), status.latestFinished, ...(status.recent ?? [])].filter((j) => j?.id);
  return jobs.map((j) => {
    const stored = ["queued", "running"].includes(j.status) ? null : run("result", j.id)?.storedJob;
    return { ...j, ...(stored ?? {}), answer: stored?.result?.rawOutput ?? "" };
  });
}

// Only full ISO 8601 times with a zone and at most milliseconds, as the plugin writes them. NaN for anything else, including days that do not exist.
function time(text) {
  const m = /^(\d{4}-\d\d-(\d\d))T\d\d:\d\d:\d\d(\.\d{1,3})?(Z|[+-]\d\d:\d\d)$/.exec(text ?? "");
  return m && new Date(`${m[1]}T00:00:00Z`).getUTCDate() === +m[2] ? Date.parse(text) : NaN;
}
const requested = (asked) => Date.UTC(+asked[2], asked[3] - 1, +asked[4], +asked[5], +asked[6], +asked[7]);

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

function fromPlugin(jobs, id, wantedJob, asked) {
  const mentions = jobs.filter((j) => wantedJob ? j.id === wantedJob : j.answer.includes(id) || String(j.summary ?? "").includes(id));
  if (!mentions.length) return { reasons: [wantedJob ? `no record of job ${wantedJob}` : `no Codex job of this chat carries this request ID. Looked in ${process.cwd()}: run check in the folder the review was sent from. The plugin deletes its records when a chat closes`] };
  const done = mentions.filter((j) => j.status === "completed");
  if (!done.length) return { job: mentions[0].id, reasons: [`the Codex job is ${mentions[0].status}, not completed`] };
  if (done.length > 1) return { reasons: [`${done.length} jobs carry this request ID; name one with --job`] };
  const j = done[0];
  return { job: j.id, thread: j.threadId ?? null, session: j.sessionId ?? null, read_only: j.write === false, started: j.startedAt ?? null, completed: j.completedAt ?? null, answer: j.answer, reasons: problemsWith(j, asked) };
}

function release() { // which package this script belongs to, so that a result names the release it came from
  try {
    const self = fileURLToPath(import.meta.url), manifest = fs.readFileSync(path.join(path.dirname(self), "../SHA256SUMS"), "utf8");
    return manifest.split("\n").includes(`${sha256(fs.readFileSync(self))}  scripts/codex-evidence.mjs`) ? sha256(manifest) : "modified";
  } catch { return "unknown"; }
}

function check({ purpose, id, repo, job, outside, deferP2, ...options }) {
  if (deferP2 && deferP2.length < 10) fail("--defer-p2 needs a reason, not a word");
  const snap = snapshot(repo), asked = ID.exec(id ?? ""), reasons = [], jobs = pluginJobs();
  const source = fromPlugin(jobs, id, job, asked);
  reasons.push(...source.reasons);
  if (!asked) reasons.push("this is not a request ID made by this script");
  else if (asked[1] !== purpose) reasons.push(`the request was for ${asked[1]}, not ${purpose}`);
  else if (asked[8] !== worktreeTag(snap)) reasons.push("the request was made for another worktree");
  let scope = null, answer = { findings: null, verdict: null, files: [], unclear: [] };
  try { scope = scopeOf(purpose, snap, options); } catch (e) { if (!(e instanceof Problem)) throw e; reasons.push(e.message); }
  const required = (scope?.files ?? []).map((f) => f.file);
  if (source.answer !== undefined) {
    answer = { ...answer, ...readAnswer(source.answer, snap.worktree, new Set(required)) };
    reasons.push(...answer.reasons);
    if (answer.id && answer.id !== id) reasons.push("the answer belongs to another request");
    if (answer.state && answer.state !== snap.state) reasons.push("the code is not the code that was reviewed");
    else if (scope && asked && asked[1] === purpose && asked[9] !== scope.digest) reasons.push("the review scope is not the one that was requested: repeat --base and --skip exactly");
  }
  const missing = required.filter((f) => !answer.files.includes(f));
  if (answer.id && missing.length) reasons.push(`the reviewer does not list these changed files as read: ${missing.join(", ")}`);

  const verified = reasons.length === 0, changedUnread = [...(scope?.changed.values() ?? [])].filter((c) => c.unread).map((c) => c.file);
  const unknown = outside.filter((f) => !snap.notCovered.some((n) => n.file === f));
  if (unknown.length) fail(`--outside is only for files listed as not covered, not for ${unknown.join(", ")}`);
  const touched = outside.filter((f) => changedUnread.includes(f));
  if (touched.length) fail(`Git shows a change in ${touched.join(", ")}. If it is not part of the task, make a new request with --skip "FILE=unrelated: why"`);
  const ruledOut = [...outside, ...(scope?.skipped ?? []).map((s) => s.file)];
  // A file nobody read may be part of the change, so a code review is complete only once each one is ruled out. A plan or a question has no such change.
  const open = scope?.base ? [...new Set([...snap.notCovered.map((n) => n.file), ...changedUnread])].filter((f) => !ruledOut.includes(f)) : [];
  let [status, why] = statusFor(verified, answer, deferP2);
  if (open.length && status.startsWith("DONE")) [status, why] = ["REVIEW_PENDING", "nobody read the files in undecided"];
  return {
    verified, reasons, request: id, purpose, provider: "codex", route: "plugin", release: release(),
    repository: snap.repository, worktree: snap.worktree, state: snap.state, reviewed_state: answer.state ?? null,
    job: source.job ?? null, thread: source.thread ?? null, session: source.session ?? null, read_only: source.read_only ?? null,
    started: source.started ?? null, completed: source.completed ?? null,
    verdict: answer.verdict, findings: answer.findings, contradiction: answer.contradiction ?? null, unclear: answer.unclear,
    compared_with: scope?.base ?? null, files_to_review: scope?.files ?? [], files_missing: missing, files_read: answer.files,
    skipped: scope?.skipped ?? [],
    not_covered: listed(snap.notCovered), declared_outside: outside, undecided: open, deferred_p2: deferP2 ?? null,
    best_status: status, held_back_by: why, only_if: scope?.base && status.startsWith("DONE") ? CHECKS : null,
  };
}

// ---------------------------------------------------------------- command line

const quote = (s) => (/^[\w./:@+-]+$/.test(s) ? s : `'${s.replaceAll("'", "'\\''")}'`);

function request(purpose, repo, options) {
  const s = snapshot(repo, ["code", "repair"].includes(purpose)), scope = scopeOf(purpose, s, options);
  const id = `dhp-${purpose}-${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}-${randomBytes(4).toString("hex")}-${worktreeTag(s)}-${scope.digest}`;
  const again = [...(options.base ? ["--base", scope.base] : []), ...options.skip.flatMap((x) => ["--skip", x]), ...(options.repoGiven ? ["--repo", s.worktree] : [])];
  const lines = (title, list) => (list.length ? `\n${title}\n${list.map((x) => `- ${x}`).join("\n")}` : "");
  console.log(`Request ID: ${id}
Worktree: ${s.worktree}${scope.base ? `\nCompared with: ${scope.base}` : ""}${s.notCovered.length ? `\nNot covered: ${listed(s.notCovered).join("; ")}` : ""}
Check afterwards: codex-evidence.sh check ${[purpose, id, ...again].map(quote).join(" ")}

Begin the prompt with: Review request ${id}.
End the prompt with:${lines("Inspect every one of these changed files: its content and how it differs from " + (scope.base?.startsWith("unborn") ? "an empty repository" : `commit ${scope.base}`) + `. For a deleted file, read the old content with "git show ${scope.base}:FILE".`, scope.files.map((f) => `${f.file} (${f.what})`))}${
  lines("The author left these changed files out. If a reason is wrong, report that as a finding:", scope.skipped.map((f) => `${f.file} (${f.why})`))}${
  lines("These files must not be opened. If the change involves one of them, report that as a finding:", s.notCovered.map((n) => n.file))}
Write each open finding on its own line, starting with its label: "[P1] file:line - ...". If there is none, write "No findings." Use the labels P0 to P3 and the verdict words only there and in the last line. Describe examples, comparisons and earlier findings without them, or the review cannot be counted. Then write the line "Files read:" and below it the path of every file you did inspect, one per line with nothing else on the line${scope.files.length ? ". Write each path as in the list above, without the brackets. Name files, not folders, and leave out any file you could not inspect" : ""}. End with exactly one line, with your verdict and your number of findings filled in, and nothing after it:
DHP-REVIEW ${id} ${s.state} VERDICT P0=0 P1=0 P2=0 P3=0`);
}

function main(argv) {
  const [command, ...rest] = argv, options = { skip: [], outside: [] }, words = [];
  for (let i = 0; i < rest.length; i++) {
    const name = rest[i].slice(2), value = () => (rest[++i]?.trim() ? rest[i] : fail(`--${name} needs a value`));
    if (["--skip", "--outside"].includes(rest[i])) options[name].push(value()); // exact, because a file name can begin with a space
    else if (["--repo", "--job", "--base", "--defer-p2"].includes(rest[i])) options[name] = value().trim();
    else words.push(rest[i]);
  }
  const repo = options.repo ?? process.cwd(), { skip, base, outside } = options;
  const scoped = base || skip.length, checking = options.job || outside.length || options["defer-p2"];
  if (command === "state" && !words.length && !scoped && !checking) {
    const s = snapshot(repo);
    for (const n of listed(s.notCovered)) console.error(`Not covered: ${n}`);
    console.log(s.state);
  } else if (command === "request" && PURPOSES.includes(words[0]) && words.length === 1 && !checking) {
    request(words[0], repo, { base, skip, repoGiven: options.repo !== undefined });
  } else if (command === "check" && PURPOSES.includes(words[0]) && words.length === 2) {
    const result = check({ purpose: words[0], id: words[1], repo, job: options.job, outside, base, skip, deferP2: options["defer-p2"] });
    console.log(JSON.stringify(result, null, 1));
    process.exitCode = result.verified ? 0 : 1;
  } else {
    console.error(`Usage: codex-evidence.sh state | request PURPOSE [SCOPE] | check PURPOSE ID [SCOPE] [--job JOB] [--outside FILE]... [--defer-p2 REASON]   [--repo DIR]
PURPOSE: plan, code, repair, consult
SCOPE, for code and repair: [--base COMMIT] [--skip "FILE=KIND: why"]...   KIND: ${KINDS.replaceAll("|", ", ")}`);
    process.exitCode = 2;
  }
}
try { main(process.argv.slice(2)); } catch (e) {
  if (!(e instanceof Problem) && !e.code) throw e;
  console.error(`Failed: ${e.message}`); process.exitCode = 1;
}
