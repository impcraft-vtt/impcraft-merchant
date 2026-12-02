# Modul-API

Für Makros und andere Module, zum Beispiel den NSC-Generator. Die Schnittstelle liegt unter

```js
const api = game.modules.get("impcraft-merchant")?.api;
```

Sie steht ab dem `init`-Hook bereit. `api.apiVersion` ist aktuell `1`; neue Funktionen kommen hinzu, ohne bestehende zu ändern.

## Händler anlegen

| Funktion | Rückgabe |
|---|---|
| `listThemes()` | `[{ key, name, ground, accent, serviceNames }]` – alle sichtbaren Themes inklusive eigener, ohne ausgeblendete |
| `listMerchantTemplates()` | `[{ id, name, theme }]` – die gespeicherten Händler-Vorlagen |
| `await createMerchant(actor, { theme, template = null, shopName = null, restock = true })` | die gespeicherten Händlerdaten |

`createMerchant` darf nur der SL aufrufen und wirft bei Fehlern (Aufruf ohne SL-Rechte, kein gültiger Akteur, unbekannte Vorlage).

- Mit `template` wird die Händler-Vorlage angewendet, sonst das Theme: Ankauf und Dienste wie beim Theme-Wechsel in der Konfiguration. Ein unbekanntes Theme wird zu Gemischtwaren.
- `shopName` setzt den [Ladennamen](02-haendler-einrichten.md#allgemein).
- Mit `restock` und hinterlegten Zufallstabellen wird einmal aufgefüllt.

Beispiel als Makro – macht den gewählten Token zum Alchemisten:

```js
const api = game.modules.get("impcraft-merchant").api;
const actor = canvas.tokens.controlled[0]?.actor;
await api.createMerchant(actor, { theme: "alchemy", shopName: "Zum blubbernden Kessel" });
api.openShop(actor);
```

## Fenster öffnen

| Funktion | Wirkung |
|---|---|
| `openShop(actor)` | öffnet den Laden |
| `openConfig(actor)` | öffnet die Händler-Konfiguration (SL) |
| `restock(actor)` | würfelt den Nachschub sofort (SL) |
| `openTradeMenu(actor)` | Geben-und-Tauschen-Menü für einen Charakter |
| `openGiveItem(item, recipient)` | Dialog zum Weitergeben eines Items |
| `openTemplates()` | öffnet die [Vorlagen-Verwaltung](08-vorlagen.md) (SL) |
