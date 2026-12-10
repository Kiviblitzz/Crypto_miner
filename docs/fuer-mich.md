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
| `bpy` 5.3.1 (Blender als Python-Modul) | PyPI, Blender Foundation | Installation läuft, liegt in `tools/blender/.venv` (nicht im Git) |
| Python 3.13 | uv | für `bpy` |
| Blender-MCP: `mcp-for-blender` 2.5.2 | PyPI (Repo ahujasid/blender-mcp) | wird nach Blender eingerichtet |

**Warum `mcp-for-blender`?** Es ist die meistgenutzte Variante (38.000 Sterne, 27 offene Issues), die letzte Version ist vom 8.12.2026, und sie kommt von PyPI. Die offizielle Blender-Lab-Variante konnte ich nicht prüfen, die Seite `projects.blender.org` hat Abrufe abgelehnt (403). Die Telemetrie von `mcp-for-blender` schalte ich in der Konfiguration ab (`DISABLE_TELEMETRY=true`).

## Offene Fragen

Der Spieler-Vertreter hat den Entwurf gegen dein Wunschprofil geprüft. Es bricht keine Grundregel. „Alle Spielmechaniken neu“ habe ich so gelesen: Der Betrieb der Farm (Kühlung, Strom, Wartung, Steuerung) wird neu, echte Kurse, Story, Fähigkeiten-Baum, Börse und Shop bleiben. Das ist meine Deutung, nicht dein Wort.

1. **Umfang:** Nur Farm-Betrieb neu (gebaut) / auch Baum und Shop neu / wirklich alles neu?
2. **Putzen:** Erst selbst, ab der Werkstatt Robi (gebaut) / Robi von Anfang an / kein Staub?
3. **Vorspulen bei Vorfällen:** Bremst nur, wenn du selbst ran musst (gebaut) / bremst immer / läuft weiter?
4. **Alte Spielstände:** Mitnehmen mit 14 Tagen Schonfrist (gebaut) / ohne Schonfrist / neu anfangen?
