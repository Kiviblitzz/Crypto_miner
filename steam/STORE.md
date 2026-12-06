# Steam-Store-Seite HASHWERK (Vorlage zum Eintragen)

Stand 06.12.2026 · Vollversion **1.0** (kein Early Access) · Preis **9,99 €**.
Alles hier ist zum Kopieren in Steamworks gedacht. Jede Zahl ist im Code nachgeprüft (Belege unten). Eingetragen wird nichts automatisch.

## Eckdaten

| Feld | Wert |
|---|---|
| Name | HASHWERK |
| Art | Vollversion 1.0, Einzelspieler |
| Preis | 9,99 € (in Steamworks den Basispreis in US-Dollar wählen, z. B. 9,99 $, dann die von Steam vorgeschlagenen Regionalpreise prüfen: Euro-Preis muss 9,99 € sein) |
| Plattform | Windows 10/11, 64 Bit |
| Steuerung | Maus und Tastatur (kein Controller) |
| Internet | nicht nötig, spielt offline |
| Erfolge | 38 Steam-Erfolge (`steam/achievements.json`) |
| Hinweis | Spiel, keine Anlageberatung. Alle Namen, Firmen und Geräte sind erfunden. Keine echten Kryptowährungen, keine Blockchain, keine NFTs, kein Echtgeld. |

## Kurzbeschreibung (höchstens 300 Zeichen)

**DE** (255 Zeichen)
> Oktober 2010. Eine Einzimmerbude, ein Umschlag von Papa und deine alten PC-Teile im Keller. Bau Rigs von Hand, zahl Miete und Strom vom Mining und wachs mit echten Bitcoin-Kursen bis zur Fjordhalle in Norwegen. Ego-Perspektive, 16 Jahre Krypto-Geschichte.

**EN** (257 characters)
> October 2010. A one-room flat, an envelope from Dad and your old PC parts in the cellar. Build rigs by hand, pay rent and power from mining and grow on real Bitcoin prices all the way to a hall on a Norwegian fjord. First person, 16 years of crypto history.

## Über dieses Spiel

**DE**

Du startest mit 300 Dollar, einem alten PC und viel zu wenig Platz. Schraub dir Rigs zusammen, verkauf die Coins im richtigen Moment und zieh um, wenn die Sicherung zum dritten Mal fliegt. Vom Kinderzimmer-Mining bis zum Rechenzentrum – und am Ende vielleicht die erste Milliarde.

- **Echte Kurse.** Bitcoin-Kurs und Netz-Hashrate Tag für Tag, ab Oktober 2010. Halvings, Pleiten und Booms kommen, wann sie kamen.
- **Selbst schrauben.** Mainboard, Prozessor, Netzteil, Grafikkarten – bis zu 12 Karten auf einem Rahmen. Später ASICs, Regale, Racks und ganze Container.
- **Sechs Standorte.** Einzimmerwohnung, Hobbykeller, Werkstatt, Lagerhalle, Rechenzentrum in Frankfurt, Fjordhalle in Norwegen. Du gehst selbst durch jeden Raum.
- **Strom und Hitze.** Die Sicherung fliegt, der Sommer heizt, jeden Monat kommt die Rechnung.
- **Fähigkeiten-Baum.** Über 30 Handgriffe zum Lernen, dazu vier Mini-Spiele: Löten, Fehlersuche, Netzteil-Mod und Hashboard-Reparatur.
- **Börse.** Neun Coins von Bitcoin bis Kaspa, Limit-Orders, Cold-Wallet.
- **Familie und Konkurrenz.** Papa, Mama, Opa und dein Kumpel Deniz – und MONOLITH, die dir alles abkaufen wollen.
- **Nach der Milliarde.** Freies Spiel mit eigenen Zielen.

Drei Schwierigkeitsgrade, mehrere Speicherplätze mit Autosave, frei belegbare Tasten.

**EN**

You start with 300 dollars, an old PC and far too little space. Build rigs, sell your coins at the right moment and move out when the fuse blows for the third time. From bedroom mining to a data centre – and maybe, in the end, your first billion.

- **Real prices.** Bitcoin price and network hashrate day by day, starting October 2010. Halvings, crashes and booms arrive when they really did.
- **Build it yourself.** Motherboard, CPU, PSU, graphics cards – up to 12 cards on one frame. Later ASICs, shelves, racks and whole containers.
- **Six sites.** One-room flat, hobby cellar, workshop, warehouse, data centre in Frankfurt, fjord hall in Norway. You walk through every room yourself.
- **Power and heat.** The fuse trips, summer heats up, the bill arrives every month.
- **Skill tree.** More than 30 skills to learn, plus four mini-games: soldering, troubleshooting, PSU mod and hashboard repair.
- **Exchange.** Nine coins from Bitcoin to Kaspa, limit orders, cold wallet.
- **Family and rivals.** Dad, Mum, Grandpa and your buddy Deniz – and MONOLITH, who want to buy you out.
- **After the billion.** Free play with goals of your own.

Three difficulty levels, several save slots with autosave, fully rebindable keys.

## Sprachen

Zum Start geplant. **Erst ankreuzen, wenn die Übersetzung im Build steckt** – im Moment sind die Wörterbücher in `src/i18n/` noch leer, das Spiel ist nur deutsch. Es gibt keine Sprachausgabe.

| Sprache | Oberfläche | Vollständige Audio | Untertitel |
|---|:-:|:-:|:-:|
| Deutsch | ✓ | – | ✓ |
| Englisch | ✓ | – | ✓ |
| Französisch | ✓ | – | ✓ |
| Niederländisch | ✓ | – | ✓ |
| Chinesisch (vereinfacht) | ✓ | – | ✓ |
| Russisch | ✓ | – | ✓ |
| Spanisch (Spanien) | ✓ | – | ✓ |
| Portugiesisch (Brasilien) | ✓ | – | ✓ |

„Untertitel“ wie gewünscht angekreuzt; gesprochene Dialoge gibt es nicht, alle Texte (Briefe, Handy, Gespräche) laufen über die Oberfläche.

## Systemanforderungen

Grundlage: Electron 45 (läuft ab Windows 10, 64 Bit) und Three.js r170 mit WebGL 2 (unter Windows über DirectX 11). Grafikstufen Niedrig/Mittel/Hoch, „Auto“ schaltet bei Ruckeln selbst herunter. Die Werte sind **geschätzt, nicht auf echter Hardware gemessen** – vor dem Release einmal auf einem älteren Büro-Laptop (Stufe Niedrig) und einem Spiele-PC (Stufe Hoch) prüfen.

| | Mindestens | Empfohlen |
|---|---|---|
| Betriebssystem | Windows 10, 64 Bit | Windows 10/11, 64 Bit |
| Prozessor | Zweikerner ab 2 GHz (z. B. Intel Core i3 der 6. Generation) | Vierkerner (z. B. Intel Core i5 der 8. Generation, AMD Ryzen 5 2600) |
| Arbeitsspeicher | 4 GB RAM | 8 GB RAM |
| Grafik | Onboard-Grafik mit WebGL 2 und aktuellem Treiber (z. B. Intel HD Graphics 520), Stufe Niedrig | NVIDIA GeForce GTX 1050, AMD Radeon RX 560 oder Intel Iris Xe |
| DirectX | Version 11 | Version 11 |
| Speicherplatz | 500 MB verfügbar | 500 MB verfügbar |
| Anmerkung | Bildschirm ab 1280 × 720 | 1920 × 1080 |

**EN**

| | Minimum | Recommended |
|---|---|---|
| OS | Windows 10, 64-bit | Windows 10/11, 64-bit |
| Processor | Dual core, 2 GHz (e.g. Intel Core i3 6th gen) | Quad core (e.g. Intel Core i5 8th gen, AMD Ryzen 5 2600) |
| Memory | 4 GB RAM | 8 GB RAM |
| Graphics | Integrated graphics with WebGL 2 and current drivers (e.g. Intel HD Graphics 520), Low preset | NVIDIA GeForce GTX 1050, AMD Radeon RX 560 or Intel Iris Xe |
| DirectX | Version 11 | Version 11 |
| Storage | 500 MB available space | 500 MB available space |
| Additional notes | Display 1280 × 720 or higher | 1920 × 1080 |

## Tags

Reihenfolge = Gewicht (die ersten zählen am meisten). Steamworks bietet beim Eintragen nur gültige Tags an.

1. Simulation · 2. Management · 3. Economy · 4. Capitalism · 5. Resource Management · 6. Building · 7. First-Person · 8. Singleplayer · 9. Strategy · 10. Casual · 11. Indie · 12. 3D · 13. Stylized · 14. Colorful · 15. Sandbox · 16. Time Management · 17. Relaxing · 18. Life Sim · 19. Automation · 20. Crafting

Per Websuche bestätigt (Tag-Seiten bei Steam bzw. SteamDB): Simulation, Management, Economy, Building, Capitalism, Resource Management. Die übrigen stammen aus Steams Tag-Liste; beim Eintragen kurz prüfen, ob sie angeboten werden. store.steampowered.com und partner.steamgames.com waren von hier aus nicht erreichbar.

## Bilder

Alle Dateien erzeugt `node scripts/steam/assets.mjs` aus Spielszenen (keine fremden Grafiken, keine generierte Kunst). Auf den Capsules stehen nur Spielbild und Name, ohne Preis, Wertungen oder Werbesprüche.

| Steamworks-Feld | Datei |
|---|---|
| Screenshots (1920 × 1080, mindestens 5) | `steam/assets/screenshots/de/01-bude.jpg` … `08-inspektor.jpg` |
| Header Capsule (920 × 430) | `steam/assets/capsules/header_capsule_920x430.png` |
| Small Capsule (462 × 174) | `steam/assets/capsules/small_capsule_462x174.png` |
| Main Capsule (1232 × 706) | `steam/assets/capsules/main_capsule_1232x706.png` |
| Vertical Capsule (748 × 896) | `steam/assets/capsules/vertical_capsule_748x896.png` |
| Library Capsule (600 × 900) | `steam/assets/library/library_capsule_600x900.png` |
| Library Header (920 × 430) | `steam/assets/library/library_header_920x430.png` |
| Library Hero (3840 × 1240, ohne Schrift) | `steam/assets/library/library_hero_3840x1240.jpg` |
| Library Logo (1280 × 720, transparent) | `steam/assets/library/library_logo_1280x720.png` |
| Seitenhintergrund (1438 × 810) | `steam/assets/page_background_1438x810.jpg` |
| Community-Icon (184 × 184) | `steam/assets/icons/community_icon_184x184.jpg` |
| Client-Icon (32 × 32) | `steam/assets/icons/client_icon_32x32.ico` (und `.png`) |
| Verknüpfungs-Icon (256 × 256) | `steam/assets/icons/shortcut_icon.ico` (16/32/48/256) |
| Erfolgs-Symbole (256 × 256, farbig + grau) | `steam/assets/achievements/<id>.png`, `<id>_gray.png` |

Englische Screenshots: `node scripts/steam/assets.mjs --lang en --skip-compose`, sobald die Übersetzung im Spiel ist (bis dahin wären sie deutsch).

## Inhaltsbeschreibung (Content Survey)

- Keine Gewalt, kein Sex, keine Schimpfwörter.
- Handel mit erfundenen Coin-Beständen nur mit Spielgeld; kein Echtgeld, keine Käufe im Spiel, keine Glücksspiel-Mechanik.
- Keine Blockchain, keine echten Kryptowährungen, keine NFTs (Steam lehnt Spiele ab, die echte Kryptowährungen ausgeben oder handeln lassen – das tut HASHWERK nicht; im Review-Formular ruhig so hinschreiben).
- KI-Frage ehrlich beantworten: Code und Texte sind mit KI-Unterstützung entstanden; Grafik, Ton und Musik erzeugt das Spiel selbst per Code.

## Belege im Code

| Aussage | Wo |
|---|---|
| Start Oktober 2010, 300 $ | `START_DAY = '2010-10-01'` in `src/data/world.js`; `cash: 300` in `src/sim/game.js` (newGame) |
| Umschlag von Papa, Teile im Keller | `LETTERS` in `src/data/world.js` |
| Echte Bitcoin-Tageswerte | `src/data/btc_daily.js` (ab 18.07.2010; Quellen in `CREDITS.md`) |
| 16 Jahre | Spielzeit 2010 bis 2026 (`src/data/history.js` reicht bis November 2026) |
| bis zu 12 Karten | `frame12` „Stahl-Rahmen 12×“, `maxGpu: 12` in `src/data/hardware.js` |
| ASICs, Regale, Racks, Container | `PLACEABLES` in `src/data/hardware.js` (`shelf`, `rack`, `container`, Geräte `s1` … `s21pro`) |
| sechs Standorte, Frankfurt, Norwegen | `FACILITIES` in `src/data/world.js` (`rz`: Frankfurt-Ost, `fjord`: Sogn) |
| Sicherung, Hitze, Rechnung | Strom-Stufen `power`, `stats.trips`, `stats.tmax`, Erfolg „Opa hatte recht“ |
| über 30 Fähigkeiten, 4 Mini-Spiele | `SKILLS` in `src/data/skills.js`: 32 spielbar (`play`, ohne `soon`), Mini-Spiele Löten, Fehlersuche, Netzteil-Mod, Hashboard-Reparatur |
| neun Coins, Limit-Orders, Cold-Wallet | `COINS` in `src/data/coins.js` (BTC … KAS); Fähigkeiten `limit`, `cold` |
| MONOLITH will kaufen | Erfolg `notforsale` („Krals Übernahmeangebot abgelehnt“), `goliath` |
| freies Spiel nach der Milliarde | `ENDLESS_GOALS` in `src/data/endless.js` (12 Ziele), Ziel `bn1` |
| drei Schwierigkeitsgrade | `DIFFICULTY` in `src/data/world.js` (Entspannt, Normal, Schwer) |
| 38 Erfolge | `src/data/achievements.js` ohne `legacy` → `steam/achievements.json` |
| kein Controller | kein Gamepad-Code in `src/` |
