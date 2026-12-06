# Vergleiche und Lücken

Hier stehen Fehler, die der Loop hätte finden müssen und nicht gefunden hat. Zu jedem gehört die **Art** des Falls und die allgemeine Prüfung, die alle Fälle dieser Art fängt. Neue Lücken kommen oben dazu (Skill `hashwerk-loop`, Schritt 1b, Lücken-Regel).

## Feste Abgleiche (jede Runde)
| Abgleich | Was verglichen wird | Prüfung im Code | Was ein Mensch noch tun muss |
|---|---|---|---|
| Wunsch-Abgleich | Wörtliche Sätze des Auftraggebers ↔ das Gebaute | – (Liste unten) | Jeden wörtlichen Satz aus `docs/wunschprofil.md` gegen das Spiel halten |
| Ansichten-Abgleich | Dasselbe Ding an zwei Stellen | `monitor-echter-bildschirm` (3D-Monitor ↔ Browser im Sitzen) | Bilder in voller Auflösung nebeneinander ansehen |
| Echter Browser | Verhalten mit echtem Mausfang, Esc, Fokus | `echt-esc-matrix` (alle Fenster-Tasten, Inspektor auf jedem Ding, alles im Raum mit Fenster, Pause) | Am echten Rechner: Vollbild, Tab-Wechsel, Desktop-Build |

### Paare für den Ansichten-Abgleich
- 3D-Monitor ↔ Browser „Shop | Börse“ im Sitzen (gleicher Reiter, gleiche Zahlen, gleiche Farben)
- Handy-Nachrichten ↔ Reiter „Nachrichten“ am PC (gleiche Chats, gleicher Ungelesen-Zähler)
- HUD (Geld, BTC/Tag, Strom) ↔ dieselben Zahlen in Börse, Bude/Firma, Inspektor
- Preis im Shop ↔ abgebuchter Betrag ↔ Rechnung/Toast
- Name eines Dings in Liste, Inspektor, Toast und Nachricht
- Ziel-Text im HUD ↔ Ziel im Logbuch

## Funde aus den Abgleichen
- 06.12.2026, Ertrag einer Grafikkarte: Shop 9,55 $, PC-Fenster 9,95 $, Sprung beim Einbau 10,02 $ → Backlog „Offen“ (P2)

## Lücken

### 06.12.2026 – 3D-Monitor zeigte Bastel-Ansicht statt echtem Bildschirm
- **Gemeldet:** Auftraggeber, mit Bildern („ich wollte da doch den echetn bildschirm …“)
- **Warum kein Test es sah:**
  1. Der Vertreter hatte „das soll auf dem echten Monitor auch noch sein“ als „Mini-Ansicht, aus 2–3 m lesbar“ gedeutet. Danach haben alle gegen die Deutung geprüft, nicht gegen den Satz.
  2. Kein Bereich vergleicht zwei Ansichten desselben Dings.
  3. Die Playtests schrieben den Ist-Zustand fest („Bildschirm ist grün“), statt den Wunsch zu prüfen.
  4. Bilder vom Monitor wurden aus Entfernung und klein gemacht; da sieht eine Bastel-Ansicht „okay“ aus.
- **Art:** Ansichten-Abgleich und Wunsch-Abgleich
- **Allgemeine Prüfung:** feste Abgleiche in Schritt 1b; Vertreter-Regel „wörtlich vor Auslegung“; Szenario `monitor-echter-bildschirm`

### 06.12.2026 – Esc pausierte hinter dem offenen PC-Fenster
- **Gemeldet:** Auftraggeber, mit Bild („man geht einfach ins pause menü anstatt das menü zu schliessen“)
- **Warum kein Test es sah:** Der Playtest schaltete den Mausfang ab (`world.requestLock = () => {}` in `lib.mjs`, auch in der Vertreter-Anleitung). In echtem Chrome schluckt der Browser das Esc, wenn die Maus gefangen ist, und gibt nur die Maus frei. Das Spiel hielt das für „Pause“, obwohl der Inspektor offen war (er öffnete sich im Spiel-Modus mit gefangener Maus). Headless hat das nie passieren können.
- **Art:** Echter-Browser-Bedingungen
- **Allgemeine Prüfung:** `lib.mjs` bildet Chromes Mausfang jetzt immer nach (`REAL_INIT`, abschaltbar nur mit `PLAYTEST_NOLOCK=1`); `echt-esc-matrix` sammelt alle Fenster selbst ein; ein Wächter im Szenario meldet jede „Pause hinter offenem Fenster“. Im Spiel gilt fest: Fenster offen ⇒ Maus frei (`main.js`, `frame()`).
