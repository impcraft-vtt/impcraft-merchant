# Vorlagen-Verwaltung

**Einstellungen → Module konfigurieren → Impcraft · Händler → Vorlagen verwalten** (nur SL).

Hier passt du alles an, was für die ganze Welt gilt: Themes, Sprüche, Dienst-Vorlagen, das Sortiment und Händler-Vorlagen. Änderungen werden erst mit **Speichern** übernommen, **Verwerfen** holt den gespeicherten Stand zurück.

Eingebaute Inhalte werden dabei nur **angepasst, nicht ersetzt**. Bringt ein Update neue Themes oder Sprüche, kommen sie trotzdem an, und deine Änderungen bleiben erhalten.

## Themes

![Themes bearbeiten](images/tpl-themes.webp)

- **Links** die Liste aller Themes. „angepasst“ markiert geänderte eingebaute Themes, „eigen“ deine eigenen.
- **Vorschau** des Ladenkopfs mit Banner und Farben – ändert sich live.
- **Name**, **Banner** (Dateiauswahl), **Grundfarbe** (die dunkle Fläche des Ladens, z. B. Waldgrün beim Alchemisten) und **Akzent** (Gold). Rahmen, Zeilen und Knöpfe werden aus diesen beiden Farben berechnet. Die Grundfarbe sollte sehr dunkel bleiben, sonst leidet der Kontrast.
- **Ankauf** pro Warengruppe und **Dienst-Vorlagen** dieses Themes. Sie werden bei neuen Händlern automatisch übernommen, bei bestehenden über „Ankauf & Dienste des Themes übernehmen“.
- **Ausblenden:** Das Theme erscheint nicht mehr in der Auswahl. Händler, die es schon nutzen, behalten es.
- **Neues Theme** oder **Duplizieren** legt ein eigenes Theme an. Eigene Themes übernehmen die Sprüche des Themes, aus dem sie entstanden sind.
- **Auf Standard zurücksetzen** bzw. **Theme löschen** (eigene). Händler mit einem gelöschten Theme fallen auf Gemischtwaren zurück.

### Sortiment eines Themes

![Sortiment eines Themes](images/tpl-stock-theme.webp)

Weiter unten im Theme legst du fest, was ein Händler dieses Themes beim [Auswürfeln](02-haendler-einrichten.md#sortiment-auswürfeln) bekommt:

- **Impcraft · Waren** (nur wenn das Modul aktiv ist): der Händlertyp, aus dessen Kompendium das Theme würfelt, und darunter seine Ordner zum An- und Abhaken – bei der Taverne etwa Frühstück, Suppen, Biere oder Spirituosen. Jeder Ordner zählt beim Würfeln als eigene Warengruppe. Es wird nur das Kompendium in einer Sprache genommen (Einstellung „Sprache der Impcraft-Waren“).

  ![Impcraft · Waren im Theme](images/tpl-goods.webp)
- **Warengruppen** aus den dnd5e-Kompendien wie Tränke, Gifte, Kriegs-Nahkampfwaffen, Edelsteine oder wundersame Gegenstände. Gezogen wird reihum aus allen angehakten Gruppen, damit kleine Gruppen nicht untergehen. Seltenes kommt seltener.
- **Feste Waren** kommen immer ins Lager, sofern Preis und Seltenheit zur Ortsgröße passen – beim Alchemisten zum Beispiel Kräuterkunde-Ausrüstung und Alchemistenbedarf. Items aus einem Kompendium oder der Item-Liste hineinziehen, mit ✕ entfernen.
- **Nie anbieten:** Items, die dieser Händler nie führt. Das gilt auch, wenn dieselbe Ware in einem anderen Buch steht.
- **Probewurf** würfelt ein Beispiel-Sortiment für die gewählte Ortsgröße, ohne einen Händler zu ändern. Ungespeicherte Änderungen fließen schon mit ein.

![Probewurf](images/tpl-stock-preview.webp)

**Eigene Banner** gehören in den Ordner `worlds/<deine-welt>/impcraft-merchant/`. Er wird beim ersten Auswählen angelegt, und Modul-Updates überschreiben ihn nicht.

## Sprüche

![Sprüche bearbeiten](images/tpl-lines.webp)

Oben das Theme wählen. Pro Anlass gibt es ein Feld:

| Anlass | Wo er erscheint |
|---|---|
| Begrüßung freundlich / gereizt / verärgert | Begrüßungszeile im Laden, je nach Stimmung |
| Verkauf an Spieler | Chat-Karte nach dem Bezahlen |
| Ankauf vom Spieler | Chat-Karte nach dem Verkaufen |
| Abschied nach dem Handel | Begrüßungszeile nach einem Kauf oder Verkauf |
| Feilschen geglückt / misslungen | Chat-Karte beim Feilschen |

- **Eine Zeile pro Spruch.** Gezogen wird zufällig.
- **Leer** bedeutet: Es gelten die mitgelieferten Sprüche. Sie stehen grau im Feld. „Mitgelieferte bearbeiten“ kopiert sie zum Ändern hinein.
- **Platzhalter:** `{owner}` Händler, `{name}` Käufer, `{item}` Gegenstand (beim Ankauf).
- **Zufallstabelle:** Eine Tabelle aus der Seitenleiste in das Feld darunter ziehen. Dann wird aus der Tabelle gezogen (mit ihren Gewichten), die Liste dient als Ersatz. So lassen sich Sprüche auch zwischen Welten teilen.

Darunter die **Texte für das Schild „Geschlossen“** – Vorschläge im SL-Reiter des Ladens. Mit einer Tabelle zieht der Würfel-Knopf dort einen zufälligen Text.

## Dienst-Vorlagen

![Dienst-Vorlagen bearbeiten](images/tpl-services.webp)

- Eingebaute Vorlagen ändern oder ausblenden, eigene anlegen.
- Felder: Name, Beschreibung, Art (sofort oder Auftrag mit Wartezeit), Preis, Tage, Ziel aus dem Inventar, Wirkung und Symbol.
- **Symbol:** eine Font-Awesome-Klasse wie `fa-solid fa-bed` (kostenlose Symbole auf fontawesome.com).
- Händler bekommen beim Hinzufügen eine **Kopie** der Vorlage. Änderungen hier wirken auf neu hinzugefügte Dienste, nicht auf bereits eingetragene.

## Sortiment

![Ortsgrößen und Kompendien](images/tpl-stock.webp)

- **Ortsgrößen:** Für Dorf, Stadt und Großstadt jeweils, wie viele verschiedene Waren es mindestens und höchstens gibt, wie selten Magisches höchstens sein darf und was die teuerste Ware kosten darf. Startwerte: Dorf 4–7 Waren, gewöhnlich, bis 50 GM · Stadt 7–11, ungewöhnlich, bis 500 GM · Großstadt 10–16, selten, bis 5.000 GM. Mit Impcraft · Waren kommt die **Qualität** dazu: Dorf ärmlich bis bescheiden · Stadt ärmlich bis komfortabel · Großstadt bescheiden bis aristokratisch.
- **Kompendien:** Aus welchen Kompendien gewürfelt wird. Nichts angehakt heißt: alle Kompendien mit Waren. Die Kompendien von Impcraft · Waren stehen hier nicht – sie kommen nur über den Händlertyp eines Themes dazu. Steht eine Ware in mehreren Büchern, kommt sie nur einmal – die neuere Fassung gewinnt vor dem alten SRD.
- Waren ohne Preis kommen nie ins Sortiment, ebenso natürliche Waffen, Belagerungswaffen und magische Vorlagen ohne Grundwaffe (etwa „Waffe +1“).

## Händler-Vorlagen

Angelegt werden sie in der Händler-Konfiguration mit **Als Vorlage speichern**, angewendet dort mit **Übernehmen** (siehe [Händler einrichten](02-haendler-einrichten.md#händler-vorlagen)). In der Verwaltung lassen sie sich umbenennen und löschen.

## Export / Import

- **JSON herunterladen** speichert alle Vorlagen als Datei. Bilddateien sind nicht enthalten – eigene Banner bitte mitkopieren.
- **Importieren** lädt eine Datei in die Arbeitskopie: **zusammenführen** (gleiche Einträge werden ersetzt) oder **alles ersetzen**. Danach prüfen und speichern.

Praktisch, um Vorlagen von der lokalen Testwelt auf den Spielserver zu bringen oder in einer neuen Kampagne weiterzuverwenden.

---
[← Themes](07-themes.md) · [Übersicht](README.md) · weiter: [Einstellungen und SL-Werkzeuge →](09-einstellungen.md)
