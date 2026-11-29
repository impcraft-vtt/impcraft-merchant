import { MODULE_ID, FLAG, defaultMerchant } from "./constants.mjs";
import { resolveTheme } from "./registry.mjs";

/* ------------------------------------------------------------------ */
/*  Lokalisierung                                                       */
/* ------------------------------------------------------------------ */

export function t(key, data) {
  const k = `DQM.${key}`;
  return data ? game.i18n.format(k, data) : game.i18n.localize(k);
}

/** Zufällige Zeile aus einem "a|b|c"-Sprachschlüssel. */
export function tPick(key, data) {
  const parts = t(key, data).split("|").map(s => s.trim()).filter(Boolean);
  return parts[Math.floor(Math.random() * parts.length)] ?? "";
}

export function esc(s) {
  return foundry.utils.escapeHTML(String(s ?? ""));
}

/* ------------------------------------------------------------------ */
/*  Händlerdaten                                                        */
/* ------------------------------------------------------------------ */

export function isMerchant(actor) {
  return !!actor?.getFlag?.(MODULE_ID, FLAG)?.enabled;
}

export function getMerchant(actor) {
  const raw = actor?.getFlag?.(MODULE_ID, FLAG) ?? {};
  return foundry.utils.mergeObject(defaultMerchant(), foundry.utils.deepClone(raw), { inplace: false, insertKeys: true, insertValues: true });
}

export async function setMerchant(actor, data) {
  // Arrays (Lager, Aufträge, Log) werden beim Update komplett ersetzt.
  return actor.update({ [`flags.${MODULE_ID}.${FLAG}`]: data });
}

/** Theme eines Händlers inklusive eigener Anpassungen aus der Vorlagen-Verwaltung. */
export function themeOf(merchant) {
  return resolveTheme(merchant?.theme ?? "general");
}

/* ------------------------------------------------------------------ */
/*  Währung (intern in Kupfer)                                          */
/* ------------------------------------------------------------------ */

/** Kupferwert pro Münze, abgeleitet aus CONFIG.DND5E.currencies (gp = 1). */
export function coinValues() {
  const out = {};
  for (const [k, c] of Object.entries(CONFIG.DND5E.currencies)) out[k] = Math.round(100 / c.conversion);
  return out;
}

export function walletCp(currency) {
  const v = coinValues();
  return Object.entries(v).reduce((sum, [k, cp]) => sum + (Number(currency?.[k]) || 0) * cp, 0);
}

/** Betrag in Kupfer greedy auf gp/sp/cp verteilen (keine pp/ep als Wechselgeld). */
export function splitChange(cp) {
  const v = coinValues();
  const out = {};
  let rest = Math.max(0, Math.round(cp));
  for (const k of ["gp", "sp", "cp"]) {
    if (!v[k]) continue;
    out[k] = Math.floor(rest / v[k]);
    rest -= out[k] * v[k];
  }
  return out;
}

/**
 * Bezahlen: zuerst kleine Münzen, dann größere anbrechen, Wechselgeld in gp/sp/cp.
 * Gibt die neue Münzverteilung zurück oder null, wenn das Geld nicht reicht.
 */
export function payFrom(currency, costCp) {
  const v = coinValues();
  const have = {};
  for (const k of Object.keys(v)) have[k] = Number(currency?.[k]) || 0;
  if (walletCp(have) < costCp) return null;
  const order = Object.keys(v).sort((a, b) => v[a] - v[b]);
  let remaining = Math.round(costCp);
  for (const k of order) {
    const use = Math.min(have[k], Math.floor(remaining / v[k]));
    have[k] -= use;
    remaining -= use * v[k];
  }
  while (remaining > 0) {
    const k = order.find(d => have[d] > 0);
    if (!k) return null;
    have[k] -= 1;
    remaining -= v[k];
  }
  if (remaining < 0) {
    const change = splitChange(-remaining);
    for (const [k, n] of Object.entries(change)) have[k] = (have[k] || 0) + n;
  }
  return have;
}

export function addTo(currency, cp) {
  const out = { ...currency };
  for (const [k, n] of Object.entries(splitChange(cp))) out[k] = (Number(out[k]) || 0) + n;
  return out;
}

/** "1 GM 3 SM 5 KM" mit den Abkürzungen des Systems. */
export function fmtCp(cp) {
  const parts = [];
  for (const [k, n] of Object.entries(splitChange(cp))) {
    if (!n) continue;
    const abbr = game.i18n.localize(CONFIG.DND5E.currencies[k]?.abbreviation ?? k);
    parts.push(`${n.toLocaleString(game.i18n.lang)} ${abbr}`);
  }
  if (!parts.length) parts.push(`0 ${game.i18n.localize(CONFIG.DND5E.currencies.cp?.abbreviation ?? "cp")}`);
  return parts.join(" ");
}

/** Wie fmtCp, aber mit Münz-Icons des Systems (wie im Charakterbogen). */
export function fmtCpHtml(cp) {
  const parts = [];
  for (const [k, n] of Object.entries(splitChange(cp))) {
    if (!n) continue;
    const icon = CONFIG.DND5E.currencies[k]?.icon;
    const abbr = game.i18n.localize(CONFIG.DND5E.currencies[k]?.abbreviation ?? k);
    parts.push(`<span class="dqm-money">${n.toLocaleString(game.i18n.lang)}${icon ? `<img src="${icon}" alt="${esc(abbr)}" data-tooltip="${esc(abbr)}">` : ` ${esc(abbr)}`}</span>`);
  }
  if (!parts.length) {
    const icon = CONFIG.DND5E.currencies.cp?.icon;
    parts.push(`<span class="dqm-money">0${icon ? `<img src="${icon}" alt="">` : ""}</span>`);
  }
  return `<span class="dqm-moneys">${parts.join("")}</span>`;
}

export function currencyIcon(k = "gp") {
  return CONFIG.DND5E.currencies[k]?.icon ?? "";
}

/* ------------------------------------------------------------------ */
/*  Items                                                               */
/* ------------------------------------------------------------------ */

const itemCache = new Map();

export async function loadItem(uuid) {
  if (!uuid) return null;
  if (itemCache.has(uuid)) return itemCache.get(uuid);
  let doc = null;
  try { doc = await fromUuid(uuid); } catch (err) { console.warn(`${MODULE_ID} | Item nicht gefunden: ${uuid}`, err); }
  if (doc?.documentName !== "Item") doc = null;
  itemCache.set(uuid, doc);
  return doc;
}

export function clearItemCache() { itemCache.clear(); }

/** Item eines Lagerpostens: Kompendium-UUID oder gespeicherte Itemdaten (angekaufte Eigenkreationen). */
export async function stockItem(entry) {
  if (entry.uuid) return loadItem(entry.uuid);
  if (entry.data) {
    const key = `data:${entry.id}`;
    if (itemCache.has(key)) return itemCache.get(key);
    const doc = new CONFIG.Item.documentClass(foundry.utils.deepClone(entry.data));
    itemCache.set(key, doc);
    return doc;
  }
  return null;
}

export function itemCategory(item) {
  const s = item.system ?? {};
  const sub = s.type?.value;
  switch (item.type) {
    case "weapon": return "weapon";
    case "equipment": return ((sub in (CONFIG.DND5E.armorTypes ?? {})) || sub === "shield") ? "armor" : "gear";
    case "consumable": return sub === "potion" ? "potion" : sub === "scroll" ? "scroll" : "consumable";
    case "tool": return "tool";
    case "loot": return ["gem", "art", "treasure"].includes(sub) ? "treasure" : "loot";
    default: return "gear";
  }
}

/** Verkäuflich ist nur, was ein physisches Item mit Preis ist; natürliche Waffen (Waffenloser Schlag) nie. */
export function isSellable(item) {
  if (!["weapon", "equipment", "consumable", "tool", "loot", "container"].includes(item.type)) return false;
  if (item.type === "weapon" && item.system?.type?.value === "natural") return false;
  return itemBaseCp(item) > 0;
}

/** Grundpreis eines Items in Kupfer (pro Item bzw. pro Bündel). */
export function itemBaseCp(item) {
  const p = item.system?.price;
  if (!p?.value) return 0;
  const gp = p.value / (CONFIG.DND5E.currencies[p.denomination]?.conversion ?? 1);
  return Math.round(gp * 100);
}

/** Bündelgröße laut Kompendium-Quelle (z. B. 20 bei Pfeilen), sonst 1. */
export async function bundleSize(item) {
  const src = item?._stats?.compendiumSource;
  if (!src) return 1;
  const doc = await loadItem(src);
  const n = Number(doc?.system?.quantity) || 1;
  return n > 1 ? n : 1;
}

export function itemRarity(item) {
  const r = item.system?.rarity || "";
  return { key: r || "common", label: r ? (CONFIG.DND5E.itemRarity?.[r] ?? r) : (CONFIG.DND5E.itemRarity?.common ?? "") };
}

export function itemWeight(item) {
  const w = item.system?.weight;
  if (!w?.value) return "";
  const unit = CONFIG.DND5E.weightUnits?.[w.units]?.abbreviation;
  return `${Number(w.value).toLocaleString(game.i18n.lang)}${unit ? " " + game.i18n.localize(unit) : ""}`;
}

export function displayName(item) {
  if (item.system?.identified === false) return item.system.unidentified?.name || t("Sell.Unidentified");
  return item.name;
}

/* ------------------------------------------------------------------ */
/*  Preise                                                              */
/* ------------------------------------------------------------------ */

/** Feilsch-Ergebnisse als Liste (ältere Versionen speicherten ein Objekt nach Akteurs-ID). */
export function haggleList(merchant) {
  const h = merchant.haggle;
  if (Array.isArray(h)) return h;
  return Object.entries(h ?? {}).map(([actorId, v]) => ({ actorId, ...v }));
}

export function haggleFor(merchant, actorId) {
  const h = haggleList(merchant).find(x => x.actorId === actorId);
  return h && h.day === dayIndex() ? h : null;
}

export function priceFactor(merchant, actorId) {
  const h = haggleFor(merchant, actorId);
  return (Number(merchant.priceFactor) || 1) * (1 + (h?.mod ?? 0));
}

export function unitPriceCp(item, merchant, actorId) {
  return Math.round(itemBaseCp(item) * priceFactor(merchant, actorId));
}

export function spellPrices() {
  return String(game.settings.get(MODULE_ID, "spellPrices") ?? "")
    .split(/[,;]/).map(s => Number(s.trim())).map(n => (Number.isFinite(n) ? n : 0));
}

export function servicePriceCp(service, merchant, actorId, item = null) {
  let gp = Number(service.price) || 0;
  if (service.kind === "spell") gp = spellPrices()[service.level ?? 0] ?? 0;
  if (service.effect === "giveItem" && item) gp = (itemBaseCp(item) / 100) * (service.discount ?? 0.8);
  return Math.round(gp * 100 * priceFactor(merchant, actorId));
}

/* ------------------------------------------------------------------ */
/*  Zeit                                                                */
/* ------------------------------------------------------------------ */

function calendarUnits() {
  const d = game.time?.calendar?.days ?? {};
  const spm = d.secondsPerMinute ?? 60, mph = d.minutesPerHour ?? 60, hpd = d.hoursPerDay ?? 24;
  return { secPerHour: spm * mph, secPerDay: spm * mph * hpd };
}

export function dayIndex(worldTime = game.time.worldTime) {
  return Math.floor(worldTime / calendarUnits().secPerDay);
}

export function currentHour(worldTime = game.time.worldTime) {
  const { secPerHour, secPerDay } = calendarUnits();
  return Math.floor((((worldTime % secPerDay) + secPerDay) % secPerDay) / secPerHour);
}

/** Öffnungs-Einstellungen; liest auch das v0.4-Format (openMode "auto" | "open" | "closed"). */
export function openSettings(merchant) {
  const mode = merchant.openMode === "closed" ? "closed" : "open";
  const auto = merchant.autoHours ?? (merchant.openMode !== "open");
  return { mode, auto, byClock: auto && !!game.settings.get(MODULE_ID, "respectHours") };
}

/** Text für das Schild am Eingang, wenn der Laden für Spieler zu ist (sonst null). */
export function closedSign(merchant) {
  const { mode } = openSettings(merchant);
  if (mode === "closed") return { manual: true, text: merchant.closedSign?.trim() || t("Closed.DefaultSign") };
  if (!isOpen(merchant)) return { manual: false, text: t("Closed.HoursSign", { open: merchant.hours.open, close: merchant.hours.close }) };
  return null;
}

export function isOpen(merchant) {
  const { mode, byClock } = openSettings(merchant);
  if (mode === "closed") return false;
  if (!byClock) return true;
  const h = currentHour(), { open, close } = merchant.hours ?? {};
  if (open === close) return true;
  return open < close ? (h >= open && h < close) : (h >= open || h < close);
}

/* ------------------------------------------------------------------ */
/*  Käufer & Reichweite                                                 */
/* ------------------------------------------------------------------ */

/** Akteur, mit dem der aktuelle Benutzer einkauft. */
export function buyerActor() {
  const controlled = canvas?.tokens?.controlled?.map(t => t.actor).find(a => a?.isOwner && a.type === "character");
  if (game.user.isGM) return controlled ?? null;
  return game.user.character ?? controlled ?? null;
}

/** Abstand zweier Token-Dokumente in Feldern (Kante zu Kante, 1 = direkt daneben). */
export function tokenDistance(a, b) {
  const size = a.parent?.grid?.size ?? canvas.grid.size;
  // V14 animiert Bewegungen: doc.x hinkt bis zum Ende der Animation hinterher,
  // _source enthält schon das Ziel.
  const pos = d => ({ x: d._source?.x ?? d.x, y: d._source?.y ?? d.y });
  const pa = pos(a), pb = pos(b);
  const ax = pa.x + (a.width * size) / 2, ay = pa.y + (a.height * size) / 2;
  const bx = pb.x + (b.width * size) / 2, by = pb.y + (b.height * size) / 2;
  const dx = Math.abs(ax - bx) - ((a.width + b.width) * size) / 2;
  const dy = Math.abs(ay - by) - ((a.height + b.height) * size) / 2;
  return Math.max(0, Math.round(Math.max(dx, dy) / size)) + 1;
}

/** Prüft, ob ein Token des Käufers in Reichweite des Händler-Tokens steht. */
/**
 * Ist der Käufer in Reichweite? Der übergebene Händler-Token ist nur ein Hinweis vom Client.
 * Fehlt er (Laden über „Allen zeigen“ oder per Makro geöffnet), sucht der SL selbst alle Tokens
 * dieses Händlers auf den Szenen, auf denen der Käufer steht. Ohne Händler-Token dort: außer Reichweite.
 */
export function inRange(merchant, merchantToken, buyer, merchantActor = null) {
  if (merchant.ignoreRange) return true;
  const actorId = merchantActor?.id ?? merchantToken?.actorId;
  const isMerchantTok = t => t.actorId === actorId || t.actor?.id === actorId || t === merchantToken;
  const isBuyerTok = t => t.actorId === buyer?.id || t.actor?.id === buyer?.id;
  const scenes = merchantToken?.parent ? [merchantToken.parent] : (game.scenes?.contents ?? []);
  for (const scene of scenes) {
    const mine = scene.tokens?.filter(isBuyerTok) ?? [];
    if (!mine.length) continue;
    const shops = merchantToken?.parent === scene ? [merchantToken] : (scene.tokens?.filter(isMerchantTok) ?? []);
    for (const shop of shops) {
      const range = Number(shop.getFlag?.(MODULE_ID, "range")) || Number(merchant.range) || 1;
      if (mine.some(t => tokenDistance(t, shop) <= range)) return true;
    }
  }
  return false;
}

/* ------------------------------------------------------------------ */
/*  Kleinkram                                                           */
/* ------------------------------------------------------------------ */

export function randomId() { return foundry.utils.randomID(10); }

export function activeGM() { return game.users.activeGM; }
