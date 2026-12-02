# Impcraft · Händler – Handbuch

Immersive Läden für **Foundry VTT V14** mit **dnd5e 6.x**: gemalte Banner, Händlerporträt, Warenkorb, Ankauf nach Regeln, Feilschen mit eigener Probe, Dienstleistungen, Zauberdienste, Anfertigung beim Schmied sowie Geben und Tauschen zwischen Charakteren.

![Der Laden aus Sicht der Spieler](images/shop-buy.webp)

## Inhalt

| Seite | Worum es geht |
|---|---|
| [Installation und Update](01-installation.md) | Manifest-URL, Aktivieren, Updates |
| [Händler einrichten](02-haendler-einrichten.md) | Theme, Sortiment, Ankauf, Nachschub, Dienste, Händler-Vorlagen |
| [Einkaufen](03-einkaufen.md) | Laden öffnen, Reichweite, Warenkorb, Öffnungszeiten |
| [Verkaufen und Feilschen](04-verkaufen-feilschen.md) | Ankauf, Stapel, Probe gegen den Händler |
| [Dienste, Zauber, Anfertigung](05-dienste.md) | Dienstleistungen, Zauberdienste vom NSC-Bogen, Waffen und Rüstungen auf Bestellung |
| [Geben und Tauschen](06-geben-tauschen.md) | Items und Münzen zwischen Charakteren |
| [Themes](07-themes.md) | Die zwölf Händlertypen mit Banner |
| [Vorlagen-Verwaltung](08-vorlagen.md) | Themes, Sprüche, Dienst- und Händler-Vorlagen anpassen |
| [Einstellungen und SL-Werkzeuge](09-einstellungen.md) | Moduleinstellungen, SL-Reiter, Rückgängig |
| [Fragen und bekannte Grenzen](10-fragen.md) | Häufige Fragen |
| [Modul-API](11-api.md) | Händler per Makro oder aus anderen Modulen anlegen |

Die Liste der Änderungen steht im [README](../README.md#änderungen).

## Grundprinzip

- **Alle Itemdaten kommen aus den Kompendien.** Name, Bild, Werte, Preis und Regeltext werden nicht kopiert, sondern beim Anzeigen gelesen. Am Händler wird nur festgelegt, *was* er führt und *wie* er handelt.
- **Der SL führt alle Geschäfte aus.** Käufe, Verkäufe und Dienste laufen über den angemeldeten SL und werden dort geprüft. Ohne SL online kann nicht gehandelt werden.
- **Spieler würfeln selbst.** Beim Feilschen gibt es keine Automatik – die Probe kommt vom Spieler.
- **Alles lässt sich rückgängig machen.** Der SL kann die letzten Transaktionen eines Händlers zurücknehmen.
