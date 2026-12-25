// Keeps GitHub Releases in step with the versions in this repository.
//   node .github/release.mjs check     fails if a released version now has other package files, or an unreleased one is damaged
//   node .github/release.mjs publish   creates missing releases and corrects notes that differ (needs gh and GH_TOKEN)
// A version belongs to the last commit that carries it in VERSION. Versions from before the LICENSE file get no release.
// Everything is checked before the first change on GitHub.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";

const run = (cmd, args, input) => execFileSync(cmd, args, { encoding: "utf8", input, stdio: ["pipe", "pipe", "inherit"], maxBuffer: 1 << 26 });
const git = (...args) => run("git", args);
const mode = process.argv[2];
if (!["check", "publish"].includes(mode)) { console.error("Usage: node .github/release.mjs check|publish"); process.exit(2); }

const stop = (message) => { console.error(message); process.exit(1); };

let versions = []; // newest first: { version, commit }
let commit = git("rev-parse", "HEAD").trim();
for (const change of git("log", "--first-parent", "--format=%H %P", "--", "VERSION").trim().split("\n")) {
  const [sha, parent] = change.split(" ");
  versions.push({ version: git("show", `${sha}:VERSION`).trim(), commit });
  commit = parent;
}
const twice = versions.find((v, i) => versions.findIndex((w) => w.version === v.version) !== i);
if (twice) stop(`Version ${twice.version} appears twice in the history.`);
versions = versions.filter((v) => git("ls-tree", "--name-only", v.commit, "LICENSE"));

// The installer refuses a package whose files, inventory or checksums do not fit, so such a version must not get out.
function damage(commit) {
  const file = (name) => execFileSync("git", ["show", `${commit}:${name}`], { stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 });
  try {
    const lines = file("SHA256SUMS").toString().replace(/\n$/, "").split("\n").map((l) => /^([0-9a-f]{64})  (\S+)$/.exec(l));
    if (lines.includes(null)) return "SHA256SUMS has a line in another form";
    const listed = lines.map(([, sum, name]) => [name, sum]);
    const packaged = /^FILES="([^"]+)"$/m.exec(file("scripts/install.sh").toString())[1].split(" ");
    if (JSON.stringify(listed.map(([name]) => name).sort()) !== JSON.stringify(packaged.sort())) return "SHA256SUMS does not list exactly its files";
    return listed.filter(([name, sum]) => createHash("sha256").update(file(name)).digest("hex") !== sum).map(([name]) => `SHA256SUMS does not match ${name}`)[0];
  } catch (e) { return `a package file is missing (${e.message.split("\n")[0]})`; }
}

const tags = new Set(git("tag", "--list").split("\n"));
for (const { version, commit } of versions) {
  const problem = damage(commit);
  if (problem) stop(`Version ${version} at ${commit.slice(0, 7)}: ${problem}.`);
  const tagged = tags.has(`v${version}`) && damage(`v${version}`);
  if (tagged) stop(`The tag v${version}: ${tagged}.`);
  if (tags.has(`v${version}`) && git("show", `v${version}:SHA256SUMS`) !== git("show", `${commit}:SHA256SUMS`)) stop(`Version ${version} is already released with other package files. Changed package files need a new version, see CLAUDE.md.`);
}
if (mode === "check") { console.log(`${versions.length} versions to release or released, all intact.`); process.exit(0); }

// A rerun of an old workflow must not put old notes back.
if (git("ls-remote", "origin", "refs/heads/main").split("\t")[0] !== git("rev-parse", "HEAD").trim()) stop("main has a newer commit. Its own run publishes everything.");

const entries = new Map(fs.readFileSync("CHANGELOG.md", "utf8").split(/^## /m).slice(1).map((e) => [e.split(" ")[0], e.slice(e.indexOf("\n")).trim()]));
const translated = new Map(JSON.parse(fs.readFileSync("site/releases.json", "utf8")).map((r) => [r.version, r.vi]));
const notes = ({ version, commit }) => `${entries.get(version)}

## Tiếng Việt

${translated.get(version).map((n) => `- ${n}`).join("\n")}

## Release id

\`${createHash("sha256").update(git("show", `${commit}:SHA256SUMS`)).digest("hex")}\`

After installing, compare it with \`sh ~/${git("show", `${commit}:scripts/install.sh`).match(/^PKG=(\S+)$/m)[1]}/scripts/install.sh verify\`. Guide: https://hoanghadu.github.io/dev-harness/
`;
const found = JSON.parse(run("gh", ["release", "list", "--limit", "1000", "--json", "tagName,isDraft"])), existing = new Set(found.map((r) => r.tagName));
const draft = found.find((r) => r.isDraft && versions.some((v) => r.tagName === `v${v.version}`));
if (draft) stop(`${draft.tagName} exists only as a draft that nobody else can see. Delete the draft, then run this again.`);
// GitHub refuses (403) to let a workflow's token tag a commit that adds or changes workflow files compared with main. The owner can push such a tag.
const blocked = versions.filter((v) => !existing.has(`v${v.version}`) && !tags.has(`v${v.version}`) && git("diff", "--name-only", "--no-renames", "--diff-filter=d", "HEAD", v.commit, "--", ".github/workflows")).reverse();
if (blocked.length) stop(`GitHub does not let this workflow tag older commits with other workflow files. The owner has to push these tags, then rerun the newest run:\n${blocked.map((v) => `git tag v${v.version} ${v.commit}`).join("\n")}\ngit push origin ${blocked.map((v) => `v${v.version}`).join(" ")}`);
const plain = (s) => s.replace(/\r/g, "").trim();
for (const v of versions.reverse()) {
  const tag = `v${v.version}`, title = `DevHarness ${v.version}`, text = notes(v), latest = v === versions.at(-1);
  if (!existing.has(tag)) { run("gh", ["release", "create", tag, ...(tags.has(tag) ? ["--verify-tag"] : ["--target", v.commit]), "--title", title, `--latest=${latest}`, "--notes-file", "-"], text); console.log(`created ${tag}`); }
  else {
    const now = JSON.parse(run("gh", ["release", "view", tag, "--json", "body,name"]));
    if (now.name === title && plain(now.body) === plain(text)) { console.log(`${tag} is up to date`); continue; }
    run("gh", ["release", "edit", tag, "--title", title, "--notes-file", "-"], text); console.log(`corrected the title or notes of ${tag}`);
  }
}
