# Modul-API

Für Makros und andere Module, zum Beispiel den NSC-Generator. Die Schnittstelle liegt unter

```js
const api = game.modules.get("impcraft-merchant")?.api;
```

Sie steht ab dem `init`-Hook bereit. `api.apiVersion` ist aktuell `1`; neue Funktionen kommen hinzu, ohne bestehende zu ändern.

## Händler anlegen

| Funktion | Rückgabe |
|---|---|
| `listThemes()` | `[{ key, name, ground, accent, banner, serviceNames }]` – alle sichtbaren Themes inklusive eigener, ohne ausgeblendete |
| `listMerchantTemplates()` | `[{ id, name, theme }]` – die gespeicherten Händler-Vorlagen |
| `listSettlements()` | `[{ key, name }]` – die Ortsgrößen `village`, `town`, `city` (ab 0.12.0) |
| `await createMerchant(actor, { theme, template = null, shopName = null, settlement = null, restock = true })` | die gespeicherten Händlerdaten |
| `await rollStock(actor, { settlement, mode = "replace" })` | `[[Name, Menge]]` der hinzugekommenen Waren (ab 0.12.0) |

`createMerchant` und `rollStock` darf nur der SL aufrufen und wirft bei Fehlern (Aufruf ohne SL-Rechte, kein gültiger Akteur, unbekannte Vorlage).

- Mit `template` wird die Händler-Vorlage angewendet, sonst das Theme: Ankauf und Dienste wie beim Theme-Wechsel in der Konfiguration. Ein unbekanntes Theme wird zu Gemischtwaren.
- `shopName` setzt den [Ladennamen](02-haendler-einrichten.md#allgemein).
- Mit `settlement` (`village`, `town` oder `city`) wird das [Sortiment](02-haendler-einrichten.md#sortiment-auswürfeln) des Themes passend zur Ortsgröße ausgewürfelt. Eine unbekannte Ortsgröße wirft einen Fehler.
- Mit `restock` und hinterlegten Zufallstabellen wird einmal aufgefüllt.

`rollStock` würfelt das Sortiment eines bestehenden Händlers neu: `mode: "replace"` ersetzt alles außer unbegrenzten und gesperrten Waren, `"fill"` füllt vorhandene Waren auf und ergänzt neue. Ohne `settlement` gilt die am Händler gespeicherte Ortsgröße.

Beispiel als Makro – macht den gewählten Token zum Alchemisten in einer Stadt:

```js
const api = game.modules.get("impcraft-merchant").api;
const actor = canvas.tokens.controlled[0]?.actor;
await api.createMerchant(actor, { theme: "alchemy", shopName: "Zum blubbernden Kessel", settlement: "town" });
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
