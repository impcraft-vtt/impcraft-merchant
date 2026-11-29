/**
 * Einmalige Übernahme der Daten aus einer früheren Modul-ID (interne Testversionen).
 * Läuft beim aktiven SL, kopiert nur – die alten Daten bleiben unangetastet liegen.
 */
import { MODULE_ID, LEGACY_ID } from "./constants.mjs";

const SETTINGS = ["respectHours", "spellPrices", "tradeRange", "tradeInCombat"];

function legacyFlags(doc) {
  return doc?.flags?.[LEGACY_ID] ?? doc?._source?.flags?.[LEGACY_ID] ?? null;
}

export async function migrateLegacy() {
  if (!game.users.activeGM?.isSelf) return;
  if (game.settings.get(MODULE_ID, "legacyMigrated")) return;
  const count = { settings: 0, actors: 0, items: 0, tokens: 0 };

  // Moduleinstellungen
  const store = game.settings.storage.get("world");
  for (const key of SETTINGS) {
    const s = store?.find?.(x => x.key === `${LEGACY_ID}.${key}`);
    if (!s) continue;
    let v = s.value;
    if (typeof v === "string") { try { v = JSON.parse(v); } catch { /* bleibt Text */ } }
    try { await game.settings.set(MODULE_ID, key, v); count.settings++; } catch (err) { console.warn(`${MODULE_ID} | Einstellung ${key} nicht übernommen`, err); }
  }

  // Akteure (Händlerdaten) und ihre Items (z. B. „angefertigt von …“)
  const copyItems = async parent => {
    const upd = parent.items.filter(i => legacyFlags(i) && !i.flags?.[MODULE_ID])
      .map(i => ({ _id: i.id, [`flags.${MODULE_ID}`]: legacyFlags(i) }));
    if (upd.length) { await parent.updateEmbeddedDocuments("Item", upd); count.items += upd.length; }
  };
  for (const actor of game.actors) {
    const f = legacyFlags(actor);
    if (f && !actor.flags?.[MODULE_ID]) { await actor.update({ [`flags.${MODULE_ID}`]: f }); count.actors++; }
    await copyItems(actor);
  }

  // Tokens auf Szenen (Reichweite pro Token, Händlerdaten an nicht verknüpften Tokens)
  for (const scene of game.scenes) {
    const upd = [];
    for (const tok of scene.tokens) {
      const u = { _id: tok.id };
      const tf = legacyFlags(tok);
      if (tf && !tok.flags?.[MODULE_ID]) u[`flags.${MODULE_ID}`] = tf;
      const df = tok.delta?.flags?.[LEGACY_ID] ?? tok._source?.delta?.flags?.[LEGACY_ID];
      if (df && !tok.delta?.flags?.[MODULE_ID]) u[`delta.flags.${MODULE_ID}`] = df;
      if (Object.keys(u).length > 1) upd.push(u);
    }
    if (upd.length) { await scene.updateEmbeddedDocuments("Token", upd); count.tokens += upd.length; }
  }

  await game.settings.set(MODULE_ID, "legacyMigrated", true);
  const total = count.settings + count.actors + count.items + count.tokens;
  if (total) {
    console.log(`${MODULE_ID} | Übernahme aus ${LEGACY_ID}:`, count);
    ui.notifications.info(game.i18n.format("DQM.Migrate.Done", count));
  }
}
