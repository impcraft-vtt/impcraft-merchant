# Händler einrichten

Jeder NSC-Akteur kann ein Händler werden. Öffne den Akteur und klicke oben in der Kopfzeile auf **Händler** (Laden-Symbol). Es öffnet sich die Händler-Konfiguration mit fünf Reitern. Erst **Speichern** übernimmt die Änderungen.

## Allgemein

![Reiter Allgemein](images/config-general.webp)

- **Händler-Vorlage:** Oben in der Leiste kannst du eine gespeicherte Vorlage **übernehmen** oder die aktuellen Einstellungen **als Vorlage speichern** – siehe [unten](#händler-vorlagen).
- **Ladenname:** optional, zum Beispiel „Zur rostigen Axt“. Er steht im Laden groß als Titel, darunter klein der Name des Händlers. Leer: nur der Name des Akteurs.
- **Händlertyp (Theme):** bestimmt Banner, Farben, Begrüßungen und Vorschläge für Ankauf und Dienste. Bei einem neuen Händler werden Ankauf und Dienste des Themes automatisch übernommen, bei einem bestehenden über **Ankauf & Dienste des Themes übernehmen**. Alle zwölf Themes stehen auf der Seite [Themes](07-themes.md).
- **Ladenbild:** Optional ein eigenes Bild mit 2000 × 450 Pixeln. Porträt und Name liegen links unten, das Motiv gehört eher nach rechts. Ohne eigenes Bild wird das Banner des Themes gezeigt.
- **Porträt:** Das Händlerporträt ist das Bild des Akteurs. Auf der Karte zeigt jeder Token sein eigenes Token-Bild – zum Beispiel ein Haus auf der Stadtkarte und das Porträt in der Innenszene.
- **Öffnungszeiten:** greifen nur, wenn die Moduleinstellung „Öffnungszeiten beachten“ eingeschaltet ist.
- **Reichweite:** wie nah der Token eines Spielers am Händler-Token stehen muss (Standard 2 Felder). „Reichweite ignorieren“ schaltet die Prüfung für diesen Händler ab. Pro Token lässt sich der Wert in der Token-Konfiguration (Reiter Identität, Feld „Händler-Reichweite“) überschreiben, etwa größer für einen Marktstand.
- **Preisfaktor:** 1 = Listenpreis, 1,2 = 20 % teurer.
- **Ladenkasse:** So viel Gold hat der Händler für Ankäufe. „Unbegrenzte Kasse“ hebt die Grenze auf.

## Sortiment

![Reiter Sortiment](images/config-stock.webp)

### Sortiment auswürfeln

Oben **Ortsgröße** wählen – Dorf, Stadt oder Großstadt – und **Sortiment auswürfeln** klicken. Der Händler bekommt Waren aus den Kompendien, passend zu seinem Theme: der Alchemist Tränke, Gifte und Kräuterzeug, der Schmied Waffen und Rüstungen. In der Großstadt gibt es mehr verschiedene Waren, teurere und auch seltenere magische. Billiges gibt es reichlich, Magisches meist nur einmal.

Das gewürfelte Lager ersetzt das bisherige, unbegrenzte und gesperrte Waren bleiben. Übernommen wird es erst mit **Speichern** – vorher kannst du so oft würfeln, wie du willst, und einzelne Waren löschen oder Mengen ändern.

Ist **Impcraft · Waren** aktiv, kommen die Waren des passenden Händlertyps dazu – bei der Taverne Speisen und Getränke, beim Kräuterhändler Tees und Salben. Dann gibt es zusätzlich die Zeile **Qualität** (ärmlich bis aristokratisch): leer lassen heißt „nach Ortsgröße“, sonst legst du den Laden selbst fest, etwa „ärmlich bis bescheiden“ für die Hafenkaschemme oder „wohlhabend bis aristokratisch“ für die Adelstafel. Die Qualität gilt nur für diese Waren; bei dnd5e-Waren zählen Preis und Seltenheit.

Welche Waren ein Theme führt und was in Dorf, Stadt und Großstadt erlaubt ist, legst du in der [Vorlagen-Verwaltung](08-vorlagen.md#sortiment-eines-themes) fest. Mit Ortsgröße und ohne Zufallstabellen würfelt auch der automatische [Nachschub](#nachschub) das Sortiment neu.

### Auswahlliste „Impcraft · Waren“

![Auswahlliste](images/config-goods.webp)

Mit Impcraft · Waren gibt es unter der Qualität die aufklappbare Liste **Aus „Impcraft · Waren“ auswählen**. Händlertyp, Ordner und Qualität filtern die Waren, **+** legt eine Ware ins Lager (bei vorhandener Ware +1, die Zahl davor zeigt den Bestand). Preis, Gewicht, Beschreibung und Wirkungen kommen fertig aus dem Item. Auftragsarbeiten der Schmiede sind markiert – sie werden nicht vom Lager verkauft, sondern [angefertigt](05-dienste.md#anfertigung).

### Waren von Hand

Items aus einem Kompendium oder aus der Item-Liste in die Ablage ziehen – auch ganze Ordner auf einmal. Pro Ware:

- **Menge**
- **∞ Unbegrenzt** – die Ware geht nie aus
- **Verborgen** – nur der SL sieht sie im Laden
- **Gesperrt** – bleibt beim Neu-Würfeln des Nachschubs erhalten

Der Laden zeigt immer die aktuellen Daten aus dem Kompendium. Ändert sich dort ein Preis, gilt er sofort auch im Laden.

## Ankauf

![Reiter Ankauf](images/config-buy.webp)

Pro Warengruppe einstellen, ob und zu wie viel Prozent des Listenpreises der Händler ankauft (Waffen, Rüstungen, Tränke, Schriftrollen, Verbrauchsgüter, Werkzeug, Ausrüstung, Schätze, Beute). Zusätzlich: **Kauft magische Gegenstände an**.

## Nachschub

![Reiter Nachschub](images/config-restock.webp)

Zufallstabellen hineinziehen, deren Ergebnisse auf Items verweisen. Pro Tabelle die Zahl der Ziehungen, zum Beispiel `1d4`. Ohne Tabellen, aber mit gesetzter **Ortsgröße** (Reiter Sortiment) würfelt der Nachschub das Sortiment des Themes.

- **Auffüllen:** Gezogene Waren kommen zum Bestand hinzu. Beim Sortiment des Themes werden vorhandene Waren bis zur gewürfelten Menge aufgefüllt.
- **Neu würfeln:** Der Bestand wird ersetzt. Unbegrenzte und gesperrte Waren bleiben.
- **Automatisch:** jeden Tag, jede Woche oder nur per Knopf. Der automatische Nachschub läuft beim Tageswechsel der Weltzeit.
- **Speichern & Nachschub jetzt würfeln** zieht sofort.

## Dienste

![Reiter Dienste](images/config-services.webp)

- **Dienstleistungen:** Vorlagen mit einem Klick hinzufügen oder eigene anlegen. Name, Preis, Dauer und Beschreibung lassen sich pro Händler ändern.
- **Zauberdienste:** Angeboten werden die Zauber auf dem Bogen des NSCs, die hier angehakt sind. Zauber aus einem Kompendium in die Ablage ziehen legt sie direkt auf den Bogen.
- **Anfertigung:** Waffen und Rüstungen auf Bestellung.

Details zu allen drei auf der Seite [Dienste, Zauber, Anfertigung](05-dienste.md).

## Händler-Vorlagen

Eine Händler-Vorlage speichert Theme, Ladenbild, Sortiment, Ankauf, Nachschub, Dienste, Anfertigung und Öffnungszeiten. So richtest du zum Beispiel einen „Dorfschmied“ einmal ein und verwendest ihn in jeder Stadt wieder.

1. Einen fertigen Händler öffnen → **Als Vorlage speichern** → Namen vergeben.
2. Beim nächsten Händler die Vorlage wählen → **Übernehmen** → **Speichern**.

Stimmung, Protokoll und offene Aufträge des Händlers bleiben beim Übernehmen erhalten. Verwalten, umbenennen und löschen lassen sich die Vorlagen in der [Vorlagen-Verwaltung](08-vorlagen.md).

---
[← Installation](01-installation.md) · [Übersicht](README.md) · weiter: [Einkaufen →](03-einkaufen.md)
