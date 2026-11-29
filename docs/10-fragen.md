# Fragen und bekannte Grenzen

## Häufige Fragen

**Spieler klicken auf „Bezahlen“, aber nichts passiert.**
Ein SL muss online sein – alle Geschäfte werden beim SL ausgeführt. Ohne SL erscheint „Es ist kein SL online“, antwortet der SL nicht innerhalb von 15 Sekunden, „Keine Antwort vom SL“.

**Ein Spieler sieht „Du stehst zu weit weg“.**
Sein Token steht nicht in Reichweite des Händler-Tokens. Näher herangehen, die Reichweite am Händler oder am Token erhöhen oder „Reichweite ignorieren“ einschalten.

**Der Spieler handelt mit dem falschen Charakter.**
Gehandelt wird mit dem zugewiesenen Charakter (Benutzerkonfiguration). Ist keiner zugewiesen, zählt der ausgewählte eigene Token.

**Der Laden ist für Spieler geschlossen, obwohl ich „Offen“ eingestellt habe.**
Ist die Moduleinstellung „Öffnungszeiten beachten“ an und beim Händler „Öffnungszeiten automatisch“ angehakt, gilt außerdem die Uhrzeit der Weltzeit.

**Im Regeltext steht „kein Beschreibungstext hinterlegt“.**
Das Kompendium-Item hat keine Beschreibung. Das ist bei vielen einfachen Waffen der Fall – das Modul zeigt nur, was im Kompendium steht.

**Ich habe ein Theme geändert, aber mein Händler sieht gleich aus.**
Hat der Händler ein eigenes Ladenbild, wird das statt des Theme-Banners gezeigt. In der Händler-Konfiguration „Ladenbild entfernen“. Ankauf und Dienste eines Themes werden bei bestehenden Händlern erst mit „Ankauf & Dienste des Themes übernehmen“ aktualisiert.

**Kann ich meine Händler auf einen anderen Server mitnehmen?**
Die Händler selbst stecken im NSC-Akteur und wandern mit ihm (zum Beispiel über ein Kompendium). Vorlagen, Themes und Sprüche überträgst du mit Export / Import in der Vorlagen-Verwaltung.

## Bekannte Grenzen

- Bündel (zum Beispiel 20 Pfeile) werden zum Bündelpreis angekauft. Angebrochene Bündel zahlen anteilig, landen aber nicht im Lager des Händlers.
- Rückgängig betrifft nur die letzten Transaktionen eines Händlers (bis zu zehn).
- Nach Rückgängig stimmt der Wert der Münzen, ihre Stückelung kann sich ändern.
- Das Modul ist für dnd5e gebaut und funktioniert nicht mit anderen Spielsystemen.

## Fehler melden

Probleme und Wünsche bitte als [Issue auf GitHub](https://github.com/impcraft-vtt/impcraft-merchant/issues) – am besten mit Foundry- und dnd5e-Version und einem Screenshot.

---
[← Einstellungen und SL-Werkzeuge](09-einstellungen.md) · [Übersicht](README.md)
