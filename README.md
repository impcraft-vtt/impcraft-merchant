# Impcraft · Händler (impcraft-merchant)

Immersive Händler für **Foundry VTT V14** mit **dnd5e 6.x**. Alle Itemdaten (Name, Bild, Werte, Preis, Regeltext) kommen aus den Kompendien. Am Händler wird nur festgelegt, *was* er führt und *wie* er handelt.

Teil der Modulreihe **Impcraft** – https://github.com/impcraft-vtt

📖 **[Handbuch mit Bildern](docs/README.md)** – Einrichtung, Laden, Dienste, Themes, Vorlagen-Verwaltung.

![Laden](docs/images/shop-buy.webp)

## Installation
In Foundry unter *Add-on-Module* → *Modul installieren* diese Manifest-URL eintragen:

```
https://github.com/impcraft-vtt/impcraft-merchant/releases/latest/download/module.json
```

Danach in der Welt unter *Module verwalten* „Impcraft · Händler“ aktivieren. Neue Versionen erscheinen in Foundry als Update.

## Händler einrichten (SL)
1. NSC-Akteur öffnen → oben in der Kopfzeile **Händler** (Laden-Symbol).
2. **Allgemein:** Theme wählen (Schmied, Zauberladen, Alchemist, Gemischtwaren, Taverne, Tempel, Juwelier, Bogner, Schreiber, Stallmeister, Hehler, Hafenmarkt). Bei einem neuen Händler werden dabei Ankaufsregeln und passende Dienste übernommen. Optional ein **Ladenbild 2000 × 450 px** wählen. Das Händlerporträt ist das Bild des Akteurs.
3. **Sortiment:** Ortsgröße (Dorf, Stadt, Großstadt) wählen und **Sortiment auswürfeln** – oder Items aus Kompendien (auch ganze Ordner) in die Ablage ziehen. Menge setzen, optional ∞ / verborgen / gesperrt.
4. **Ankauf:** Kategorien an- oder abhaken und den Prozentsatz vom Listenpreis setzen.
5. **Nachschub:** Zufallstabellen hineinziehen (Ergebnisse müssen auf Items verweisen), Anzahl der Ziehungen (z. B. `1d4`), Modus und Automatik wählen.
6. **Dienste:** Vorlagen hinzufügen oder eigene anlegen. Zauberdienste: Zauber aus dem Kompendium hineinziehen, der Preis richtet sich nach dem Grad (Moduleinstellung).
7. **Speichern.**

## Im Spiel
- **Doppelklick auf einen Token des Händlers** öffnet den Laden. Jeder Token kann sein eigenes Bild haben, z. B. ein Haus auf der Stadtkarte und das Porträt in der Innenszene. Als SL öffnet **Umschalt + Doppelklick** stattdessen den normalen Bogen.
- Spieler handeln mit ihrem zugewiesenen Charakter (sonst mit dem ausgewählten eigenen Token). Der Token muss **in Reichweite** stehen, Standard 2 Felder. Abschalten pro Händler mit „Reichweite ignorieren“. Pro Token lässt sich die Reichweite in der Token-Konfiguration (Reiter Identität) überschreiben, z. B. größer für einen Marktstand.
- **Ein SL muss online sein.** Alle Käufe, Verkäufe und Dienste werden beim SL ausgeführt und geprüft.
- **Typ-Filter (v0.5):** Über der Warenliste stehen Knöpfe für die vorhandenen Warengruppen (Alle, Waffen, Rüstungen …).
- **Feilschen:** einmal pro Tag und Charakter. Der Spieler würfelt selbst (Überzeugen, Täuschen oder Einschüchtern) gegen die passive Weisheit (Motiv erkennen) des Händler-Akteurs. Das Ergebnis gilt bis zum nächsten Tag für Waren und Dienste und wirkt spiegelbildlich auch beim Ankauf (−10 % beim Kauf ⇒ +10 % auf den Ankaufspreis, ein Patzer verschlechtert beides).
- **Öffnung (v0.5):** Im SL-Reiter „Offen | Geschlossen“. Ist die Moduleinstellung „Öffnungszeiten beachten“ an, gibt es zusätzlich das Häkchen „Öffnungszeiten automatisch“ (nutzt die Weltzeit, z. B. den dnd5e-Kalender oben im Bild). Bei „Geschlossen“ trägt der SL den Text für das **Schild am Eingang** ein oder wählt einen Vorschlag. Spieler sehen dann nur Banner, Porträt und das Schild – kein Sortiment.
- **SL-Schnellaktionen (v0.4):** In jeder Warenzeile kann der SL den Bestand mit − / + ändern, die Ware vor Spielern verbergen (Auge) oder aus dem Sortiment entfernen (Papierkorb).
- **SL-Tab im Laden:** Konfiguration, Nachschub, Laden allen zeigen, Feilschen zurücksetzen, letzte Transaktion rückgängig, Protokoll. Rückgängig rechnet mit Differenzen: Was der Charakter danach bekommen oder ausgegeben hat (z. B. durch einen Tausch), bleibt erhalten.

## Geben & Tauschen zwischen Spielern (v0.2)
- **Geben:** Hand-Symbol in der Item-Zeile des Inventars (v0.3), Rechtsklick auf ein Item → „Geben an …“, oder das Item aus dem Bogen auf einen Token ziehen. Bei Stapeln wählt man die Menge.
- **Tausch anbieten / Münzen geben …:** Knopf „Handeln“ über der Spielerliste unten links (v0.3) oder in der Kopfzeile des eigenen Charakterbogens. Wer mehrere Charaktere besitzt, wird gefragt, für wen er handelt; ein ausgewählter Token hat Vorrang. Der SL wählt vorher den NSC-Token.
- **Tauschfenster (v0.5):** Items lassen sich auch direkt aus dem eigenen Charakterbogen ins Tauschfenster ziehen; bei Stapeln wird nach der Menge gefragt.
- Abfragen schließen sich nach 55 Sekunden von selbst und gelten dann als abgelehnt.
- Der Empfänger muss **annehmen**. Erst dann wird übertragen (abgewickelt beim SL, Chat-Karte für alle).
- **Tauschfenster:** Beide legen Items und Münzen hinein. Jede Änderung ist ein Gegenangebot und setzt beide Zustimmungen zurück. Getauscht wird, wenn beide „Einverstanden“ sind. Abbrechen geht jederzeit.
- Ausgerüstete Items und nicht leere Behälter lassen sich nicht weitergeben (erst ablegen bzw. ausräumen).
- Der Spieler des Empfängers muss online sein, außerdem ein SL.
- **Mit NSCs (v0.2.1):** Spieler können auch NSCs wählen, die mit Token in Reichweite auf der aktuellen Szene stehen (oder ein Item auf den NSC-Token ziehen). Die Anfrage geht an den SL, der für den NSC entscheidet und im Tauschfenster verhandelt. Bei unverknüpften Tokens wird das Inventar genau dieses Tokens benutzt.
- Umgekehrt hat der SL den Knopf „Handeln“ und „Geben an …“ auch in NSC-Bögen und kann so einem Spieler etwas anbieten.

## Moduleinstellungen
- **Öffnungszeiten beachten** (aus = immer geöffnet). Nutzt die Foundry-Weltzeit, funktioniert mit dem dnd5e-Kalender und Calendaria.
- **Preise für Zauberdienste** je Grad (0–9), durch Kommas getrennt. Die Standardwerte sind Platzhalter, bitte anpassen.
- **Reichweite für Geben & Tauschen** (Standard 2 Felder, 0 = egal).
- **Geben & Tauschen im Kampf erlauben** (Standard: aus).

## Verkaufen
- In der Liste stehen nur Items mit Preis; natürliche Waffen (Waffenloser Schlag) und wertlose Items erscheinen nicht.
- Bei Stapeln fragt ein Dialog nach der Menge; der Erlös wird für die ganze Menge berechnet (10 Fackeln à 0,4 KM = 4 KM).

## Anfertigung (v0.6)
Konfiguration → Dienste → „Anfertigung“: einschalten, Gehilfen eintragen, Kompendien und Arten (Waffen/Rüstungen) wählen. Spieler wählen im Reiter Dienste ein Stück, optional mit eigenem Namen und Versilberung, und zahlen die Hälfte an. Ist der Auftrag fertig, holen sie ihn ab und zahlen den Rest.

## Zauberdienste (v0.6)
Angeboten werden nur Zauber auf dem Bogen des Händler-NSCs, die in der Konfiguration angehakt sind. Zauber aus einem Kompendium dort ablegen = direkt auf den Bogen. Jede Wirkung verbraucht einen Zauberplatz oder eine Anwendung (Zaubertricks/„beliebig oft“ unbegrenzt). Heilzauber würfeln mit den Werten des NSCs und heilen den Käufer direkt; Schwache/Vollständige Genesung und Schutz vor Gift beenden einen gewählten Zustand; Identifizieren deckt ein Item auf; alle anderen Zauber stellen die dnd5e-Zauberkarte in den Chat. Rückgängig gibt Geld, Platz, Heilung und Zustand zurück.

## Themes (v0.8)
Jedes Theme bringt eigenes Banner, Farben, Begrüßungen, Ankaufsregeln und passende Dienst-Vorlagen mit:

| Theme | Dienst-Vorlagen | Ankauf |
|---|---|---|
| Schmied | Reparieren, Rüstung anpassen, Versilbern | Waffen, Rüstungen, Werkzeug |
| Zauberladen | – (Zauberdienste vom NSC-Bogen) | Schriftrollen, Schätze |
| Alchemist | Gift bestimmen, Auf Bestellung | Tränke, Verbrauchsgüter, Beute |
| Gemischtwaren | – | Ausrüstung, Werkzeug, vieles zu 30–50 % |
| Taverne | Zimmer, Mahlzeit, Gerüchte | Verbrauchsgüter |
| Tempel | Spende (Heilung über Zauberdienste des Priesters) | Schätze, Schriftrollen, Tränke |
| Juwelier | Schätzen und bestimmen (deckt ein unbekanntes Item auf) | Schätze zu 90 % |
| Bogner | Bogen besehnen, Pfeile auf Bestellung | Waffen, Munition, Felle |
| Schreiber | Brief, Karte abschreiben | Schriftrollen |
| Stallmeister | Unterstellen, Hufe beschlagen | Ausrüstung |
| Hehler | – | fast alles, aber nur 30–40 % |
| Hafenmarkt | Überfahrt | Proviant, Ausrüstung, Beute |
| Schneiderei (v0.13) | Reparieren, Rüstung anpassen | Ausrüstung, Schätze, Beute |
| Kräuterhändler (v0.13) | Gift bestimmen | Verbrauchsgüter, Tränke, Beute |
| Waffen und Rüstungen (v0.13) | Reparieren, Rüstung anpassen, Versilbern | Waffen, Rüstungen |

Das Zimmer in der Taverne löst keine Rast aus – die Spieler starten ihre lange Rast danach selbst. Alle Vorgaben lassen sich pro Händler ändern; ein eigenes Ladenbild ersetzt das Theme-Banner.

**Schrift:** Spectral (SIL Open Font License, siehe `assets/fonts/Spectral-OFL.txt`).

**Bildnachweis:** Die Theme-Banner sind KI-generiert (Magnific) und für die Verwendung mit diesem Modul bestimmt. Sie dürfen nicht einzeln weiterverbreitet oder verkauft werden.

## Vorlagen-Verwaltung (v0.9)
*Einstellungen → Impcraft · Händler → **Vorlagen verwalten*** (nur SL). Änderungen gelten für die ganze Welt; eingebaute Inhalte werden nur angepasst, neue Inhalte aus Updates kommen weiter an.

- **Themes:** Name, Banner, Grundfarbe und Akzent mit Live-Vorschau, Ankauf-Prozente und Dienst-Vorlagen je Theme. Eingebaute Themes anpassen, zurücksetzen oder ausblenden; eigene Themes neu anlegen oder duplizieren. Eigene Banner gehören nach `worlds/<welt>/impcraft-merchant/` (wird angelegt, Updates überschreiben ihn nicht).
- **Sprüche:** pro Theme Begrüßungen (freundlich, gereizt, verärgert), Verkauf, Ankauf, Abschied nach dem Handel, Feilschen geglückt/misslungen. Eine Zeile pro Spruch, Platzhalter `{owner}`, `{name}`, `{item}`. Optional eine **Zufallstabelle** je Anlass. Dazu die Texte für das Schild „Geschlossen“ (mit Würfel-Knopf im SL-Reiter).
- **Dienst-Vorlagen:** eingebaute ändern oder ausblenden, eigene anlegen (Art, Preis, Dauer, Ziel, Wirkung, Symbol).
- **Sortiment (v0.12):** je Theme Warengruppen, feste Waren und „nie anbieten“, mit Probewurf · je Ortsgröße Anzahl der Waren, höchste Seltenheit und Höchstpreis · Auswahl der Kompendien.
- **Händler-Vorlagen:** in der Händler-Konfiguration „Als Vorlage speichern“ und bei einem anderen Händler „Übernehmen“ – Theme, Banner, Sortiment, Ankauf, Nachschub, Dienste, Anfertigung und Öffnungszeiten auf einen Klick. Stimmung, Protokoll und Aufträge bleiben.
- **Export / Import:** alles als JSON-Datei, zum Zusammenführen oder Ersetzen in einer anderen Welt. Bilddateien bitte mitkopieren.

## Modul-API
`game.modules.get("impcraft-merchant").api` (ab `apiVersion: 1`, verfügbar ab dem `init`-Hook):

| Funktion | Rückgabe |
|---|---|
| `listThemes()` | `[{ key, name, ground, accent, banner, serviceNames }]` – sichtbare Themes inkl. eigener, ohne ausgeblendete (`banner` ab 0.13.1) |
| `listMerchantTemplates()` | `[{ id, name, theme }]` |
| `listSettlements()` | `[{ key, name }]` – `village`, `town`, `city` (ab 0.12.0) |
| `await createMerchant(actor, { theme, template = null, shopName = null, settlement = null, restock = true })` | gespeicherte Händlerdaten. Nur SL; wirft bei Fehlern. Mit `template` wird die Händler-Vorlage angewendet, sonst das Theme (Ankauf und Dienste wie beim Theme-Wechsel in der Konfiguration; unbekannt → Gemischtwaren). Mit `settlement` wird das Sortiment des Themes passend zur Ortsgröße ausgewürfelt. Mit `restock` und hinterlegten Tabellen wird einmal aufgefüllt. |
| `await rollStock(actor, { settlement, mode = "replace" })` | `[[Name, Menge]]`. Sortiment eines Händlers neu würfeln (`"fill"` füllt auf). Nur SL (ab 0.12.0). |

Außerdem: `openShop(actor)`, `openConfig(actor)`, `restock(actor)`, `openTradeMenu(actor)`, `openGiveItem(item, recipient)`, `openTemplates()`.

## Rechtliches
Inoffizielles Fan-Modul, nicht mit Wizards of the Coast verbunden. Es liefert keine Inhalte aus D&D-Büchern mit, sondern arbeitet mit den Kompendien in deiner Welt. Regelbegriffe entsprechen dem SRD 5.2 (CC-BY-4.0).

## Bekannte Grenzen
- Bündel (z. B. 20 Pfeile) werden zum Bündelpreis angekauft. Angebrochene Bündel zahlen anteilig, landen aber nicht im Händlerlager.
- Rückgängig betrifft nur die letzte Transaktion eines Händlers (bis zu 10 nacheinander).
- Beim Auswürfeln kommen auch allgemeine Schriftrollen wie „Spell Scroll, Level 1“ ins Lager, die keinen bestimmten Zauber enthalten. Wer das nicht will, legt sie beim Theme unter „Nie anbieten“ ab.

## Änderungen
- **0.13.1** – API: `listThemes()` liefert zusätzlich den Pfad zum Banner (`banner`), z. B. für die Theme-Kacheln im NSC-Generator.
- **0.13.0** – **Anbindung an „Impcraft · Waren“** (optional): Themes würfeln zusätzlich aus dem passenden Händlertyp, die Ordner sind eigene Warengruppen und lassen sich je Theme abwählen · nur in einer Sprache (Einstellung: automatisch, Deutsch, Englisch) · neue **Qualität** am Händler (ärmlich bis aristokratisch), ohne Angabe nach Ortsgröße · **Auswahlliste** im Reiter Sortiment mit Filter nach Händlertyp, Ordner und Qualität · Auftragsarbeiten der Schmiede laufen beim Schmied als Anfertigung (Anzahlung, Arbeitszeit nach 2024-Regeln), nie als Lagerware · drei neue Themes mit eigenen Bannern: **Schneiderei**, **Kräuterhändler**, **Waffen und Rüstungen**; „Schmied / Waffenhändler“ heißt jetzt „Schmied“ · behoben: seit 0.12.0 konnten Waren von Impcraft · Waren in beiden Sprachen gleichzeitig ins Lager kommen · Taverne und Schneiderei ohne Werkzeug als feste Ware.
- **0.12.0** – **Sortiment auswürfeln:** Ortsgröße Dorf, Stadt oder Großstadt wählen, und der Händler bekommt Waren aus den Kompendien passend zu seinem Theme – in der Großstadt mehr, teurer und auch Selteneres · je Theme Warengruppen, feste Waren und „nie anbieten“ in der Vorlagen-Verwaltung, dazu ein Probewurf · neuer Reiter „Sortiment“ für Ortsgrößen und Kompendien · Nachschub ohne Tabellen würfelt das Sortiment neu · API: `createMerchant(…, { settlement })`, `rollStock()`, `listSettlements()` · Feilschen, Menge beim Verkauf und Entfernen-Abfrage im Look des Ladens, Feilschen nennt den vollen Händlernamen.
- **0.11.2** – Fehler behoben: Wurde ein gekauftes Item wieder verkauft und danach beides rückgängig gemacht, blieb ein Exemplar übrig (der Verkauf legte es beim Rückgängigmachen doppelt an) · Kit-Knöpfe ohne roten Foundry-Fokusrahmen.
- **0.11.1** – Schließen- und Menü-Knopf oben rechts in den Fenstern wieder im Foundry-Standard (das Knopf-Styling des Landingpage-Looks gilt nur noch im Fensterinhalt).
- **0.11.0** – Neues Feld **Ladenname**: steht im Laden groß als Titel, darunter klein der Name des Händlers · Modul-API für andere Module (`apiVersion: 1`): `listThemes()`, `listMerchantTemplates()`, `createMerchant(actor, { theme, template, shopName, restock })` – damit richtet z. B. der NSC-Generator Händler direkt ein.
- **0.10.0** – Neuer Look im Stil der Impcraft-Landingpage: Schrift Spectral, Gold als Akzent, Zier-Rahmen und Kit-Knöpfe · jedes Theme hat eine eigene dunkle **Grundfarbe** (Nachtblau, Waldgrün, Violett, Tiefseeblau …), Rahmen und Flächen werden daraus berechnet · in der Vorlagen-Verwaltung Grundfarbe und Akzent statt vier Einzelfarben · Chat-Karten im selben Stil.
- **0.9.0** – Vorlagen-Verwaltung in den Moduleinstellungen: Themes (Banner, Farben, Ankauf, Dienste) anpassen und eigene anlegen · Sprüche je Theme und Anlass, wahlweise aus Zufallstabellen · neue Anlässe Abschied und Feilschen · Schildtexte · Dienst-Vorlagen bearbeiten und eigene anlegen · Händler-Vorlagen speichern und übernehmen · Export/Import als JSON.
- **0.8.0** – Acht neue Themes: Taverne, Tempel, Juwelier, Bogner, Schreiber, Stallmeister, Hehler, Hafenmarkt – mit Farben, Begrüßungen, Ankaufsregeln und zwölf neuen Dienst-Vorlagen · gemalte Banner (WebP) für alle zwölf Themes · Dienste können jetzt unbekannte Items bestimmen (Juwelier).
- **0.7.1** – Erste öffentliche Version auf GitHub, Installation und Updates über die Manifest-URL.
- **0.6.0** – Anfertigung beim Händler (nichtmagische Waffen/Rüstungen aus gewählten Kompendien; Regeln 2024: Preis ÷ 10 Tage, geteilt durch 1 + Gehilfen; halbe Anzahlung, Rest bei Abholung; eigener Name, optional versilbert) · Zauberdienste aus dem Bogen des NSCs (Freigabe pro Zauber, Verbrauch von Plätzen/Anwendungen, Heilung mit echtem Wurf direkt auf die TP, Zustände beenden, sonst echte Zauberkarte; Auffüllen am neuen Tag).
- **0.5.2** – Systematischer Live-Test: Reichweite wird auch ohne mitgeschickten Händler-Token geprüft (Schlupfloch bei „Allen zeigen“ geschlossen) · schnelle Klicks im Tauschfenster gehen nicht mehr verloren · gefüllte Behälter und ausgerüstete Items erscheinen nicht mehr zum Geben/Tauschen · Feilsch-Fenster schmaler · Schulname bei Zauberdiensten übersetzt.
- **0.5.1** – Wartung: automatischer Aktions-Test (jede Schaltfläche jedes Fensters wird vor dem Einspielen einmal ausgelöst), ungenutzte Imports entfernt.
- **0.5.0** – Öffnung als „Offen | Geschlossen“ plus Häkchen „Öffnungszeiten automatisch“ · Schild am Eingang mit eigenem Text und Vorschlägen; Spieler sehen bei geschlossenem Laden nur das Schild · Typ-Filter im Laden · Drag & Drop ins Tauschfenster.
- **0.4.0** – Öffnungsstatus von Hand (Nach Uhrzeit / Offen / Geschlossen) · SL-Schnellaktionen in den Warenzeilen (Bestand ±, verbergen, entfernen) · Eingabefeld „Händler-Reichweite“ in der Token-Konfiguration.
- **0.3.1** – Live-Test als alleiniger SL: Rückgängig mit Differenzen bestätigt · Hinweis „+10 % durch Feilschen“ im Verkaufen-Reiter · Gewicht von Bündeln (20 Pfeile = 1 lb statt 0,05).
- **0.3.0** – Feilschen wirkt auch beim Ankauf · Hand-Symbol in der Item-Zeile · Knopf „Handeln“ an der Spielerliste mit Auswahl „Für wen handelst du?“ · getrennte Knöpfe „Tausch anbieten“ und „Münzen geben …“ · Rückgängig mit Differenzen statt Momentaufnahmen.
- **0.2.4** – Live-Test: Reichweite bei animierten Token-Bewegungen · Absturz des Tauschfensters beim SL · Abfragen mit Zeitablauf · Stapeln beim Tausch/Kauf auch bei unterschiedlicher Herkunft · kein Waffenloser Schlag bei „Waffe versilbern“ · Händler nicht als Tauschpartner · Banner flackert nicht mehr.
