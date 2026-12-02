/**
 * Sortiment auswürfeln: Waren aus den Kompendien nach Theme (Warengruppen, feste Waren, Ausschlüsse)
 * und Ortsgröße (Anzahl der Posten, höchste Seltenheit, Preisgrenze).
 *
 * Die Auswahl selbst (pickAssortment, mergeAssortment) ist rein und ohne Foundry testbar.
 * Kandidaten sind schlanke Objekte: { uuid, name, img, group, price (gp), rarity }.
 */
import { MODULE_ID, GOODS_ID, GOODS_TYPES, QUALITIES } from "./constants.mjs";
import { resolveTheme, getStore } from "./registry.mjs";
import { loadItem, randomId } from "./data.mjs";

/** Warengruppen in Anzeige-Reihenfolge. Zuordnung siehe stockGroup(). */
export const STOCK_GROUPS = ["potion", "poison", "scroll", "ammo", "food", "gear", "container", "clothing",
  "simpleWeapon", "martialWeapon", "rangedWeapon", "armor", "shield",
  "artisanTool", "kit", "instrument", "gaming", "gem", "art", "tradeGood", "wand", "wondrous"];

export const SETTLEMENTS = ["village", "town", "city"];

/** Startwerte je Ortsgröße: Anzahl verschiedener Waren, höchste Seltenheit, teuerste Ware in gp. */
export const DEFAULT_SETTLEMENTS = {
  village: { min: 4, max: 7, rarity: "common", price: 50, qmin: "poor", qmax: "modest" },
  town: { min: 7, max: 11, rarity: "uncommon", price: 500, qmin: "poor", qmax: "comfortable" },
  city: { min: 10, max: 16, rarity: "rare", price: 5000, qmin: "modest", qmax: "aristocratic" }
};

/** Rang einer Qualitätsstufe von Impcraft · Waren (poor = 0 … aristocratic = 4), unbekannt = -1. */
export const qualityRank = q => QUALITIES.indexOf(q);

/** Qualitätsspanne: am Händler gesetzt, sonst aus der Ortsgröße; vertauschte Grenzen werden sortiert. */
export function qualityRange(merchantQuality, profile) {
  const pick = (v, d) => (qualityRank(v) >= 0 ? v : (qualityRank(d) >= 0 ? d : null));
  let min = pick(merchantQuality?.min, profile?.qmin) ?? QUALITIES[0];
  let max = pick(merchantQuality?.max, profile?.qmax) ?? QUALITIES.at(-1);
  if (qualityRank(min) > qualityRank(max)) [min, max] = [max, min];
  return { min, max };
}

export const RARITIES = ["common", "uncommon", "rare", "veryRare", "legendary", "artifact"];
const RANK = { "": 0, common: 1, uncommon: 2, rare: 3, veryRare: 4, legendary: 5, artifact: 6 };
export const rarityRank = r => RANK[r ?? ""] ?? 9;

const CONVERSION = { pp: 0.1, gp: 1, ep: 2, sp: 10, cp: 100 };

const props = sys => (sys?.properties instanceof Set ? [...sys.properties] : (sys?.properties ?? []));
export const isMagicEntry = e => !!e.system?.rarity || props(e.system).includes("mgc");

/** Warengruppe eines (Index-)Items oder null, wenn es nie ins Sortiment kommt. */
export function stockGroup(e) {
  const s = e.system ?? {};
  const sub = s.type?.value ?? "";
  const magic = isMagicEntry(e);
  switch (e.type) {
    case "consumable":
      if (["potion", "poison", "scroll", "ammo", "food"].includes(sub)) return sub;
      if (["wand", "rod"].includes(sub)) return "wand";
      return magic ? "wondrous" : "gear";
    case "weapon":
      if (sub === "simpleM") return "simpleWeapon";
      if (sub === "martialM") return "martialWeapon";
      if (sub === "simpleR" || sub === "martialR") return "rangedWeapon";
      return null;   // natürliche, improvisierte, Belagerungswaffen, magische Vorlagen ohne Grundwaffe
    case "equipment":
      if (["light", "medium", "heavy"].includes(sub)) return "armor";
      if (sub === "shield") return "shield";
      if (sub === "clothing") return "clothing";
      if (["wand", "rod"].includes(sub)) return "wand";
      if (["wondrous", "ring"].includes(sub)) return "wondrous";
      if (sub === "trinket") return magic ? "wondrous" : "gear";
      if (!sub) return magic ? null : "gear";   // magische Rüstungsvorlagen ohne Grundrüstung nicht
      return null;
    case "tool":
      return sub === "art" ? "artisanTool" : sub === "music" ? "instrument" : sub === "game" ? "gaming" : "kit";
    case "container":
      return magic ? "wondrous" : "container";
    case "loot":
      if (sub === "gem") return "gem";
      if (sub === "art") return "art";
      if (["trade", "material", "treasure"].includes(sub)) return "tradeGood";
      if (["junk", "resource"].includes(sub)) return null;   // Ressourcen sind in manchen Büchern Dienste (Kutsche, Schlitten)
      return magic ? "wondrous" : "gear";
    default:
      return null;
  }
}

/** Preis in gp aus system.price. */
export function priceGp(e, conversion = null) {
  const p = e.system?.price;
  const v = Number(p?.value) || 0;
  if (!v) return 0;
  const conv = conversion?.[p.denomination]?.conversion ?? CONVERSION[p.denomination] ?? 1;
  return v / conv;
}

export function toCandidate(e, uuid = e.uuid) {
  return { uuid, name: e.name, img: e.img, group: stockGroup(e), price: priceGp(e, globalThis.CONFIG?.DND5E?.currencies), rarity: e.system?.rarity || "" };
}

/** Profil einer Ortsgröße (Startwerte plus Anpassungen aus der Vorlagen-Verwaltung). */
export function settlementProfile(key, overrides = {}) {
  const base = DEFAULT_SETTLEMENTS[key];
  if (!base) return null;
  const o = overrides?.[key] ?? {};
  const num = (v, d, lo = 0) => (Number.isFinite(Number(v)) && v !== "" && v !== null ? Math.max(lo, Number(v)) : d);
  const min = num(o.min, base.min, 1);
  const q = (v, d) => (qualityRank(v) >= 0 ? v : d);
  return {
    key,
    min,
    max: Math.max(min, num(o.max, base.max, 1)),
    rarity: RANK[o.rarity] !== undefined && o.rarity ? o.rarity : base.rarity,
    price: num(o.price, base.price, 0),
    qmin: q(o.qmin, base.qmin),
    qmax: q(o.qmax, base.qmax)
  };
}

const randInt = (lo, hi, rng) => lo + Math.floor(rng() * (hi - lo + 1));
const WEIGHT = { "": 6, common: 3, uncommon: 1, rare: 0.3 };

/**
 * Vergleichsschlüssel für Namen, damit dieselbe Ware aus verschiedenen Büchern nur einmal kommt:
 * „Spell Scroll, 1st Level“ = „Spell Scroll Level 1“, „Poison, Basic“ = „Basic Poison“.
 */
export function nameKey(name) {
  return String(name ?? "").toLowerCase().replace(/\((\d+)\s*(st|nd|rd|th)\)/g, "$1").replace(/(\d+)(st|nd|rd|th)\b/g, "$1")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/).filter(Boolean).sort().join(" ");
}

function takeWeighted(list, rng) {
  const total = list.reduce((s, c) => s + (WEIGHT[c.rarity] ?? 0.5), 0);
  let r = rng() * total;
  for (let i = 0; i < list.length; i++) {
    r -= WEIGHT[list[i].rarity] ?? 0.5;
    if (r <= 0 || i === list.length - 1) return list.splice(i, 1)[0];
  }
  return null;
}

/** Menge je Ware: billiges in größeren Mengen, Magisches meist einzeln. */
export function rollQty(c, rng = Math.random) {
  if (c.rarity) return c.rarity === "common" && c.price <= 100 ? randInt(1, 3, rng) : 1;
  if (c.price <= 1) return randInt(3, 8, rng);
  if (c.price <= 10) return randInt(2, 4, rng);
  if (c.price <= 100) return randInt(1, 2, rng);
  return 1;
}

/**
 * Waren auswählen. Feste Waren kommen immer dazu, sofern sie Preis- und Seltenheitsgrenze einhalten.
 * Die übrigen Plätze werden reihum aus den Warengruppen gezogen, damit kleine Gruppen nicht untergehen;
 * Seltenes wird seltener gezogen.
 */
export function pickAssortment(cands, { groups = [], include = [], exclude = [], quality = null } = {}, profile, rng = Math.random) {
  const ex = new Set(exclude);
  const qLo = quality ? qualityRank(quality.min) : -1;
  const qHi = quality ? qualityRank(quality.max) : 99;
  const qOk = c => !c.quality || qualityRank(c.quality) < 0 || (qualityRank(c.quality) >= qLo && qualityRank(c.quality) <= qHi);
  const ok = c => c && !c.commission && c.price > 0 && c.price <= profile.price && rarityRank(c.rarity) <= rarityRank(profile.rarity)
    && qOk(c) && !ex.has(c.uuid) && !ex.has(`name:${nameKey(c.name)}`);
  const inc = new Set(include);
  const out = [];
  const names = new Set();
  for (const c of cands) if (inc.has(c.uuid) && ok(c) && !names.has(nameKey(c.name))) { out.push(c); names.add(nameKey(c.name)); }
  const byGroup = new Map();
  for (const c of cands) {
    if (!ok(c) || names.has(nameKey(c.name)) || inc.has(c.uuid) || !groups.includes(c.group)) continue;
    if (!byGroup.has(c.group)) byGroup.set(c.group, []);
    byGroup.get(c.group).push(c);
  }
  const target = Math.max(out.length, randInt(profile.min, profile.max, rng));
  const keys = [...byGroup.keys()];
  for (let i = keys.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [keys[i], keys[j]] = [keys[j], keys[i]]; }
  let i = 0;
  while (out.length < target && keys.length) {
    const k = keys[i % keys.length];
    const list = byGroup.get(k);
    const c = takeWeighted(list, rng);
    if (c && !names.has(nameKey(c.name))) { out.push(c); names.add(nameKey(c.name)); }
    if (!list.length) { keys.splice(i % keys.length, 1); continue; }
    i++;
  }
  return out.map(c => ({ ...c, qty: rollQty(c, rng) }));
}

/**
 * Gewürfelte Waren ins Lager übernehmen.
 * replace: alles außer unbegrenzten und gesperrten Posten fliegt raus.
 * fill: vorhandene Posten werden bis zur gewürfelten Menge aufgefüllt, neue nur bis zur Zielzahl ergänzt.
 */
export function mergeAssortment(stock, picked, { mode = "replace", makeId = () => Math.random().toString(36).slice(2, 12) } = {}) {
  let next = mode === "replace" ? stock.filter(e => e.infinite || e.locked).map(e => ({ ...e })) : stock.map(e => ({ ...e }));
  const added = [];
  const target = picked.length;
  for (const p of picked) {
    const e = next.find(x => x.uuid === p.uuid);
    if (e) {
      if (e.infinite) continue;
      const before = Number(e.qty) || 0;
      if (p.qty > before) { e.qty = p.qty; added.push([p.name, p.qty - before]); }
      continue;
    }
    if (mode === "fill" && next.length >= target) continue;
    next.push({ id: makeId(), uuid: p.uuid, qty: p.qty, infinite: false, hidden: false });
    added.push([p.name, p.qty]);
  }
  return { stock: next, added };
}

/* ------------------------------------------------------------------ */
/*  Foundry-Teil: Kandidaten aus den Kompendien                         */
/* ------------------------------------------------------------------ */

const indexCache = new Map();
const INDEX_FIELDS = ["system.type", "system.price", "system.rarity", "system.properties", "type", "img"];
const LEGACY_PACKS = ["dnd5e.items", "dnd5e.tradegoods"];

/** Item-Kompendien in Suchreihenfolge: bei gleichem Namen gewinnt das erste (neuere Regeln vor dem alten SRD). */
export function stockPackIds(selected = []) {
  const all = stockPackChoices().map(p => p.id);
  const ids = selected?.length ? selected.filter(id => all.includes(id)) : all;
  const rank = id => (LEGACY_PACKS.includes(id) ? 2 : id.startsWith("dnd5e.") ? 1 : 0);
  return [...ids].sort((a, b) => rank(a) - rank(b));
}

const PHYSICAL = ["weapon", "equipment", "consumable", "tool", "loot", "container"];

/** Item-Kompendien mit Waren (ohne reine Klassen-, Zauber- oder Hintergrund-Kompendien) für die Auswahl. */
export function stockPackChoices() {
  // mindestens die Hälfte Waren – sonst sind es Klassen-, Zauber- oder Monster-Kompendien mit einzelnen Items
  const isWares = p => { const v = [...(p.index?.values?.() ?? [])]; return v.length > 0 && v.filter(e => PHYSICAL.includes(e.type)).length * 2 >= v.length; };
  // Impcraft · Waren nie über die allgemeinen Warengruppen – nur über den Händlertyp des Themes (sonst DE und EN doppelt)
  return game.packs.filter(p => p.documentName === "Item" && !p.collection.startsWith(`${GOODS_ID}.`) && isWares(p))
    .map(p => ({ id: p.collection, label: `${p.metadata.label} (${p.metadata.packageName ?? p.metadata.package ?? ""})` }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export async function stockCandidates(packIds) {
  const out = new Map();
  for (const id of packIds) {
    const pack = game.packs.get(id);
    if (!pack) continue;
    let idx = indexCache.get(id);
    if (!idx) {
      try { idx = await pack.getIndex({ fields: INDEX_FIELDS }); } catch (err) { console.warn(`${MODULE_ID} | Index fehlt: ${id}`, err); continue; }
      indexCache.set(id, idx);
    }
    for (const e of idx) {
      const key = nameKey(e.name);
      if (out.has(key) || !stockGroup(e)) continue;
      out.set(key, toCandidate(e, e.uuid ?? `Compendium.${id}.Item.${e._id}`));
    }
  }
  return [...out.values()];
}

export function clearStockCache() { indexCache.clear(); goodsCache.clear(); }

/* ------------------------------------------------------------------ */
/*  Impcraft · Waren (optional)                                         */
/* ------------------------------------------------------------------ */

export const goodsActive = () => !!game.modules?.get?.(GOODS_ID)?.active;

/** Sprache der Waren: Einstellung de/en, bei „auto“ die Sprache der Welt. */
export function goodsLang() {
  const set = game.settings.get(MODULE_ID, "goodsLanguage");
  if (set === "de" || set === "en") return set;
  return game.i18n.lang === "de" ? "de" : "en";
}

export function goodsPack(type, lang = goodsLang()) {
  if (!goodsActive() || !GOODS_TYPES.includes(type)) return null;
  return game.packs.get(`${GOODS_ID}.${type}-${lang}`) ?? null;
}

const goodsCache = new Map();
const GOODS_FIELDS = [...INDEX_FIELDS, "folder", `flags.${GOODS_ID}`];

/**
 * Waren eines Händlertyps als Kandidaten: Gruppe „goods:<Ordner>“, Qualität, Auftragsarbeit.
 * Ordnernamen kommen aus dem Kompendium (in der Sprache des Packs).
 */
export async function goodsCandidates(type, lang = goodsLang()) {
  const pack = goodsPack(type, lang);
  if (!pack) return [];
  let list = goodsCache.get(pack.collection);
  if (!list) {
    let idx;
    try { idx = await pack.getIndex({ fields: GOODS_FIELDS }); } catch (err) { console.warn(`${MODULE_ID} | Index fehlt: ${pack.collection}`, err); return []; }
    list = [...idx].map(e => {
      const f = e.flags?.[GOODS_ID] ?? {};
      return { ...toCandidate(e, e.uuid ?? `Compendium.${pack.collection}.Item.${e._id}`), group: `goods:${f.category ?? "misc"}`,
        category: f.category ?? "misc", quality: f.quality ?? "", commission: !!f.commission, key: f.key ?? null };
    });
    goodsCache.set(pack.collection, list);
  }
  return list;
}

/** Ordner eines Händlertyps: [{ key, name }] in der Reihenfolge des Kompendiums. */
export async function goodsCategories(type, lang = goodsLang()) {
  const pack = goodsPack(type, lang);
  if (!pack) return [];
  const cands = await goodsCandidates(type, lang);
  const folderOf = new Map();
  for (const e of pack.index.values()) folderOf.set(e._id, e.folder);
  const out = new Map();
  for (const c of cands) {
    if (out.has(c.category)) continue;
    const id = String(c.uuid).split(".").pop();
    const folder = pack.folders?.get?.(folderOf.get(id));
    out.set(c.category, { key: c.category, name: folder?.name ?? c.category, sort: folder?.sort ?? 0 });
  }
  return [...out.values()].sort((a, b) => a.sort - b.sort).map(({ key, name }) => ({ key, name }));
}

/** Auftragsarbeiten (commission) eines Händlertyps, z. B. die Schmiedewaren. */
export async function goodsCommissions(type, lang = goodsLang()) {
  return (await goodsCandidates(type, lang)).filter(c => c.commission);
}

/**
 * Sortiment eines Händlers würfeln (ändert merchant.stock, speichert nicht).
 * Gibt { added: [[Name, Menge]], picked } zurück oder null ohne gültige Ortsgröße.
 */
export async function rollAssortment(merchant, { settlement = merchant.settlement, mode = "replace", store = getStore() } = {}) {
  const profile = settlementProfile(settlement, store.stock?.settlements);
  if (!profile) return null;
  const rules = resolveTheme(merchant.theme ?? "general", store)?.stock ?? { groups: [], include: [], exclude: [] };
  const cands = await stockCandidates(stockPackIds(store.stock?.packs));
  // feste Waren können aus Kompendien stammen, die nicht durchsucht werden
  for (const uuid of rules.include) {
    if (cands.some(c => c.uuid === uuid)) continue;
    const doc = await loadItem(uuid);
    if (doc) { const c = toCandidate(doc, uuid); cands.unshift(c); }
  }
  // ausgeschlossene Waren auch dann, wenn dieselbe Ware aus einem anderen Kompendium kommt
  const exclude = [...rules.exclude];
  for (const uuid of rules.exclude) { const doc = await loadItem(uuid); if (doc) exclude.push(`name:${nameKey(doc.name)}`); }
  // Impcraft · Waren: Ordner des Händlertyps als eigene Warengruppen, nur in einer Sprache
  const groups = [...rules.groups];
  if (rules.goods?.type) {
    const goods = await goodsCandidates(rules.goods.type);
    const allowed = rules.goods.categories ? new Set(rules.goods.categories) : null;
    for (const c of goods) {
      if (allowed && !allowed.has(c.category)) continue;
      cands.push(c);
      if (!groups.includes(c.group)) groups.push(c.group);
    }
  }
  const quality = qualityRange(merchant.quality, profile);
  const picked = pickAssortment(cands, { ...rules, groups, exclude, quality }, profile);
  const { stock, added } = mergeAssortment(merchant.stock ?? [], picked, { mode, makeId: randomId });
  merchant.stock = stock;
  merchant.settlement = settlement;
  return { added, picked };
}
