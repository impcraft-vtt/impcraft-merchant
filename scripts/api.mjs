/**
 * Öffentliche Schnittstelle für andere Module (z. B. impcraft-nscgenerator).
 * game.modules.get("impcraft-merchant").api – rein additiv, apiVersion 1.
 */
import { CATEGORIES, GOODS_ID, GOODS_COMMISSION_TYPES } from "./constants.mjs";
import { getMerchant, setMerchant } from "./data.mjs";
import {
  listThemes as registryThemes, resolveTheme, resolveService, serviceFromPreset,
  listMerchantTemplates as registryTemplates, applyMerchantTemplate
} from "./registry.mjs";
import { restock } from "./transactions.mjs";
import { rollAssortment, SETTLEMENTS } from "./stock.mjs";

const loc = k => game.i18n?.localize?.(`DQM.${k}`) ?? k;

export const API_VERSION = 1;

/** Sichtbare Themes (eigene eingeschlossen, ausgeblendete nicht). */
export function listThemes() {
  return registryThemes({ includeHidden: false }).map(th => ({
    key: th.key,
    name: th.name,
    ground: th.ground,
    accent: th.accent,
    banner: th.banner || null,   // ab 0.13.1: Pfad zum Banner (2000 × 450), auch bei eigenen Themes
    serviceNames: th.services.map(k => resolveService(k)?.name).filter(Boolean)
  }));
}

/** Ortsgrößen fürs Auswürfeln des Sortiments: [{ key, name }] (village, town, city). */
export function listSettlements() {
  return SETTLEMENTS.map(key => ({ key, name: loc(`Settlement.${key}`) }));
}

/** Gespeicherte Händler-Vorlagen. */
export function listMerchantTemplates() {
  return registryTemplates().map(tpl => ({ id: tpl.id, name: tpl.name, theme: tpl.data?.theme ?? "general" }));
}

/**
 * Theme auf Händlerdaten anwenden – wie das Konfigurationsfenster beim Theme-Wechsel:
 * Ankauf je Kategorie aus dem Theme, fehlende Dienst-Vorlagen des Themes ergänzen.
 */
export function applyThemeDefaults(merchant, themeKey) {
  const th = resolveTheme(themeKey ?? "general");
  merchant.theme = th.key;
  merchant.buy = Object.fromEntries(CATEGORIES.map(c => [c, th.buy[c] ?? null]));
  merchant.services ??= [];
  for (const key of th.services) {
    if (merchant.services.some(s => s.presetKey === key)) continue;
    const sv = serviceFromPreset(key);
    if (sv) merchant.services.push(sv);
  }
  // Schmied mit Impcraft · Waren: Auftragsarbeiten laufen über die Anfertigung
  if (GOODS_COMMISSION_TYPES.includes(th.stock?.goods?.type) && game.modules?.get?.(GOODS_ID)?.active) {
    const base = { packs: [], types: ["weapon", "armor"], helpers: 0 };
    merchant.craft = { ...base, ...(merchant.craft ?? {}), enabled: true };
  }
  return merchant;
}

/**
 * Akteur als Händler einrichten (nur SL).
 * @param {Actor} actor
 * Mit settlement (village | town | city) wird das Sortiment des Themes passend zur Ortsgröße ausgewürfelt.
 * @param {{theme?: string, template?: string|null, shopName?: string|null, settlement?: string|null, restock?: boolean}} options
 * @returns {Promise<object>} die gespeicherten Händlerdaten
 */
export async function createMerchant(actor, { theme, template = null, shopName = null, settlement = null, restock: doRestock = true } = {}) {
  if (!game.user?.isGM) throw new Error("impcraft-merchant | createMerchant: nur der SL darf Händler einrichten.");
  if (!actor || typeof actor.update !== "function" || actor.documentName !== "Actor") throw new Error("impcraft-merchant | createMerchant: kein gültiger Akteur.");

  let merchant = getMerchant(actor);
  if (settlement && !SETTLEMENTS.includes(settlement)) throw new Error(`impcraft-merchant | createMerchant: unbekannte Ortsgröße „${settlement}“ (village, town, city).`);
  if (template) {
    const tpl = registryTemplates().find(x => x.id === template);
    if (!tpl) throw new Error(`impcraft-merchant | createMerchant: Händler-Vorlage „${template}“ nicht gefunden.`);
    merchant = applyMerchantTemplate(merchant, tpl);
  } else {
    applyThemeDefaults(merchant, theme);
  }
  if (shopName !== null && shopName !== undefined) merchant.shopName = String(shopName).trim();
  merchant.enabled = true;
  if (settlement) await rollAssortment(merchant, { settlement, mode: "replace" });
  await setMerchant(actor, merchant);

  if (doRestock && merchant.tables?.length) await restock(actor);
  return getMerchant(actor);
}

/**
 * Sortiment eines bestehenden Händlers neu auswürfeln (nur SL).
 * mode "replace" ersetzt alles außer unbegrenzten und gesperrten Waren, "fill" füllt auf.
 * @returns {Promise<Array<[string, number]>>} hinzugekommene Waren mit Menge
 */
export async function rollStock(actor, { settlement = null, mode = "replace" } = {}) {
  if (!game.user?.isGM) throw new Error("impcraft-merchant | rollStock: nur der SL darf das Sortiment würfeln.");
  if (!actor || actor.documentName !== "Actor") throw new Error("impcraft-merchant | rollStock: kein gültiger Akteur.");
  const merchant = getMerchant(actor);
  const key = settlement ?? merchant.settlement;
  if (!SETTLEMENTS.includes(key)) throw new Error(`impcraft-merchant | rollStock: unbekannte Ortsgröße „${key}“ (village, town, city).`);
  const res = await rollAssortment(merchant, { settlement: key, mode: mode === "fill" ? "fill" : "replace" });
  await setMerchant(actor, merchant);
  return res?.added ?? [];
}
