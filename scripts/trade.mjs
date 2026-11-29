import { MODULE_ID, SOCKET } from "./constants.mjs";
import { t, esc, payFrom, addTo, walletCp, fmtCp, randomId, activeGM, tokenDistance, displayName, isMerchant } from "./data.mjs";
import { request, registerHandlers, registerSocketType, fail } from "./transactions.mjs";

/* ================================================================== */
/*  Geben & Tauschen zwischen Spielern                                  */
/*  Der aktive SL ist die Schaltzentrale: Er fragt den Empfänger,       */
/*  hält den Stand eines Tauschs und führt alles aus.                   */
/* ================================================================== */

/** Kann dieses Item weitergegeben werden? (physisch, nicht natürlich) */
export function isTransferable(item) {
  if (!["weapon", "equipment", "consumable", "tool", "loot", "container"].includes(item?.type)) return false;
  if (item.type === "weapon" && item.system?.type?.value === "natural") return false;
  return (item.system?.quantity ?? 1) > 0;
}

/** Kann das Item jetzt weitergegeben werden? (übertragbar, nicht ausgerüstet, kein gefüllter Behälter) */
export function canHandOver(item) {
  if (!isTransferable(item) || item.system?.equipped) return false;
  return !item.actor?.items?.some(i => i.system?.container === item.id);
}

/** Spielt ein Spieler diesen Charakter? (sonst ist es ein NSC, für den der SL antwortet) */
export function isPlayerCharacter(actor) {
  return actor?.type === "character" && game.users.some(u => !u.isGM && actor.testUserPermission(u, "OWNER"));
}

/** Wer beantwortet Anfragen an diesen Akteur? Spielercharakter → sein aktiver Spieler, NSC → aktiver SL. */
export function userFor(actor) {
  if (!actor) return null;
  if (!isPlayerCharacter(actor)) return game.users.activeGM ?? null;
  return game.users.find(u => u.active && !u.isGM && u.character?.id === actor.id)
    ?? game.users.find(u => u.active && !u.isGM && actor.testUserPermission(u, "OWNER"))
    ?? null;
}

/**
 * Mögliche Partner für einen Akteur:
 * - Spielercharaktere mit aktivem Spieler (außer dem eigenen)
 * - für Spieler zusätzlich NSCs mit Token auf der aktuellen Szene in Reichweite (bei unverknüpften Tokens der Token-Akteur)
 */
export function partnerCandidates(self) {
  const entry = (actor, label) => ({ uuid: actor.uuid, label: label || actor.name,
    who: isPlayerCharacter(actor) ? (userFor(actor)?.name ?? "") : t("Trade.NPC") });
  const out = game.actors.filter(a => isPlayerCharacter(a) && a.id !== self?.id && userFor(a)).map(a => entry(a));
  if (game.user.isGM && !isPlayerCharacter(self)) return out;
  const range = Number(game.settings.get(MODULE_ID, "tradeRange")) || 0;
  const mine = canvas?.tokens?.placeables.filter(tk => tk.actor?.id === self?.id).map(tk => tk.document) ?? [];
  const seen = new Set();
  for (const tk of canvas?.tokens?.placeables ?? []) {
    const actor = tk.actor;
    if (!actor || actor.id === self?.id || isPlayerCharacter(actor)) continue;
    if (isMerchant(actor)) continue; // Händler laufen über ihren Laden
    if (!game.user.isGM && (tk.document.hidden || !tk.visible)) continue;
    if (range && !mine.some(m => tokenDistance(m, tk.document) <= range)) continue;
    if (seen.has(actor.uuid)) continue;
    seen.add(actor.uuid);
    out.push(entry(actor, tk.document.name));
  }
  return out;
}

/* ------------------------------------------------------------------ */
/*  Prüfungen beim SL                                                   */
/* ------------------------------------------------------------------ */

function checkRangeAndCombat(a, b, sceneId) {
  const inCombat = game.combats?.some(c => c.started && c.combatants.some(cb => [a.id, b.id].includes(cb.actorId)));
  if (inCombat && !game.settings.get(MODULE_ID, "tradeInCombat")) fail("Trade.InCombat");
  const range = Number(game.settings.get(MODULE_ID, "tradeRange")) || 0;
  if (!range) return;
  const scene = game.scenes.get(sceneId) ?? game.scenes.active;
  const ta = scene?.tokens.filter(tk => tk.actorId === a.id) ?? [];
  const tb = scene?.tokens.filter(tk => tk.actorId === b.id) ?? [];
  if (!ta.length || !tb.length) fail("Trade.NotOnScene");
  if (!ta.some(x => tb.some(y => tokenDistance(x, y) <= range))) fail("Trade.TooFar", { range });
}

function checkItem(actor, itemId, qty) {
  const item = actor.items.get(itemId);
  if (!item || !isTransferable(item)) fail("Trade.ItemGone");
  if (item.system?.equipped) fail("Trade.Equipped", { name: item.name });
  if (actor.items.some(i => i.system?.container === item.id)) fail("Trade.ContainerFull", { name: item.name });
  const have = item.system?.quantity ?? 1;
  if (qty < 1 || qty > have) fail("Trade.NotEnough", { name: item.name });
  return item;
}

/** Item (Teilmenge) von einem Akteur zum anderen verschieben, mit Stapeln beim Empfänger. */
async function moveItem(from, to, item, qty) {
  const data = item.toObject();
  delete data._id;
  foundry.utils.setProperty(data, "system.quantity", qty);
  foundry.utils.setProperty(data, "system.equipped", false);
  foundry.utils.setProperty(data, "system.container", null);
  if (data.system?.attuned !== undefined) data.system.attuned = false;
  const source = item._stats?.compendiumSource;
  const stack = to.items.find(i => i.type === item.type && !i.system?.equipped
    && ((source && i._stats?.compendiumSource === source) || i.name === item.name)
    && (i.system?.identified ?? true) === (item.system?.identified ?? true));
  if (stack) await stack.update({ "system.quantity": (stack.system.quantity ?? 0) + qty });
  else await to.createEmbeddedDocuments("Item", [data]);
  const rest = (item.system.quantity ?? 1) - qty;
  if (rest > 0) await item.update({ "system.quantity": rest });
  else await item.delete();
}

async function moveCoins(from, to, cp) {
  if (!cp) return;
  const paid = payFrom(from.system.currency, cp);
  if (!paid) fail("Trade.NoCoins", { name: from.name });
  await from.update({ "system.currency": paid });
  await to.update({ "system.currency": addTo(to.system.currency, cp) });
}

function card(actor, title, body) {
  return `<div class="dqm-card" style="--dqm-acc:#6ea8e6;--dqm-acc2:#16304f">
    <header><img src="${esc(actor.img)}" alt=""><h3>${esc(title)}</h3></header><div class="dqm-card-body">${body}</div></div>`;
}

function describe(lines, cp) {
  const parts = lines.map(l => `${l.qty}× ${esc(l.name)}`);
  if (cp) parts.push(esc(fmtCp(cp)));
  return parts.join(", ") || esc(t("Trade.Nothing"));
}

/* ------------------------------------------------------------------ */
/*  Fragen an einen Spieler (läuft beim SL)                             */
/* ------------------------------------------------------------------ */

const asks = new Map();

async function askUser(user, title, html) {
  if (user.isSelf) return confirmDialog(title, html);
  const id = randomId();
  return new Promise(resolve => {
    const timer = setTimeout(() => { asks.delete(id); resolve(false); }, 60000);
    asks.set(id, v => { clearTimeout(timer); resolve(v); });
    game.socket.emit(SOCKET, { type: "ask", id, userId: user.id, title, html });
  });
}

/** Ja/Nein-Abfrage, die sich nach ms von selbst schließt (= abgelehnt), damit nichts ewig offen hängt. */
function confirmDialog(title, html, ms = 55000) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => { if (done) return; done = true; clearTimeout(timer); resolve(!!v); };
    const dlg = new foundry.applications.api.DialogV2({
      window: { title }, content: html, modal: false,
      buttons: [
        { action: "yes", label: t("Trade.Accept"), icon: "fa-solid fa-check", default: true, callback: () => true },
        { action: "no", label: t("Trade.Decline"), icon: "fa-solid fa-xmark", callback: () => false }
      ],
      submit: result => finish(result === true)
    });
    dlg.addEventListener("close", () => finish(false), { once: true });
    const timer = setTimeout(() => { finish(false); dlg.close(); }, ms);
    dlg.render({ force: true }).then(() => dlg.bringToFront?.());
    console.log("impcraft-merchant | Abfrage geöffnet:", title);
  });
}

registerSocketType("ask", async msg => {
  if (msg.userId !== game.user.id) return;
  const accept = await confirmDialog(msg.title, msg.html);
  game.socket.emit(SOCKET, { type: "answer", id: msg.id, accept });
});
registerSocketType("answer", msg => {
  if (!activeGM()?.isSelf) return;
  asks.get(msg.id)?.(msg.accept);
  asks.delete(msg.id);
});

/* ------------------------------------------------------------------ */
/*  Tausch-Sitzungen (Zustand liegt beim SL)                            */
/* ------------------------------------------------------------------ */

const sessions = new Map();

async function sideView(side) {
  const actor = await fromUuid(side.actorUuid);
  const lines = Object.entries(side.items).map(([id, qty]) => {
    const it = actor?.items.get(id);
    return it ? { id, qty, name: displayName(it), img: it.img } : null;
  }).filter(Boolean);
  return { actorUuid: side.actorUuid, userId: side.userId, name: actor?.name ?? "?", img: actor?.img ?? "", lines, coins: side.coins, ok: side.ok };
}

async function broadcast(session, type = "tradeState", extra = {}) {
  const state = { id: session.id, a: await sideView(session.a), b: await sideView(session.b), ...extra };
  const msg = { type, users: [session.a.userId, session.b.userId], state };
  game.socket.emit(SOCKET, msg);
  if (msg.users.includes(game.user.id)) CLIENT[type]?.(msg);
}

function sideOf(session, user) {
  if (session.a.userId === user.id) return "a";
  if (session.b.userId === user.id) return "b";
  return fail("Trade.NotYours");
}

registerHandlers({

  /* ---------------- Geben ---------------- */
  async giveOffer(p, user) {
    const giver = await fromUuid(p.giverUuid);
    const recipient = await fromUuid(p.recipientUuid);
    if (!giver || !recipient) fail("Trade.NoPartner");
    if (!giver.testUserPermission(user, "OWNER")) fail("Notify.NotOwner");
    const qty = Math.max(0, Math.floor(p.qty ?? 0));
    const cp = Math.max(0, Math.round(p.coins ?? 0));
    let item = null;
    if (p.itemId) item = checkItem(giver, p.itemId, qty);
    if (!item && !cp) fail("Trade.Nothing");
    if (cp > walletCp(giver.system.currency)) fail("Trade.NoCoins", { name: giver.name });
    checkRangeAndCombat(giver, recipient, p.sceneId);
    const target = userFor(recipient);
    if (!target) fail("Trade.NotOnline", { name: recipient.name });
    if (target.id === user.id && giver.uuid === recipient.uuid) fail("Trade.SelfTrade");

    const what = item ? `${qty}× ${esc(displayName(item))}` : esc(fmtCp(cp));
    const ok = await askUser(target, t("Give.AskTitle"), `<p>${t("Give.AskText", { giver: esc(giver.name), what, recipient: esc(recipient.name) })}</p>`);
    if (!ok) fail("Give.Declined", { name: recipient.name });

    // erneut prüfen, es könnte sich inzwischen etwas geändert haben
    if (p.itemId) item = checkItem(giver, p.itemId, qty);
    if (item) await moveItem(giver, recipient, item, qty);
    if (cp) await moveCoins(giver, recipient, cp);
    await ChatMessage.create({ speaker: { alias: giver.name },
      content: card(giver, t("Give.ChatTitle"), `<p>${t("Give.ChatText", { giver: esc(giver.name), recipient: esc(recipient.name), what })}</p>`) });
    return t("Give.Done", { name: recipient.name });
  },

  /* ---------------- Tausch starten ---------------- */
  async tradeStart(p, user) {
    const a = await fromUuid(p.actorUuid);
    const b = await fromUuid(p.partnerUuid);
    if (!a || !b) fail("Trade.NoPartner");
    if (!a.testUserPermission(user, "OWNER")) fail("Notify.NotOwner");
    checkRangeAndCombat(a, b, p.sceneId);
    const target = userFor(b);
    if (!target) fail("Trade.NotOnline", { name: b.name });
    if (target.id === user.id) fail("Trade.SelfTrade");
    const ok = await askUser(target, t("Trade.AskTitle"), `<p>${t("Trade.AskText", { a: esc(a.name), b: esc(b.name) })}</p>`);
    if (!ok) fail("Trade.Declined", { name: b.name });
    const session = {
      id: randomId(), sceneId: p.sceneId,
      a: { actorUuid: a.uuid, userId: user.id, items: {}, coins: 0, ok: false },
      b: { actorUuid: b.uuid, userId: target.id, items: {}, coins: 0, ok: false }
    };
    sessions.set(session.id, session);
    await broadcast(session);
    return null;
  },

  /* ---------------- Angebot ändern (= Gegenangebot) ---------------- */
  async tradeUpdate(p, user) {
    const session = sessions.get(p.sessionId);
    if (!session) fail("Trade.Gone");
    const side = session[sideOf(session, user)];
    const actor = await fromUuid(side.actorUuid);
    const items = {};
    for (const [id, q] of Object.entries(p.items ?? {})) {
      const qty = Math.floor(q);
      if (qty > 0) { checkItem(actor, id, qty); items[id] = qty; }
    }
    const coins = Math.max(0, Math.round(p.coins ?? 0));
    if (coins > walletCp(actor.system.currency)) fail("Trade.NoCoins", { name: actor.name });
    side.items = items;
    side.coins = coins;
    session.a.ok = session.b.ok = false;
    await broadcast(session);
    return null;
  },

  /* ---------------- Zustimmen / zurückziehen ---------------- */
  async tradeAccept(p, user) {
    const session = sessions.get(p.sessionId);
    if (!session) fail("Trade.Gone");
    session[sideOf(session, user)].ok = !!p.ok;
    if (!(session.a.ok && session.b.ok)) { await broadcast(session); return null; }

    const A = await fromUuid(session.a.actorUuid), B = await fromUuid(session.b.actorUuid);
    try {
      checkRangeAndCombat(A, B, session.sceneId);
      const la = Object.entries(session.a.items).map(([id, q]) => ({ item: checkItem(A, id, q), qty: q }));
      const lb = Object.entries(session.b.items).map(([id, q]) => ({ item: checkItem(B, id, q), qty: q }));
      if (session.a.coins > walletCp(A.system.currency)) fail("Trade.NoCoins", { name: A.name });
      if (session.b.coins > walletCp(B.system.currency)) fail("Trade.NoCoins", { name: B.name });
      const summaryA = la.map(l => ({ name: displayName(l.item), qty: l.qty }));
      const summaryB = lb.map(l => ({ name: displayName(l.item), qty: l.qty }));
      for (const l of la) await moveItem(A, B, l.item, l.qty);
      for (const l of lb) await moveItem(B, A, l.item, l.qty);
      await moveCoins(A, B, session.a.coins);
      await moveCoins(B, A, session.b.coins);
      sessions.delete(session.id);
      await broadcast(session, "tradeClosed", { done: true });
      await ChatMessage.create({ speaker: { alias: A.name },
        content: card(A, t("Trade.ChatTitle"), `<p><b>${esc(A.name)}</b> ${esc(t("Trade.Gives"))}: ${describe(summaryA, session.a.coins)}</p>
          <p><b>${esc(B.name)}</b> ${esc(t("Trade.Gives"))}: ${describe(summaryB, session.b.coins)}</p>`) });
      return t("Trade.Done");
    } catch (err) {
      session.a.ok = session.b.ok = false;
      await broadcast(session);
      throw err;
    }
  },

  /* ---------------- Abbrechen ---------------- */
  async tradeCancel(p, user) {
    const session = sessions.get(p.sessionId);
    if (!session) return null;
    sideOf(session, user);
    sessions.delete(session.id);
    await broadcast(session, "tradeClosed", { cancelledBy: user.name });
    return null;
  }
});

/* ------------------------------------------------------------------ */
/*  Client-Seite: Tauschfenster öffnen / aktualisieren                  */
/* ------------------------------------------------------------------ */

const CLIENT = {};
let TradeAppClass = null;
export function setTradeApp(cls) { TradeAppClass = cls; }

CLIENT.tradeState = msg => {
  if (!msg.users.includes(game.user.id) || !TradeAppClass) return;
  TradeAppClass.update(msg.state);
};
CLIENT.tradeClosed = msg => {
  if (!msg.users.includes(game.user.id) || !TradeAppClass) return;
  TradeAppClass.closeSession(msg.state);
};
registerSocketType("tradeState", msg => CLIENT.tradeState(msg));
registerSocketType("tradeClosed", msg => CLIENT.tradeClosed(msg));

/* ------------------------------------------------------------------ */
/*  Dialoge für Spieler                                                 */
/* ------------------------------------------------------------------ */

function sceneId() { return canvas?.scene?.id ?? null; }

function partnerSelect(self, preselect) {
  const list = partnerCandidates(self);
  if (preselect && !list.some(a => a.uuid === preselect.uuid)) {
    list.unshift({ uuid: preselect.uuid, label: preselect.token?.name ?? preselect.name, who: isPlayerCharacter(preselect) ? (userFor(preselect)?.name ?? "") : t("Trade.NPC") });
  }
  if (!list.length) return null;
  return `<select name="partner">${list.map(a =>
    `<option value="${a.uuid}" ${a.uuid === preselect?.uuid ? "selected" : ""}>${esc(a.label)} (${esc(a.who)})</option>`).join("")}</select>`;
}

/** Item weitergeben (aus dem Kontextmenü oder per Ziehen auf einen Token). */
export async function openGiveItem(item, recipient = null) {
  const giver = item.actor;
  if (!giver?.isOwner) return;
  const sel = partnerSelect(giver, recipient);
  if (!sel) return ui.notifications.warn(t("Trade.NoCandidates"));
  const max = item.system?.quantity ?? 1;
  const res = await foundry.applications.api.DialogV2.prompt({
    window: { title: t("Give.Title", { name: displayName(item) }) },
    content: `<div class="dqm-form dqm-dialog">
      <label>${esc(t("Give.To"))}${sel}</label>
      ${max > 1 ? `<label>${esc(t("Give.Qty", { max }))}<input type="number" name="qty" min="1" max="${max}" value="1"></label>` : ""}
    </div>`,
    ok: { label: t("Give.Button"), callback: (ev, button) => ({ partner: button.form.elements.partner.value, qty: Number(button.form.elements.qty?.value ?? 1) }) },
    rejectClose: false
  });
  if (!res?.partner) return;
  ui.notifications.info(t("Give.Waiting"));
  return request("giveOffer", { giverUuid: giver.uuid, recipientUuid: res.partner, itemId: item.id, qty: Math.min(max, Math.max(1, res.qty)), sceneId: sceneId() }, { timeout: 75000 });
}

/** Handeln-Knopf am eigenen Charakterbogen: Tausch starten oder Münzen geben. */
export async function openTradeMenu(actor) {
  const sel = partnerSelect(actor);
  if (!sel) return ui.notifications.warn(t("Trade.NoCandidates"));
  const DialogV2 = foundry.applications.api.DialogV2;
  const choice = await DialogV2.wait({
    window: { title: t("Trade.MenuTitle") },
    content: `<div class="dqm-form dqm-dialog"><label>${esc(t("Trade.Partner"))}${sel}</label></div>`,
    buttons: [
      { action: "trade", label: t("Trade.Start"), icon: "fa-solid fa-handshake", default: true, callback: (ev, b) => ({ action: "trade", partner: b.form.elements.partner.value }) },
      { action: "coins", label: t("Give.CoinsMenu"), icon: "fa-solid fa-coins", callback: (ev, b) => ({ action: "coins", partner: b.form.elements.partner.value }) }
    ],
    rejectClose: false
  });
  if (!choice?.partner) return;
  if (choice.action === "coins") {
    const have = walletCp(actor.system.currency);
    const cp = await DialogV2.wait({
      window: { title: t("Give.CoinsTitle") },
      content: `<div class="dqm-form dqm-dialog"><p class="dqm-hint">${esc(t("Give.CoinsHave", { amount: fmtCp(have) }))}</p>
        <fieldset class="dqm-coinset"><legend>${esc(t("Give.CoinsLegend"))}</legend>
          ${["gp", "sp", "cp"].map(k => `<label>${esc(game.i18n.localize(CONFIG.DND5E.currencies[k].abbreviation))}<input type="number" name="${k}" min="0" value="0"></label>`).join("")}
        </fieldset></div>`,
      buttons: [{ action: "give", label: t("Give.CoinsButton"), icon: "fa-solid fa-coins", default: true, callback: (ev, b) => {
        const el = b.form.elements;
        return (Number(el.gp.value) || 0) * 100 + (Number(el.sp.value) || 0) * 10 + (Number(el.cp.value) || 0);
      } }],
      rejectClose: false
    });
    if (!cp) return cp === 0 ? ui.notifications.warn(t("Trade.Nothing")) : undefined;
    ui.notifications.info(t("Give.Waiting"));
    return request("giveOffer", { giverUuid: actor.uuid, recipientUuid: choice.partner, coins: cp, sceneId: sceneId() }, { timeout: 75000 });
  }
  ui.notifications.info(t("Trade.Waiting"));
  return request("tradeStart", { actorUuid: actor.uuid, partnerUuid: choice.partner, sceneId: sceneId() }, { timeout: 75000 });
}

export { request };
