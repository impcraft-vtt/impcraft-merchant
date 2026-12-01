/**
 * Farbwelt im Stil der Impcraft-Landingpage.
 * Jedes Theme hat eine dunkle Grundfarbe (statt fest Nachtblau) und eine Akzentfarbe (Gold).
 * Daraus werden alle Flächen, Linien und die Zier-Rahmen (SVG) berechnet.
 */

export const DEFAULT_GROUND = "#0D1729";
export const DEFAULT_ACCENT = "#E2BE76";

const SVG = {
  frame: `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect x="10" y="10" width="220" height="220" fill="{FILL}"/><rect x="24" y="24" width="192" height="192" fill="none" stroke="{LINE}" stroke-width="4.5"/><path fill="{LINE}" d="M12 24 Q21.36 21.36 24 12 Q26.64 21.36 36 24 Q26.64 26.64 24 36 Q21.36 26.64 12 24Z"/><path fill="{LINE}" d="M204 24 Q213.36 21.36 216 12 Q218.64 21.36 228 24 Q218.64 26.64 216 36 Q213.36 26.64 204 24Z"/><path fill="{LINE}" d="M12 216 Q21.36 213.36 24 204 Q26.64 213.36 36 216 Q26.64 218.64 24 228 Q21.36 218.64 12 216Z"/><path fill="{LINE}" d="M204 216 Q213.36 213.36 216 204 Q218.64 213.36 228 216 Q218.64 218.64 216 228 Q213.36 218.64 204 216Z"/><path fill="none" stroke="{GOLD}" stroke-width="1.4" d="M23 10 H217 M23 230 H217 M10 23 V217 M230 23 V217"/><path fill="{GOLD}" d="M10 1 Q11.05 8.95 19 10 Q11.05 11.05 10 19 Q8.95 11.05 1 10 Q8.95 8.95 10 1Z"/><path fill="{GOLD}" d="M230 1 Q231.05 8.95 239 10 Q231.05 11.05 230 19 Q228.95 11.05 221 10 Q228.95 8.95 230 1Z"/><path fill="{GOLD}" d="M10 221 Q11.05 228.95 19 230 Q11.05 231.05 10 239 Q8.95 231.05 1 230 Q8.95 228.95 10 221Z"/><path fill="{GOLD}" d="M230 221 Q231.05 228.95 239 230 Q231.05 231.05 230 239 Q228.95 231.05 221 230 Q228.95 228.95 230 221Z"/></svg>`,
  button: `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80" viewBox="0 0 300 80"><rect x="9" y="9" width="282" height="62" fill="{FILL}"/><rect x="9" y="9" width="282" height="62" fill="none" stroke="{LINE2}" stroke-width="2.4"/><rect x="14" y="14" width="272" height="52" fill="none" stroke="{LINE}" stroke-width="1.2"/><path fill="none" stroke="{GOLD}" stroke-width="1.6" d="M277 9 H251 M245 9 H239 M291 22 V39"/><path fill="{GOLD}" d="M291 -1 Q292.05 7.95 301 9 Q292.05 10.05 291 19 Q289.95 10.05 281 9 Q289.95 7.95 291 -1Z"/><path fill="none" stroke="{GOLD}" stroke-width="1.6" d="M23 71 H49 M55 71 H61 M9 58 V41"/><path fill="{GOLD}" d="M9 61 Q10.05 69.95 19 71 Q10.05 72.05 9 81 Q7.95 72.05 -1 71 Q7.95 69.95 9 61Z"/></svg>`,
  buttonOn: `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="80" viewBox="0 0 300 80"><defs><linearGradient id="g"><stop offset="0" stop-color="{G1}"/><stop offset=".55" stop-color="{G2}"/><stop offset="1" stop-color="{DARK}"/></linearGradient></defs><rect x="9" y="9" width="282" height="62" fill="url(#g)"/><rect x="9" y="9" width="282" height="62" fill="none" stroke="{HI1}" stroke-width="2.4"/><rect x="14" y="14" width="272" height="52" fill="none" stroke="{HI2}" stroke-width="1.2"/><path fill="none" stroke="{GOLD}" stroke-width="1.6" d="M277 9 H251 M245 9 H239 M291 22 V39"/><path fill="{GOLD}" d="M291 -1 Q292.05 7.95 301 9 Q292.05 10.05 291 19 Q289.95 10.05 281 9 Q289.95 7.95 291 -1Z"/><path fill="none" stroke="{GOLD}" stroke-width="1.6" d="M23 71 H49 M55 71 H61 M9 58 V41"/><path fill="{GOLD}" d="M9 61 Q10.05 69.95 19 71 Q10.05 72.05 9 81 Q7.95 72.05 -1 71 Q7.95 69.95 9 61Z"/></svg>`,
  divider: `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="24" viewBox="0 0 400 24"><path fill="{GOLD}" d="M6 12 L180 10.3 L180 13.7Z M394 12 L220 10.3 L220 13.7Z"/><path fill="none" stroke="{GOLD}" stroke-width="2.6" d="M180 12 H220"/><path fill="{GOLD}" d="M200 0.5 Q201.575 10.425 211.5 12 Q201.575 13.575 200 23.5 Q198.425 13.575 188.5 12 Q198.425 10.425 200 0.5Z"/><path fill="{GOLD}" d="M168 7 Q168.77 11.23 173 12 Q168.77 12.77 168 17 Q167.23 12.77 163 12 Q167.23 11.23 168 7Z"/><path fill="{GOLD}" d="M232 7 Q232.77 11.23 237 12 Q232.77 12.77 232 17 Q231.23 12.77 227 12 Q231.23 11.23 232 7Z"/></svg>`
};

function parse(hex) {
  let h = String(hex || "").trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
}
const toHex = rgb => "#" + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
/** Mischt Farbe a mit b (t = Anteil von b). */
export function mix(a, b, t) {
  const x = parse(a), y = parse(b);
  if (!x || !y) return a;
  return toHex(x.map((v, i) => v + (y[i] - v) * t));
}
function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function fromHsl([h, s, l]) {
  if (!s) return [l, l, l].map(v => v * 255);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(v => v * 255);
}
/** Helligkeit setzen bzw. ändern, Farbton behalten, Sättigung skalieren. */
export function shade(hex, { l, dl = 0, s = 1 }) {
  const x = parse(hex);
  if (!x) return hex;
  const [h, sat, lig] = toHsl(x);
  return toHex(fromHsl([h, Math.min(1, sat * s), Math.max(0, Math.min(1, l ?? lig + dl))]));
}
export function rgba(hex, alpha) {
  const x = parse(hex) ?? [13, 23, 41];
  return `rgba(${x[0]},${x[1]},${x[2]},${alpha})`;
}
export function validColor(hex) { return !!parse(hex); }

const fill = (tpl, map) => tpl.replace(/\{(\w+)\}/g, (m, k) => map[k] ?? m);
const svgUrl = svg => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;

/** Alle Farbwerte einer Grund- und Akzentfarbe. */
export function palette(ground = DEFAULT_GROUND, accent = DEFAULT_ACCENT) {
  const g = parse(ground) ? ground : DEFAULT_GROUND;
  const a = parse(accent) ? accent : DEFAULT_ACCENT;
  // Abgestimmt auf das Original der Landingpage: #0D1729 → Linie #3D4F6F, Platzhalter #1F2C45, Text gedämpft #9AA6BF
  const line = shade(g, { dl: 0.23, s: 0.56 });
  return {
    ground: g, accent: a,
    head: shade(g, { dl: -0.03 }),
    row: shade(g, { dl: 0.03, s: 0.9 }),
    rowHover: shade(g, { dl: 0.065, s: 0.85 }),
    ph: shade(g, { dl: 0.09, s: 0.73 }),
    field: rgba(shade(g, { dl: -0.05 }), 0.8),
    dim: shade(g, { l: 0.68, s: 0.45 }),
    line,
    gold1: mix(a, "#000000", 0.1),
    gold2: mix(a, "#000000", 0.42),
    svg: {
      frame: svgUrl(fill(SVG.frame, { FILL: rgba(g, 0.93), LINE: line, GOLD: a })),
      button: svgUrl(fill(SVG.button, { FILL: rgba(g, 0.92), LINE: line, LINE2: shade(g, { dl: 0.16, s: 0.65 }), GOLD: a })),
      buttonOn: svgUrl(fill(SVG.buttonOn, {
        G1: mix(a, "#000000", 0.1), G2: mix(a, "#000000", 0.42), DARK: shade(g, { dl: 0.13, s: 0.45 }),
        HI1: rgba(mix(a, "#ffffff", 0.35), 0.75), HI2: rgba(mix(a, "#ffffff", 0.35), 0.45), GOLD: a
      })),
      divider: svgUrl(fill(SVG.divider, { GOLD: a }))
    }
  };
}

/** CSS-Variablen für das style-Attribut eines Fensters. */
export function paletteVars(ground, accent) {
  const p = palette(ground, accent);
  return [
    `--dqm-ground:${p.ground}`, `--dqm-bg:${p.ground}`, `--dqm-headbg:${p.head}`, `--dqm-row:${p.row}`, `--dqm-row-hover:${p.rowHover}`,
    `--dqm-ph:${p.ph}`, `--dqm-field:${p.field}`, `--dqm-dim:${p.dim}`, `--dqm-frameline:${p.line}`,
    `--dqm-acc:${p.accent}`, `--dqm-acc2:${p.head}`, `--dqm-bar1:${p.ph}`, `--dqm-bar2:${p.ground}`,
    `--dqm-gold1:${p.gold1}`, `--dqm-gold2:${p.gold2}`,
    `--dqm-line:${rgba(p.accent, 0.22)}`, `--dqm-line2:${rgba(p.accent, 0.45)}`,
    `--lp-frame:${p.svg.frame}`, `--lp-btn:${p.svg.button}`, `--lp-btn-on:${p.svg.buttonOn}`, `--lp-divider:${p.svg.divider}`
  ].join(";");
}

/** Farbwelt direkt auf ein Element (z. B. das Anwendungsfenster) setzen. */
export function applyPalette(el, ground, accent) {
  if (!el?.style) return;
  for (const decl of paletteVars(ground, accent).split(";")) {
    const i = decl.indexOf(":");
    el.style.setProperty(decl.slice(0, i), decl.slice(i + 1));
  }
}
