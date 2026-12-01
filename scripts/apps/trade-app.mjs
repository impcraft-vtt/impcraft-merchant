import { t, esc, fmtCp, fmtCpHtml, walletCp, displayName } from "../data.mjs";
import { applyPalette } from "../palette.mjs";
import { request, canHandOver } from "../trade.mjs";

const { ApplicationV2 } = foundry.applications.api;

/** Tauschfenster. Der Zustand kommt vom SL; jede Änderung ist ein Gegenangebot und setzt beide Zustimmungen zurück. */
export class TradeApp extends ApplicationV2 {

  static instances = new Map();

  static update(state) {
    let app = this.instances.get(state.id);
    if (!app) {
      app = new this({ id: `dqm-trade-${state.id}` });
      this.instances.set(state.id, app);
    }
    app.session = state;
    app.draft = null;          // Stand vom SL ist maßgeblich – lokaler Zwischenstand verfällt
    app.render({ force: true });
  }

  static closeSession(state) {
    const app = this.instances.get(state.id);
    if (state.done) ui.notifications.info(t("Trade.Done"));
    else if (state.cancelledBy) ui.notifications.warn(t("Trade.Cancelled", { name: state.cancelledBy }));
    if (app) { app.closing = true; app.close(); }
  }

  static DEFAULT_OPTIONS = {
    classes: ["impcraft-merchant", "dqm-trade"],
    window: { icon: "fa-solid fa-handshake", resizable: true },
    position: { width: 760, height: 560 },
    actions: {
      offerAdd: TradeApp.#onAdd,
      offerRemove: TradeApp.#onRemove,
      accept: TradeApp.#onAccept,
      cancel: TradeApp.#onCancel
    }
  };

  get title() { return t("Trade.Title"); }

  get mineKey() { return this.session?.a.userId === game.user.id ? "a" : "b"; }
  get mine() { return this.session?.[this.mineKey]; }
  get theirs() { return this.session?.[this.mineKey === "a" ? "b" : "a"]; }

  async close(options) {
    TradeApp.instances.delete(this.session?.id);
    if (!this.closing && this.session) request("tradeCancel", { sessionId: this.session.id });
    return super.close(options);
  }

  async _prepareContext() {
    const actor = this.mine ? await fromUuid(this.mine.actorUuid) : null;
    const offered = Object.fromEntries((this.mine?.lines ?? []).map(l => [l.id, l.qty]));
    const pool = (actor?.items ?? []).filter(i => canHandOver(i))
      .map(i => ({ item: i, left: (i.system.quantity ?? 1) - (offered[i.id] ?? 0) }))
      .filter(x => x.left > 0);
    return { actor, offered, pool, wallet: actor ? walletCp(actor.system.currency) : 0 };
  }

  async _renderHTML(ctx) {
    const me = this.mine, them = this.theirs;
    if (!me || !them) return `<p class="dqm-empty">…</p>`;
    const side = (s, own) => `
      <section class="dqm-tside ${s.ok ? "ok" : ""} ${own ? "mine" : ""}">
        <header><img src="${esc(s.img)}" alt=""><h3>${esc(s.name)}</h3>
          <span class="dqm-tstatus ${s.ok ? "yes" : ""}">${esc(t(s.ok ? "Trade.Agreed" : "Trade.Waits"))}</span></header>
        <div class="dqm-toffer">
          ${s.lines.map(l => `<div class="dqm-tline"><img src="${esc(l.img)}" alt=""><span class="n">${l.qty}× ${esc(l.name)}</span>
            ${own ? `<button type="button" class="icon" data-action="offerRemove" data-id="${l.id}" data-tooltip="${esc(t("Trade.RemoveTip"))}"><i class="fa-solid fa-minus"></i></button>` : ""}</div>`).join("")}
          ${s.coins ? `<div class="dqm-tline coins"><i class="fa-solid fa-coins"></i><span class="n">${fmtCpHtml(s.coins)}</span></div>` : ""}
          ${!s.lines.length && !s.coins ? `<p class="dqm-empty small">${esc(t(own ? "Trade.EmptyOfferDrop" : "Trade.EmptyOffer"))}</p>` : ""}
        </div>
      </section>`;
    const coins = Object.fromEntries(["gp", "sp", "cp"].map(k => [k, 0]));
    let rest = me.coins;
    coins.gp = Math.floor(rest / 100); rest -= coins.gp * 100; coins.sp = Math.floor(rest / 10); coins.cp = rest - coins.sp * 10;
    return `<div class="dqm-tradewrap">
      <div class="dqm-tgrid">${side(me, true)}${side(them, false)}</div>
      <div class="dqm-tbottom">
        <div class="dqm-tpool">
          <h4>${esc(t("Trade.YourInventory"))}</h4>
          <div class="dqm-tpool-list">${ctx.pool.map(({ item, left }) => `
            <div class="dqm-tline"><img src="${esc(item.img)}" alt=""><span class="n">${esc(displayName(item))} <small>×${left}</small></span>
              <button type="button" class="icon" data-action="offerAdd" data-id="${item.id}" data-tooltip="${esc(t("Trade.AddTip"))}"><i class="fa-solid fa-plus"></i></button></div>`).join("") || `<p class="dqm-empty small">${esc(t("Trade.NoItems"))}</p>`}</div>
        </div>
        <div class="dqm-tcontrols">
          <h4>${esc(t("Trade.YourCoins"))} <small>(${esc(t("Trade.Have", { amount: fmtCp(ctx.wallet) }))})</small></h4>
          <div class="dqm-tcoins">${["gp", "sp", "cp"].map(k => `<label>${esc(game.i18n.localize(CONFIG.DND5E.currencies[k].abbreviation))}<input type="number" min="0" data-coin="${k}" value="${coins[k]}"></label>`).join("")}</div>
          <p class="dqm-hint">${esc(t("Trade.Hint"))}</p>
          <button type="button" class="dqm-accept ${me.ok ? "on" : ""}" data-action="accept"><i class="fa-solid ${me.ok ? "fa-rotate-left" : "fa-check"}"></i> ${esc(t(me.ok ? "Trade.Withdraw" : "Trade.AgreeButton"))}</button>
          <button type="button" data-action="cancel"><i class="fa-solid fa-xmark"></i> ${esc(t("Trade.CancelButton"))}</button>
        </div>
      </div>
    </div>`;
  }

  _replaceHTML(result, content) { content.innerHTML = result; }

  _onRender() {
    applyPalette(this.element);
    // Drag & Drop: Items aus dem eigenen Charakterbogen ins Tauschfenster ziehen
    const zone = this.element.querySelector(".dqm-tradewrap");
    if (zone && !zone.dataset.dnd) {
      zone.dataset.dnd = "1";
      const mineEl = () => this.element.querySelector(".dqm-tside.mine");
      zone.addEventListener("dragover", ev => { ev.preventDefault(); mineEl()?.classList.add("drop"); });
      zone.addEventListener("dragleave", ev => { if (!zone.contains(ev.relatedTarget)) mineEl()?.classList.remove("drop"); });
      zone.addEventListener("drop", ev => { ev.preventDefault(); mineEl()?.classList.remove("drop"); this.#onDrop(ev); });
    }
    for (const input of this.element.querySelectorAll("[data-coin]")) {
      input.addEventListener("change", () => {
        const v = k => Math.max(0, Math.floor(Number(this.element.querySelector(`[data-coin="${k}"]`)?.value) || 0));
        this.#send(this.#offerMap(), v("gp") * 100 + v("sp") * 10 + v("cp"));
      });
    }
  }

  /** Aktuelles eigenes Angebot. Schnelle Klicks bauen auf dem lokalen Zwischenstand auf,
   *  sonst würde ein zweiter Klick vor der Antwort des SL den ersten überschreiben. */
  #offerMap() {
    if (this.draft) return { ...this.draft.items };
    return Object.fromEntries((this.mine?.lines ?? []).map(l => [l.id, l.qty]));
  }

  #send(items, coins = this.draft?.coins ?? this.mine?.coins ?? 0) {
    this.draft = { items: { ...items }, coins };
    return request("tradeUpdate", { sessionId: this.session.id, items, coins }).then(r => {
      if (!r?.ok) { this.draft = null; this.render(); }   // abgelehnt: zurück auf den Stand des SL
      return r;
    });
  }

  static async #onAdd(event, target) {
    const actor = await fromUuid(this.mine.actorUuid);
    const item = actor?.items.get(target.dataset.id);
    if (!item) return;
    const items = this.#offerMap();   // erst nach dem await lesen, sonst überschreiben sich schnelle Klicks
    const max = item.system.quantity ?? 1;
    const add = event.shiftKey ? max : 1;
    items[item.id] = Math.min(max, (items[item.id] ?? 0) + add);
    this.#send(items);
  }

  async #onDrop(event) {
    const TE = foundry.applications.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
    const data = TE?.getDragEventData?.(event) ?? {};
    if (data.type !== "Item" || !data.uuid) return;
    const item = await fromUuid(data.uuid);
    if (!item || item.parent?.uuid !== this.mine?.actorUuid) return ui.notifications.warn(t("Trade.DropOwnOnly"));
    if (!canHandOver(item)) return ui.notifications.warn(t("Trade.DropNotTradeable", { name: item.name }));
    const items = this.#offerMap();
    const max = item.system.quantity ?? 1;
    const left = max - (items[item.id] ?? 0);
    if (left <= 0) return;
    let qty = 1;
    if (left > 1) {
      qty = await foundry.applications.api.DialogV2.prompt({
        window: { title: t("Trade.DropQtyTitle", { name: item.name }) },
        content: `<div class="dqm-form dqm-dialog"><label>${esc(t("Trade.DropQty", { max: left }))}<input type="number" name="qty" min="1" max="${left}" value="${left}" autofocus></label></div>`,
        ok: { label: t("Trade.DropOk"), callback: (ev, b) => Math.max(1, Math.min(left, Math.floor(Number(b.form.elements.qty.value) || 1))) },
        rejectClose: false
      });
      if (!qty) return;
    }
    const now = this.#offerMap();   // während der Mengenabfrage kann sich das Angebot geändert haben
    now[item.id] = Math.min(max, (now[item.id] ?? 0) + qty);
    this.#send(now);
  }

  static #onRemove(event, target) {
    const items = this.#offerMap();
    const id = target.dataset.id;
    items[id] = event.shiftKey ? 0 : (items[id] ?? 0) - 1;
    if (items[id] <= 0) delete items[id];
    this.#send(items);
  }

  static #onAccept() { request("tradeAccept", { sessionId: this.session.id, ok: !this.mine.ok }); }

  static #onCancel() { this.close(); }
}
