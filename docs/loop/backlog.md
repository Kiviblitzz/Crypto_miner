# HASHWERK-Loop: Backlog

Gepflegt vom Skill `/hashwerk-loop` (Start: `/loop /hashwerk-loop`). Neueste Funde oben im jeweiligen Abschnitt.
Format: `- [P1] Bereich: Problem (Quelle) → Datei`. P0 Absturz/Datenverlust/Sackgasse · P1 kaputt/falsch/Logikfehler · P2 fühlt sich schlecht an/komischer Name · P3 Feinschliff · Idee.

**Leere Runden in Folge: 0**

## Rotation
| # | Bereich | zuletzt |
|---|---|---|
| 1 | Erste Stunde | nie |
| 2 | Bauen & Inspektor | nie |
| 3 | Shop, Pakete, Kontakte | nie |
| 4 | Börse & Kurse | nie |
| 5 | Fähigkeiten & Mini-Spiele | nie |
| 6 | Geld & Alltag | nie |
| 7 | Umzüge & Standorte | nie |
| 8 | Story & Ziele | nie |
| 9 | Welt-Logik | nie |
| 10 | Texte & Namen | nie |
| 11 | Menüs & Bedienung | nie |
| 12 | Leistung & Technik | nie |
| 13 | Spielgefühl | nie |
| 14 | Balance & Tempo | nie |
| 15 | Vergleich mit populären Spielen | nie |

## Offen
- [P1] Welt-Logik: Steckdosenleiste in der Wohnung liegt mit Kabel mitten auf dem Boden vor dem Schreibtisch. In einer echten Wohnung läge sie an der Wand bzw. unter dem Tisch, das Kabel ginge zu einer Steckdose (Quelle: Auftraggeber 05.12.2026, Screenshot; auch zu sehen in `drive.mjs rundum` direkt nach dem Aufwachen) → `src/world/`
- [P2] Texte & Namen: Schwierigkeitsgrade „Gemütlich / Normal / Historiker“ klingen komisch, „Historiker“ versteht keiner als Schwierigkeit. Namen wählen, die man aus populären Spielen kennt, und die Beschreibung darunter kurz halten (Quelle: Auftraggeber 05.12.2026, Screenshot) → `src/data/world.js` (DIFFICULTY), Titelbild-UI
- [P2] Menüs & Bedienung: Unten rechts steht „Brief lesen E“, auch wenn man auf eine leere Wand schaut. Der Hinweis wirkt wie ein Fadenkreuz-Hinweis, gehört aber zum Ziel. Entweder als Ziel-Hinweis erkennbar machen oder nur zeigen, wenn man den Brief ansieht (Quelle: Einrichtung, `drive.mjs rundum` 05.12.2026; im Fjord nach Standortwechsel ebenfalls gesehen) → `#objmark`, `src/ui/`
- [P2] Story & Ziele: Nach einem Spieljahr ohne Eingriff ist die Ziel-Zeile leer. Prüfen, ob dann ein sinnvolles nächstes Ziel stehen müsste (Quelle: Playtest „zeitraffer“ 05.12.2026) → Ziele/Kapitel

## Wartet auf Auftraggeber
(noch nichts)

## Für den Auftraggeber zum Testen
(noch nichts)

## Erledigt
(noch nichts)
