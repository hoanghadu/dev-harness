// Offline regression tests: node tests/run.mjs [filter]
// Everything happens in one disposable folder that is removed at the end. No provider is called.
// Exit code 1 if any check fails. Runs on macOS and Linux; needs node, git and sh.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TOP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), "dhp-tests-")));
const RULE = ".claude/rules/dev-harness.md", PKG = ".dev-harness", STORE = ".dev-harness-backups";
const results = [], filter = process.argv[2] ?? "";
let counter = 0;

class Skip extends Error {}
function test(id, name, body) {
  if (filter && !`${id} ${name}`.includes(filter)) return;
  const dir = path.join(TOP, String(++counter)); fs.mkdirSync(dir);
  let result = "PASS", note = "";
  try { body(dir); } catch (e) { result = e instanceof Skip ? "SKIP" : "FAIL"; note = e.message; }
  results.push({ id, name, result, note });
  console.log(`${result}  ${id}  ${name}${note ? `\n      ${note.replace(/\n/g, "\n      ")}` : ""}`);
}
const ok = (value, message) => { if (!value) throw new Error(message); };
const same = (a, b, message) => ok(a === b, `${message}: expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`);
const has = (r, text) => ok(r.all.includes(text), `output lacks "${text}":\n${r.all}`);
const exit = (r, code) => same(r.code, code, `exit code (output: ${r.all.trim()})`);

const read = (f) => fs.readFileSync(f, "utf8");
const write = (f, text) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const sha = (f) => createHash("sha256").update(fs.readFileSync(f)).digest("hex");
function run(cmd, args, { cwd = TOP, env = {}, input } = {}) {
  const r = spawnSync(cmd, args, { cwd, encoding: "utf8", input, env: { PATH: process.env.PATH, TMPDIR: TOP, HOME: TOP, GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1", ...env } });
  if (r.error) throw r.error;
  return { code: r.status, out: r.stdout, all: r.stdout + r.stderr };
}
function tree(root) { // every path below root with its type and content, to prove that nothing changed
  const out = [];
  const walk = (d) => {
    for (const n of fs.readdirSync(d).sort()) {
      const f = path.join(d, n), s = fs.lstatSync(f);
      out.push(`${path.relative(root, f)} ${s.isSymbolicLink() ? `-> ${fs.readlinkSync(f)}` : s.isDirectory() ? "dir" : `${(s.mode & 0o777).toString(8)} ${sha(f)}`}`);
      if (s.isDirectory()) walk(f);
    }
  };
  walk(root);
  return out.join("\n");
}

// ------------------------------------------------------------------ installer

const copyPackage = (to) => { fs.cpSync(PACKAGE, to, { recursive: true }); return to; };
function home(dir) { const h = path.join(dir, "home with space"); fs.mkdirSync(h); return h; }
const installer = (h, args, { from = PACKAGE, env = {} } = {}) => run("sh", [path.join(from, "scripts/install.sh"), ...args], { env: { HOME: h, ...env } });
const installed = (dir) => { const h = home(dir), r = installer(h, ["install"]); exit(r, 0); return h; };
const backupId = (r) => /Backup: (\S+)/.exec(r.all)?.[1] ?? ok(false, `no backup named in: ${r.all}`);
const manifest = (root) => path.join(root, "SHA256SUMS");
function sign(root) { // regenerate a manifest after changing a copy
  const list = read(manifest(root)).trim().split("\n").map((l) => l.slice(66));
  fs.writeFileSync(manifest(root), list.map((f) => `${sha(path.join(root, f))}  ${f}\n`).join(""));
}
function otherVersion(dir, version = "1.0.0") { // a consistent package with other contents
  const p = copyPackage(path.join(dir, `package-${version}`));
  fs.writeFileSync(path.join(p, "VERSION"), `${version}\n`);
  for (const f of ["rules/development.md", "README.md", "docs/rollback.md"]) fs.appendFileSync(path.join(p, f), `\nversion ${version}\n`);
  sign(p);
  return p;
}
function shim(dir, name, body) { // put a replacement for one tool first on PATH; $n counts its calls
  const real = run("sh", ["-c", `command -v ${name}`]).out.trim(), bin = path.join(dir, "bin");
  write(path.join(bin, name), `#!/bin/sh\nreal=${real}\ncount="${dir}/count"\nn=$(($(cat "$count" 2>/dev/null || echo 0) + 1)); echo $n > "$count"\n${body}\nexec "$real" "$@"\n`);
  fs.chmodSync(path.join(bin, name), 0o755);
  return { PATH: `${bin}:${process.env.PATH}` };
}

test("F01", "valid installation verifies, with its release id", (d) => {
  const h = installed(d), r = installer(h, ["verify", sha(manifest(PACKAGE))]);
  exit(r, 0); has(r, "active rule matches");
  exit(installer(h, ["verify", "0".repeat(64)]), 1);
});
const pack = (h) => `${h}/${PKG}`, original = () => read(manifest(PACKAGE));
const damage = {
  "empty manifest": [(h) => fs.writeFileSync(manifest(pack(h)), ""), "missing from manifest: VERSION"],
  "missing manifest": [(h) => fs.rmSync(manifest(pack(h))), "SHA256SUMS is missing"],
  "truncated manifest": [(h) => fs.writeFileSync(manifest(pack(h)), `${original().split("\n").slice(0, 3).join("\n")}\n`), "missing from manifest: tests/run.mjs"],
  "one entry that joins two names": [(h) => {
    const p = pack(h), joined = "CHANGELOG.md LIMITATIONS.md"; fs.renameSync(`${p}/CHANGELOG.md`, `${p}/${joined}`);
    fs.writeFileSync(manifest(p), original().replace(/^.*  CHANGELOG\.md\n/m, "").replace(/^.*  LIMITATIONS\.md$/m, `${sha(`${p}/${joined}`)}  ${joined}`));
  }, "unexpected entry: CHANGELOG.md LIMITATIONS.md"],
  "script that is not executable": [(h) => fs.chmodSync(`${pack(h)}/scripts/codex-evidence.sh`, 0o644), "not executable: scripts/codex-evidence.sh"],
  "duplicate entry": [(h) => fs.appendFileSync(manifest(pack(h)), `${original().split("\n")[0]}\n`), "duplicate entry: ARCHITECTURE.md"],
  "missing package file": [(h) => fs.rmSync(`${pack(h)}/rules/review.md`), "missing file: rules/review.md"],
  "edited package file": [(h) => fs.appendFileSync(`${pack(h)}/rules/review.md`, "x"), "changed file: rules/review.md"],
  "missing active rule": [(h) => fs.rmSync(`${h}/${RULE}`), "the active rule is missing"],
  "modified active rule": [(h) => fs.appendFileSync(`${h}/${RULE}`, "x"), "the active rule differs"],
  "unexpected entry": [(h) => { write(`${pack(h)}/extra.md`, "x"); fs.appendFileSync(manifest(pack(h)), `${sha(`${pack(h)}/extra.md`)}  extra.md\n`); }, "unexpected entry: extra.md"],
  "invalid checksum": [(h) => fs.writeFileSync(manifest(pack(h)), original().replace(/^./, "Z")), "malformed checksum line"],
  "short checksum": [(h) => fs.writeFileSync(manifest(pack(h)), original().replace(/^../, "")), "malformed checksum line"],
  "parent path in manifest": [(h) => fs.appendFileSync(manifest(pack(h)), `${"a".repeat(64)}  ../victim\n`), "unsafe path in manifest"],
  "absolute path in manifest": [(h) => fs.appendFileSync(manifest(pack(h)), `${"a".repeat(64)}  /etc/hosts\n`), "unsafe path in manifest"],
  "package file replaced by a link": [(h) => { fs.renameSync(`${pack(h)}/README.md`, `${h}/r`); fs.symlinkSync(`${h}/r`, `${pack(h)}/README.md`); }, "is a link"],
  "package file replaced by a folder": [(h) => { fs.rmSync(`${pack(h)}/README.md`); fs.mkdirSync(`${pack(h)}/README.md`); }, "not an ordinary file"],
};
for (const [name, [change, message]] of Object.entries(damage)) {
  test("F01", `verify rejects: ${name}`, (d) => {
    const h = installed(d); change(h);
    const r = installer(h, ["verify"]); exit(r, 1); has(r, message);
  });
}
test("F01", "verify ignores an unrelated user file, and removal keeps it", (d) => {
  const h = installed(d); write(`${pack(h)}/my-notes.md`, "mine"); write(`${h}/.claude/rules/other.md`, "mine");
  exit(installer(h, ["verify"]), 0); exit(installer(h, ["remove"]), 0);
  same(read(`${pack(h)}/my-notes.md`), "mine", "note"); same(read(`${h}/.claude/rules/other.md`), "mine", "other rule");
});
test("F01", "install refuses a damaged package and changes nothing", (d) => {
  const h = home(d), p = copyPackage(`${d}/p`); fs.appendFileSync(`${p}/README.md`, "x");
  const r = installer(h, ["install"], { from: p }); exit(r, 1); has(r, "changed file: README.md"); same(tree(h), "", "home");
});
test("F01", "install repairs a script that lost its executable bit", (d) => {
  const h = installed(d), f = `${pack(h)}/scripts/codex-evidence.sh`; fs.chmodSync(f, 0o644);
  const r = installer(h, ["install"]); exit(r, 0); has(r, "1 file(s) changed"); same(fs.statSync(f).mode & 0o777, 0o755, "mode"); exit(installer(h, ["verify"]), 0);
});
test("F01", "a half-finished upgrade does not verify", (d) => {
  const h = home(d); exit(installer(h, ["install"], { from: otherVersion(d) }), 0);
  for (const f of ["README.md", "VERSION"]) fs.copyFileSync(`${PACKAGE}/${f}`, `${pack(h)}/${f}`);
  exit(installer(h, ["verify"]), 1);
});

const links = { ".claude": ".claude", ".claude/rules": ".claude/rules", "package folder": PKG, "package subfolder": `${PKG}/rules`, "backup folder": STORE };
for (const [name, where] of Object.entries(links)) for (const action of ["install", "disable", "remove", "restore"]) {
  if (action === "disable" && name.startsWith("package")) continue; // disable does not write to the package folder
  test("F03", `${action} does not write through a linked ${name}`, (d) => {
    const h = home(d), away = `${d}/elsewhere`;
    const id = backupId(installer(h, ["install"], { from: otherVersion(d) }));
    fs.renameSync(`${h}/${where}`, away); fs.symlinkSync(away, `${h}/${where}`);
    const before = tree(away), r = installer(h, action === "restore" ? [action, id] : [action]);
    exit(r, 1); has(r, "is a link"); same(tree(away), before, "folder behind the link");
    ok(fs.lstatSync(`${h}/${where}`).isSymbolicLink(), "the link was replaced");
  });
}
test("F03", "a linked active rule is reported and preserved", (d) => {
  const h = home(d); write(`${h}/mine.md`, "mine"); fs.mkdirSync(`${h}/.claude/rules`, { recursive: true }); fs.symlinkSync(`${h}/mine.md`, `${h}/${RULE}`);
  const before = tree(h);
  for (const a of ["install", "verify", "disable", "remove"]) exit(installer(h, [a]), 1);
  same(tree(h), before, "home");
});
test("F03", "disable neither reads nor saves anything but the rule", (d) => {
  for (const file of ["README.md", "VERSION"]) {
    const h = path.join(d, file); fs.mkdirSync(h); exit(installer(h, ["install"]), 0); write(`${d}/private`, "private text");
    fs.rmSync(`${pack(h)}/${file}`); fs.symlinkSync(`${d}/private`, `${pack(h)}/${file}`);
    const b = `${h}/${STORE}/${backupId(installer(h, ["disable"]))}`;
    ok(!fs.existsSync(`${b}/files/${PKG}`) && !read(`${b}/record`).includes("private"), "the linked file was read");
    ok(!fs.existsSync(`${h}/${RULE}`), "the policy is still on");
  }
});
test("F03", "a folder where a file belongs, and a file where a folder belongs", (d) => {
  const a = path.join(d, "a"), b = path.join(d, "b"); fs.mkdirSync(`${a}/${RULE}`, { recursive: true }); write(`${b}/.claude/rules`, "a file");
  for (const h of [a, b]) { const before = tree(h); exit(installer(h, ["install"]), 1); same(tree(h), before, h); }
});
test("F03", "a link that appears during installation is not followed", (d) => {
  const h = home(d), away = `${d}/elsewhere`; fs.mkdirSync(away); fs.mkdirSync(`${h}/.claude/rules`, { recursive: true });
  const env = shim(d, "mv", `[ $n -ne 3 ] || { rmdir "${h}/.claude/rules"; ln -s "${away}" "${h}/.claude/rules"; }`);
  const r = installer(h, ["install"], { env }); exit(r, 1); has(r, "is a link"); same(tree(away), "", "folder behind the link");
});
test("F03", "an edit made during installation is not overwritten", (d) => {
  const h = home(d); exit(installer(h, ["install"], { from: otherVersion(d) }), 0);
  const env = shim(d, "mv", `[ $n -ne 1 ] || echo "edited just now" >> "${h}/${RULE}"`);
  const r = installer(h, ["install"], { env }); exit(r, 1); has(r, "changed by someone else");
  ok(read(`${h}/${RULE}`).endsWith("edited just now\n"), "the edit was lost");
});

const resign = (b, text) => { fs.writeFileSync(`${b}/record`, text); fs.writeFileSync(`${b}/record.sha256`, sha(`${b}/record`)); };
test("F06", "fresh install, then remove, leaves only private backups", (d) => {
  const h = installed(d); exit(installer(h, ["remove"]), 0);
  ok(!fs.existsSync(pack(h)) && !fs.existsSync(`${h}/${RULE}`), "files are left");
  same((fs.statSync(`${h}/${STORE}`).mode & 0o777).toString(8), "700", "backup folder mode");
});
test("F06", "upgrade, repeat, then restore returns the exact old state", (d) => {
  const h = home(d); write(`${h}/.claude/CLAUDE.md`, "mine"); exit(installer(h, ["install"], { from: otherVersion(d) }), 0);
  const view = () => tree(h).split("\n").filter((l) => !l.startsWith(STORE)).join("\n"), old = view();
  const id = backupId(installer(h, ["install"])), now = view(); ok(old !== now, "the upgrade changed nothing");
  const again = installer(h, ["install"]); exit(again, 0); has(again, "0 file(s) changed"); same(view(), now, "repeated install");
  exit(installer(h, ["restore", id]), 0); same(view(), old, "restored state");
  const twice = installer(h, ["restore", id]); exit(twice, 0); has(twice, "Already in the state"); same(view(), old, "repeated restore");
});
test("F06", "a personalised rule is saved, reported and can be restored", (d) => {
  const h = home(d); write(`${h}/${RULE}`, "my own rule\n"); fs.chmodSync(`${h}/${RULE}`, 0o600);
  const r = installer(h, ["install"]); exit(r, 0); has(r, `You had edited ${RULE}`);
  exit(installer(h, ["restore", backupId(r)]), 0);
  same(read(`${h}/${RULE}`), "my own rule\n", "rule"); same(fs.statSync(`${h}/${RULE}`).mode & 0o777, 0o600, "mode");
  ok(!fs.existsSync(pack(h)), "package files are left");
});
test("F06", "restore stops at a later edit and changes nothing", (d) => {
  const h = home(d); exit(installer(h, ["install"], { from: otherVersion(d) }), 0);
  const id = backupId(installer(h, ["install"]));
  fs.appendFileSync(`${h}/${RULE}`, "later edit\n");
  const before = tree(h), r = installer(h, ["restore", id]);
  exit(r, 3); has(r, "Conflict"); same(tree(h), before, "home");
  fs.copyFileSync(`${PACKAGE}/rules/development.md`, `${h}/${RULE}`); exit(installer(h, ["restore", id]), 0); same(read(`${pack(h)}/VERSION`), "1.0.0\n", "version after the documented way out");
});
test("F06", "restore stops at a changed mode", (d) => {
  const h = home(d); exit(installer(h, ["install"], { from: otherVersion(d) }), 0);
  const id = backupId(installer(h, ["install"])); fs.chmodSync(`${h}/${RULE}`, 0o600);
  const before = tree(h), r = installer(h, ["restore", id]); exit(r, 3); same(tree(h), before, "home");
});
for (const action of ["restore", "disable", "remove", "install"]) test("F06", `${action} keeps an edit made between its check and its backup`, (d) => {
  const h = home(d), old = otherVersion(d); exit(installer(h, ["install"], { from: old }), 0); const id = backupId(installer(h, ["install"]));
  const env = shim(d, "date", `[ $n -ne 1 ] || echo "edited just now" >> "${h}/${RULE}"`); // date is first called for the backup name
  const r = installer(h, action === "restore" ? [action, id] : [action], { env, from: action === "install" ? old : PACKAGE });
  exit(r, 1); has(r, "was changed just now"); ok(read(`${h}/${RULE}`).endsWith("edited just now\n"), "the edit was lost");
});
test("F06", "undoing a repair of one file ignores later edits to others", (d) => {
  const h = installed(d), f = `${pack(h)}/scripts/codex-evidence.sh`; fs.chmodSync(f, 0o644); const id = backupId(installer(h, ["install"]));
  fs.appendFileSync(`${pack(h)}/README.md`, "mine"); exit(installer(h, ["restore", id]), 0);
  same(fs.statSync(f).mode & 0o777, 0o644, "mode"); ok(read(`${pack(h)}/README.md`).endsWith("mine"), "the edit was lost");
});
test("F06", "the documented way out of a conflict touches only the file in conflict", (d) => {
  const h = installed(d), name = "scripts/codex-evidence.sh", f = `${pack(h)}/${name}`; fs.chmodSync(f, 0o644); const id = backupId(installer(h, ["install"]));
  fs.appendFileSync(f, "mine"); fs.appendFileSync(`${pack(h)}/README.md`, "mine"); const r = installer(h, ["restore", id]); exit(r, 3); has(r, `after the change ${sha(`${PACKAGE}/${name}`)}:755`);
  fs.copyFileSync(`${PACKAGE}/${name}`, f); fs.chmodSync(f, 0o755); exit(installer(h, ["restore", id]), 0);
  same(fs.statSync(f).mode & 0o777, 0o644, "mode"); ok(read(`${pack(h)}/README.md`).endsWith("mine"), "the other edit was lost");
});
test("F17", "the documented way out also works for undoing a restore, and for a file that did not exist", (d) => {
  const h = home(d), rule = `${h}/${RULE}`; write(rule, "my own rule\n"); fs.chmodSync(rule, 0o600);
  const first = backupId(installer(h, ["install"])), undo = /undone too: (\S+)/.exec(installer(h, ["restore", first]).all)[1];
  fs.appendFileSync(rule, "later edit\n"); write(`${h}/.claude/rules/other.md`, "other\n");
  const before = tree(h), r = installer(h, ["restore", undo]); exit(r, 3); same(tree(h), before, "home");
  fs.renameSync(`${h}/.claude/rules`, `${h}/away`); const gone = installer(h, ["restore", undo]); exit(gone, 3); has(gone, "now -,"); // the whole folder was deleted
  const files = read(`${PACKAGE}/docs/rollback.md`); ok(files.includes("mkdir -p ~/.claude/rules") && files.includes("cp -p ~/.dev-harness-backups/BACKUP/files/FILE ~/FILE"), "the steps below are not in docs/rollback.md");
  exit(run("mkdir", ["-p", `${h}/.claude/rules`]), 0); exit(run("cp", ["-p", `${h}/${STORE}/${undo}/files/${RULE}`, rule]), 0); same(fs.statSync(rule).mode & 0o777, 0o644, "mode of the copy, here of the installed rule");
  fs.copyFileSync(`${h}/away/other.md`, `${h}/.claude/rules/other.md`); exit(installer(h, ["restore", undo]), 0);
  exit(installer(h, ["verify"]), 0); same(read(`${h}/.claude/rules/other.md`), "other\n", "another file");
  fs.appendFileSync(`${pack(h)}/VERSION`, "x"); const s = installer(h, ["restore", first]); exit(s, 3); has(s, "backup -,"); fs.rmSync(`${pack(h)}/VERSION`); exit(installer(h, ["restore", first]), 0);
  same(read(rule), "my own rule\n", "rule"); same(fs.statSync(rule).mode & 0o777, 0o600, "mode"); ok(!fs.existsSync(pack(h)), "package files are left");
});
test("F06", "a backup written by 1.0.1 can be restored, and still protects later edits", (d) => {
  const h = home(d); exit(installer(h, ["install"], { from: otherVersion(d) }), 0); const old = sha(`${h}/${RULE}`);
  const id = backupId(installer(h, ["install"])), b = `${h}/${STORE}/${id}`; // rewrite its record in the older format, which lists every file
  const lines = read(`${b}/record`).replace("format 2", "format 1").replace(/^files .*\n/m, "").replace(/^file (\w+):(\d+) (\w+):\d+ /gm, "file $1 $3 $2 ").split("\n");
  const all = original().trim().split("\n").map((l) => `${PKG}/${l.slice(66)}`).filter((f) => !lines.some((l) => l.endsWith(` ${f}`)));
  ok(all.length > 5, "no unchanged files"); const at = lines.findIndex((l) => l.startsWith("verified"));
  lines.splice(at, 0, ...all.map((f) => { write(`${b}/files/${f}`, read(`${h}/${f}`)); const m = (fs.statSync(`${h}/${f}`).mode & 0o777).toString(8), x = sha(`${h}/${f}`); return `file ${x} ${x} ${m} ${f}`; }));
  resign(b, lines.join("\n"));
  const refusedAfter = (change, undo) => { change(); const before = tree(h); exit(installer(h, ["restore", id]), 3); same(tree(h), before, "home"); undo(); };
  refusedAfter(() => fs.appendFileSync(`${h}/${RULE}`, "x"), () => fs.copyFileSync(`${PACKAGE}/rules/development.md`, `${h}/${RULE}`));
  refusedAfter(() => fs.chmodSync(`${h}/${all[0]}`, 0o600), () => fs.chmodSync(`${h}/${all[0]}`, 0o644));
  exit(installer(h, ["restore", id]), 0); same(sha(`${h}/${RULE}`), old, "rule"); same(read(`${pack(h)}/VERSION`), "1.0.0\n", "version");
});
const broken = {
  "missing entry": (b) => fs.rmSync(`${b}/files/${RULE}`),
  "damaged copy": (b) => fs.appendFileSync(`${b}/files/${RULE}`, "x"),
  "damaged record": (b) => fs.appendFileSync(`${b}/record`, "x"),
  "shortened record with a new checksum": (b) => resign(b, read(`${b}/record`).replace(/^file .*\n/m, "")),
  "foreign path in the record": (b) => resign(b, read(`${b}/record`).replace(` ${RULE}\n`, " .zshrc\n")),
  "unfinished backup": (b) => fs.rmSync(`${b}/record.sha256`),
};
for (const [name, change] of Object.entries(broken)) {
  test("F06", `restore refuses a backup with: ${name}`, (d) => {
    const h = home(d); exit(installer(h, ["install"], { from: otherVersion(d) }), 0);
    const id = backupId(installer(h, ["install"])); change(`${h}/${STORE}/${id}`);
    const before = tree(h); exit(installer(h, ["restore", id]), 1); same(tree(h), before, "home");
  });
}
test("F06", "restore accepts only a backup name", (d) => { const h = installed(d); for (const n of ["../x", "/tmp", "", ".."]) exit(installer(h, ["restore", n]), 2); });
test("F17", "a file put back by hand is not in the backup of the restore, as the guide says", (d) => {
  const h = installed(d), rule = `${h}/${RULE}`, off = backupId(installer(h, ["disable"])), copy = (id, f) => { fs.mkdirSync(path.dirname(`${h}/${f}`), { recursive: true }); fs.copyFileSync(`${h}/${STORE}/${id}/files/${f}`, `${h}/${f}`); };
  write(rule, "mine\n"); exit(installer(h, ["restore", off]), 3); copy(off, RULE); has(installer(h, ["restore", off]), "Already in the state"); exit(installer(h, ["verify"]), 0); // one file: nothing left to restore, no new backup
  fs.mkdirSync(`${d}/2`); const g = home(`${d}/2`); exit(installer(g, ["install"], { from: otherVersion(d) }), 0); const up = backupId(installer(g, ["install"]));
  fs.appendFileSync(`${g}/${RULE}`, "mine\n"); exit(installer(g, ["restore", up]), 3); fs.copyFileSync(`${g}/${STORE}/${up}/files/${RULE}`, `${g}/${RULE}`);
  const undo = /undone too: (\S+)/.exec(installer(g, ["restore", up]).all)[1], record = read(`${g}/${STORE}/${undo}/record`); ok(!record.includes(RULE) && record.includes("/VERSION\n"), record);
  ok(/A file you put back by hand is not part of the backup/.test(read(`${PACKAGE}/docs/rollback.md`)), "the guide does not say so");
});
for (const [name, body] of [["a failing mv", "[ $n -ne 3 ] || exit 1"], ["a kill", "[ $n -ne 3 ] || { kill -9 $PPID; exit 1; }"]]) {
  test("F06", `installation interrupted by ${name} is not reported as done and can be undone`, (d) => {
    const h = home(d); exit(installer(h, ["install"], { from: otherVersion(d) }), 0); const old = sha(`${h}/${RULE}`);
    const r = installer(h, ["install"], { env: shim(d, "mv", body) });
    ok(r.code !== 0 && !r.all.includes("Installed version"), "reported success"); exit(installer(h, ["verify"]), 1);
    const id = fs.readdirSync(`${h}/${STORE}`).find((n) => read(`${h}/${STORE}/${n}/record`).includes("\nfrom 1.0.0\n"));
    exit(installer(h, ["restore", id]), 0);
    same(read(`${pack(h)}/VERSION`), "1.0.0\n", "version"); same(sha(`${h}/${RULE}`), old, "rule");
    exit(installer(h, ["install"]), 0); exit(installer(h, ["verify"]), 0);
  });
}
test("F06", "disable switches off only the rule, install switches it on again", (d) => {
  const h = installed(d); exit(installer(h, ["disable"]), 0);
  ok(!fs.existsSync(`${h}/${RULE}`) && fs.existsSync(`${pack(h)}/VERSION`), "wrong files removed");
  exit(installer(h, ["verify"]), 1); exit(installer(h, ["disable"]), 0);
  exit(installer(h, ["install"], { from: pack(h) }), 0); exit(installer(h, ["verify"]), 0);
});
test("F06", "remove keeps edited package files and says it is not complete", (d) => {
  const h = installed(d); fs.appendFileSync(`${pack(h)}/README.md`, "mine");
  const r = installer(h, ["remove"]); exit(r, 1); has(r, "Kept your edited");
  ok(!fs.existsSync(`${h}/${RULE}`) && read(`${pack(h)}/README.md`).endsWith("mine"), "wrong result");
});
test("F06", "a manifest cannot make remove delete an unrelated file", (d) => {
  const h = installed(d); write(`${h}/victim`, "v"); fs.appendFileSync(manifest(pack(h)), `${sha(`${h}/victim`)}  ../victim\n`);
  exit(installer(h, ["remove"]), 0); same(read(`${h}/victim`), "v", "victim");
});
test("F06", "an unwritable home fails without a success message", (d) => {
  if (process.getuid?.() === 0) throw new Skip("root ignores file modes");
  const h = home(d); fs.chmodSync(h, 0o500);
  try { const r = installer(h, ["install"]); ok(r.code !== 0 && !r.all.includes("Installed"), r.all); same(tree(h), "", "home"); } finally { fs.chmodSync(h, 0o700); }
});

// ------------------------------------------------------------------ fingerprint

const evidence = (cwd, args, env = {}) => run("sh", [path.join(PACKAGE, "scripts/codex-evidence.sh"), ...args], { cwd, env });
const git = (cwd, ...args) => { const r = run("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "init.defaultBranch=main", ...args], { cwd }); ok(r.code === 0, `git ${args.join(" ")}: ${r.all}`); return r.out; };
const inGit = (r, name) => path.resolve(r, git(r, "rev-parse", "--git-path", name).trim());
function repo(dir, name = "repo") {
  const r = path.join(dir, name); fs.mkdirSync(r); git(r, "init", "-q");
  write(`${r}/a.js`, "one\n"); write(`${r}/sub/b.js`, "two\n"); git(r, "add", "."); git(r, "commit", "-qm", "first");
  return r;
}
const state = (cwd, env) => { const r = evidence(cwd, ["state"], env); exit(r, 0); ok(/^[0-9a-f]{64}\n$/.test(r.out), `not a full fingerprint: ${r.out}`); return r.out.trim(); };
const refused = (r) => { exit(r, 1); same(r.out, "", "printed something that looks like a fingerprint"); };
const changes = (name, act, setup = () => {}) => test("F02", `fingerprint changes: ${name}`, (d) => {
  const r = repo(d); setup(r); const a = state(r); act(r); const b = state(r);
  ok(a !== b, "it did not change"); same(state(r), b, "repeated");
});

test("F02", "clean repository, repeated and from a subfolder", (d) => { const r = repo(d); same(state(r), state(r), "repeated"); same(state(`${r}/sub`), state(r), "subfolder"); });
changes("modified tracked file", (r) => write(`${r}/a.js`, "changed\n"));
changes("same size and time, other content", (r) => { const t = fs.statSync(`${r}/a.js`); write(`${r}/a.js`, "eno\n"); fs.utimesSync(`${r}/a.js`, t.atime, t.mtime); });
changes("new untracked file", (r) => write(`${r}/new.js`, "x"));
const odd = (r) => `${r}/od d "q" é\nline.js`;
changes("untracked file with spaces, quotes, newline and accents", (r) => write(odd(r), "y"), (r) => write(odd(r), "x"));
changes("staged content hidden behind the old file", (r) => { write(`${r}/a.js`, "staged\n"); git(r, "add", "a.js"); write(`${r}/a.js`, "one\n"); });
changes("deleted file", (r) => fs.rmSync(`${r}/a.js`));
changes("staged deletion", (r) => git(r, "rm", "-q", "a.js"));
test("F02", "git rm --cached with the file kept is a change", (d) => { const r = repo(d), a = state(r); git(r, "rm", "-q", "--cached", "a.js"); ok(state(r) !== a, "it did not change"); });
changes("mode change", (r) => fs.chmodSync(`${r}/a.js`, 0o755));
changes("link target", (r) => { fs.rmSync(`${r}/l`); fs.symlinkSync("sub/b.js", `${r}/l`); }, (r) => fs.symlinkSync("a.js", `${r}/l`));
changes("new commit", (r) => git(r, "commit", "-q", "--allow-empty", "-m", "second"));
test("F02", "staging a file without changing it keeps the fingerprint", (d) => {
  const r = repo(d); write(`${r}/a.js`, "x\n"); write(`${r}/n.js`, "n\n");
  const a = state(r); git(r, "add", "."); same(state(r), a, "after git add");
});
test("F02", "repository without a commit", (d) => { const r = `${d}/r`; fs.mkdirSync(r); git(r, "init", "-q"); const a = state(r); write(`${r}/x`, "1"); ok(state(r) !== a, "it did not change"); });
test("F02", "two worktrees with the same content differ", (d) => { const r = repo(d); git(r, "worktree", "add", "-q", `${d}/w2`); ok(state(r) !== state(`${d}/w2`), "same fingerprint"); });
test("F02", "refuses a folder that is not a repository", (d) => refused(evidence(d, ["state"])));
test("F02", "refuses a repository with a damaged HEAD or index", (d) => {
  const a = repo(d, "a"), b = repo(d, "b");
  fs.writeFileSync(inGit(a, "refs/heads/main"), "garbage\n"); fs.writeFileSync(inGit(b, "index"), "garbage");
  refused(evidence(a, ["state"])); refused(evidence(b, ["state"]));
});
for (const command of ["rev-parse", "ls-files", "ls-tree"]) {
  test("F02", `refuses when git ${command} fails`, (d) => {
    const r = repo(d); refused(evidence(r, ["state"], shim(d, "git", `for a in "$@"; do [ "$a" != ${command} ] || exit 7; done`)));
  });
}
test("F02", "refuses when git is missing", (d) => {
  const r = repo(d), bin = `${d}/only`; fs.mkdirSync(bin);
  fs.symlinkSync(run("sh", ["-c", "command -v dirname"]).out.trim(), `${bin}/dirname`); fs.symlinkSync(process.execPath, `${bin}/node`);
  refused(run("/bin/sh", [`${PACKAGE}/scripts/codex-evidence.sh`, "state"], { cwd: r, env: { PATH: bin } }));
});
test("F02", "refuses an unreadable file", (d) => {
  if (process.getuid?.() === 0) throw new Skip("root ignores file modes");
  const r = repo(d); fs.chmodSync(`${r}/a.js`, 0); refused(evidence(r, ["state"]));
});
test("F02", "never opens files that may hold secrets, and says so", (d) => {
  const r = repo(d); write(`${r}/.env.local`, "SECRET=1"); fs.chmodSync(`${r}/.env.local`, 0);
  const out = evidence(r, ["state"]); exit(out, 0); has(out, "Not covered: .env.local"); ok(!out.all.includes("SECRET"), "leaked");
});
changes("size or time of a file that may hold secrets", (r) => write(`${r}/.env.local`, "B=22"), (r) => write(`${r}/.env.local`, "A=1"));
test("F02", "a linked folder does not lead to a file that may hold secrets", (d) => {
  const r = repo(d), away = `${d}/away`; write(`${r}/sub/.env`, "A=1"); git(r, "add", "-f", "."); git(r, "commit", "-qm", "env");
  write(`${away}/.env`, "A=1"); fs.rmSync(`${r}/sub`, { recursive: true }); fs.symlinkSync(away, `${r}/sub`);
  const a = state(r); write(`${away}/.env`, "A=12345"); same(state(r), a, "the file behind the link counted");
});
test("F02", "does not follow links out of the worktree or run filters", (d) => {
  const r = repo(d), away = `${d}/away`; write(`${away}/b.js`, "outside\n"); fs.rmSync(`${r}/sub`, { recursive: true }); fs.symlinkSync(away, `${r}/sub`);
  const a = state(r); write(`${away}/b.js`, "outside changed\n"); same(state(r), a, "content behind the link was read");
  write(`${r}/.gitattributes`, "*.js filter=f diff=f\n"); git(r, "config", "filter.f.clean", `touch ${d}/ran; cat`); git(r, "config", "diff.f.textconv", `touch ${d}/ran; cat`);
  write(`${r}/a.js`, "z\n"); state(r); ok(!fs.existsSync(`${d}/ran`), "a filter ran");
});

// ------------------------------------------------------------------ doctor

function clinic(dir, codex = "exit 0") { // an installation with a plugin and a codex command, and no other tools than those of the system
  const h = installed(dir), bin = path.join(dir, "tools"), project = path.join(dir, "my project"); fs.mkdirSync(project); git(project, "init", "-q"); fs.mkdirSync(bin);
  fs.symlinkSync(process.execPath, `${bin}/node`); if (codex) { write(`${bin}/codex`, `#!/bin/sh\n${codex}\n`); fs.chmodSync(`${bin}/codex`, 0o755); }
  write(`${h}/.claude/plugins/cache/openai-codex/codex/1.0.6/scripts/codex-companion.mjs`, "");
  return { h, bin, project, look: (env = {}, cwd = project) => run("sh", [`${h}/${PKG}/scripts/install.sh`, "doctor"], { cwd, env: { HOME: h, PATH: `${bin}:/usr/bin:/bin`, ...env } }) };
}
test("D01", "a complete setup passes, and nothing is written", (d) => {
  const c = clinic(d), before = tree(d), r = c.look(); exit(r, 0); same(tree(d), before, "files");
  for (const t of ["OK     DevHarness: Verified version", "OK     Node: v", "OK     Git: ", "OK     Project: ", "OK     Codex plugin: found 1.0.6", "OK     Codex: signed in", "CHECK  Sandbox: no exception", "OK     Other rules: none", "Nothing has to be fixed"]) has(r, t);
  exit(c.look({ TMPDIR: `${d}/missing` }), 0);
});
test("D01", "each missing part is named with what to do", (d) => {
  const c = clinic(d, null), r = c.look(); exit(r, 1); has(r, "FIX    The codex command is missing"); has(r, "Do what the FIX lines say");
  fs.rmSync(`${c.h}/.claude/plugins`, { recursive: true }); has(c.look(), "FIX    The Codex plugin is missing");
  exit(installer(c.h, ["disable"]), 0); const off = c.look(); exit(off, 1); has(off, "FIX    DevHarness is not installed"); has(off, "the policy is off");
  fs.rmSync(`${c.bin}/node`); write(`${c.bin}/node`, "#!/bin/sh\nexit 1\n"); fs.chmodSync(`${c.bin}/node`, 0o755); has(c.look(), "FIX    Node does not start");
});
test("D01", "Node has to be new enough for the review", (d) => {
  const c = clinic(d), says = (v) => { fs.rmSync(`${c.bin}/node`, { force: true }); write(`${c.bin}/node`, `#!/bin/sh\n[ "$1" = --version ] && echo ${v}\n`); fs.chmodSync(`${c.bin}/node`, 0o755); return c.look(); };
  for (const v of ["v14.21.3", "v16.20.2", "v18.17.1"]) { const r = says(v); exit(r, 1); has(r, `FIX    Node ${v} is too old`); }
  for (const v of ["v18.18.0", "v20.0.0", "v100.1.0"]) { const r = says(v); exit(r, 0); has(r, `OK     Node: ${v}`); } has(says("odd"), "FIX    Node does not start");
});
test("D01", "a folder outside Git is pointed out, and a subfolder counts as its project", (d) => {
  const c = clinic(d), plain = `${d}/plain`, sub = `${c.project}/a/b`; fs.mkdirSync(plain); fs.mkdirSync(sub, { recursive: true });
  const r = c.look({}, plain); exit(r, 0); has(r, "CHECK  Project: "); has(r, "not in a Git worktree"); has(r, "git init, or Claude can commit a copy");
  write(`${c.project}/.claude/settings.local.json`, JSON.stringify({ sandbox: { excludedCommands: ["node *codex-companion.mjs* task *"] } })); write(`${sub}/CLAUDE.md`, "workflow\n");
  const s = c.look({}, sub); has(s, "OK     Project: "); has(s, "an exception for Codex is listed"); has(s, "a/b/CLAUDE.md");
});
test("D01", "links among the rules are named and not followed, and rules that cannot be read are not passed over", (d) => {
  const c = clinic(d), rules = `${c.h}/.claude/rules`; write(`${d}/away/deep.md`, "workflow\n"); fs.symlinkSync(`${d}/away`, `${rules}/folder`); fs.symlinkSync(`${d}/away/deep.md`, `${rules}/external.md`);
  let r = c.look(); exit(r, 0); has(r, "these are links"); has(r, "rules/folder"); has(r, "rules/external.md"); ok(!r.all.includes("deep.md") && !r.all.includes("mention a workflow") && !r.all.includes("OK     Other rules"), r.all);
  if (process.getuid?.() === 0) throw new Skip("root ignores file modes");
  for (const n of ["folder", "external.md"]) fs.unlinkSync(`${rules}/${n}`); write(`${rules}/shut/x.md`, "workflow\n");
  for (const f of [`${rules}/shut`, `${rules}/shut/x.md`]) { fs.chmodSync(f, 0); try { r = c.look(); } finally { fs.chmodSync(f, 0o755); } exit(r, 0); ok(/not all of them could be read|because these cannot be read/.test(r.all), r.all); ok(!r.all.includes("OK     Other rules"), r.all); }
});
test("D01", "a linked or closed part of a path is named, and nothing behind it is read", (d) => {
  const c = clinic(d), away = `${d}/away`; write(`${away}/rules/deep.md`, "workflow\n"); write(`${away}/CLAUDE.md`, "workflow\n"); write(`${away}/settings.json`, JSON.stringify({ sandbox: { excludedCommands: ["node *codex-companion.mjs* task *"] } }));
  const unseen = (r) => { exit(r, 0); has(r, "no exception for Codex"); ok(!/deep\.md|mention a workflow|OK     Other rules/.test(r.all), r.all); };
  fs.symlinkSync(away, `${c.project}/.claude`); let r = c.look(); unseen(r); has(r, "these are links"); has(r, "my project/.claude\n"); fs.unlinkSync(`${c.project}/.claude`);
  fs.mkdirSync(`${c.project}/.claude`); fs.symlinkSync(`${away}/settings.json`, `${c.project}/.claude/settings.json`); r = c.look(); unseen(r); has(r, "my project/.claude/settings.json\n"); fs.unlinkSync(`${c.project}/.claude/settings.json`);
  if (process.getuid?.() === 0) throw new Skip("root ignores file modes");
  write(`${c.project}/.claude/rules/deep.md`, "workflow\n"); fs.chmodSync(`${c.project}/.claude`, 0); try { r = c.look(); } finally { fs.chmodSync(`${c.project}/.claude`, 0o755); } unseen(r); has(r, "because these cannot be read"); has(r, "my project/.claude\n");
});
test("D01", "a pipe in place of a file does not make it wait, and a damaged manifest is not quoted", (d) => {
  const c = clinic(d), pipes = [`${c.project}/.claude/settings.json`, `${c.project}/CLAUDE.md`, `${c.h}/.claude/rules/x.md`]; fs.mkdirSync(`${c.project}/.claude`); for (const p of pipes) same(run("mkfifo", [p]).code, 0, "mkfifo");
  const r = spawnSync("sh", [`${c.h}/${PKG}/scripts/install.sh`, "doctor"], { cwd: c.project, encoding: "utf8", timeout: 20000, env: { HOME: c.h, PATH: `${c.bin}:/usr/bin:/bin` } });
  same(r.status, 0, `exit code, null if it waited (output: ${r.stdout}${r.stderr})`); for (const t of ["because these cannot be read", "my project/.claude/settings.json\n", "my project/CLAUDE.md\n"]) has({ all: r.stdout }, t);
  for (const p of pipes.slice(0, 2)) fs.unlinkSync(p); const one = c.look(); has(one, "these are links or no ordinary files"); has(one, "rules/x.md\n"); ok(!one.all.includes("OK     Other rules"), one.all); fs.unlinkSync(pipes[2]);
  for (const bad of ["private-detail", `${"0".repeat(64)}  ../private-detail`, `${"0".repeat(64)}  private-detail`]) { const f = manifest(`${c.h}/${PKG}`), old = read(f); fs.appendFileSync(f, `${bad}\n`); const x = c.look(); fs.writeFileSync(f, old); exit(x, 1); has(x, "in SHA256SUMS"); ok(!x.all.includes("private-detail"), x.all); }
});
test("D01", "a login that is missing is told apart from one that cannot be seen, and its output is not shown", (d) => {
  const c = clinic(d, "echo 'Not logged in' >&2; exit 1"), r = c.look(); exit(r, 1); has(r, "FIX    Codex is not signed in");
  write(`${c.bin}/codex`, "#!/bin/sh\necho 'EPERM private-detail'; exit 1\n"); const x = c.look(); exit(x, 0); has(x, "CHECK  Codex did not say"); ok(!x.all.includes("private-detail"), "shown");
  write(`${c.bin}/codex`, "#!/bin/sh\necho 'Logged in using private-detail'\n"); ok(!c.look().all.includes("private-detail"), "shown");
});
test("D01", "only an exception from the sandbox counts, settings are never shown, and a damaged file is named", (d) => {
  const c = clinic(d), f = `${c.project}/.claude/settings.local.json`, line = "node *codex-companion.mjs* task *", set = (v) => write(f, typeof v === "string" ? v : JSON.stringify(v));
  set({ env: { KEY: "private-detail" }, permissions: { allow: [`Bash(${line})`] } }); let r = c.look(); has(r, "no exception for Codex"); ok(!r.all.includes("private-detail"), "shown");
  set({ env: { KEY: "private-detail" }, sandbox: { excludedCommands: ["ls", line] } }); r = c.look(); exit(r, 0); has(r, "CHECK  Sandbox: an exception for Codex is listed"); has(r, "my project/.claude/settings.local.json"); ok(!r.all.includes("private-detail"), "shown");
  set("{ private-detail"); r = c.look(); exit(r, 0); has(r, "could not be read:"); ok(!r.all.includes("private-detail"), "shown");
  for (const v of ["null", "[]", '{"sandbox":{"excludedCommands":"x"}}']) { set(v); r = c.look(); exit(r, 0); has(r, "no exception"); ok(!r.all.includes("could not be read"), v); }
});
test("D01", "other rules that mention a workflow are named, ours is not", (d) => {
  const c = clinic(d); write(`${c.h}/.claude/rules/sub/other.md`, "My Workflow\n"); write(`${c.h}/.claude/rules/calm.md`, "tabs\n"); write(`${c.project}/CLAUDE.md`, "a workflow\n");
  const r = c.look(); exit(r, 0); has(r, "CHECK  Other rules"); has(r, "rules/sub/other.md"); has(r, "my project/CLAUDE.md"); ok(!r.all.includes("calm.md") && !r.all.includes("rules/dev-harness.md"), r.all);
});

// ------------------------------------------------------------------ review evidence (synthetic plugin records)

const FAKE = `import fs from "node:fs"; const [cmd, id] = process.argv.slice(2), jobs = JSON.parse(fs.readFileSync(process.env.HOME + "/jobs.json"));
const strip = ({ answer, listed, ...j }) => j, short = (j) => ({ ...strip(j), ...j.listed });
if (cmd === "status") console.log(JSON.stringify({ running: jobs.filter((j) => j.status === "running").map(short), latestFinished: null, recent: jobs.filter((j) => j.status !== "running").map(short) }));
else { const j = jobs.find((x) => x.id === id); if (!j) process.exit(1); console.log(JSON.stringify({ job: strip(j), storedJob: { ...strip(j), result: { rawOutput: j.answer } } })); }`;
const later = (ms) => new Date(Date.now() + ms).toISOString();
function review(dir, purpose = "code", setup = () => {}, scope = [], env = {}) { // setup prepares the repository; new.js is always part of the change
  const r = repo(dir), h = path.join(dir, "h"); setup(r); write(`${r}/new.js`, "untracked\n");
  write(`${h}/.claude/plugins/cache/openai-codex/codex/1.0.6/scripts/codex-companion.mjs`, FAKE);
  const chat = { HOME: h, CODEX_COMPANION_SESSION_ID: "chat-1", ...env }, after = [];
  if (purpose === "repair") { // it follows a code review that found something
    const first = evidence(r, ["request", "code", ...scope], chat); exit(first, 0); after.push("--after", /Request ID: (\S+)/.exec(first.out)[1]);
    write(`${h}/jobs.json`, JSON.stringify([{ id: "task-0", status: "completed", write: false, threadId: "th-0", sessionId: "chat-1", startedAt: later(0), completedAt: later(20), summary: "Review", answer: `[P1] a.js:1 - wrong\n${first.out.trim().split("\n").at(-1).replace("VERDICT P0=0 P1=0", "CHANGES_REQUIRED P0=0 P1=1")}` }]));
  }
  const made = evidence(r, ["request", purpose, ...scope, ...after], chat); exit(made, 0);
  const id = /Request ID: (\S+)/.exec(made.out)[1], trailer = made.out.trim().split("\n").at(-1);
  const answer = (verdict = "PASS", counts = [0, 0, 0, 0], { body = "No findings.", files = "- a.js\n- `new.js:1`" } = {}) =>
    `${body}\n\nFiles read:\n${files}\n\n${trailer.replace("VERDICT P0=0 P1=0 P2=0 P3=0", `${verdict} ${counts.map((n, i) => `P${i}=${n}`).join(" ")}`)}`;
  const job = (extra = {}) => ({ id: "task-1", status: "completed", write: false, threadId: "th-1", sessionId: "chat-1", startedAt: later(0), completedAt: later(20), summary: "Review", answer: answer(), ...extra });
  const check = (jobs, { purpose: p = purpose, request = id, session = "chat-1", args = scope } = {}) => {
    write(`${h}/jobs.json`, JSON.stringify(jobs));
    const x = evidence(r, ["check", p, request, ...args], { HOME: h, ...env, ...(session ? { CODEX_COMPANION_SESSION_ID: session } : {}) });
    return { ...x, json: x.out ? JSON.parse(x.out) : null };
  };
  return { r, h, id, made: made.out, trailer, answer, job, check };
}
const holds = (x, status) => { exit(x, 0); same(x.json.verified, true, "verified"); same(x.json.best_status, status, "best status"); };
const rejected = (x, reason) => {
  exit(x, 1); same(x.json.verified, false, "verified"); same(x.json.best_status, "REVIEW_PENDING", "best status");
  ok(x.json.reasons.some((s) => s.includes(reason)), `no reason "${reason}" in ${JSON.stringify(x.json.reasons)}`);
};

test("F04", "right request, right code: verified, with full attribution", (d) => {
  const v = review(d), x = v.check([v.job()]); holds(x, "DONE");
  for (const k of ["request", "purpose", "repository", "worktree", "state", "job", "thread", "session", "provider", "route", "started", "completed", "verdict"]) ok(x.json[k], `${k} is missing`);
  same(x.json.read_only, true, "read_only"); same(x.json.files_read.join(), "a.js,new.js", "files_read");
});
test("F18", "a status of DONE comes with the condition that the project's own checks ran, and no other status does", (d) => {
  const v = review(d), at = (x, status) => { holds(x, status); return x.json.only_if; }, body = "[P2] a.js:1 - x", open = [v.job({ answer: v.answer("CHANGES_REQUIRED", [0, 0, 1, 0], { body }) })];
  const text = at(v.check([v.job()]), "DONE"); ok(/did not run/.test(text) && /BLOCKED/.test(text), text);
  same(at(v.check(open, { args: ["--known-issue", "rare and harmless"] }), "DONE_WITH_KNOWN_ISSUE"), text, "open P2"); same(at(v.check(open), "REVIEW_PENDING"), null, "pending");
  same(v.check([v.job({ write: true })]).json.only_if, null, "not verified"); fs.mkdirSync(`${d}/2`); const p = review(`${d}/2`, "plan"); same(at(p.check([p.job()]), "DONE"), null, "plan");
});
test("F18", "the rule names what raises the mode and what DONE needs", () => {
  const rule = read(`${PACKAGE}/rules/development.md`), row = (m) => rule.split("\n").find((l) => l.startsWith(`| ${m} |`));
  ok(/database schema/.test(row("Complex")) && /restricted data/.test(row("Complex")) && /access rule/.test(row("Complex")), "Complex"); ok(!/schema|business logic in the existing design/.test(row("Standard")), "Standard");
  ok(/did not run/.test(rule) && /While its findings stand, [^.]*`best_status`/.test(rule), "DONE"); ok(rule.split(/\s+/).length < 1200, "the rule is loaded in every session and has to stay short");
  ok(/If several rows fit, the highest one counts/.test(rule), "no order between the modes"); for (const f of ["development", "review"]) ok(/BLOCKED`?( and name both| if a required check failed or did not run as well)\./.test(read(`${PACKAGE}/rules/${f}.md`)), `no order between the statuses in ${f}.md`);
});
test("F18", "the repair limit allows one last check, and REVIEW_PENDING has to say why", () => {
  const rule = read(`${PACKAGE}/rules/development.md`), guide = read(`${PACKAGE}/rules/review.md`), pending = rule.split("\n").find((l) => l.startsWith("- `REVIEW_PENDING`:"));
  ok(/At most two repair rounds, plus one last if the worst finding left is LIMITED\./.test(rule), "the limit in the rule"); ok(/missing, outdated or left a LIMITED finding open\. Say on the same line why, on which branch, and what the owner can choose/.test(pending), "the reason");
  ok(/a LIMITED finding but no DANGER or BROKEN one, fix it and ask for one last check/.test(guide) && /If a LIMITED finding is open after the last round, stop/.test(guide), "the limit in the guide"); ok(/## Reporting REVIEW_PENDING\n[^#]*`held_back_by`[^#]*\n- whether the repair limit is reached \(`repairs_left`\)[^#]*no more than `check` confirmed\. Only if Codex never started has nobody else read the change[^#]*\n- on which branch the work is[^\n]*detached HEAD\), name the folder and the commit/.test(guide), "the guide for the reason");
});
test("F04", "wrong request ID", (d) => { const v = review(d); rejected(v.check([v.job()], { request: v.id.replace(/.{8}$/, "00000000") }), "no Codex job"); });
test("F04", "invented request ID", (d) => { const v = review(d); rejected(v.check([v.job()], { request: "review-1" }), "not a request ID"); });
test("F04", "wrong purpose, same code", (d) => { const v = review(d); rejected(v.check([v.job()], { purpose: "plan" }), "the request was for code, not plan"); });
test("F04", "named job answers another request", (d) => {
  const v = review(d), other = v.answer().replace(v.id, v.id.replace(/.{8}$/, "11111111"));
  rejected(v.check([v.job(), v.job({ id: "task-2", answer: other })], { args: ["--job", "task-2"] }), "another request");
});
test("F04", "two similar reviews in one chat: only the asked one is used", (d) => {
  const v = review(d), other = v.answer().replace(v.id, v.id.replace(/.{8}$/, "22222222"));
  const x = v.check([v.job({ id: "task-new", startedAt: later(9000), answer: other }), v.job({ id: "task-old", answer: v.answer("CHANGES_REQUIRED", [0, 1, 0, 0]) })]);
  holds(x, "BLOCKED"); same(x.json.job, "task-old", "job");
});
test("F04", "same code, two questions: an answer counts only for its own", (d) => {
  const v = review(d), id2 = /Request ID: (\S+)/.exec(evidence(v.r, ["request", "code"], { HOME: v.h }).out)[1];
  ok(id2 !== v.id, "same ID twice"); rejected(v.check([v.job()], { request: id2 }), "no Codex job"); rejected(v.check([v.job()], { purpose: "repair" }), "the request was for code, not repair");
});
test("F04", "same request answered twice is ambiguous until a job is named", (d) => {
  const v = review(d), jobs = [v.job(), v.job({ id: "task-2" })];
  rejected(v.check(jobs), "2 jobs"); holds(v.check(jobs, { args: ["--job", "task-2"] }), "DONE");
});
test("F04", "missing session information", (d) => { const v = review(d); rejected(v.check([v.job()], { session: null }), "session is unknown"); rejected(v.check([v.job({ sessionId: undefined })]), "session is unknown"); });
test("F04", "job of another chat", (d) => { const v = review(d); rejected(v.check([v.job({ sessionId: "chat-2" })]), "another chat"); });
test("F04", "missing thread", (d) => { const v = review(d); rejected(v.check([v.job({ threadId: null })]), "no Codex thread"); });
test("F04", "failed and unfinished reviewer", (d) => {
  const v = review(d);
  for (const status of ["failed", "running", "cancelled"]) rejected(v.check([v.job({ status, answer: "", summary: `Review request ${v.id}.` })]), "not completed");
});
test("F04", "reviewer with write access", (d) => { const v = review(d); rejected(v.check([v.job({ write: true })]), "not read-only"); });
test("F04", "job started before the request", (d) => { const v = review(d); rejected(v.check([v.job({ startedAt: "2020-01-01T00:00:00Z" })]), "before the request"); });
test("F04", "code changed after the review", (d) => { const v = review(d); fs.appendFileSync(`${v.r}/new.js`, "more\n"); rejected(v.check([v.job()]), "not the code that was reviewed"); });
test("F04", "empty and malformed answers", (d) => {
  const v = review(d);
  rejected(v.check([v.job({ answer: "", summary: v.id })]), "empty");
  rejected(v.check([v.job({ answer: `${v.id} looks fine. PASS` })]), "does not end with");
  rejected(v.check([v.job({ answer: v.answer("LGTM") })]), "unknown verdict");
  rejected(v.check([v.job({ answer: v.trailer })]), "unknown verdict"); // the template echoed without a verdict
});
test("F04", "an answer that names no real file", (d) => { const v = review(d); rejected(v.check([v.job({ answer: v.answer("PASS", [0, 0, 0, 0], { files: "- made-up.js\n- /etc/hosts" }) })]), "does not list these changed files as read: new.js"); });
test("F04", "an unrelated successful job", (d) => { const v = review(d); rejected(v.check([v.job({ answer: "All good.\nPASS" })]), "no Codex job"); });
test("F04", "records gone after the chat closed, or plugin missing", (d) => {
  const v = review(d); rejected(v.check([]), "deletes its records");
  fs.rmSync(`${v.h}/.claude`, { recursive: true }); const x = v.check([]); exit(x, 1); has(x, "plugin was not found");
});
test("F04", "a job that failed says why, wherever the plugin kept the reason", (d) => {
  const v = review(d), summary = `Review request ${v.id}.`, failed = (extra) => v.check([v.job({ status: "failed", answer: "", summary, ...extra })]);
  rejected(failed({ errorMessage: "You have hit your usage limit.\nmore" }), "is failed, not completed. The plugin says: You have hit your usage limit.");
  rejected(failed({ listed: { summary: "Usage limit reached" } }), "The plugin says: Usage limit reached"); // the list then lacks the request ID
  same(failed().json.reasons.join(), "the Codex job is failed, not completed", "without a reason");
});
test("F04", "a plugin that fails or answers with something else is told apart, and its message is shortened and redacted", (d) => {
  const v = review(d), fake = (body) => write(`${v.h}/.claude/plugins/cache/openai-codex/codex/1.0.6/scripts/codex-companion.mjs`, body);
  const stops = (body, ...texts) => { fake(body); const x = v.check([v.job()]); exit(x, 1); same(x.out, "", "a result without records"); for (const t of texts) has(x, t); return x.all; };
  stops("process.exit(3)", "could not be read: the plugin stopped with exit code 3\n"); stops("console.log('no json')", "not in the expected form"); stops("console.log('null')", "not in the expected form");
  for (const v of ["[]", "{}", '{"running":{},"recent":[]}', '{"running":[],"recent":[null]}']) stops(`console.log(${JSON.stringify(v)})`, "not in the expected form");
  stops("process.kill(process.pid, 'SIGKILL')", "stopped with SIGKILL"); stops("throw new TypeError('broken here')", "TypeError: broken here");
  const secret = "aB3".repeat(12), text = `Error: \x1b[31mlogin\x1b[0m sk-ab12 https://me:pw@host.example/p?t=${secret} a.user@mail.example ${secret} EPERM /home/x/.codex/state ${"long ".repeat(100)}`;
  const said = stops(`console.error("(node:1) Warning: old\\n" + ${JSON.stringify(text)}); process.exitCode = 1`, "exit code 1: Error: login", "https://host.example/p", "EPERM /home/x/.codex/state");
  for (const s of ["aB3", "sk-ab12", "me:pw", "a.user", "\x1b", "(node:1)"]) ok(!said.includes(s), `${s} was printed: ${said}`); ok(said.length < 400, "too long");
  for (const name of ["Cookie: ", "set-cookie=", '"authorization": ']) {
    const line = `Error: ${name}session=demo-one; refresh=demo-two`, a = stops(`console.error(${JSON.stringify(line)}); process.exit(1)`, "[redacted]");
    fake(FAKE); const b = v.check([v.job({ status: "failed", answer: "", summary: v.id, errorMessage: line })]).all; has({ all: b }, "[redacted]"); ok(!/demo-/.test(a + b), a + b);
  }
  fake(FAKE.replace("else {", "else if (id === 'task-1') process.exit(4); else if (id === 'task-2') console.log('{'); else {")); const two = v.check([v.job(), v.job({ id: "task-2" })]);
  rejected(two, "the stored result of task-1 could not be read: the plugin stopped with exit code 4"); rejected(two, "the stored result of task-2 could not be read: the plugin's output is not in the expected form");
  for (const line of ["Cookie: session=demo-one;\n Error=demo-two", "Error: x\nCookie: a=demo-one;\r\n\tError: demo-two", 'password: "demo-one\nError: demo-two"', "Bearer demo-one\nerror demo-two", "-----BEGIN KEY\nError demo-one", 'api_key="demo-one demo-two"']) { // a value that goes on below
    const a = stops(`console.error(${JSON.stringify(line)}); process.exit(1)`, "exit code 1: "); fake(FAKE);
    ok(!/demo-/.test(a + v.check([v.job({ status: "failed", answer: "", summary: v.id, errorMessage: line })]).all), `shown from ${JSON.stringify(line)}`);
  }
  for (const [bad, reason] of [["console.log(JSON.stringify({ storedJob: { result: { rawOutput: 7 } } }))", "not in the expected form"], ["console.log(JSON.stringify({ storedJob: { result: { rawOutput: null } } }))", "not in the expected form"], ["console.log(JSON.stringify({ storedJob: { result: { rawOutput: {} } } }))", "not in the expected form"], ["console.log('{')", "not in the expected form"], ["process.exit(4)", "exit code 4"]]) {
    fake(FAKE.replace("else {", `else if (id === 'task-1') ${bad}; else {`)); holds(v.check([v.job(), v.job({ id: "task-2" })]), "DONE"); rejected(v.check([v.job({ summary: v.id })]), reason);
    const x = v.check([v.job({ status: "failed", answer: "", summary: v.id })]); rejected(x, "is failed, not completed"); rejected(x, reason); rejected(v.check([v.job({ status: "failed", answer: "" })], { args: ["--job", "task-1"] }), reason);
  }
  fake(FAKE); ok(!/[\u2028\u2029\u202e]/.test(v.check([v.job({ status: "failed", answer: "", summary: v.id, errorMessage: "one\u202e\u2028two\u2029three" })]).all), "a hidden line break or direction mark");
  fake(FAKE.replace("else {", "else if (id === 'task-1') console.log('{}'); else {")); rejected(v.check([v.job({ summary: v.id })]), "not in the expected form"); holds(v.check([v.job(), v.job({ id: "task-2" })]), "DONE");
  fake(FAKE.replace("else {", "else if (id === 'task-1') { console.error('Error: disk'); process.exit(1); } else {"));
  rejected(v.check([v.job({ summary: v.id })]), "the stored result could not be read: the plugin stopped with exit code 1: Error: disk");
  rejected(v.check([v.job()]), "the stored result of task-1 could not be read"); // nothing else ties the job to the request
  holds(v.check([v.job(), v.job({ id: "task-2" })]), "DONE"); // an unreadable other job does no harm
});
test("F04", "a log file is not accepted as evidence", (d) => {
  const v = review(d); write(`${d}/log`, v.answer()); const x = evidence(v.r, ["check", "code", v.id, "--log", `${d}/log`], { HOME: v.h }); exit(x, 2);
});

test("F04", "a file nobody read holds the review back until it is ruled out by name", (d) => {
  const v = review(d, "code", (r) => { write(`${r}/.env.example`, "A="); git(r, "add", "."); git(r, "commit", "-qm", "env"); }), jobs = [v.job()];
  const x = v.check(jobs); holds(x, "REVIEW_PENDING"); same(x.json.undecided.join(), ".env.example", "undecided");
  holds(v.check(jobs, { args: ["--outside", ".env.example"] }), "DONE");
  const wrong = v.check(jobs, { args: ["--outside", "a.js"] }); exit(wrong, 1); has(wrong, "only for files listed as not covered");
  holds(v.check([v.job({ answer: v.answer("CHANGES_REQUIRED", [0, 1, 0, 0]) })]), "BLOCKED");
});

const P1 = "[P1] new.js:1 - wrong result", P2 = "[P2] new.js:1 - missing test", WHY = ["--known-issue", "accepted for now"];
const verdicts = [ // name, verdict, P0..P3, text, best status, contradiction, options
  ["PASS without findings", "PASS", [0, 0, 0, 0], "No findings.", "DONE", false],
  ["PASS with an empty text", "PASS", [0, 0, 0, 0], "", "DONE", false],
  ["PASS_WITH_MINOR_NOTES with a P3", "PASS_WITH_MINOR_NOTES", [0, 0, 0, 1], "[P3] new.js:1 - naming", "DONE", false],
  ["PASS with an open P2, even with a reason", "PASS", [0, 0, 1, 0], P2, "REVIEW_PENDING", true, WHY],
  ["PASS with an open P1", "PASS", [0, 1, 0, 0], P1, "BLOCKED", true],
  ["PASS with an open P0", "PASS", [1, 0, 0, 0], "[P0] new.js:1 - data loss", "BLOCKED", true],
  ["PASS whose text lists a P1 that the last line leaves out", "PASS", [0, 0, 0, 0], `- ${P1}`, "BLOCKED", true],
  ["a P1 in the last line that the text does not show", "CHANGES_REQUIRED", [0, 1, 0, 0], "", "BLOCKED", true],
  ["a P2 in the last line that the text does not show", "CHANGES_REQUIRED", [0, 0, 1, 0], "", "REVIEW_PENDING", true, WHY],
  ["a P2 in the text that the last line leaves out", "PASS", [0, 0, 0, 0], P2, "REVIEW_PENDING", true, WHY],
  ["CHANGES_REQUIRED with a P2 and no reason to leave it", "CHANGES_REQUIRED", [0, 0, 1, 0], P2, "REVIEW_PENDING", false],
  ["CHANGES_REQUIRED with a P2 and a reason", "CHANGES_REQUIRED", [0, 0, 1, 0], P2, "DONE_WITH_KNOWN_ISSUE", false, WHY],
  ["CHANGES_REQUIRED without a finding", "CHANGES_REQUIRED", [0, 0, 0, 0], "", "REVIEW_PENDING", true],
  ["BLOCK without a finding, because the approach is wrong", "BLOCK", [0, 0, 0, 0], "The approach cannot work.", "BLOCKED", false],
  ["BLOCK with a P0", "BLOCK", [1, 0, 0, 0], "[P0] new.js:1 - data loss", "BLOCKED", false],
  ["BLOCK with only a P2, even with a reason", "BLOCK", [0, 0, 1, 0], P2, "BLOCKED", false, WHY],
  ["INCONCLUSIVE", "INCONCLUSIVE", [0, 0, 0, 0], "", "REVIEW_PENDING", false],
  ["INCONCLUSIVE with a P1", "INCONCLUSIVE", [0, 1, 0, 0], P1, "BLOCKED", false],
  ["mixed severities", "CHANGES_REQUIRED", [0, 1, 1, 1], `${P1}\n\n- ${P2}\n3. [P3] new.js:1 - naming`, "BLOCKED", false],
];
for (const [name, verdict, counts, body, status, contradiction, args] of verdicts) {
  test("F05", `${name}: ${status}`, (d) => {
    const v = review(d), x = v.check([v.job({ answer: v.answer(verdict, counts, { body }) })], { args });
    holds(x, status); same(x.json.contradiction, contradiction, "contradiction"); ok(status.startsWith("DONE") || x.json.held_back_by, "no explanation");
  });
}

// Each text comes with a last line that says PASS and no findings.
const formats = { // best status -> texts
  BLOCKED: ["[P1] new.js:1 - Incorrect result", "- [P1] new.js:1 - Incorrect result", "* [P1] new.js:1 - Incorrect result", "1. [P1] new.js:1 - Incorrect result", "1) [P1] new.js:1 - Incorrect result",
    "**[P1]** new.js:1 - Incorrect result", "- **[P1]** new.js:1 - Incorrect result", "2. **[P1] new.js:1** - Incorrect result", "**P1** new.js:1 - Incorrect result", "### P1: new.js:1", "- P1 - new.js:1 wrong", "`[P1]` new.js:1 - wrong",
    "[p1] new.js:1 - wrong", "| P1 | new.js:1 | wrong |", "(P0) new.js:1 - data loss", "Fine so far.\n[P1] new.js:1 - wrong", "P0: 0, P1: 1, P2: 0", "## Earlier findings\nNone.\n\n## Findings\n[P1] new.js:1 - wrong"],
  REVIEW_PENDING: ["[P1/P2] new.js:1 - wrong", "[P?] new.js:1 - wrong", "[High] new.js:1 - wrong", "Severity: P1. new.js returns the wrong value", "One P1 is left in new.js.", "The earlier P1 is not fixed.", "The P1 was fixed. One P2 is new.",
    "Fixed-size buffers cause a P1 in new.js", "[P1] Fixed-size buffer overflows", "No tests cover the P1 in new.js", "> [P1] new.js:1 - wrong", "```\n[P1] new.js:1 - wrong\n```", "Earlier findings:\n[P1] new.js:1 - fixed, but not for null",
    "No P0, P1: new.js is wrong", "Severity P1/High in new.js", "_P1 new.js is wrong_", "> Overall verdict - blocked", "Verdict: `BLOCK`", "new.js returns null.\nSeverity: `P1`", "**Severity:** `P1`", "Severity: `[P1]`", "`Severity: P1` new.js:1", "new.js is wrong (`P2`)", "Severity: ``P1``", "I end with `BLOCK`", "Overall assessment — `Changes required`", "I would say `block`.", "The verdict is `changes required`", "A P1-level problem in new.js", "The earlier P1 is now fixed.", "[P1] (resolved) new.js:1 - wrong result", "P1=1",
    "Verdict: INCONCLUSIVE because I could only inspect part of the diff.", "**Verdict:** INCONCLUSIVE (I could not open new.js)", "My verdict is changes required, see below", "Changes required. The approach needs work.", "I could not open new.js, so this is INCONCLUSIVE"],
  DONE: ["No P0, P1 or P2 findings.", "There are no open P0–P2 findings.", "P0: none\nP1: 0\nP2: None.", "The format is `[P1] file:line - issue`.", "Findings use `[P0] file:line` as asked.", "Overall assessment: `PASS`", "Example:\n[P1] file:line - ...", "The earlier finding about null is now fixed.",
    "SUGGESTION: rename the variable", "I tried `Verdict: BLOCK because` as an input.", "See docs/P1.md and P2-plan.txt.", "Final verdict: pass, because the blocking call is gone.", "The tests pass. Blocking calls are gone."],
};
for (const [status, texts] of Object.entries(formats)) for (const body of texts) test("F13", `${status} for PASS with the text ${JSON.stringify(body)}`, (d) => {
  const v = review(d); holds(v.check([v.job({ answer: v.answer("PASS", [0, 0, 0, 0], { body }) })]), status);
});
test("F13", "a second severity next to a finding is not lost, and a reason does not lift it", (d) => {
  const v = review(d), ask = (body) => v.check([v.job({ answer: v.answer("CHANGES_REQUIRED", [0, 0, 1, 0], { body }) })], { args: WHY });
  holds(ask(P2), "DONE_WITH_KNOWN_ISSUE"); holds(ask("[P2] new.js:1 - the file is never closed. Fix: once fixed, test it."), "DONE_WITH_KNOWN_ISSUE"); same(ask(P2).json.known_issue, "accepted for now", "reason");
  for (const more of ["Severity: P1. The writer also drops the second record.", "It could be a P1.", "[P1/P2] unsure"]) holds(ask(`${P2}\n${more}`), "REVIEW_PENDING");
  for (const empty of ["", "   ", "ok"]) exit(v.check([v.job()], { args: ["--known-issue", empty] }), 1);
});
test("F13", "missing, repeated and malformed last lines", (d) => {
  const v = review(d), a = v.answer(), last = a.split("\n").at(-1);
  rejected(v.check([v.job({ answer: a.replace(last, "PASS").replace("No findings.", v.id) })]), "does not end with");
  rejected(v.check([v.job({ answer: `${last.replace("PASS", "BLOCK")}\n${a}` })]), "more than one DHP-REVIEW line");
  rejected(v.check([v.job({ answer: a.replace("P2=0", "P2=none") })]), "does not end with");
  rejected(v.check([v.job({ answer: a.replace(" P3=0", "") })]), "does not end with");
  rejected(v.check([v.job({ answer: `${a}\nThanks!` })]), "does not end with");
});

const committed = (r, ...files) => { for (const f of files) write(`${r}/${f}`, `${f}\n`); git(r, "add", "-f", "."); git(r, "commit", "-qm", "more"); };
const coverage = [ // name, preparation, what the reviewer lists, files it missed (none: DONE), a line expected in the request
  ["the changed file", null, "new.js", []],
  ["only an unrelated file", null, "sub/b.js", ["new.js"]],
  ["only a folder", (r) => write(`${r}/sub/c.js`, "c"), "sub\nsub/\n.", ["new.js", "sub/c.js"]],
  ["one of two changed files", (r) => write(`${r}/a.js`, "x"), "new.js", ["a.js"]],
  ["several changed files on one line", (r) => write(`${r}/a.js`, "x"), "a.js, `new.js`", ["a.js", "new.js"]],
  ["one file whose name joins two others", (r) => { for (const f of ["a.js", "b.js", "a.js,b.js"]) write(`${r}/${f}`, "x"); }, "new.js\na.js,b.js", ["a.js", "b.js"]],
  ["names that look like a heading or a finding", (r) => { for (const f of ["files read.js", "P1:report.md", "[P1] notes.md", "Files Read"]) write(`${r}/${f}`, "x"); }, "new.js\n- files read.js\nP1:report.md\n[P1] notes.md\nFiles Read", []],
  ["everything but a changed test file", (r) => write(`${r}/tests/new.test.js`, "x"), "new.js", ["tests/new.test.js"]],
  ["everything but a staged file", (r) => { write(`${r}/s.js`, "x"); git(r, "add", "s.js"); }, "new.js", ["s.js"]],
  ["everything but a staged change hidden behind the old file", (r) => { write(`${r}/a.js`, "x"); git(r, "add", "a.js"); write(`${r}/a.js`, "one\n"); }, "new.js", [":a.js"], ':a.js (staged version, read it with: git cat-file blob :0:a.js)'],
  ["a staged change hidden behind the old file only under the name of the file", (r) => { write(`${r}/a.js`, "x"); git(r, "add", "a.js"); write(`${r}/a.js`, "one\n"); }, "new.js\na.js", [":a.js"]],
  ["a staged change hidden behind the old file under its own name", (r) => { write(`${r}/a.js`, "x"); git(r, "add", "a.js"); write(`${r}/a.js`, "one\n"); }, "new.js\n- `:a.js`", []],
  ["a new file that is only staged", (r) => { write(`${r}/s.js`, "x"); git(r, "add", "s.js"); fs.rmSync(`${r}/s.js`); }, "new.js\n:s.js", [], ':s.js (staged version, read it with: git cat-file blob :0:s.js)'],
  ["one of two versions of a file", (r) => { write(`${r}/a.js`, "x"); git(r, "add", "a.js"); write(`${r}/a.js`, "y"); }, "new.js\na.js", [":a.js"], "a.js (modified)"],
  ["a file removed only from the index", (r) => git(r, "rm", "-q", "--cached", "a.js"), "new.js\na.js", [], "a.js (unchanged on disk, removed from the index)"],
  ["a file named like the heading or like a version", (r) => { for (const f of ["Files read:", ":a.js", "HEAD:a.js"]) write(`${r}/${f}`, "x"); }, 'new.js\n"Files read:"\n":a.js"\n"HEAD:a.js"', []],
  ["a file whose name looks like a staged version, but not that version", (r) => { write(`${r}/a.js`, "x"); git(r, "add", "a.js"); write(`${r}/a.js`, "one\n"); write(`${r}/:a.js`, "x"); }, 'new.js\n":a.js"', [":a.js"]],
  ["a staged version, but not the file whose name looks like it", (r) => { write(`${r}/a.js`, "x"); git(r, "add", "a.js"); write(`${r}/a.js`, "one\n"); write(`${r}/:a.js`, "x"); }, "new.js\n:a.js", ['":a.js"']],
  ["a file named like the heading, without quotes", (r) => write(`${r}/Files read:`, "x"), "new.js\nFiles read:", ["new.js", '"Files read:"']],
  ["everything but a mode change", (r) => fs.chmodSync(`${r}/a.js`, 0o755), "new.js", ["a.js"]],
  ["everything but a deleted file", (r) => fs.rmSync(`${r}/a.js`), "new.js", ["a.js"], "a.js (deleted)"],
  ["a deleted file by its path", (r) => fs.rmSync(`${r}/a.js`), "new.js\na.js", []],
  ["a changed file only with a note that it was not read", null, "new.js (not read because the diff was truncated)", ["new.js"]],
  ["a changed file only with a note after a dash", null, "new.js - skimmed", ["new.js"]],
  ["a moved file under its new name", (r) => git(r, "mv", "a.js", "moved.js"), "new.js\nmoved.js", [], "moved.js (renamed from a.js)"],
  ["everything but a moved file", (r) => git(r, "mv", "a.js", "moved.js"), "new.js", ["moved.js"]],
  ["a moved and edited file under one of its names", (r) => { git(r, "mv", "a.js", "moved.js"); write(`${r}/moved.js`, "edited"); }, "new.js\nmoved.js", ["a.js"]],
  ["the target of a changed link instead of the link", (r) => fs.symlinkSync("a.js", `${r}/l`), "new.js\na.js", ["l"]],
  ["a changed link that leads out of the worktree", (r) => fs.symlinkSync("/etc/hosts", `${r}/l`), "new.js\nl", []],
  ["list markup, line numbers and absolute paths", (r) => write(`${r}/a.js`, "x"), (r) => `1. **a.js:1-3**\n- ${r}/new.js`, []],
  ["names with spaces and commas", (r) => write(`${r}/b, c d.js`, "x"), "new.js\nb, c d.js", []],
];
for (const [name, setup, files, missing, text] of coverage) test("F11", `the reviewer lists ${name}: ${missing.length ? "not enough" : "enough"}`, (d) => {
  const v = review(d, "code", setup ?? undefined), x = v.check([v.job({ answer: v.answer("PASS", undefined, { files: typeof files === "string" ? files : files(v.r) }) })]);
  if (text) ok(v.made.includes(`- ${text}\n`), `the request does not list ${text}:\n${v.made}`);
  if (!missing.length) return holds(x, "DONE");
  rejected(x, "does not list these changed files as read"); same(x.json.files_missing.sort().join(), missing.sort().join(), "missing");
});
test("F11", "paths outside the worktree and made-up names are not taken as files", (d) => {
  const v = review(d); write(`${d}/new.js`, "x"); const x = v.check([v.job({ answer: v.answer("PASS", undefined, { files: "../new.js\n/etc/hosts\nnew.jsx" }) })]);
  rejected(x, "does not list"); same(x.json.files_read.length, 0, "files_read");
});
test("F11", "a changed file can be left out only with a reason, which the reviewer sees", (d) => {
  const setup = (r) => { write(`${r}/a.js`, "owner"); write(`${r}/made/x.js`, "x"); write(`${r}/made/y.js`, "y"); }, scope = ["--skip", "a.js=unrelated: edited before the task", "--skip", "made/=generated: by a script"];
  const v = review(d, "code", setup, scope), x = v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js" }) })]);
  holds(x, "DONE"); same(x.json.skipped.map((s) => s.file).join(), "a.js,made/x.js,made/y.js", "skipped"); ok(v.made.includes("- a.js (unrelated: edited before the task)"), v.made);
  ok(/Check afterwards: .* --skip 'a\.js=unrelated: edited before the task' /.test(v.made), "the check command is not complete");
  for (const s of ["a.js", "a.js=", "a.js=because", "a.js=unrelated:", "a.js=other: x", "sub/b.js=unrelated: x", "nothing/=vendored: x"]) { const r = evidence(v.r, ["request", "code", "--skip", s]); exit(r, 1); same(r.out, "", s); }
});
test("F11", "leaving out a folder also leaves out its staged versions", (d) => {
  const args = ["--skip", "sub/=unrelated: existing work"], check = (dir, last, skipped) => {
    fs.mkdirSync(dir); const setup = (r) => { const old = fs.readFileSync(`${r}/sub/b.js`, "utf8"); write(`${r}/sub/b.js`, "x"); git(r, "add", "sub/b.js"); write(`${r}/sub/b.js`, last ?? old); };
    const v = review(dir, "code", setup, args), x = v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js" }) })]);
    holds(x, "DONE"); same(x.json.skipped.map((s) => s.file).sort().join(), skipped, "skipped");
  };
  check(`${d}/1`, "y", ":sub/b.js,sub/b.js"); check(`${d}/2`, null, ":sub/b.js");
});
const conflict = (r, names = ["a.js"]) => { // a real merge that stops, with every kind of version left in the index
  const all = (text) => { for (const f of names) write(`${r}/${f}`, `${f} ${text}\n`); git(r, "add", "-A"); git(r, "commit", "-qm", text); };
  all("base"); git(r, "checkout", "-qb", "topic"); all("topic"); git(r, "checkout", "-q", "main"); all("main");
  same(run("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "merge", "topic"], { cwd: r }).code, 1, "the merge did not stop");
};
test("F14", "a merge conflict stops the request and names each file, and a resolved merge can be reviewed", (d) => {
  const r = repo(d), names = ["a.js", "my notes.md", ":x.js"]; conflict(r, names); write(`${r}/new.js`, "untracked\n");
  for (const purpose of ["code", "repair"]) for (const scope of [[], ["--base", "topic"], ["--skip", "a.js=unrelated: x"]]) {
    const x = evidence(r, ["request", purpose, ...scope]); exit(x, 1); same(x.out, "", "printed a request");
    has(x, 'unresolved merge conflicts in: ":x.js", a.js, my notes.md.'); ok(!x.all.includes("git cat-file"), x.all);
  }
  exit(evidence(r, ["request", "plan"]), 0); state(r); // the code can still be identified, and a plan has no list of files
  write(`${r}/a.js`, "resolved\n"); git(r, "add", "a.js"); has(evidence(r, ["request", "code"]), 'conflicts in: ":x.js", my notes.md.'); // one is not all
  for (const f of names) write(`${r}/${f}`, `${f} resolved\n`);
  git(r, "add", "-A"); fs.mkdirSync(`${d}/2`);
  const made = evidence(r, ["request", "code"]); exit(made, 0); for (const f of ["a.js", "my notes.md", '":x.js"']) has(made, `- ${f} (modified)`);
  ok(!made.out.includes("git cat-file blob :"), made.out); git(r, "commit", "-qm", "merged"); has(evidence(r, ["request", "code", "--base", "topic"]), "- a.js (modified)");
});
test("F14", "conflicts are named even if another file cannot be read", (d) => {
  if (process.getuid?.() === 0) throw new Skip("root ignores file modes");
  const r = repo(d); conflict(r, ["a.js", "c.js"]); fs.chmodSync(`${r}/sub/b.js`, 0);
  const x = evidence(r, ["request", "code"]); exit(x, 1); has(x, "unresolved merge conflicts in: a.js, c.js.");
  fs.chmodSync(`${r}/sub/b.js`, 0o644); git(r, "add", "-A"); exit(evidence(r, ["request", "code"]), 0);
});
test("F14", "a deletion on one side is a conflict too, and git rm settles it", (d) => {
  const r = repo(d); git(r, "checkout", "-qb", "topic"); git(r, "rm", "-q", "a.js"); git(r, "commit", "-qm", "gone"); git(r, "checkout", "-q", "main"); write(`${r}/a.js`, "main\n"); git(r, "commit", "-qam", "main");
  same(run("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "merge", "topic"], { cwd: r }).code, 1, "the merge did not stop");
  const x = evidence(r, ["request", "code"]); exit(x, 1); has(x, "unresolved merge conflicts in: a.js."); git(r, "rm", "-qf", "a.js"); has(evidence(r, ["request", "code"]), "- a.js (deleted)");
});
test("F14", "a conflict that appears after the request does not count as reviewed; the resolved merge does", (d) => {
  const v = review(d, "code", (r) => { conflict(r); write(`${r}/a.js`, "resolved\n"); git(r, "add", "a.js"); }), answer = v.answer("PASS", undefined, { files: "a.js\nnew.js" });
  holds(v.check([v.job({ answer })]), "DONE"); git(v.r, "checkout", "-q", "-m", "--", "a.js"); rejected(v.check([v.job({ answer })]), "unresolved merge conflicts in: a.js");
});
const folders = [ // name, changed files, folder as written, files left out (as listed)
  ["a folder that begins with a colon", [":docs/a.js", "docs/a.js"], ":docs/", ['":docs/a.js"']],
  ["the folder without the colon", [":docs/a.js", "docs/a.js"], "docs/", ["docs/a.js"]],
  ["a folder named HEAD:x", ["HEAD:x/a.js", "x/a.js"], "HEAD:x/", ['"HEAD:x/a.js"']],
  ["a folder whose file needs quotes", ['docs/a"b.js', "docs/é.js", "docs/c d.js"], "docs/", ['"docs/a\\042b.js"', "docs/c d.js", "docs/é.js"]],
  ["a folder with quotes in its name", ['say "hi"/a.js', "say/a.js"], 'say "hi"/', ['"say \\042hi\\042/a.js"']],
  ["the quoted form of a folder", ["line\nbreak/a.js", "line/a.js"], '"line\\012break/"', ['"line\\012break/a.js"']],
  ["a folder with spaces and accents", ["mes été/a.js", "mes/a.js"], "mes été/", ["mes été/a.js"]],
  ["a folder that begins with a space", [" docs/a.js", "docs/a.js"], " docs/", ['" docs/a.js"']],
  ["a folder with pattern characters", ["d*[a]/a.js", "docs/a.js"], "d*[a]/", ["d*[a]/a.js"]],
  ["one of several similar prefixes", ["docs/a.js", "docs2/a.js", "docs-old/a.js", "my/docs/a.js"], "docs/", ["docs/a.js"]],
  ["a nested folder", ["docs/a.js", "docs/in/b.js", "docs/inner/c.js"], "docs/in/", ["docs/in/b.js"]],
];
for (const [name, changed, folder, out] of folders) test("F15", `leaving out ${name} leaves out exactly that`, (d) => {
  const v = review(d, "code", (r) => { for (const f of changed) write(`${r}/${f}`, "x"); }, ["--skip", `${folder}=unrelated: previous work`]);
  const x = v.check([v.job()]), all = [...x.json.files_to_review, ...x.json.skipped].length;
  same(JSON.stringify(x.json.skipped.map((s) => s.file).sort()), JSON.stringify(out.toSorted()), "left out"); same(all, changed.length + 1, "all changed files");
  holds(v.check([v.job({ answer: v.answer("PASS", undefined, { files: x.json.files_to_review.map((f) => f.file).join("\n") }) })]), "DONE");
});
test("F15", "a folder covers the staged and the current version, and never the same name with a colon", (d) => {
  const both = (r, f) => { write(`${r}/${f}`, "staged"); git(r, "add", `./${f}`); write(`${r}/${f}`, "now"); }, setup = (r) => { both(r, "docs/a.js"); both(r, ":docs/a.js"); };
  const left = (folder) => evidence(v.r, ["request", "code", "--skip", `${folder}=unrelated: x`]).out.split("\n").filter((l) => l.endsWith("(unrelated: x)")).map((l) => l.slice(2, -15)).sort().join();
  const v = review(d, "code", setup); same(left("docs/"), ":docs/a.js,docs/a.js", "docs/"); same(left(":docs/"), '":docs/a.js",:":docs/a.js"', ":docs/");
});
test("F15", "a folder name that contains a reason is never cut short to the folder above it", (d) => {
  const inner = "docs/=generated: archive", v = review(d, "code", (r) => { write(`${r}/docs/outside.js`, "x"); write(`${r}/${inner}/a.js`, "x"); }, ["--skip", `${inner}/=unrelated: previous work`]);
  ok(v.made.includes("- docs/outside.js (added)\n") && v.made.includes(`- ${inner}/a.js (unrelated: previous work)\n`), v.made);
  rejected(v.check([v.job()]), "as read: docs/outside.js"); holds(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js\ndocs/outside.js" }) })]), "DONE");
  for (const s of [`${inner}/=unrelated:`, "docs/=generated: other/=unrelated: x", "=unrelated: x"]) { const x = evidence(v.r, ["request", "code", "--skip", s]); exit(x, 1); same(x.out, "", s); }
});
test("F15", "a reason may mention another reason, and is kept whole", (d) => {
  const why = "unrelated: documents the =generated: marker", v = review(d, "code", (r) => { write(`${r}/a.js`, "x"); write(`${r}/docs/b.js`, "x"); }, ["--skip", `a.js=${why}`, "--skip", `docs/=${why}`]);
  ok(v.made.includes(`- a.js (${why})\n`) && v.made.includes(`- docs/b.js (${why})\n`), v.made);
  const x = v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js" }) })]); holds(x, "DONE"); same(x.json.skipped.map((s) => `${s.file} ${s.why}`).join(), `a.js ${why},docs/b.js ${why}`, "skipped");
});
test("F17", "a reason may mention a folder and another reason, and is kept whole", (d) => {
  const why = "unrelated: examples live under docs/=generated: marks generated files", v = review(d, "code", (r) => { write(`${r}/a.js`, "x"); write(`${r}/docs/b.js`, "x"); }, ["--skip", `a.js=${why}`]);
  ok(v.made.includes(`- a.js (${why})\n`) && v.made.includes("- docs/b.js (added)\n"), v.made);
  const folder = evidence(v.r, ["request", "code", "--skip", `docs/=${why}`]); exit(folder, 1); has(folder, "reword it"); same(folder.out, "", "a folder name with an unclear end"); // could mean a folder inside docs/
  rejected(v.check([v.job()]), "as read: docs/b.js"); const x = v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js\ndocs/b.js" }) })]); holds(x, "DONE"); same(JSON.stringify(x.json.skipped), JSON.stringify([{ file: "a.js", why }]), "skipped");
});
test("F17", "an exclusion given again never leaves out anything else", (d) => {
  const odd = "docs/=generated: archive.js", v = review(d, "code", (r) => { write(`${r}/${odd}`, "x"); write(`${r}/docs/notes.md`, "x"); });
  const ask = (...skips) => evidence(v.r, ["request", "code", ...skips.flatMap((s) => ["--skip", s])]), refusedAgain = (...skips) => { const x = ask(...skips); exit(x, 1); has(x, "already left out"); same(x.out, "", "printed a request"); };
  const once = ask(`${odd}=unrelated: x`); exit(once, 0); has(once, "- docs/notes.md (added)\n"); has(once, `- ${odd} (unrelated: x)\n`);
  refusedAgain(`${odd}=unrelated: x`, `${odd}=unrelated: x`); refusedAgain("docs/notes.md=unrelated: x", "docs/notes.md=immaterial: y"); refusedAgain("docs/=unrelated: x", "docs/notes.md=unrelated: x"); refusedAgain("docs/=unrelated: x", "docs/=unrelated: x");
  const both = ask("docs/notes.md=unrelated: one", "docs/=unrelated: rest"); exit(both, 0); has(both, "- docs/notes.md (unrelated: one)\n"); has(both, `- ${odd} (unrelated: rest)\n`); has(both, "- new.js (added)\n");
});
test("F15", "leaving out one end of a move keeps the other", (d) => {
  const moved = (r) => { fs.mkdirSync(`${r}/docs`); git(r, "mv", "a.js", "docs/moved.js"); }, v = review(d, "code", moved, ["--skip", "docs/=unrelated: x"]);
  ok(v.made.includes("- a.js (deleted)\n") && v.made.includes("- docs/moved.js (unrelated: x)"), v.made); rejected(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js" }) })]), "as read: a.js");
  has(evidence(v.r, ["request", "code", "--skip", "a.js=unrelated: x"]), "- docs/moved.js (added)"); has(evidence(v.r, ["request", "code"]), "- docs/moved.js (renamed from a.js)");
});
test("F15", "a folder without a changed file, a part of a name and a bare folder name are refused", (d) => {
  const v = review(d, "code", (r) => { write(`${r}/docs/a.js`, "x"); write(`${r}/:x/a.js`, "x"); });
  for (const s of ["doc/", "ocs/", "docs", "/docs/", "./docs/", ":docs/", " docs/", '"docs/"', "docs//", '":x', "x/", "/"]) { const x = evidence(v.r, ["request", "code", "--skip", `${s}=unrelated: x`]); exit(x, 1); has(x, "not among the files to review"); same(x.out, "", s); }
});
test("F11", "the command for a staged version shows it, whatever the file is called", (d) => {
  const names = ["my notes.md", "it's.md", 'a"b.md', "line\nbreak.md", "tệp.md", "$HOME.md", "1:x.md", ":y.md"];
  const v = review(d, "code", (r) => { for (const f of names) write(`${r}/${f}`, `staged ${f}`); git(r, "add", "."); for (const f of names) fs.rmSync(`${r}/${f}`); });
  const seen = [...v.made.matchAll(/version, read it with: (git cat-file blob .*)\)$/gm)].map((m) => spawnSync("bash", ["-c", m[1]], { cwd: v.r, encoding: "utf8" }).stdout);
  same(JSON.stringify(seen.sort()), JSON.stringify(names.map((f) => `staged ${f}`).sort()), "contents");
});
test("F11", "leaving everything out, or having no change, is not a review", (d) => {
  const v = review(d); let r = evidence(v.r, ["request", "code", "--skip", "new.js=immaterial: x"]); exit(r, 1); has(r, "no changed file is left");
  fs.rmSync(`${v.r}/new.js`); r = evidence(v.r, ["request", "code"]); exit(r, 1); has(r, "--base"); exit(evidence(v.r, ["request", "plan"]), 0);
});
test("F11", "same code, other scope: a file cannot be left out after the review", (d) => {
  const v = review(d, "code", (r) => write(`${r}/a.js`, "x")), args = ["--skip", "a.js=unrelated: x"];
  rejected(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js" }) })], { args }), "scope is not the one that was requested");
  holds(v.check([v.job()]), "DONE"); rejected(v.check([v.job()], { args }), "scope is not the one that was requested");
});
test("F11", "committed work is compared with the point where the branch began", (d) => {
  const setup = (r) => { git(r, "checkout", "-qb", "topic"); committed(r, "c.js"); git(r, "rm", "-q", "a.js"); git(r, "commit", "-qm", "gone"); git(r, "checkout", "-q", "main"); committed(r, "other.js"); git(r, "checkout", "-q", "topic"); };
  const v = review(d, "code", setup, ["--base", "main"]), x = v.check([v.job()]);
  rejected(x, "does not list"); same(x.json.files_to_review.map((f) => `${f.file} ${f.what}`).sort().join(), "a.js deleted,c.js added,new.js added", "files");
  holds(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "a.js\nc.js\nnew.js" }) })]), "DONE");
  exit(evidence(v.r, ["request", "code", "--base", "nowhere"]), 1);
});
test("F11", "wrong worktree and wrong repository", (d) => {
  const v = review(d); git(v.r, "worktree", "add", "-q", `${d}/w2`); write(`${d}/w2/new.js`, "untracked\n"); const other = repo(d, "other"); write(`${other}/new.js`, "untracked\n");
  for (const w of [`${d}/w2`, other]) rejected(v.check([v.job()], { args: ["--repo", w] }), "made for another worktree");
});
for (const purpose of ["plan", "consult"]) test("F11", `a ${purpose} review needs no changed file, and no file is undecided`, (d) => {
  const v = review(d, purpose, (r) => committed(r, ".env.example")), x = v.check([v.job({ answer: v.answer("PASS", undefined, { files: "none" }) })]);
  holds(x, "DONE"); same(x.json.not_covered.length, 1, "not covered"); exit(evidence(v.r, ["request", purpose, "--skip", "new.js=unrelated: x"]), 1);
});
test("F11", "a repair review covers the whole change, or what came after a commit", (d) => {
  const v = review(d, "repair", (r) => write(`${r}/a.js`, "x")); rejected(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js" }) })]), "as read: a.js");
  fs.mkdirSync(`${d}/2`); const w = review(`${d}/2`, "repair", (r) => { git(r, "checkout", "-qb", "topic"); committed(r, "c.js"); }, ["--base", "HEAD"]);
  const x = w.check([w.job({ answer: w.answer("PASS", undefined, { files: "new.js" }) })]); holds(x, "DONE"); same(x.json.compared_with, git(w.r, "rev-parse", "HEAD").trim(), "base");
});
test("F11", "a committed change that is undone only in the index and on disk is still part of the review", (d) => {
  const setup = (r) => { git(r, "checkout", "-qb", "topic"); write(`${r}/a.js`, "changed\n"); git(r, "commit", "-qam", "change"); write(`${r}/a.js`, "one\n"); git(r, "add", "a.js"); };
  const v = review(d, "code", setup, ["--base", "main"]); rejected(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js" }) })]), "as read: HEAD:a.js");
  ok(v.made.includes('- HEAD:a.js (committed version, read it with: git cat-file blob HEAD:a.js)\n'), v.made);
  holds(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js\nHEAD:a.js" }) })]), "DONE");
});
test("F13", "a finding below or inside the list of files is still read", (d) => {
  const v = review(d); holds(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "- new.js\n- a.js - [P1] wrong result" }) })]), "REVIEW_PENDING");
  holds(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "new.js\n\n1. [P1] new.js:1 - wrong" }) })]), "BLOCKED");
});
test("F11", "a changed file that may hold secrets is never requested, and holds the review back", (d) => {
  const setup = (r) => { committed(r, ".env.example"); write(`${r}/.env.example`, "B=2"); git(r, "add", "-f", ".env.example"); }, v = review(d, "code", setup), jobs = [v.job()];
  ok(!v.made.includes("- .env.example (") && v.made.includes("must not be opened"), v.made);
  const x = v.check(jobs); holds(x, "REVIEW_PENDING"); same(x.json.undecided.join(), ".env.example", "undecided");
  const out = v.check(jobs, { args: ["--outside", ".env.example"] }); exit(out, 1); has(out, "Git shows a change in .env.example");
  has(evidence(v.r, ["request", "code", "--skip", ".env.example=unrelated: edited by the owner"]), "- .env.example (unrelated: edited by the owner)");
});
test("F11", "a result names the release its script belongs to", (d) => { const v = review(d); same(v.check([v.job()]).json.release, sha(manifest(PACKAGE)), "release"); });

// name -> [job times, reason or nothing if valid]. The times are made for one request, from the time in its ID: at(ms) is that time plus ms.
// Times made in advance would be too old by the time a slow machine reaches the test.
const times = {
  "valid times": [(at) => ({ startedAt: at(0), completedAt: at(20) })],
  "start and completion in the same instant": [(at) => ({ startedAt: at(0), completedAt: at(0) })],
  "whole seconds": [(at) => ({ startedAt: at(1000).replace(/\.\d+/, ""), completedAt: at(2000).replace(/\.\d+/, "") })],
  "a zone offset": [(at) => ({ startedAt: at(7201000).replace("Z", "+02:00"), completedAt: at(-12598000).replace("Z", "-03:30") })],
  "an invalid start": [() => ({ startedAt: "banana" }), "no valid start time"], "an invalid completion": [() => ({ completedAt: "banana" }), "no valid completion time"],
  "a missing start": [() => ({ startedAt: undefined }), "no valid start time"], "a missing completion": [() => ({ completedAt: null }), "no valid completion time"],
  "a number instead of a time": [(at) => ({ startedAt: Date.parse(at(0)) }), "no valid start time"], "a time without a zone": [(at) => ({ startedAt: at(0).replace("Z", "") }), "no valid start time"],
  "a day that does not exist": [() => ({ completedAt: "2027-02-30T10:00:00Z" }), "no valid completion time"],
  "more digits than can be compared": [(at) => ({ startedAt: at(0).replace("Z", "9Z") }), "no valid start time"],
  "completion before start": [(at) => ({ startedAt: at(3000), completedAt: at(2000) }), "completed before it started"],
  "a start before the request": [(at) => ({ startedAt: at(-60000), completedAt: at(0) }), "before the request"],
  "times in the future": [(at) => ({ startedAt: at(0), completedAt: at(3600000) }), "in the future"],
};
const timesFor = (name, id) => { const [, y, mo, d, h, mi, s] = /-(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z-/.exec(id), asked = Date.UTC(y, mo - 1, d, h, mi, s); return times[name][0]((ms) => new Date(asked + ms).toISOString()); };
const judge = (v, name) => { const x = v.check([v.job(timesFor(name, v.id))]), reason = times[name][1]; if (reason) rejected(x, reason); else holds(x, "DONE"); };
for (const name of Object.keys(times)) test("F12", name, (d) => judge(review(d), name));
test("F16", "every case still holds when its request is made long after this suite started", (d) => {
  // The tool runs with a clock that is two hours ahead of this process, so a time taken from this process, early or late, does not fit.
  const clock = `${d}/clock.cjs`, env = { NODE_OPTIONS: `--require "${clock}"` };
  write(clock, "const Real = Date, now = () => Real.now() + 7200000; globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } };");
  const v = review(d, "code", undefined, [], env); for (const name of Object.keys(times)) try { judge(v, name); } catch (e) { throw new Error(`${name}: ${e.message}`); }
  rejected(v.check([v.job()]), "before the request"); // the shifted clock is in use: a time from this process is refused
});

test("C01", "a folder that cannot be inspected leaves its excluded file undecided, but stops for an ordinary file", (d) => {
  if (process.getuid?.() === 0) throw new Skip("root ignores file modes");
  const lock = (r) => fs.chmodSync(`${r}/locked`, 0), open = (r) => fs.chmodSync(`${r}/locked`, 0o700);
  const v = review(d, "code", (r) => { committed(r, "locked/inner/.env"); lock(r); });
  const x = v.check([v.job()]); holds(x, "REVIEW_PENDING"); same(x.json.undecided.sort().join(), "locked/,locked/inner/.env", "undecided");
  holds(v.check([v.job()], { args: ["--outside", "locked/inner/.env", "--outside", "locked/"] }), "DONE"); open(v.r);
  const r = repo(d, "b"); committed(r, "locked/inner/x.js"); lock(r); const s = evidence(r, ["state"]); open(r); refused(s); has(s, "cannot inspect locked/inner/x.js");
});
test("C01", "two names that are not UTF-8 stay apart", (d) => {
  const r = repo(d), add = (hex) => fs.writeFileSync(Buffer.concat([Buffer.from(`${r}/`), Buffer.from(hex, "hex"), Buffer.from(".env")]), "A=1");
  try { add("ff"); add("fe"); } catch (e) { throw new Skip(`this file system refuses such names (${e.code})`); }
  const s = evidence(r, ["state"]); has(s, 'Not covered: "\\377.env"'); has(s, 'Not covered: "\\376.env"');
});
test("C01", "unusual names are quoted, so none can pass for another", (d) => { // the same rule as above, on every system
  const v = review(d, "code", (r) => committed(r, 'a"b.env', "a\nb.env", "é.env")), x = v.check([v.job()]);
  same(x.json.undecided.sort().join(" "), '"a\\012b.env" "a\\042b.env" é.env', "undecided");
  same(v.check([v.job()], { args: ["--outside", '"a\\012b.env"'] }).json.undecided.length, 2, "one declaration rules out one file");
});
test("C01", "a build with the same version but other contents fails the release gate", (d) => {
  const h = home(d), older = otherVersion(d, read(`${PACKAGE}/VERSION`).trim()); exit(installer(h, ["install"], { from: older }), 0);
  exit(installer(h, ["verify"]), 0); const r = installer(h, ["verify", sha(manifest(PACKAGE))]); exit(r, 1); has(r, "Intact, but this is release");
  ok(/verify EXPECTED_RELEASE_ID/.test(read(`${PACKAGE}/tests/acceptance-cases.md`)), "the gate does not ask for the expected release");
});

test("F05", "check prints the names of the levels, and still takes the old option", (d) => {
  const v = review(d), jobs = [v.job({ answer: v.answer("CHANGES_REQUIRED", [0, 0, 1, 2], { body: "[P2] new.js:1 - x\n[P3] a.js:1 - y\n[P3] a.js:2 - z" }) })], old = v.check(jobs, { args: ["--defer-p2", "accepted for now"] }), now = v.check(jobs, { args: WHY });
  holds(now, "DONE_WITH_KNOWN_ISSUE"); same(JSON.stringify(old.json), JSON.stringify(now.json), "result with the old option"); same(JSON.stringify(now.json.findings), '{"DANGER":0,"BROKEN":0,"LIMITED":1,"MINOR":2}', "findings"); same(now.json.known_issue, "accepted for now", "reason"); ok(!("deferred_p2" in now.json), "the old key");
  const open = v.check(jobs); ok(open.json.held_back_by.startsWith("a LIMITED finding is open"), open.json.held_back_by); ok(!/\bP[0-3]\b/.test(open.out), "a short code in the output");
  const both = v.check(jobs, { args: [...WHY, "--defer-p2", "accepted for now"] }); exit(both, 1); has(both, "Use only one");
});
test("F05", "the policy defines every status once and never counts an open DANGER or BROKEN finding as done", () => {
  const text = read(`${PACKAGE}/rules/development.md`);
  for (const s of ["DONE_SIMPLE", "DONE", "DONE_WITH_KNOWN_ISSUE", "REVIEW_PENDING", "NEEDS_DECISION", "BLOCKED"]) same(text.split(`- \`${s}\`:`).length, 2, s);
  ok(text.includes("An open DANGER or BROKEN finding is always `BLOCKED` or `NEEDS_DECISION`"), "the rule for DANGER and BROKEN is missing");
  ok(text.includes("a required check still fails"), "failing checks are not covered");
});

test("X18", "nothing but the home folder, the temporary folder and the chat's own ID is taken from the environment", () => {
  const code = read(`${PACKAGE}/scripts/codex-evidence.mjs`), shell = read(`${PACKAGE}/scripts/install.sh`) + read(`${PACKAGE}/scripts/codex-evidence.sh`);
  same([...new Set([...code.matchAll(/process\.env\b(?:\.(\w+))?/g)].map((m) => m[1] ?? "all"))].sort().join(), "CODEX_COMPANION_SESSION_ID,all", "helper"); // all: passed on to Git without GIT_*
  same([...new Set([...shell.matchAll(/\$\{?([A-Z][A-Z_]+)\b/g)].map((m) => m[1]))].filter((n) => !["FILES", "PKG", "RULE", "STORE"].includes(n)).sort().join(), "HOME,TMPDIR", "installer");
});

test("X17", "the version is the same everywhere", () => {
  const v = read(`${PACKAGE}/VERSION`).trim();
  ok(read(`${PACKAGE}/rules/development.md`).startsWith(`<!-- DEVHARNESS v${v}:`), "rule"); same(read(`${PACKAGE}/rules/development.md`).split("\n")[1], `# Development policy (DevHarness ${v})`, "the visible heading, because Claude Code removes comments"); ok(/`cat ~\/\.dev-harness\/VERSION`[^\n]*If that differs, or after an update, read `~\/\.claude\/rules\/dev-harness\.md`/.test(read(`${PACKAGE}/rules/development.md`)), "how an open chat gets a new version"); ok(read(`${PACKAGE}/README.md`).startsWith(`# DevHarness ${v}\n`), "README");
  ok(read(`${PACKAGE}/CHANGELOG.md`).startsWith(`# Changelog\n\n## ${v} `), "changelog");
});

// ------------------------------------------------------------------ a review after its content is committed

const at = (v) => /--at ([0-9a-f]{40})/.exec(v.made)[1], commitAll = (r) => { git(r, "add", "-A"); git(r, "commit", "-qm", "work"); };
const then = (v) => run("sh", ["-c", `printf "%s\\n" ${/ (--at .*)$/m.exec(v.made)[1]}`]).out.trim().split("\n"); // the options that request printed, as the shell reads them
const again = (v, { files = "new.js", args = [] } = {}) => v.check([v.job({ answer: v.answer("PASS", undefined, { files }) })], { args: [...args, ...then(v)] });
const NOT_AS = "does not hold exactly what was reviewed";
test("E01", "a review still counts once its content is committed, and the result names both states", (d) => {
  const v = review(d, "code", (r) => { write(`${r}/a.js`, "x"); fs.rmSync(`${r}/sub/b.js`); }), files = "new.js\na.js\nsub/b.js"; holds(again(v, { files }), "DONE"); commitAll(v.r);
  const x = again(v, { files }); holds(x, "DONE"); same(x.json.reviewed_commit, at(v), "commit of the review"); same(x.json.commit, git(v.r, "rev-parse", "HEAD").trim(), "commit of now");
  ok(x.json.state !== x.json.reviewed_state, "the present fingerprint is not shown"); same(x.json.state, state(v.r), "state"); rejected(v.check([v.job()]), "not the code that was reviewed"); // without --at as before
});
test("E01", "a review still counts after several commits are joined, although its base is gone from the history", (d) => {
  const setup = (r) => { git(r, "branch", "start"); write(`${r}/a.js`, "first\n"); commitAll(r); write(`${r}/new.js`, "untracked\n"); commitAll(r); }, v = review(d, "code", setup, ["--base", "HEAD~1"]);
  git(v.r, "reset", "-q", "--soft", "start"); git(v.r, "commit", "-qm", "joined"); const base = /--base ([0-9a-f]{40})/.exec(v.made)[1];
  const x = again(v, { args: ["--base", base] }); holds(x, "DONE"); same(x.json.compared_with, base, "base"); same(git(v.r, "rev-list", "--count", "HEAD").trim(), "2", "commits");
});
test("E01", "a review still counts after an amend", (d) => { const v = review(d, "code", (r) => { write(`${r}/a.js`, "x"); commitAll(r); }); git(v.r, "add", "-A"); git(v.r, "commit", "-q", "--amend", "--no-edit"); holds(again(v), "DONE"); });
test("E01", "committed work with later edits keeps its names, so that the same check holds after an amend and a join", (d) => {
  const setup = (r) => { git(r, "branch", "start"); write(`${r}/a.js`, "two\n"); fs.renameSync(`${r}/sub/b.js`, `${r}/moved.js`); commitAll(r); write(`${r}/a.js`, "three\n"); write(`${r}/moved.js`, "edited\n"); }, files = "new.js\na.js\nHEAD:a.js\nmoved.js\nsub/b.js";
  const v = review(d, "code", setup, ["--base", "start"]), args = ["--base", /--base ([0-9a-f]{40})/.exec(v.made)[1]]; ok(v.made.includes("- HEAD:a.js (committed version") && !v.made.includes("- :a.js") && !v.made.includes("HEAD:moved.js"), v.made); holds(again(v, { files, args }), "DONE");
  git(v.r, "add", "-A"); git(v.r, "commit", "-q", "--amend", "--no-edit"); holds(again(v, { files, args }), "DONE"); git(v.r, "reset", "-q", "--soft", "start"); git(v.r, "commit", "-qm", "joined"); holds(again(v, { files, args }), "DONE");
});
for (const skip of [[], ["--skip", ":a.js=immaterial: replaced later"]]) test("E01", `a request made before 1.1.0, which named such a version as staged${skip.length ? " and left it out" : ""}, can still be checked`, (d) => {
  const setup = (r) => { git(r, "branch", "start"); write(`${r}/a.js`, "two\n"); commitAll(r); write(`${r}/a.js`, "three\n"); }, v = review(d, "code", setup, ["--base", "start"]);
  const all = [[":a.js", "staged version, read it with: git show :0:a.js"], ["a.js", "modified"], ["new.js", "added"]].map(([file, what]) => ({ file, what })), files = all.slice(skip.length ? 1 : 0), base = git(v.r, "rev-parse", "start").trim();
  const digest = createHash("sha256").update(JSON.stringify(["code", state(v.r), { base, files, skipped: skip.length ? [{ file: ":a.js", why: "immaterial: replaced later" }] : [] }])).digest("hex").slice(0, 16), id = v.id.replace(/.{16}$/, digest);
  ok(id !== v.id, "same name"); holds(v.check([v.job({ answer: v.answer("PASS", undefined, { files: files.map((f) => f.file).join("\n") }).replaceAll(v.id, id) })], { request: id, args: ["--base", "start", ...skip] }), "DONE");
});
for (const [name, act, reason] of [
  ["changed before the commit", (r) => { fs.appendFileSync(`${r}/new.js`, "more"); commitAll(r); }, "not the code that was reviewed"],
  ["changed after the commit", (r) => { commitAll(r); fs.appendFileSync(`${r}/new.js`, "more"); }, "not the code that was reviewed"],
  ["committed with another mode", (r) => { commitAll(r); fs.chmodSync(`${r}/new.js`, 0o755); }, "not the code that was reviewed"],
  ["left out of the commit", (r) => { write(`${r}/a.js`, "x"); git(r, "commit", "-qm", "part", "a.js"); }, `${NOT_AS}: new.js`],
  ["committed in another version than the one on disk", (r) => { write(`${r}/new.js`, "other\n"); commitAll(r); write(`${r}/new.js`, "untracked\n"); git(r, "add", "new.js"); }, `${NOT_AS}: new.js`],
  ["committed, then removed from the index", (r) => { commitAll(r); git(r, "rm", "-q", "--cached", "new.js"); }, `${NOT_AS}: new.js`],
  ["joined by a file that is gone again from disk and index", (r) => { write(`${r}/x.js`, "x"); commitAll(r); git(r, "rm", "-q", "x.js"); }, `${NOT_AS}: x.js`],
]) test("E02", `a review does not count for content that was ${name}`, (d) => { const v = review(d, "code", (r) => write(`${r}/a.js`, "x")); act(v.r); rejected(again(v, { files: "new.js\na.js" }), reason); });
// a.js has another content in the first commit, the last one, the index and on disk: base, head, index, disk. Each row says which versions
// are left out and which one may be in the commit made after the review.
for (const [name, index, skip, fits] of [
  ["the committed version was reviewed, the edit on disk is unrelated", "head", { "a.js": "unrelated" }, ["head"]],
  ["the committed version was reviewed, the edit on disk is generated", "head", { "a.js": "generated" }, ["head", "disk"]],
  ["the committed and the staged version were reviewed, the edit on disk is unrelated", "index", { "a.js": "unrelated" }, ["index"]],
  ["the committed version was reviewed, both others are unrelated", "index", { "a.js": "unrelated", ":a.js": "unrelated" }, ["head"]],
  ["the committed version was reviewed, the staged one is generated and the edit on disk unrelated", "index", { "a.js": "unrelated", ":a.js": "generated" }, ["head", "index"]],
  ["the edit on disk was reviewed, the committed version is unrelated", "head", { "HEAD:a.js": "unrelated" }, ["disk"]],
]) test("E02", `${name}: only ${fits.join(" or ")} fits`, (d) => {
  const args = Object.entries(skip).flatMap(([file, kind]) => ["--skip", `${file}=${kind}: some reason`]);
  const v = review(d, "code", (r) => { git(r, "branch", "start"); write(`${r}/a.js`, "head"); commitAll(r); write(`${r}/a.js`, index); git(r, "add", "a.js"); write(`${r}/a.js`, "disk"); }, ["--base", "start", ...args]);
  const files = ["new.js", "a.js", ":a.js", "HEAD:a.js"].filter((f) => !skip[f] && v.made.includes(`- ${f} (`)).join("\n"), start = git(v.r, "rev-parse", "start").trim(), before = git(v.r, "rev-parse", "HEAD").trim();
  for (const content of ["base", "head", "index", "disk"]) {
    git(v.r, "reset", "-q", "--soft", before); write(`${v.r}/a.js`, content); git(v.r, "add", "a.js", "new.js"); git(v.r, "commit", "-qm", content);
    write(`${v.r}/a.js`, content === "disk" && index === "head" ? "disk" : index); git(v.r, "add", "a.js"); write(`${v.r}/a.js`, "disk"); // as at the review: a staged file may have become the one on disk
    const x = again(v, { files, args: ["--base", start, ...args] }); if (fits.includes(content)) holds(x, "DONE"); else rejected(x, `${NOT_AS}: a.js`);
  }
});
for (const name of ["a.js", "my =100% ü\"'.js", ":(top)x.js"]) test("E02", `a partly staged file still counts once it is staged and committed: ${name}`, (d) => {
  const v = review(d, "code", (r) => { committed(r, name); write(`${r}/${name}`, "staged"); git(r, "add", "-A"); write(`${r}/${name}`, "disk"); }), files = [...v.made.matchAll(/^- (.*) \((?:staged version|modified|added)/gm)].map((m) => m[1]).join("\n");
  same(files.split("\n").length, 3, "files"); ok(then(v).includes("--staged"), v.made); holds(again(v, { files }), "DONE"); git(v.r, "add", "-A"); holds(again(v, { files }), "DONE"); git(v.r, "commit", "-qm", "all"); holds(again(v, { files }), "DONE");
  write(`${v.r}/${name}`, "other"); git(v.r, "add", "-A"); write(`${v.r}/${name}`, "disk"); rejected(again(v, { files }), "does not hold exactly what was reviewed"); // staged since, and never reviewed
});
test("E02", "a wrong or missing --staged gives another fingerprint, and it needs --at", (d) => {
  const v = review(d, "code", (r) => { write(`${r}/a.js`, "staged"); git(r, "add", "a.js"); write(`${r}/a.js`, "disk"); }), files = "new.js\na.js\n:a.js", options = then(v), jobs = [v.job({ answer: v.answer("PASS", undefined, { files }) })]; commitAll(v.r); holds(v.check(jobs, { args: options }), "DONE");
  for (const args of [options.slice(0, 2), [...options.slice(0, 3), "a.js=deleted"], [...options, "--staged", `b.js=100644 ${"0".repeat(40)}`]]) rejected(v.check(jobs, { args }), "not the code that was reviewed");
  for (const args of [options.slice(2), [...options, "--staged", "a.js"]]) { const x = evidence(v.r, ["check", "code", v.id, ...args], { HOME: v.h }); exit(x, 1); has(x, "--staged needs"); }
});
for (const [disk, fits] of [["one\n", "staged"], ["changed", "changed"]]) test("E02", `a file deleted by the last commit and staged again: only the ${fits} version may be committed`, (d) => {
  const v = review(d, "code", (r) => { git(r, "branch", "start"); git(r, "rm", "-q", "a.js"); git(r, "commit", "-qm", "gone"); write(`${r}/a.js`, "staged"); git(r, "add", "a.js"); write(`${r}/a.js`, disk); }, ["--base", "start"]), before = at(v);
  const o = { files: "new.js\na.js\n:a.js", args: ["--base", git(v.r, "rev-parse", "start").trim()] }; ok(v.made.includes("deleted in the last commit"), v.made); holds(again(v, o), "DONE");
  for (const content of ["none", "staged", "changed", "one\n"]) {
    git(v.r, "reset", "-q", "--soft", before); fs.rmSync(`${v.r}/a.js`); if (content !== "none") write(`${v.r}/a.js`, content); git(v.r, "add", "-A"); git(v.r, "commit", "-qm", "x"); write(`${v.r}/a.js`, disk);
    if (content === fits) holds(again(v, o), "DONE"); else rejected(again(v, o), `${NOT_AS}: a.js`);
  }
});
test("E02", "a file deleted by the last commit whose copy on disk is generated: the staged version may not be left out", (d) => {
  const skip = ["--skip", "a.js=generated: by a tool"], v = review(d, "code", (r) => { git(r, "branch", "start"); git(r, "rm", "-q", "a.js"); git(r, "commit", "-qm", "gone"); write(`${r}/a.js`, "staged"); git(r, "add", "a.js"); write(`${r}/a.js`, "built"); }, ["--base", "start", ...skip]);
  const o = { files: "new.js\n:a.js", args: ["--base", git(v.r, "rev-parse", "start").trim(), ...skip] }; git(v.r, "rm", "-qf", "--cached", "a.js"); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "x"); write(`${v.r}/a.js`, "staged"); git(v.r, "add", "a.js"); write(`${v.r}/a.js`, "built"); rejected(again(v, o), `${NOT_AS}: a.js`);
});
for (const skip of [[], ["--skip", "a.js=generated: by a tool"]]) test("E02", `a file that Git was told to forget and that was changed on disk${skip.length ? " by a tool" : ""} may be committed either way`, (d) => {
  const v = review(d, "code", (r) => { git(r, "rm", "-q", "--cached", "a.js"); write(`${r}/a.js`, "changed"); }, skip), o = { files: skip.length ? "new.js" : "new.js\na.js", args: skip };
  holds(again(v, o), "DONE"); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "forget"); holds(again(v, o), "DONE"); commitAll(v.r); holds(again(v, o), "DONE"); write(`${v.r}/a.js`, "other"); commitAll(v.r); write(`${v.r}/a.js`, "changed"); rejected(again(v, o), `${NOT_AS}: a.js`);
});
test("E02", "a reviewed staged version may not be left out because the file on disk is as before", (d) => {
  const v = review(d, "code", (r) => { git(r, "branch", "start"); write(`${r}/a.js`, "head"); commitAll(r); write(`${r}/a.js`, "staged"); git(r, "add", "a.js"); write(`${r}/a.js`, "one\n"); }, ["--base", "start"]);
  const o = { files: "new.js\n:a.js\nHEAD:a.js", args: ["--base", git(v.r, "rev-parse", "start").trim()] }; ok(!v.made.includes("- a.js ("), v.made); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "x"); holds(again(v, o), "DONE"); commitAll(v.r); rejected(again(v, o), `${NOT_AS}: a.js`);
  write(`${v.r}/a.js`, "staged"); git(v.r, "add", "a.js"); write(`${v.r}/a.js`, "one\n"); rejected(again(v, o), `${NOT_AS}: a.js`); // still staged, but the commit has undone it
});
test("E02", "a moved and edited file still counts, whichever part of the move was staged", (d) => {
  const v = review(d, "code", (r) => { fs.renameSync(`${r}/a.js`, `${r}/b.js`); git(r, "add", "b.js"); write(`${r}/b.js`, "edited"); }), o = { files: "new.js\na.js\nb.js" }; ok(!v.made.includes("- :b.js"), v.made); holds(again(v, o), "DONE"); commitAll(v.r); holds(again(v, o), "DONE");
});
test("E02", "something staged after the review and not committed is noticed", (d) => {
  const v = review(d); git(v.r, "add", "new.js"); holds(again(v), "DONE"); write(`${v.r}/a.js`, "sneaked in"); git(v.r, "add", "a.js"); write(`${v.r}/a.js`, "one\n"); rejected(again(v), "the index does not hold exactly what was reviewed: a.js"); write(`${v.r}/x.js`, "x"); git(v.r, "add", "x.js"); fs.unlinkSync(`${v.r}/x.js`); rejected(again(v), "the index does not hold exactly what was reviewed: a.js, x.js"); git(v.r, "rm", "-q", "--cached", "x.js"); git(v.r, "commit", "-qm", "x"); rejected(again(v), `${NOT_AS}: a.js`);
});
test("E02", "a file that Git was told to forget has to be gone from the commit", (d) => {
  const v = review(d, "code", (r) => { fs.chmodSync(`${r}/a.js`, 0o755); commitAll(r); git(r, "rm", "-q", "--cached", "a.js"); }), files = "new.js\na.js"; ok(v.made.includes("- a.js (unchanged on disk, removed from the index, mode 100755)"), v.made);
  holds(again(v, { files }), "DONE"); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "forget"); holds(again(v, { files }), "DONE"); commitAll(v.r); rejected(again(v, { files }), `${NOT_AS}: a.js`);
  git(v.r, "reset", "-q", "--soft", at(v)); rejected(again(v, { files }), "the index does not hold exactly what was reviewed: a.js");
});
for (const how of ["--cached", "-f"]) for (const skip of [[], ["--skip", `${how === "-f" ? "HEAD:" : ""}z.js=generated: by a tool`], ["--skip", `${how === "-f" ? "HEAD:" : ""}z.js=unrelated: other work`]]) test("E02", `a file that the branch added and Git was told to drop with ${how}${skip.length ? `, left out as ${/=(\w+)/.exec(skip[1])[1]}` : ""}`, (d) => {
  const v = review(d, "code", (r) => { git(r, "branch", "start"); write(`${r}/z.js`, "z"); commitAll(r); git(r, "rm", "-q", how, "z.js"); }, ["--base", "start", ...skip]), name = how === "-f" ? "HEAD:z.js" : "z.js", kind = /=(\w+)/.exec(skip[1])?.[1];
  const o = { files: skip.length ? "new.js" : `new.js\n${name}`, args: ["--base", git(v.r, "rev-parse", "start").trim(), ...skip] }, before = at(v); let x = again(v, o); holds(x, "DONE");
  if (!kind) { ok(new RegExp(`^- ${name} \\(.*removed from the index`, "m").test(v.made), v.made); ok(!x.json.files_to_review.some((f) => f.what.includes("removed")), "the scope digest differs from the one of 1.1.0"); }
  git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "dropped"); x = again(v, o); if (kind === "unrelated") rejected(x, `${NOT_AS}: z.js`); else holds(x, "DONE");
  git(v.r, "reset", "-q", "--soft", before); write(`${v.r}/z.js`, "z"); git(v.r, "add", "-A"); git(v.r, "commit", "-qm", "kept"); if (how === "-f") { git(v.r, "rm", "-q", "--cached", "z.js"); fs.unlinkSync(`${v.r}/z.js`); }
  x = again(v, o); if (kind) holds(x, "DONE"); else rejected(x, `${NOT_AS}: z.js`); // left out of the review, so it may stay
});
test("E02", "the reviewed removal of a file that the branch added may not be undone in the index before the commit", (d) => {
  const v = review(d, "code", (r) => { git(r, "branch", "start"); write(`${r}/z.js`, "z"); commitAll(r); git(r, "rm", "-q", "z.js"); }, ["--base", "start"]), o = { files: "new.js\nHEAD:z.js", args: ["--base", git(v.r, "rev-parse", "start").trim()] };
  holds(again(v, o), "DONE"); git(v.r, "reset", "-q", "HEAD", "--", "z.js"); rejected(again(v, o), "the index does not hold exactly what was reviewed: z.js"); git(v.r, "rm", "-q", "--cached", "z.js"); holds(again(v, o), "DONE"); commitAll(v.r); holds(again(v, o), "DONE");
});
test("E02", "a file that the branch added, Git was told to forget and that was changed on disk may come back only as changed", (d) => {
  const v = review(d, "code", (r) => { git(r, "branch", "start"); write(`${r}/z.js`, "z"); commitAll(r); git(r, "rm", "-q", "--cached", "z.js"); write(`${r}/z.js`, "changed"); }, ["--base", "start"]), o = { files: "new.js\nz.js\nHEAD:z.js", args: ["--base", git(v.r, "rev-parse", "start").trim()] }, before = at(v);
  for (const [content, fits] of [[null, true], ["changed", true], ["z", false]]) { git(v.r, "reset", "-q", "--soft", before); git(v.r, "rm", "-q", "-f", "--cached", "--ignore-unmatch", "z.js"); if (content) { write(`${v.r}/z.js`, content); git(v.r, "add", "z.js"); } git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "x"); write(`${v.r}/z.js`, "changed"); const x = again(v, o); if (fits) holds(x, "DONE"); else rejected(x, `${NOT_AS}: z.js`); }
});
test("E02", "a file that the branch added and that is only deleted on disk may stay in the commit or go", (d) => {
  const v = review(d, "code", (r) => { git(r, "branch", "start"); write(`${r}/z.js`, "z"); commitAll(r); fs.unlinkSync(`${r}/z.js`); }, ["--base", "start"]), o = { files: "new.js\nHEAD:z.js", args: ["--base", git(v.r, "rev-parse", "start").trim()] }, before = at(v);
  ok(/^- HEAD:z\.js \(.*deleted on disk since/m.test(v.made), v.made); ok(!v.made.includes("--staged"), v.made); holds(again(v, o), "DONE"); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "kept"); holds(again(v, o), "DONE"); commitAll(v.r); holds(again(v, o), "DONE");
  git(v.r, "reset", "-q", "--soft", before); write(`${v.r}/z.js`, "third"); commitAll(v.r); fs.unlinkSync(`${v.r}/z.js`); rejected(again(v, o), `${NOT_AS}: z.js`);
});
test("E02", "after the removal of a file is committed, only its reviewed new content may be staged", (d) => {
  const v = review(d, "code", (r) => { git(r, "rm", "-q", "--cached", "a.js"); write(`${r}/a.js`, "changed"); }), o = { files: "new.js\na.js" }; git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "forget");
  for (const [content, fits] of [["changed", true], ["one\n", false], ["third", false]]) { write(`${v.r}/a.js`, content); git(v.r, "add", "a.js"); write(`${v.r}/a.js`, "changed"); const x = again(v, o); if (fits) holds(x, "DONE"); else rejected(x, `${NOT_AS}: a.js`); }
});
test("E02", "an unrelated edit on disk may be staged once the reviewed staged version is committed, but not instead of it", (d) => {
  const skip = ["--skip", "a.js=unrelated: other work"], v = review(d, "code", (r) => { write(`${r}/a.js`, "staged"); git(r, "add", "a.js"); write(`${r}/a.js`, "disk"); }, skip), o = { files: "new.js\n:a.js", args: skip };
  git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "x"); holds(again(v, o), "DONE"); git(v.r, "add", "a.js"); holds(again(v, o), "DONE"); commitAll(v.r); rejected(again(v, o), `${NOT_AS}: a.js`);
});
for (const kind of ["generated", "unrelated"]) for (const disk of ["disk", "one\n"]) test("E02", `a plain git add makes no difference beside a staged version left out as ${kind}, with the file on disk ${disk === "disk" ? "unrelated" : "as before"}`, (d) => {
  const skip = ["--skip", `:a.js=${kind}: some reason`, ...(disk === "disk" ? ["--skip", "a.js=unrelated: other work"] : [])], v = review(d, "code", (r) => { write(`${r}/a.js`, "staged"); git(r, "add", "a.js"); write(`${r}/a.js`, disk); }, skip), o = { files: "new.js", args: skip };
  git(v.r, "add", "a.js"); holds(again(v, o), "DONE"); git(v.r, "reset", "-q"); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "x"); git(v.r, "add", "a.js"); holds(again(v, o), "DONE"); if (disk === "disk") { commitAll(v.r); rejected(again(v, o), `${NOT_AS}: a.js`); }
});
for (const removed of [true, false]) test("E02", `a file that the branch had moved and then ${removed ? "removed has to be gone from the commit" : "deleted only on disk may stay in the commit or go"}`, (d) => {
  const v = review(d, "code", (r) => { git(r, "branch", "start"); git(r, "mv", "a.js", "b.js"); git(r, "commit", "-qm", "move"); if (removed) git(r, "rm", "-q", "b.js"); else fs.unlinkSync(`${r}/b.js`); }, ["--base", "start"]), o = { files: "new.js\na.js", args: ["--base", git(v.r, "rev-parse", "start").trim()] }, before = at(v);
  holds(again(v, o), "DONE"); if (removed) { git(v.r, "reset", "-q", "HEAD", "--", "b.js"); rejected(again(v, o), "the index does not hold exactly what was reviewed: b.js"); git(v.r, "rm", "-q", "--cached", "b.js"); holds(again(v, o), "DONE"); }
  commitAll(v.r); holds(again(v, o), "DONE"); git(v.r, "reset", "-q", "--soft", before); git(v.r, "reset", "-q"); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "x"); if (removed) { git(v.r, "rm", "-q", "--cached", "b.js"); rejected(again(v, o), `${NOT_AS}: b.js`); } else holds(again(v, o), "DONE");
});
test("E02", "the option that names a removed file can be neither left out nor added, and an earlier request without it can still be checked", (d) => {
  const setup = (gone) => (r) => { git(r, "branch", "start"); write(`${r}/z.js`, "z"); commitAll(r); gone(r); }, files = "new.js\nHEAD:z.js", look = (v, args, request = v.id) => v.check([v.job({ answer: v.answer("PASS", undefined, { files }).replaceAll(v.id, request) })], { args: ["--base", base(v), ...args], request }), base = (v) => git(v.r, "rev-parse", "start").trim();
  for (const x of ["1", "2"]) fs.mkdirSync(`${d}/${x}`); const v = review(`${d}/1`, "code", setup((r) => git(r, "rm", "-q", "z.js")), ["--base", "start"]), w = review(`${d}/2`, "code", setup((r) => fs.unlinkSync(`${r}/z.js`)), ["--base", "start"]), mark = ["--staged", "z.js=deleted"];
  same(then(v).slice(2).join(" "), mark.join(" "), "printed"); holds(look(v, then(v)), "DONE"); rejected(look(v, then(v).slice(0, 2)), "the review scope is not the one"); holds(look(w, then(w)), "DONE"); rejected(look(w, [...then(w), ...mark]), "the review scope is not the one");
  const scope = { base: base(v), files: [["new.js", "added"], ["HEAD:z.js", "committed version, read it with: git show HEAD:z.js"]].map(([file, what]) => ({ file, what })), skipped: [] }, id = v.id.replace(/.{16}$/, createHash("sha256").update(JSON.stringify(["code", state(v.r), scope])).digest("hex").slice(0, 16));
  ok(id !== v.id, "same digest"); holds(look(v, then(v).slice(0, 2), id), "DONE"); holds(look(v, [], id), "DONE"); commitAll(v.r); holds(look(v, then(v).slice(0, 2), id), "DONE");
});
for (const staged of [true, false]) test("E02", `a file that the last commit deleted and that is restored ${staged ? "and staged" : "on disk"} may be committed again, but only as it was`, (d) => {
  const v = review(d, "code", (r) => { git(r, "branch", "start"); git(r, "rm", "-q", "a.js"); git(r, "commit", "-qm", "gone"); write(`${r}/a.js`, "one\n"); if (staged) git(r, "add", "a.js"); }, ["--base", "start"]), o = { files: "new.js\na.js", args: ["--base", git(v.r, "rev-parse", "start").trim()] }, before = at(v);
  holds(again(v, o), "DONE"); commitAll(v.r); holds(again(v, o), "DONE"); git(v.r, "reset", "-q", "--soft", before); write(`${v.r}/a.js`, "other"); commitAll(v.r); write(`${v.r}/a.js`, "one\n"); rejected(again(v, o), `${NOT_AS}: a.js`);
});
for (const kind of ["generated", "unrelated"]) for (const last of ["deleted", "changed"]) test("E02", `a file that the last commit ${last} and that is restored on disk may be committed so, with a staged version left out as ${kind}`, (d) => {
  const skip = ["--skip", `:a.js=${kind}: some reason`], v = review(d, "code", (r) => { git(r, "branch", "start"); if (last === "deleted") git(r, "rm", "-q", "a.js"); else { write(`${r}/a.js`, "head"); git(r, "add", "a.js"); } git(r, "commit", "-qm", "x"); write(`${r}/a.js`, "staged"); git(r, "add", "a.js"); write(`${r}/a.js`, "one\n"); }, ["--base", "start", ...skip]);
  const o = { files: `new.js\n${last === "deleted" ? "a.js" : "HEAD:a.js"}`, args: ["--base", git(v.r, "rev-parse", "start").trim(), ...skip] }, before = at(v); holds(again(v, o), "DONE"); commitAll(v.r); holds(again(v, o), "DONE");
  for (const [content, fits] of [["staged", kind === "generated"], ["third", false]]) { git(v.r, "reset", "-q", "--soft", before); write(`${v.r}/a.js`, content); commitAll(v.r); write(`${v.r}/a.js`, "one\n"); const x = again(v, o); if (fits) holds(x, "DONE"); else rejected(x, `${NOT_AS}: a.js`); }
});
for (const kind of ["generated", "unrelated"]) test("E02", `a staged version left out as ${kind} may stay staged or be dropped, but nothing else may be staged`, (d) => {
  const skip = ["--skip", `:a.js=${kind}: some reason`], v = review(d, "code", (r) => { write(`${r}/a.js`, "staged"); git(r, "add", "a.js"); write(`${r}/a.js`, "one\n"); }, skip), o = { files: "new.js", args: skip }, before = at(v);
  const stage = (text) => { write(`${v.r}/a.js`, text); git(v.r, "add", "a.js"); write(`${v.r}/a.js`, "one\n"); };
  for (const commit of [false, true]) { if (commit) { git(v.r, "reset", "-q"); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "x"); } stage("one\n"); holds(again(v, o), "DONE"); stage("staged"); holds(again(v, o), "DONE"); stage("third"); rejected(again(v, o), `${NOT_AS}: a.js`); }
  git(v.r, "reset", "-q", "--soft", before); stage("staged"); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "taken in"); if (kind === "unrelated") return rejected(again(v, o), `${NOT_AS}: a.js`);
  holds(again(v, o), "DONE"); stage("third"); rejected(again(v, o), `${NOT_AS}: a.js`);
});
test("E02", "after a commit of the reviewed file, the version from before it may not be staged again", (d) => {
  for (const [i, skip] of [[], ["--skip", ":a.js=generated: by a tool"], ["--skip", "a.js=generated: by a tool"]].entries()) {
    fs.mkdirSync(`${d}/${i}`); const v = review(`${d}/${i}`, "code", (r) => { if (i === 1) { write(`${r}/a.js`, "staged"); git(r, "add", "a.js"); } write(`${r}/a.js`, "disk"); }, skip), o = { files: i === 2 ? "new.js" : "new.js\na.js", args: skip };
    commitAll(v.r); holds(again(v, o), "DONE"); for (const old of i === 1 ? ["one\n", "staged"] : ["one\n"]) { write(`${v.r}/a.js`, old); git(v.r, "add", "a.js"); write(`${v.r}/a.js`, "disk"); rejected(again(v, o), `${NOT_AS}: a.js`); }
  }
});
for (const skip of [[], ["--skip", "HEAD:a.js=unrelated: other work"]]) test("E02", `a committed change that is undone on disk ${skip.length ? "and unrelated has to stay" : "may stay or be undone by the commit"}`, (d) => {
  const v = review(d, "code", (r) => { git(r, "branch", "start"); write(`${r}/a.js`, "head"); commitAll(r); write(`${r}/a.js`, "one\n"); }, ["--base", "start", ...skip]), args = ["--base", /--base ([0-9a-f]{40})/.exec(v.made)[1], ...skip];
  const files = skip.length ? "new.js" : "new.js\nHEAD:a.js"; ok(!v.made.includes("- a.js ("), v.made); git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "new"); holds(again(v, { files, args }), "DONE");
  commitAll(v.r); const x = again(v, { files, args }); if (skip.length) rejected(x, `${NOT_AS}: a.js`); else holds(x, "DONE");
});
test("E02", "both ends of a move have to be committed", (d) => {
  const v = review(d, "code", (r) => fs.renameSync(`${r}/a.js`, `${r}/moved.js`)), files = "new.js\nmoved.js"; ok(v.made.includes("moved.js (renamed from a.js)"), v.made);
  git(v.r, "add", "moved.js", "new.js"); git(v.r, "commit", "-qm", "half"); rejected(again(v, { files }), `${NOT_AS}: a.js`); git(v.r, "add", "-A"); rejected(again(v, { files }), `${NOT_AS}: a.js`);
  git(v.r, "commit", "-qm", "rest"); holds(again(v, { files }), "DONE");
});
test("E02", "a file left out as unrelated stays out of the commit, and a generated one may come along", (d) => {
  for (const [kind, alone, together] of [["unrelated", true, false], ["generated", true, true]]) {
    const dir = `${d}/${kind}`; fs.mkdirSync(dir); const skip = ["--skip", `a.js=${kind}: x`], v = review(dir, "code", (r) => write(`${r}/a.js`, "x"), skip);
    git(v.r, "add", "new.js"); git(v.r, "commit", "-qm", "mine"); const x = again(v, { args: skip }); if (alone) holds(x, "DONE");
    commitAll(v.r); const y = again(v, { args: skip }); if (together) holds(y, "DONE"); else rejected(y, `${NOT_AS}: a.js`);
  }
});
test("E02", "a file that may hold secrets and was committed since is noticed without being read", (d) => {
  const v = review(d, "code", (r) => committed(r, ".env.example")); write(`${v.r}/.env.example`, "SECRET"); git(v.r, "add", "-f", "-A"); git(v.r, "commit", "-qm", "all"); const x = again(v); exit(x, 1); same(x.json.verified, false, "verified"); ok(!x.all.includes("SECRET"), "leaked");
});
test("E02", "a file that Git converts cannot be carried over a commit, and the reason says so", (d) => {
  const v = review(d, "code", (r) => { write(`${r}/.gitattributes`, "*.js text eol=lf\n"); commitAll(r); write(`${r}/a.js`, "one\r\ntwo\r\n"); }); commitAll(v.r); const x = again(v, { files: "new.js\na.js" }); rejected(x, "Where Git converts files");
});
test("E02", "a wrong commit, one that is gone and other purposes are refused", (d) => {
  const v = review(d), old = at(v); commitAll(v.r); const now = git(v.r, "rev-parse", "HEAD").trim(), ask = (c, p = "code") => v.check([v.job()], { purpose: p, args: ["--at", c] });
  rejected(ask(now), "not the code that was reviewed"); for (const c of ["0".repeat(40), "-x", "nowhere"]) { const x = ask(c); exit(x, 1); same(x.out, "", c); } holds(ask(old), "DONE"); exit(ask(old, "plan"), 1);
});

// Every combination of what the base, the last commit, the index and the disk can hold for one file, with every way to leave versions out,
// against what is committed or staged afterwards. It calls the functions of the script itself, because a process for each would take hours.
async function combinations(script, dir, shard, of) {
  const fs = (await import("node:fs")).default, { execFileSync } = await import("node:child_process"), { snapshot, scopeOf, notAsReviewed, stagedOptions } = await import(script);
  const git = (args, input) => execFileSync("git", args, { cwd: dir, input, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim(), NONE = "0".repeat(40); git(["init", "-q"]);
  const oid = Object.fromEntries(["A", "H", "S", "D", "X", "k", "n"].map((c) => [c, git(["hash-object", "-w", "--stdin"], c)])), commits = {}; // k never changes, n is a new file next to f, m is the name that f had in the base if the branch moved it
  const names = (f, n, m) => [["f", f], ["k", "k"], ["m", m], ["n", n ? "n" : ""]], tree = (f, n, m) => git(["mktree"], names(f, n, m).filter(([, c]) => c).map(([p, c]) => `100644 blob ${oid[c]}\t${p}\n`).join(""));
  const commit = (f, n, parent, m) => (commits[[f, n, parent, m]] ??= git(["-c", "user.name=t", "-c", "user.email=t@example.invalid", "commit-tree", tree(f, n, m), "-m", "x", ...(parent ? ["-p", parent] : [])]));
  const stage = (f, n) => git(["update-index", "--index-info"], names(f, n).map(([p, c]) => (c ? `100644 ${oid[c]}\t${p}\n` : `0 ${NONE}\t${p}\n`)).join("")), head = (c) => git(["update-ref", "HEAD", c]);
  fs.writeFileSync(`${dir}/k`, "k"); fs.writeFileSync(`${dir}/n`, "n"); const wrong = []; let tried = 0, state = 0;
  for (const b of ["A", ""]) for (const h of ["A", "H", ""]) for (const s of ["A", "H", "S", ""]) for (const d of ["A", "H", "S", "D", ""]) for (const m of b || !h ? [""] : ["", h]) {
    if ((!b && [h, s, d].includes("A")) || state++ % of !== shard) continue;
    const base = commit(b, 0, "", m), last = commit(h, 0, base); head(last); stage(s, 0); if (d) fs.writeFileSync(`${dir}/f`, d); else fs.rmSync(`${dir}/f`, { force: true });
    const then = snapshot(dir, true), files = [...scopeOf("code", then, { base, skip: [] }).changed.values()].map((c) => c.file).filter((f) => !["m", "n"].includes(f)), skips = [[]];
    for (const f of files) for (const q of [...skips]) for (const kind of ["generated", "unrelated"]) skips.push([...q, `${f}=${kind}: x`]);
    const scopes = skips.map((skip) => [skip, scopeOf("code", then, { base, skip }).digest]), options = stagedOptions(then, base).filter((o) => o !== "--staged"), forgotten = h && !s && d;
    for (const [c, x] of [...new Set([s, d, h, "X"])].map((v) => [null, v]).concat([...new Set([d, s, h, "", "X"])].map((v) => [v, v]))) { // committed afterwards, and staged
      head(c === null ? last : commit(c, 1, last)); stage(x, c !== null); const now = snapshot(dir, false, last, options), show = (v) => v || "none";
      for (const [skip, digest] of scopes) {
        tried++; const scope = scopeOf("code", now, { base, skip }), what = `base ${show(b)}${m ? ` moved from ${m}` : ""}, last commit ${show(h)}, index ${show(s)}, disk ${show(d)}, left out [${skip}], then committed ${c ?? "nothing"}, staged ${show(x)}`;
        if (now.state !== then.state || scope.digest !== digest) { wrong.push(`${what}: other fingerprint or scope`); continue; }
        const holds = !notAsReviewed(now, scope, c !== null).length, must = (v) => { if (holds !== v) wrong.push(`${what}: ${holds ? "accepted" : "refused"}`); };
        const out = (f) => skip.find((q) => q.startsWith(`${f}=`)), seen = (f) => files.includes(f) && !out(f), disk = seen("f"), index = seen(":f"), undone = d === b;
        if (x === "X") must(false); // never reviewed
        else if (c === null && !b && h && !s && !d && !out("HEAD:f")) must(x === ""); // the removal is what was reviewed
        else if (c === null) { if (x === s || (x === d && !disk && !index)) must(true); }
        else if (!skip.length && forgotten && (c === "" || c === h)) must(c === "");
        else if (!skip.length && ![h, s, d].includes(c)) must(false);
        else if (disk && c === d && !(forgotten && d === h) && !(undone && (index || forgotten))) must(true);
        else if (!files.includes("f") && !index && c === d && !out("HEAD:f")?.includes("unrelated")) must(true);
        else if (index && !disk && c === s) must(true);
        else if (files.length && skip.length === files.length && skip.every((q) => q.includes("unrelated"))) must(c === h);
      }
    }
  }
  console.log(JSON.stringify({ tried, wrong }));
}
for (const part of [0, 1, 2, 3]) test("E05", `every combination of committed, staged and edited versions is judged correctly, part ${part + 1} of 4`, (d) => {
  const script = `${d}/functions.mjs`, own = read(`${PACKAGE}/scripts/codex-evidence.mjs`), end = own.indexOf("\ntry { main("); ok(end > 0, "the script starts in another way"); fs.mkdirSync(`${d}/r`);
  write(script, `${own.slice(0, end)}\nexport { snapshot, scopeOf, notAsReviewed, stagedOptions };\n`);
  const x = run("node", ["--input-type=module", "-e", `${combinations}\nawait combinations(${[script, `${d}/r`, part, 4].map((v) => JSON.stringify(v)).join(", ")});`]); exit(x, 0);
  const { tried, wrong } = JSON.parse(x.out); same(wrong.slice(0, 5).join("\n"), "", `${wrong.length} of ${tried} are wrong`); ok(tried > 500, `only ${tried} combinations`);
});

// ------------------------------------------------------------------ repair rounds

function chain(d) { // a chat with a code review, in which repairs can be asked for and answered
  const v = review(d), jobs = [], env = { HOME: v.h, CODEX_COMPANION_SESSION_ID: "chat-1" }, save = () => write(`${v.h}/jobs.json`, JSON.stringify(jobs));
  const reply = (made, verdict, counts, body = "", extra = {}) => { jobs.push(v.job({ id: `task-${jobs.length + 1}`, answer: `${body}\n${counts.map((n, i) => `[P${i}] new.js:1 - x\n`.repeat(n)).join("")}\nFiles read:\nnew.js\n\n${made.trim().split("\n").at(-1).replace("VERDICT P0=0 P1=0 P2=0 P3=0", `${verdict} ${counts.map((n, i) => `P${i}=${n}`).join(" ")}`)}`, ...extra })); save(); };
  const ask = (after, ...more) => { save(); return evidence(v.r, ["request", "repair", "--after", after, ...more], env); }, idOf = (out) => /Request ID: (\S+)/.exec(out)[1];
  const round = (after, verdict, counts, ...more) => { const x = ask(after, ...more); exit(x, 0); reply(x.out, verdict, counts); return idOf(x.out); };
  return { ...v, jobs, env, reply, ask, idOf, round };
}
const LEFT = { P1: ["CHANGES_REQUIRED", [0, 1, 0, 0]], P2: ["CHANGES_REQUIRED", [0, 0, 1, 0]], GOOD: ["PASS", [0, 0, 0, 0]] }, LIMIT = "the repair limit is reached";
const no = (x, text) => { exit(x, 1); same(x.out, "", "printed a request"); has(x, text); };
test("E03", "rounds are counted, and the third is only for a P2", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); const one = c.round(c.id, ...LEFT.P1), two = c.round(one, ...LEFT.P2); ok(/^dhp-repair-1-/.test(one) && /^dhp-repair-2-/.test(two), two);
  let x = evidence(c.r, ["check", "repair", two], c.env), j = JSON.parse(x.out); same([j.verified, j.round, j.repairs_left, j.held_back_by.includes("limit")].join(), "true,2,1,false", "after round 2");
  const three = c.round(two, ...LEFT.P2); x = evidence(c.r, ["check", "repair", three], c.env); j = JSON.parse(x.out); same([j.round, j.repairs_left].join(), "3,0", "after round 3"); has(x, "The repair limit is reached (round 3)"); no(c.ask(three), LIMIT);
  x = c.ask(three, "--owner-allows", "one more, please"); exit(x, 0); has(x, "Repair round: 4, allowed by the owner: one more, please");
});
for (const [name, last] of [["a P1", LEFT.P1], ["a P1 and a P2", ["CHANGES_REQUIRED", [0, 1, 1, 0]]], ["a P0", ["BLOCK", [1, 0, 0, 0]]], ["only a P3", ["PASS_WITH_MINOR_NOTES", [0, 0, 0, 1]]], ["nothing", LEFT.GOOD]]) test("E03", `no third round if the second leaves ${name}`, (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); const two = c.round(c.round(c.id, ...LEFT.P2), ...last); no(c.ask(two), LIMIT); exit(c.ask(two, "--owner-allows", "go on"), 0);
});
test("E03", "an earlier review cannot be used again to count from the start", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); const one = c.round(c.id, ...LEFT.P1); no(c.ask(c.id), `already has a later review: use --after ${one}`); const two = c.round(one, ...LEFT.P1); no(c.ask(one), `use --after ${two}`); no(c.ask(c.id, "--owner-allows", "x"), "already has a later review");
});
test("E03", "a review that failed is no round and does not block the one before it", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); let bad;
  for (const spoil of [{ status: "failed" }, { write: true }, { sessionId: "chat-2" }, { answer: "" }]) { const x = c.ask(c.id); exit(x, 0); bad = c.idOf(x.out); ok(bad.startsWith("dhp-repair-1-"), bad); c.reply(x.out, ...LEFT.GOOD, "", { summary: bad, ...spoil }); no(c.ask(bad), "does not count as a finished review"); }
  for (const [verdict, counts, body] of [["INCONCLUSIVE", [0, 0, 0, 0], ""], ["INCONCLUSIVE", [0, 1, 0, 0], ""], ["PASS", [0, 1, 0, 0], ""], ["PASS", [0, 0, 1, 0], ""], ["CHANGES_REQUIRED", [0, 1, 0, 0], "[P1] new.js:2 - one more than the last line says"], ["PASS", [0, 0, 0, 0], "This is a P1 for sure."]]) { const x = c.ask(c.id); exit(x, 0); bad = c.idOf(x.out); c.reply(x.out, verdict, counts, body); no(c.ask(bad), "does not count as a finished review"); }
  ok(c.round(c.id, ...LEFT.GOOD).startsWith("dhp-repair-1-"), "round");
});
test("E03", "a review that left files out is no round, unless a second look at its answer finds them all", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); const x = c.ask(c.id), bad = c.idOf(x.out); exit(x, 0); c.reply(x.out, ...LEFT.P1); const job = c.jobs.at(-1), whole = job.answer, env = c.env;
  const look = (answer) => { job.answer = answer; const y = c.ask(c.id); write(`${d}/h/jobs.json`, JSON.stringify(c.jobs)); return [y, evidence(c.r, ["check", "repair", bad], env)]; };
  const left = whole.replace(/^.*new\.js\W*$/m, ""); ok(left !== whole, "nothing left out"); let y = look(left)[1]; ok(JSON.parse(y.out).files_missing.length === 1, y.out);
  no(c.ask(bad), "does not cover the requested files and code"); exit(c.ask(c.id), 0);
  y = look(whole)[1]; exit(y, 0); y = look(whole.replace(/ [0-9a-f]{64} /, ` ${"0".repeat(64)} `))[1]; exit(y, 1); no(c.ask(bad), "does not cover the requested files and code"); exit(c.ask(c.id), 0); y = look(whole)[1]; exit(y, 0); no(c.ask(c.id), "already has a later review"); exit(c.ask(bad), 0);
});
for (const order of [["task-2", "task-3"], ["task-3", "task-2"]]) test("E03", `two answers to one repair request are kept apart, ${order.join(" checked before ")}`, (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); const x = c.ask(c.id), id = c.idOf(x.out); exit(x, 0); c.reply(x.out, ...LEFT.P1); c.reply(x.out, ...LEFT.P1); // task-2 leaves a file out, task-3 does not
  c.jobs[1].answer = c.jobs[1].answer.replace("Files read:\nnew.js\n", "Files read:\n"); c.ask(id); for (const job of order) exit(evidence(c.r, ["check", "repair", id, "--job", job], c.env), job === "task-2" ? 1 : 0);
  no(c.ask(id, "--job", "task-2"), "does not cover the requested files and code"); exit(c.ask(id, "--job", "task-3"), 0);
});
test("E03", "a review whose commit was refused is no parent until the commit is right", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); c.ask("x"); const look = (code) => exit(evidence(c.r, ["check", "code", c.id, "--at", at(c)], c.env), code);
  write(`${c.r}/other.js`, "x"); fs.unlinkSync(`${c.r}/other.js`); git(c.r, "commit", "-q", "--allow-empty", "-m", "left out"); look(1); no(c.ask(c.id), "Correct that and run check again"); commitAll(c.r); look(0); exit(c.ask(c.id), 1); // committed, so the change needs --base
  exit(c.ask(c.id, "--base", at(c)), 0);
});
test("E03", "a commit that is refused after a first success takes the success back", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); c.ask("x"); const look = (code) => exit(evidence(c.r, ["check", "code", c.id, ...then(c)], c.env), code), ask = () => c.ask(c.id, "--base", at(c)); look(0);
  write(`${c.r}/new.js`, "other"); commitAll(c.r); write(`${c.r}/new.js`, "untracked\n"); look(1); no(ask(), "Correct that and run check again"); git(c.r, "commit", "-qam", "right"); look(0); exit(ask(), 0);
});
test("E03", "a review whose first check fails is no round until a check succeeds, and a later failure on other code takes nothing back", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); const x = c.ask(c.id), one = c.idOf(x.out), look = (code, ...more) => exit(evidence(c.r, ["check", "repair", one, ...then({ made: x.out }), ...more], c.env), code); c.reply(x.out, ...LEFT.P1);
  write(`${c.r}/new.js`, "changed"); look(1); no(c.ask(one), "its first check found other code or other options"); exit(c.ask(c.id), 0); look(1); exit(c.ask(c.id), 0);
  write(`${c.r}/new.js`, "untracked\n"); look(1, "--skip", "nothing.js=generated: x"); no(c.ask(one), "its first check"); look(0); no(c.ask(c.id), `use --after ${one}`); ok(c.idOf(c.ask(one).out).startsWith("dhp-repair-2-"), "round");
  write(`${c.r}/new.js`, "repaired"); look(1); ok(c.idOf(c.ask(one).out).startsWith("dhp-repair-2-"), "the success was taken back");
  same(fs.readdirSync(`${fs.realpathSync(TOP)}/dhp-request-${one}`).filter((f) => !/^[0-9a-f]{16}\.json$/.test(f)).join(), "", "files left behind");
});
test("E03", "a first check that fails and also has a wrong --outside is saved as a failure", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); const x = c.ask(c.id), one = c.idOf(x.out), look = (...more) => evidence(c.r, ["check", "repair", one, ...then({ made: x.out }), ...more], c.env); c.reply(x.out, ...LEFT.P1);
  write(`${c.r}/new.js`, "changed"); no(look("--outside", "nothing.env"), "--outside is only for"); no(c.ask(one), "its first check"); write(`${c.r}/new.js`, "untracked\n"); exit(look(), 0); no(look("--outside", "nothing.env"), "--outside is only for"); exit(c.ask(one), 0);
});
test("E03", "what a check found is saved although another one removes the empty folder at that moment", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); c.ask("x"); const hook = `${d}/hook.mjs`, folder = `${fs.realpathSync(TOP)}/dhp-request-${c.id}`;
  write(hook, `import fs from "node:fs"; const real = fs.writeFileSync; let left = 1; fs.writeFileSync = (f, ...more) => { if (left && String(f).startsWith(${JSON.stringify(folder)})) { left--; fs.rmdirSync(${JSON.stringify(folder)}); } return real(f, ...more); };`);
  const x = evidence(c.r, ["check", "code", c.id], { ...c.env, NODE_OPTIONS: `--import=${hook}` }); exit(x, 0); ok(!x.all.includes("cannot see what this check found"), x.all); same(fs.readdirSync(folder).length, 1, "saved results"); exit(c.ask(c.id), 0);
});
test("E03", "a check without a usable temporary folder still gives its result", (d) => {
  const v = review(d); write(`${v.h}/jobs.json`, JSON.stringify([v.job()])); const x = evidence(v.r, ["check", "code", v.id], { HOME: v.h, CODEX_COMPANION_SESSION_ID: "chat-1", TMPDIR: `${d}/nowhere` });
  exit(x, 0); same(JSON.parse(x.out).verified, true, "verified"); has(x, "cannot see what this check found");
});
test("E03", "a file whose name looks like a finding is not taken for one by the next request", (d) => {
  const name = "[P1] old.js", v = review(d, "code", (r) => { committed(r, name); fs.unlinkSync(`${r}/${name}`); }), env = { HOME: v.h, CODEX_COMPANION_SESSION_ID: "chat-1" };
  holds(v.check([v.job({ answer: v.answer("BLOCK", [0, 0, 0, 0], { body: "The approach cannot work.", files: `new.js\n${name}` }) })]), "BLOCKED"); exit(evidence(v.r, ["request", "repair", "--after", v.id], env), 0);
});
test("E03", "check writes nothing into the reviewed repository, even if the temporary folder is there", (d) => {
  for (const files of ["new.js", ""]) { const own = `${d}/${files || "none"}`; fs.mkdirSync(own); const v = review(own), before = state(v.r); write(`${v.h}/jobs.json`, JSON.stringify([v.job({ answer: v.answer("PASS", undefined, { files }) })]));
    const x = evidence(v.r, ["check", "code", v.id], { HOME: v.h, CODEX_COMPANION_SESSION_ID: "chat-1", TMPDIR: v.r }); exit(x, files ? 0 : 1); has(x, "cannot see what this check found"); same(state(v.r), before, "fingerprint"); same(git(v.r, "status", "--porcelain").trim(), "?? new.js", "status"); }
});
test("E03", "what check found does not hide other problems, and a check after the repair does not replace it", (d) => {
  const c = chain(d), look = (code) => { c.ask("x"); exit(evidence(c.r, ["check", "code", c.id], c.env), code); }; c.reply(c.made, "INCONCLUSIVE", [0, 0, 0, 0]); look(0); no(c.ask(c.id), "the reviewer reached no conclusion");
  c.jobs.length = 0; c.reply(c.made, ...LEFT.P1, "", { sessionId: "chat-2" }); look(1); no(c.ask(c.id), "belongs to another chat");
  c.jobs.length = 0; c.reply(c.made, ...LEFT.P1); look(0); write(`${c.r}/new.js`, "repaired\n"); look(1); exit(c.ask(c.id), 0);
});
test("E03", "a rejected approach without a single defect can be repaired, but gets no third round", (d) => {
  const c = chain(d), WRONG = ["BLOCK", [0, 0, 0, 0]]; c.reply(c.made, ...WRONG); const two = c.round(c.round(c.id, ...WRONG), "BLOCK", [0, 0, 1, 0]); no(c.ask(two), "the repair limit is reached after round 2");
});
test("E03", "two tasks in one chat are counted apart", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); c.round(c.round(c.id, ...LEFT.P1), ...LEFT.P1); const made = evidence(c.r, ["request", "code"], c.env); exit(made, 0); c.reply(made.out, ...LEFT.P1); ok(c.round(c.idOf(made.out), ...LEFT.GOOD).startsWith("dhp-repair-1-"), "round");
});
test("E03", "a repair names a usable review of this worktree, and only a repair does", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); no(evidence(c.r, ["request", "repair"], c.env), "needs --after ID"); no(c.ask("review-1"), "needs the ID of a code or repair request"); no(c.ask(c.id.replace("-code-", "-plan-")), "needs the ID of a code or repair request");
  no(c.ask(c.id.replace(/.{8}$/, "00000000")), "no Codex job"); for (const a of [["code", "--after", c.id], ["plan", "--owner-allows", "x"], ["repair", "--job", "task-1"], ["code", "--at", "HEAD"]]) { const x = evidence(c.r, ["request", ...a], c.env); exit(x, 2); same(x.out, "", a.join(" ")); }
  c.jobs.push({ ...c.jobs[0], id: "task-2" }); no(c.ask(c.id), "2 jobs carry this request ID"); exit(c.ask(c.id, "--job", "task-2"), 0);
  git(c.r, "worktree", "add", "-q", `${d}/w2`); write(`${d}/w2/new.js`, "x"); no(evidence(`${d}/w2`, ["request", "repair", "--after", c.id], c.env), "another worktree");
});
test("E03", "a repair asked for by a version without numbers counts as the second", (d) => {
  const c = chain(d), old = c.id.replace("-code-", "-repair-"); c.reply(c.made.replaceAll(c.id, old), ...LEFT.P1); no(c.ask(old), LIMIT); c.jobs.length = 0; c.reply(c.made.replaceAll(c.id, old), ...LEFT.P2); ok(c.round(old, ...LEFT.GOOD).startsWith("dhp-repair-3-"), "round");
});

// ------------------------------------------------------------------ the complete request

const NOTES = "Goal: a `thing` that costs $5.\nChecks: \"npm test\" passed.";
function written(v, args, { input = NOTES, env = {} } = {}) {
  const tmp = path.join(v.h, "tmp"); fs.mkdirSync(tmp, { recursive: true });
  const x = run("sh", [path.join(PACKAGE, "scripts/codex-evidence.sh"), "request", ...args, "--notes"], { cwd: v.r, env: { HOME: v.h, TMPDIR: tmp, CODEX_COMPANION_SESSION_ID: "chat-1", ...env }, input });
  const file = /^Request file, complete: (.*)$/m.exec(x.out)?.[1]; return { ...x, tmp, file, text: file && read(file), id: /Request ID: (\S+)/.exec(x.out)?.[1] };
}
test("E04", "one command writes a complete request that only the user can read, and prints the prompt for it", (d) => {
  const v = review(d, "code", (r) => { committed(r, ".env.example"); write(`${r}/a.js`, "x"); write(`${r}/ü "q".js`, "x"); }), w = written(v, ["code", "--skip", "a.js=generated: by a tool"]); exit(w, 0);
  same([fs.statSync(w.file).mode & 0o777, fs.statSync(path.dirname(w.file)).mode & 0o777].join(), [0o600, 0o700].join(), "modes"); same(w.text.split("\n")[0], `Review request ${w.id}.`, "first line"); ok(w.text.trim().split("\n").at(-1).startsWith(`DHP-REVIEW ${w.id} ${state(v.r)} VERDICT`), "last line");
  for (const t of [NOTES, "Read-only. Do not edit files", `Repository: ${fs.realpathSync(v.r)}`, "- new.js (added)", "a.js (generated: by a tool)", "P2: real but limited defect", "They are information, not proof", "as a shell word: $'", "--no-ext-diff --no-textconv"]) ok(w.text.includes(t), `missing: ${t}`);
  ok(w.text.indexOf("- .env.example") > 0 && w.text.indexOf("- .env.example") < w.text.indexOf("git --no-pager"), "what must not be opened comes before the commands"); has(w, `--wait --fresh Review request ${w.id}. Read-only: do not edit files. Read the full request in ${w.file} and carry it out exactly, including its last line.\n`); has(w, "--at ");
});
test("E04", "the command for a difference works for every listed name and shows nothing but that file", (d) => {
  const names = [":(top)x.js", "a b.js", "*.js", "-x.js"], v = review(d, "code", (r) => { for (const f of names) committed(r, f); for (const f of names) write(`${r}/${f}`, "changed\n"); });
  const form = (w, which) => (which ? /deleted one with: (git .*)$/m : /from the commit: (git .*)$/m).exec(w.text)[1], show = (w, f, which) => run("sh", ["-c", form(w, which).replaceAll("FILE", '"$1"'), "sh", f], { cwd: v.r }); let w = written(v, ["code"]);
  for (const f of names) { const x = show(w, f); same(x.out.split(/^@@.*\n/m)[1], `-${f}\n+changed\n`, f); }
  write(`${v.r}/.gitattributes`, "*.js filter=x diff=x\n"); for (const k of ["filter.x.clean", "diff.x.textconv", "diff.x.command"]) git(v.r, "config", k, `touch '${d}/RAN'; echo changed`); write(`${v.r}/a b.js`, "raw\r\n");
  { const f = "a b.js", x = show(w, f); same(x.out.split(/^@@.*\n/m)[1], `-${f}\n+raw\r\n`, "raw bytes"); show(w, f, true); ok(!fs.existsSync(`${d}/RAN`), "a program was started"); } fs.unlinkSync(`${v.r}/.gitattributes`);
  committed(v.r, "dir/.env"); write(`${v.r}/dir/.env`, "SENTINEL-1"); git(v.r, "add", "-f", "-A"); git(v.r, "commit", "-qm", "all"); // a folder becomes a file, and a file a folder
  fs.rmSync(`${v.r}/dir`, { recursive: true }); write(`${v.r}/dir`, "x\n"); fs.rmSync(`${v.r}/a.js`); write(`${v.r}/a.js/.env`, "SENTINEL-2"); git(v.r, "add", "-f", "-A"); w = written(v, ["code"]); exit(w, 0); ok(w.text.includes("- a.js (deleted)") && w.text.includes("- dir (added)"), w.text);
  for (const f of ["a.js", "dir"]) for (const which of [false, true]) ok(!/SENTINEL/.test(show(w, f, which).all), f); same(show(w, "a.js", true).out, "one\n", "deleted file"); ok(show(w, "a.js").code !== 0, "a folder was compared"); ok(!/SENTINEL/.test(w.all + w.text), "request");
});
test("E04", "the list names every changed mode, which the comparison cannot show", (d) => {
  const v = review(d, "code", (r) => { for (const f of ["on.sh", "off.sh", "same.sh", "gone.sh", "kept.sh"]) write(`${r}/${f}`, "x\n"); for (const f of ["off.sh", "same.sh", "gone.sh", "kept.sh"]) fs.chmodSync(`${r}/${f}`, 0o755); git(r, "add", "."); git(r, "commit", "-qm", "scripts");
    git(r, "rm", "-q", "--cached", "kept.sh"); fs.chmodSync(`${r}/on.sh`, 0o755); fs.chmodSync(`${r}/off.sh`, 0o644); write(`${r}/same.sh`, "y\n"); fs.unlinkSync(`${r}/gone.sh`); write(`${r}/more.sh`, "z\n"); fs.chmodSync(`${r}/more.sh`, 0o755); });
  for (const l of ["on.sh (modified, mode changed from 100644 to 100755)", "off.sh (modified, mode changed from 100755 to 100644)", "same.sh (modified)", "gone.sh (deleted, mode 100755)", "kept.sh (unchanged on disk, removed from the index, mode 100755)", "more.sh (added, mode 100755)", "new.js (added)"]) ok(v.made.includes(`- ${l}\n`), `${l}\n${v.made}`);
  holds(v.check([v.job({ answer: v.answer("PASS", undefined, { files: "on.sh\noff.sh\nsame.sh\ngone.sh\nkept.sh\nmore.sh\nnew.js" }) })]), "DONE");
});
test("E04", "check does not remove a request file that is inside the reviewed repository", (d) => {
  const v = review(d), w = written(v, ["code"]), inside = `${v.r}/${path.basename(path.dirname(w.file))}`; fs.renameSync(path.dirname(w.file), inside); const before = state(v.r), text = read(`${inside}/request.md`);
  write(`${v.h}/jobs.json`, JSON.stringify([v.job({ summary: w.id, answer: "" })])); evidence(v.r, ["check", "code", w.id], { HOME: v.h, CODEX_COMPANION_SESSION_ID: "chat-1", TMPDIR: v.r }); same(read(`${inside}/request.md`), text, "request file"); same(state(v.r), before, "fingerprint");
});
test("E04", "each purpose has its own instruction, and a new repository needs no commit", (d) => {
  const c = chain(d); c.reply(c.made, ...LEFT.P1); for (const [args, text] of [[["plan"], "critique of a plan"], [["consult"], "Answer the author's question"], [["repair", "--after", c.id], "This is a repair review"]]) { const w = written(c, args); exit(w, 0); ok(w.text.includes(text), text); ok(w.text.trim().split("\n").at(-1).startsWith("DHP-REVIEW "), "last line"); }
  const r = `${d}/fresh`; fs.mkdirSync(r); git(r, "init", "-q"); write(`${r}/x.js`, "x"); const w = written({ r, h: c.h }, ["code"]); exit(w, 0); ok(w.text.includes("Nothing is committed yet") && !w.text.includes("git --no-pager"), w.text); ok(!w.out.includes("--at"), "a commit that does not exist");
});
test("E04", "no file is left behind: not by a refused request, and not after the check of a finished job", (d) => {
  const v = review(d), left = (w) => fs.readdirSync(w.tmp).join(); let w = written(v, ["code"], { input: " \n" }); exit(w, 1); has(w, "the notes are empty"); same(left(w), "", "empty notes"); w = written(v, ["code", "--skip", "nothing=unrelated: x"]); exit(w, 1); same(left(w), "", "refused");
  w = written(v, ["code"], { env: { TMPDIR: v.r } }); exit(w, 1); has(w, "inside the reviewed one"); same(git(v.r, "status", "--porcelain").trim(), "?? new.js", "a file in the repository");
  w = written(v, ["code"]); const look = (status) => { write(`${v.h}/jobs.json`, JSON.stringify([v.job({ status, summary: w.id, answer: "" })])); evidence(v.r, ["check", "code", w.id], { ...{ HOME: v.h, TMPDIR: w.tmp } }); };
  look("running"); ok(fs.existsSync(w.file), "removed while Codex reads it"); write(`${v.h}/jobs.json`, JSON.stringify([v.job({ status: "running", summary: w.id, answer: "" }), v.job({ id: "task-9" })]));
  evidence(v.r, ["check", "code", w.id, "--job", "task-9"], { HOME: v.h, TMPDIR: w.tmp }); ok(fs.existsSync(w.file), "removed because of another job"); write(`${v.h}/jobs.json`, JSON.stringify([v.job({ id: "task-9" })])); evidence(v.r, ["check", "code", w.id], { HOME: v.h, TMPDIR: w.tmp }); ok(fs.existsSync(w.file), "removed before Codex started"); for (const status of ["failed", "cancelled"]) { look(status); same(left(w), "", status); w = written(v, ["code"]); } write(`${w.tmp}/mine`, "x"); look("completed"); same(left(w), "mine", "after the check");
  w = written(v, ["code"]); write(`${path.dirname(w.file)}/mine`, "x"); look("completed"); same(fs.readdirSync(path.dirname(w.file)).join(), "mine", "a file that is not ours");
});

// ------------------------------------------------------------------ update

function published(dir, version = "99.0.0", { change = () => {}, notes = (id) => `Changes\\n\\n## Release id\\n\\n\`${id}\`\\n`, tag = `v${version}`, before = "" } = {}) { // a stand-in for GitHub, reached through a stand-in for curl
  const p = otherVersion(dir, version), log = path.join(dir, "urls"); change(p);
  write(`${dir}/latest`, `{\n  "tag_name": "${tag}",\n  "body": "${notes(sha(manifest(p)))}"\n}\n`); write(log, "");
  write(`${dir}/bin/curl`, `#!/bin/sh\nfor a; do [ "$last" != -o ] || out=$a; last=$a; done\necho "$*" >> "${log}"\n${before}\ncase $last in\n  https://api.github.com/repos/hoanghadu/dev-harness/releases/latest) cp "${dir}/latest" "$out" ;;\n  https://raw.githubusercontent.com/hoanghadu/dev-harness/v${version}/*) cp "${p}/\${last#https://raw.githubusercontent.com/hoanghadu/dev-harness/v${version}/}" "$out" ;;\n  *) exit 22 ;;\nesac\n`);
  fs.chmodSync(`${dir}/bin/curl`, 0o755);
  return { p, env: { PATH: `${dir}/bin:${process.env.PATH}`, TMPDIR: (fs.mkdirSync(`${dir}/tmp`), `${dir}/tmp`) }, urls: () => read(log).trim().split("\n").filter(Boolean), left: () => fs.readdirSync(`${dir}/tmp`) };
}
const update = (h, g) => installer(h, ["update"], { from: path.join(h, PKG), env: g.env });
function refusesUpdate(h, g, text) { const a = tree(h), r = update(h, g); exit(r, 1); has(r, text); same(tree(h), a, "home folder"); same(g.left().join(), "", "temporary files"); return r; }

test("U01", "an update from the installed copy brings the published version, saves the old one and cleans up", (d) => {
  const h = installed(d), old = tree(path.join(h, PKG)), g = published(d), r = update(h, g); exit(r, 0);
  has(r, "to 99.0.0."); has(r, "/compact"); has(installer(h, ["verify", sha(manifest(g.p))], { from: g.p }), "Verified version 99.0.0"); same(g.left().join(), "", "temporary files");
  ok(g.urls().every((u) => u.startsWith("-q ") && u.includes("--proto =https --proto-redir =https")), "curl reads no settings and stays on https");
  exit(installer(h, ["restore", backupId(r)]), 0); same(tree(path.join(h, PKG)), old, "restored");
});
test("U01", "no newer version: nothing changes, and an edited or incomplete installation is named", (d) => {
  const v = read(`${PACKAGE}/VERSION`).trim(), h = home(d), g = published(d, v); exit(installer(h, ["install"], { from: g.p }), 0); const a = tree(h), r = update(h, g); exit(r, 0); has(r, "nothing to update"); same(tree(h), a, "home folder"); same(g.urls().length, 1, "requests");
  fs.appendFileSync(path.join(h, RULE), "mine\n"); refusesUpdate(h, g, "edited, incomplete or another build");
  fs.mkdirSync(`${d}/2`); const other = installed(`${d}/2`), g2 = published(`${d}/2`, v, { change: (p) => { fs.appendFileSync(`${p}/README.md`, "final\n"); sign(p); } }); refusesUpdate(other, g2, "another build");
  fs.mkdirSync(`${d}/3`); const ahead = home(`${d}/3`), g3 = published(`${d}/3`, v); exit(installer(ahead, ["install"], { from: otherVersion(`${d}/3`, "98.0.0") }), 0);
  const b = tree(ahead), r3 = update(ahead, g3); exit(r3, 0); has(r3, "nothing to update"); same(tree(ahead), b, "newer than published"); same(g3.urls().length, 1, "requests");
});
test("U01", "versions are compared by number, and only the usual form counts", (d) => {
  const h = installed(d), at = (v) => fs.writeFileSync(path.join(h, PKG, "VERSION"), `${v}\n`), g = published(d, "2.10.0");
  for (const v of ["2.9.9", "2.2.11", "1.99.99"]) { fs.mkdirSync(`${d}/${v}`); const h2 = installed(`${d}/${v}`); fs.writeFileSync(path.join(h2, PKG, "VERSION"), `${v}\n`); has(update(h2, g), `Updating from ${v} to 2.10.0.`); }
  for (const v of ["2.10.1", "2.11.0", "3.0.0", "10.0.0"]) { at(v); refusesUpdate(h, g, "no newer one"); }
  for (const v of ["", "1.0", "1.0.0.0", "01.0.0", "1.0.0-rc", "1.0.0\n2.0.0", "99999.0.0"]) { at(v); refusesUpdate(h, g, "is damaged"); }
});
test("U02", "a policy that is off or not installed is not switched on, not even when that happens during the download", (d) => {
  const h = installed(d), rule = path.join(h, RULE), g = published(d, "99.0.0", { before: `case $* in *VERSION*) rm -f "${rule}" ;; esac` });
  const r = update(h, g); exit(r, 1); has(r, "the policy is off"); ok(!fs.existsSync(rule), "switched on"); same(read(path.join(h, PKG, "VERSION")), read(`${PACKAGE}/VERSION`), "version");
  refusesUpdate(h, g, "the policy is off"); fs.mkdirSync(`${d}/2`); const empty = home(`${d}/2`), x = installer(empty, ["update"], { env: g.env }); exit(x, 1); has(x, "not installed"); same(tree(empty), "", "home folder");
});
for (const [name, options, text] of [
  ["a changed file", { change: (p) => fs.appendFileSync(`${p}/scripts/install.sh`, "\ntouch \"$HOME/ran\"\n") }, "scripts/install.sh does not match"],
  ["a file list that is not the published one", { notes: () => `Release id\\n\\n\`${"0".repeat(64)}\`` }, "not the published release"],
  ["an unsafe file name", { change: (p) => fs.appendFileSync(manifest(p), `${"0".repeat(64)}  ../../x\n`) }, "unsafe file name"],
  ["another VERSION than its tag", { change: (p) => { fs.writeFileSync(`${p}/VERSION`, "98.0.0\n"); sign(p); } }, "is not complete"],
  ["a missing file", { change: (p) => fs.rmSync(`${p}/README.md`) }, "could not download README.md"],
  ["no release id in its notes", { notes: () => "Changes" }, "no usable release"],
  ["a tag that is not a version", { tag: "nightly" }, "no usable release"],
]) test("U02", `an update stops before it runs anything: ${name}`, (d) => { const h = installed(d); refusesUpdate(h, published(d, "99.0.0", options), text); });
test("U02", "without a connection nothing changes", (d) => { const h = installed(d); const r = refusesUpdate(h, published(d, "99.0.0", { before: "exit 6" }), "could not ask GitHub"); same(r.all.trim(), "Stopped: could not ask GitHub for the newest release. Nothing was changed.", "message"); });
const answers = (...lines) => ({ before: `p=; for a; do [ "$p" != -D ] || h=$a; p=$a; done; printf '%s\\r\\n' ${lines.map((l) => `'${l}'`).join(" ")} > "$h"; exit 22` }); // GitHub refuses, with these headers
const clock = (seconds) => { const t = new Date(seconds * 1000); return `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`; };
for (const [name, lines, text] of [
  ["used up, with the time it opens again, rounded up", ["HTTP/1.1 200 Connection Established", "", "HTTP/2 403", "X-RateLimit-Remaining: 0", "x-ratelimit-reset: 1766613276"], `are used up. Try again at ${clock(1766613276 + 59)}.`],
  ["a full minute is not rounded", ["HTTP/2 429", "x-ratelimit-remaining: 0", "x-ratelimit-reset: 1766613240"], `Try again at ${clock(1766613240)}.`],
  ["used up, without a usable time", ["HTTP/2 403", "x-ratelimit-remaining: 0", "x-ratelimit-reset: 1$(touch ran)"], "Try again in an hour."],
  ["used up, in headers without spaces", ["HTTP/2 403", "X-RateLimit-Remaining:0", "X-RateLimit-Reset:1766613276"], `Try again at ${clock(1766613276 + 59)}.`],
  ["refused for another reason", ["HTTP/2 403", "x-ratelimit-remaining: 12", "x-ratelimit-reset: 1766613276"], "could not ask GitHub"],
  ["only a pause, with requests left", ["HTTP/2 429", "x-ratelimit-remaining: 12", "retry-after: 120"], "could not ask GitHub"],
  ["a header called status is not the status", ["HTTP/2 404", "Status:403", ":status: 403", "x-ratelimit-remaining: 0", "x-ratelimit-reset: 1766613276"], "could not ask GitHub"],
  ["used up, with a header called status", ["HTTP/2 403", "status: 403 Forbidden", "x-ratelimit-remaining: 0", "x-ratelimit-reset: 1766613276"], `Try again at ${clock(1766613276 + 59)}.`],
  ["not found, although the limit is just reached", ["HTTP/2 404", "x-ratelimit-remaining: 0", "x-ratelimit-reset: 1766613276"], "could not ask GitHub"],
  ["the limit was that of an earlier answer", ["HTTP/2 301", "x-ratelimit-remaining: 0", "x-ratelimit-reset: 1766613276", "", "HTTP/2 403"], "could not ask GitHub"],
]) test("U02", `an update says why GitHub gives no answer: ${name}`, (d) => { const h = installed(d); refusesUpdate(h, published(d, "99.0.0", answers(...lines)), text); });
test("U02", "the time to try again does not come from a file with that number as its name", (d) => {
  const h = installed(d), g = published(d, "99.0.0", answers("HTTP/2 403", "x-ratelimit-remaining: 0", "x-ratelimit-reset: 1766613276")), cwd = `${d}/cwd`; fs.mkdirSync(cwd); write(`${cwd}/1766613335`, ""); fs.utimesSync(`${cwd}/1766613335`, 1766600000, 1766600000);
  const r = run("sh", ["-c", 'cd "$1" && exec sh "$HOME/$2/scripts/install.sh" update', "sh", cwd, PKG], { env: { HOME: h, ...g.env } }); exit(r, 1); has(r, `Try again at ${clock(1766613335)}.`);
});
test("U01", "a file list without a final line break is read to the end", (d) => {
  const h = installed(d), g = published(d, "99.0.0", { change: (p) => fs.writeFileSync(manifest(p), read(manifest(p)).trimEnd()) }); exit(update(h, g), 0); has(installer(h, ["verify"]), "Verified version 99.0.0");
});
const shown = (r) => [...r.all.matchAll(/go back with: (.*)/g)].map((m) => m[1]).reverse(); // the commands to go back, the last one first
const printed = (r, h) => { ok(shown(r).length, "no command shown"); let x; for (const c of shown(r)) exit(x = run("sh", ["-c", c], { env: { HOME: h } }), 0); return x; }; // exactly as shown
const places = (d) => { const e = path.join(d, "it's here"); fs.mkdirSync(e); return e; };
test("U02", "an update stopped by a signal has already said how to go back", (d) => {
  const h = installed(places(d)), a = tree(path.join(h, PKG)), rule = sha(path.join(h, RULE)), g = published(d), s = shim(d, "mv", `[ $n -ne 5 ] || { kill -TERM $(cat "${d}/pid") $PPID; exit 1; }`); // both shells, as Ctrl-C does
  const r = run("sh", ["-c", `echo $$ > "${d}/pid"; exec sh "$HOME/${PKG}/scripts/install.sh" update`], { env: { HOME: h, ...g.env, ...s } }); exit(r, 143); ok(!r.all.includes("Installed version"), "reported success");
  ok(tree(path.join(h, PKG)) !== a, "nothing was replaced yet"); same(g.left().join(), "", "temporary files"); exit(printed(r, h), 0); same(tree(path.join(h, PKG)), a, "restored"); same(sha(path.join(h, RULE)), rule, "rule");
});
test("U02", "an update that fails halfway says so and can be undone with the command shown", (d) => {
  const h = installed(places(d)), a = tree(path.join(h, PKG)), g = published(d), s = shim(d, "mv", "[ $n -ne 5 ] || exit 1"), r = update(h, { env: { ...g.env, ...s } }); exit(r, 1); has(r, "did not finish"); has(r, "Partly done");
  same(g.left().join(), "", "temporary files"); exit(printed(r, h), 0); same(tree(path.join(h, PKG)), a, "restored");
});
test("U02", "a removal stopped after it deleted its own script can be undone with the command shown", (d) => {
  const h = installed(places(d)), a = tree(path.join(h, PKG)), s = shim(d, "rm", `case $* in */${PKG}/scripts/install.sh) "$real" "$@"; kill -TERM $PPID; exit 1 ;; esac`);
  const r = installer(h, ["remove"], { from: path.join(h, PKG), env: s }); exit(r, 143); ok(!fs.existsSync(path.join(h, PKG, "scripts/install.sh")), "the script is still there"); has(r, "run that one first");
  same(shown(r).length, 2, "commands"); exit(printed(r, h), 0); same(tree(path.join(h, PKG)), a, "restored"); has(installer(h, ["verify", sha(manifest(PACKAGE))], { from: path.join(h, PKG) }), "active rule matches");
});
test("U02", "removing a policy that is already off prints one command, which brings back the package and leaves the policy off", (d) => {
  const h = installed(places(d)), a = tree(path.join(h, PKG)), off = installer(h, ["disable"]); exit(off, 0); const r = installer(h, ["remove"]); exit(r, 0); ok(!r.all.includes("run that one first"), r.all); same(shown(r).length, 1, "commands");
  const again = installer(h, ["remove"]); exit(again, 0); same(shown(again).length, 0, "commands of a second removal");
  fs.mkdirSync(path.join(h, PKG, "docs"), { recursive: true }); const empty = installer(h, ["remove"]); exit(empty, 0); same(shown(empty).length, 0, "commands when only empty folders were left"); ok(!fs.existsSync(path.join(h, PKG)), "an empty folder was left");
  exit(printed(r, h), 0); same(tree(path.join(h, PKG)), a, "package"); ok(!fs.existsSync(path.join(h, RULE)), "the policy is on"); exit(printed(off, h), 0); exit(installer(h, ["verify"]), 0);
});
test("U02", "an update that cannot make a backup changes nothing and promises no way back", (d) => {
  if (process.getuid?.() === 0) throw new Skip("root ignores file modes");
  const h = installed(d), a = tree(h), g = published(d); fs.chmodSync(path.join(h, STORE), 0o500); const r = update(h, g); fs.chmodSync(path.join(h, STORE), 0o700);
  exit(r, 1); has(r, "could not create the backup folder"); has(r, "If a command to go back is shown"); same(shown(r).length, 0, "commands"); same(tree(h), a, "home folder"); same(g.left().join(), "", "temporary files");
});

// ------------------------------------------------------------------ the tests themselves

if (filter !== "valid installation") test("X15", "a failing check makes this command fail", (d) => {
  const p = copyPackage(`${d}/p`); fs.appendFileSync(`${p}/README.md`, "x");
  const r = run("node", [`${p}/tests/run.mjs`, "valid installation"]); exit(r, 1); has(r, "1 failed");
});

const unlock = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) if (e.isDirectory()) { fs.chmodSync(path.join(d, e.name), 0o700); unlock(path.join(d, e.name)); } };
unlock(TOP);
fs.rmSync(TOP, { recursive: true, force: true });
const n = (r) => results.filter((x) => x.result === r).length;
console.log(`\n${n("PASS")} passed, ${n("FAIL")} failed, ${n("SKIP")} skipped, ${results.length} in total. No provider was called.`);
process.exitCode = n("FAIL") || !results.length ? 1 : 0;
