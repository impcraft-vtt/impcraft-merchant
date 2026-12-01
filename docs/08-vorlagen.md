# Vorlagen-Verwaltung

**Einstellungen → Module konfigurieren → Impcraft · Händler → Vorlagen verwalten** (nur SL).

Hier passt du alles an, was für die ganze Welt gilt: Themes, Sprüche, Dienst-Vorlagen und Händler-Vorlagen. Änderungen werden erst mit **Speichern** übernommen, **Verwerfen** holt den gespeicherten Stand zurück.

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

## Händler-Vorlagen

Angelegt werden sie in der Händler-Konfiguration mit **Als Vorlage speichern**, angewendet dort mit **Übernehmen** (siehe [Händler einrichten](02-haendler-einrichten.md#händler-vorlagen)). In der Verwaltung lassen sie sich umbenennen und löschen.

## Export / Import

- **JSON herunterladen** speichert alle Vorlagen als Datei. Bilddateien sind nicht enthalten – eigene Banner bitte mitkopieren.
- **Importieren** lädt eine Datei in die Arbeitskopie: **zusammenführen** (gleiche Einträge werden ersetzt) oder **alles ersetzen**. Danach prüfen und speichern.

Praktisch, um Vorlagen von der lokalen Testwelt auf den Spielserver zu bringen oder in einer neuen Kampagne weiterzuverwenden.

---
[← Themes](07-themes.md) · [Übersicht](README.md) · weiter: [Einstellungen und SL-Werkzeuge →](09-einstellungen.md)
