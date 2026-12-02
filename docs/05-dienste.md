# Dienste, Zauber, Anfertigung

![Reiter Dienstleistungen](images/shop-services.webp)

Der Reiter **Dienstleistungen** erscheint im Laden, sobald der Händler Dienste, Zauber oder Anfertigung anbietet.

## Dienstleistungen

Es gibt zwei Arten:

- **Sofort:** wird direkt erledigt, zum Beispiel „Ausrüstung reparieren“ oder „Zimmer für die Nacht“.
- **Auftrag mit Wartezeit:** fertig nach einer Zahl von Tagen, zum Beispiel „Rüstung anpassen“. Ist der Auftrag fertig, erscheint er im Reiter mit **Abholen**. Die Tage zählen nach der Weltzeit.

Manche Dienste brauchen ein **Ziel aus dem Inventar** – dann wählt der Spieler in der Zeile die Waffe, die Rüstung oder den unbekannten Gegenstand. Einige Dienste haben eine echte Wirkung:

| Wirkung | Beispiel | Was passiert |
|---|---|---|
| Versilbern | Waffe versilbern (Schmied) | Die Waffe bekommt die Eigenschaft „versilbert“. |
| Bestimmen | Schätzen und bestimmen (Juwelier) | Ein unbekannter Gegenstand wird aufgedeckt. |
| Auf Bestellung | Auf Bestellung (Alchemist), Pfeile auf Bestellung (Bogner) | Eine Ware aus dem Sortiment günstiger, aber erst später. |
| keine | Zimmer, Mahlzeit, Gerüchte, Überfahrt | Erzählerisch – Geld wechselt den Besitzer, den Rest erzählt der SL. |

Das Zimmer in der Taverne löst **keine Rast** aus. Die Spieler starten ihre lange Rast danach selbst.

Die Vorlagen für Dienste lassen sich in der [Vorlagen-Verwaltung](08-vorlagen.md) ändern und um eigene ergänzen.

## Zauberdienste

Angeboten werden **nur Zauber, die auf dem Bogen des Händler-NSCs stehen** und in der Händler-Konfiguration (Reiter Dienste) angehakt sind. Ein Zauber aus einem Kompendium, der dort abgelegt wird, landet direkt auf dem Bogen.

- **Preis** nach Zaubergrad, einstellbar in den Moduleinstellungen.
- **Verbrauch:** Jede Wirkung kostet den NSC einen Zauberplatz oder eine Anwendung. Zaubertricks und „beliebig oft“ sind unbegrenzt. Höhere Grade lassen sich wählen, wenn der NSC passende Plätze hat.
- **Heilzauber** würfeln mit den Werten des NSCs und heilen den Käufer direkt.
- **Schwache und Vollständige Genesung** sowie **Schutz vor Gift** beenden einen gewählten Zustand des Käufers.
- **Identifizieren** deckt einen unbekannten Gegenstand auf.
- **Alle anderen Zauber** stellen die normale dnd5e-Zauberkarte in den Chat; die Wirkung handhabt der SL.
- **Neuer Tag:** Optional füllt der NSC seine Plätze und Anwendungen auf, wie nach einer langen Rast.

Für einen Tempel heißt das: Den Priester als NSC mit seinen Zaubern anlegen, Händler-Theme „Tempel“ wählen und die Zauber anhaken.

## Anfertigung

Beim Händler lassen sich **nichtmagische Waffen und Rüstungen** in Auftrag geben – nach den Regeln von 2024:

- **Arbeitszeit:** Preis in GM ÷ 10 Tage, geteilt durch (1 + Gehilfen). Ein Langschwert (15 GM) dauert allein 2 Tage, mit 2 Gehilfen 1 Tag.
- **Bezahlung:** die Hälfte sofort als Anzahlung (Material), den Rest bei der Abholung.
- **Extras:** ein eigener Name für das Stück und optional die Versilberung (Preis des Dienstes „Waffe versilbern“, sonst 100 GM).

Einrichten in der Händler-Konfiguration → Dienste → **Anfertigung**: einschalten, Zahl der Gehilfen, Arten (Waffen, Rüstungen) und die Kompendien, aus denen gefertigt wird.

### Auftragsarbeiten aus Impcraft · Waren

![Auftragsarbeiten beim Schmied](images/shop-commission.webp)

Ist **Impcraft · Waren** aktiv, bietet der Schmied die 14 Meisterstücke der Schmiede (Waffen, Rüstungen, Werkzeug) immer als **Auftragsarbeiten** an – zusätzlich zu den gewählten Kompendien. Sie kommen nie ins Lager. Es gelten dieselben Regeln: Das Langschwert „Grenzwächter“ (600 GM) kostet 300 GM Anzahlung und braucht allein 60 Tage, mit 2 Gehilfen 20. Beim Theme Schmied ist die Anfertigung dann von Anfang an eingeschaltet.

---
[← Verkaufen und Feilschen](04-verkaufen-feilschen.md) · [Übersicht](README.md) · weiter: [Geben und Tauschen →](06-geben-tauschen.md)
