import { MODULE_ID, SOCKET, THEMES } from "./constants.mjs";
import { pickLine } from "./registry.mjs";
import { spellAvailability, spellEffectKind, spellPriceCp, removableConditions, conditionLabel, consumeSpell, refundSpell, restoreSpells, castHeal, endCondition, restoreCondition, postSpellCard } from "./spells.mjs";
import { rollAssortment } from "./stock.mjs";
import { craftSettings, isCraftable, uuidAllowed, craftQuote, craftedItemData } from "./craft.mjs";
import {
  t, esc, getMerchant, setMerchant, isMerchant, themeOf, stockItem, loadItem, itemCategory, itemBaseCp,
  unitPriceCp, servicePriceCp, payFrom, addTo, fmtCp, walletCp, dayIndex, isOpen, inRange, haggleFor, haggleList,
  displayName, randomId, activeGM, isSellable, bundleSize
} from "./data.mjs";

/* ================================================================== */
/*  Anfrage vom Client → Abwicklung beim aktiven SL                     */
/* ================================================================== */

const pending = new Map();
const EXTRA_SOCKET = {};
export function registerSocketType(type, fn) { EXTRA_SOCKET[type] = fn; }

/** Führt eine Aktion aus. Spieler schicken sie an den aktiven SL, der SL führt sie direkt aus. */
export async function request(action, payload, { timeout = 15000 } = {}) {
  if (game.user.isGM) return run(action, payload, game.user);
  if (!activeGM()) {
    ui.notifications.warn(t("Notify.NoGM"));
    return { ok: false };
  }
  const id = randomId();
  const result = await new Promise(resolve => {
    const timer = setTimeout(() => { pending.delete(id); resolve({ ok: false, error: t("Notify.Timeout") }); }, timeout);
    pending.set(id, r => { clearTimeout(timer); resolve(r); });
    game.socket.emit(SOCKET, { type: "req", id, userId: game.user.id, action, payload });
  });
  if (!result.ok && result.error) ui.notifications.warn(result.error);
  if (result.ok && result.message) ui.notifications.info(result.message);
  return result;
}

async function run(action, payload, user) {
  try {
    const handler = HANDLERS[action];
    if (!handler) throw new Error(`Unbekannte Aktion: ${action}`);
    const message = await handler(payload, user);
    if (user.isSelf && message) ui.notifications.info(message);
    return { ok: true, message };
  } catch (err) {
    if (!(err instanceof UserError)) console.error(`${MODULE_ID} |`, err);
    if (user.isSelf) ui.notifications.warn(err.message);
    return { ok: false, error: err.message };
  }
}

export function registerSocket(openShop) {
  game.socket.on(SOCKET, async msg => {
    if (msg.type === "req") {
      if (!activeGM()?.isSelf) return;
      const user = game.users.get(msg.userId);
      if (!user) return;
      const res = await run(msg.action, msg.payload, user);
      game.socket.emit(SOCKET, { type: "res", id: msg.id, userId: msg.userId, ...res });
    } else if (msg.type === "res") {
      if (msg.userId !== game.user.id) return;
      pending.get(msg.id)?.(msg);
      pending.delete(msg.id);
    } else if (EXTRA_SOCKET[msg.type]) {
      EXTRA_SOCKET[msg.type](msg);
    } else if (msg.type === "show") {
      if (game.user.isGM) return;
      const actor = await fromUuid(msg.merchantUuid);
      if (actor) openShop(actor, { tokenUuid: msg.tokenUuid ?? null, shown: true });
    }
  });
}

/** SL: Laden bei allen Spielern öffnen. */
export function showToAll(actor, tokenUuid) {
  game.socket.emit(SOCKET, { type: "show", merchantUuid: actor.uuid, tokenUuid });
}

export class UserError extends Error {}
export const fail = (key, data) => { throw new UserError(t(key, data)); };

/* ================================================================== */
/*  Gemeinsame Prüfungen                                                */
/* ================================================================== */

async function context(payload, user) {
  const mActor = await fromUuid(payload.merchantUuid);
  if (!isMerchant(mActor)) fail("Notify.NoMerchant");
  const merchant = getMerchant(mActor);
  const buyer = payload.buyerUuid ? await fromUuid(payload.buyerUuid) : null;
  if (payload.needBuyer !== false) {
    if (!buyer) fail("Notify.NoBuyer");
    if (!buyer.testUserPermission(user, "OWNER")) fail("Notify.NotOwner");
  }
  const token = payload.tokenUuid ? await fromUuid(payload.tokenUuid) : null;
  if (!user.isGM) {
    if (!isOpen(merchant)) fail("Notify.Closed");
    if (!inRange(merchant, token, buyer, mActor)) fail("Notify.OutOfRange");
  }
  return { mActor, merchant, buyer, token };
}

function pushUndo(merchant, record) {
  merchant.undo = [record, ...(merchant.undo ?? [])].slice(0, 10);
}

function pushLog(merchant, text) {
  const stamp = `${t("Log.Day")} ${dayIndex()}`;
  merchant.log = [`${stamp} · ${text}`, ...(merchant.log ?? [])].slice(0, 50);
}

/** Item auf den Käufer legen; stapelt mit vorhandenem Item gleicher Herkunft. */
async function giveItem(buyer, entryOrUuid, count, record) {
  const uuid = typeof entryOrUuid === "string" ? entryOrUuid : entryOrUuid.uuid;
  let data;
  if (uuid) {
    const src = await loadItem(uuid);
    if (!src) throw new UserError(t("Notify.ItemMissing"));
    data = game.items.fromCompendium(src, { keepId: false });
  } else {
    data = foundry.utils.deepClone(entryOrUuid.data);
    delete data._id;
  }
  const unit = Number(data.system?.quantity) || 1;
  const add = unit * count;
  const existing = buyer.items.find(i =>
    i.type === data.type && i.system?.equipped !== true
    && ((uuid && i._stats?.compendiumSource === uuid) || i.name === data.name)
    && (i.system?.identified ?? true) !== false);
  if (existing) {
    record?.updated.push({ id: existing.id, delta: add });
    await existing.update({ "system.quantity": (existing.system.quantity || 0) + add });
    return existing;
  }
  foundry.utils.setProperty(data, "system.quantity", add);
  const [created] = await buyer.createEmbeddedDocuments("Item", [data]);
  record?.created.push(created.id);
  return created;
}

function card(mActor, merchant, title, body) {
  const th = themeOf(merchant);
  return `<div class="dqm-card" style="--dqm-acc:${th.accent};--dqm-ground:${th.ground}">
    <header><img src="${esc(mActor.img)}" alt=""><h3>${esc(title)}</h3></header>
    <div class="dqm-card-body">${body}</div></div>`;
}

async function postCard(mActor, merchant, title, body, { whisperGM = false } = {}) {
  const data = { content: card(mActor, merchant, title, body), speaker: { alias: mActor.name } };
  if (whisperGM) data.whisper = ChatMessage.getWhisperRecipients("GM").map(u => u.id);
  return ChatMessage.create(data);
}

function ownerName(mActor) { return mActor.name.split(" ")[0]; }

/* ================================================================== */
/*  Aktionen                                                            */
/* ================================================================== */

/** Weitere Module-Teile (Geben & Tauschen) können Aktionen ergänzen. */
export function registerHandlers(extra) { Object.assign(HANDLERS, extra); }

const HANDLERS = {

  /* ---------------- Kaufen ---------------- */
  async buy(payload, user) {
    const { mActor, merchant, buyer } = await context(payload, user);
    const lines = [];
    let total = 0;
    for (const { entryId, qty } of payload.cart ?? []) {
      const entry = merchant.stock.find(e => e.id === entryId);
      const count = Math.max(0, Math.floor(qty));
      if (!entry || !count) continue;
      if (entry.hidden && !user.isGM) fail("Notify.ItemMissing");
      if (!entry.infinite && entry.qty < count) fail("Notify.OutOfStock");
      const item = await stockItem(entry);
      if (!item) fail("Notify.ItemMissing");
      const price = unitPriceCp(item, merchant, buyer.id) * count;
      total += price;
      lines.push({ entry, item, count, price });
    }
    if (!lines.length) fail("Notify.EmptyCart");
    const newCurrency = payFrom(buyer.system.currency, total);
    if (!newCurrency) fail("Notify.NoFunds");

    const record = {
      id: randomId(), type: "buy", label: `${buyer.name}: ${lines.map(l => `${l.count}× ${l.item.name}`).join(", ")}`,
      buyerUuid: buyer.uuid, created: [], updated: [], stockDelta: [], stockCreated: [],
      coinDelta: total, cashDelta: total / 100
    };
    await buyer.update({ "system.currency": newCurrency });
    for (const l of lines) {
      await giveItem(buyer, l.entry, l.count, record);
      if (!l.entry.infinite) { l.entry.qty -= l.count; record.stockDelta.push({ id: l.entry.id, delta: -l.count }); }
    }
    merchant.cash = Math.round((Number(merchant.cash) + total / 100) * 100) / 100;
    pushUndo(merchant, record);
    pushLog(merchant, `${t("Log.Buy")}: ${record.label} – ${fmtCp(total)}`);
    await setMerchant(mActor, merchant);

    const flavor = await pickLine(merchant.theme, "purchase", { owner: ownerName(mActor), name: buyer.name });
    await postCard(mActor, merchant, mActor.name,
      `<p class="dqm-flavor">${esc(flavor)}</p><ul>${lines.map(l => `<li>${l.count}× ${esc(l.item.name)}</li>`).join("")}</ul>
       <div class="dqm-sum"><span>${esc(t("Chat.Pays", { name: buyer.name }))}</span><b>${esc(fmtCp(total))}</b></div>`);
    return t("Notify.Bought");
  },

  /* ---------------- Verkaufen ---------------- */
  async sell(payload, user) {
    const { mActor, merchant, buyer } = await context(payload, user);
    const item = buyer.items.get(payload.itemId);
    if (!item) fail("Notify.ItemMissing");
    const bundle = await bundleSize(item);
    const offer = sellOffer(item, merchant, bundle, buyer.id);
    if (offer.reason) throw new UserError(offer.reason);
    const qty = Math.max(1, Math.min(Math.floor(payload.qty || 1), item.system.quantity || 1));
    let payout = sellTotalCp(offer, qty);
    if (payout <= 0) fail("Sell.Worthless");
    if (!merchant.unlimitedCash) payout = Math.min(payout, Math.round(merchant.cash * 100));
    if (payout <= 0) fail("Notify.NoCash");

    const record = {
      id: randomId(), type: "sell", label: `${buyer.name}: ${qty}× ${item.name}`, buyerUuid: buyer.uuid,
      created: [], updated: [], removed: [], stockDelta: [], stockCreated: [],
      coinDelta: -payout, cashDelta: merchant.unlimitedCash ? 0 : -payout / 100
    };
    const source = item._stats?.compendiumSource;
    const rest = (item.system.quantity || 1) - qty;
    if (rest > 0) {
      record.updated.push({ id: item.id, delta: -qty });
      await item.update({ "system.quantity": rest });
    } else {
      record.removed.push(item.toObject());
      await item.delete();
    }
    await buyer.update({ "system.currency": addTo(buyer.system.currency, payout) });

    const stockEntry = source ? merchant.stock.find(e => e.uuid === source) : merchant.stock.find(e => e.data?.name === item.name);
    const stockAdd = Math.floor(qty / bundle);   // Bündel zurück ins Lager, Reste behält der Händler für sich
    if (stockEntry) { if (!stockEntry.infinite) { stockEntry.qty += stockAdd; record.stockDelta.push({ id: stockEntry.id, delta: stockAdd }); } }
    else if (source && stockAdd > 0) {
      const id = randomId(); record.stockCreated.push(id);
      merchant.stock.push({ id, uuid: source, qty: stockAdd, infinite: false, hidden: false });
    } else if (!source) {
      const data = item.toObject(); delete data._id;
      foundry.utils.setProperty(data, "system.quantity", 1);
      foundry.utils.setProperty(data, "system.equipped", false);
      const id = randomId(); record.stockCreated.push(id);
      merchant.stock.push({ id, data, qty, infinite: false, hidden: false });
    }
    if (!merchant.unlimitedCash) merchant.cash = Math.round((merchant.cash - payout / 100) * 100) / 100;
    pushUndo(merchant, record);
    pushLog(merchant, `${t("Log.Sell")}: ${record.label} – ${fmtCp(payout)}`);
    await setMerchant(mActor, merchant);

    const sellFlavor = await pickLine(merchant.theme, "sell", { owner: ownerName(mActor), name: buyer.name, item: displayName(item) });
    await postCard(mActor, merchant, mActor.name,
      `<p class="dqm-flavor">${esc(sellFlavor)}</p>
       <div class="dqm-sum"><span>${esc(t("Chat.Receives", { name: buyer.name }))}</span><b>${esc(fmtCp(payout))}</b></div>`);
    return t("Notify.SoldN", { qty, name: displayName(item) });
  },

  /* ---------------- Feilschen ---------------- */
  async haggle(payload, user) {
    const { mActor, merchant, buyer } = await context(payload, user);
    if (haggleFor(merchant, buyer.id)) fail("Notify.HaggleUsed");
    const dc = mActor.system?.skills?.ins?.passive ?? 10;
    const total = Number(payload.total) || 0;
    const margin = total - dc;
    let mod, key, mood = merchant.mood;
    if (payload.nat === 20) { mod = -0.20; key = "Crit"; mood = "friendly"; }
    else if (payload.nat === 1) { mod = 0.10; key = "Fumble"; mood = "angry"; }
    else if (margin >= 5) { mod = -0.15; key = "Great"; }
    else if (margin >= 0) { mod = -0.10; key = "Success"; }
    else if (margin > -5) { mod = 0; key = "Fail"; }
    else { mod = 0.10; key = "Bad"; mood = "angry"; }
    if (payload.skill === "itm" && mod < 0 && mood !== "angry") mood = "irritated";
    merchant.haggle = [
      ...haggleList(merchant).filter(h => h.actorId !== buyer.id && h.day === dayIndex()),
      { actorId: buyer.id, day: dayIndex(), mod, total, nat: payload.nat, skill: payload.skill }
    ];
    merchant.mood = mood;
    pushLog(merchant, `${t("Log.Haggle")}: ${buyer.name} – ${total} vs ${dc} → ${Math.round(mod * 100)} %`);
    await setMerchant(mActor, merchant);
    const skill = game.i18n.localize(CONFIG.DND5E.skills[payload.skill]?.label ?? payload.skill);
    const quote = await pickLine(merchant.theme, mod < 0 ? "haggleGood" : "haggleBad", { owner: ownerName(mActor), name: buyer.name });
    await postCard(mActor, merchant, t("Chat.HaggleTitle", { skill }),
      `<p class="dqm-flavor">${esc(t("Chat.HaggleFlavor", { name: buyer.name, owner: ownerName(mActor) }))}</p>
       ${quote ? `<p class="dqm-quote">${esc(quote)}</p>` : ""}
       <div class="dqm-sum"><span>${esc(t("Chat.HaggleRoll", { total }))}</span><b>${esc(t(`Haggle.Result.${key}`))}</b></div>`);
    return t(`Haggle.Result.${key}`);
  },

  /* ---------------- Dienstleistung buchen ---------------- */
  async service(payload, user) {
    const { mActor, merchant, buyer } = await context(payload, user);
    const service = [...merchant.services, ...merchant.spells].find(s => s.id === payload.serviceId);
    if (!service) fail("Notify.ItemMissing");
    const giveSrc = service.effect === "giveItem" ? await loadItem(service.itemUuid) : null;
    const target = payload.targetItemId ? buyer.items.get(payload.targetItemId) : null;
    if (needsTarget(service) && !target) fail("Notify.NoTarget");
    const price = servicePriceCp(service, merchant, buyer.id, giveSrc);
    const newCurrency = payFrom(buyer.system.currency, price);
    if (!newCurrency) fail("Notify.NoFunds");

    const record = {
      id: randomId(), type: "service", label: `${buyer.name}: ${service.name}`, buyerUuid: buyer.uuid,
      created: [], updated: [], coinDelta: price, cashDelta: price / 100, orderId: null
    };
    await buyer.update({ "system.currency": newCurrency });
    merchant.cash = Math.round((Number(merchant.cash) + price / 100) * 100) / 100;

    let body;
    const owner = ownerName(mActor);
    if (service.kind === "order") {
      const readyDay = dayIndex() + (Number(service.days) || 1);
      record.orderId = randomId();
      merchant.orders = [...merchant.orders, {
        id: record.orderId, buyerUuid: buyer.uuid, buyerName: buyer.name, serviceId: service.id, serviceName: service.name,
        targetItemId: target?.id ?? null, targetName: target ? displayName(target) : (giveSrc?.name ?? null), readyDay, done: false
      }];
      body = `<p class="dqm-flavor">${esc(t("Chat.OrderTaken", { service: service.name, target: target ? displayName(target) : (giveSrc?.name ?? "") }))}</p>
              <p>${esc(t("Chat.OrderReady", { days: service.days || 1 }))}</p>`;
    } else if (identifies(service) && target?.system?.identified === false) {
      record.identified = { itemId: target.id };
      const oldName = displayName(target);
      await target.update({ "system.identified": true });
      body = `<p class="dqm-flavor">${esc(t("Chat.Identify", { owner, old: oldName, name: target.name }))}</p>`;
    } else if (service.kind === "spell") {
      body = `<p class="dqm-flavor">${esc(t("Chat.CastsSpell", { owner, spell: service.name, level: service.level, name: buyer.name }))}</p>`;
    } else {
      body = `<p class="dqm-flavor">${esc(t("Chat.ServiceDone", { owner, service: service.name }))}</p>`;
    }
    pushUndo(merchant, record);
    pushLog(merchant, `${t("Log.Service")}: ${record.label} – ${fmtCp(price)}`);
    await setMerchant(mActor, merchant);
    await postCard(mActor, merchant, mActor.name,
      `${body}<div class="dqm-sum"><span>${esc(t("Chat.Pays", { name: buyer.name }))}</span><b>${esc(fmtCp(price))}</b></div>`);
    return t("Notify.ServiceBooked");
  },

  /* ---------------- Zauber des NSCs wirken lassen ---------------- */
  async spell(payload, user) {
    const { mActor, merchant, buyer } = await context(payload, user);
    const item = mActor.items.get(payload.spellItemId);
    if (!item || item.type !== "spell" || !merchant.spellOffer?.[item.id]) fail("Notify.ItemMissing");
    const avail = spellAvailability(mActor, item);
    const castLevel = Number(payload.castLevel ?? item.system.level) || 0;
    if (!avail.levels.includes(castLevel)) fail("Spell.NoSlots", { name: mActor.name });
    const kind = spellEffectKind(item);
    const target = payload.targetItemId ? buyer.items.get(payload.targetItemId) : null;
    if (kind === "identify" && target?.system?.identified !== false) fail("Notify.NoTarget");
    if (kind === "condition" && !removableConditions(item, buyer).includes(payload.statusId)) fail("Spell.NoCondition");
    const price = spellPriceCp(castLevel, merchant, buyer.id);
    const newCurrency = payFrom(buyer.system.currency, price);
    if (!newCurrency) fail("Notify.NoFunds");

    await buyer.update({ "system.currency": newCurrency });
    merchant.cash = Math.round((Number(merchant.cash) + price / 100) * 100) / 100;
    const record = {
      id: randomId(), type: "spell", label: `${buyer.name}: ${item.name}`, buyerUuid: buyer.uuid,
      created: [], updated: [], coinDelta: price, cashDelta: price / 100,
      spellRefund: await consumeSpell(mActor, item, castLevel)
    };
    const owner = ownerName(mActor);
    let body;
    if (kind === "identify" && target) {
      record.identified = { itemId: target.id };
      const oldName = displayName(target);
      await target.update({ "system.identified": true });
      body = t("Chat.Identify", { owner, old: oldName, name: target.name });
    } else if (kind === "heal") {
      const res = await castHeal(item, buyer, castLevel, mActor.name);
      record.healed = res.healed;
      record.ended = res.ended;
      body = t("Spell.Healed", { owner, spell: item.name, name: buyer.name, hp: res.healed, roll: res.total })
        + (res.ended.length ? " " + t("Spell.AlsoEnded", { list: res.ended.map(conditionLabel).join(", ") }) : "");
    } else if (kind === "condition") {
      await endCondition(buyer, payload.statusId);
      record.ended = [payload.statusId];
      body = t("Spell.Ended", { owner, spell: item.name, name: buyer.name, condition: conditionLabel(payload.statusId) });
    } else {
      body = t("Chat.CastsSpell", { owner, spell: item.name, level: castLevel, name: buyer.name });
    }
    pushUndo(merchant, record);
    pushLog(merchant, `${t("Log.Service")}: ${record.label} – ${fmtCp(price)}`);
    await setMerchant(mActor, merchant);
    await postCard(mActor, merchant, mActor.name,
      `<p class="dqm-flavor">${esc(body)}</p><div class="dqm-sum"><span>${esc(t("Chat.Pays", { name: buyer.name }))}</span><b>${esc(fmtCp(price))}</b></div>`);
    if (kind === "card") await postSpellCard(item);
    return t("Notify.ServiceBooked");
  },

  /* ---------------- Anfertigung in Auftrag geben ---------------- */
  async craft(payload, user) {
    const { mActor, merchant, buyer } = await context(payload, user);
    const cfg = craftSettings(merchant);
    if (!cfg.enabled || !uuidAllowed(payload.itemUuid, merchant)) fail("Craft.NotOffered");
    const item = await loadItem(payload.itemUuid);
    if (!item || !isCraftable(item, cfg.types)) fail("Craft.NotOffered");
    const q = craftQuote(item, merchant, buyer.id, { silver: !!payload.silver });
    const newCurrency = payFrom(buyer.system.currency, q.deposit);
    if (!newCurrency) fail("Notify.NoFunds");
    await buyer.update({ "system.currency": newCurrency });
    merchant.cash = Math.round((Number(merchant.cash) + q.deposit / 100) * 100) / 100;
    const orderId = randomId();
    const customName = String(payload.customName ?? "").trim().slice(0, 80);
    merchant.orders = [...merchant.orders, {
      id: orderId, kind: "craft", buyerUuid: buyer.uuid, buyerName: buyer.name,
      serviceId: null, serviceName: t("Craft.Name"), itemUuid: item.uuid,
      targetName: customName ? `${customName} (${item.name})` : item.name,
      customName, silver: q.silver > 0, totalCp: q.total, paidCp: q.deposit,
      readyDay: dayIndex() + q.days, done: false
    }];
    const record = {
      id: randomId(), type: "craft", label: `${buyer.name}: ${t("Craft.Name")} ${item.name}`, buyerUuid: buyer.uuid,
      created: [], updated: [], coinDelta: q.deposit, cashDelta: q.deposit / 100, orderId
    };
    pushUndo(merchant, record);
    pushLog(merchant, `${t("Craft.Name")}: ${record.label} – ${fmtCp(q.deposit)}`);
    await setMerchant(mActor, merchant);
    await postCard(mActor, merchant, mActor.name,
      `<p class="dqm-flavor">${esc(t("Craft.Taken", { owner: ownerName(mActor), item: customName || item.name, days: q.days }))}</p>
       <div class="dqm-sum"><span>${esc(t("Craft.Deposit", { name: buyer.name }))}</span><b>${esc(fmtCp(q.deposit))}</b></div>
       <p class="dqm-hint">${esc(t("Craft.RestLater", { rest: fmtCp(q.rest) }))}</p>`);
    return t("Notify.ServiceBooked");
  },

  /* ---------------- Auftrag abholen ---------------- */
  async pickup(payload, user) {
    const { mActor, merchant, buyer } = await context(payload, user);
    const order = merchant.orders.find(o => o.id === payload.orderId && o.buyerUuid === buyer.uuid);
    if (!order || order.done) fail("Notify.ItemMissing");
    if (dayIndex() < order.readyDay) fail("Notify.NotReady");
    const service = merchant.services.find(s => s.id === order.serviceId);
    let text = t("Chat.Pickup", { name: buyer.name, service: order.serviceName });
    if (order.kind === "craft") {
      const rest = Math.max(0, (order.totalCp ?? 0) - (order.paidCp ?? 0));
      const newCurrency = payFrom(buyer.system.currency, rest);
      if (!newCurrency) fail("Craft.NoFundsRest", { rest: fmtCp(rest) });
      const doc = await fromUuid(order.itemUuid);
      if (!doc) fail("Notify.ItemMissing");
      await buyer.update({ "system.currency": newCurrency });
      merchant.cash = Math.round((Number(merchant.cash) + rest / 100) * 100) / 100;
      const [created] = await buyer.createEmbeddedDocuments("Item", [craftedItemData(doc, order, ownerName(mActor))]);
      order.paidCp = order.totalCp;
      text = t("Craft.PickedUp", { owner: ownerName(mActor), item: created?.name ?? doc.name })
        + (rest ? " " + t("Craft.PaidRest", { name: buyer.name, rest: fmtCp(rest) }) : "");
      pushLog(merchant, `${t("Craft.Name")}: ${buyer.name} – ${created?.name ?? doc.name} – ${fmtCp(rest)}`);
    } else if (service?.effect === "silver") {
      const item = buyer.items.get(order.targetItemId);
      if (item) {
        const props = new Set(item.system.properties ?? []);
        props.add("sil");
        await item.update({ "system.properties": [...props] });
        text = t("Chat.PickupSilver", { owner: ownerName(mActor), item: item.name });
      }
    } else if (service?.effect === "giveItem" && service.itemUuid) {
      await giveItem(buyer, service.itemUuid, 1, null);
      text = t("Chat.PickupItem", { owner: ownerName(mActor), item: order.targetName ?? "" });
    }
    order.done = true;
    merchant.orders = merchant.orders.filter(o => !o.done || o.id === order.id).slice(-30);
    await setMerchant(mActor, merchant);
    await postCard(mActor, merchant, mActor.name, `<p class="dqm-flavor">${esc(text)}</p>`);
    return t("Notify.PickedUp");
  }
};

/* ================================================================== */
/*  Hilfen, auch fürs Ladenfenster                                      */
/* ================================================================== */

export function needsTarget(service) {
  return !!service.target || identifies(service);
}

/** Bestimmt der Dienst einen unbekannten Gegenstand? (Zauber „Identifizieren“ oder Dienst mit effect "identify") */
export function identifies(service) {
  return service.effect === "identify" || (service.kind === "spell" && service.identifier === "identify");
}

export function serviceTargets(service, buyer, merchant) {
  if (!buyer || !needsTarget(service)) return null;
  const busy = new Set(merchant.orders.filter(o => !o.done).map(o => o.targetItemId));
  const target = service.target ?? "unidentified";
  return buyer.items.filter(i => {
    if (busy.has(i.id)) return false;
    if (target === "unidentified") return i.system?.identified === false;
    if ((target === "weapon" || target === "armor") && !isSellable(i)) return false; // keine Waffenlosen Schläge o. Ä.
    if (target === "weapon") return i.type === "weapon" && !(service.effect === "silver" && i.system.properties?.has?.("sil"));
    if (target === "armor") return itemCategory(i) === "armor";
    return false;
  });
}

/** Ankaufsangebot pro Stück; reason ist gesetzt, wenn der Händler nicht kauft. */
export function sellOffer(item, merchant, bundle = 1, actorId = null) {
  if (!isSellable(item)) return { reason: t("Sell.NotTradeable") };
  if (item.system?.equipped) return { reason: t("Sell.Equipped") };
  if (merchant.orders?.some(o => !o.done && o.targetItemId === item.id)) return { reason: t("Sell.InWork") };
  const cat = itemCategory(item);
  const pct = merchant.buy?.[cat];
  if (pct === null || pct === undefined || pct === "") return { reason: t("Sell.NotBuying", { cat: t(`Category.${cat}`) }) };
  if (!merchant.buyMagic && item.system?.properties?.has?.("mgc")) return { reason: t("Sell.NoMagic") };
  const base = itemBaseCp(item);
  // Feilschen wirkt spiegelbildlich: −10 % beim Kauf ⇒ +10 % beim Ankauf (gescheitert: umgekehrt).
  const h = actorId ? haggleFor(merchant, actorId) : null;
  const eff = Math.max(0, Number(pct) * (1 - (h?.mod ?? 0)));
  return { unitCp: (base / (bundle || 1)) * eff / 100, pct: Math.round(eff * 10) / 10, bundle: bundle || 1 };
}

/** Erlös für eine Menge, auf ganze Kupfer abgerundet (auch 10 Fackeln à 0,4 KM ergeben 4 KM). */
export function sellTotalCp(offer, qty) {
  return offer?.unitCp ? Math.floor(offer.unitCp * qty + 1e-9) : 0;
}

/* ================================================================== */
/*  SL-Werkzeuge (laufen lokal beim SL)                                 */
/* ================================================================== */

/**
 * Letzte Laden-Transaktion zurücknehmen. Arbeitet mit Differenzen (Münzen, Mengen, Lager, Kasse),
 * damit spätere Vorgänge – etwa ein Tausch unter Spielern – nicht mit überschrieben werden.
 * Ältere Einträge (v0.2) enthalten noch Momentaufnahmen und werden wie früher behandelt.
 */
export async function undoLast(mActor) {
  const merchant = getMerchant(mActor);
  const rec = merchant.undo?.[0];
  if (!rec) return ui.notifications.warn(t("Notify.NothingToUndo"));
  const buyer = rec.buyerUuid ? await fromUuid(rec.buyerUuid) : null;
  const legacy = rec.coinDelta === undefined;
  if (buyer) {
    let currency = rec.prevCurrency;
    if (!legacy) {
      currency = { ...buyer.system.currency };
      if (rec.coinDelta > 0) currency = addTo(currency, rec.coinDelta);
      else if (rec.coinDelta < 0) {
        currency = payFrom(currency, -rec.coinDelta);
        if (!currency) return ui.notifications.warn(t("Notify.UndoNoFunds", { name: buyer.name, amount: fmtCp(-rec.coinDelta) }));
      }
    }
    await buyer.update({ "system.currency": currency });
    if (rec.created?.length) await buyer.deleteEmbeddedDocuments("Item", rec.created.filter(id => buyer.items.has(id)));
    for (const u of rec.updated ?? []) {
      const it = buyer.items.get(u.id);
      if (!it) continue;
      if (u.delta === undefined) { await it.update({ "system.quantity": u.prevQty }); continue; }
      const q = (it.system.quantity ?? 1) - u.delta;
      if (q > 0) await it.update({ "system.quantity": q });
      else await it.delete();
    }
    if (rec.removed?.length) {
      // Erst aufteilen, dann anlegen – sonst würde ein gerade wiederhergestelltes Item als „belegt“ gelten und doppelt entstehen.
      const free = rec.removed.filter(d => !buyer.items.has(d._id));
      const taken = rec.removed.filter(d => buyer.items.has(d._id)).map(d => { const c = { ...d }; delete c._id; return c; });
      if (free.length) await buyer.createEmbeddedDocuments("Item", free, { keepId: true });
      if (taken.length) await buyer.createEmbeddedDocuments("Item", taken);
    }
    if (rec.identified) await buyer.items.get(rec.identified.itemId)?.update({ "system.identified": false });
    if (rec.healed) await buyer.applyDamage(rec.healed);   // Heilung zurücknehmen = gleich viel Schaden
    for (const s of rec.ended ?? []) await restoreCondition(buyer, s);
  }
  if (rec.stockDelta || rec.stockCreated) {
    for (const d of rec.stockDelta ?? []) {
      const e = merchant.stock.find(x => x.id === d.id);
      if (e && !e.infinite) e.qty = Math.max(0, (e.qty ?? 0) - d.delta);
    }
    if (rec.stockCreated?.length) merchant.stock = merchant.stock.filter(e => !rec.stockCreated.includes(e.id));
  } else if (rec.prevStock) merchant.stock = rec.prevStock;
  if (rec.cashDelta !== undefined) merchant.cash = Math.round((Number(merchant.cash) - rec.cashDelta) * 100) / 100;
  else if (rec.prevCash !== undefined) merchant.cash = rec.prevCash;
  if (rec.spellRefund) await refundSpell(mActor, rec.spellRefund);
  if (rec.orderId) merchant.orders = merchant.orders.filter(o => o.id !== rec.orderId);
  else if (rec.prevOrders) merchant.orders = rec.prevOrders;
  merchant.undo = merchant.undo.slice(1);
  pushLog(merchant, `${t("Log.Undo")}: ${rec.label}`);
  await setMerchant(mActor, merchant);
  await ChatMessage.create({ content: `<p><i>${esc(t("Chat.Undone", { label: rec.label }))}</i></p>`, speaker: { alias: game.user.name } });
}

export async function resetHaggle(mActor) {
  const merchant = getMerchant(mActor);
  merchant.haggle = [];
  merchant.mood = "friendly";
  await setMerchant(mActor, merchant);
}

/** Nachschub aus den hinterlegten Zufallstabellen – ohne Tabellen, aber mit Ortsgröße: Sortiment des Themes würfeln. */
export async function restock(mActor, { manual = false } = {}) {
  const merchant = getMerchant(mActor);
  if (!merchant.tables?.length && merchant.settlement) {
    const res = await rollAssortment(merchant, { mode: merchant.restock?.mode === "reroll" ? "replace" : "fill" });
    const added = new Map(res?.added ?? []);
    return finishRestock(mActor, merchant, added, manual);
  }
  const drawn = [];
  for (const { uuid, formula } of merchant.tables ?? []) {
    const table = await fromUuid(uuid);
    if (!table?.roll) continue;
    let n = 1;
    try { n = Math.max(0, (await new Roll(formula || "1").evaluate()).total); } catch { n = 1; }
    for (let i = 0; i < n; i++) {
      const { results } = await table.roll();
      for (const r of results) {
        const ru = r.documentUuid;
        if (!ru) continue;
        const doc = await loadItem(ru);
        if (doc) drawn.push(doc);
      }
    }
  }
  if (merchant.restock?.mode === "reroll" && drawn.length) {
    merchant.stock = merchant.stock.filter(e => e.infinite || e.locked);
  }
  const added = new Map();
  for (const doc of drawn) {
    const entry = merchant.stock.find(e => e.uuid === doc.uuid);
    if (entry) { if (!entry.infinite) entry.qty += 1; }
    else merchant.stock.push({ id: randomId(), uuid: doc.uuid, qty: 1, infinite: false, hidden: false });
    added.set(doc.name, (added.get(doc.name) ?? 0) + 1);
  }
  return finishRestock(mActor, merchant, added, manual);
}

async function finishRestock(mActor, merchant, added, manual) {
  merchant.lastRestockDay = dayIndex();
  pushLog(merchant, `${t("Log.Restock")}: ${[...added].map(([n, c]) => `${n} +${c}`).join(", ") || "–"}`);
  await setMerchant(mActor, merchant);
  if (manual || added.size) {
    await postCard(mActor, merchant, t("Chat.RestockTitle", { name: mActor.name }),
      added.size ? `<ul>${[...added].map(([n, c]) => `<li>${esc(n)} +${c}</li>`).join("")}</ul>` : `<p>${esc(t("Chat.RestockNone"))}</p>`,
      { whisperGM: true });
  }
}

/** Tageswechsel: Feilschen verfällt (tagesgebunden), Stimmung beruhigt sich, fertige Aufträge, automatischer Nachschub. */
export async function onNewDay() {
  if (!activeGM()?.isSelf) return;
  const today = dayIndex();
  for (const actor of game.actors.filter(isMerchant)) {
    const merchant = getMerchant(actor);
    if (merchant.lastDay === null || merchant.lastDay === undefined) {
      merchant.lastDay = today;
      merchant.lastRestockDay ??= today;
      await setMerchant(actor, merchant);
      continue;
    }
    const lastDay = merchant.lastDay;
    if (today <= lastDay) continue;
    for (const o of merchant.orders.filter(o => !o.done && o.readyDay <= today && o.readyDay > lastDay)) {
      await postCard(actor, merchant, actor.name, `<p class="dqm-flavor">${esc(t("Chat.OrderIsReady", { service: o.serviceName, name: o.buyerName }))}</p>`);
    }
    merchant.mood = "friendly";
    merchant.lastDay = today;
    if (merchant.spellRestore !== false && actor.items.some(i => i.type === "spell")) await restoreSpells(actor);
    const every = merchant.restock?.auto === "weekly" ? 7 : merchant.restock?.auto === "daily" ? 1 : 0;
    const due = every && (merchant.tables?.length || merchant.settlement) && (today - (merchant.lastRestockDay ?? lastDay)) >= every;
    await setMerchant(actor, merchant);
    if (due) await restock(actor);
  }
}

export { walletCp, THEMES };
