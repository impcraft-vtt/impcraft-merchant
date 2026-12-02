/**
 * Vorlagen-Verwaltung: Themes, Sprüche, Dienst-Vorlagen und Händler-Vorlagen.
 *
 * Gespeichert wird in der Welt-Einstellung "templates". Eingebaute Themes und Dienste
 * werden dort nur als Abweichung ("Override") abgelegt. So kommen neue Inhalte aus
 * Modul-Updates weiterhin an, und eigene Anpassungen bleiben erhalten.
 *
 * Aufbau der Einstellung:
 * {
 *   version: 1,
 *   themes:   { [key]: { custom?, base?, name?, banner?, accent?, ground?, buy?, services?, stock?, hidden?, lines? } },
 *   (stock = { groups: [], include: [uuid], exclude: [uuid] } fürs Auswürfeln des Sortiments)
 *   (base = Basis-Theme eines eigenen Themes, ground = Grundfarbe, accent = Akzent/Gold)
 *   services: { [key]: { custom?, hidden?, name?, description?, kind?, price?, days?, target?, effect?, icon?, discount? } },
 *   signs:    { mode: "list"|"table", list: [], table: "" },
 *   merchants:{ [id]: { name, data } },
 *   stock:    { packs: [], settlements: { village|town|city: { min?, max?, rarity?, price? } } }
 * }
 * lines: { [slot]: { mode: "list"|"table", list: [], table: "" } }
 */
import { MODULE_ID, THEMES, SERVICE_PRESETS, CATEGORIES } from "./constants.mjs";

export const SETTING = "templates";
export const LINE_SLOTS = ["greetFriendly", "greetIrritated", "greetAngry", "purchase", "sell", "farewell", "haggleGood", "haggleBad"];
export const MOOD_SLOT = { friendly: "greetFriendly", irritated: "greetIrritated", angry: "greetAngry" };
/** Felder, die eine Händler-Vorlage übernimmt (kein Zustand wie Stimmung, Log, Aufträge). */
export const MERCHANT_TEMPLATE_FIELDS = ["theme", "banner", "hours", "openMode", "autoHours", "range", "ignoreRange", "priceFactor",
  "cash", "unlimitedCash", "buy", "buyMagic", "tables", "restock", "stock", "settlement", "services", "spellRestore", "craft"];
const THEME_COLORS = ["accent", "ground"];

const loc = (key, fallback = "") => {
  const k = `DQM.${key}`;
  const s = game.i18n?.localize?.(k);
  return s && s !== k ? s : fallback;
};
const splitLines = s => String(s ?? "").split(/\||\n/).map(x => x.trim()).filter(Boolean);
const clone = o => (typeof structuredClone === "function" ? structuredClone(o) : JSON.parse(JSON.stringify(o)));

/* ------------------------------------------------------------------ */
/*  Speicher                                                            */
/* ------------------------------------------------------------------ */

export function emptyStore() {
  return { version: 1, themes: {}, services: {}, signs: null, merchants: {}, stock: { packs: [], settlements: {} } };
}

/** Aktuelle Vorlagen (immer ein vollständiges Objekt, auch ohne Einstellung). */
export function getStore() {
  let raw;
  try { raw = game.settings.get(MODULE_ID, SETTING); } catch { raw = null; }
  const s = emptyStore();
  if (raw && typeof raw === "object") {
    for (const k of ["themes", "services", "merchants"]) if (raw[k] && typeof raw[k] === "object") s[k] = clone(raw[k]);
    if (raw.signs && typeof raw.signs === "object") s.signs = clone(raw.signs);
    if (raw.stock && typeof raw.stock === "object") s.stock = { packs: Array.isArray(raw.stock.packs) ? [...raw.stock.packs] : [], settlements: clone(raw.stock.settlements ?? {}) };
  }
  return s;
}

export async function saveStore(store) {
  return game.settings.set(MODULE_ID, SETTING, cleanStore(store));
}

/** Leere Overrides entfernen, damit die Einstellung schlank bleibt. */
export function cleanStore(store) {
  const s = clone(store);
  for (const [k, th] of Object.entries(s.themes ?? {})) {
    if (th.lines) for (const [slot, l] of Object.entries(th.lines)) if (!l || (!l.list?.length && !l.table)) delete th.lines[slot];
    if (th.lines && !Object.keys(th.lines).length) delete th.lines;
    if (!th.custom && !Object.keys(th).length) delete s.themes[k];
  }
  for (const [k, sv] of Object.entries(s.services ?? {})) if (!sv.custom && !Object.keys(sv).length) delete s.services[k];
  if (s.signs && !s.signs.list?.length && !s.signs.table) s.signs = null;
  if (s.stock?.settlements) for (const [k, v] of Object.entries(s.stock.settlements)) if (!v || !Object.keys(v).length) delete s.stock.settlements[k];
  s.stock ??= { packs: [], settlements: {} };
  s.version = 1;
  return s;
}

/* ------------------------------------------------------------------ */
/*  Themes                                                              */
/* ------------------------------------------------------------------ */

/** Theme mit allen Overrides; unbekannte Schlüssel fallen auf Gemischtwaren zurück. */
export function resolveTheme(key, store = getStore()) {
  const ov = store.themes[key];
  const builtin = THEMES[key];
  if (!builtin && !ov?.custom) return key === "general" ? null : resolveTheme("general", store);
  const base = builtin ?? THEMES[ov.base] ?? THEMES.general;
  const baseKey = builtin ? key : (THEMES[ov.base] ? ov.base : "general");
  const o = ov ?? {};
  return {
    key,
    custom: !builtin,
    base: baseKey,
    name: o.name || (builtin ? loc(`Theme.${key}.Name`, key) : key),
    banner: o.banner || base.banner,
    accent: o.accent || base.accent, ground: o.ground || base.ground,
    buy: o.buy ? clone(o.buy) : clone(base.buy),
    services: Array.isArray(o.services) ? [...o.services] : [...base.services],
    stock: o.stock ? withGoods(normStock(o.stock), o.stock, base) : builtinStock(base),
    hidden: !!o.hidden,
    changed: !!ov && !!builtin && Object.keys(ov).some(k => k !== "lines")
  };
}

/** Alle Themes in Anzeigereihenfolge: eingebaute, dann eigene (nach Name). */
export function listThemes({ includeHidden = true, store = getStore() } = {}) {
  const out = Object.keys(THEMES).map(k => resolveTheme(k, store));
  const custom = Object.keys(store.themes).filter(k => store.themes[k]?.custom && !THEMES[k]).map(k => resolveTheme(k, store))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [...out, ...custom].filter(th => includeHidden || !th.hidden);
}

export function newThemeKey() {
  return `c-${foundry.utils.randomID(8)}`;
}

/** Override-Objekt aus einem bearbeiteten Theme ableiten (nur Abweichungen für eingebaute). */
export function themeOverride(key, edited, store) {
  const builtin = THEMES[key];
  const prev = store.themes[key] ?? {};
  if (!builtin) return { ...prev, ...edited, custom: true };
  const ov = { ...prev };
  const ref = { name: loc(`Theme.${key}.Name`, key), banner: builtin.banner, ...builtin };
  for (const f of ["name", "banner", ...THEME_COLORS]) {
    if (!(f in edited)) continue;
    if (!edited[f] || edited[f] === ref[f]) delete ov[f]; else ov[f] = edited[f];
  }
  if ("buy" in edited) { if (sameBuy(edited.buy, builtin.buy)) delete ov.buy; else ov.buy = edited.buy; }
  if ("services" in edited) {
    if (JSON.stringify(edited.services) === JSON.stringify(builtin.services)) delete ov.services; else ov.services = edited.services;
  }
  if ("stock" in edited) {
    const st = normStock(edited.stock);
    if (JSON.stringify(st) === JSON.stringify(builtinStock(builtin))) delete ov.stock; else ov.stock = st;
  }
  if ("hidden" in edited) { if (edited.hidden) ov.hidden = true; else delete ov.hidden; }
  return ov;
}

/** Sortiment-Regeln eines eingebauten Themes; feste Waren über die Werkzeug-UUIDs von dnd5e. */
export function builtinStock(theme) {
  const ids = globalThis.CONFIG?.DND5E?.toolIds ?? {};
  const goods = theme?.stock?.goods ? { type: theme.stock.goods, categories: null } : null;
  return { groups: [...(theme?.stock?.groups ?? [])], include: (theme?.stock?.base ?? []).map(k => ids[k]).filter(Boolean), exclude: [], goods };
}

/**
 * goods = { type, categories } – Händlertyp aus Impcraft · Waren; categories null = alle Ordner.
 * Fehlt goods ganz (Anpassungen aus 0.12), gilt der eingebaute Händlertyp weiter.
 */
export function normStock(st) {
  const arr = a => (Array.isArray(a) ? [...new Set(a.filter(x => typeof x === "string" && x))] : []);
  const g = st?.goods;
  const goods = g && typeof g === "object" && typeof g.type === "string" && g.type
    ? { type: g.type, categories: Array.isArray(g.categories) ? arr(g.categories) : null } : null;
  return { groups: arr(st?.groups), include: arr(st?.include), exclude: arr(st?.exclude), goods };
}

function withGoods(st, raw, base) {
  if (!raw || !("goods" in raw)) st.goods = builtinStock(base).goods;
  return st;
}

function sameBuy(a, b) {
  return CATEGORIES.every(c => (a?.[c] ?? null) === (b?.[c] ?? null));
}

/* ------------------------------------------------------------------ */
/*  Sprüche                                                             */
/* ------------------------------------------------------------------ */

/** Mitgelieferte Sprüche eines Slots (eigene Themes erben vom Basis-Theme). */
export function defaultLines(themeKey, slot, store = getStore()) {
  const th = resolveTheme(themeKey, store);
  const k = th?.base ?? "general";
  switch (slot) {
    case "greetFriendly": return splitLines(loc(`Theme.${k}.Greet.friendly`));
    case "greetIrritated": return splitLines(loc(`Theme.${k}.Greet.irritated`));
    case "greetAngry": return splitLines(loc(`Theme.${k}.Greet.angry`));
    case "purchase": return splitLines(loc(`Theme.${k}.Purchase`));
    case "sell": return splitLines(loc("Lines.Default.sell", loc("Chat.SellFlavor")));
    default: return splitLines(loc(`Lines.Default.${slot}`));
  }
}

/** Gespeicherte Einstellung eines Slots oder null (= Standard). */
export function lineSetting(themeKey, slot, store = getStore()) {
  const l = store.themes[themeKey]?.lines?.[slot];
  return l && (l.list?.length || l.table) ? l : null;
}

export function defaultSigns() {
  return ["Sick", "Mourning", "Inventory", "Travel", "Back"].map(k => loc(`Closed.Preset.${k}`)).filter(Boolean);
}

/** Sprüche für das Schild „Geschlossen“ (nur die Liste; Tabellen werden beim Würfeln gezogen). */
export function signList(store = getStore()) {
  return store.signs?.list?.length ? [...store.signs.list] : defaultSigns();
}

/** Platzhalter {owner}, {name}, {item} ersetzen. */
export function fillLine(text, data = {}) {
  return String(text ?? "").replace(/\{(\w+)\}/g, (m, k) => (data[k] !== undefined ? String(data[k]) : m));
}

const pickRandom = arr => arr[Math.floor(Math.random() * arr.length)] ?? "";

/** Text eines Tabellenergebnisses ohne HTML. */
function resultText(r) {
  const raw = r?.description || r?.name || r?.text || "";
  return String(raw).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

async function drawTable(uuid) {
  if (!uuid) return "";
  try {
    const table = await fromUuid(uuid);
    if (!table?.roll) return "";
    const res = await table.roll();
    return resultText(res?.results?.[0]);
  } catch (err) {
    console.warn(`${MODULE_ID} | Tabelle für Sprüche nicht lesbar`, err);
    return "";
  }
}

/** Zufälligen Spruch ziehen: Tabelle (falls gewählt), sonst Liste, sonst Standard. */
export async function pickLine(themeKey, slot, data = {}, store = getStore()) {
  const set = lineSetting(themeKey, slot, store);
  let text = "";
  if (set?.mode === "table" && set.table) text = await drawTable(set.table);
  if (!text && set?.list?.length) text = pickRandom(set.list);
  if (!text) text = pickRandom(defaultLines(themeKey, slot, store));
  return fillLine(text, data);
}

export async function pickSign(store = getStore()) {
  let text = "";
  if (store.signs?.mode === "table" && store.signs.table) text = await drawTable(store.signs.table);
  return text || pickRandom(signList(store));
}

/* ------------------------------------------------------------------ */
/*  Dienst-Vorlagen                                                     */
/* ------------------------------------------------------------------ */

const SERVICE_FIELDS = ["name", "description", "kind", "price", "days", "target", "effect", "icon", "discount"];

export function resolveService(key, store = getStore()) {
  const builtin = SERVICE_PRESETS[key];
  const ov = store.services[key];
  if (!builtin && !ov?.custom) return null;
  const base = builtin ?? { kind: "instant", price: 1, days: 0, target: null, effect: null, icon: "fa-solid fa-handshake" };
  const o = ov ?? {};
  const out = {
    key, custom: !builtin, hidden: !!o.hidden,
    name: o.name || (builtin ? loc(`Service.Preset.${key}.Name`, key) : key),
    description: o.description ?? (builtin ? loc(`Service.Preset.${key}.Desc`) : "")
  };
  for (const f of ["kind", "price", "days", "target", "effect", "icon", "discount"]) out[f] = o[f] !== undefined ? o[f] : base[f];
  out.changed = !!builtin && !!ov && Object.keys(ov).length > 0;
  return out;
}

export function listServices({ includeHidden = true, store = getStore() } = {}) {
  const keys = [...Object.keys(SERVICE_PRESETS), ...Object.keys(store.services).filter(k => store.services[k]?.custom && !SERVICE_PRESETS[k])];
  return keys.map(k => resolveService(k, store)).filter(s => s && (includeHidden || !s.hidden));
}

export function serviceOverride(key, edited, store) {
  const builtin = SERVICE_PRESETS[key];
  const prev = store.services[key] ?? {};
  if (!builtin) return { ...prev, ...edited, custom: true };
  const ref = { name: loc(`Service.Preset.${key}.Name`, key), description: loc(`Service.Preset.${key}.Desc`), ...builtin };
  const ov = { ...prev };
  for (const f of SERVICE_FIELDS) {
    if (!(f in edited)) continue;
    const v = edited[f];
    if (v === (ref[f] ?? null) || (v === "" && f !== "description") || v === undefined) delete ov[f]; else ov[f] = v;
  }
  if ("hidden" in edited) { if (edited.hidden) ov.hidden = true; else delete ov.hidden; }
  return ov;
}

/** Dienst-Eintrag für einen Händler aus einer Vorlage. */
export function serviceFromPreset(key, store = getStore()) {
  const s = resolveService(key, store);
  if (!s) return null;
  const { custom, hidden, changed, key: _k, ...rest } = s; // eslint-disable-line no-unused-vars
  return { id: foundry.utils.randomID(), presetKey: key, ...clone(rest) };
}

/* ------------------------------------------------------------------ */
/*  Händler-Vorlagen                                                    */
/* ------------------------------------------------------------------ */

export function merchantTemplateFrom(merchant) {
  const data = {};
  for (const f of MERCHANT_TEMPLATE_FIELDS) if (merchant[f] !== undefined) data[f] = clone(merchant[f]);
  return data;
}

/** Vorlage auf Händlerdaten anwenden. Dienste bekommen neue IDs, damit sie eindeutig bleiben. */
export function applyMerchantTemplate(merchant, tpl) {
  const out = clone(merchant);
  for (const f of MERCHANT_TEMPLATE_FIELDS) if (tpl?.data?.[f] !== undefined) out[f] = clone(tpl.data[f]);
  out.services = (out.services ?? []).map(s => ({ ...s, id: foundry.utils.randomID() }));
  out.stock = (out.stock ?? []).map(e => ({ ...e, id: foundry.utils.randomID() }));
  return out;
}

export function listMerchantTemplates(store = getStore()) {
  return Object.entries(store.merchants).map(([id, m]) => ({ id, name: m?.name || id, data: m?.data ?? {} }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/* ------------------------------------------------------------------ */
/*  Export / Import                                                     */
/* ------------------------------------------------------------------ */

export function exportStore(store = getStore()) {
  return JSON.stringify({ module: MODULE_ID, exported: new Date().toISOString(), ...cleanStore(store) }, null, 2);
}

/**
 * Import zusammenführen (merge) oder ersetzen (replace).
 * Gibt die neue Vorlagen-Sammlung zurück; wirft bei ungültigem Inhalt.
 */
export function importStore(json, mode = "merge", store = getStore()) {
  const data = typeof json === "string" ? JSON.parse(json) : json;
  if (!data || typeof data !== "object" || (data.module && data.module !== MODULE_ID)) throw new Error("invalid");
  const incoming = emptyStore();
  for (const k of ["themes", "services", "merchants"]) if (data[k] && typeof data[k] === "object") incoming[k] = data[k];
  if (data.signs && typeof data.signs === "object") incoming.signs = data.signs;
  const hasStock = data.stock && typeof data.stock === "object";
  if (hasStock) incoming.stock = { packs: Array.isArray(data.stock.packs) ? data.stock.packs : [], settlements: data.stock.settlements ?? {} };
  if (mode === "replace") return cleanStore(incoming);
  const out = clone(store);
  for (const k of ["themes", "services", "merchants"]) out[k] = { ...out[k], ...incoming[k] };
  if (incoming.signs) out.signs = incoming.signs;
  if (hasStock) out.stock = incoming.stock;
  return cleanStore(out);
}

/** Ordner für eigene Banner im Weltordner (wird bei Bedarf angelegt). */
export async function bannerFolder() {
  const path = `worlds/${game.world.id}/${MODULE_ID}`;
  const FP = foundry.applications.apps.FilePicker.implementation;
  try { await FP.browse("data", path); } catch {
    try { await FP.createDirectory("data", path); } catch (err) { console.warn(`${MODULE_ID} | Bannerordner nicht anlegbar`, err); return ""; }
  }
  return path;
}
