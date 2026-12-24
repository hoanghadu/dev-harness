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

function test(name, expected, change) {
  const dir = path.join(TOP, String(++count)), at = (f) => path.join(dir, f);
  const names = fs.readFileSync(path.join(ROOT, "SHA256SUMS"), "utf8").trim().split("\n").map((l) => l.slice(66));
  const site = ["art.mjs", "build.mjs", "layout.mjs", "releases.json", "social.png", "style.css", "content/en.mjs", "content/vi.mjs"].map((f) => `site/${f}`).concat("LICENSE");
  for (const f of ["SHA256SUMS", ...names, ...site]) { fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), at(f)); }
  const edit = (f, fn) => { const old = fs.readFileSync(at(f), "utf8"), now = fn(old); if (now === old) throw new Error(`${name}: the test changed nothing in ${f}`); fs.writeFileSync(at(f), now); };
  const put = (f, text) => fs.writeFileSync(at(f), text);
  const sum = (f) => createHash("sha256").update(fs.readFileSync(at(f))).digest("hex");
  const resum = () => put("SHA256SUMS", names.map((f) => `${sum(f)}  ${f}\n`).join(""));
  const notes = (fn) => edit("site/releases.json", (s) => { const r = JSON.parse(s); fn(r); return JSON.stringify(r); });
  change?.({ edit, resum, notes, sum, put });
  const run = spawnSync(process.execPath, [at("site/build.mjs"), at("out")], { encoding: "utf8" });
  const good = expected ? run.status === 1 && run.stderr.includes(expected) && !fs.existsSync(at("out")) : run.status === 0 && fs.existsSync(at("out/vi/index.html"));
  if (!good) failed++;
  console.log(`${good ? "PASS" : "FAIL"}  ${name}${good ? "" : `\n${run.stdout}${run.stderr}`}`);
}

const version = fs.readFileSync(path.join(ROOT, "VERSION"), "utf8").trim();
test("the present state is accepted", null);
test("a new VERSION alone", "but VERSION is 9.9.9", ({ edit, resum }) => { edit("VERSION", () => "9.9.9\n"); resum(); });
for (const f of ["README.md", "rules/development.md", "docs/rollback.md"])
  test(`an old version in ${f}`, `${f} does not name version`, ({ edit, resum }) => { edit(f, (s) => `${s.replace(version, "0.0.1")}\n# DevHarness Policy ${version}\nDEVHARNESS-POLICY v${version}: the ${version} release folder\n`); resum(); });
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
test("notes copied from another release", "is used twice", ({ notes }) => notes((r) => { r[0].vi[0] = `${r[1].vi[0]} `; }));
test("a section renamed in one language", "do not have the same sections", ({ edit }) => edit("site/content/vi.mjs", (s) => s.replace('id="different"', 'id="khac"')));
test("a row missing in one language", "differ in structure", ({ edit }) => edit("site/content/vi.mjs", (s) => s.replace(/^ {2}\[status\("stop".*\n/m, "")));
test("a link to a file that is gone", "links to a file that does not exist: docs/gone.md", ({ edit }) => edit("site/content/en.mjs", (s) => s.replace("docs/troubleshooting.md", "docs/gone.md")));

fs.rmSync(TOP, { recursive: true });
console.log(`${count - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
