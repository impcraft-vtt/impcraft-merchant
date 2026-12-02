import { migrateLegacy } from "./migrate.mjs";
import { MODULE_ID, LEGACY_ID } from "./constants.mjs";
import { isMerchant, t, clearItemCache, currentHour } from "./data.mjs";
import { registerSocket, onNewDay, restock } from "./transactions.mjs";
import { ShopApp } from "./apps/shop-app.mjs";
import { MerchantConfig } from "./apps/config-app.mjs";
import { canHandOver, openGiveItem, openTradeMenu, setTradeApp, userFor, isPlayerCharacter } from "./trade.mjs";
import { TradeApp } from "./apps/trade-app.mjs";
import { TemplatesApp } from "./apps/templates-app.mjs";
import { API_VERSION, listThemes, listMerchantTemplates, listSettlements, createMerchant, rollStock } from "./api.mjs";
import { SETTING as TEMPLATES } from "./registry.mjs";

/* ------------------------------------------------------------------ */
/*  Öffentliche Funktionen                                              */
/* ------------------------------------------------------------------ */

/** Laden für einen Händler-Akteur öffnen (immer der Basis-Akteur, nie ein Token-Klon). */
export function openShop(actor, options = {}) {
  const base = actor?.isToken ? (game.actors.get(actor.id) ?? actor) : actor;
  if (!isMerchant(base)) {
    if (game.user.isGM) return openConfig(base);
    return ui.notifications.warn(t("Notify.NoMerchant"));
  }
  return ShopApp.openFor(base, options);
}

export function openConfig(actor) {
  if (!game.user.isGM || !actor) return;
  const base = actor.isToken ? (game.actors.get(actor.id) ?? actor) : actor;
  return MerchantConfig.openFor(base);
}

/* ------------------------------------------------------------------ */
/*  Init                                                                */
/* ------------------------------------------------------------------ */

Hooks.once("init", () => {
  // Öffentliche API schon in init, damit andere Module sie in ihrem ready sicher vorfinden.
  game.modules.get(MODULE_ID).api = {
    apiVersion: API_VERSION,
    openShop, openConfig, restock, openTradeMenu, openGiveItem,
    openTemplates: () => new TemplatesApp().render({ force: true }),
    listThemes, listMerchantTemplates, listSettlements, createMerchant, rollStock
  };
  game.settings.registerMenu(MODULE_ID, "templatesMenu", {
    name: "DQM.Settings.Templates.Name",
    label: "DQM.Settings.Templates.Label",
    hint: "DQM.Settings.Templates.Hint",
    icon: "fa-solid fa-layer-group",
    type: TemplatesApp,
    restricted: true
  });
  game.settings.register(MODULE_ID, TEMPLATES, {
    scope: "world", config: false, type: Object, default: {},
    onChange: () => {
      ShopApp.renderAll();
      for (const app of MerchantConfig.instances.values()) if (app.rendered) app.render();
    }
  });
  game.settings.register(MODULE_ID, "respectHours", {
    name: "DQM.Settings.RespectHours.Name",
    hint: "DQM.Settings.RespectHours.Hint",
    scope: "world", config: true, type: Boolean, default: false,
    onChange: () => ShopApp.renderAll()
  });
  game.settings.register(MODULE_ID, "spellPrices", {
    name: "DQM.Settings.SpellPrices.Name",
    hint: "DQM.Settings.SpellPrices.Hint",
    scope: "world", config: true, type: String,
    default: "10, 50, 150, 300, 750, 1500, 3000, 6000, 12000, 25000",
    onChange: () => ShopApp.renderAll()
  });
  game.settings.register(MODULE_ID, "tradeRange", {
    name: "DQM.Settings.TradeRange.Name",
    hint: "DQM.Settings.TradeRange.Hint",
    scope: "world", config: true, type: Number, default: 2
  });
  game.settings.register(MODULE_ID, "tradeInCombat", {
    name: "DQM.Settings.TradeInCombat.Name",
    hint: "DQM.Settings.TradeInCombat.Hint",
    scope: "world", config: true, type: Boolean, default: false
  });
  game.settings.register(MODULE_ID, "goodsLanguage", {
    name: "DQM.Settings.GoodsLanguage.Name",
    hint: "DQM.Settings.GoodsLanguage.Hint",
    scope: "world", config: true, type: String, default: "auto",
    choices: { auto: "DQM.Settings.GoodsLanguage.auto", de: "DQM.Settings.GoodsLanguage.de", en: "DQM.Settings.GoodsLanguage.en" },
    onChange: () => import("./stock.mjs").then(m => m.clearStockCache())
  });
  game.settings.register(MODULE_ID, "legacyMigrated", { scope: "world", config: false, type: Boolean, default: false });
});

Hooks.once("ready", async () => {
  if (game.system.id !== "dnd5e") {
    console.warn(`${MODULE_ID} | Dieses Modul ist nur für dnd5e gedacht.`);
    return;
  }
  registerSocket(openShop);
  setTradeApp(TradeApp);
  if (game.modules.get(LEGACY_ID)?.active) ui.notifications.warn(game.i18n.localize("DQM.Migrate.OldActive"), { permanent: true });
  await migrateLegacy();
  onNewDay();
});

/* ------------------------------------------------------------------ */
/*  Doppelklick auf Händler-Token öffnet den Laden                      */
/* ------------------------------------------------------------------ */

const PATCHED = Symbol.for("impcraft-merchant.tokenPatch");

/**
 * Foundry merkt sich die Klick-Funktionen eines Tokens, wenn er gezeichnet wird.
 * Deshalb muss der Eingriff VOR dem ersten Zeichnen der Szene passieren ("setup"),
 * sonst reagieren beim Laden schon vorhandene Tokens weiter mit dem normalen Bogen.
 */
function patchTokenClass(Cls) {
  const proto = Cls?.prototype;
  if (!proto || Object.prototype.hasOwnProperty.call(proto, PATCHED)) return false;
  const origCanView = proto._canView;
  const origClick2 = proto._onClickLeft2;

  proto._canView = function (user, event) {
    if (isMerchant(this.document?.actor ?? this.actor)) return true;
    return origCanView.call(this, user, event);
  };

  proto._onClickLeft2 = function (event) {
    const actor = this.document?.actor ?? this.actor;
    const shift = event?.shiftKey ?? event?.data?.originalEvent?.shiftKey;
    if (isMerchant(actor) && !(game.user.isGM && shift)) {
      const base = game.actors.get(this.document.actorId) ?? actor;
      return openShop(base, { tokenUuid: this.document.uuid });
    }
    return origClick2.call(this, event);
  };
  proto[PATCHED] = true;
  return true;
}

Hooks.once("setup", () => patchTokenClass(CONFIG.Token.objectClass));

/* Falls ein anderes Modul später eine eigene Token-Klasse setzt: nachziehen und vorhandene Tokens neu zeichnen. */
Hooks.on("canvasReady", () => {
  if (patchTokenClass(CONFIG.Token.objectClass)) canvas.tokens?.draw?.();
});

/* ------------------------------------------------------------------ */
/*  Kopfzeilen-Knopf im Akteursbogen (nur SL)                            */
/* ------------------------------------------------------------------ */

Hooks.on("getHeaderControlsApplicationV2", (app, controls) => {
  const doc = app.document;
  if (doc?.documentName !== "Actor") return;
  const add = (action, icon, label, handler) => {
    if (controls.some(c => c.action === action)) return;
    if (app.options?.actions && !app.options.actions[action]) app.options.actions[action] = handler;
    controls.push({ icon, label, action, onClick: handler });
  };
  if (game.user.isGM) add("dqmConfigure", "fa-solid fa-store", game.i18n.localize("DQM.UI.MerchantConfig"), () => openConfig(doc));
  if (doc.isOwner && (doc.type === "character" || game.user.isGM)) add("dqmTrade", "fa-solid fa-handshake", game.i18n.localize("DQM.Trade.Header"), () => openTradeMenu(doc));
});

/* ------------------------------------------------------------------ */
/*  Geben: Kontextmenü im Bogen und Item auf einen Token ziehen         */
/* ------------------------------------------------------------------ */

Hooks.on("dnd5e.getItemContextOptions", (item, options) => {
  if (!item.actor?.isOwner || !(item.actor.type === "character" || game.user.isGM) || !canHandOver(item)) return;
  options.push({
    label: game.i18n.localize("DQM.Give.Menu"),
    icon: "fa-solid fa-hand-holding-hand",
    onClick: () => openGiveItem(item)
  });
});

Hooks.on("dropCanvasData", (cnv, data) => {
  if (data?.type !== "Item" || !data.uuid) return;
  const item = fromUuidSync(data.uuid);
  if (!item?.actor?.isOwner || !(item.actor.type === "character" || game.user.isGM) || !canHandOver(item)) return;
  const token = canvas.tokens.placeables.find(tk => tk.actor && tk.actor.uuid !== item.actor.uuid
    && tk.bounds?.contains(data.x, data.y) && (!tk.document.hidden || game.user.isGM));
  if (!token || !userFor(token.actor)) return;
  // Spielercharaktere: Basis-Akteur; NSCs: der Akteur des Tokens (bei unverknüpften Tokens dessen eigenes Inventar)
  const target = isPlayerCharacter(token.actor) ? (game.actors.get(token.document.actorId) ?? token.actor) : token.actor;
  openGiveItem(item, target);
  return false;
});

/* ------------------------------------------------------------------ */
/*  Live-Aktualisierung                                                 */
/* ------------------------------------------------------------------ */

const rerender = foundry.utils.debounce(() => ShopApp.renderAll(), 100);

Hooks.on("updateActor", (actor, changes) => {
  if (foundry.utils.hasProperty(changes, `flags.${MODULE_ID}`) || changes.system?.currency || changes.img || changes.name) rerender();
});
for (const hook of ["createItem", "updateItem", "deleteItem"]) {
  Hooks.on(hook, item => { if (item.parent?.documentName === "Actor") rerender(); });
}
Hooks.on("controlToken", () => rerender());
Hooks.on("updateToken", (doc, changes) => { if ("x" in changes || "y" in changes) rerender(); });
let lastHour = null;
Hooks.on("updateWorldTime", () => {
  onNewDay();
  // Nur bei Stundenwechsel neu zeichnen (Echtzeit-Uhren ticken sonst jede Sekunde).
  const h = currentHour();
  if (h !== lastHour) { lastHour = h; rerender(); }
});
Hooks.on("updateItem", item => { if (!item.parent) clearItemCache(); });

/* ------------------------------------------------------------------ */
/*  Hand-Symbol in der Inventarzeile des Charakterbogens                */
/* ------------------------------------------------------------------ */

Hooks.on("renderActorSheetV2", (app, element) => {
  const actor = app.document ?? app.actor;
  if (!actor?.isOwner || !(actor.type === "character" || game.user.isGM)) return;
  const root = element instanceof HTMLElement ? element : element?.[0];
  if (!root) return;
  for (const li of root.querySelectorAll("li.item[data-item-id]")) {
    const controls = li.querySelector(".item-controls");
    if (!controls || controls.querySelector(".dqm-give")) continue;
    const item = actor.items.get(li.dataset.itemId);
    if (!item || !canHandOver(item)) continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "unbutton config-button item-control dqm-give";
    btn.dataset.tooltip = "";
    btn.setAttribute("aria-label", game.i18n.localize("DQM.Give.Menu"));
    btn.innerHTML = `<i class="fa-solid fa-hand-holding-hand" inert></i>`;
    btn.addEventListener("click", ev => { ev.preventDefault(); ev.stopPropagation(); openGiveItem(item); });
    controls.prepend(btn);
  }
});

/* ------------------------------------------------------------------ */
/*  „Handeln“-Knopf an der Spielerliste                                 */
/* ------------------------------------------------------------------ */

/** Für wen handelt der Benutzer? Zugewiesener Charakter, sonst gewählter Token, sonst Auswahl. */
async function pickTradingActor() {
  const controlled = canvas?.tokens?.controlled.map(tk => tk.actor).filter(a => a?.isOwner) ?? [];
  if (controlled.length === 1) return controlled[0];
  if (!game.user.isGM && game.user.character) return game.user.character;
  const own = game.user.isGM ? [] : game.actors.filter(a => a.type === "character" && a.isOwner);
  if (own.length === 1) return own[0];
  if (!own.length) { ui.notifications.warn(t(game.user.isGM ? "Trade.PickTokenGM" : "Trade.NoOwnActor")); return null; }
  const options = own.map(a => `<option value="${a.id}">${foundry.utils.escapeHTML(a.name)}</option>`).join("");
  const id = await foundry.applications.api.DialogV2.prompt({
    window: { title: t("Trade.WhoTitle") },
    content: `<div class="dqm-form dqm-dialog"><label>${t("Trade.WhoLabel")}<select name="actor">${options}</select></label></div>`,
    ok: { label: t("Trade.Continue"), callback: (ev, b) => b.form.elements.actor.value },
    rejectClose: false
  });
  return id ? game.actors.get(id) : null;
}

Hooks.on("renderPlayers", (app, element) => {
  const root = element instanceof HTMLElement ? element : element?.[0];
  const active = root?.querySelector("#players-active") ?? root;
  if (!active || active.querySelector(".dqm-players-trade")) return;
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "dqm-players-trade";
  btn.innerHTML = `<i class="fa-solid fa-handshake" inert></i> ${t("Trade.Header")}`;
  btn.addEventListener("click", async ev => {
    ev.preventDefault();
    const actor = await pickTradingActor();
    if (actor) openTradeMenu(actor);
  });
  active.prepend(btn);
});

/* ------------------------------------------------------------------ */
/*  Reichweite pro Token: Eingabefeld in der Token-Konfiguration         */
/* ------------------------------------------------------------------ */

function injectRangeField(app, element) {
  const doc = app.document ?? app.token;
  const actor = doc?.actor ?? app.actor ?? doc?.parent;
  if (!game.user.isGM || !isMerchant(actor)) return;
  const root = element instanceof HTMLElement ? element : element?.[0];
  if (!root || root.querySelector(".dqm-token-range")) return;
  const tab = root.querySelector('.tab[data-tab="identity"]') ?? root.querySelector(".tab") ?? root.querySelector("form");
  if (!tab) return;
  const value = foundry.utils.getProperty(doc, `flags.${MODULE_ID}.range`) ?? "";
  const group = document.createElement("div");
  group.className = "form-group dqm-token-range";
  group.innerHTML = `<label>${t("Token.Range")}</label>
    <div class="form-fields"><input type="number" min="0" step="1" name="flags.${MODULE_ID}.range" value="${value}" placeholder="${foundry.utils.escapeHTML(String(getMerchantRange(actor)))}"></div>
    <p class="hint">${t("Token.RangeHint")}</p>`;
  tab.append(group);
}
function getMerchantRange(actor) {
  return actor?.getFlag?.(MODULE_ID, "merchant")?.range ?? 2;
}
Hooks.on("renderTokenConfig", injectRangeField);
Hooks.on("renderPrototypeTokenConfig", injectRangeField);
