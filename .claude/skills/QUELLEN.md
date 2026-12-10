# Herkunft der Skills in diesem Ordner

Übernommen am 05.12.2026. Vor der Übernahme vollständig gelesen: keine versteckten Anweisungen, keine Telemetrie, keine Netzwerk-Zugriffe außer Doku-Links.
Lizenztexte liegen in jedem Skill-Ordner (`LICENSE.txt`, bei Apache-2.0 zusätzlich `NOTICE.txt`).

| Skill(s) | Quelle | Stand | Lizenz | Änderungen |
|---|---|---|---|---|
| `threejs-animation`, `-asset-pipeline`, `-fundamentals`, `-geometry`, `-interaction`, `-lighting`, `-loaders`, `-materials`, `-performance`, `-postprocessing`, `-shaders`, `-textures` | github.com/CloudAI-X/threejs-skills | 0e18186 (19.10.2026) | MIT | keine. Achtung: geschrieben für three.js r186, HASHWERK nutzt r170 (`three@0.170.0`). |
| `game-feel`, `game-ui-ux`, `save-systems`, `audio-design`, `steam-publish` | github.com/gamedev-skills/awesome-gamedev-agent-skills | 523eb36 (04.12.2026) | Apache-2.0 | keine. Code-Beispiele sind meist Godot/Unity, die Regeln gelten auch für HASHWERK. Querverweise auf nicht übernommene Skills ins Leere sind harmlos. |
| `openai-develop-web-game` | github.com/trailofbits/skills-curated (Original: github.com/openai/skills) | 6d05be4 (14.07.2026) | Apache-2.0 | `SKILL.md`: Abschnitt „In HASHWERK“ ergänzt. `scripts/web_game_playwright_client.js`: beliebige Tastennamen und Schalter `--full-page` (im Kopf der Datei vermerkt). |
| `hashwerk-loop` | eigener Skill für dieses Projekt | – | wie das Projekt | – |
| `hashwerk-spielen` | eigener Skill für dieses Projekt (Fahrer `scripts/playtest/drive.mjs`) | – | wie das Projekt | – |

Bewusst **nicht** übernommen:
- `input-systems`, `performance-optimization` (awesome-gamedev): fast nur Godot-/Unity-Code; für die Leistung gibt es `threejs-performance`.
- `roblox-simulator-economy`: Roblox-spezifisch; HASHWERK nutzt echte Hardware-Preise und Kurse statt erfundener Kostenkurven.
- `gstack-game` (`balance-review`, `player-experience`, `feel-pass`): schreibt Nutzungsdaten nach `~/.gstack`, setzt die eigene Werkzeugkette voraus und hält bei Unklarheiten zum Nachfragen an. Das würde den Loop blockieren. Die Spielersicht deckt der Agent `spieler-vertreter` ab.
- `threejs-react-three-fiber`: HASHWERK nutzt kein React.
- Allgemeine Web-Test-Skills und der Playwright-MCP-Server: Sie kennen weder das stehende Spiel im Schritt-Modus noch die Spielwelt, und der MCP-Server bringt eine andere Playwright-Version als der vorhandene Browser mit. Dafür gibt es `hashwerk-spielen`.

Neue Skills holt sich der Loop selbst (Grundregel 7 in `hashwerk-loop`) und trägt sie hier ein.
