// Tests release.mjs in a temporary repository with a stand-in for gh. Nothing is sent to GitHub: node .github/release.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "release.mjs");
const top = fs.mkdtempSync(path.join(os.tmpdir(), "dhp-release-")), repo = path.join(top, "repo"), bin = path.join(top, "bin"), db = path.join(top, "releases.json");
fs.mkdirSync(path.join(repo, "site"), { recursive: true }); fs.mkdirSync(path.join(repo, "scripts")); fs.mkdirSync(bin); fs.writeFileSync(db, "{}");
fs.writeFileSync(path.join(bin, "gh"), `#!${process.execPath}
const fs = require("fs"), db = ${JSON.stringify(db)}, all = JSON.parse(fs.readFileSync(db)), [, what, tag, ...rest] = process.argv.slice(2), after = (n) => rest[rest.indexOf(n) + 1];
if (what === "list") console.log(JSON.stringify(Object.entries(all).map(([tagName, r]) => ({ tagName, isDraft: Boolean(r.draft) }))));
else if (what === "view") console.log(JSON.stringify({ body: all[tag].body, name: all[tag].name }));
else {
  const body = fs.readFileSync(0, "utf8");
  if (what === "create") all[tag] = { target: rest.includes("--target") ? after("--target") : "none", verify: rest.includes("--verify-tag"), latest: rest.includes("--latest=true"), name: after("--title"), body }; else Object.assign(all[tag], { name: after("--title"), body });
  fs.writeFileSync(db, JSON.stringify(all));
}
`, { mode: 0o755 });

const env = { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: "1" };
const call = (cmd, ...args) => spawnSync(cmd, args, { cwd: repo, env, encoding: "utf8" });
const git = (...args) => { const r = call("git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const release = (mode) => call(process.execPath, SCRIPT, mode);
const write = (f, text) => fs.writeFileSync(path.join(repo, f), text);
const commit = (list, text, manifest = true) => {
  write("VERSION", `${list[0]}\n`); write("rule", text); write("scripts/install.sh", `FILES="VERSION rule scripts/install.sh"\nPKG=folder-${list[0]}\n`);
  if (manifest) write("SHA256SUMS", ["VERSION", "rule", "scripts/install.sh"].map((f) => `${createHash("sha256").update(fs.readFileSync(path.join(repo, f))).digest("hex")}  ${f}\n`).join(""));
  write("CHANGELOG.md", `# Changelog\n\n${list.map((v) => `## ${v} (2026-01-01)\n\n- Change in ${v}.\n`).join("\n")}`);
  write("site/releases.json", JSON.stringify(list.map((version) => ({ version, vi: [`Thay đổi trong ${version}.`] }))));
  write("other", String(Math.random())); git("add", "-A"); git("commit", "-qm", "x"); return git("rev-parse", "HEAD");
};
const releases = () => JSON.parse(fs.readFileSync(db, "utf8"));

git("init", "-q", "-b", "main"); git("remote", "add", "origin", repo);
commit(["0.9.0"], "no licence yet"); write("LICENSE", "MIT");
commit(["1.0.0"], "a"); const first = commit(["1.0.0"], "b"), second = commit(["1.0.1", "1.0.0"], "c");
let r = release("publish"); assert.equal(r.status, 0, r.stderr);
assert.deepEqual(Object.entries(releases()).map(([tag, x]) => [tag, x.target, x.latest]), [["v1.0.0", first, false], ["v1.0.1", second, true]], "every version at its last commit, only the newest is the latest");
assert.match(releases()["v1.0.1"].body, /^- Change in 1\.0\.1\.\n[^]*- Thay đổi trong 1\.0\.1\.\n[^]*`[0-9a-f]{64}`/); assert.doesNotMatch(releases()["v1.0.1"].body, /1\.0\.0/);
assert.match(releases()["v1.0.1"].body, /\n## Release id\n\n`[0-9a-f]{64}`\n/, "install.sh update reads this form");
for (const v of ["1.0.0", "1.0.1"]) assert.ok(releases()[`v${v}`].body.includes(`~/folder-${v}/scripts/install.sh verify`), "the folder that this version installs to");
console.log("PASS  creates a release for every version that has a licence");

for (const [tag, x] of Object.entries(releases())) git("tag", tag, x.target);
r = release("publish"); assert.equal(r.status, 0, r.stderr); assert.doesNotMatch(r.stdout, /created|corrected/);
console.log("PASS  a second run changes nothing");

const damaged = releases(); damaged["v1.0.0"].body = "old"; fs.writeFileSync(db, JSON.stringify(damaged));
r = release("publish"); assert.match(r.stdout, /corrected the title or notes of v1\.0\.0/); assert.match(releases()["v1.0.0"].body, /Change in 1\.0\.0/);
console.log("PASS  corrects notes that differ");

const renamed = releases(), wanted = fs.readFileSync(db, "utf8"); renamed["v1.0.0"].name = "An older name 1.0.0"; fs.writeFileSync(db, JSON.stringify(renamed));
r = release("publish"); assert.match(r.stdout, /corrected the title or notes of v1\.0\.0/); assert.match(r.stdout, /v1\.0\.1 is up to date/); assert.equal(releases()["v1.0.0"].name, "DevHarness 1.0.0"); assert.equal(fs.readFileSync(db, "utf8"), wanted);
console.log("PASS  corrects a title that differs");

commit(["1.0.1", "1.0.0"], "c"); assert.equal(release("check").status, 0);
console.log("PASS  a change outside the package needs no new version");

const refused = (mode, message) => { const before = fs.readFileSync(db, "utf8"), r = release(mode); assert.equal(r.status, 1, r.stdout); assert.match(r.stderr, message); assert.equal(fs.readFileSync(db, "utf8"), before, "something was changed on GitHub"); };
const tip = git("rev-parse", "HEAD");
git("checkout", "-q", "--detach", first); refused("publish", /main has a newer commit/); git("checkout", "-q", "main");
console.log("PASS  a rerun of an old commit publishes nothing");

const kept = fs.readFileSync(db, "utf8"), drafted = releases(); drafted["v1.0.1"].draft = true; fs.writeFileSync(db, JSON.stringify(drafted));
refused("publish", /v1\.0\.1 exists only as a draft/); drafted["v1.0.1"].body = "old"; fs.writeFileSync(db, JSON.stringify(drafted)); refused("publish", /only as a draft/); fs.writeFileSync(db, kept);
console.log("PASS  a draft does not count as a release");

commit(["1.0.2", "1.0.1", "1.0.0"], "e", false); commit(["1.0.3", "1.0.2", "1.0.1", "1.0.0"], "f");
for (const mode of ["check", "publish"]) refused(mode, /Version 1\.0\.2 at [0-9a-f]{7}: SHA256SUMS does not match/);
git("reset", "-q", "--hard", tip);
commit(["1.0.2", "1.0.1", "1.0.0"], "e"); write("SHA256SUMS", fs.readFileSync(path.join(repo, "SHA256SUMS"), "utf8").replace("  rule", "XXrule")); git("commit", "-qam", "x");
commit(["1.0.3", "1.0.2", "1.0.1", "1.0.0"], "f");
for (const mode of ["check", "publish"]) refused(mode, /Version 1\.0\.2 at [0-9a-f]{7}: SHA256SUMS has a line in another form/);
git("reset", "-q", "--hard", tip);
console.log("PASS  a damaged version below the newest one stops everything");

fs.mkdirSync(path.join(repo, ".github/workflows"), { recursive: true }); write(".github/workflows/x.yml", "old");
const older = commit(["1.0.2", "1.0.1", "1.0.0"], "e"); write(".github/workflows/x.yml", "new"); const newer = commit(["1.0.3", "1.0.2", "1.0.1", "1.0.0"], "f");
refused("publish", new RegExp(`git tag v1\\.0\\.2 ${older}\ngit push origin v1\\.0\\.2\n`));
git("tag", "v1.0.2", older); r = release("publish"); assert.equal(r.status, 0, r.stderr);
assert.deepEqual([releases()["v1.0.2"].target, releases()["v1.0.2"].verify], ["none", true]); assert.deepEqual([releases()["v1.0.3"].target, releases()["v1.0.3"].verify], [newer, false]);
fs.writeFileSync(db, kept); git("tag", "-d", "v1.0.2");
console.log("PASS  asks for a tag that GitHub does not let the workflow create, and then uses it");

git("reset", "-q", "--hard", older); write(".github/workflows/y.yml", "added"); commit(["1.0.3", "1.0.2", "1.0.1", "1.0.0"], "f");
r = release("publish"); assert.equal(r.status, 0, r.stderr); assert.equal(releases()["v1.0.2"].target, older); fs.writeFileSync(db, kept);
console.log("PASS  a workflow file that is only missing from the older version needs no tag from the owner");

git("checkout", "-q", "--detach", older); write("rule", "swapped"); git("commit", "-qam", "x"); git("tag", "v1.0.2"); git("checkout", "-q", "main");
for (const mode of ["check", "publish"]) refused(mode, /The tag v1\.0\.2: SHA256SUMS does not match rule/);
git("tag", "-d", "v1.0.2"); git("reset", "-q", "--hard", tip);
console.log("PASS  a tag with other files under the same manifest stops everything");

commit(["1.0.1", "1.0.0"], "d"); const before = fs.readFileSync(db, "utf8");
for (const mode of ["check", "publish"]) { r = release(mode); assert.equal(r.status, 1); assert.match(r.stderr, /1\.0\.1 is already released with other package files/); }
assert.equal(fs.readFileSync(db, "utf8"), before);
console.log("PASS  stops when a released version gets other package files");

fs.rmSync(top, { recursive: true });
