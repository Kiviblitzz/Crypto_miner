---
name: hashwerk-spielen
description: HASHWERK selbst spielen und ansehen wie ein Mensch. Der Browser bleibt offen, du schickst Befehl für Befehl (laufen, umsehen, klicken, Fenster öffnen, Zeit laufen lassen), machst Bilder, siehst sie an und liest den Spielzustand. Für die Fehlersuche (Bugs, Logikfehler in der Welt, komische Texte, Bedienung, Spielgefühl) und um eigene Änderungen mit eigenen Augen zu prüfen.
argument-hint: "[optional: was du ausprobieren willst, z. B. 'erste 10 Minuten' oder 'Börse']"
---

# HASHWERK selbst spielen

Ziel: **$ARGUMENTS** (leer = die erste Spielstunde wie ein neuer Spieler).

Der Fahrer `scripts/playtest/drive.mjs` hält das Spiel im Hintergrund in Chromium offen. Zwischen zwei Aufrufen steht die Zeit still (Schritt-Modus), du kannst also in Ruhe Bilder ansehen und nachdenken.

## Schnellstart
```bash
node scripts/playtest/drive.mjs start "neu normal"        # baut, startet, neues Spiel (30–90 s)
node scripts/playtest/drive.mjs rundum                    # 6 Blicke in einem Bild → Pfad, dann mit Read ansehen
node scripts/playtest/drive.mjs "geh vor 1500" "dreh -45" benutze bild
node scripts/playtest/drive.mjs knöpfe                    # was ist klickbar (VERDECKT = Fehlerverdacht)
node scripts/playtest/drive.mjs "klick Shop" "text #modal"
node scripts/playtest/drive.mjs stop                      # am Ende immer
```
`node scripts/playtest/drive.mjs hilfe` zeigt alle Befehle. Nach jedem Aufruf kommen Zustand (Ort, Datum, Uhrzeit, Geld, Ziel-Zeile, Marker = Zielhinweis am Objekt oder Randpfeil, Fadenkreuz = was E gerade benutzen würde, Meldungen) und neue Browser-Fehler (mit Datei und Zeile; auch jede Antwort mit HTTP-Status ≥ 400 samt Adresse).
- `klick <Text>` nimmt den besten **klickbaren** Treffer: genauer Knopf-Text vor Anfang vor Teiltreffer, freie vor verdeckten, bei Gleichstand das spätere Element (Fenster liegen hinten). Die Zeile `→ „…“ <selektor> @x,y` sagt, was getroffen wurde; bei mehreren Treffern stehen die anderen dabei. Für einen bestimmten: `klick <selektor>` (z. B. `klick .mkp-chips > button:nth-child(3)`).
- `knöpfe` listet alles Klickbare (auch Zeilen und Kacheln mit Hand-Cursor) mit sichtbarem Text, `[Taste]`, Selektor und Lage; `VERDECKT von …` heißt: ein anderes Element liegt darüber.
- `bild` und `rundum` warten auf ein frisches Bild (CSS-Übergänge fertig, zwei Frames). Ein `zeit 100` davor ist nicht mehr nötig.
- Parallel spielen: jeder Spieler mit eigener `--sitzung <name>` (höchstens 3 gleichzeitig, die Grafik läuft auf der CPU).
- Nach Code-Änderungen erst `stop`, dann neu `start`: Gebaut wird nur beim Start.
- Startet Chromium nicht: `npm install`, dann `npx playwright install chromium`.

## So spielst du
1. **Schauen, denken, handeln, prüfen:** 2–6 Befehle, dann ein `bild` oder `rundum`, und das Bild **mit Read ansehen**. Ein Bild, das du nicht ansiehst, ist verschwendet.
2. **Wie ein Mensch:** Tasten, Klicks und Laufen gehen vor Abkürzungen. `tage`, `uhr`, `geld`, `standort` und `js` sparen Zeit, ein Befund damit gilt aber erst, wenn er auch ohne Abkürzung auftritt, oder du schreibst die Abkürzung dazu.
3. **Ohne Vorwissen:** Versteht ein neuer Spieler ohne Anleitung, was er tun soll? Sagt ihm die Ziel-Zeile das? Passt der Marker bzw. Fadenkreuz-Hinweis zu dem, worauf er schaut?
4. **Kaputt machen:** Esc mitten in Aktionen, zwei Fenster schnell nacheinander, Doppelklick, kein Geld, volle Räume, sehr kleines Fenster (`größe 1280 720`) und sehr breites (`größe 2560 1080`), Speichern und `weiter` mitten im Geschehen.

## Worauf du achtest
- **Welt-Logik** (`rundum` an vielen Stellen, auch `uhr 22` für die Nacht): Kabel, die ins Nichts gehen oder mitten im Raum liegen, Geräte ohne Strom, schwebende oder ineinander steckende Objekte, falsche Größen, Licht ohne Lampe, Türen ins Nichts, man läuft durch Wände oder bleibt hängen.
- **Texte und Namen** (`text`, `knöpfe`): Versteht man jeden Namen sofort? Wie heißt das in populären Spielen? Rechtschreibung, zu lang, KI-Ton, gleiche Sache mit zwei Namen, Widersprüche.
- **Bedienung:** die Esc-Regel (erst Fenster zu, dann Pause), verdeckte oder abgeschnittene Knöpfe, Tastenhinweise, die nicht stimmen, Fenster, die übereinander hängen bleiben.
- **Gefühl:** Bekommt jede Aktion eine Rückmeldung (Bewegung, Meldung, Ton im Code)? Gibt es Wartezeiten ohne Sinn, Leerlauf ohne Ziel, Stellen, an denen man nicht weiterweiß?
- **Zahlen:** Passen Geld, Strom und Temperatur zu dem, was du gemacht hast? Bleiben sie nach `tage 30` plausibel?

## Befund melden
Pro Fund: **Was** (ein Satz), **wo** (Ort, Spielerposition und Blick aus dem Zustand), **Schritte zum Nachstellen** (die genauen `drive.mjs`-Befehle), **Bild** (Pfad), **Schwere** P0–P3, **Vorschlag** (gern: „so macht es <populäres Spiel>“). Behobene Fehler bekommen eine Prüfung in `scripts/playtest/scenarios.mjs`.

## Grenzen
- Headless gibt es keinen Ton zu hören. Ton prüfst du im Code und über Meldungen, sonst kommt er für den Auftraggeber in den Backlog.
- Die fps unter SwiftShader taugen nur zum Vergleichen. Standard ist Grafikstufe low; für Grafikfragen `qualität high`.
- Den Mausfang bildet der Fahrer nach wie echtes Chrome (`scripts/playtest/lib.mjs`, `REAL_INIT`): Die Maus wird nur nach einem Klick oder einer Taste (nicht Esc) gefangen, oder wenn die Seite sie vorher selbst freigegeben hat. Bei gefangener Maus schluckt der „Browser“ Esc beim Drücken **und** beim Loslassen und gibt nur die Maus frei. `taste esc` und jedes `press('Escape')` halten die Taste ~0,1 s wie ein Mensch; Fehler, die erst beim Loslassen kommen, sieht man nur so. Esc-Fragen also immer so prüfen: ins Spiel klicken, Fenster öffnen, Esc, dann `warte 1200` und erst danach den Zustand ansehen. `dreh` und `schau` setzen den Blick direkt, `ziehen` ist echtes Maus-Ziehen. Nur zum Gegenprüfen: `PLAYTEST_NOLOCK=1` schaltet den Mausfang ganz ab.
- **Echtes Chrome statt Nachbildung** (Esc, Mausfang, Fenster): Mit `PLAYTEST_ECHT=1` läuft ein echtes Chrome-Fenster auf einem virtuellen Bildschirm, und Esc kommt von einer echten X-Tastatur (`scripts/playtest/xkey.py`). Playwright-Tasten laufen nämlich an Chromes eigener Esc-Behandlung vorbei (Runde 6b: Der Fehler aus dem Video war so unsichtbar). Für Einzelläufe: `PLAYTEST_ECHT=1 xvfb-run -a -s "-screen 0 1400x900x24" node scripts/playtest/playtest.mjs --only echt-esc-matrix`. Für den Fahrer braucht es einen Bildschirm, der weiterläuft (xvfb-run beendet ihn mit dem Startbefehl): `Xvfb :91 -screen 0 1400x900x24 -nolisten tcp &`, dann jeden Befehl mit `DISPLAY=:91 PLAYTEST_ECHT=1` davor. Echte Fenster malen ohne Grafikkarte langsam: Ein Klick wartet aufs nächste Bild, nach dem Spielstart rund 10 s. Darum stehen Klicks dort auf 120 s, und solche Läufe nie neben anderen Fenster-Chromes starten. Alles, was erst im nächsten Bild passiert (`requestAnimationFrame`), kann dort Sekunden brauchen: auf den Zustand warten statt auf eine feste Zeit. Und ein Test, der nur manchmal rot ist, hat fast immer einen echten Grund (Runde 6.2: Maus schon wieder gefangen, Esc kam als Maus-Freigabe an) – erst mitschreiben (Tasten, Mausfang, Aufrufe), dann fixen.
- Wird dasselbe an zwei Stellen gezeigt (3D-Monitor und Browser im Sitzen, Handy und PC), mach von beiden ein Bild aus der Nähe in voller Auflösung und vergleiche. Bilder aus 2–3 m beweisen nichts.
- Bilder und Protokoll liegen in `playtest-drive/<sitzung>/` (nicht im Git).
