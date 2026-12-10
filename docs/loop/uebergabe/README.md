# Übergabe: Cloud-Sitzung → lokal (Stand 10.12.2026, v0.59.0)

Hier steht, wo die Arbeit steht und wie es lokal weitergeht. Zuerst lesen: `docs/wunschprofil.md` (die Wünsche des Auftraggebers, Paket 23 und 24 sind die neuesten), danach `docs/loop/protokoll.md` (oben steht die neueste Runde) und `docs/loop/backlog.md`.

## Stand
- Branch `claude/dazzling-mccarthy-f6bbb8`, Draft-PR [kiviblitzz/crypto_miner#6](https://github.com/kiviblitzz/crypto_miner/pull/6). `main` hat diese Runden noch nicht, der Merge auf `main` kommt erst mit 1.0 (Runde 9).
- **Fertig:** Runde 6b (v0.59.0): Die 14 Fähigkeiten, die als „Bald“ im Baum standen, sind gebaut, geprüft und im Protokoll beschrieben. Der volle Playtest ist grün, 188 Szenarien. Langlauf auf „Normal“: nur der bekannte P1 „Kapitel 6“. Zocker und Hodler sind sehr langsam (siehe Protokoll, Runde 6b, Zeile „Tests“). Der volle Langlauf über alle Schwierigkeiten steht noch aus.
- **Angefangen:** Runde 7, „Texte zentral“: Alle sichtbaren Texte sollen durch `T`/`t`/`tn` aus `src/i18n/index.js` laufen.
  - Im Code ist noch nichts umgestellt. Die Helfer in der Cloud sind am Nutzungslimit stehen geblieben.
  - Ihr kleiner Rest liegt in `runde7-teil.patch`. Er enthält:
    - `startLang` unter Node: liefert `de`, oder `HASHWERK_LANG`, wenn gesetzt. Damit lassen sich Daten-Dateien in Node auf Deutsch prüfen.
    - Ein angefangenes Stück `ui.js`, ungeprüft.
  - Anwenden mit `git apply docs/loop/uebergabe/runde7-teil.patch`. Den `ui.js`-Teil vorher lesen, nicht blind übernehmen.
  - Den Auftrag für die Helfer findest du in `runde7-brief.md`. Die wichtigste Regel: **Deutsch bleibt Zeichen für Zeichen gleich.**
  - Noch nicht umgestellt sind rund 2.700 Texte (`node scripts/i18n/extract.mjs --raw`). Die größten Brocken: `src/data/events.js`, `src/ui/ui.js`, `src/world/world.js`, `src/data/story.js`, `src/data/auftraege.js`, `src/sim/game.js`, `src/data/skills.js`, `src/ui/skills.js`.
- **Danach:**
  - Runde 8: Übersetzungen EN, FR, NL, ZH-Hans, RU, ES, PT-BR. Für Kyrillisch und Chinesisch werden Schriften gebraucht.
  - Runde 9: Steam 1.0. Dazu gehören Store-Bilder, ein Abschlusstest von Anfang bis Ende, v1.0.0 und der Merge auf `main`.
  - Aus dem Backlog, P1: der Stillstand im Endspiel in Kapitel 6 und das Ziel „1 Mrd.“.

## Lokal einrichten
```bash
git fetch origin claude/dazzling-mccarthy-f6bbb8
git checkout claude/dazzling-mccarthy-f6bbb8
npm install
npx playwright install chromium
npm run dev
```
- Einzeldatei bauen: `npm run build:single && node scripts/to-artifact.mjs`. Das ergibt `play/HASHWERK.html` (wird mit eingecheckt) und `play/hashwerk-artifact.html` (steht in .gitignore).
- Das Artifact (https://claude.ai/artifact/RLtXTTQaYJExVNeNKcRBGq) lässt sich nur mit den claude-artifacts-Werkzeugen aktualisieren. Gibt es die lokal nicht, ist das kein Problem: `play/HASHWERK.html` lokal im Browser öffnen.

## Prüfen
- **Playtest:** `npm run build` (oder `build:single`), dann `dist/` ausliefern, z. B. `cd dist && python3 -m http.server 5960`. Danach:
  `node scripts/playtest/playtest.mjs --url http://127.0.0.1:5960/ --out <ordner>`
  - Mit `--only a,b,c` laufen nur bestimmte Szenarien.
  - Bei 4 Kernen: `node scripts/playtest/shards.mjs 4` druckt vier Listen. Jede Liste läuft in einem eigenen Lauf mit eigenem `--out`-Ordner, denn `--out` leert den Ordner.
  - Ein voller Lauf dauert so 35–40 Minuten.
  - Bricht ein Szenario mit „browser has been closed“ ab, war der Rechner überlastet. Dann das Szenario einzeln nachholen.
- **Langlauf (Balance):** `node scripts/sim/langlauf.mjs --strat=vorsicht,halter,zocker,hodler --diff=easy,normal,hard --bis=2026-07-31 --par=4 --quick`
  - Nicht gleichzeitig mit dem Playtest laufen lassen, sonst wackeln die Zeittests.
  - Exit 0 heißt: keine P0/P1-Funde.
  - Dauer: Vorsicht und Halter brauchen 1–2 Minuten. Zocker und Hodler brauchen mit 800+ Geräten etwa eine Minute je Spieljahr, also deutlich über 10 Minuten je Lauf. Der volle Lauf mit 12 Läufen dauert über eine Stunde. Zum schnellen Prüfen eine Strategie und eine Schwierigkeit wählen (`--strat=halter --diff=normal`).
- **Texte:** `node scripts/i18n/extract.mjs` (Schlüssel und Übersetzungsstand), `--raw [pfad]` zeigt, was noch nicht umgestellt ist, `--missing xx` zeigt, was in Sprache xx fehlt.
- **Esc:** Esc schließt zuerst das Fenster, beim nächsten Druck kommt die Pause. Ein Druck, eine Handlung, in jedem Menü. Playwright-Tasten laufen an Chromes Esc-Behandlung vorbei. Wer Esc ändert, prüft deshalb im echten Chrome mit echter Tastatur (siehe Runde 6.1 im Protokoll).

## Grundregeln (gelten weiter)
- Echte Kurse, Hashrate und Difficulty werden nie verändert. Keine bezahlten APIs oder Schlüssel.
- Texte: deutsch, kurz, locker, kein KI-Ton, Anführungszeichen „…“.
- Im Haus gibt es keinen Teleport. Esc wie oben beschrieben.
- In jedem Fenster steht nur, was man gerade kann. Noch nicht Verfügbares wird ausgeblendet, nicht ausgegraut. Jede neue Funktion kommt mit einem Grund („Erst „X“ lernen“).
- Spielstände bleiben heil: nur Migrationen, nie Spielersachen löschen, Event- und Ziel-IDs nie umbenennen.
- An beliebten Spielen orientieren, aber nichts kopieren.
- Nichts veröffentlichen außer Git (und dem Artifact). Kein Steam-Upload, kein `steamcmd`, keine Änderungen am Store.
- Kein Force-Push, kein `reset --hard` über fremde Arbeit, die Historie nicht umschreiben.
- Nur Fertiges und Geprüftes committen. Jede Runde: Protokoll, Backlog und Versionsnummer pflegen, committen, pushen.
- Der Loop läuft mit `/hashwerk-loop` (Skill in `.claude/skills/hashwerk-loop`). Der Agent `spieler-vertreter` vertritt den Auftraggeber.
