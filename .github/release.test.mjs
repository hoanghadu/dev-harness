// Tests release.mjs in a temporary repository with a stand-in for gh. Nothing is sent to GitHub: node .github/release.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "release.mjs");
const top = fs.mkdtempSync(path.join(os.tmpdir(), "dhp-release-")), repo = path.join(top, "repo"), bin = path.join(top, "bin"), db = path.join(top, "releases.json");
fs.mkdirSync(path.join(repo, "site"), { recursive: true }); fs.mkdirSync(bin); fs.writeFileSync(db, "{}");
fs.writeFileSync(path.join(bin, "gh"), `#!${process.execPath}
const fs = require("fs"), db = ${JSON.stringify(db)}, all = JSON.parse(fs.readFileSync(db)), [, what, tag, ...rest] = process.argv.slice(2), after = (n) => rest[rest.indexOf(n) + 1];
if (what === "list") console.log(JSON.stringify(Object.keys(all).map((tagName) => ({ tagName }))));
else if (what === "view") console.log(JSON.stringify({ body: all[tag].body }));
else {
  const body = fs.readFileSync(0, "utf8");
  if (what === "create") all[tag] = { target: after("--target"), latest: rest.includes("--latest=true"), body }; else all[tag].body = body;
  fs.writeFileSync(db, JSON.stringify(all));
}
`, { mode: 0o755 });

const env = { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}`, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: "1" };
const call = (cmd, ...args) => spawnSync(cmd, args, { cwd: repo, env, encoding: "utf8" });
const git = (...args) => { const r = call("git", "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args); assert.equal(r.status, 0, r.stderr); return r.stdout.trim(); };
const release = (mode) => call(process.execPath, SCRIPT, mode);
const write = (f, text) => fs.writeFileSync(path.join(repo, f), text);
const commit = (list, sums) => {
  write("VERSION", `${list[0]}\n`); write("SHA256SUMS", sums);
  write("CHANGELOG.md", `# Changelog\n\n${list.map((v) => `## ${v} (2026-01-01)\n\n- Change in ${v}.\n`).join("\n")}`);
  write("site/releases.json", JSON.stringify(list.map((version) => ({ version, vi: [`Thay đổi trong ${version}.`] }))));
  write("other", String(Math.random())); git("add", "-A"); git("commit", "-qm", "x"); return git("rev-parse", "HEAD");
};
const releases = () => JSON.parse(fs.readFileSync(db, "utf8"));

git("init", "-q");
commit(["1.0.0"], "a"); const first = commit(["1.0.0"], "b"), second = commit(["1.0.1", "1.0.0"], "c");
let r = release("publish"); assert.equal(r.status, 0, r.stderr);
assert.deepEqual(Object.entries(releases()).map(([tag, x]) => [tag, x.target, x.latest]), [["v1.0.0", first, false], ["v1.0.1", second, true]], "every version at its last commit, only the newest is the latest");
assert.match(releases()["v1.0.1"].body, /^- Change in 1\.0\.1\.\n[^]*- Thay đổi trong 1\.0\.1\.\n[^]*`[0-9a-f]{64}`/); assert.doesNotMatch(releases()["v1.0.1"].body, /1\.0\.0/);
console.log("PASS  creates a release for every version in the history");

for (const [tag, x] of Object.entries(releases())) git("tag", tag, x.target);
r = release("publish"); assert.equal(r.status, 0, r.stderr); assert.doesNotMatch(r.stdout, /created|corrected/);
console.log("PASS  a second run changes nothing");

const damaged = releases(); damaged["v1.0.0"].body = "old"; fs.writeFileSync(db, JSON.stringify(damaged));
r = release("publish"); assert.match(r.stdout, /corrected the notes of v1\.0\.0/); assert.match(releases()["v1.0.0"].body, /Change in 1\.0\.0/);
console.log("PASS  corrects notes that differ");

commit(["1.0.1", "1.0.0"], "c"); assert.equal(release("check").status, 0);
console.log("PASS  a change outside the package needs no new version");

commit(["1.0.1", "1.0.0"], "d"); const before = fs.readFileSync(db, "utf8");
for (const mode of ["check", "publish"]) { r = release(mode); assert.equal(r.status, 1); assert.match(r.stderr, /1\.0\.1 is already released with other package files/); }
assert.equal(fs.readFileSync(db, "utf8"), before);
console.log("PASS  stops when a released version gets other package files");

fs.rmSync(top, { recursive: true });
