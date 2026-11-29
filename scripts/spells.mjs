/**
 * Zauberdienste aus dem Bogen des Händler-NSCs.
 * Angeboten wird nur, was der NSC wirklich hat und der SL freigegeben hat. Jede Wirkung verbraucht
 * einen Zauberplatz bzw. eine Anwendung; Zaubertricks und „beliebig oft“ sind unbegrenzt.
 */
import { MODULE_ID } from "./constants.mjs";
import { spellPrices, priceFactor } from "./data.mjs";

/** Zauber, die Zustände beenden (Regeln 2024). Der Käufer wählt einen Zustand, den sein Charakter gerade hat. */
export const CONDITION_SPELLS = {
  "lesser-restoration": ["blinded", "deafened", "paralyzed", "poisoned"],
  "greater-restoration": ["exhaustion", "charmed", "petrified"],
  "protection-from-poison": ["poisoned"]
};

/** Heilzauber, die zusätzlich Zustände beenden (alle vorhandenen aus der Liste). */
export const HEAL_ALSO_ENDS = {
  heal: ["blinded", "deafened", "poisoned"]
};

export function spellIdentifier(item) {
  return item?.system?.identifier || item?.identifier || "";
}

function healActivity(item) {
  return item?.system?.activities?.find?.(a => a.type === "heal" && a.healing?.formula) ?? null;
}

/** Wie wirkt der Zauber beim Händler? identify | condition | heal | card */
export function spellEffectKind(item) {
  const id = spellIdentifier(item);
  if (id === "identify") return "identify";
  if (CONDITION_SPELLS[id]) return "condition";
  if (healActivity(item)) return "heal";
  return "card";
}

/** Verfügbarkeit: unbegrenzt, Anwendungen pro Tag oder Zauberplätze (auf welchen Graden). */
export function spellAvailability(actor, item) {
  const level = Number(item.system.level) || 0;
  const method = item.system.method || "spell";
  if (level === 0 || method === "atwill") return { unlimited: true, left: Infinity, levels: [level], source: "none" };
  const uses = item.system.uses;
  if (uses?.max) {
    const left = Math.max(0, Number(uses.value ?? (uses.max - (uses.spent ?? 0))) || 0);
    return { unlimited: false, left, levels: left > 0 ? [level] : [], source: "uses" };
  }
  const slots = actor?.system?.spells ?? {};
  if (method === "pact") {
    const p = slots.pact ?? {};
    const ok = (p.value ?? 0) > 0 && (p.level ?? 0) >= level;
    return { unlimited: false, left: p.value ?? 0, levels: ok ? [p.level] : [], source: "pact" };
  }
  const levels = [];
  let left = 0;
  for (let l = level; l <= 9; l++) {
    const v = Number(slots[`spell${l}`]?.value) || 0;
    if (v > 0) { levels.push(l); left += v; }
  }
  return { unlimited: false, left, levels, source: "slots" };
}

/** Alle Zauber auf dem Bogen, mit Freigabe-Status (für Konfiguration und Laden). */
export function merchantSpells(actor, merchant, { offeredOnly = false } = {}) {
  const offer = merchant.spellOffer ?? {};
  return (actor?.items ?? [])
    .filter(i => i.type === "spell")
    .map(item => ({ item, offered: !!offer[item.id], level: Number(item.system.level) || 0, kind: spellEffectKind(item), avail: spellAvailability(actor, item) }))
    .filter(r => !offeredOnly || r.offered)
    .sort((a, b) => a.level - b.level || a.item.name.localeCompare(b.item.name));
}

export function spellPriceCp(level, merchant, actorId) {
  return Math.round((spellPrices()[level] ?? 0) * 100 * priceFactor(merchant, actorId));
}

/** Zustände des Käufers, die dieser Zauber beenden kann. */
export function removableConditions(item, buyer) {
  const list = CONDITION_SPELLS[spellIdentifier(item)] ?? [];
  return list.filter(s => s === "exhaustion"
    ? (Number(buyer?.system?.attributes?.exhaustion) || 0) > 0
    : !!buyer?.statuses?.has?.(s));
}

export function conditionLabel(id) {
  const c = CONFIG.statusEffects?.find?.(s => s.id === id);
  return game.i18n.localize(c?.name ?? c?.label ?? CONFIG.DND5E.conditionTypes?.[id]?.label ?? id);
}

/** Platz oder Anwendung verbrauchen. Gibt die Information zum Zurückgeben (Rückgängig) zurück. */
export async function consumeSpell(actor, item, castLevel) {
  const a = spellAvailability(actor, item);
  if (a.unlimited) return null;
  if (a.source === "uses") {
    await item.update({ "system.uses.spent": (Number(item.system.uses.spent) || 0) + 1 });
    return { kind: "uses", itemId: item.id };
  }
  const key = a.source === "pact" ? "pact" : `spell${castLevel}`;
  const v = Number(actor.system.spells?.[key]?.value) || 0;
  await actor.update({ [`system.spells.${key}.value`]: Math.max(0, v - 1) });
  return { kind: "slot", key };
}

export async function refundSpell(actor, info) {
  if (!info || !actor) return;
  if (info.kind === "uses") {
    const item = actor.items.get(info.itemId);
    if (item) await item.update({ "system.uses.spent": Math.max(0, (Number(item.system.uses.spent) || 0) - 1) });
  } else if (info.kind === "slot") {
    const s = actor.system.spells?.[info.key];
    if (s) await actor.update({ [`system.spells.${info.key}.value`]: Math.min(Number(s.max) || 99, (Number(s.value) || 0) + 1) });
  }
}

/** Neuer Tag: Plätze und Tages-Anwendungen der Zauber wieder auffüllen (wie nach einer langen Rast). */
export async function restoreSpells(actor) {
  const upd = {};
  for (const [key, s] of Object.entries(actor.system.spells ?? {})) {
    if (s && Number.isFinite(Number(s.max)) && Number(s.value) !== Number(s.max)) upd[`system.spells.${key}.value`] = Number(s.max);
  }
  if (Object.keys(upd).length) await actor.update(upd);
  const items = actor.items.filter(i => i.type === "spell" && i.system.uses?.max && (Number(i.system.uses.spent) || 0) > 0)
    .map(i => ({ _id: i.id, "system.uses.spent": 0 }));
  if (items.length) await actor.updateEmbeddedDocuments("Item", items);
}

/** Heilung würfeln (mit den Werten des NSCs) und direkt auf den Käufer anwenden. */
export async function castHeal(item, buyer, castLevel, speakerAlias) {
  const activity = healActivity(item);
  const scaling = Math.max(0, castLevel - (Number(item.system.level) || 0));
  const rolls = await activity.rollDamage({ scaling }, { configure: false }, { create: false });
  const total = (rolls ?? []).reduce((s, r) => s + (Number(r.total) || 0), 0);
  for (const r of rolls ?? []) await r.toMessage({ speaker: { alias: speakerAlias }, flavor: `${item.name} – ${buyer.name}` });
  const before = Number(buyer.system.attributes.hp.value) || 0;
  await buyer.applyDamage([{ value: total, type: "healing" }]);
  const healed = (Number(buyer.system.attributes.hp.value) || 0) - before;
  const ended = [];
  for (const s of HEAL_ALSO_ENDS[spellIdentifier(item)] ?? []) {
    if (buyer.statuses?.has?.(s)) { await buyer.toggleStatusEffect(s, { active: false }); ended.push(s); }
  }
  return { total, healed, ended };
}

/** Einen Zustand beenden (Erschöpfung: eine Stufe weniger). */
export async function endCondition(buyer, statusId) {
  if (statusId === "exhaustion") {
    const v = Number(buyer.system.attributes.exhaustion) || 0;
    await buyer.update({ "system.attributes.exhaustion": Math.max(0, v - 1) });
  } else await buyer.toggleStatusEffect(statusId, { active: false });
}

export async function restoreCondition(buyer, statusId) {
  if (statusId === "exhaustion") {
    const v = Number(buyer.system.attributes.exhaustion) || 0;
    await buyer.update({ "system.attributes.exhaustion": v + 1 });
  } else await buyer.toggleStatusEffect(statusId, { active: true });
}

/** Für alle anderen Zauber: die dnd5e-Karte des Zaubers vom Bogen des NSCs (Beschreibung + Aktivitäts-Knöpfe).
 *  Bewusst ohne activity.use(): das würde z. B. Beschwörungen auslösen oder erneut Plätze verbrauchen. */
export async function postSpellCard(item) {
  try {
    await item.displayCard?.();
    return true;
  } catch (err) {
    console.warn(`${MODULE_ID} | Zauberkarte nicht möglich`, err);
    return false;
  }
}
