# HASHWERK-Loop: Protokoll

Ein Block pro Runde, der neueste oben. Gepflegt vom Skill `/hashwerk-loop`.

## Runde 1b – 2026-12-06 02:15 – v0.53.1 (Sofort-Fix)
Zweiter Blick auf Runde 1 fand eine Regression (P0): „Perlenhochzeit“ am zweiten Spieltag, Lötkolben ohne Namen – Code war hinter Kommentare gerutscht. Behoben, neue Quelltext-Prüfung im Playtest. Übrige Funde des zweiten Blicks (Notverkauf der Grafikkarte, Ziel „Zweiten PC bauen“ verschwindet, Hängen an der Wohnungstür u. a.) gehen in Runde 2.

## Runde 1 – 2026-12-06 02:02 – v0.53.0
Geprüft: Erste Stunde, Story & Ziele, Welt-Logik, Texte & Namen, Menüs & Bedienung (5 Tester, je mit eigenem Spiel über `drive.mjs`) · Gefunden: rund 130 (P0 1, P1 etwa 20, P2 etwa 60, Rest P3/Ideen) · Verbessert (4 Fixer parallel, nach Dateien getrennt):
– Papa-Sackgasse weg, Hindernisse ersetzen die Ziel-Zeile, Ziel-Zeile nie leer, Wartezeilen mit richtigem Datum, kein Kral-Angebot nach dem Sieg
– Schwierigkeit „Entspannt / Normal / Schwer“, viele Namen und Texte kürzer und einheitlich, Tasten in Texten nach Belegung
– Steckdosenleiste an der Wanddose mit Kabeln, Heizkörper als Sperrfläche, 15 weitere Welt-Logik-Fehler, kein Hängenbleiben an Kanten
– Uhr im HUD, „Pausiert“-Schild, Esc und Tasten bei Fokus auf Reglern, Esc beim Aufstellen, Beenden-Knopf, Lektionskarten nur mit echter Taste, Monitor-Meldungen verdecken nichts
– Kleine Coin-Beträge im HUD als „0,000000768“ statt „7,68e-7“
– Playtest: 21 → 38 Szenarien (neu: `scenarios-welt.mjs`, `scenarios-ui.mjs`); Werkzeug-Fehler behoben (Mausfang nach Neuladen, Platzwahl bei „Neues Spiel“, Messfehler „leere Ziel-Zeile“)
Offen/geparkt: 15 Punkte unter „Offen“ (meist P3), 1 Frage unter „Wartet auf Auftraggeber“ (10 % Coin-Bonus im Leicht-Modus vs. echte Daten).

## Runde 0 – 2026-12-05 – Einrichtung (v0.52.1)
Eingerichtet: Skills `/hashwerk-loop` und `/hashwerk-spielen`, Playtest (`scripts/playtest/playtest.mjs`, 8 Szenarien), Fahrer zum freien Spielen (`scripts/playtest/drive.mjs`), Test-Haken (`src/testhooks.js`), Game-Dev-Skills (siehe `.claude/skills/QUELLEN.md`). Erste Funde stehen im Backlog unter „Offen“.
