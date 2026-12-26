// Builds the documentation site: node site/build.mjs [OUTPUT-FOLDER]
// Stops with exit code 1 if the site does not match the release: the version, the changelog and the manifest
// come from the package, and every language must describe every version. Needs only Node.
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { REPO, layout, notesKey } from "./layout.mjs";
import en from "./content/en.mjs";
import vi from "./content/vi.mjs";
import zh from "./content/zh.mjs";

const SITE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.dirname(SITE), OUT = path.resolve(process.argv[2] ?? path.join(SITE, "dist"));
const read = (name) => fs.readFileSync(path.join(ROOT, name));
const sha256 = (data) => createHash("sha256").update(data).digest("hex");
const PAGES = [en, vi, zh], KEYS = PAGES.map(notesKey);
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
for (const [file, declared] of Object.entries({ "README.md": /^# DevHarness (\S+)\n/, "rules/development.md": /^<!-- DEVHARNESS v(\S+): /, "docs/rollback.md": /^Run `restore` from the (\S+) release folder\./m }))
  need(declared.exec(read(file).toString())?.[1] === version, `${file} does not name version ${version}`);
need(read("rules/development.md").toString().split("\n")[1] === `# Development policy (DevHarness ${version})`, `the heading of rules/development.md does not name version ${version}`);
need(releases[0]?.version === version, `site/releases.json starts with ${releases[0]?.version}, but VERSION is ${version}`);
need(releases.map((r) => `${r.version} ${r.date}`).join() === changelog.join(), "site/releases.json and CHANGELOG.md do not list the same versions and dates");
for (const r of releases) for (const lang of KEYS)
  need(r[lang]?.length && r[lang].every((s) => s.trim()), `release ${r.version} has no notes in "${lang}"`);
// Whoever edits a changelog entry has to look at every language again, and then records the new value.
releases.forEach((r, i) => { const now = sha256((entries[i] ?? "").trim()).slice(0, 12); need(r.changelog === now, `the changelog entry for ${r.version} changed: check its notes in every language, then set "changelog": "${now}"`); });
for (const lang of KEYS) { const notes = releases.flatMap((r) => r[lang] ?? []); need(new Set(notes.map((n) => n.replace(/\s+/g, " ").trim())).size === notes.length, `a release note in "${lang}" is used twice`); }
for (const lang of KEYS) need(releases.every((r) => r.en?.length === r[lang]?.length), `the release notes in "${lang}" have another number of points`);

// What a browser fetches on its own has to come from this site. So any address on another server stops the build,
// except where it is only a link to click on, text, or a statement about the page. Scripts are not looked into.
const elsewhere = (value) => /[\\/]{2}|\b(?:https?|wss?|ftp):/i.test(value.replace(/(^|[\s,])data:\S*/gi, " ").replace(/[\t\n\r]/g, ""));
const UNREAD = "something this check does not read, such as @import, src(), image-set(), an escape or an open url()";
function targets(css) { // every file a style sheet names; other ways to name one are not needed, so they count as unread
  const found = [], rest = css.replace(/\/\*[^]*?\*\/|\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]*))\s*\)|"(?:[^"\\]|\\[^])*"|'(?:[^'\\]|\\[^])*'/gi, (all, a, b, c) => { const url = a ?? b ?? c; if (url !== undefined) found.push(url.includes("\\") ? UNREAD : url.trim()); return " "; });
  if (/@import|\b(?:url|src|image|image-set)\(|["'\\]/i.test(rest)) found.push(UNREAD);
  return found.filter((t) => !/^(?:#|data:)/i.test(t));
}
const CODES = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
const decode = (value) => value.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));?/gi, (all, hex, dec, name) => name ? CODES[name] ?? all : String.fromCodePoint(Math.min(hex ? parseInt(hex, 16) : Number(dec), 0x10ffff)));
function loads(html) {
  const found = [], styles = (css) => found.push(...targets(css).filter((t) => t === UNREAD || elsewhere(t)));
  for (const [, name, rest] of html.matchAll(/<([a-z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const tag = name.toLowerCase(), all = new Map([...rest.matchAll(/([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)].map((m) => [m[1].toLowerCase(), decode(m[2] ?? m[3] ?? m[4] ?? "")]));
    const click = tag === "a" || tag === "area" || (tag === "link" && /^(?:canonical|alternate|license|author)$/i.test(all.get("rel") ?? ""));
    for (const [attribute, value] of all) {
      if (/^(?:alt|title|xmlns(?::.*)?|aria-.*|data-.*)$/.test(attribute) || (attribute === "href" && click) || (attribute === "content" && tag === "meta")) continue;
      if (/&[a-z]\w*;/i.test(value)) found.push(`${UNREAD}: ${value}`);
      else if (attribute === "style") styles(value);
      else if (elsewhere(value)) found.push(value);
    }
  }
  for (const [, css] of html.matchAll(/<style\b[^>]*>([^]*?)<\/style/gi)) styles(css);
  return found;
}

const context = { version, releases, releaseId: sha256(read("SHA256SUMS")) };
const pages = PAGES.map((page) => ({ page, html: layout(page, context).replaceAll("%VERSION%", version) }));
const ids = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
const shape = (html) => ["h2", "h3", "details", "tr", "li", "pre"].map((tag) => `${tag}:${html.split(`<${tag}`).length - 1}`).join(" ");
for (const { page, html } of pages) {
  const known = ids(html);
  need(new Set(known).size === known.length, `${page.lang}: an id is used twice`);
  for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) need(known.includes(target), `${page.lang}: link to missing section #${target}`);
  for (const [, file] of html.matchAll(new RegExp(`href="${REPO}/blob/main/([^"#]+)`, "g"))) need(fs.existsSync(path.join(ROOT, file)), `${page.lang}: links to a file that does not exist: ${file}`);
  for (const found of loads(html)) need(false, `${page.lang}: loads something from another server: ${found}`);
  need(!/undefined|\[object |NaN/.test(html), `${page.lang}: a value is missing in the page`);
}
for (const { page, html } of pages.slice(1)) {
  need(ids(pages[0].html).join() === ids(html).join(), `en and ${page.lang} do not have the same sections`);
  need(shape(pages[0].html) === shape(html), `en and ${page.lang} differ in structure:\n  en ${shape(pages[0].html)}\n  ${page.lang} ${shape(html)}`);
}

const css = read("site/style.css").toString();
const published = ["style.css", "social.png", ...fs.readdirSync(path.join(SITE, "fonts"), { recursive: true }).map((f) => `fonts/${f}`).filter((f) => fs.statSync(path.join(SITE, f)).isFile())], base = "https://site.invalid/dev-harness/";
const isPublished = (target) => URL.canParse(target, base) && published.some((f) => { const u = new URL(target, base); return u.origin + u.pathname === base + f; });
for (const target of targets(css)) need(!elsewhere(target) && isPublished(target), `site/style.css names a file that is not part of the site: ${target}`);
need(published.includes("fonts/OFL.txt"), "the licence of the fonts is missing: site/fonts/OFL.txt");

if (problems.length) { console.error(`Site not built:\n- ${problems.join("\n- ")}`); process.exit(1); }
for (const { page, html } of pages) {
  const dir = path.join(OUT, page.dir); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), html);
}
for (const file of published) { fs.mkdirSync(path.dirname(path.join(OUT, file)), { recursive: true }); fs.copyFileSync(path.join(SITE, file), path.join(OUT, file)); }
console.log(`Built version ${version} in ${pages.length} languages: ${OUT}`);
