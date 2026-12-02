import { MODULE_ID, CATEGORIES, HAGGLE_SKILLS } from "../constants.mjs";
import { applyPalette } from "../palette.mjs";
import {
  t, esc, getMerchant, themeOf, stockItem, itemCategory, itemBaseCp, itemRarity, displayName,
  unitPriceCp, servicePriceCp, fmtCp, fmtCpHtml, walletCp, currencyIcon, buyerActor, isOpen, inRange, haggleFor, dayIndex,
  isSellable, loadItem, bundleSize, setMerchant, openSettings, closedSign
} from "../data.mjs";
import { request, sellOffer, sellTotalCp, serviceTargets, undoLast, resetHaggle, restock, showToAll } from "../transactions.mjs";
import { merchantSpells, spellPriceCp, removableConditions, conditionLabel } from "../spells.mjs";
import { craftSettings, craftableList, craftQuote, commissionType } from "../craft.mjs";
import { pickLine, pickSign, MOOD_SLOT, signList } from "../registry.mjs";

const { ApplicationV2 } = foundry.applications.api;
const WIDTH = 1000;

export class ShopApp extends ApplicationV2 {

  static instances = new Map();

  static openFor(actor, { tokenUuid = null, shown = false } = {}) {
    let app = this.instances.get(actor.id);
    if (!app) {
      app = new this({ id: `dqm-shop-${actor.id}` }, actor);
      this.instances.set(actor.id, app);
    }
    if (tokenUuid) app.tokenUuid = tokenUuid;
    app.shown = shown;
    app.greeting = null;
    app.render({ force: true });
    return app;
  }

  static renderAll() {
    for (const app of this.instances.values()) if (app.rendered) app.render();
  }

  constructor(options, actor) {
    super(options);
    this.actor = actor;
    this.tokenUuid = null;
    this.tab = "buy";
    this.cart = new Map();
    this.openRow = null;
    this.filter = "";
    this.typeFilter = "all";
    this.greeting = null;
  }

  static DEFAULT_OPTIONS = {
    classes: ["impcraft-merchant", "dqm-shop"],
    window: { icon: "fa-solid fa-store", resizable: true },
    position: { width: WIDTH, height: 800 },
    actions: {
      dqmTab: ShopApp.#onTab,
      add: ShopApp.#onAdd,
      plus: ShopApp.#onPlus,
      minus: ShopApp.#onMinus,
      pay: ShopApp.#onPay,
      row: ShopApp.#onRow,
      sell: ShopApp.#onSell,
      haggle: ShopApp.#onHaggle,
      book: ShopApp.#onBook,
      pickup: ShopApp.#onPickup,
      gmConfig: ShopApp.#onGmConfig,
      gmRestock: ShopApp.#onGmRestock,
      gmUndo: ShopApp.#onGmUndo,
      gmResetHaggle: ShopApp.#onGmResetHaggle,
      gmShowAll: ShopApp.#onGmShowAll,
      gmOpenMode: ShopApp.#onGmOpenMode,
      gmAutoHours: ShopApp.#onGmAutoHours,
      gmSign: ShopApp.#onGmSign,
      gmSignRandom: ShopApp.#onGmSignRandom,
      typeFilter: ShopApp.#onTypeFilter,
      castSpell: ShopApp.#onCastSpell,
      craft: ShopApp.#onCraft,
      gmStock: ShopApp.#onGmStock,
      gmHide: ShopApp.#onGmHide,
      gmRemove: ShopApp.#onGmRemove
    }
  };

  get title() { return this.actor?.name ?? t("UI.Shop"); }

  /** Feste Breite, nur die Höhe ist veränderbar (Banner 2000 × 450 passt immer exakt). */
  setPosition(position = {}) {
    position.width = WIDTH;
    return super.setPosition(position);
  }

  async close(options) {
    ShopApp.instances.delete(this.actor.id);
    return super.close(options);
  }

  /* ---------------------------------------------------------------- */

  get token() { return this.tokenUuid ? fromUuidSync(this.tokenUuid) : null; }

  baseRequest() {
    const buyer = buyerActor();
    return { merchantUuid: this.actor.uuid, buyerUuid: buyer?.uuid ?? null, tokenUuid: this.tokenUuid };
  }

  async _prepareContext() {
    const merchant = getMerchant(this.actor);
    const theme = themeOf(merchant);
    const buyer = buyerActor();
    const isGM = game.user.isGM;
    const open = isOpen(merchant);
    const reach = buyer ? inRange(merchant, this.token, buyer, this.actor) : false;
    const canTrade = !!buyer && (isGM || (open && reach));
    const haggle = buyer ? haggleFor(merchant, buyer.id) : null;
    if (!this.greeting || this.greetingMood !== merchant.mood) {
      this.greeting = await pickLine(merchant.theme, MOOD_SLOT[merchant.mood] ?? "greetFriendly", { owner: this.actor.name, name: buyer?.name ?? "" });
      this.greetingMood = merchant.mood;
    }
    const ctx = { merchant, theme, buyer, isGM, open, reach, canTrade, haggle };
    ctx.wallet = buyer ? walletCp(buyer.system.currency) : 0;
    ctx.wares = await this.#prepareWares(merchant, buyer, ctx.wallet);
    if (this.tab === "sell") ctx.sellRows = await this.#prepareSell(merchant, buyer);
    ctx.services = await this.#prepareServices(merchant, buyer, ctx.wallet);
    if (this.tab === "services" && !ctx.services.any) this.tab = "buy";
    if (this.tab === "gm" && !isGM) this.tab = "buy";
    return ctx;
  }

  async #prepareWares(merchant, buyer, wallet) {
    const cmp = compareBase(buyer);
    const rows = [];
    for (const entry of merchant.stock) {
      if (entry.hidden && !game.user.isGM) continue;
      if (!entry.infinite && entry.qty <= 0 && !game.user.isGM) continue;
      const item = await stockItem(entry);
      if (!item) continue;
      if (this.filter && !item.name.toLowerCase().includes(this.filter.toLowerCase())) continue;
      const inCart = this.cart.get(entry.id) ?? 0;
      const price = unitPriceCp(item, merchant, buyer?.id);
      const listPrice = Math.round(itemBaseCp(item) * (Number(merchant.priceFactor) || 1));
      const avail = entry.infinite ? Infinity : entry.qty - inCart;
      rows.push({ entry, item, cat: itemCategory(item), price, listPrice, inCart, avail, cmp });
    }
    const cartTotal = [...this.cart].reduce((sum, [id, q]) => {
      const r = rows.find(x => x.entry.id === id);
      return sum + (r ? r.price * q : 0);
    }, 0);
    for (const r of rows) r.poor = r.price > wallet - cartTotal && r.avail > 0;
    // Warenkorb von Einträgen säubern, die es nicht mehr gibt
    for (const id of [...this.cart.keys()]) if (!merchant.stock.some(e => e.id === id)) this.cart.delete(id);
    if (this.openRow) {
      const r = rows.find(x => x.entry.id === this.openRow);
      if (r) {
        const TE = foundry.applications.ux.TextEditor.implementation;
        r.description = await TE.enrichHTML(r.item.system?.description?.value ?? "", { secrets: false, relativeTo: r.item });
      }
    }
    return { rows, cartTotal };
  }

  async #prepareSell(merchant, buyer) {
    if (!buyer) return [];
    const items = buyer.items.filter(i => isSellable(i) && (i.system.quantity ?? 1) > 0);
    const bundles = new Map();
    for (const i of items) bundles.set(i.id, await bundleSize(i));
    return items.map(item => {
      const offer = sellOffer(item, merchant, bundles.get(item.id), buyer.id);
      const cash = merchant.unlimitedCash ? Infinity : Math.round(merchant.cash * 100);
      const total = sellTotalCp(offer, item.system.quantity ?? 1);
      return { item, offer, total, capped: Math.min(total, cash) };
    }).sort((a, b) => (a.offer.reason ? 1 : 0) - (b.offer.reason ? 1 : 0));
  }

  async #prepareServices(merchant, buyer, wallet) {
    const rows = [];
    for (const s of merchant.services) {
      const giveSrc = s.effect === "giveItem" ? await loadItem(s.itemUuid) : null;
      if (s.effect === "giveItem" && !giveSrc) continue;
      const price = servicePriceCp(s, merchant, buyer?.id, giveSrc);
      rows.push({ s, price, poor: price > wallet, targets: serviceTargets(s, buyer, merchant), giveSrc });
    }
    const orders = buyer ? merchant.orders.filter(o => o.buyerUuid === buyer.uuid && !o.done) : [];
    // Zauber vom Bogen des NSCs
    const spells = merchantSpells(this.actor, merchant, { offeredOnly: true }).map(r => {
      const sel = this.spellLevel?.[r.item.id];
      const level = r.avail.levels.includes(sel) ? sel : (r.avail.levels[0] ?? r.level);
      const price = spellPriceCp(level, merchant, buyer?.id);
      const conditions = r.kind === "condition" ? removableConditions(r.item, buyer) : null;
      const targets = r.kind === "identify" ? (buyer?.items.filter(i => i.system?.identified === false) ?? []) : null;
      return { ...r, castLevel: level, price, poor: price > wallet, conditions, targets };
    });
    // Anfertigung
    let craft = null;
    const cfg = craftSettings(merchant);
    const list = cfg.enabled && (cfg.packs.length || commissionType(merchant)) ? await craftableList(merchant) : [];
    if (list.length) {
      const sel = this.craftSel ?? {};
      const uuid = list.some(x => x.uuid === sel.uuid) ? sel.uuid : null;
      const item = uuid ? await loadItem(uuid) : null;
      const quote = item ? craftQuote(item, merchant, buyer?.id, { silver: !!sel.silver }) : null;
      craft = { list, uuid, item, quote, name: sel.name ?? "", silver: !!sel.silver, helpers: cfg.helpers, poor: quote ? quote.deposit > wallet : false };
    }
    return { rows, orders, spells, craft, any: rows.length + spells.length + (craft ? 1 : 0) + orders.length > 0 };
  }

  /* ---------------------------------------------------------------- */
  /*  HTML                                                             */
  /* ---------------------------------------------------------------- */

  async _renderHTML(ctx) {
    const { merchant, theme, buyer, isGM } = ctx;
    const banner = merchant.banner || theme.banner;
    const moodChip = `<span class="dqm-chip mood-${merchant.mood}">${esc(t(`Mood.${merchant.mood}`))}</span>`;
    const os = openSettings(merchant);
    const hours = (os.byClock && os.mode === "open" ? `<span class="dqm-chip">${esc(t("UI.Hours", { open: merchant.hours.open, close: merchant.hours.close }))}</span>` : "")
      + (!ctx.open ? `<span class="dqm-chip closed">${esc(t("UI.ClosedNow"))}</span>` : "");
    const dc = isGM ? `<span class="dqm-chip">${esc(t("UI.PassiveInsight", { value: this.actor.system?.skills?.ins?.passive ?? "?" }))}</span>` : "";
    const hag = ctx.haggle;
    const hagLabel = hag ? t("Haggle.Done", { pct: `${hag.mod > 0 ? "+" : ""}${Math.round(hag.mod * 100)}` }) : t("Haggle.Button");
    const status = this.#statusLine(ctx);
    const showServices = ctx.services.any;

    return `
    <section class="dqm-root">
      <div class="dqm-banner">
        <img class="dqm-banner-img" src="${esc(banner)}" alt="">
        <div class="dqm-banner-fade"></div>
        <div class="dqm-who">
          <img class="dqm-portrait" src="${esc(this.actor.img)}" alt="">
          <div class="dqm-names">
            ${merchant.shopName ? `<h2>${esc(merchant.shopName)}</h2><div class="dqm-owner">${esc(this.actor.name)}</div>` : `<h2>${esc(this.actor.name)}</h2>`}
            <div class="dqm-chips">${moodChip}${hours}${dc}</div>
          </div>
        </div>
      </div>
      <div class="dqm-subbar">
        <div class="dqm-greeting">${!isGM && !ctx.open ? esc(t("Closed.Greeting")) : esc(this.greeting)}</div>
        <div class="dqm-wallet">
          <div class="dqm-wallet-lab">${buyer ? esc(t("UI.WalletOf", { name: buyer.name })) : esc(t("UI.NoBuyer"))}</div>
          ${buyer ? `<div class="dqm-coins">${coinsHtml(buyer.system.currency)}</div>` : ""}
        </div>
      </div>
      ${!isGM && !ctx.open ? this.#renderClosed(ctx) : `${status}
      <nav class="dqm-tabs">
        ${tabBtn("buy", t("Tab.Buy"), this.tab)}
        ${tabBtn("sell", t("Tab.Sell"), this.tab)}
        ${showServices ? tabBtn("services", t("Tab.Services"), this.tab) : ""}
        ${isGM ? tabBtn("gm", t("Tab.GM"), this.tab) : ""}
        <span class="dqm-spacer"></span>
        <button type="button" class="dqm-haggle" data-action="haggle" ${hag || !ctx.canTrade ? "disabled" : ""}><i class="fa-solid fa-dice-d20"></i> ${esc(hagLabel)}</button>
      </nav>
      <div class="dqm-body">${this.#renderTab(ctx)}</div>`}
    </section>`;
  }

  _replaceHTML(result, content) {
    const scroll = content.querySelector(".dqm-scroll")?.scrollTop ?? 0;
    // Banner + Porträt behalten, wenn unverändert – sonst flackern die Bilder bei jedem Neuzeichnen.
    const oldBanner = content.querySelector(".dqm-banner");
    content.innerHTML = result;
    const newBanner = content.querySelector(".dqm-banner");
    if (oldBanner && newBanner && oldBanner.outerHTML === newBanner.outerHTML) newBanner.replaceWith(oldBanner);
    const el = content.querySelector(".dqm-scroll");
    if (el) el.scrollTop = scroll;
  }

  _onRender() {
    { const th = themeOf(getMerchant(this.actor)); applyPalette(this.element, th.ground, th.accent); }
    for (const sel of this.element.querySelectorAll(".dqm-spell-level")) {
      sel.addEventListener("change", ev => { (this.spellLevel ??= {})[sel.dataset.id] = Number(ev.target.value); this.render(); });
    }
    const ci = this.element.querySelector(".dqm-craft-item");
    ci?.addEventListener("change", ev => { this.craftSel = { ...(this.craftSel ?? {}), uuid: ev.target.value || null, silver: false }; this.render(); });
    this.element.querySelector(".dqm-craft-name")?.addEventListener("change", ev => { this.craftSel = { ...(this.craftSel ?? {}), name: ev.target.value }; });
    this.element.querySelector(".dqm-craft-silver")?.addEventListener("change", ev => { this.craftSel = { ...(this.craftSel ?? {}), silver: ev.target.checked }; this.render(); });
    const sign = this.element.querySelector(".dqm-signinput");
    sign?.addEventListener("change", async ev => {
      const m = getMerchant(this.actor);
      m.closedSign = ev.target.value;
      await setMerchant(this.actor, m);
    });
    const f = this.element.querySelector(".dqm-filter");
    if (f) {
      f.addEventListener("input", foundry.utils.debounce(ev => {
        this.filter = ev.target.value;
        this.render().then(() => {
          const n = this.element.querySelector(".dqm-filter");
          n?.focus(); n?.setSelectionRange(n.value.length, n.value.length);
        });
      }, 250));
    }
  }

  #statusLine(ctx) {
    const notes = [];
    if (!ctx.buyer) notes.push(t(game.user.isGM ? "UI.NoBuyerGM" : "UI.NoBuyerPlayer"));
    else if (!ctx.isGM && !ctx.open) notes.push(t("UI.ClosedNote"));
    else if (!ctx.isGM && !ctx.reach) notes.push(t("UI.RangeNote"));
    if (ctx.isGM && !ctx.open) notes.push(t(openSettings(ctx.merchant).mode === "closed" ? "UI.ClosedGMManual" : "UI.ClosedGM"));
    return notes.length ? `<div class="dqm-status">${notes.map(n => `<span><i class="fa-solid fa-circle-info"></i> ${esc(n)}</span>`).join("")}</div>` : "";
  }

  #renderTab(ctx) {
    switch (this.tab) {
      case "sell": return this.#renderSell(ctx);
      case "services": return this.#renderServices(ctx);
      case "gm": return this.#renderGM(ctx);
      default: return this.#renderBuy(ctx);
    }
  }

  /* ---------------- Kaufen ---------------- */
  #renderBuy(ctx) {
    const { rows, cartTotal } = ctx.wares;
    const groups = new Map(CATEGORIES.map(c => [c, []]));
    for (const r of rows) groups.get(r.cat)?.push(r);
    const present = [...groups].filter(([, items]) => items.length).map(([c]) => c);
    if (this.typeFilter !== "all" && !present.includes(this.typeFilter)) this.typeFilter = "all";
    const typeBar = present.length > 1 ? `<div class="dqm-typebar">
      ${["all", ...present].map(c => `<button type="button" data-action="typeFilter" data-cat="${c}" class="${this.typeFilter === c ? "active" : ""}">${esc(c === "all" ? t("Buy.All") : t(`Category.${c}`))}</button>`).join("")}
    </div>` : "";
    let list = "";
    for (const [cat, items] of groups) {
      if (!items.length) continue;
      if (this.typeFilter !== "all" && cat !== this.typeFilter) continue;
      const vh = cat === "weapon" ? t("Col.Damage") : cat === "armor" ? t("Col.AC") : t("Col.Effect");
      list += `<div class="dqm-tsec">
        <div class="dqm-thead buy"><span class="dqm-h1">${esc(t(`Category.${cat}`))}</span><span>${esc(vh)}</span><span>${esc(t("Col.Price"))}</span><span>${esc(t("Col.Weight"))}</span><span>${esc(t("Col.Stock"))}</span><span></span></div>
        ${items.map(r => this.#wareRow(r, ctx)).join("")}
      </div>`;
    }
    if (!rows.length) list = `<p class="dqm-empty">${esc(t(ctx.isGM ? "Buy.EmptyGM" : "Buy.Empty"))}</p>`;

    const lines = [...this.cart].map(([id, q]) => {
      const r = rows.find(x => x.entry.id === id);
      if (!r) return "";
      return `<div class="dqm-cline"><span class="n">${esc(r.item.name)}</span><span class="p">${fmtCpHtml(r.price * q)}</span>
        <span class="q"><button type="button" data-action="minus" data-id="${id}">−</button>${q}<button type="button" data-action="plus" data-id="${id}">+</button></span></div>`;
    }).join("");
    const listTotal = [...this.cart].reduce((s, [id, q]) => s + ((rows.find(x => x.entry.id === id)?.listPrice ?? 0) * q), 0);
    const diff = cartTotal - listTotal;
    const after = ctx.wallet - cartTotal;
    return `<div class="dqm-buy">
      <div class="dqm-scroll">
        <input type="search" class="dqm-filter" placeholder="${esc(t("Buy.Search"))}" value="${esc(this.filter)}">
        ${typeBar}
        ${list}
      </div>
      <aside class="dqm-cart"><div class="dqm-cart-frame">
        <h3>${esc(t("Cart.Title"))}</h3>
        <div class="dqm-clines">${lines || `<p class="dqm-empty small">${esc(t("Cart.Empty"))}</p>`}</div>
        <footer>
          ${diff ? `<div class="dqm-crow ${diff < 0 ? "disc" : "surch"}"><span>${esc(t(diff < 0 ? "Cart.Discount" : "Cart.Surcharge"))}</span><span>${diff < 0 ? "−" : "+"}${fmtCpHtml(Math.abs(diff))}</span></div>` : ""}
          <div class="dqm-crow big"><span>${esc(t("Cart.Total"))}</span><span>${fmtCpHtml(cartTotal)}</span></div>
          <div class="dqm-crow"><span>${esc(t("Cart.After"))}</span><span>${fmtCpHtml(Math.max(0, after))}</span></div>
          <button type="button" class="dqm-pay" data-action="pay" ${cartTotal > 0 && after >= 0 && ctx.canTrade ? "" : "disabled"}>${esc(t("Cart.Pay"))}</button>
        </footer>
      </div></aside>
    </div>`;
  }

  #wareRow(r, ctx) {
    const { item, entry } = r;
    const rar = itemRarity(item);
    const open = this.openRow === entry.id;
    const stock = entry.infinite ? "∞" : (r.avail <= 0 ? "–" : r.avail);
    const strike = r.price !== r.listPrice ? `<s>${fmtCpHtml(r.listPrice)}</s>` : "";
    const gmTag = ctx.isGM && entry.hidden ? `<span class="dqm-pill warn">${esc(t("Buy.Hidden"))}</span>` : "";
    const weight = itemWeightNum(item, Number(item.system?.quantity) || 1);   // Bündel (20 Pfeile): Gewicht des ganzen Bündels
    const sub = [rar.key !== "common" ? `<span class="rar-${esc(rar.key)}">${esc(rar.label)}</span>` : "", esc(typeLabel(item))].filter(Boolean).join(" • ");
    return `<div class="dqm-trow buy ${r.poor ? "poor" : ""} ${open ? "open" : ""}" data-action="row" data-id="${entry.id}">
      <img class="dqm-ic rar-${esc(rar.key)}" src="${esc(item.img)}" alt="">
      <div class="dqm-nmc">
        <div class="dqm-nmline"><span class="dqm-nm">${esc(item.name)}</span>${r.inCart ? `<span class="dqm-incart">✔ ${r.inCart}</span>` : ""}<span class="dqm-tags">${pills(item)}${gmTag}</span></div>
        <div class="dqm-sub">${sub}${ctx.isGM ? `<span class="dqm-gmq">
          <button type="button" class="unbutton" data-action="gmHide" data-id="${entry.id}" data-tooltip="${esc(t(entry.hidden ? "GM.Unhide" : "GM.Hide"))}"><i class="fa-solid ${entry.hidden ? "fa-eye" : "fa-eye-slash"}"></i></button>
          <button type="button" class="unbutton" data-action="gmRemove" data-id="${entry.id}" data-tooltip="${esc(t("GM.Remove"))}"><i class="fa-solid fa-trash"></i></button>
        </span>` : ""}</div>
      </div>
      ${valueCol(item, r.cmp)}
      <div class="dqm-price">${strike}${fmtCpHtml(r.price)}</div>
      <div class="dqm-num">${weight ? `<i class="fa-solid fa-weight-hanging"></i> ${esc(weight)}` : "–"}</div>
      <div class="dqm-num">${ctx.isGM && !entry.infinite
        ? `<span class="dqm-gmstock"><button type="button" class="unbutton" data-action="gmStock" data-delta="-1" data-id="${entry.id}" ${entry.qty <= 0 ? "disabled" : ""} aria-label="−1"><i class="fa-solid fa-minus"></i></button><b>${entry.qty}</b><button type="button" class="unbutton" data-action="gmStock" data-delta="1" data-id="${entry.id}" aria-label="+1"><i class="fa-solid fa-plus"></i></button></span>`
        : stock}</div>
      <button type="button" class="dqm-add" data-action="add" data-id="${entry.id}" ${r.poor || r.avail <= 0 || !ctx.canTrade ? "disabled" : ""} data-tooltip="${esc(r.poor ? t("Buy.TooExpensive") : t("Buy.AddTip"))}"><i class="fa-solid fa-plus"></i></button>
      ${open ? `<div class="dqm-det">${r.description || `<p>${esc(t("Buy.NoDescription"))}</p>`}${compareLine(item, r.cmp)}</div>` : ""}
    </div>`;
  }

  /* ---------------- Verkaufen ---------------- */
  #renderSell(ctx) {
    const { merchant, buyer } = ctx;
    if (!buyer) return `<p class="dqm-empty">${esc(t("UI.NoBuyerPlayer"))}</p>`;
    const rules = CATEGORIES.filter(c => merchant.buy[c] !== null && merchant.buy[c] !== undefined && merchant.buy[c] !== "")
      .map(c => `<span class="dqm-pill">${esc(t(`Category.${c}`))} ${merchant.buy[c]} %</span>`).join("")
      + (() => { const h = haggleFor(merchant, buyer.id); if (!h?.mod) return "";
        const v = Math.round(-h.mod * 100);
        return `<span class="dqm-pill ${v > 0 ? "good" : "warn"}">${esc(t("Sell.HaggleEffect", { v: (v > 0 ? "+" : "") + v }))}</span>`; })();
    const cash = merchant.unlimitedCash ? esc(t("Sell.Unlimited")) : fmtCpHtml(Math.round(merchant.cash * 100));
    const rows = ctx.sellRows.map(({ item, offer, total, capped }) => {
      const qty = item.system.quantity ?? 1;
      const unknown = item.system?.identified === false;
      const reason = offer.reason ?? (total <= 0 ? t("Sell.Worthless") : null);
      return `<div class="dqm-trow sell">
        <img class="dqm-ic" src="${esc(item.img)}" alt="">
        <div class="dqm-nmc">
          <div class="dqm-nmline"><span class="dqm-nm">${esc(displayName(item))}</span><span class="dqm-tags">${reason ? `<span class="dqm-pill warn">${esc(reason)}</span>` : ""}</span></div>
          <div class="dqm-sub">${esc(t(`Category.${itemCategory(item)}`))}${unknown ? ` • ${esc(t("Sell.Unidentified"))}` : ""}</div>
        </div>
        <div class="dqm-price muted">${unknown ? "?" : fmtCpHtml(itemBaseCp(item))}${offer.bundle > 1 ? `<small class="muted">${esc(t("Sell.PerBundle", { n: offer.bundle }))}</small>` : ""}</div>
        <div class="dqm-num">${offer.pct !== undefined ? `${offer.pct} %` : "–"}</div>
        <div class="dqm-num">${qty}</div>
        <div class="dqm-price">${reason ? "–" : `${fmtCpHtml(capped)}${capped < total ? `<small>${esc(t("Sell.CashLow"))}</small>` : ""}`}</div>
        ${reason ? "<span></span>" : `<button type="button" class="dqm-add" data-action="sell" data-id="${item.id}" ${!ctx.canTrade || capped <= 0 ? "disabled" : ""} data-tooltip="${esc(t(qty > 1 ? "Sell.TipStack" : "Sell.Tip"))}"><i class="fa-solid fa-check"></i></button>`}
      </div>`;
    }).join("");
    return `<div class="dqm-scroll full">
      <div class="dqm-rules"><span>${esc(t("Sell.Buys", { name: this.actor.name }))}</span>${rules || `<span class="dqm-pill warn">${esc(t("Sell.BuysNothing"))}</span>`}<span class="dqm-cash">${esc(t("Sell.Cash"))}: ${cash}</span></div>
      <div class="dqm-tsec"><div class="dqm-thead sell"><span class="dqm-h1">${esc(t("Sell.Inventory", { name: buyer.name }))}</span><span>${esc(t("Col.Value"))}</span><span>${esc(t("Col.Rate"))}</span><span>${esc(t("Col.Qty"))}</span><span>${esc(t("Col.OfferAll"))}</span><span></span></div>
      ${rows || `<p class="dqm-empty">${esc(t("Sell.Nothing"))}</p>`}</div>
    </div>`;
  }

  /* ---------------- Dienstleistungen ---------------- */
  #renderServices(ctx) {
    const groups = { instant: [], order: [], spell: [] };
    for (const r of ctx.services.rows) groups[r.s.kind]?.push(r);
    let html = "";
    for (const [kind, rows] of Object.entries(groups)) {
      if (!rows.length) continue;
      html += `<div class="dqm-tsec"><div class="dqm-thead svc"><span class="dqm-h1">${esc(t(`Service.Kind.${kind}`))}</span><span>${esc(t(kind === "spell" ? "Col.Level" : "Col.Duration"))}</span><span>${esc(t("Col.Price"))}</span><span></span></div>
      ${rows.map(r => this.#serviceRow(r, ctx)).join("")}</div>`;
    }
    if (ctx.services.spells.length) html += this.#renderSpells(ctx);
    if (ctx.services.craft) html += this.#renderCraft(ctx);
    const orders = ctx.services.orders;
    if (orders.length) {
      const today = dayIndex();
      html += `<div class="dqm-tsec"><div class="dqm-thead svc"><span class="dqm-h1">${esc(t("Service.Orders"))}</span><span></span><span></span><span></span></div>
      ${orders.map(o => `<div class="dqm-order"><span><b>${esc(o.serviceName)}</b>${o.targetName ? ` – ${esc(o.targetName)}` : ""}</span>
        ${today >= o.readyDay ? `<span class="ready">${esc(t("Service.Ready"))} <button type="button" data-action="pickup" data-id="${o.id}" ${ctx.canTrade ? "" : "disabled"}>${esc(t("Service.Pickup"))}${o.kind === "craft" && (o.totalCp - o.paidCp) > 0 ? ` (${esc(t("Craft.Rest"))} ${fmtCpHtml(o.totalCp - o.paidCp)})` : ""}</button></span>`
          : `<span class="wait">${esc(t("Service.ReadyIn", { days: o.readyDay - today }))}</span>`}</div>`).join("")}</div>`;
    }
    return `<div class="dqm-scroll full">${html}</div>`;
  }

  /** Zauber des NSCs: Grad wählen, Verfügbarkeit, Zustand bzw. Ziel wählen. */
  #renderSpells(ctx) {
    const rows = ctx.services.spells.map(r => {
      const { item, avail } = r;
      const left = avail.unlimited ? t("Spell.Unlimited") : avail.left > 0 ? t("Spell.Left", { n: avail.left }) : t("Spell.NoneLeft");
      const levelSel = avail.levels.length > 1
        ? `<select class="dqm-spell-level" data-id="${item.id}">${avail.levels.map(l => `<option value="${l}" ${l === r.castLevel ? "selected" : ""}>${esc(t("Service.LevelN", { level: l }))} – ${esc(fmtCp(spellPriceCp(l, ctx.merchant, ctx.buyer?.id)))}</option>`).join("")}</select>` : "";
      let pick = "";
      if (r.conditions) pick = r.conditions.length
        ? `<select class="dqm-spell-status">${r.conditions.map(c => `<option value="${c}">${esc(conditionLabel(c))}</option>`).join("")}</select>`
        : `<span class="dqm-pill warn">${esc(t("Spell.NoConditionHere"))}</span>`;
      if (r.targets) pick = r.targets.length
        ? `<select class="dqm-target">${r.targets.map(i => `<option value="${i.id}">${esc(displayName(i))}</option>`).join("")}</select>`
        : `<span class="dqm-pill warn">${esc(t("Service.NoTarget"))}</span>`;
      const effect = { heal: "Spell.EffHeal", condition: "Spell.EffCondition", identify: "Spell.EffIdentify", card: "Spell.EffCard" }[r.kind];
      const disabled = r.poor || !ctx.canTrade || !avail.levels.length || (r.conditions && !r.conditions.length) || (r.targets && !r.targets.length);
      return `<div class="dqm-trow svc spell" data-spell="${item.id}">
        <img class="dqm-ic" src="${esc(item.img)}" alt="">
        <div class="dqm-nmc">
          <div class="dqm-nmline"><span class="dqm-nm">${esc(item.name)}</span><span class="dqm-tags"><span class="dqm-pill">${esc(t(effect))}</span></span></div>
          ${levelSel || pick ? `<div class="dqm-svcsel">${levelSel}${pick}</div>` : ""}
        </div>
        <div class="dqm-num">${esc(left)}</div>
        <div class="dqm-price">${fmtCpHtml(r.price)}${r.poor ? `<small>${esc(t("Buy.TooExpensive"))}</small>` : ""}</div>
        <button type="button" class="dqm-add" data-action="castSpell" data-id="${item.id}" ${disabled ? "disabled" : ""} data-tooltip="${esc(t("Spell.CastTip"))}"><i class="fa-solid fa-wand-sparkles"></i></button>
      </div>`;
    }).join("");
    return `<div class="dqm-tsec"><div class="dqm-thead svc"><span class="dqm-h1">${esc(t("Spell.Section", { name: this.actor.name.split(" ")[0] }))}</span><span>${esc(t("Spell.Availability"))}</span><span>${esc(t("Col.Price"))}</span><span></span></div>${rows}</div>`;
  }

  /** Anfertigung: Item wählen, Name, versilbern, Angebot mit Anzahlung und Lieferzeit. */
  #renderCraft(ctx) {
    const c = ctx.services.craft;
    const group = (type, label) => {
      const opts = c.list.filter(x => x.type === type).map(x => `<option value="${esc(x.uuid)}" ${x.uuid === c.uuid ? "selected" : ""}>${esc(x.name)}</option>`).join("");
      return opts ? `<optgroup label="${esc(label)}">${opts}</optgroup>` : "";
    };
    const q = c.quote;
    const isWeapon = c.item?.type === "weapon";
    return `<div class="dqm-tsec"><div class="dqm-thead svc"><span class="dqm-h1">${esc(t("Craft.Name"))}</span><span></span><span></span><span></span></div>
      <div class="dqm-craft">
        <div class="dqm-craft-row">
          <select class="dqm-craft-item"><option value="">${esc(t("Craft.Choose"))}</option>${group("commission", t("Craft.Commission"))}${group("weapon", t("Category.weapon"))}${group("equipment", t("Category.armor"))}</select>
          <input type="text" class="dqm-craft-name" maxlength="80" placeholder="${esc(t("Craft.NamePh"))}" value="${esc(c.name)}">
          ${isWeapon ? `<label class="dqm-check"><input type="checkbox" class="dqm-craft-silver" ${c.silver ? "checked" : ""}> ${esc(t("Craft.Silver"))}</label>` : ""}
        </div>
        ${q ? `<div class="dqm-craft-quote">
          <span>${esc(t("Craft.Total"))} <b>${fmtCpHtml(q.total)}</b></span>
          <span>${esc(t("Craft.DepositNow"))} <b>${fmtCpHtml(q.deposit)}</b></span>
          <span>${esc(t("Craft.RestOnPickup"))} <b>${fmtCpHtml(q.rest)}</b></span>
          <span>${esc(t("Craft.Ready", { days: q.days }))}${c.helpers ? ` <small>(${esc(t("Craft.Helpers", { n: c.helpers }))})</small>` : ""}</span>
        </div>` : `<p class="dqm-hint">${esc(t("Craft.Hint"))}</p>`}
        <button type="button" class="dqm-craft-go" data-action="craft" ${q && !c.poor && ctx.canTrade ? "" : "disabled"}><i class="fa-solid fa-hammer"></i> ${esc(t("Craft.Order"))}${c.poor ? ` – ${esc(t("Buy.TooExpensive"))}` : ""}</button>
      </div></div>`;
  }

  #serviceRow(r, ctx) {
    const { s } = r;
    const name = s.effect === "giveItem" ? `${s.name}: ${r.giveSrc?.name ?? ""}` : s.name;
    const img = s.img || r.giveSrc?.img;
    const icon = img ? `<img class="dqm-ic" src="${esc(img)}" alt="">` : `<span class="dqm-ic svc"><i class="${esc(s.icon || "fa-solid fa-handshake")}"></i></span>`;
    const dur = s.kind === "spell" ? t("Service.LevelN", { level: s.level }) : s.kind === "order" ? t("Service.Days", { days: s.days || 1 }) : t("Service.Now");
    const tags = s.kind === "spell"
      ? `${s.school ? `<span class="dqm-pill">${esc(game.i18n.localize(CONFIG.DND5E.spellSchools?.[s.school]?.label ?? s.school))}</span>` : ""}${s.ritual ? `<span class="dqm-pill">${esc(t("Service.Ritual"))}</span>` : ""}`
      : (s.target ? `<span class="dqm-pill">${esc(t(`Service.Target.${s.target}`))}</span>` : "");
    let select = "";
    if (r.targets) {
      select = r.targets.length
        ? `<select class="dqm-target">${r.targets.map(i => `<option value="${i.id}">${esc(displayName(i))}</option>`).join("")}</select>`
        : `<span class="dqm-pill warn">${esc(t("Service.NoTarget"))}</span>`;
    }
    const disabled = r.poor || !ctx.canTrade || (r.targets && !r.targets.length);
    return `<div class="dqm-trow svc" data-id="${s.id}">
      ${icon}
      <div class="dqm-nmc">
        <div class="dqm-nmline"><span class="dqm-nm">${esc(name)}</span><span class="dqm-tags">${tags}</span></div>
        ${s.description ? `<div class="dqm-sub">${esc(s.description)}</div>` : ""}
        ${select ? `<div class="dqm-svcsel">${select}</div>` : ""}
      </div>
      <div class="dqm-num">${esc(dur)}</div>
      <div class="dqm-price">${fmtCpHtml(r.price)}${r.poor ? `<small>${esc(t("Buy.TooExpensive"))}</small>` : ""}</div>
      <button type="button" class="dqm-add" data-action="book" data-id="${s.id}" ${disabled ? "disabled" : ""} data-tooltip="${esc(t("Service.BookTip"))}"><i class="fa-solid fa-check"></i></button>
    </div>`;
  }

  /* ---------------- Geschlossen (Spieleransicht) ---------------- */
  #renderClosed(ctx) {
    const sign = closedSign(ctx.merchant);
    const orders = ctx.services.orders ?? [];
    return `<div class="dqm-closed">
      <div class="dqm-sign">
        <div class="dqm-sign-nails"><i></i><i></i></div>
        <div class="dqm-sign-title">${esc(t("Closed.Title"))}</div>
        <div class="dqm-sign-text">${esc(sign?.text ?? "")}</div>
      </div>
      ${orders.length ? `<p class="dqm-hint">${esc(t("Closed.Pickup", { n: orders.length }))}</p>` : ""}
    </div>`;
  }

  /** SL: Offen/Geschlossen, Öffnungszeiten automatisch, Schild am Eingang. */
  #gmOpenBox(m, ctx) {
    const os = openSettings(m);
    const respect = game.settings.get(MODULE_ID, "respectHours");
    const presets = signList();
    return `<div class="dqm-seg" role="group">
        ${["open", "closed"].map(k => `<button type="button" data-action="gmOpenMode" data-mode="${k}" class="${os.mode === k ? "active" : ""}">${esc(t(k === "open" ? "GM.Open" : "GM.Closed"))}</button>`).join("")}
      </div>
      ${respect ? `<label class="dqm-check"><input type="checkbox" data-action="gmAutoHours" ${os.auto ? "checked" : ""}> ${esc(t("GM.AutoHours", { open: m.hours.open, close: m.hours.close }))}</label>` : ""}
      ${os.mode === "closed" ? `<div class="dqm-signedit">
        <label>${esc(t("GM.Sign"))}<input type="text" class="dqm-signinput" value="${esc(m.closedSign ?? "")}" placeholder="${esc(t("Closed.DefaultSign"))}"></label>
        <div class="dqm-signpresets">${presets.map(p => `<button type="button" data-action="gmSign" data-text="${esc(p)}">${esc(p)}</button>`).join("")}<button type="button" data-action="gmSignRandom" data-tooltip="${esc(t("GM.SignRandom"))}"><i class="fa-solid fa-dice"></i></button></div>
      </div>` : ""}
      <p class="dqm-hint">${esc(ctx.open ? t("GM.NowOpen") : t("GM.NowClosed"))}</p>`;
  }

  /* ---------------- SL ---------------- */
  #renderGM(ctx) {
    const m = ctx.merchant;
    const log = (m.log ?? []).slice(0, 20).map(l => `<li>${esc(l)}</li>`).join("") || `<li class="dqm-empty small">${esc(t("GM.NoLog"))}</li>`;
    return `<div class="dqm-scroll full dqm-gm">
      <div class="dqm-gmgrid">
        <div class="dqm-box"><h4>${esc(t("GM.Actions"))}</h4>
          <button type="button" data-action="gmConfig"><i class="fa-solid fa-gear"></i> ${esc(t("GM.Configure"))}</button>
          <button type="button" data-action="gmRestock" ${m.tables.length || m.settlement ? "" : "disabled"}><i class="fa-solid fa-dice"></i> ${esc(t("GM.Restock"))}</button>
          <button type="button" data-action="gmShowAll"><i class="fa-solid fa-eye"></i> ${esc(t("GM.ShowAll"))}</button>
          <button type="button" data-action="gmResetHaggle"><i class="fa-solid fa-rotate-left"></i> ${esc(t("GM.ResetHaggle"))}</button>
          <button type="button" data-action="gmUndo" ${m.undo?.length ? "" : "disabled"}><i class="fa-solid fa-arrow-rotate-left"></i> ${esc(t("GM.Undo"))}${m.undo?.[0] ? `<small>${esc(m.undo[0].label)}</small>` : ""}</button>
        </div>
        <div class="dqm-box"><h4>${esc(t("GM.Status"))}</h4>
          ${this.#gmOpenBox(m, ctx)}
          <p>${esc(t("Sell.Cash"))}: <b>${esc(m.unlimitedCash ? t("Sell.Unlimited") : fmtCp(Math.round(m.cash * 100)))}</b></p>
          <p>${esc(t("UI.PassiveInsight", { value: this.actor.system?.skills?.ins?.passive ?? "?" }))}</p>
          <p>${esc(t("GM.StockCount", { n: m.stock.length }))}</p>
          <p>${esc(t("GM.OpenOrders", { n: m.orders.filter(o => !o.done).length }))}</p>
        </div>
      </div>
      <div class="dqm-box"><h4>${esc(t("GM.Log"))}</h4><ul class="dqm-log">${log}</ul></div>
    </div>`;
  }

  /* ---------------------------------------------------------------- */
  /*  Aktionen                                                         */
  /* ---------------------------------------------------------------- */

  static #onTab(event, target) { this.tab = target.dataset.tab; this.render(); }
  static #onTypeFilter(event, target) { this.typeFilter = target.dataset.cat; this.render(); }

  static #onRow(event, target) {
    if (event.target.closest("button, select, a, .dqm-det")) return;
    const id = target.dataset.id;
    this.openRow = this.openRow === id ? null : id;
    this.render();
  }

  static #onAdd(event, target) {
    event.stopPropagation();
    const id = target.dataset.id;
    this.cart.set(id, (this.cart.get(id) ?? 0) + 1);
    this.render();
  }

  static async #onPlus(event, target) {
    const id = target.dataset.id;
    const entry = getMerchant(this.actor).stock.find(e => e.id === id);
    const q = this.cart.get(id) ?? 0;
    if (entry && !entry.infinite && q >= entry.qty) return ui.notifications.warn(t("Notify.OutOfStock"));
    this.cart.set(id, q + 1);
    this.render();
  }

  static #onMinus(event, target) {
    const id = target.dataset.id;
    const q = (this.cart.get(id) ?? 0) - 1;
    if (q <= 0) this.cart.delete(id); else this.cart.set(id, q);
    this.render();
  }

  static async #onPay(event, target) {
    target.disabled = true;
    const cart = [...this.cart].map(([entryId, qty]) => ({ entryId, qty }));
    const res = await request("buy", { ...this.baseRequest(), cart });
    if (res.ok) { this.cart.clear(); await this.#farewell(); }
    this.render();
  }

  static async #onSell(event, target) {
    event.stopPropagation();
    const buyer = buyerActor();
    const item = buyer?.items.get(target.dataset.id);
    if (!item) return;
    const merchant = getMerchant(this.actor);
    const offer = sellOffer(item, merchant, await bundleSize(item), buyer.id);
    const max = item.system.quantity ?? 1;
    let qty = 1;
    if (max > 1) {
      const fmt = n => fmtCp(sellTotalCp(offer, n));
      qty = await foundry.applications.api.DialogV2.prompt(this.#themed({
        window: { title: t("Sell.QtyTitle", { name: displayName(item) }) },
        content: `<div class="dqm-qty">
            <label>${esc(t("Sell.QtyLabel", { max }))}<input type="number" name="qty" min="1" max="${max}" value="${max}" autofocus></label>
            <input type="range" name="range" min="1" max="${max}" value="${max}">
            <p class="dqm-qty-total">${esc(t("Sell.QtyTotal"))}: <b>${esc(fmt(max))}</b></p>
          </div>`,
        ok: { label: t("Tab.Sell"), callback: (ev, button) => Number(button.form.elements.qty.value) || 0 },
        render: (ev, dialog) => {
          const el = dialog.element ?? ev?.target?.element;
          const num = el?.querySelector('[name="qty"]'), rng = el?.querySelector('[name="range"]'), out = el?.querySelector(".dqm-qty-total b");
          const sync = v => { const n = Math.max(1, Math.min(max, Math.floor(Number(v) || 1))); num.value = n; rng.value = n; out.textContent = fmt(n); };
          num?.addEventListener("input", () => sync(num.value));
          rng?.addEventListener("input", () => sync(rng.value));
        },
        rejectClose: false
      }));
      if (!qty) return;
    }
    target.disabled = true;
    const res = await request("sell", { ...this.baseRequest(), itemId: item.id, qty });
    if (res?.ok) { await this.#farewell(); this.render(); }
  }

  /** Nach einem Handel: Abschiedsspruch in der Begrüßungszeile. */
  async #farewell() {
    const merchant = getMerchant(this.actor);
    const line = await pickLine(merchant.theme, "farewell", { owner: this.actor.name, name: buyerActor()?.name ?? "" });
    if (line) { this.greeting = line; this.greetingMood = merchant.mood; }
  }

  /** Dialog-Optionen im Look des Ladens (Farben des Themes). */
  #themed(opts) {
    const th = themeOf(getMerchant(this.actor));
    const inner = opts.render;
    return { ...opts, classes: [...(opts.classes ?? []), "impcraft-merchant", "dqm-dialog"],
      render: (ev, dialog) => { applyPalette(dialog.element, th.ground, th.accent); inner?.(ev, dialog); } };
  }

  static async #onHaggle() {
    const buyer = buyerActor();
    if (!buyer) return;
    const buttons = HAGGLE_SKILLS.map(k => {
      const mod = buyer.system.skills?.[k]?.total ?? buyer.system.skills?.[k]?.mod ?? 0;
      return { action: k, label: `${game.i18n.localize(CONFIG.DND5E.skills[k].label)} (${mod >= 0 ? "+" : ""}${mod})` };
    });
    const skill = await foundry.applications.api.DialogV2.wait(this.#themed({
      window: { title: t("Haggle.Title", { name: this.actor.name }) },
      position: { width: 560 },
      content: `<p>${esc(t("Haggle.Intro", { owner: this.actor.name }))}</p><p class="hint">${esc(t("Haggle.Rules"))}</p>`,
      buttons,
      rejectClose: false
    }));
    if (!skill) return;
    const rolls = await buyer.rollSkill({ skill });
    const roll = rolls?.[0];
    if (!roll) return;
    const nat = roll.dice?.[0]?.total ?? null;
    await request("haggle", { ...this.baseRequest(), skill, total: roll.total, nat });
  }

  static async #onBook(event, target) {
    const row = target.closest(".dqm-trow");
    const targetItemId = row?.querySelector(".dqm-target")?.value ?? null;
    target.disabled = true;
    await request("service", { ...this.baseRequest(), serviceId: target.dataset.id, targetItemId });
  }

  static async #onCastSpell(event, target) {
    const row = target.closest(".dqm-trow");
    const id = target.dataset.id;
    const castLevel = Number(row?.querySelector(".dqm-spell-level")?.value ?? NaN);
    target.disabled = true;
    await request("spell", { ...this.baseRequest(), spellItemId: id,
      castLevel: Number.isFinite(castLevel) ? castLevel : (this.spellLevel?.[id] ?? undefined),
      statusId: row?.querySelector(".dqm-spell-status")?.value ?? null,
      targetItemId: row?.querySelector(".dqm-target")?.value ?? null });
  }

  static async #onCraft(event, target) {
    const sel = this.craftSel ?? {};
    if (!sel.uuid) return;
    target.disabled = true;
    const res = await request("craft", { ...this.baseRequest(), itemUuid: sel.uuid, customName: sel.name ?? "", silver: !!sel.silver });
    if (res?.ok) this.craftSel = {};
    this.render();
  }

  static async #onPickup(event, target) {
    target.disabled = true;
    await request("pickup", { ...this.baseRequest(), orderId: target.dataset.id });
  }

  static #onGmConfig() { game.modules.get(MODULE_ID).api.openConfig(this.actor); }
  static async #onGmRestock() { await restock(this.actor, { manual: true }); }
  static async #onGmUndo() { await undoLast(this.actor); }

  /* SL-Schnellaktionen */
  static async #onGmOpenMode(event, target) {
    const m = getMerchant(this.actor);
    const prev = openSettings(m);
    m.openMode = target.dataset.mode;
    m.autoHours = prev.auto;
    await setMerchant(this.actor, m);
  }
  static async #onGmAutoHours(event, target) {
    const m = getMerchant(this.actor);
    m.openMode = openSettings(m).mode;
    m.autoHours = target.checked;
    await setMerchant(this.actor, m);
  }
  static async #onGmSignRandom() {
    const m = getMerchant(this.actor);
    m.closedSign = await pickSign();
    await setMerchant(this.actor, m);
  }
  static async #onGmSign(event, target) {
    const m = getMerchant(this.actor);
    m.closedSign = target.dataset.text ?? "";
    await setMerchant(this.actor, m);
  }
  static async #onGmStock(event, target) {
    event.stopPropagation();
    const m = getMerchant(this.actor);
    const e = m.stock.find(x => x.id === target.dataset.id);
    if (!e || e.infinite) return;
    e.qty = Math.max(0, (Number(e.qty) || 0) + Number(target.dataset.delta || 0));
    await setMerchant(this.actor, m);
  }
  static async #onGmHide(event, target) {
    event.stopPropagation();
    const m = getMerchant(this.actor);
    const e = m.stock.find(x => x.id === target.dataset.id);
    if (!e) return;
    e.hidden = !e.hidden;
    await setMerchant(this.actor, m);
  }
  static async #onGmRemove(event, target) {
    event.stopPropagation();
    const m = getMerchant(this.actor);
    const e = m.stock.find(x => x.id === target.dataset.id);
    if (!e) return;
    const name = target.closest(".dqm-trow")?.querySelector(".dqm-nm")?.textContent ?? "";
    const ok = await foundry.applications.api.DialogV2.confirm(this.#themed({
      window: { title: t("GM.RemoveTitle") }, content: `<p>${esc(t("GM.RemoveText", { name }))}</p>`, rejectClose: false
    }));
    if (!ok) return;
    m.stock = m.stock.filter(x => x.id !== e.id);
    await setMerchant(this.actor, m);
  }
  static async #onGmResetHaggle() { await resetHaggle(this.actor); ui.notifications.info(t("Notify.HaggleReset")); }
  static #onGmShowAll() { showToAll(this.actor, this.tokenUuid); ui.notifications.info(t("Notify.Shown")); }
}

/* ================================================================== */
/*  Darstellungs-Helfer                                                 */
/* ================================================================== */

function tabBtn(key, label, current) {
  return `<button type="button" class="${key === current ? "active" : ""}" data-action="dqmTab" data-tab="${key}">${esc(label)}</button>`;
}

function coinsHtml(currency) {
  return Object.keys(CONFIG.DND5E.currencies)
    .filter(k => (currency?.[k] ?? 0) > 0 || k === "gp")
    .map(k => `<span class="dqm-coin"><img src="${esc(currencyIcon(k))}" alt="">${currency?.[k] ?? 0} ${esc(game.i18n.localize(CONFIG.DND5E.currencies[k].abbreviation))}</span>`)
    .join("");
}

function itemWeightNum(item, count = 1) {
  const w = item.system?.weight;
  return w?.value ? (Math.round(Number(w.value) * count * 100) / 100).toLocaleString(game.i18n.lang) : "";
}

function typeLabel(item) {
  const s = item.system;
  return s?.type?.label || game.i18n.localize(CONFIG.Item.typeLabels?.[item.type] ?? item.type);
}

function pills(item) {
  const s = item.system ?? {};
  const out = [];
  const skip = new Set(["mgc", "stealthDisadvantage"]);
  if (item.type === "weapon") {
    for (const p of item.labels?.properties ?? []) if (!skip.has(p.abbr) && p.label) out.push(`<span class="dqm-pill">${esc(p.label)}</span>`);
    if (s.mastery) out.push(`<span class="dqm-pill mastery"><i class="fa-solid fa-khanda"></i> ${esc(game.i18n.localize(CONFIG.DND5E.weaponMasteries?.[s.mastery]?.label ?? s.mastery))}</span>`);
  }
  if (itemCategory(item) === "armor") {
    if (s.properties?.has?.("stealthDisadvantage")) out.push(`<span class="dqm-pill warn">${esc(t("Pill.Stealth"))}</span>`);
    if (s.strength) out.push(`<span class="dqm-pill warn">${esc(t("Pill.Strength", { value: s.strength }))}</span>`);
  }
  if ((s.quantity ?? 1) > 1) out.push(`<span class="dqm-pill">${esc(t("Pill.Bundle", { n: s.quantity }))}</span>`);
  if (s.properties?.has?.("mgc")) out.push(`<span class="dqm-pill magic">${esc(t("Pill.Magic"))}</span>`);
  if (s.attunement === "required") out.push(`<span class="dqm-pill magic">${esc(t("Pill.Attunement"))}</span>`);
  return out.join("");
}

/** Vergleichswerte des Käufers: ausgerüstete Waffe und Rüstung. */
function compareBase(buyer) {
  if (!buyer) return null;
  const dex = buyer.system.abilities?.dex?.mod ?? 0;
  const weapon = buyer.items.find(i => i.type === "weapon" && i.system.equipped);
  const armor = buyer.items.find(i => itemCategory(i) === "armor" && i.system.type?.value !== "shield" && i.system.equipped);
  const shield = buyer.items.find(i => i.system.type?.value === "shield" && i.system.equipped);
  return {
    dex,
    weapon: weapon ? { name: weapon.name, max: maxDamage(weapon) } : null,
    armor: armor ? { name: armor.name, ac: armorAC(armor, dex) } : { name: null, ac: 10 + dex },
    hasShield: !!shield
  };
}

function maxDamage(item) {
  const d = item.system?.damage?.base;
  if (!d?.number || !d?.denomination) return 0;
  const bonus = Number(d.bonus) || 0;
  const magic = Number(item.system?.magicalBonus) || 0;
  return d.number * d.denomination + bonus + magic;
}

function armorAC(item, dex) {
  const a = item.system?.armor ?? {};
  const base = (Number(a.value) || 0) + (Number(item.system?.magicalBonus) || 0);
  const type = item.system?.type?.value;
  if (type === "heavy") return base;
  if (type === "medium") return base + Math.min(dex, a.dex ?? 2);
  return base + (a.dex !== null && a.dex !== undefined ? Math.min(dex, a.dex) : dex);
}

const acU = () => ` ${t("Col.ACShort")}`;

function deltaSpan(d, unit) {
  if (d > 0) return `<span class="up">▲ +${d}${unit}</span>`;
  if (d < 0) return `<span class="down">▼ ${d}${unit}</span>`;
  return `<span class="same">=${unit}</span>`;
}

function valueCol(item, cmp) {
  const s = item.system ?? {};
  if (item.type === "weapon" && s.damage?.base) {
    const formula = s.damage.base.formula || item.labels?.damage || "";
    const types = [...(s.damage.base.types ?? [])];
    const icon = types.length ? CONFIG.DND5E.damageTypes?.[types[0]]?.icon : null;
    const d = cmp?.weapon ? deltaSpan(maxDamage(item) - cmp.weapon.max, "") : "";
    return `<div class="dqm-val"><span class="v">${icon ? `<img src="${esc(icon)}" alt="">` : ""}${esc(formula || "—")}</span>${d ? `<small>${d}</small>` : ""}</div>`;
  }
  if (itemCategory(item) === "armor") {
    const isShield = s.type?.value === "shield";
    const v = Number(s.armor?.value) || 0;
    let d = "";
    if (cmp) d = isShield ? (cmp.hasShield ? deltaSpan(0, acU()) : deltaSpan(v, acU())) : deltaSpan(armorAC(item, cmp.dex) - cmp.armor.ac, acU());
    return `<div class="dqm-val"><span class="v"><i class="fa-solid fa-shield-halved"></i>${isShield ? `+${v}` : esc(t("Col.ACValue", { value: v }))}</span>${d ? `<small>${d}</small>` : ""}</div>`;
  }
  const dmg = item.labels?.damages?.[0];
  if (dmg?.formula) {
    const type = dmg.damageType;
    const icon = CONFIG.DND5E.damageTypes?.[type]?.icon ?? CONFIG.DND5E.healingTypes?.[type]?.icon;
    return `<div class="dqm-val"><span class="v">${icon ? `<img src="${esc(icon)}" alt="">` : ""}${esc(dmg.formula)}</span></div>`;
  }
  return `<div class="dqm-val"><span class="v muted">—</span></div>`;
}

function compareLine(item, cmp) {
  if (!cmp) return "";
  if (item.type === "weapon" && cmp.weapon) {
    return `<p class="dqm-cmp">${deltaSpan(maxDamage(item) - cmp.weapon.max, "")} ${esc(t("Compare.Weapon", { name: cmp.weapon.name }))}</p>`;
  }
  if (itemCategory(item) === "armor" && item.system?.type?.value !== "shield") {
    return `<p class="dqm-cmp">${deltaSpan(armorAC(item, cmp.dex) - cmp.armor.ac, acU())} ${esc(cmp.armor.name ? t("Compare.Armor", { name: cmp.armor.name, ac: cmp.armor.ac }) : t("Compare.NoArmor", { ac: cmp.armor.ac }))}</p>`;
  }
  return "";
}
