// The parts all languages share. Texts come from content/*.mjs, pictures from art.mjs.
import { favicon, journey, logo } from "./art.mjs";

export const URL_BASE = "https://hoanghadu.github.io/dev-harness/";
export const REPO = "https://github.com/hoanghadu/dev-harness";

const LANGUAGES = [["en", "", "EN", "English"], ["vi", "vi/", "VI", "Tiếng Việt"], ["zh-CN", "zh/", "中文", "中文"]];
export const notesKey = (page) => page.lang.slice(0, 2); // zh-CN: the key "zh" in releases.json

export const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const code = (text) => `<pre tabindex="0"><code>${escape(text)}</code></pre>`;
export const link = (href, text) => `<a href="${href}">${text}</a>`;
// On a phone every row becomes a block, and each cell shows its column title. The roles keep it a table for screen readers.
export const table = (head, rows) => `<div class="table"><table role="table"><thead role="rowgroup"><tr role="row">${head.map((h) => `<th scope="col" role="columnheader">${h}</th>`).join("")}</tr></thead><tbody role="rowgroup">${
  rows.map((r) => `<tr role="row">${r.map((c, i) => (i ? `<td role="cell" data-l="${escape(head[i])}">${c}</td>` : `<th scope="row" role="rowheader">${c}</th>`)).join("")}</tr>`).join("")}</tbody></table></div>`;
// Too wide for a phone, so it scrolls sideways by itself and keeps the names in view.
export const matrix = (label, head, rows) => `<div class="table matrix" tabindex="0" role="region" aria-label="${escape(label)}"><table><caption>${label}</caption><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${
  rows.map(([name, ...cells]) => `<tr><th scope="row">${name}</th>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
export const cards = (kind, items) => `<div class="${kind}">${items.map(([art, title, text]) => `<div>${art}<h3>${title}</h3><p>${text}</p></div>`).join("")}</div>`;
export const route = (kind, items) => `<ol class="route ${kind}">${items.map(([title, html, art = ""]) => `<li>${art}<h3>${title}</h3>${html}</li>`).join("")}</ol>`;
export const faq = (items) => items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("");

// A shortened conversation, drawn like the chat it took place in. you: the owner's message; say: Claude's answer; did: closed list of steps; codex: open answer of the reviewer.
const TURNS = {
  you: (text) => `<div class="you"><span class="who">$YOU</span><p>${text}</p></div>`,
  say: (html) => `<div class="say"><span class="who">Claude</span>${html}</div>`,
  did: (title, steps) => `<details><summary>${title}</summary><ul>${steps.map((s) => `<li>${s}</li>`).join("")}</ul></details>`,
  codex: (title, verdict, html) => `<details class="codex" open><summary><b>Codex</b> ${title}<i>${verdict}</i></summary>${html}</details>`,
};
export const chat = (t, turns) => `<figure class="chat"><figcaption>${t.caption}</figcaption><div class="window"><p class="bar"><span aria-hidden="true"></span>${t.title}</p><div class="talk">${
  turns.map(([kind, ...rest]) => TURNS[kind](...rest).replace("$YOU", t.you)).join("\n")}</div><p class="box" aria-hidden="true">${t.reply}<span>↑</span></p></div></figure>`;

// Which mode stops at which step: Simple, Standard, Complex, Critical.
const STOPS = ["1111", "0001", "0011", "0001", "1111", "1111", "0111", "0111", "1111"];
export const map = (m) => `<div class="board"><table class="map"><caption>${m.caption}</caption><thead><tr><th scope="col">${m.step}</th>${
  m.modes.map((name, i) => `<th scope="col" class="m${i}">${name}</th>`).join("")}</tr></thead><tbody>${
  STOPS.map((row, r) => `<tr><th scope="row">${m.steps[r]}</th>${[...row].map((on, i) =>
    `<td class="m${i}${on === "1" ? " stop" : ""}"><span>${on === "1" ? m.yes : m.no}</span></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;

export function layout(page, { version, releases, releaseId }) {
  const up = page.dir ? "../" : "", t = page.ui;
  const list = (some) => `<div class="history">${some.map((r) => `<article><h3>${r.version}</h3><p><time datetime="${r.date}">${r.date}</time></p><ul>${
    (r[notesKey(page)] ?? []).map((n) => `<li>${escape(n)}</li>`).join("")}</ul></article>`).join("")}</div>`;
  return `<!doctype html>
<html lang="${page.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${page.title}</title>
<meta name="description" content="${escape(page.description)}">
<link rel="canonical" href="${URL_BASE}${page.dir}">
${LANGUAGES.map(([lang, dir]) => `<link rel="alternate" hreflang="${lang}" href="${URL_BASE}${dir}">`).join("\n")}
<link rel="alternate" hreflang="x-default" href="${URL_BASE}">
<meta property="og:type" content="website">
<meta property="og:title" content="${page.title}">
<meta property="og:description" content="${escape(page.description)}">
<meta property="og:image" content="${URL_BASE}social.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#00463c">
<meta property="og:url" content="${URL_BASE}${page.dir}">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(favicon)}">
<link rel="stylesheet" href="${up}style.css">
</head>
<body>
<a class="skip" href="#main">${t.skip}</a>
<header class="band">
<a class="name" href="#main">${logo}DevHarness</a>
<nav aria-label="${t.nav}">${page.nav.map(([id, text]) => `<a href="#${id}">${text}</a>`).join("")}</nav>
<p class="tools">${LANGUAGES.filter(([lang]) => lang !== page.lang).map(([lang, dir, short, name]) => `<a href="${up}${dir}" lang="${lang}" hreflang="${lang}" aria-label="${name}" title="${name}">${short}</a>`).join("")}<a href="${REPO}">GitHub</a></p>
</header>
<main id="main">
<section class="hero band">
<div><h1>${page.headline}</h1>${page.lead}
<p class="go"><a class="button" href="#start">${t.start}</a><a href="#releases">${t.version} ${version}</a></p></div>
${journey(page.journey)}
</section>
${page.body}
<section class="band" id="releases"><h2>${t.releases}</h2>
<p>${t.releasesIntro}</p>
<p>${t.releaseId} ${version}: <code>${releaseId}</code></p>
${list(releases.slice(0, 3))}<details><summary>${t.older}</summary>${list(releases.slice(3))}</details>
<p class="more">${link(`${REPO}/releases`, t.downloads)} · ${link(`${REPO}/blob/main/CHANGELOG.md`, t.changelog)}</p></section>
</main>
<footer class="band"><p class="name">${logo}DevHarness ${version}</p><p>© 2026 Henry Hoang · ${link(`${REPO}/blob/main/LICENSE`, t.licence)} · ${link(REPO, t.source)} · ${link(`${REPO}/issues`, t.issues)}</p></footer>
<script>
{
  const say = ${JSON.stringify({ copy: t.copy, copied: t.copied, failed: t.failed })};
  for (const pre of navigator.clipboard ? document.querySelectorAll("pre") : []) {
    const b = document.createElement("button"), box = document.createElement("div");
    b.type = "button"; b.textContent = say.copy; box.className = "code"; pre.replaceWith(box); box.append(pre, b);
    b.onclick = async () => {
      try { await navigator.clipboard.writeText(pre.textContent); b.textContent = say.copied; } catch { b.textContent = say.failed; }
      setTimeout(() => { b.textContent = say.copy; }, 2000);
    };
  }
}
</script>
</body>
</html>
`;
}
