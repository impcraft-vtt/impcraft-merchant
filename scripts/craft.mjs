/**
 * Anfertigung beim Händler (z. B. Schmied): nichtmagische Waffen und Rüstungen aus gewählten Kompendien.
 * Regeln 2024: Arbeitszeit = Kaufpreis in gp ÷ 10 Tage (aufgerundet); mehrere Arbeiter teilen die Zeit.
 * Material = halber Kaufpreis → wird als Anzahlung bei der Bestellung fällig, der Rest beim Abholen.
 */
import { MODULE_ID, GOODS_ID } from "./constants.mjs";
import { unitPriceCp, priceFactor, itemBaseCp } from "./data.mjs";
import { resolveTheme } from "./registry.mjs";
import { goodsCommissions, goodsActive } from "./stock.mjs";

const ARMOR_TYPES = ["light", "medium", "heavy", "shield"];
const indexCache = new Map();

export function craftSettings(merchant) {
  return { enabled: false, packs: [], types: ["weapon", "armor"], helpers: 0, ...(merchant.craft ?? {}) };
}

/** Auftragsarbeit aus Impcraft · Waren (flags.impcraft-goods.commission)? */
export const isCommission = entry => !!(entry?.flags?.[GOODS_ID]?.commission ?? entry?.getFlag?.(GOODS_ID, "commission"));

/** Händlertyp aus Impcraft · Waren, dessen Auftragsarbeiten dieser Händler anfertigt (z. B. smithy beim Schmied). */
export function commissionType(merchant) {
  if (!goodsActive()) return null;
  return resolveTheme(merchant.theme ?? "general")?.stock?.goods?.type ?? null;
}

/** Darf dieses (Index-)Item angefertigt werden? */
export function isCraftable(entry, types) {
  if (isCommission(entry)) return true;   // Auftragsarbeiten (auch Werkzeug) laufen immer als Anfertigung
  const sys = entry.system ?? {};
  const props = sys.properties instanceof Set ? [...sys.properties] : (sys.properties ?? []);
  if (props.includes("mgc")) return false;
  if (sys.rarity && sys.rarity !== "") return false;
  const price = Number(sys.price?.value) || 0;
  if (price <= 0) return false;
  if (entry.type === "weapon") return types.includes("weapon") && !["natural", "siege"].includes(sys.type?.value);
  if (entry.type === "equipment") return types.includes("armor") && ARMOR_TYPES.includes(sys.type?.value);
  return false;
}

/** Item-Kompendien, die Waffen oder Rüstungen enthalten können (für die Konfiguration). */
export function itemPacks() {
  return game.packs.filter(p => p.documentName === "Item")
    .map(p => ({ id: p.collection, label: `${p.metadata.label} (${p.metadata.packageName ?? p.metadata.package ?? ""})` }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** Auswahl für den Laden: alles Anfertigbare aus den gewählten Kompendien, nach Name sortiert, ohne Doppelte. */
export async function craftableList(merchant) {
  const cfg = craftSettings(merchant);
  const out = new Map();
  for (const packId of cfg.packs) {
    const pack = game.packs.get(packId);
    if (!pack) continue;
    let idx = indexCache.get(packId);
    if (!idx) {
      idx = await pack.getIndex({ fields: ["system.price", "system.type", "system.properties", "system.rarity", "type", "img"] });
      indexCache.set(packId, idx);
    }
    for (const e of idx) {
      if (!isCraftable(e, cfg.types)) continue;
      if (out.has(e.name)) continue;   // gleiche Waffe aus mehreren Büchern nur einmal
      out.set(e.name, { uuid: e.uuid ?? `Compendium.${packId}.Item.${e._id}`, name: e.name, img: e.img, type: e.type });
    }
  }
  // Auftragsarbeiten aus Impcraft · Waren (Schmied) kommen immer dazu, als eigene Gruppe
  const ctype = commissionType(merchant);
  if (ctype) for (const c of await goodsCommissions(ctype)) out.set(c.name, { uuid: c.uuid, name: c.name, img: c.img, type: "commission" });
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name, game.i18n.lang));
}

export function clearCraftCache() { indexCache.clear(); }

/** Arbeitstage nach Regel 2024, geteilt durch (1 + Gehilfen). */
export function craftDays(item, helpers = 0) {
  const base = Math.ceil(itemBaseCp(item) / 100 / 10);
  return Math.max(1, Math.ceil(base / (1 + Math.max(0, Number(helpers) || 0))));
}

/** Preis der Versilberung: der Dienst „Waffe versilbern“ des Händlers, sonst 100 gp (Regeln). */
export function silverPriceCp(merchant, actorId) {
  const svc = merchant.services?.find(s => s.effect === "silver");
  const gp = svc ? Number(svc.price) || 0 : 100;
  return Math.round(gp * 100 * priceFactor(merchant, actorId));
}

/** Gesamtpreis, Anzahlung und Rest für einen Auftrag. */
export function craftQuote(item, merchant, actorId, { silver = false } = {}) {
  const base = unitPriceCp(item, merchant, actorId);
  const silv = silver && item.type === "weapon" ? silverPriceCp(merchant, actorId) : 0;
  const total = base + silv;
  const deposit = Math.floor(total / 2);
  return { total, deposit, rest: total - deposit, days: craftDays(item, craftSettings(merchant).helpers), silver: silv };
}

/** Prüft, ob die UUID aus einem freigegebenen Kompendium stammt. */
export function uuidAllowed(uuid, merchant) {
  const ctype = commissionType(merchant);
  if (ctype && String(uuid).startsWith(`Compendium.${GOODS_ID}.${ctype}-`)) return true;
  return craftSettings(merchant).packs.some(p => String(uuid).startsWith(`Compendium.${p}.`));
}

/** Item-Daten für die Übergabe: eigener Name, versilbert, Vermerk des Herstellers. */
export function craftedItemData(doc, order, makerName) {
  const data = game.items.fromCompendium(doc);
  if (order.customName?.trim()) data.name = order.customName.trim().slice(0, 80);
  foundry.utils.setProperty(data, "system.quantity", 1);
  foundry.utils.setProperty(data, "system.equipped", false);
  if (order.silver) {
    const props = new Set(data.system?.properties ?? []);
    props.add("sil");
    foundry.utils.setProperty(data, "system.properties", [...props]);
  }
  foundry.utils.setProperty(data, `flags.${MODULE_ID}.crafted`, { by: makerName, base: doc.name });
  return data;
}
