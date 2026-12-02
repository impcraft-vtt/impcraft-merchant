import { MODULE_ID, FLAG, CATEGORIES, QUALITIES, GOODS_TYPES, GOODS_COMMISSION_TYPES } from "../constants.mjs";
import { applyPalette } from "../palette.mjs";
import { listThemes, resolveTheme, listServices, serviceFromPreset, listMerchantTemplates, applyMerchantTemplate,
  merchantTemplateFrom, getStore, saveStore } from "../registry.mjs";
import { t, esc, getMerchant, setMerchant, stockItem, fmtCp, itemBaseCp, randomId, spellPrices } from "../data.mjs";
import { merchantSpells, conditionLabel, CONDITION_SPELLS, spellIdentifier } from "../spells.mjs";
import { craftSettings, itemPacks, clearCraftCache, commissionType } from "../craft.mjs";
import { restock } from "../transactions.mjs";
import { rollAssortment, SETTLEMENTS, goodsActive, goodsCandidates, goodsCategories, settlementProfile, qualityRange } from "../stock.mjs";

const { ApplicationV2 } = foundry.applications.api;

export class MerchantConfig extends ApplicationV2 {

  static instances = new Map();

  static openFor(actor) {
    let app = this.instances.get(actor.id);
    if (!app) {
      app = new this({ id: `dqm-config-${actor.id}` }, actor);
      this.instances.set(actor.id, app);
    }
    app.render({ force: true });
    return app;
  }

  constructor(options, actor) {
    super(options);
    this.actor = actor;
    this.isNew = !actor.getFlag(MODULE_ID, FLAG);
    this.data = getMerchant(actor);
    if (this.isNew) this.data.enabled = true;
    this.tab = "general";
  }

  static DEFAULT_OPTIONS = {
    classes: ["impcraft-merchant", "dqm-config"],
    window: { icon: "fa-solid fa-store", resizable: true },
    position: { width: 760, height: 720 },
    actions: {
      dqmTab: MerchantConfig.#onTab,
      save: MerchantConfig.#onSave,
      pickBanner: MerchantConfig.#onPickBanner,
      clearBanner: MerchantConfig.#onClearBanner,
      themeDefaults: MerchantConfig.#onThemeDefaults,
      removeStock: MerchantConfig.#onRemoveStock,
      removeTable: MerchantConfig.#onRemoveTable,
      restockNow: MerchantConfig.#onRestockNow,
      rollStock: MerchantConfig.#onRollStock,
      addGoods: MerchantConfig.#onAddGoods,
      addPreset: MerchantConfig.#onAddPreset,
      addCustom: MerchantConfig.#onAddCustom,
      removeService: MerchantConfig.#onRemoveService,
      applyTemplate: MerchantConfig.#onApplyTemplate,
      saveTemplate: MerchantConfig.#onSaveTemplate
    }
  };

  get title() { return t("Config.Title", { name: this.actor.name }); }

  async close(options) {
    MerchantConfig.instances.delete(this.actor.id);
    return super.close(options);
  }

  async _prepareContext() {
    const stock = [];
    for (const [i, e] of this.data.stock.entries()) {
      const item = await stockItem(e);
      stock.push({ i, e, item });
    }
    const tables = [];
    for (const [i, tb] of this.data.tables.entries()) tables.push({ i, tb, doc: await fromUuid(tb.uuid).catch(() => null) });
    let goods = null;
    if (this.tab === "stock" && goodsActive()) {
      const pick = this.#goodsPick();
      goods = { pick, cats: [], items: [] };
      if (pick.open) {
        goods.cats = await goodsCategories(pick.type);
        const catName = Object.fromEntries(goods.cats.map(c => [c.key, c.name]));
        goods.items = (await goodsCandidates(pick.type))
          .filter(c => (!pick.category || c.category === pick.category) && (!pick.quality || c.quality === pick.quality))
          .map(c => ({ ...c, catName: catName[c.category] ?? c.category }));
      }
    }
    return { stock, tables, goods };
  }

  async _renderHTML(ctx) {
    const d = this.data;
    const tabs = ["general", "stock", "buy", "restock", "services"]
      .map(k => `<button type="button" class="${this.tab === k ? "active" : ""}" data-action="dqmTab" data-tab="${k}">${esc(t(`Config.Tab.${k}`))}</button>`).join("");
    let body = "";
    switch (this.tab) {
      case "stock": body = this.#stockTab(ctx); break;
      case "buy": body = this.#buyTab(); break;
      case "restock": body = this.#restockTab(ctx); break;
      case "services": body = this.#servicesTab(); break;
      default: body = this.#generalTab();
    }
    return `<section class="dqm-cfg">
      <header class="dqm-cfg-head">
        <img src="${esc(this.actor.img)}" alt="">
        <div><h2>${esc(this.actor.name)}</h2>
          <label class="dqm-check"><input type="checkbox" data-path="enabled" ${d.enabled ? "checked" : ""}> ${esc(t("Config.Enabled"))}</label></div>
        <button type="button" class="dqm-save" data-action="save"><i class="fa-solid fa-floppy-disk"></i> ${esc(t("Config.Save"))}</button>
      </header>
      <nav class="dqm-tabs">${tabs}</nav>
      <div class="dqm-cfg-body">${body}</div>
    </section>`;
  }

  _replaceHTML(result, content) {
    const scroll = content.querySelector(".dqm-cfg-body")?.scrollTop ?? 0;
    content.innerHTML = result;
    const el = content.querySelector(".dqm-cfg-body");
    if (el) el.scrollTop = scroll;
  }

  _onRender() {
    { const th = resolveTheme(this.data?.theme ?? "general"); applyPalette(this.element, th.ground, th.accent); }
    const pickBox = this.element.querySelector(".dqm-goodspick");
    pickBox?.addEventListener("toggle", () => { const p = this.#goodsPick(); if (p.open !== pickBox.open) { p.open = pickBox.open; this.render(); } });
    for (const sel of this.element.querySelectorAll("[data-goods]")) {
      sel.addEventListener("change", () => {
        const p = this.#goodsPick();
        p[sel.dataset.goods] = sel.value;
        if (sel.dataset.goods === "type") p.category = "";
        this.render();
      });
    }
    for (const input of this.element.querySelectorAll("[data-path]")) {
      input.addEventListener("change", ev => this.#onInput(ev));
    }
    for (const cb of this.element.querySelectorAll("[data-buy-toggle]")) {
      cb.addEventListener("change", () => {
        const c = cb.dataset.buyToggle;
        const num = this.element.querySelector(`[data-path="buy.${c}"]`);
        this.data.buy[c] = cb.checked ? (Number(num?.value) || 50) : null;
        if (num) num.disabled = !cb.checked;
      });
    }
    for (const cb of this.element.querySelectorAll("[data-craft-pack]")) {
      cb.addEventListener("change", () => {
        this.data.craft = craftSettings(this.data);
        const set = new Set(this.data.craft.packs);
        cb.checked ? set.add(cb.dataset.craftPack) : set.delete(cb.dataset.craftPack);
        this.data.craft.packs = [...set];
      });
    }
    for (const cb of this.element.querySelectorAll("[data-craft-type]")) {
      cb.addEventListener("change", () => {
        this.data.craft = craftSettings(this.data);
        const set = new Set(this.data.craft.types);
        cb.checked ? set.add(cb.dataset.craftType) : set.delete(cb.dataset.craftType);
        this.data.craft.types = [...set];
      });
    }
    for (const zone of this.element.querySelectorAll("[data-drop]")) {
      zone.addEventListener("dragover", ev => { ev.preventDefault(); zone.classList.add("over"); });
      zone.addEventListener("dragleave", () => zone.classList.remove("over"));
      zone.addEventListener("drop", ev => this.#onDrop(ev, zone.dataset.drop));
    }
  }

  /* ---------------- Tabs ---------------- */

  #generalTab() {
    const d = this.data;
    const themeOpts = listThemes().filter(th => !th.hidden || th.key === d.theme)
      .map(th => `<option value="${esc(th.key)}" ${d.theme === th.key ? "selected" : ""}>${esc(th.name)}</option>`).join("");
    const banner = d.banner || resolveTheme(d.theme).banner;
    const tpls = listMerchantTemplates();
    const tplOpts = tpls.map(x => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("");
    return `
      <div class="dqm-tplbar">
        <span class="dqm-lab"><i class="fa-solid fa-layer-group"></i> ${esc(t("Config.Template"))}</span>
        ${tpls.length ? `<select class="dqm-tplselect">${tplOpts}</select>
          <button type="button" data-action="applyTemplate"><i class="fa-solid fa-file-import"></i> ${esc(t("Config.TemplateApply"))}</button>` : `<span class="dqm-hint">${esc(t("Config.TemplateNone"))}</span>`}
        <button type="button" data-action="saveTemplate"><i class="fa-solid fa-floppy-disk"></i> ${esc(t("Config.TemplateSave"))}</button>
      </div>
      <div class="dqm-form">
        <label>${esc(t("Config.ShopName"))}<input type="text" data-path="shopName" value="${esc(d.shopName ?? "")}" placeholder="${esc(t("Config.ShopNamePlaceholder", { name: this.actor.name }))}"></label>
        <p class="dqm-hint">${esc(t("Config.ShopNameHint"))}</p>
        <label>${esc(t("Config.Theme"))}<select data-path="theme" data-rerender="1">${themeOpts}</select></label>
        <div class="dqm-row-btns"><button type="button" data-action="themeDefaults"><i class="fa-solid fa-wand-magic-sparkles"></i> ${esc(t("Config.ThemeDefaults"))}</button></div>
        <div class="dqm-banner-prev"><img src="${esc(banner)}" alt=""><span>${esc(d.banner ? t("Config.OwnBanner") : t("Config.ThemeBanner"))}</span></div>
        <div class="dqm-row-btns">
          <button type="button" data-action="pickBanner"><i class="fa-solid fa-image"></i> ${esc(t("Config.PickBanner"))}</button>
          ${d.banner ? `<button type="button" data-action="clearBanner"><i class="fa-solid fa-xmark"></i> ${esc(t("Config.ClearBanner"))}</button>` : ""}
        </div>
        <p class="dqm-hint">${esc(t("Config.BannerHint"))}</p>
        <p class="dqm-hint">${esc(t("Config.PortraitHint"))}</p>
        <div class="dqm-grid2">
          <label>${esc(t("Config.Open"))}<input type="number" min="0" max="23" data-path="hours.open" data-type="number" value="${d.hours.open}"></label>
          <label>${esc(t("Config.Close"))}<input type="number" min="0" max="24" data-path="hours.close" data-type="number" value="${d.hours.close}"></label>
          <label>${esc(t("Config.Range"))}<input type="number" min="1" max="20" data-path="range" data-type="number" value="${d.range}"></label>
          <label class="dqm-check"><input type="checkbox" data-path="ignoreRange" ${d.ignoreRange ? "checked" : ""}> ${esc(t("Config.IgnoreRange"))}</label>
          <label>${esc(t("Config.PriceFactor"))}<input type="number" min="0.1" step="0.05" data-path="priceFactor" data-type="number" value="${d.priceFactor}"></label>
          <label>${esc(t("Config.Cash"))}<input type="number" min="0" step="1" data-path="cash" data-type="number" value="${d.cash}"></label>
          <label class="dqm-check"><input type="checkbox" data-path="unlimitedCash" ${d.unlimitedCash ? "checked" : ""}> ${esc(t("Config.UnlimitedCash"))}</label>
        </div>
        <p class="dqm-hint">${esc(t("Config.HoursHint"))}</p>
      </div>`;
  }

  /** Auswahlliste „Impcraft · Waren“: Händlertyp vorbelegt mit dem des Themes. */
  #goodsPick() {
    if (!this._goodsPick) {
      const type = resolveTheme(this.data.theme ?? "general")?.stock?.goods?.type;
      this._goodsPick = { open: false, type: GOODS_TYPES.includes(type) ? type : GOODS_TYPES[0], category: "", quality: "" };
    }
    return this._goodsPick;
  }

  #qualityRow() {
    const q = this.data.quality ?? {};
    const profile = settlementProfile(this.data.settlement, getStore().stock?.settlements);
    const auto = profile ? qualityRange({}, profile) : null;
    const sel = (field, v) => `<select data-path="quality.${field}">
        <option value="">${esc(auto ? t("Config.QualityAuto", { q: t(`Quality.${auto[field]}`) }) : t("Config.QualityAny"))}</option>
        ${QUALITIES.map(k => `<option value="${k}" ${v === k ? "selected" : ""}>${esc(t(`Quality.${k}`))}</option>`).join("")}</select>`;
    return `<div class="dqm-stockroll">
        <label>${esc(t("Config.Quality"))} ${sel("min", q.min)}</label>
        <label>${esc(t("Config.QualityTo"))} ${sel("max", q.max)}</label>
      </div>`;
  }

  #goodsPicker(goods) {
    const p = goods.pick;
    const typeOpts = GOODS_TYPES.map(k => `<option value="${k}" ${p.type === k ? "selected" : ""}>${esc(t(`Goods.Type.${k}`))}</option>`).join("");
    const catOpts = [`<option value="">${esc(t("Goods.AllCategories"))}</option>`, ...goods.cats.map(c => `<option value="${esc(c.key)}" ${p.category === c.key ? "selected" : ""}>${esc(c.name)}</option>`)].join("");
    const qOpts = [`<option value="">${esc(t("Goods.AllQualities"))}</option>`, ...QUALITIES.map(k => `<option value="${k}" ${p.quality === k ? "selected" : ""}>${esc(t(`Quality.${k}`))}</option>`)].join("");
    const have = new Map(this.data.stock.map(e => [e.uuid, e.qty]));
    const rows = goods.items.map(c => `<div class="dqm-goods-row ${c.commission ? "commission" : ""}">
        <img src="${esc(c.img ?? "")}" alt="">
        <span class="n">${esc(c.name)} <small>${esc(c.catName)}</small></span>
        <span class="q q-${esc(c.quality)}">${esc(c.quality ? t(`Quality.${c.quality}`) : "")}</span>
        <span class="p">${esc(fmtCp(Math.round(c.price * 100)))}</span>
        ${c.commission ? `<span class="tag" data-tooltip="${esc(t("Goods.CommissionTip"))}">${esc(t("Goods.Commission"))}</span>`
          : `<button type="button" class="icon" data-action="addGoods" data-uuid="${esc(c.uuid)}" data-tooltip="${esc(t("Goods.Add"))}">${have.has(c.uuid) ? `<small>${have.get(c.uuid)}</small> ` : ""}<i class="fa-solid fa-plus"></i></button>`}
      </div>`).join("");
    return `<details class="dqm-goodspick" ${p.open ? "open" : ""}>
        <summary><i class="fa-solid fa-boxes-stacked"></i> ${esc(t("Goods.PickTitle"))}<i class="chev fa-solid ${p.open ? "fa-chevron-up" : "fa-chevron-down"}"></i></summary>
        ${p.open ? `<div class="dqm-goods-filter">
          <select data-goods="type">${typeOpts}</select>
          <select data-goods="category">${catOpts}</select>
          <select data-goods="quality">${qOpts}</select>
        </div>
        <div class="dqm-goods-list">${rows || `<p class="dqm-empty">${esc(t("Goods.None"))}</p>`}</div>` : ""}
      </details>`;
  }

  #stockTab(ctx) {
    const rows = ctx.stock.map(({ i, e, item }) => `
      <div class="dqm-crow-item ${item ? "" : "missing"}">
        <img src="${esc(item?.img ?? "icons/svg/hazard.svg")}" alt="">
        <span class="n">${esc(item?.name ?? t("Config.Missing"))}${e.data ? ` <small>(${esc(t("Config.Bought"))})</small>` : ""}</span>
        <span class="p">${item ? esc(fmtCp(itemBaseCp(item))) : ""}</span>
        <input type="number" min="0" data-path="stock.${i}.qty" data-type="number" value="${e.qty}" ${e.infinite ? "disabled" : ""}>
        <label class="dqm-check" data-tooltip="${esc(t("Config.Infinite"))}"><input type="checkbox" data-path="stock.${i}.infinite" data-rerender="1" ${e.infinite ? "checked" : ""}> ∞</label>
        <label class="dqm-check" data-tooltip="${esc(t("Config.HiddenTip"))}"><input type="checkbox" data-path="stock.${i}.hidden" ${e.hidden ? "checked" : ""}> <i class="fa-solid fa-eye-slash"></i></label>
        <label class="dqm-check" data-tooltip="${esc(t("Config.LockedTip"))}"><input type="checkbox" data-path="stock.${i}.locked" ${e.locked ? "checked" : ""}> <i class="fa-solid fa-lock"></i></label>
        <button type="button" class="icon" data-action="removeStock" data-index="${i}"><i class="fa-solid fa-trash"></i></button>
      </div>`).join("");
    const st = this.data.settlement ?? "";
    const opts = ["", ...SETTLEMENTS].map(k => `<option value="${k}" ${st === k ? "selected" : ""}>${esc(t(k ? `Settlement.${k}` : "Settlement.none"))}</option>`).join("");
    return `<div class="dqm-stockroll">
        <label>${esc(t("Config.Settlement"))} <select data-path="settlement" data-rerender="1">${opts}</select></label>
        <button type="button" data-action="rollStock" ${st ? "" : "disabled"}><i class="fa-solid fa-dice"></i> ${esc(t("Config.RollStock"))}</button>
      </div>
      ${ctx.goods ? this.#qualityRow() : ""}
      <p class="dqm-hint">${esc(t("Config.RollStockHint", { theme: resolveTheme(this.data.theme ?? "general").name }))}</p>
      ${ctx.goods ? this.#goodsPicker(ctx.goods) : ""}
      <div class="dqm-drop" data-drop="stock"><i class="fa-solid fa-box-open"></i> ${esc(t("Config.DropStock"))}</div>
      <div class="dqm-list">${rows || `<p class="dqm-empty">${esc(t("Config.NoStock"))}</p>`}</div>`;
  }

  #buyTab() {
    const d = this.data;
    const rows = CATEGORIES.map(c => {
      const v = d.buy[c];
      const on = v !== null && v !== undefined && v !== "";
      return `<div class="dqm-crow-item">
        <label class="dqm-check grow"><input type="checkbox" data-buy-toggle="${c}" ${on ? "checked" : ""}> ${esc(t(`Category.${c}`))}</label>
        <input type="number" min="0" max="200" data-path="buy.${c}" data-type="number" value="${on ? v : 50}" ${on ? "" : "disabled"}> %
      </div>`;
    }).join("");
    return `<p class="dqm-hint">${esc(t("Config.BuyHint"))}</p><div class="dqm-list">${rows}</div>
      <label class="dqm-check"><input type="checkbox" data-path="buyMagic" ${d.buyMagic ? "checked" : ""}> ${esc(t("Config.BuyMagic"))}</label>`;
  }

  #restockTab(ctx) {
    const d = this.data;
    const rows = ctx.tables.map(({ i, tb, doc }) => `
      <div class="dqm-crow-item ${doc ? "" : "missing"}">
        <img src="${esc(doc?.img ?? "icons/svg/d20-grey.svg")}" alt="">
        <span class="n">${esc(doc?.name ?? t("Config.Missing"))}</span>
        <label>${esc(t("Config.Draws"))} <input type="text" class="formula" data-path="tables.${i}.formula" value="${esc(tb.formula)}"></label>
        <button type="button" class="icon" data-action="removeTable" data-index="${i}"><i class="fa-solid fa-trash"></i></button>
      </div>`).join("");
    return `<div class="dqm-drop" data-drop="tables"><i class="fa-solid fa-table-list"></i> ${esc(t("Config.DropTables"))}</div>
      <div class="dqm-list">${rows || `<p class="dqm-empty">${esc(t("Config.NoTables"))}</p>`}</div>
      <div class="dqm-grid2">
        <label>${esc(t("Config.RestockMode"))}<select data-path="restock.mode">
          <option value="fill" ${d.restock.mode === "fill" ? "selected" : ""}>${esc(t("Config.ModeFill"))}</option>
          <option value="reroll" ${d.restock.mode === "reroll" ? "selected" : ""}>${esc(t("Config.ModeReroll"))}</option></select></label>
        <label>${esc(t("Config.RestockAuto"))}<select data-path="restock.auto">
          ${["daily", "weekly", "manual"].map(k => `<option value="${k}" ${d.restock.auto === k ? "selected" : ""}>${esc(t(`Config.Auto.${k}`))}</option>`).join("")}</select></label>
      </div>
      <p class="dqm-hint">${esc(t("Config.RestockHint"))}</p>
      <div class="dqm-row-btns"><button type="button" data-action="restockNow" ${d.tables.length || d.settlement ? "" : "disabled"}><i class="fa-solid fa-dice"></i> ${esc(t("Config.RestockNow"))}</button></div>`;
  }

  #servicesTab() {
    const d = this.data;
    const stockOpts = sel => this.data.stock.filter(e => e.uuid)
      .map(e => `<option value="${esc(e.uuid)}" ${sel === e.uuid ? "selected" : ""}>${esc(fromUuidSync(e.uuid)?.name ?? e.uuid)}</option>`).join("");
    const services = d.services.map((s, i) => `
      <div class="dqm-svc-edit">
        <div class="dqm-crow-item">
          <i class="${esc(s.icon || "fa-solid fa-handshake")}"></i>
          <input type="text" class="grow" data-path="services.${i}.name" value="${esc(s.name)}">
          ${s.effect === "giveItem" ? `<span class="dqm-hint">${esc(t("Config.GivePrice"))}</span>` : `<label>${esc(t("Config.Price"))} <input type="number" min="0" step="0.1" data-path="services.${i}.price" data-type="number" value="${s.price}"></label>`}
          ${s.kind === "order" ? `<label>${esc(t("Config.Days"))} <input type="number" min="1" data-path="services.${i}.days" data-type="number" value="${s.days || 1}"></label>` : ""}
          <button type="button" class="icon" data-action="removeService" data-index="${i}"><i class="fa-solid fa-trash"></i></button>
        </div>
        <input type="text" class="dqm-desc" data-path="services.${i}.description" value="${esc(s.description ?? "")}" placeholder="${esc(t("Config.Description"))}">
        ${!s.presetKey ? `<label class="dqm-kind">${esc(t("Config.Kind"))} <select data-path="services.${i}.kind" data-rerender="1">
            <option value="instant" ${s.kind === "instant" ? "selected" : ""}>${esc(t("Service.Kind.instant"))}</option>
            <option value="order" ${s.kind === "order" ? "selected" : ""}>${esc(t("Service.Kind.order"))}</option></select></label>` : ""}
        ${s.effect === "giveItem" ? `<label class="dqm-kind">${esc(t("Config.GiveItem"))} <select data-path="services.${i}.itemUuid"><option value="">–</option>${stockOpts(s.itemUuid)}</select></label>` : ""}
      </div>`).join("");
    const presets = listServices({ includeHidden: false }).map(sv =>
      `<button type="button" data-action="addPreset" data-key="${esc(sv.key)}"><i class="${esc(sv.icon)}"></i> ${esc(sv.name)}</button>`).join("");
    // Zauber vom Bogen des NSCs
    const offer = d.spellOffer ?? {};
    const prices = spellPrices();
    const spellRows = merchantSpells(this.actor, { spellOffer: offer }).map(r => {
      const a = r.avail;
      const availTxt = a.unlimited ? t("Spell.Unlimited") : a.source === "uses" ? t("Spell.UsesLeft", { n: a.left, max: r.item.system.uses?.max ?? a.left })
        : a.levels.length ? t("Spell.Left", { n: a.left }) : t("Spell.NoSlotsCfg");
      const eff = { heal: "Spell.EffHeal", condition: "Spell.EffCondition", identify: "Spell.EffIdentify", card: "Spell.EffCard" }[r.kind];
      const cond = r.kind === "condition" ? ` <small>(${esc((CONDITION_SPELLS[spellIdentifier(r.item)] ?? []).map(conditionLabel).join(", "))})</small>` : "";
      return `<div class="dqm-crow-item spell">
        <label class="dqm-check" data-tooltip="${esc(t("Spell.OfferTip"))}"><input type="checkbox" data-path="spellOffer.${r.item.id}" ${r.offered ? "checked" : ""}></label>
        <img src="${esc(r.item.img)}" alt=""><span class="n">${esc(r.item.name)} <span class="dqm-pill">${esc(t(eff))}</span>${cond}</span>
        <span class="p">${esc(t("Service.LevelN", { level: r.level }))} · ${esc(fmtCp(Math.round((prices[r.level] ?? 0) * 100)))}</span>
        <span class="p dim">${esc(availTxt)}</span></div>`;
    }).join("");
    // Anfertigung
    const c = craftSettings(d);
    const packs = itemPacks().map(p => `<label class="dqm-check"><input type="checkbox" data-craft-pack="${esc(p.id)}" ${c.packs.includes(p.id) ? "checked" : ""}> ${esc(p.label)}</label>`).join("");
    return `<h3>${esc(t("Config.Services"))}</h3>
      <div class="dqm-list">${services || `<p class="dqm-empty">${esc(t("Config.NoServices"))}</p>`}</div>
      <div class="dqm-row-btns wrap">${presets}<button type="button" data-action="addCustom"><i class="fa-solid fa-plus"></i> ${esc(t("Config.AddCustom"))}</button></div>
      <h3>${esc(t("Config.Spells"))}</h3>
      <p class="dqm-hint">${esc(t("Spell.CfgHint", { name: this.actor.name }))}</p>
      <div class="dqm-list">${spellRows || `<p class="dqm-empty">${esc(t("Spell.CfgNone"))}</p>`}</div>
      <div class="dqm-drop" data-drop="spells"><i class="fa-solid fa-wand-sparkles"></i> ${esc(t("Spell.CfgDrop"))}</div>
      <label class="dqm-check"><input type="checkbox" data-path="spellRestore" ${d.spellRestore !== false ? "checked" : ""}> ${esc(t("Spell.CfgRestore"))}</label>
      <p class="dqm-hint">${esc(t("Config.SpellHint"))}</p>
      <h3>${esc(t("Craft.Name"))}</h3>
      <label class="dqm-check"><input type="checkbox" data-path="craft.enabled" data-rerender="1" ${c.enabled ? "checked" : ""}> ${esc(t("Craft.CfgEnable"))}</label>
      ${c.enabled ? `<div class="dqm-grid2">
          <label>${esc(t("Craft.CfgHelpers"))}<input type="number" min="0" max="50" data-path="craft.helpers" data-type="number" value="${c.helpers}"></label>
          <div><span class="dqm-lab">${esc(t("Craft.CfgTypes"))}</span>
            <label class="dqm-check"><input type="checkbox" data-craft-type="weapon" ${c.types.includes("weapon") ? "checked" : ""}> ${esc(t("Category.weapon"))}</label>
            <label class="dqm-check"><input type="checkbox" data-craft-type="armor" ${c.types.includes("armor") ? "checked" : ""}> ${esc(t("Category.armor"))}</label></div>
        </div>
        <span class="dqm-lab">${esc(t("Craft.CfgPacks"))}</span>
        <div class="dqm-packlist">${packs}</div>
        <p class="dqm-hint">${esc(t("Craft.CfgHint"))}</p>
        ${commissionType(d) ? `<p class="dqm-hint"><i class="fa-solid fa-boxes-stacked"></i> ${esc(t("Craft.CfgCommission"))}</p>` : ""}` : ""}`;
  }

  /* ---------------- Eingaben ---------------- */

  #onInput(ev) {
    const el = ev.currentTarget;
    const path = el.dataset.path;
    let value;
    if (el.type === "checkbox") value = el.checked;
    else if (el.dataset.type === "number") value = el.value === "" ? null : Number(el.value);
    else value = el.value;
    foundry.utils.setProperty(this.data, path, value);
    if (path === "theme" && this.isNew) this.#applyTheme();
    if (el.dataset.rerender) this.render();
  }

  #applyTheme() {
    const th = resolveTheme(this.data.theme);
    if (!th) return;
    this.data.buy = Object.fromEntries(CATEGORIES.map(c => [c, th.buy[c] ?? null]));
    for (const key of th.services) {
      if (this.data.services.some(s => s.presetKey === key)) continue;
      const sv = this.#preset(key);
      if (sv) this.data.services.push(sv);
    }
    if (GOODS_COMMISSION_TYPES.includes(th.stock?.goods?.type) && goodsActive()) this.data.craft = { ...craftSettings(this.data), enabled: true };
  }

  #preset(key) {
    return serviceFromPreset(key);
  }

  async #onDrop(ev, kind) {
    ev.preventDefault();
    ev.currentTarget?.classList?.remove("over");
    const TE = foundry.applications.ux.TextEditor.implementation;
    const data = TE.getDragEventData(ev);
    const uuids = [];
    if (data.type === "Folder" && data.uuid) {
      const folder = await fromUuid(data.uuid);
      for (const doc of folder?.contents ?? []) uuids.push(doc.uuid);
    } else if (data.uuid) uuids.push(data.uuid);
    for (const uuid of uuids) {
      const doc = await fromUuid(uuid);
      if (!doc) continue;
      if (kind === "stock" && doc.documentName === "Item" && doc.type !== "spell") {
        const ex = this.data.stock.find(e => e.uuid === doc.uuid);
        if (ex) ex.qty += 1;
        else this.data.stock.push({ id: randomId(), uuid: doc.uuid, qty: 1, infinite: false, hidden: false, locked: false });
      } else if (kind === "tables" && doc.documentName === "RollTable") {
        if (!this.data.tables.some(x => x.uuid === doc.uuid)) this.data.tables.push({ uuid: doc.uuid, formula: "1d4" });
      } else if (kind === "spells" && doc.documentName === "Item" && doc.type === "spell") {
        // Zauber direkt auf den Bogen des NSCs legen und gleich anbieten
        if (this.actor.items.some(i => i.type === "spell" && i.name === doc.name)) continue;
        const data = doc.pack ? game.items.fromCompendium(doc) : doc.toObject();
        const [created] = await this.actor.createEmbeddedDocuments("Item", [data]);
        if (created) (this.data.spellOffer ??= {})[created.id] = true;
      } else ui.notifications.warn(t("Config.WrongDrop"));
    }
    this.render();
  }

  /* ---------------- Aktionen ---------------- */

  static #onTab(ev, target) { this.tab = target.dataset.tab; this.render(); }

  static async #onSave() {
    // Kategorie-Schalter des Ankaufs auswerten
    for (const cb of this.element.querySelectorAll("[data-buy-toggle]")) {
      const c = cb.dataset.buyToggle;
      if (!cb.checked) this.data.buy[c] = null;
      else if (this.data.buy[c] === null || this.data.buy[c] === undefined) this.data.buy[c] = 50;
    }
    await setMerchant(this.actor, this.data);
    clearCraftCache();
    this.isNew = false;
    ui.notifications.info(t("Config.Saved"));
    this.render();
  }

  static #onPickBanner() {
    const FP = foundry.applications.apps.FilePicker.implementation;
    new FP({ type: "image", current: this.data.banner, callback: path => { this.data.banner = path; this.render(); } }).render(true);
  }

  static #onClearBanner() { this.data.banner = ""; this.render(); }

  static #onThemeDefaults() { this.#applyTheme(); this.render(); ui.notifications.info(t("Config.ThemeApplied")); }

  static #onRemoveStock(ev, target) { this.data.stock.splice(Number(target.dataset.index), 1); this.render(); }
  static #onRemoveTable(ev, target) { this.data.tables.splice(Number(target.dataset.index), 1); this.render(); }
  static #onRemoveService(ev, target) { this.data.services.splice(Number(target.dataset.index), 1); this.render(); }

  static #onAddPreset(ev, target) {
    const sv = this.#preset(target.dataset.key);
    if (sv) this.data.services.push(sv);
    this.render();
  }

  /** Händler-Vorlage übernehmen (überschreibt Sortiment, Ankauf, Dienste usw.; Stimmung, Log und Aufträge bleiben). */
  static async #onApplyTemplate() {
    const id = this.element.querySelector(".dqm-tplselect")?.value;
    const tpl = listMerchantTemplates().find(x => x.id === id);
    if (!tpl) return;
    const ok = await foundry.applications.api.DialogV2.confirm({
      window: { title: t("Config.TemplateApply") },
      content: `<p>${esc(t("Config.TemplateConfirm", { name: tpl.name }))}</p>`,
      rejectClose: false
    });
    if (!ok) return;
    this.data = applyMerchantTemplate(this.data, tpl);
    this.render();
    ui.notifications.info(t("Config.TemplateApplied", { name: tpl.name }));
  }

  /** Aktuelle Einstellungen dieses Händlers als Vorlage speichern. */
  static async #onSaveTemplate() {
    const name = await foundry.applications.api.DialogV2.prompt({
      window: { title: t("Config.TemplateSave") },
      content: `<label class="dqm-dlg-field">${esc(t("Config.TemplateName"))}<input type="text" name="name" value="${esc(this.actor.name)}" autofocus></label>`,
      ok: { label: t("Config.Save"), callback: (ev, button) => button.form.elements.name.value.trim() },
      rejectClose: false
    });
    if (!name) return;
    const store = getStore();
    const existing = Object.entries(store.merchants).find(([, m]) => m?.name === name);
    const id = existing?.[0] ?? randomId();
    store.merchants[id] = { name, data: merchantTemplateFrom(this.data) };
    await saveStore(store);
    ui.notifications.info(t("Config.TemplateSaved", { name }));
    this.render();
  }

  static #onAddCustom() {
    this.data.services.push({ id: randomId(), kind: "instant", name: t("Config.NewService"), description: "", price: 5, days: 1, target: null, effect: null, icon: "fa-solid fa-handshake" });
    this.render();
  }

  /** Ware aus der Auswahlliste ins Lager: neu mit Menge 1, vorhandene Ware +1. */
  static #onAddGoods(ev, target) {
    const uuid = target.dataset.uuid;
    const e = this.data.stock.find(x => x.uuid === uuid && !x.data);
    if (e) { if (!e.infinite) e.qty = (Number(e.qty) || 0) + 1; }
    else this.data.stock.push({ id: randomId(), uuid, qty: 1, infinite: false, hidden: false });
    this.render();
  }

  static async #onRollStock(ev, target) {
    target.disabled = true;
    try {
      const res = await rollAssortment(this.data, { mode: "replace" });
      if (!res) return;
      if (!res.picked.length) ui.notifications.warn(t("Config.RollStockEmpty"));
      else ui.notifications.info(t("Config.RollStockDone", { n: res.picked.length }));
    } finally { this.render(); }
  }

  static async #onRestockNow() {
    await MerchantConfig.#onSave.call(this);
    await restock(this.actor, { manual: true });
    this.data = getMerchant(this.actor);
    this.render();
  }
}

/* Live-Abgleich: Bei Änderungen am Händler (z. B. Käufe) das Lager im offenen Konfig-Fenster aktualisieren. */
Hooks.on("updateActor", actor => {
  const app = MerchantConfig.instances.get(actor.id);
  if (!app?.rendered) return;
  const fresh = getMerchant(actor);
  app.data.stock = fresh.stock;
  app.data.cash = fresh.cash;
  app.data.orders = fresh.orders;
  app.data.log = fresh.log;
  app.data.undo = fresh.undo;
  app.data.haggle = fresh.haggle;
  app.data.mood = fresh.mood;
  app.render();
});
