// The parts both languages share. Texts come from content/*.mjs.
export const URL_BASE = "https://hoanghadu.github.io/dev-harness/";
export const REPO = "https://github.com/hoanghadu/dev-harness";

export const escape = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const code = (text) => `<pre tabindex="0"><code>${escape(text)}</code></pre>`;
export const link = (href, text) => `<a href="${href}">${text}</a>`;
// On a phone every row becomes a block, and each cell shows its column title.
export const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${
  rows.map((r) => `<tr>${r.map((c, i) => (i ? `<td data-l="${escape(head[i])}">${c}</td>` : `<th scope="row">${c}</th>`)).join("")}</tr>`).join("")}</tbody></table>`;
export const faq = (items) => items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join("");

// Which mode stops at which step: Simple, Standard, Complex, Critical.
const STOPS = ["1111", "0001", "0011", "0001", "1111", "1111", "0111", "0111", "1111"];
const map = (m) => `<table class="map"><caption>${m.caption}</caption><thead><tr><th scope="col">${m.step}</th>${
  m.modes.map((name, i) => `<th scope="col" class="m${i}">${name}</th>`).join("")}</tr></thead><tbody>${
  STOPS.map((row, r) => `<tr><th scope="row">${m.steps[r]}</th>${[...row].map((on, i) =>
    `<td class="m${i}${on === "1" ? " stop" : ""}"><span>${on === "1" ? m.yes : m.no}</span></td>`).join("")}</tr>`).join("")}</tbody></table>`;

export function layout(page, { version, releases, releaseId }) {
  const up = page.dir ? "../" : "", t = page.ui, other = page.dir ? "../" : "vi/";
  const history = releases.map((r) => `<article><h3>${r.version}</h3><p><time datetime="${r.date}">${r.date}</time></p><ul>${
    r[page.lang].map((n) => `<li>${escape(n)}</li>`).join("")}</ul></article>`).join("");
  return `<!doctype html>
<html lang="${page.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${page.title}</title>
<meta name="description" content="${escape(page.description)}">
<link rel="canonical" href="${URL_BASE}${page.dir}">
<link rel="alternate" hreflang="en" href="${URL_BASE}">
<link rel="alternate" hreflang="vi" href="${URL_BASE}vi/">
<link rel="alternate" hreflang="x-default" href="${URL_BASE}">
<meta property="og:type" content="website">
<meta property="og:title" content="${page.title}">
<meta property="og:description" content="${escape(page.description)}">
<meta property="og:url" content="${URL_BASE}${page.dir}">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%2300463c'/%3E%3Cpath d='M16 3v26' stroke='%23ff6f59' stroke-width='5'/%3E%3Ccircle cx='16' cy='16' r='6' fill='%23fff' stroke='%23ff6f59' stroke-width='4'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;700&display=swap">
<link rel="stylesheet" href="${up}style.css">
</head>
<body>
<a class="skip" href="#main">${t.skip}</a>
<header class="band">
<a class="name" href="#main">DevHarness Policy</a>
<nav aria-label="${t.nav}">${page.nav.map(([id, text]) => `<a href="#${id}">${text}</a>`).join("")}</nav>
<p class="tools"><a href="${other}" lang="${t.otherLang}" hreflang="${t.otherLang}">${t.other}</a><a href="${REPO}">GitHub</a></p>
</header>
<main id="main">
<section class="hero band">
<div><h1>${page.headline}</h1>${page.lead}
<p class="go"><a class="button" href="#start">${t.start}</a><a href="#releases">${t.version} ${version}</a></p></div>
${map(page.map)}
</section>
${page.body}
<section class="band" id="releases"><h2>${t.releases}</h2>
<p>${t.releasesIntro}</p>
<p>${t.releaseId} ${version}: <code>${releaseId}</code></p>
<div class="history">${history}</div>
<p>${link(`${REPO}/blob/main/CHANGELOG.md`, t.changelog)}</p></section>
</main>
<footer class="band"><p>DevHarness Policy ${version}</p><p>${link(REPO, t.source)} · ${link(`${REPO}/issues`, t.issues)}</p></footer>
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
