/**
 * Vorlagen-Verwaltung (Moduleinstellungen → „Vorlagen verwalten“).
 * Bearbeitet eine Arbeitskopie; erst „Speichern“ schreibt in die Welt-Einstellung.
 */
import { MODULE_ID, CATEGORIES } from "../constants.mjs";
import { t, esc } from "../data.mjs";
import { paletteVars, applyPalette, validColor } from "../palette.mjs";
import {
  getStore, saveStore, listThemes, resolveTheme, themeOverride, newThemeKey, LINE_SLOTS, defaultLines, lineSetting,
  defaultSigns, listServices, resolveService, serviceOverride, listMerchantTemplates, exportStore, importStore, bannerFolder
} from "../registry.mjs";
import { STOCK_GROUPS, SETTLEMENTS, RARITIES, settlementProfile, rollAssortment, clearStockCache, stockPackChoices, goodsActive, goodsCategories } from "../stock.mjs";
import { GOODS_TYPES, QUALITIES } from "../constants.mjs";

const { ApplicationV2 } = foundry.applications.api;
const confirm = opts => foundry.applications.api.DialogV2.confirm(opts);
const TABS = ["themes", "lines", "services", "stock", "merchants", "transfer"];
const SLOT_ICON = {
  greetFriendly: "fa-face-smile", greetIrritated: "fa-face-meh", greetAngry: "fa-face-angry", purchase: "fa-coins",
  sell: "fa-hand-holding-dollar", farewell: "fa-door-open", haggleGood: "fa-thumbs-up", haggleBad: "fa-thumbs-down"
};

export class TemplatesApp extends ApplicationV2 {

  constructor(options = {}) {
    super(options);
    this.store = getStore();
    this.tab = "themes";
    this.themeKey = "smith";
    this.linesTheme = "smith";
    this.serviceKey = null;
    this.dirty = false;
  }

  static DEFAULT_OPTIONS = {
    classes: ["impcraft-merchant", "dqm-config", "dqm-templates"],
    window: { icon: "fa-solid fa-layer-group", resizable: true },
    position: { width: 900, height: 760 },
    actions: {
      tmTab: TemplatesApp.#onTab,
      tmSave: TemplatesApp.#onSave,
      tmRevert: TemplatesApp.#onRevert,
      selectTheme: TemplatesApp.#onSelectTheme,
      newTheme: TemplatesApp.#onNewTheme,
      duplicateTheme: TemplatesApp.#onDuplicateTheme,
      resetTheme: TemplatesApp.#onResetTheme,
      deleteTheme: TemplatesApp.#onDeleteTheme,
      pickBanner: TemplatesApp.#onPickBanner,
      resetBanner: TemplatesApp.#onResetBanner,
      copyDefaults: TemplatesApp.#onCopyDefaults,
      clearTable: TemplatesApp.#onClearTable,
      selectService: TemplatesApp.#onSelectService,
      newService: TemplatesApp.#onNewService,
      resetService: TemplatesApp.#onResetService,
      deleteService: TemplatesApp.#onDeleteService,
      deleteMerchantTpl: TemplatesApp.#onDeleteMerchantTpl,
      removeStockItem: TemplatesApp.#onRemoveStockItem,
      previewStock: TemplatesApp.#onPreviewStock,
      exportJson: TemplatesApp.#onExport,
      importJson: TemplatesApp.#onImport
    }
  };

  get title() { return t("Tpl.Title"); }

  async close(options = {}) {
    if (this.dirty && !options.force) {
      const ok = await confirm({
        window: { title: t("Tpl.Title") }, content: `<p>${esc(t("Tpl.Unsaved"))}</p>`, rejectClose: false
      });
      if (!ok) return this;
    }
    return super.close(options);
  }

  /* ---------------------------------------------------------------- */
  /*  Rendern                                                          */
  /* ---------------------------------------------------------------- */

  async _prepareContext() {
    const ctx = {};
    if (this.tab === "themes" && this.themeKey) {
      ctx.stockItems = {};
      const st = resolveTheme(this.themeKey, this.store)?.stock;
      for (const uuid of [...(st?.include ?? []), ...(st?.exclude ?? [])]) {
        const doc = await fromUuid(uuid).catch(() => null);
        ctx.stockItems[uuid] = doc ? { name: doc.name, img: doc.img } : null;
      }
      ctx.goodsCats = goodsActive() && st?.goods?.type ? await goodsCategories(st.goods.type) : [];
    }
    if (this.tab === "lines") {
      ctx.tables = {};
      const th = this.store.themes[this.linesTheme]?.lines ?? {};
      for (const [slot, l] of Object.entries(th)) if (l?.table) ctx.tables[slot] = await fromUuid(l.table).catch(() => null);
      if (this.store.signs?.table) ctx.signTable = await fromUuid(this.store.signs.table).catch(() => null);
    }
    return ctx;
  }

  async _renderHTML(ctx) {
    const tabs = TABS.map(k => `<button type="button" class="${this.tab === k ? "active" : ""}" data-action="tmTab" data-tab="${k}">${esc(t(`Tpl.Tab.${k}`))}</button>`).join("");
    let body;
    switch (this.tab) {
      case "lines": body = this.#linesTab(ctx); break;
      case "services": body = this.#servicesTab(); break;
      case "stock": body = this.#stockTab(); break;
      case "merchants": body = this.#merchantsTab(); break;
      case "transfer": body = this.#transferTab(); break;
      default: body = this.#themesTab(ctx);
    }
    return `<section class="dqm-cfg">
      <header class="dqm-cfg-head">
        <div><h2>${esc(t("Tpl.Title"))}</h2><p class="dqm-hint">${esc(t("Tpl.Intro"))}</p></div>
        ${this.dirty ? `<span class="dqm-pill warn">${esc(t("Tpl.Dirty"))}</span>` : ""}
        <button type="button" class="dqm-tmrevert" data-action="tmRevert" ${this.dirty ? "" : "disabled"}><i class="fa-solid fa-rotate-left"></i> ${esc(t("Tpl.Revert"))}</button>
        <button type="button" class="dqm-save" data-action="tmSave"><i class="fa-solid fa-floppy-disk"></i> ${esc(t("Config.Save"))}</button>
      </header>
      <nav class="dqm-tabs">${tabs}</nav>
      <div class="dqm-cfg-body">${body}</div>
    </section>`;
  }

  _replaceHTML(result, content) {
    const scroll = content.querySelector(".dqm-cfg-body")?.scrollTop ?? 0;
    const side = content.querySelector(".dqm-tm-side")?.scrollTop ?? 0;
    content.innerHTML = result;
    const el = content.querySelector(".dqm-cfg-body");
    if (el) el.scrollTop = scroll;
    const sd = content.querySelector(".dqm-tm-side");
    if (sd) sd.scrollTop = side;
  }

  _onRender() {
    applyPalette(this.element);
    const on = (sel, type, fn) => this.element.querySelectorAll(sel).forEach(el => el.addEventListener(type, ev => fn(ev, el)));
    on("[data-theme-field]", "change", (ev, el) => this.#onThemeField(el));
    on("[data-buy-cat]", "change", () => this.#onBuyChange());
    on("[data-theme-service]", "change", () => this.#onThemeServices());
    on("[data-stock-group]", "change", () => this.#onStockGroups());
    on("[data-goods-type]", "change", (ev, el) => { const st = this.#themeStock(); st.goods = el.value ? { type: el.value, categories: null } : null; this.#applyTheme({ stock: st }); });
    on("[data-goods-cat]", "change", () => {
      const st = this.#themeStock();
      const boxes = [...this.element.querySelectorAll("[data-goods-cat]")];
      const checked = boxes.filter(cb => cb.checked).map(cb => cb.dataset.goodsCat);
      st.goods = { type: st.goods?.type, categories: checked.length === boxes.length ? null : checked };
      this.#applyTheme({ stock: st });
    });
    on("[data-stock-pack]", "change", () => this.#onStockPacks());
    on("[data-settle]", "change", (ev, el) => this.#onSettlementField(el));
    for (const zone of this.element.querySelectorAll("[data-stock-drop]")) {
      zone.addEventListener("dragover", ev => { ev.preventDefault(); zone.classList.add("over"); });
      zone.addEventListener("dragleave", () => zone.classList.remove("over"));
      zone.addEventListener("drop", ev => this.#onStockDrop(ev, zone.dataset.stockDrop));
    }
    on("[data-line-slot]", "change", (ev, el) => this.#onLineText(el));
    on("[data-sign-list]", "change", (ev, el) => this.#onSignText(el));
    on("[data-service-field]", "change", (ev, el) => this.#onServiceField(el));
    on("[data-mtpl-name]", "change", (ev, el) => {
      const m = this.store.merchants[el.dataset.mtplName];
      if (m) { m.name = el.value.trim() || m.name; this.#touch(false); }
    });
    on(".dqm-lines-theme", "change", (ev, el) => { this.linesTheme = el.value; this.render(); });
    for (const zone of this.element.querySelectorAll("[data-table-drop]")) {
      zone.addEventListener("dragover", ev => { ev.preventDefault(); zone.classList.add("over"); });
      zone.addEventListener("dragleave", () => zone.classList.remove("over"));
      zone.addEventListener("drop", ev => this.#onTableDrop(ev, zone.dataset.tableDrop));
    }
    // Farbwähler und Textfeld synchron halten
    on("[data-color-pick]", "input", (ev, el) => {
      const txt = this.element.querySelector(`[data-theme-field="${el.dataset.colorPick}"]`);
      if (txt) txt.value = el.value;
      const val = f => this.element.querySelector(`[data-theme-field="${f}"]`)?.value;
      applyPalette(this.element.querySelector(".dqm-tm-prev"), val("ground"), val("accent"));
    });
    on("[data-color-pick]", "change", (ev, el) => {
      const txt = this.element.querySelector(`[data-theme-field="${el.dataset.colorPick}"]`);
      if (txt) this.#onThemeField(txt);
    });
  }

  #touch(render = true) {
    this.dirty = true;
    if (render) this.render();
    else this.element?.querySelector(".dqm-tmrevert")?.removeAttribute("disabled");
  }

  /* ---------------- Themes ---------------- */

  #themesTab(ctx = {}) {
    const themes = listThemes({ store: this.store });
    if (!themes.some(th => th.key === this.themeKey)) this.themeKey = themes[0]?.key;
    const th = resolveTheme(this.themeKey, this.store);
    const side = themes.map(x => `<button type="button" class="dqm-tm-item ${x.key === th.key ? "active" : ""} ${x.hidden ? "dim" : ""}" data-action="selectTheme" data-key="${esc(x.key)}">
        <span class="sw" style="background:linear-gradient(90deg, ${esc(x.ground)} 55%, ${esc(x.accent)})"></span>
        <span class="n">${esc(x.name)}</span>
        ${x.custom ? `<span class="dqm-pill good">${esc(t("Tpl.Custom"))}</span>` : x.changed ? `<span class="dqm-pill">${esc(t("Tpl.Changed"))}</span>` : ""}
        ${x.hidden ? `<i class="fa-solid fa-eye-slash" data-tooltip="${esc(t("Tpl.HiddenTip"))}"></i>` : ""}
      </button>`).join("");
    const buy = CATEGORIES.map(c => {
      const v = th.buy[c];
      const on = v !== null && v !== undefined;
      return `<label class="dqm-check dqm-buycell"><input type="checkbox" data-buy-cat="${c}" data-kind="toggle" ${on ? "checked" : ""}>
        <span>${esc(t(`Category.${c}`))}</span>
        <input type="number" min="0" max="200" step="5" data-buy-cat="${c}" data-kind="pct" value="${on ? v : 50}" ${on ? "" : "disabled"}> %</label>`;
    }).join("");
    const services = listServices({ store: this.store }).map(sv => `<label class="dqm-check"><input type="checkbox" data-theme-service="${esc(sv.key)}" ${th.services.includes(sv.key) ? "checked" : ""}>
        <i class="${esc(sv.icon)}"></i> ${esc(sv.name)}${sv.hidden ? ` <small>(${esc(t("Tpl.Hidden"))})</small>` : ""}</label>`).join("");
    const color = (f, label) => `<label>${esc(label)}<span class="dqm-colorrow">
        <input type="color" data-color-pick="${f}" value="${esc(th[f])}">
        <input type="text" data-theme-field="${f}" value="${esc(th[f])}" maxlength="9"></span></label>`;
    return `<div class="dqm-tm-split">
      <aside class="dqm-tm-side">
        ${side}
        <div class="dqm-row-btns wrap">
          <button type="button" data-action="newTheme"><i class="fa-solid fa-plus"></i> ${esc(t("Tpl.NewTheme"))}</button>
          <button type="button" data-action="duplicateTheme"><i class="fa-solid fa-copy"></i> ${esc(t("Tpl.Duplicate"))}</button>
        </div>
      </aside>
      <div class="dqm-tm-main">
        <div class="dqm-tm-prev" style="${esc(paletteVars(th.ground, th.accent))}">
          <img src="${esc(th.banner)}" alt="">
          <div class="dqm-tm-prev-fade"></div>
          <div class="dqm-tm-prev-name">${esc(th.name)}</div>
          <div class="dqm-tm-prev-bar"><span class="act">${esc(t("Tab.Buy"))}</span><span>${esc(t("Tab.Sell"))}</span><span class="btn">${esc(t("Haggle.Button"))}</span></div>
        </div>
        <div class="dqm-form">
          <label>${esc(t("Tpl.Name"))}<input type="text" data-theme-field="name" value="${esc(th.name)}"></label>
          <label>${esc(t("Tpl.Banner"))}<span class="dqm-colorrow">
            <input type="text" data-theme-field="banner" value="${esc(th.banner)}">
            <button type="button" data-action="pickBanner" data-tooltip="${esc(t("Config.PickBanner"))}"><i class="fa-solid fa-image"></i></button>
            ${!th.custom ? `<button type="button" data-action="resetBanner" data-tooltip="${esc(t("Tpl.ResetBanner"))}"><i class="fa-solid fa-rotate-left"></i></button>` : ""}
          </span></label>
          <p class="dqm-hint">${esc(t("Tpl.BannerHint", { path: `worlds/${game.world?.id ?? "…"}/${MODULE_ID}` }))}</p>
          <div class="dqm-grid2">
            ${color("ground", t("Tpl.Color.ground"))}${color("accent", t("Tpl.Color.accent"))}
          </div>
          <h3>${esc(t("Config.Tab.buy"))}</h3>
          <div class="dqm-buygrid">${buy}</div>
          <h3>${esc(t("Tpl.ThemeServices"))}</h3>
          <div class="dqm-svcgrid">${services}</div>
          <p class="dqm-hint">${esc(t("Tpl.ThemeHint"))}</p>
          ${this.#themeStockSection(th, ctx)}
          <label class="dqm-check"><input type="checkbox" data-theme-field="hidden" ${th.hidden ? "checked" : ""}> ${esc(t("Tpl.HideTheme"))}</label>
          <div class="dqm-row-btns">
            ${th.custom ? `<button type="button" class="danger" data-action="deleteTheme"><i class="fa-solid fa-trash"></i> ${esc(t("Tpl.DeleteTheme"))}</button>`
              : `<button type="button" data-action="resetTheme" ${th.changed ? "" : "disabled"}><i class="fa-solid fa-rotate-left"></i> ${esc(t("Tpl.ResetTheme"))}</button>`}
          </div>
        </div>
      </div>
    </div>`;
  }

  #themeStockSection(th, ctx) {
    const st = th.stock;
    const groups = STOCK_GROUPS.map(g => `<label class="dqm-check"><input type="checkbox" data-stock-group="${g}" ${st.groups.includes(g) ? "checked" : ""}> ${esc(t(`StockGroup.${g}`))}</label>`).join("");
    const chips = list => st[list].map(uuid => {
      const it = ctx.stockItems?.[uuid];
      return `<span class="dqm-chip-item ${it ? "" : "missing"}"><img src="${esc(it?.img ?? "icons/svg/hazard.svg")}" alt="">${esc(it?.name ?? t("Config.Missing"))}
        <button type="button" class="icon" data-action="removeStockItem" data-list="${list}" data-uuid="${esc(uuid)}" data-tooltip="${esc(t("Tpl.Remove"))}"><i class="fa-solid fa-xmark"></i></button></span>`;
    }).join("");
    const opts = SETTLEMENTS.map(k => `<option value="${k}" ${k === "town" ? "selected" : ""}>${esc(t(`Settlement.${k}`))}</option>`).join("");
    // Impcraft · Waren: Händlertyp und Ordner
    let goods = "";
    if (goodsActive()) {
      const g = st.goods;
      const typeOpts = [`<option value="">${esc(t("Goods.TypeNone"))}</option>`, ...GOODS_TYPES.map(k => `<option value="${k}" ${g?.type === k ? "selected" : ""}>${esc(t(`Goods.Type.${k}`))}</option>`)].join("");
      const cats = (ctx.goodsCats ?? []).map(c => `<label class="dqm-check"><input type="checkbox" data-goods-cat="${esc(c.key)}" ${!g?.categories || g.categories.includes(c.key) ? "checked" : ""}> ${esc(c.name)}</label>`).join("");
      goods = `<h4 class="dqm-sub">${esc(t("Goods.ThemeTitle"))}</h4>
        <div class="dqm-stockroll"><label>${esc(t("Goods.Type.label"))} <select data-goods-type>${typeOpts}</select></label></div>
        ${cats ? `<p class="dqm-hint">${esc(t("Goods.ThemeHint"))}</p><div class="dqm-svcgrid">${cats}</div>` : ""}`;
    }
    return `<h3>${esc(t("Tpl.StockTitle"))}</h3>
      ${goods}
      <h4 class="dqm-sub">${esc(t("Goods.DndTitle"))}</h4>
      <p class="dqm-hint">${esc(t("Tpl.StockGroupsHint"))}</p>
      <div class="dqm-svcgrid">${groups}</div>
      <h4 class="dqm-sub">${esc(t("Tpl.StockInclude"))}</h4>
      <div class="dqm-drop small" data-stock-drop="include"><i class="fa-solid fa-thumbtack"></i> ${esc(t("Tpl.StockIncludeDrop"))}</div>
      <div class="dqm-chips">${chips("include")}</div>
      <h4 class="dqm-sub">${esc(t("Tpl.StockExclude"))}</h4>
      <div class="dqm-drop small" data-stock-drop="exclude"><i class="fa-solid fa-ban"></i> ${esc(t("Tpl.StockExcludeDrop"))}</div>
      <div class="dqm-chips">${chips("exclude")}</div>
      <div class="dqm-stockroll">
        <label>${esc(t("Config.Settlement"))} <select class="dqm-preview-settlement">${opts}</select></label>
        <button type="button" data-action="previewStock"><i class="fa-solid fa-dice"></i> ${esc(t("Tpl.StockPreview"))}</button>
      </div>`;
  }

  #themeStock() { return foundry.utils.deepClone(resolveTheme(this.themeKey, this.store).stock); }

  #onStockGroups() {
    const st = this.#themeStock();
    st.groups = [...this.element.querySelectorAll("[data-stock-group]")].filter(cb => cb.checked).map(cb => cb.dataset.stockGroup);
    this.#applyTheme({ stock: st });
  }

  async #onStockDrop(ev, list) {
    ev.preventDefault();
    const TE = foundry.applications.ux.TextEditor.implementation;
    const data = TE.getDragEventData(ev);
    const doc = data?.uuid ? await fromUuid(data.uuid) : null;
    if (doc?.documentName !== "Item") return ui.notifications.warn(t("Tpl.OnlyItems"));
    if (doc.parent) return ui.notifications.warn(t("Tpl.OnlyWorldItems"));
    const st = this.#themeStock();
    const other = list === "include" ? "exclude" : "include";
    st[other] = st[other].filter(u => u !== doc.uuid);
    if (!st[list].includes(doc.uuid)) st[list].push(doc.uuid);
    this.#applyTheme({ stock: st });
  }

  static #onRemoveStockItem(ev, target) {
    const st = this.#themeStock();
    const list = target.dataset.list;
    st[list] = st[list].filter(u => u !== target.dataset.uuid);
    this.#applyTheme({ stock: st });
  }

  static async #onPreviewStock(ev, target) {
    const settlement = this.element.querySelector(".dqm-preview-settlement")?.value ?? "town";
    target.disabled = true;
    try {
      const fake = { theme: this.themeKey, stock: [] };
      const res = await rollAssortment(fake, { settlement, mode: "replace", store: this.store });
      const rows = (res?.picked ?? []).map(p => `<li><img src="${esc(p.img ?? "")}" alt=""> ${esc(p.name)} <span class="dim">× ${p.qty} · ${esc(String(p.price))} gp</span></li>`).join("");
      await foundry.applications.api.DialogV2.prompt({
        window: { title: t("Tpl.StockPreviewTitle", { theme: resolveTheme(this.themeKey, this.store).name, settlement: t(`Settlement.${settlement}`) }) },
        classes: ["impcraft-merchant", "dqm-dialog"],
        position: { width: 460 },
        content: rows ? `<ul class="dqm-preview-list">${rows}</ul><p class="hint">${esc(t("Tpl.StockPreviewHint"))}</p>` : `<p>${esc(t("Config.RollStockEmpty"))}</p>`,
        ok: { label: t("Tpl.Close") },
        render: (e, dlg) => { const th = resolveTheme(this.themeKey, this.store); applyPalette(dlg.element, th.ground, th.accent); },
        rejectClose: false
      });
    } finally { target.disabled = false; }
  }

  /* ---------------- Sortiment (Kompendien, Ortsgrößen) ---------------- */

  #stockTab() {
    const sel = this.store.stock?.packs ?? [];
    const packs = stockPackChoices().map(p => `<label class="dqm-check"><input type="checkbox" data-stock-pack="${esc(p.id)}" ${sel.includes(p.id) ? "checked" : ""}> ${esc(p.label)}</label>`).join("");
    const rarity = (k, v) => `<select data-settle="${k}" data-field="rarity">${RARITIES.map(r => `<option value="${r}" ${v === r ? "selected" : ""}>${esc(game.i18n.localize(CONFIG.DND5E.itemRarity?.[r] ?? r))}</option>`).join("")}</select>`;
    const quality = (k, f, v) => `<select data-settle="${k}" data-field="${f}">${QUALITIES.map(q => `<option value="${q}" ${v === q ? "selected" : ""}>${esc(t(`Quality.${q}`))}</option>`).join("")}</select>`;
    const rows = SETTLEMENTS.map(k => {
      const p = settlementProfile(k, this.store.stock?.settlements);
      return `<tr><th>${esc(t(`Settlement.${k}`))}</th>
        <td><input type="number" min="1" max="60" data-settle="${k}" data-field="min" value="${p.min}"></td>
        <td><input type="number" min="1" max="60" data-settle="${k}" data-field="max" value="${p.max}"></td>
        <td>${rarity(k, p.rarity)}</td>
        <td><input type="number" min="0" step="any" data-settle="${k}" data-field="price" value="${p.price}"></td>
        ${goodsActive() ? `<td>${quality(k, "qmin", p.qmin)}</td><td>${quality(k, "qmax", p.qmax)}</td>` : ""}</tr>`;
    }).join("");
    return `<h3><i class="fa-solid fa-city"></i> ${esc(t("Tpl.SettleTitle"))}</h3>
      <p class="dqm-hint">${esc(t("Tpl.SettleHint"))}</p>
      <table class="dqm-settle"><thead><tr><th></th><th>${esc(t("Tpl.SettleMin"))}</th><th>${esc(t("Tpl.SettleMax"))}</th><th>${esc(t("Tpl.SettleRarity"))}</th><th>${esc(t("Tpl.SettlePrice"))}</th>${goodsActive() ? `<th>${esc(t("Tpl.SettleQmin"))}</th><th>${esc(t("Tpl.SettleQmax"))}</th>` : ""}</tr></thead><tbody>${rows}</tbody></table>
      <h3><i class="fa-solid fa-book"></i> ${esc(t("Tpl.PacksTitle"))}</h3>
      <p class="dqm-hint">${esc(t("Tpl.PacksHint"))}</p>
      <div class="dqm-packlist">${packs}</div>`;
  }

  #onStockPacks() {
    this.store.stock ??= { packs: [], settlements: {} };
    this.store.stock.packs = [...this.element.querySelectorAll("[data-stock-pack]")].filter(cb => cb.checked).map(cb => cb.dataset.stockPack);
    clearStockCache();
    this.#touch(false);
  }

  #onSettlementField(el) {
    this.store.stock ??= { packs: [], settlements: {} };
    const k = el.dataset.settle;
    const f = el.dataset.field;
    const o = (this.store.stock.settlements[k] ??= {});
    o[f] = ["rarity", "qmin", "qmax"].includes(f) ? el.value : Number(el.value);
    const p = settlementProfile(k, this.store.stock.settlements);
    this.store.stock.settlements[k] = { min: p.min, max: p.max, rarity: p.rarity, price: p.price, qmin: p.qmin, qmax: p.qmax };
    this.#touch();
  }

  #applyTheme(edited) {
    this.store.themes[this.themeKey] = themeOverride(this.themeKey, edited, this.store);
    this.#touch();
  }

  #onThemeField(el) {
    const f = el.dataset.themeField;
    let v = el.type === "checkbox" ? el.checked : el.value.trim();
    if (["accent", "ground"].includes(f) && v && !validColor(v)) {
      ui.notifications.warn(t("Tpl.BadColor"));
      return this.render();
    }
    if (f === "name" && !v && resolveTheme(this.themeKey, this.store).custom) v = t("Tpl.NewThemeName");
    this.#applyTheme({ [f]: v });
  }

  #onBuyChange() {
    const buy = {};
    for (const c of CATEGORIES) {
      const tog = this.element.querySelector(`[data-buy-cat="${c}"][data-kind="toggle"]`);
      const pct = this.element.querySelector(`[data-buy-cat="${c}"][data-kind="pct"]`);
      buy[c] = tog?.checked ? Math.max(0, Number(pct?.value) || 0) : null;
    }
    for (const c of CATEGORIES) if (buy[c] === null) delete buy[c];
    this.#applyTheme({ buy });
  }

  #onThemeServices() {
    const services = [...this.element.querySelectorAll("[data-theme-service]")].filter(cb => cb.checked).map(cb => cb.dataset.themeService);
    this.#applyTheme({ services });
  }

  static #onSelectTheme(ev, target) { this.themeKey = target.dataset.key; this.render(); }

  static #onNewTheme() {
    const key = newThemeKey();
    const base = resolveTheme("general", this.store);
    this.store.themes[key] = { custom: true, base: "general", name: t("Tpl.NewThemeName"), banner: base.banner,
      accent: base.accent, ground: base.ground, buy: { ...base.buy }, services: [] };
    this.themeKey = key;
    this.#touch();
  }

  static #onDuplicateTheme() {
    const src = resolveTheme(this.themeKey, this.store);
    const key = newThemeKey();
    const lines = foundry.utils.deepClone(this.store.themes[src.key]?.lines ?? {});
    this.store.themes[key] = { custom: true, base: src.base, name: t("Tpl.CopyOf", { name: src.name }), banner: src.banner,
      accent: src.accent, ground: src.ground, buy: { ...src.buy }, services: [...src.services], stock: foundry.utils.deepClone(src.stock), lines };
    this.themeKey = key;
    this.#touch();
  }

  static async #onResetTheme() {
    const ov = this.store.themes[this.themeKey];
    if (!ov) return;
    this.store.themes[this.themeKey] = ov.lines ? { lines: ov.lines } : {};
    this.#touch();
  }

  static async #onDeleteTheme() {
    const th = resolveTheme(this.themeKey, this.store);
    const used = game.actors.filter(a => a.getFlag(MODULE_ID, "merchant")?.theme === th.key).map(a => a.name);
    const ok = await confirm({
      window: { title: t("Tpl.DeleteTheme") },
      content: `<p>${esc(t("Tpl.DeleteThemeConfirm", { name: th.name }))}</p>${used.length ? `<p class="dqm-hint">${esc(t("Tpl.UsedBy", { names: used.join(", ") }))}</p>` : ""}`,
      rejectClose: false
    });
    if (!ok) return;
    delete this.store.themes[this.themeKey];
    this.themeKey = "smith";
    this.#touch();
  }

  static async #onPickBanner() {
    const folder = await bannerFolder();
    const th = resolveTheme(this.themeKey, this.store);
    const FP = foundry.applications.apps.FilePicker.implementation;
    const current = th.banner?.startsWith(`modules/${MODULE_ID}`) && folder ? `${folder}/` : th.banner;
    new FP({ type: "image", current, callback: path => this.#applyTheme({ banner: path }) }).render(true);
  }

  static #onResetBanner() { this.#applyTheme({ banner: "" }); }

  /* ---------------- Sprüche ---------------- */

  #linesTab(ctx) {
    const themes = listThemes({ store: this.store });
    if (!themes.some(x => x.key === this.linesTheme)) this.linesTheme = themes[0]?.key;
    const opts = themes.map(x => `<option value="${esc(x.key)}" ${x.key === this.linesTheme ? "selected" : ""}>${esc(x.name)}</option>`).join("");
    const slots = LINE_SLOTS.map(slot => {
      const set = lineSetting(this.linesTheme, slot, this.store);
      const defs = defaultLines(this.linesTheme, slot, this.store);
      const table = ctx.tables?.[slot];
      return `<div class="dqm-lineslot">
        <div class="dqm-lineslot-head"><i class="fa-solid ${SLOT_ICON[slot]}"></i> <b>${esc(t(`Tpl.Slot.${slot}`))}</b>
          ${set?.list?.length || set?.table ? `<span class="dqm-pill">${esc(t("Tpl.Changed"))}</span>` : `<span class="dqm-pill dim">${esc(t("Tpl.Default"))}</span>`}</div>
        <textarea rows="3" data-line-slot="${slot}" placeholder="${esc(defs.join("\n"))}">${esc((set?.list ?? []).join("\n"))}</textarea>
        <div class="dqm-lineslot-foot">
          <div class="dqm-tabledrop ${table ? "set" : ""}" data-table-drop="${slot}">
            ${table ? `<i class="fa-solid fa-table-list"></i> ${esc(table.name)} <button type="button" data-action="clearTable" data-slot="${slot}" data-tooltip="${esc(t("Tpl.ClearTable"))}"><i class="fa-solid fa-xmark"></i></button>`
              : set?.table ? `<i class="fa-solid fa-triangle-exclamation"></i> ${esc(t("Tpl.TableMissing"))} <button type="button" data-action="clearTable" data-slot="${slot}"><i class="fa-solid fa-xmark"></i></button>`
              : `<i class="fa-solid fa-table-list"></i> ${esc(t("Tpl.TableDrop"))}`}
          </div>
          ${!set?.list?.length && defs.length ? `<button type="button" data-action="copyDefaults" data-slot="${slot}"><i class="fa-solid fa-pen"></i> ${esc(t("Tpl.CopyDefaults"))}</button>` : ""}
        </div>
      </div>`;
    }).join("");
    const signs = this.store.signs ?? {};
    const signTable = ctx.signTable;
    return `<div class="dqm-linesbar">
        <label>${esc(t("Tpl.LinesFor"))}<select class="dqm-lines-theme">${opts}</select></label>
        <p class="dqm-hint">${esc(t("Tpl.LinesHint"))}</p>
      </div>
      <div class="dqm-linegrid">${slots}</div>
      <h3><i class="fa-solid fa-sign-hanging"></i> ${esc(t("Tpl.Signs"))}</h3>
      <p class="dqm-hint">${esc(t("Tpl.SignsHint"))}</p>
      <div class="dqm-lineslot wide">
        <textarea rows="4" data-sign-list placeholder="${esc(defaultSigns().join("\n"))}">${esc((signs.list ?? []).join("\n"))}</textarea>
        <div class="dqm-lineslot-foot">
          <div class="dqm-tabledrop ${signTable ? "set" : ""}" data-table-drop="__signs">
            ${signTable ? `<i class="fa-solid fa-table-list"></i> ${esc(signTable.name)} <button type="button" data-action="clearTable" data-slot="__signs"><i class="fa-solid fa-xmark"></i></button>`
              : `<i class="fa-solid fa-table-list"></i> ${esc(t("Tpl.TableDropSigns"))}`}
          </div>
        </div>
      </div>`;
  }

  #lineObj(slot) {
    const th = (this.store.themes[this.linesTheme] ??= {});
    if (resolveTheme(this.linesTheme, this.store).custom) th.custom = true;
    th.lines ??= {};
    return (th.lines[slot] ??= { mode: "list", list: [], table: "" });
  }

  #onLineText(el) {
    const l = this.#lineObj(el.dataset.lineSlot);
    l.list = el.value.split("\n").map(s => s.trim()).filter(Boolean);
    this.#touch();
  }

  #onSignText(el) {
    this.store.signs ??= { mode: "list", list: [], table: "" };
    this.store.signs.list = el.value.split("\n").map(s => s.trim()).filter(Boolean);
    this.#touch();
  }

  async #onTableDrop(ev, slot) {
    ev.preventDefault();
    const TE = foundry.applications.ux.TextEditor.implementation;
    const data = TE.getDragEventData(ev);
    const doc = data?.uuid ? await fromUuid(data.uuid) : null;
    if (doc?.documentName !== "RollTable") return ui.notifications.warn(t("Tpl.OnlyTables"));
    if (slot === "__signs") {
      this.store.signs ??= { mode: "list", list: [], table: "" };
      Object.assign(this.store.signs, { mode: "table", table: doc.uuid });
    } else Object.assign(this.#lineObj(slot), { mode: "table", table: doc.uuid });
    this.#touch();
  }

  static #onClearTable(ev, target) {
    const slot = target.dataset.slot;
    if (slot === "__signs") { if (this.store.signs) Object.assign(this.store.signs, { mode: "list", table: "" }); }
    else Object.assign(this.#lineObj(slot), { mode: "list", table: "" });
    this.#touch();
  }

  static #onCopyDefaults(ev, target) {
    const slot = target.dataset.slot;
    this.#lineObj(slot).list = defaultLines(this.linesTheme, slot, this.store);
    this.#touch();
  }

  /* ---------------- Dienst-Vorlagen ---------------- */

  #servicesTab() {
    const list = listServices({ store: this.store });
    if (!list.some(s => s.key === this.serviceKey)) this.serviceKey = list[0]?.key;
    const sv = resolveService(this.serviceKey, this.store);
    const side = list.map(x => `<button type="button" class="dqm-tm-item ${x.key === sv?.key ? "active" : ""} ${x.hidden ? "dim" : ""}" data-action="selectService" data-key="${esc(x.key)}">
        <i class="${esc(x.icon)}"></i><span class="n">${esc(x.name)}</span>
        ${x.custom ? `<span class="dqm-pill good">${esc(t("Tpl.Custom"))}</span>` : x.changed ? `<span class="dqm-pill">${esc(t("Tpl.Changed"))}</span>` : ""}
      </button>`).join("");
    if (!sv) return `<div class="dqm-tm-split"><aside class="dqm-tm-side">${side}</aside><div></div></div>`;
    const sel = (f, opts) => `<select data-service-field="${f}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(sv[f] ?? "") === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
    return `<div class="dqm-tm-split">
      <aside class="dqm-tm-side">${side}
        <div class="dqm-row-btns"><button type="button" data-action="newService"><i class="fa-solid fa-plus"></i> ${esc(t("Tpl.NewService"))}</button></div>
      </aside>
      <div class="dqm-tm-main dqm-form">
        <label>${esc(t("Tpl.Name"))}<input type="text" data-service-field="name" value="${esc(sv.name)}"></label>
        <label>${esc(t("Config.Description"))}<input type="text" data-service-field="description" value="${esc(sv.description)}"></label>
        <div class="dqm-grid2">
          <label>${esc(t("Config.Kind"))}${sel("kind", [["instant", t("Service.Kind.instant")], ["order", t("Service.Kind.order")]])}</label>
          <label>${esc(t("Tpl.PriceGp"))}<input type="number" min="0" step="0.1" data-service-field="price" data-type="number" value="${sv.price ?? 0}" ${sv.effect === "giveItem" ? "disabled" : ""}></label>
          ${sv.kind === "order" ? `<label>${esc(t("Config.Days"))}<input type="number" min="1" data-service-field="days" data-type="number" value="${sv.days || 1}"></label>` : ""}
          <label>${esc(t("Tpl.Target"))}${sel("target", [["", t("Tpl.TargetNone")], ["weapon", t("Category.weapon")], ["armor", t("Category.armor")], ["unidentified", t("Tpl.TargetUnidentified")]])}</label>
          <label>${esc(t("Tpl.Effect"))}${sel("effect", [["", t("Tpl.EffectNone")], ["silver", t("Tpl.EffectSilver")], ["identify", t("Tpl.EffectIdentify")], ["giveItem", t("Tpl.EffectGive")]])}</label>
          ${sv.effect === "giveItem" ? `<label>${esc(t("Tpl.Discount"))}<input type="number" min="0.1" max="1" step="0.05" data-service-field="discount" data-type="number" value="${sv.discount ?? 0.8}"></label>` : ""}
          <label>${esc(t("Tpl.Icon"))}<span class="dqm-colorrow"><i class="${esc(sv.icon)} dqm-iconprev"></i><input type="text" data-service-field="icon" value="${esc(sv.icon)}"></span></label>
        </div>
        <p class="dqm-hint">${esc(t("Tpl.IconHint"))}</p>
        <p class="dqm-hint">${esc(t("Tpl.ServiceHint"))}</p>
        <label class="dqm-check"><input type="checkbox" data-service-field="hidden" ${sv.hidden ? "checked" : ""}> ${esc(t("Tpl.HideService"))}</label>
        <div class="dqm-row-btns">
          ${sv.custom ? `<button type="button" class="danger" data-action="deleteService"><i class="fa-solid fa-trash"></i> ${esc(t("Tpl.DeleteService"))}</button>`
            : `<button type="button" data-action="resetService" ${sv.changed ? "" : "disabled"}><i class="fa-solid fa-rotate-left"></i> ${esc(t("Tpl.ResetService"))}</button>`}
        </div>
      </div>
    </div>`;
  }

  #onServiceField(el) {
    const f = el.dataset.serviceField;
    let v;
    if (el.type === "checkbox") v = el.checked;
    else if (el.dataset.type === "number") v = el.value === "" ? 0 : Number(el.value);
    else v = el.value;
    if (f === "target" || f === "effect") v = v || null;
    if (f === "name" && !String(v).trim()) return this.render();
    const edited = { [f]: v };
    if (f === "kind" && v === "order") edited.days = resolveService(this.serviceKey, this.store).days || 1;
    this.store.services[this.serviceKey] = serviceOverride(this.serviceKey, edited, this.store);
    this.#touch();
  }

  static #onSelectService(ev, target) { this.serviceKey = target.dataset.key; this.render(); }

  static #onNewService() {
    const key = `c-${foundry.utils.randomID(8)}`;
    this.store.services[key] = { custom: true, name: t("Config.NewService"), description: "", kind: "instant", price: 1, days: 0,
      target: null, effect: null, icon: "fa-solid fa-handshake" };
    this.serviceKey = key;
    this.#touch();
  }

  static #onResetService() { this.store.services[this.serviceKey] = {}; this.#touch(); }

  static async #onDeleteService() {
    const sv = resolveService(this.serviceKey, this.store);
    const ok = await confirm({ window: { title: t("Tpl.DeleteService") }, content: `<p>${esc(t("Tpl.DeleteServiceConfirm", { name: sv.name }))}</p>`, rejectClose: false });
    if (!ok) return;
    delete this.store.services[this.serviceKey];
    for (const th of Object.values(this.store.themes)) if (Array.isArray(th.services)) th.services = th.services.filter(k => k !== this.serviceKey);
    this.serviceKey = null;
    this.#touch();
  }

  /* ---------------- Händler-Vorlagen ---------------- */

  #merchantsTab() {
    const list = listMerchantTemplates(this.store);
    const rows = list.map(m => {
      const th = resolveTheme(m.data.theme ?? "general", this.store);
      return `<div class="dqm-crow-item">
        <span class="sw" style="background:linear-gradient(90deg, ${esc(th.ground)} 55%, ${esc(th.accent)})"></span>
        <input type="text" class="grow" data-mtpl-name="${esc(m.id)}" value="${esc(m.name)}">
        <span class="p dim">${esc(th.name)} · ${esc(t("Tpl.MerchantCounts", { stock: m.data.stock?.length ?? 0, services: m.data.services?.length ?? 0, tables: m.data.tables?.length ?? 0 }))}</span>
        <button type="button" class="dqm-mini" data-action="deleteMerchantTpl" data-id="${esc(m.id)}" data-tooltip="${esc(t("Tpl.Delete"))}"><i class="fa-solid fa-trash"></i></button>
      </div>`;
    }).join("");
    return `<p class="dqm-hint">${esc(t("Tpl.MerchantsHint"))}</p>
      <div class="dqm-list">${rows || `<p class="dqm-empty">${esc(t("Tpl.MerchantsNone"))}</p>`}</div>`;
  }

  static async #onDeleteMerchantTpl(ev, target) {
    const m = this.store.merchants[target.dataset.id];
    if (!m) return;
    const ok = await confirm({ window: { title: t("Tpl.Delete") }, content: `<p>${esc(t("Tpl.DeleteMerchantConfirm", { name: m.name }))}</p>`, rejectClose: false });
    if (!ok) return;
    delete this.store.merchants[target.dataset.id];
    this.#touch();
  }

  /* ---------------- Export / Import ---------------- */

  #transferTab() {
    const n = {
      themes: Object.keys(this.store.themes).length, services: Object.keys(this.store.services).length, merchants: Object.keys(this.store.merchants).length
    };
    return `<h3><i class="fa-solid fa-file-export"></i> ${esc(t("Tpl.Export"))}</h3>
      <p class="dqm-hint">${esc(t("Tpl.ExportHint", n))}</p>
      <div class="dqm-row-btns"><button type="button" data-action="exportJson"><i class="fa-solid fa-download"></i> ${esc(t("Tpl.ExportBtn"))}</button></div>
      <h3><i class="fa-solid fa-file-import"></i> ${esc(t("Tpl.Import"))}</h3>
      <p class="dqm-hint">${esc(t("Tpl.ImportHint"))}</p>
      <div class="dqm-form">
        <input type="file" accept=".json,application/json" class="dqm-importfile">
        <label class="dqm-check"><input type="radio" name="dqm-importmode" value="merge" checked> ${esc(t("Tpl.ImportMerge"))}</label>
        <label class="dqm-check"><input type="radio" name="dqm-importmode" value="replace"> ${esc(t("Tpl.ImportReplace"))}</label>
        <div class="dqm-row-btns"><button type="button" data-action="importJson"><i class="fa-solid fa-upload"></i> ${esc(t("Tpl.ImportBtn"))}</button></div>
      </div>`;
  }

  static #onExport() {
    const name = `impcraft-merchant-vorlagen-${game.world?.id ?? "welt"}.json`;
    foundry.utils.saveDataToFile(exportStore(this.store), "application/json", name);
  }

  static async #onImport() {
    const file = this.element.querySelector(".dqm-importfile")?.files?.[0];
    if (!file) return ui.notifications.warn(t("Tpl.ImportNoFile"));
    const mode = this.element.querySelector('[name="dqm-importmode"]:checked')?.value ?? "merge";
    try {
      this.store = importStore(await file.text(), mode, this.store);
      this.#touch();
      ui.notifications.info(t("Tpl.Imported"));
    } catch (err) {
      console.warn(`${MODULE_ID} | Import fehlgeschlagen`, err);
      ui.notifications.error(t("Tpl.ImportFailed"));
    }
  }

  /* ---------------- Allgemein ---------------- */

  static #onTab(ev, target) { this.tab = target.dataset.tab; this.render(); }

  static async #onSave() {
    await saveStore(this.store);
    this.store = getStore();
    this.dirty = false;
    ui.notifications.info(t("Tpl.Saved"));
    this.render();
  }

  static #onRevert() {
    this.store = getStore();
    this.dirty = false;
    this.render();
  }
}
