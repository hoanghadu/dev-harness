// Shows that build.mjs accepts the present state and stops for every kind of forgotten update: node site/test.mjs
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const TOP = fs.mkdtempSync(path.join(os.tmpdir(), "dhp-site-"));
let failed = 0, count = 0;

function test(name, expected, change, published = "out/fonts/OFL.txt") {
  const dir = path.join(TOP, String(++count)), at = (f) => path.join(dir, f);
  const names = fs.readFileSync(path.join(ROOT, "SHA256SUMS"), "utf8").trim().split("\n").map((l) => l.slice(66));
  const site = ["art.mjs", "build.mjs", "layout.mjs", "releases.json", "social.png", "style.css", "content/en.mjs", "content/vi.mjs", "content/zh.mjs"].map((f) => `site/${f}`).concat("LICENSE");
  for (const f of ["SHA256SUMS", ...names, ...site]) { fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), at(f)); }
  fs.cpSync(path.join(ROOT, "site/fonts"), at("site/fonts"), { recursive: true });
  const edit = (f, fn) => { const old = fs.readFileSync(at(f), "utf8"), now = fn(old); if (now === old) throw new Error(`${name}: the test changed nothing in ${f}`); fs.writeFileSync(at(f), now); };
  const put = (f, text) => { fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.writeFileSync(at(f), text); };
  const sum = (f) => createHash("sha256").update(fs.readFileSync(at(f))).digest("hex");
  const resum = () => put("SHA256SUMS", names.map((f) => `${sum(f)}  ${f}\n`).join(""));
  const notes = (fn) => edit("site/releases.json", (s) => { const r = JSON.parse(s); fn(r); return JSON.stringify(r); });
  const drop = (f) => fs.rmSync(at(f));
  change?.({ edit, resum, notes, sum, put, drop });
  const run = spawnSync(process.execPath, [at("site/build.mjs"), at("out")], { encoding: "utf8" });
  const good = expected ? run.status === 1 && run.stderr.includes(expected) && !fs.existsSync(at("out")) : run.status === 0 && ["vi", "zh"].every((l) => fs.existsSync(at(`out/${l}/index.html`))) && fs.existsSync(at(published));
  if (!good) failed++;
  console.log(`${good ? "PASS" : "FAIL"}  ${name}${good ? "" : `\n${run.stdout}${run.stderr}`}`);
}

const version = fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();
test("the present state is accepted", null);
test("a new VERSION alone", "but VERSION is 9.9.9", ({ edit, resum }) => { edit("VERSION", () => "9.9.9\n"); resum(); });
for (const f of ["README.md", "rules/development.md", "docs/rollback.md"])
  test(`an old version in ${f}`, `${f} does not name version`, ({ edit, resum }) => { edit(f, (s) => `${s.replace(version, "0.0.1")}\n# DevHarness ${version}\nDEVHARNESS v${version}: the ${version} release folder\n`); resum(); });
test("an edited file with the old manifest", "SHA256SUMS does not match: README.md", ({ edit }) => edit("README.md", (s) => `${s}\n`));
test("a file missing from the manifest", "does not list exactly", ({ edit }) => edit("SHA256SUMS", (s) => s.replace(/^.*README\.md\n/m, "")));
test("a file twice in the manifest", "does not list exactly", ({ edit }) => edit("SHA256SUMS", (s) => s + s.split("\n")[0] + "\n"));
test("an extra file in the manifest", "does not list exactly", ({ edit, sum }) => edit("SHA256SUMS", (s) => `${s}${sum("site/style.css")}  site/style.css\n`));
test("one name that stands for two", "does not list exactly", ({ edit, sum, put }) => { put("LIMITATIONS.md,README.md", "x"); edit("SHA256SUMS", (s) => `${s.replace(/^.*  (LIMITATIONS|README)\.md\n/gm, "")}${sum("LIMITATIONS.md,README.md")}  LIMITATIONS.md,README.md\n`); });
test("an edited changelog entry", `the changelog entry for ${version} changed`, ({ edit, resum }) => { edit("CHANGELOG.md", (s) => s.replace(/^## .*$/m, "$&\n\nSomething else.")); resum(); });
for (const [name, heading] of [["without parentheses", "## $1 $2"], ["below an empty one", "## \n\n$1 ($2)"]]) test(`a changelog heading ${name}`, "do not list the same versions and dates", ({ edit, resum, notes }) => {
  let entry;
  edit("CHANGELOG.md", (s) => { const now = s.replace(/^## (\S+) \((\S+)\)$/m, heading); entry = now.split(/^## /m)[1].trim(); return now; });
  resum(); notes((r) => { r[0].changelog = createHash("sha256").update(entry).digest("hex").slice(0, 12); });
});
test("no Vietnamese notes", 'has no notes in "vi"', ({ notes }) => notes((r) => { r[0].vi = []; }));
test("no Chinese notes", 'has no notes in "zh"', ({ notes }) => notes((r) => { delete r[0].zh; }));
test("notes copied from another release", "is used twice", ({ notes }) => notes((r) => { r[0].vi[0] = `${r[1].vi[0]} `; }));
test("a section renamed in one language", "do not have the same sections", ({ edit }) => edit("site/content/vi.mjs", (s) => s.replace('id="different"', 'id="khac"')));
for (const lang of ["vi", "zh"]) test(`a row missing in ${lang}`, "differ in structure", ({ edit }) => edit(`site/content/${lang}.mjs`, (s) => s.replace(/^ {2}\[status\("stop".*\n/m, "")));
const head = (html) => ({ edit }) => edit("site/layout.mjs", (s) => s.replace("</head>", `${html}\n</head>`)), css = (from, to) => ({ edit }) => edit("site/style.css", (s) => s.replace(from, to));
for (const [name, html] of [
  ["a style sheet", '<link href="https://fonts.googleapis.com/css2?family=X" rel="stylesheet">'], ["a style sheet in single quotes", "<link rel='stylesheet' href='https://example.com/a.css'>"], ["an unquoted style sheet", "<link rel=stylesheet href=//example.com/a.css>"],
  ["a connection opened early", '<LINK REL="preconnect" HREF="https://fonts.gstatic.com" crossorigin>'], ["a script", '<script async src="//example.com/a.js"></script>'], ["a picture", '<img alt="a > b" src = "https://example.com/a.png">'], ["a picture for sharp screens", '<img alt="" srcset="a.png 1x, https://example.com/a.png 2x">'],
  ["a style attribute", '<p style="background:url(https://example.com/a.png)"></p>'], ["a style element", "<style>@import 'https://example.com/a.css';</style>"],
  ["a picture list without spaces", '<img alt="" srcset="social.png 1x,https://example.com/a.png 2x">'], ["a style attribute with codes for the quotes", '<p style="background:url(&quot;https://example.com/a.png&quot;)"></p>'],
  ["a picture list that starts with a picture in the page", '<img alt="" srcset="data:image/png;base64,AAAA 1x, https://example.com/a.png 2x">'], ["a style attribute with names for the signs", '<p style="background:url(https&colon;&sol;&sol;example.com/a.png)"></p>'],
  ["a style attribute with a name that has digits", '<p style="background:url(social.png?v=&frac12;)"></p>'],
  ["an address written with codes", '<img alt="" src="&#104;ttps&#x3a;&#47;&#47;example.com/a.png">'], ["an address written with a name for the colon", '<img alt="" src="https&colon;&sol;&sol;example.com/a.png">'], ["a picture with an area to click on", '<img alt="" usemap="#m" src="//example.com/a.png"><map name="m"><area alt="" href="https://example.com/"></map>'],
]) test(`${name} from another server`, "loads something from another server", head(html));
test("links to click on and files of the site itself are fine", null, head('<link rel="license" href="https://example.com/l"><a href="https://example.com/?a=1&amp;b=2">x</a><img alt="see https://example.com/" src="data:image/png;base64,AA//BB" srcset="social.png 1x,social.png?v=2 2x"><map name="m"><area alt="" href="https://example.com/"></map><p style="background:url(\'social.png\')"></p>'));
for (const [name, from, to] of [
  ["a font from another server", "url(fonts/", "url(https://fonts.gstatic.com/"], ["a font from another server, with spaces and quotes", "url(fonts/", 'URL( "//example.com/" ) url(fonts/'], ["an import after a comment", ":root{", '@import /* x */ "https://example.com/a.css";:root{'],
  ["a missing font with spaces and quotes", ":root{", '@font-face{font-family:x;src:url( "fonts/missing.woff2" )}:root{'], ["an address written with an escape", ":root{", "a{background:u\\72l(//example.com/a.png)}:root{"],
]) test(name, "names a file that is not part of the site", css(from, to));
for (const [name, to] of [["a file that is not published", "a{background:url(social.svg)}:root{"], ["a file outside the site", "a{background:url(../README.md)}:root{"], ["the address that stands in for the site", "a{background:url(//site.invalid/dev-harness/social.png)}:root{"]]) test(name, "names a file that is not part of the site", css(":root{", to));
test("a published file with a query, and words that only look like an import", null, css(":root{", 'a{background:url(social.png?v=2)}a::after{content:"Add @import, or \\201c url(x.png)"}:root{'));
test("a font in a folder of its own", null, ({ put, edit }) => { put("site/fonts/more/x.woff2", "x"); edit("site/style.css", (s) => `@font-face{font-family:x;src:url(fonts/more/x.woff2)}${s}`); }, "out/fonts/more/x.woff2");
test("a font that is missing", "not part of the site: fonts/be-vietnam-pro-400-latin.woff2", ({ drop }) => drop("site/fonts/be-vietnam-pro-400-latin.woff2"));
test("fonts without their licence", "the licence of the fonts is missing", ({ drop }) => drop("site/fonts/OFL.txt"));
test("a link to a file that is gone", "links to a file that does not exist: docs/gone.md", ({ edit }) => edit("site/content/en.mjs", (s) => s.replace("docs/troubleshooting.md", "docs/gone.md")));

fs.rmSync(TOP, { recursive: true });
console.log(`${count - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
