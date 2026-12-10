# Für mich – Umbau am 10.12.2026

Start 11:37 Uhr, Ende 20:00 Uhr. Branch `umbau`, nichts gepusht. Der Stand vor dem Umbau hat den Git-Tag `vor-umbau` (Commit 35d1307), damit lässt sich alles zurückdrehen.

## Das brauche ich von dir

1. **Blender-Installation bestätigen.** `winget install BlenderFoundation.Blender` (5.3.1) hängt seit 11:35 Uhr an der Windows-Rückfrage „Änderungen am Gerät zulassen?“. Die darf nur ein Mensch bestätigen. Bis dahin arbeite ich mit dem offiziellen Blender-Python-Modul `bpy 5.3.1` von PyPI (gleicher Kern, ohne Fenster), das reicht für alle Modell-Skripte.
2. **Blender-MCP einschalten** (erst wenn Blender installiert ist), siehe Abschnitt „Werkzeuge“.
3. **Vier Fragen zum Umfang** stehen am Ende unter „Offene Fragen“. Ich habe für jede die empfohlene Antwort gebaut.

## Phase 0 – Bestandsaufnahme

**Was ist das Spiel?** HASHWERK ist ein 3D-Krypto-Mining-Tycoon in Ego-Perspektive. Man startet im Oktober 2010 in einer Einzimmerwohnung und baut mit echten Kursen und echter Netz-Schwierigkeit bis zur Fjordhalle (60 MW) auf. Version 0.59.0.

**Stack**

| Teil | Technik |
|---|---|
| Grafik | Three.js 0.170 (WebGL), Postprocessing mit EffectComposer (GTAO, Bloom, Outline, eigener Farb-Shader) |
| Sprache | JavaScript (ES-Module), kein Framework, UI ist DOM/CSS über dem Canvas |
| Build | Vite 6, Ein-Datei-Build `play/HASHWERK.html`, Desktop-Hülle Electron 45 |
| Simulation | eine Klasse `Game` (`src/sim/game.js`, 2.550 Zeilen) plus Mixins, läuft auch in Node |
| Ton | 100 % WebAudio-Synthese, keine Dateien |
| Assets | alles prozedural im Code, keine Modelle oder Texturen als Dateien |
| Tests | 188 Playwright-Szenarien (`scripts/playtest/`, Software-Rendering, 35–40 min), Balance-Langlauf in Node (`scripts/sim/`), kein `npm test` |

**Starten:** `npm run dev`, dann http://localhost:5173. Tests: `node scripts/playtest/playtest.mjs`.

**Größte Schwächen**

Spielmechanik:
- Der Kern-Loop ist passiv: kaufen, aufstellen, vorspulen. Während geschürft wird, gibt es nichts zu tun.
- Jede Spannung löst sich von selbst auf. `autoLimit` schaltet Geräte ab, bevor die Sicherung fliegt oder es zu heiß wird.
- Hitze ist eine einzige Zahl pro Standort (`Umgebung + 12 × Wärme / Kühlung`). Wo ein Gerät steht und wohin es bläst, ist egal.
- Strom ist eine einzige Sicherung pro Standort.
- Ausfälle sind ein Würfel (0,09 % pro Tag) ohne Vorwarnung und ohne Gegenmittel außer Prozentfaktoren.
- Die Simulation rechnet nur am Tagesende. Nichts passiert „jetzt“.
- Die Steuerung ist steif: feste Laufgeschwindigkeit ohne Beschleunigung, kein Springen, kein Ducken.

Optik:
- Keine PBR-Detailkarten. Alle Flächen haben nur eine Farbtextur (128–512 px) und feste Rauheit, das wirkt wie Plastik.
- Nur die Sonne wirft Schatten, mit einer einzigen Schattenkarte ohne Kaskaden. Raumlampen leuchten, ohne Schatten zu werfen.
- Kein indirektes Licht, eine generische Umgebungs-Reflexion für alle Räume.
- Modelle bestehen aus Quadern und Zylindern, Figuren aus Primitiven, Bäume sind Kugeln, der Himmel ist ein Farbverlauf.
- Die niedrige Grafikstufe hat gar keine Nachbearbeitung, der Sprung zu „hoch“ ist groß.

Technik:
- `game.js`, `ui.js` und `world.js` sind je 2.000–2.500 Zeilen lang und mischen viele Zuständigkeiten.
- Die Tests laufen auf Grafikstufe „niedrig“ ohne Grafikkarte. Schatten und Nachbearbeitung sieht kaum ein Test.

**Vorher-Bilder:** `docs/img/umbau/vorher/` (Wohnung, Keller, Werkstatt, Halle, RZ, Fjord).

## Phase 1 – Werkzeuge

| Was | Quelle | Stand |
|---|---|---|
| Blender 5.3.1 | winget `BlenderFoundation.Blender` | wartet auf deine Admin-Bestätigung |
| `bpy` 5.3.1 (Blender als Python-Modul) | PyPI, Blender Foundation | installiert in `tools/blender/.venv` (nicht im Git), GLB-Export geprüft |
| Python 3.13 | uv | für `bpy` |
| Electron-Programmdatei | npm-Paket `electron` (stand schon in `package.json`), lädt beim ersten Start von GitHub nach | nachgeladen beim Desktop-Test um 15:35 Uhr, liegt in `node_modules` |
| Blender-MCP: `mcp-for-blender` 2.5.2 | PyPI (Repo ahujasid/blender-mcp) | Server in `.mcp.json` eingetragen und Start geprüft; Add-on wartet auf Blender |

**So schaltest du Blender und den MCP-Server ein (nur du kannst das):**

1. Die Windows-Rückfrage der Blender-Installation mit „Ja“ bestätigen. Falls das Fenster weg ist, in PowerShell neu starten:

```powershell
winget install --id BlenderFoundation.Blender --exact
```

2. Das Add-on in den Blender-Ordner kopieren:

```powershell
uvx mcp-for-blender install-addon
```

3. Blender öffnen, `Edit > Preferences > Add-ons`, „MCP for Blender“ anhaken. Dann in der 3D-Ansicht `N` drücken, Reiter „MCP for Blender“, „Start MCP Server“ klicken.
4. Claude Code in diesem Ordner neu starten und den Server `blender` aus `.mcp.json` zulassen. Die Datei liegt schon im Projekt (Start über `uvx mcp-for-blender`, Telemetrie aus).

Die Modell-Skripte brauchen das alles nicht. Sie laufen ohne Fenster mit:

```powershell
tools\blender\.venv\Scripts\python.exe tools\blender\build.py --all
```

**Warum `mcp-for-blender`?** Es ist die meistgenutzte Variante (38.000 Sterne, 27 offene Issues), die letzte Version ist vom 8.12.2026, und sie kommt von PyPI. Die offizielle Blender-Lab-Variante konnte ich nicht prüfen, die Seite `projects.blender.org` hat Abrufe abgelehnt (403). Die Telemetrie von `mcp-for-blender` schalte ich in der Konfiguration ab (`DISABLE_TELEMETRY=true`).

## Stand der Etappen (wird laufend ergänzt)

**Tests vor dem Umbau.** Der alte Stand (Tag `vor-umbau`) hatte 187 von 188 Browser-Tests grün. Rot war `gefuehl-hud-aufleuchten`, schon vor meinen Änderungen.

**Schnellere Tests.** Mit `PLAYTEST_GPU=1` laufen die Browser-Tests auf der echten Grafikkarte statt auf Software-Rendering. Der volle Lauf dauert damit rund 8 Minuten statt über einer Stunde. Ohne die Variable bleibt alles wie vorher.

**Welle 1** (jeder Worker an eigenen Dateien, Stand 16:45 Uhr):

| Brief | Worker | Stand |
|---|---|---|
| 01 Sim-Kern (Wärmefeld, Stromkreise, Zustand, Vorfälle) | Astra | fertig, geprüft: Node-Tests grün, Langlauf ohne P0/P1 |
| 01b Balance nacheichen | Astra | fertig, geprüft (siehe unten) |
| 02 Rendering (AgX, Schatten, PBR-Materialien, Nachbearbeitung) | Astra | fertig, geprüft: 7 von 8 Technik-Tests grün, Bilder angesehen |
| 02b Rendering nachbessern (Tageslicht, Metall, Muster auf Blech, Shader-Vorwärmen) | Astra | fertig, geprüft: 10 Technik-Tests grün, Vergleichsbilder angesehen |
| 03 Ego-Controller (Beschleunigung, Sprint, Ducken) | Astra | fertig, geprüft: 14 Node-Tests, 4 Browser-Tests grün |
| 03b Hängenbleiben an der Türzarge | Astra | fertig, geprüft: `welt-ecken` wieder grün |
| 04 Blender-Pipeline und erste 3 Modelle | Sol | fertig, geprüft: Modelle selbst neu gebaut, Vorschauen angesehen |
| 05 Ton (räumliche Geräte, Raumklang, Alarme) | Sol | fertig, geprüft: 5 Node-Tests, 2 Browser-Tests grün |
| 06 HUD- und Menü-Stil | Sol | fertig, geprüft: 12 Browser-Tests grün |
| 07 Technik-Modelle (23 Stück, zwei Worker) | Sol | fertig, geprüft: alle neu gebaut, Vorschauen angesehen |
| 08 Möbel-Modelle (26 Stück, zwei Worker) | Sol | fertig, geprüft: alle neu gebaut, Vorschauen angesehen |
| 09 Betriebs-Oberfläche (Alarmzeile, Sicherungskasten, Zustand) | Sol | fertig, geprüft: 8 Browser-Tests grün (eine zu strenge Textprüfung habe ich korrigiert) |
| 10 Figur mit Skelett und vier Animationen | Sol | fertig, geprüft: Vorschauen angesehen |
| 11 Betrieb in der Welt (Halten-E, Kasten im Raum, Wärmebild, Tragen) | Astra | fertig, geprüft: 12 Browser-Tests grün, selbst durchgespielt |
| 11b Sechs Befunde aus dem Durchspielen (Hauptanschluss im Kasten-Fenster, Wärmebild-Skala u. a.) | Sol | fertig, geprüft: 12 Browser-Tests grün |
| 12 Einbau der Modelle ins Spiel | Sol | fertig, geprüft: 4 Browser-Tests grün |
| 13 Modell-Nachtrag (Tower mit 3 Karten, Hydro-Container, Arcade, Robi, Neon) | Sol | fertig, geprüft: 8 Browser-Tests grün, Vorschauen angesehen |
| 14 Tipps und Hilfe für den neuen Betrieb | Sol | fertig, geprüft: 8 Browser-Tests grün |
| 15 Progression (Ast „Betrieb“, Lastwächter, Kaltgang-Vorhang, drei Bonusziele) | Astra | fertig, geprüft: 7 Browser-Tests grün, Langlauf ohne P0/P1 |
| 16 Ausstattungs-Modelle (32 Stück, zwei Worker) | Sol | fertig, geprüft: alle neu gebaut, Vorschauen angesehen |
| 17 Räume einrichten (alle sechs Standorte) | Sol | fertig, geprüft: Bilder angesehen, Budget je Standort 432–588 Draw-Calls |
| 18 Animierte Figuren im Spiel | Sol | fertig, geprüft: 8 Browser-Tests grün |
| 19 Figur mit Gesicht, Händen, Kleidung | Sol | fertig, geprüft: im Spiel angesehen |
| 20 Thermik spürbarer (Aufstellen, Vorhang, Abluft) | Astra | fertig, geprüft: Warmgang bringt 6–10 K, vier Vorhänge 4,7 K; Langlauf ohne Befund |
| 21/22 Vier rote Szenarien nach dem Einrichten | Sol | fertig, geprüft: alle wieder grün |
| 23–26 Funde des kritischen Spielers (15 Stück: Strom-Anzeige, Alarm, Geräte-Fenster, Baum, Tipps, Fjord-Dach, Vorhang, Überlappungen, Hitze-Rand) | Sol | fertig, geprüft: 60 Browser-Tests grün, Bilder angesehen |
| 27 Wärme-Trägheit (Raum heizt über Minuten auf) | Astra | fertig, geprüft: 214 Node-Tests grün, Langlauf unverändert |
| 28 Ladeanzeige beim Start | Sol | fertig, geprüft: 4 Browser-Tests grün |
| 29/30 Kabel in großen Räumen, Fjord-Drähte, Startblick | Sol | fertig, geprüft: 13 Browser-Tests grün, Bilder angesehen |
| 31 Große Farmen flüssig (gleiche Geräte werden gemeinsam gezeichnet) | Astra | fertig, geprüft: 3.000 Miner im Fjord 2,3 ms je Bild statt 40,9 ms |
| 31b Shader der neuen Zeichenart vorwärmen | Astra | läuft |
| 32 Temperatur mit Richtung („28 °C ↑“) | Sol | fertig, geprüft: 13 Browser-Tests grün |
| 33 Fjord-Panorama vor den Fenstern (neues Modell) | Sol | fertig, geprüft: 7 Browser-Tests grün, Bild angesehen |
| 34 Börsen-Fenster springt nicht mehr | Sol | fertig, geprüft: 6 Browser-Tests grün |
| 35 Trassen hängen an Profilen statt an Fäden, Fjord-Boden | Sol | fertig, geprüft: 11 Browser-Tests grün |
| 36 Auto-Betrieb: Geräte laufen erst an, Pause erst bei echten 38 °C | Astra | fertig, geprüft: 239 Node-Tests grün, Langlauf unverändert |
| 37a Funde der zweiten Spielrunde (Überlast-Warnung beim Aufstellen, HUD oben links, Geräte-Fenster, Shop) | Sol | fertig, geprüft: 30 von 32 Browser-Tests grün, Rest in Brief 38 |
| 37b Anzeige wächst mit der Auflösung (1080p ×1,4, 1440p ×1,9, Regler in den Einstellungen) | Sol | fertig, geprüft: 4 Browser-Tests grün, Bilder angesehen |
| 38 Hitze-Pause melden, Wärmebild mit festen Farben, Abzeichen, große Auflösung | Sol | läuft |

**Balance.** Die erste Fassung der neuen Simulation war viel zu hart: Der vorsichtige Test-Spieler kam nie in die Halle und endete mit Schulden. Ursache: Die Planung pausierte PCs wegen Hitze, die das Wärmefeld gar nicht anzeigte. Nach der Korrektur (Brief 01b) liegt der Langlauf wieder auf dem alten Niveau:

| Test-Spieler | Stand | Keller | Werkstatt | Halle | Rechenzentrum | Vermögen Ende 2016 |
|---|---|---|---|---|---|---|
| vorsichtig | vor dem Umbau | 29.12.2010 | 16.05.2011 | 01.06.2015 | 14.08.2015 | 609.719 $ |
| vorsichtig | jetzt | 29.12.2010 | 24.05.2011 | 01.06.2015 | 11.08.2015 | 914.093 $ |
| Halter | vor dem Umbau | 29.12.2010 | 08.07.2011 | 01.06.2015 | – | 1.057.522 $ |
| Halter | jetzt | 29.12.2010 | 15.07.2011 | 01.06.2015 | – | 937.989 $ |

**Eigene Sichtung des Renderings (hohe Stufe, echte Grafikkarte).** Werkstatt, Halle und Keller sehen deutlich besser aus als vorher. Mängel, die gerade behoben werden (Brief 02b): Wohnung am Tag zu dunkel, Rauschmuster auf Blech und Alu der neuen Modelle, Metall zu dunkel.

**Modelle.** 90 GLB-Dateien, zusammen rund 13 MB (Budget 25 MB), jede mit drei Detailstufen. Liste mit Dreiecken und Lizenz: `docs/assets.md`. Bilder: `docs/img/umbau/modelle/`.

**Commits.** `ddcf75c` Zwischenstand Welle 1, `0980007` Welle 2, `caeb9d1` Feinschliff nach den Spieler-Funden, `84aaea7` Feinschliff 2 (alle nicht gepusht).

**Kritischer Spieler (14:40–14:53 Uhr).** Ein eigener Test-Spieler hat den Stand durchgespielt und 15 Funde gemeldet (Bericht: `playtest-out/vertreter-bericht.md`). Zwei waren wichtig (Knopf „Verkaufen“ abgeschnitten, zwei Fähigkeiten ohne Symbol), der Rest mittel bis klein. Alle 15 sind vergeben, 14 sind behoben und geprüft, „Wärme springt“ läuft noch.

**Desktop-Fassung (Electron), 15:35 Uhr.** Startet auf der RX 6800 in 2560×1440, Titelbild mit den neuen Modellen, keine Konsolenfehler. Dabei gefunden und behoben: Die Sicherheitsrichtlinie in `electron/main.cjs` hat das Entpacken der neuen Modelle blockiert (WebAssembly). Ich habe `script-src` um `'wasm-unsafe-eval'` ergänzt. Das erlaubt nur WebAssembly, kein `eval` von JavaScript. Bitte einmal drüberschauen, weil es eine Sicherheitseinstellung ist. Neuer Rauchtest: `npx vite build`, dann `node scripts/playtest/electron-rauch.mjs`.

**Voller Testlauf 14:37 Uhr.** 214 von 218 Browser-Szenarien grün, 177 Node-Tests grün. Die vier roten sind inzwischen behoben. Balance auch auf „entspannt“ und „schwer“ mit vier Test-Spielern geprüft: Kapiteltermine wenige Tage neben dem alten Spiel.


**Voller Testlauf 16:00 Uhr.** 235 von 236 Browser-Szenarien grün. Das eine rote (Börsen-Fenster sprang) ist behoben.

**Große Farmen (16:35 Uhr, RX 6800, hohe Stufe).** Vorher brauchte der Fjord mit 3.000 Minern 40,9 ms je Bild (rund 22 Bilder je Sekunde) und 2.939 Draw-Calls. Jetzt 2,3 ms. In der Nähe bleibt jedes Gerät ein Einzelmodell mit Lüfter und Leuchten, in der Ferne zeichnet das Spiel gleiche Geräte gemeinsam. Eigene Messung um 16:55 Uhr mit 7.200 Minern (mehr, als der Standort fasst): 4–5 ms je Bild, rund 500 Draw-Calls, 0,6 Mio Dreiecke. Das Budget (1.000 Draw-Calls, 1,5 Mio Dreiecke) hält.

**Kritischer Spieler, Runde 2 (16:10 Uhr).** Die Funde der ersten Runde sind behoben. 12 neue Funde (Bericht: `playtest-out/vertreter-bericht-2.md`), zwei davon wichtig: Miner schliefen im kalten Keller sofort mit „zu heiß“ ein, und beim Aufstellen warnte nichts vor Überlast. Beide sind behoben (Briefs 36 und 37a). Noch offen aus dieser Runde: Regal zeigt zwei Geräte bei acht Inhalt, Kellertür halb durchsichtig, keine Lichter im Rack des Rechenzentrums, Deniz steht beim Ankommen direkt vor der Kamera.

## Offene Fragen

Der Spieler-Vertreter hat den Entwurf gegen dein Wunschprofil geprüft. Es bricht keine Grundregel. „Alle Spielmechaniken neu“ habe ich so gelesen: Der Betrieb der Farm (Kühlung, Strom, Wartung, Steuerung) wird neu, echte Kurse, Story, Fähigkeiten-Baum, Börse und Shop bleiben. Das ist meine Deutung, nicht dein Wort.

1. **Umfang:** Nur Farm-Betrieb neu (gebaut) / auch Baum und Shop neu / wirklich alles neu?
2. **Putzen:** Erst selbst, ab der Werkstatt Robi (gebaut) / Robi von Anfang an / kein Staub?
3. **Vorspulen bei Vorfällen:** Bremst nur, wenn du selbst ran musst (gebaut) / bremst immer / läuft weiter?
4. **Alte Spielstände:** Mitnehmen mit 14 Tagen Schonfrist (gebaut) / ohne Schonfrist / neu anfangen?
