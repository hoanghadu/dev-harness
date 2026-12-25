// Logo, icons and illustrations. One idea throughout: work travels on a track (Claude), a second track
// leaves it and comes back (Codex), and circles are the stops. Colours are the CSS variables of style.css.
const svg = (w, h, body, attrs = 'aria-hidden="true"') => `<svg viewBox="0 0 ${w} ${h}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${attrs}>${body}</svg>`;
const stop = (x, y, r = 7, ring = "var(--track)", w = 4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--stop)" stroke="${ring}" stroke-width="${w}"/>`;

// The straight line and the detour form a D.
const D = (line, detour, dot) => `<path d="M8 3v26" stroke="${line}" stroke-width="5"/><path d="M8 8h8a8 8 0 0 1 0 16H8" stroke="${detour}" stroke-width="5"/><circle cx="8" cy="8" r="2.600" fill="${dot}"/><circle cx="8" cy="24" r="2.600" fill="${dot}"/>`;
export const logo = svg(32, 32, D("#d3ee82", "#ff6f59", "#00352d"));
export const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none" stroke-linecap="round"><rect width="32" height="32" rx="7" fill="#00463c"/><g transform="translate(3.500 3.200) scale(.8)">${D("#d3ee82", "#ff6f59", "#00352d")}</g></svg>`;

// Hero: a request leaves with Claude, takes the detour past Codex, and arrives with one status.
export const journey = (t) => svg(480, 440, `
<path class="draw" d="M50 40V400" stroke="var(--track)" stroke-width="14"/>
<path class="draw late" d="M50 130H330a90 90 0 0 1 90 90v0a90 90 0 0 1-90 90H50" stroke="var(--detour)" stroke-width="14"/>
<g stroke="#8db9ac" stroke-width="3"><path d="M106 176h52l22 22v66h-74z" fill="#0a5a4d"/><path d="M158 176v22h22M122 214h40M122 230h28M122 246h36"/></g>
<path d="M200 220h26m-8-8 8 8-8 8" stroke="#8db9ac" stroke-width="3"/>
<circle cx="420" cy="220" r="30" fill="#00463c" stroke="var(--detour)" stroke-width="8"/><g stroke="#fff" stroke-width="4"><circle cx="417" cy="217" r="9"/><path d="m424 224 8 8"/></g>
${stop(50, 40, 13, "var(--track)", 7)}${stop(50, 130, 13, "var(--track)", 7)}${stop(50, 310, 13, "var(--track)", 7)}
<circle cx="50" cy="400" r="22" fill="var(--track)"/><path d="m40 400 7 8 13-15" stroke="#00352d" stroke-width="5"/>
<g class="label" fill="#fff" stroke="none" font-size="19"><text x="84" y="47">${t.ask}</text><text x="84" y="108">${t.build}</text><text x="372" y="214" text-anchor="end" font-weight="700">Codex</text><text x="372" y="240" text-anchor="end">${t.review}</text><text x="84" y="348">${t.check}</text><text x="88" y="407" font-weight="700">${t.status}</text></g>`,
  `class="journey" role="img" aria-label="${t.alt}"`);

const pic = (body) => svg(160, 96, `<g stroke="var(--track)" stroke-width="7">${body}</g>`, 'class="pic" aria-hidden="true"');
const box = (x, y, s) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="3" fill="var(--detour)" stroke="none"/>`;
export const why = {
  // The detour comes back to the stop it left, so nobody else has looked.
  self: pic(`<path d="M8 66h144"/><path d="M80 66C36 52 44 12 80 12s44 40 6 52" stroke="var(--detour)"/>${stop(80, 66, 10)}`),
  // The line reports its arrival, but one stop was never served.
  done: pic(`<path d="M8 48h52M100 48h32"/><circle cx="80" cy="48" r="12" stroke="var(--detour)" stroke-width="4" stroke-dasharray="5 7"/>${stop(28, 48, 10)}<circle cx="136" cy="48" r="17" fill="var(--track)" stroke="none"/><path d="m128 48 6 6 10-12" stroke="var(--bg)" stroke-width="4.500"/>`),
  // A tiny and a large load make the same four stops.
  same: pic(`<path d="M8 30h144M8 80h144"/>${[34, 66, 98, 130].map((x) => stop(x, 30, 7) + stop(x, 80, 7)).join("")}${box(12, 14, 7)}${box(10, 47, 24)}`),
  // Two ends without a connection, and somebody walking between them.
  messenger: pic(`<path d="M8 70h26M126 70h26"/><path d="M40 60C58 20 102 20 120 58M116 80C98 92 62 92 44 80" stroke="var(--detour)" stroke-width="4" stroke-dasharray="1 9"/><path d="m110 53 11 7 4-13M54 88l-12-8 12-6" stroke="var(--detour)" stroke-width="4"/>${stop(34, 70, 10)}${stop(126, 70, 10)}<circle cx="80" cy="22" r="8" fill="var(--detour)" stroke="none"/><path d="M66 46c0-16 28-16 28 0z" fill="var(--detour)" stroke="none"/>`),
};

const glyph = (body) => svg(24, 24, `<g stroke="currentColor" stroke-width="2">${body}</g>`, 'class="icon" aria-hidden="true"');
export const icon = {
  pencil: glyph('<path d="m4 20 1-5L16 4l4 4L9 19z"/><path d="m13 7 4 4"/>'),
  lens: glyph('<circle cx="10.500" cy="10.500" r="6.500"/><path d="m15.500 15.500 5 5"/>'),
  fork: glyph('<path d="M12 21v-7L5 7V3M12 14l7-7V3"/><path d="m2.500 5.500L5 3l2.500 2.500M16.500 5.500 19 3l2.500 2.500"/>'),
  print: glyph('<path d="M5 18c2-3 2-5 2-7a5 5 0 0 1 10 0c0 3 0 5-1 8M12 11c0 4-1 7-3 10M3.500 13c.5-1 .5-2 .5-3a8 8 0 0 1 14-5M20 9c.4 3 .2 5-.2 7"/>'),
  compare: glyph('<path d="M4 8h13m-4-4 4 4-4 4M20 16H7m4-4-4 4 4 4"/>'),
  signal: glyph('<rect x="8" y="2.500" width="8" height="14" rx="4"/><path d="M12 16.500V21M8.500 21h7M12 6.500v.1M12 12v.1"/>'),
  chat: glyph('<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9h8M8 12h5"/>'),
  light: glyph('<path d="M20 4C10 4 5 9 5 15c0 2 1 4 1 4s2 1 4 1c6 0 10-6 10-16z"/><path d="M4 21 14 10"/>'),
  gap: glyph('<path d="M3 12h4M17 12h4"/><path d="M12 7v5M12 16v.1"/><circle cx="12" cy="12" r="9" stroke-dasharray="2.500 4"/>'),
  undo: glyph('<path d="M8 4 4 8l4 4"/><path d="M4 8h10a6 6 0 0 1 0 12H8"/>'),
  flask: glyph('<path d="M9 3h6M10 3v6L4.500 19a1.500 1.500 0 0 0 1.300 2h12.400a1.500 1.500 0 0 0 1.300-2L14 9V3M7.500 15h9"/>'),
};

// One lamp per status. The shape differs as well as the colour.
const lamp = { ok: '<path d="m7.500 12.500 3 3 6-7"/>', part: '<path d="m6 12.500 3 3 5-6M17.500 15.500v.1"/>', wait: '<path d="M12 7.500V12l3 2"/>', ask: '<path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.400M12 16.500v.1"/>', stop: '<path d="M7.500 12h9"/>' };
export const status = (kind, name) => `<span class="status ${kind}">${svg(24, 24, `<circle cx="12" cy="12" r="11" fill="currentColor"/><g stroke="var(--bg)" stroke-width="2.400">${lamp[kind]}</g>`, 'class="icon" aria-hidden="true"')}<code>${name}</code></span>`;

// Level of a finding: DANGER fills all four bars, MINOR only one.
export const severity = (n) => `<span class="status p${n}">${svg(24, 24, [0, 1, 2, 3].map((i) => `<rect x="${2 + i * 5.5}" y="${15 - i * 4}" width="4" height="${7 + i * 4}" rx="1" fill="${i < 4 - n ? "currentColor" : "var(--line)"}"/>`).join(""), 'class="icon" aria-hidden="true"')}<code>${["DANGER", "BROKEN", "LIMITED", "MINOR"][n]}</code></span>`;

// Full, half and empty stops for the comparison.
export const mark = (n, words) => `<span class="mark">${svg(24, 24, n ? `<circle cx="12" cy="12" r="8.500" stroke="var(--track)" stroke-width="3"${n === 2 ? ' fill="var(--track)"' : ""}/>${n === 1 ? '<path d="M12 4a8 8 0 0 1 0 16z" fill="var(--track)"/>' : ""}` : '<path d="M8 12h8" stroke="var(--soft)" stroke-width="2"/>')}<i>${words[n]}</i></span>`;
