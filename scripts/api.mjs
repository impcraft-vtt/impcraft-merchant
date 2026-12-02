/**
 * Öffentliche Schnittstelle für andere Module (z. B. impcraft-nscgenerator).
 * game.modules.get("impcraft-merchant").api – rein additiv, apiVersion 1.
 */
import { CATEGORIES } from "./constants.mjs";
import { getMerchant, setMerchant } from "./data.mjs";
import {
  listThemes as registryThemes, resolveTheme, resolveService, serviceFromPreset,
  listMerchantTemplates as registryTemplates, applyMerchantTemplate
} from "./registry.mjs";
import { restock } from "./transactions.mjs";

export const API_VERSION = 1;

/** Sichtbare Themes (eigene eingeschlossen, ausgeblendete nicht). */
export function listThemes() {
  return registryThemes({ includeHidden: false }).map(th => ({
    key: th.key,
    name: th.name,
    ground: th.ground,
    accent: th.accent,
    serviceNames: th.services.map(k => resolveService(k)?.name).filter(Boolean)
  }));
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
  return merchant;
}

/**
 * Akteur als Händler einrichten (nur SL).
 * @param {Actor} actor
 * @param {{theme?: string, template?: string|null, shopName?: string|null, restock?: boolean}} options
 * @returns {Promise<object>} die gespeicherten Händlerdaten
 */
export async function createMerchant(actor, { theme, template = null, shopName = null, restock: doRestock = true } = {}) {
  if (!game.user?.isGM) throw new Error("impcraft-merchant | createMerchant: nur der SL darf Händler einrichten.");
  if (!actor || typeof actor.update !== "function" || actor.documentName !== "Actor") throw new Error("impcraft-merchant | createMerchant: kein gültiger Akteur.");

  let merchant = getMerchant(actor);
  if (template) {
    const tpl = registryTemplates().find(x => x.id === template);
    if (!tpl) throw new Error(`impcraft-merchant | createMerchant: Händler-Vorlage „${template}“ nicht gefunden.`);
    merchant = applyMerchantTemplate(merchant, tpl);
  } else {
    applyThemeDefaults(merchant, theme);
  }
  if (shopName !== null && shopName !== undefined) merchant.shopName = String(shopName).trim();
  merchant.enabled = true;
  await setMerchant(actor, merchant);

  if (doRestock && merchant.tables?.length) await restock(actor);
  return getMerchant(actor);
}
