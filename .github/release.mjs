// Keeps GitHub Releases in step with the versions in this repository.
//   node .github/release.mjs check     fails if a released version now has other package files
//   node .github/release.mjs publish   creates missing releases and corrects notes that differ (needs gh and GH_TOKEN)
// A version belongs to the last commit that carries it in VERSION. Versions older than the Git history have no release.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";

const run = (cmd, args, input) => execFileSync(cmd, args, { encoding: "utf8", input, stdio: ["pipe", "pipe", "inherit"], maxBuffer: 1 << 26 });
const git = (...args) => run("git", args);
const mode = process.argv[2];
if (!["check", "publish"].includes(mode)) { console.error("Usage: node .github/release.mjs check|publish"); process.exit(2); }

const versions = []; // newest first: { version, commit }
let commit = git("rev-parse", "HEAD").trim();
for (const change of git("log", "--first-parent", "--format=%H %P", "--", "VERSION").trim().split("\n")) {
  const [sha, parent] = change.split(" ");
  versions.push({ version: git("show", `${sha}:VERSION`).trim(), commit });
  commit = parent;
}
const twice = versions.find((v, i) => versions.findIndex((w) => w.version === v.version) !== i);
if (twice) { console.error(`Version ${twice.version} appears twice in the history.`); process.exit(1); }

const tags = new Set(git("tag", "--list").split("\n"));
for (const { version, commit } of versions) if (tags.has(`v${version}`) && git("show", `v${version}:SHA256SUMS`) !== git("show", `${commit}:SHA256SUMS`)) {
  console.error(`Version ${version} is already released with other package files. Changed package files need a new version, see CLAUDE.md.`); process.exit(1);
}
if (mode === "check") { console.log(`${versions.length} versions in the history, none changed after its release.`); process.exit(0); }

const entries = new Map(fs.readFileSync("CHANGELOG.md", "utf8").split(/^## /m).slice(1).map((e) => [e.split(" ")[0], e.slice(e.indexOf("\n")).trim()]));
const translated = new Map(JSON.parse(fs.readFileSync("site/releases.json", "utf8")).map((r) => [r.version, r.vi]));
const notes = ({ version, commit }) => `${entries.get(version)}

## Tiếng Việt

${translated.get(version).map((n) => `- ${n}`).join("\n")}

## Release id

\`${createHash("sha256").update(git("show", `${commit}:SHA256SUMS`)).digest("hex")}\`

After installing, compare it with \`sh ~/dev-harness-policy/scripts/install.sh verify\`. Guide: https://hoanghadu.github.io/dev-harness/
`;
const existing = new Set(JSON.parse(run("gh", ["release", "list", "--limit", "1000", "--json", "tagName"])).map((r) => r.tagName));
const plain = (s) => s.replace(/\r/g, "").trim();
for (const v of versions.reverse()) {
  const tag = `v${v.version}`, text = notes(v), latest = v === versions.at(-1);
  if (!existing.has(tag)) { run("gh", ["release", "create", tag, "--target", v.commit, "--title", `DevHarness Policy ${v.version}`, `--latest=${latest}`, "--notes-file", "-"], text); console.log(`created ${tag}`); }
  else if (plain(JSON.parse(run("gh", ["release", "view", tag, "--json", "body"])).body) !== plain(text)) { run("gh", ["release", "edit", tag, "--notes-file", "-"], text); console.log(`corrected the notes of ${tag}`); }
  else console.log(`${tag} is up to date`);
}
