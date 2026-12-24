// Builds the documentation site: node site/build.mjs [OUTPUT-FOLDER]
// Stops with exit code 1 if the site does not match the release: the version, the changelog and the manifest
// come from the package, and both languages must describe every version. Needs only Node.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPO, layout } from "./layout.mjs";
import en from "./content/en.mjs";
import vi from "./content/vi.mjs";

const SITE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(SITE), OUT = path.resolve(process.argv[2] ?? path.join(SITE, "dist"));
const read = (name) => fs.readFileSync(path.join(ROOT, name));
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const problems = [], need = (value, message) => { if (!value) problems.push(message); };

const version = read("VERSION").toString().trim();
const releases = JSON.parse(read("site/releases.json"));
const entries = read("CHANGELOG.md").toString().split(/^## /m).slice(1);
const changelog = entries.map((e) => /^(\S+) \((\S+)\)$/m.exec(e.split("\n")[0])?.slice(1).join(" ") ?? "a heading that is not VERSION (DATE)");

// The release id shown on the site is only right if the manifest matches the files.
const listed = [];
for (const line of read("SHA256SUMS").toString().trim().split("\n")) {
  const [, sum, name] = /^([0-9a-f]{64})  (.+)$/.exec(line) ?? [];
  need(name && sha256(read(name)) === sum, `SHA256SUMS does not match: ${name ?? line}`);
  listed.push(name);
}
const packaged = /^FILES="([^"]+)"$/m.exec(read("scripts/install.sh"))[1].split(" ");
const inOrder = (names) => JSON.stringify([...names].sort());
need(inOrder(listed) === inOrder(packaged), "SHA256SUMS does not list exactly the files in FILES in scripts/install.sh");
// The declarations themselves: another mention of the version elsewhere in the file does not count.
for (const [file, declared] of Object.entries({ "README.md": /^# DevHarness Policy (\S+)\n/, "rules/development.md": /^<!-- DEVHARNESS-POLICY v(\S+): /, "docs/rollback.md": /^Run `restore` from the (\S+) release folder\./m }))
  need(declared.exec(read(file).toString())?.[1] === version, `${file} does not name version ${version}`);
need(read("rules/development.md").toString().split("\n")[1] === `# Development policy (DevHarness ${version})`, `the heading of rules/development.md does not name version ${version}`);
need(releases[0]?.version === version, `site/releases.json starts with ${releases[0]?.version}, but VERSION is ${version}`);
need(releases.map((r) => `${r.version} ${r.date}`).join() === changelog.join(), "site/releases.json and CHANGELOG.md do not list the same versions and dates");
for (const r of releases) for (const lang of ["en", "vi"])
  need(r[lang]?.length && r[lang].every((s) => s.trim()), `release ${r.version} has no notes in "${lang}"`);
// Whoever edits a changelog entry has to look at both languages again, and then records the new value.
releases.forEach((r, i) => { const now = sha256((entries[i] ?? "").trim()).slice(0, 12); need(r.changelog === now, `the changelog entry for ${r.version} changed: check its notes in both languages, then set "changelog": "${now}"`); });
for (const lang of ["en", "vi"]) { const notes = releases.flatMap((r) => r[lang] ?? []); need(new Set(notes.map((n) => n.replace(/\s+/g, " ").trim())).size === notes.length, `a release note in "${lang}" is used twice`); }
for (const lang of ["en", "vi"]) need(releases.every((r) => r.en?.length === r[lang]?.length), `the release notes in "${lang}" have another number of points`);

const context = { version, releases, releaseId: sha256(read("SHA256SUMS")) };
const pages = [en, vi].map((page) => ({ page, html: layout(page, context) }));
const ids = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const shape = (html) => ["h2", "h3", "details", "tr", "li", "pre"].map((tag) => `${tag}:${html.split(`<${tag}`).length - 1}`).join(" ");
for (const { page, html } of pages) {
  const known = ids(html);
  need(new Set(known).size === known.length, `${page.lang}: an id is used twice`);
  for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) need(known.includes(target), `${page.lang}: link to missing section #${target}`);
  for (const [, file] of html.matchAll(new RegExp(`href="${REPO}/blob/main/([^"#]+)`, "g"))) need(fs.existsSync(path.join(ROOT, file)), `${page.lang}: links to a file that does not exist: ${file}`);
  need(!/undefined|\[object |NaN/.test(html), `${page.lang}: a value is missing in the page`);
}
need(ids(pages[0].html).join() === ids(pages[1].html).join(), "the two languages do not have the same sections");
need(shape(pages[0].html) === shape(pages[1].html), `the two languages differ in structure:\n  en ${shape(pages[0].html)}\n  vi ${shape(pages[1].html)}`);

if (problems.length) { console.error(`Site not built:\n- ${problems.join("\n- ")}`); process.exit(1); }
for (const { page, html } of pages) {
  const dir = path.join(OUT, page.dir); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
}
for (const file of ["style.css", "social.png"]) fs.copyFileSync(path.join(SITE, file), path.join(OUT, file));
console.log(`Built version ${version} in ${pages.length} languages: ${OUT}`);
