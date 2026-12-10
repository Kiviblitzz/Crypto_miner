# HASHWERK 2.0 – Art Direction

Stand 10.12.2026. Gilt für Rendering, Materialien, Modelle, HUD und Ton auf dem Branch `umbau`.

## 1. Stil: Bastler-Realismus

Semi-realistisch. Die Welt sieht aus wie ein echter Hobbykeller, den jemand fotografiert hat, der gutes Licht mag: glaubwürdige Materialien und Proportionen, leicht aufgeräumt und etwas wärmer als die Wirklichkeit. Kein Fotorealismus, kein Comic.

Drei Regeln:
1. **Material vor Farbe.** Man erkennt Blech, Kunststoff, Holz und Beton an Glanz und Oberfläche, nicht an der Farbe.
2. **Licht erzählt.** Jede Lichtquelle ist ein Ding in der Welt (Fenster, Lampe, LED, Monitor). Kein Licht ohne Lampe.
3. **Gebrauchsspuren.** Kanten sind gefast, Flächen haben Kratzer, Staub und Fingerabdrücke in der Rauheit. Nichts ist fabrikneu außer neuer Hardware.

## 2. Farbpalette

| Rolle | Farbe | Einsatz |
|---|---|---|
| Warmes Kunstlicht | `#FFC98A` (2.700–3.000 K) | Wohnung, Keller, Werkstatt |
| Kaltes Arbeitslicht | `#DCEBFF` (5.000–6.000 K) | Halle, RZ, Fjord |
| Tageslicht | `#FFF1DC`, Dämmerung `#FF9E5E` | Fenster, Tore |
| Nacht | `#7F9BD9` (Mond), sehr dunkel | außen |
| Akzent Orange | `#FF8A1F` | HASHWERK-Marke, Ziele, wichtige Knöpfe |
| Status Grün / Gelb / Rot | `#3DDC84` / `#FFC53D` / `#FF4D4F` | LEDs, HUD, Alarme |
| Hitze | Blau `#2B6CFF` → Gelb → Rot `#FF3B1F` | Wärmebild |
| Neutrale | Beton `#8C8F92`, Stahl `#5E6670`, Holz `#8A5A33`, Putz `#E6DFD0` | Räume |

Sättigung: Räume gedeckt (höchstens 45 %), nur LEDs, Bildschirme und Akzente dürfen leuchten. Je Standort eine eigene Stimmung (Abschnitt 3).

## 3. Lichtstimmung je Standort

| Standort | Stimmung | Schlüssel |
|---|---|---|
| Wohnung | gemütlich, eng, Abendlicht | Schreibtischlampe, Lichterkette, Monitor, Fenster |
| Keller | kühl, feucht, eine nackte Birne | hartes Schlaglicht, tiefe Schatten, LED-Glimmen |
| Werkstatt | warm, staubig | Leuchtstoffröhren, Lichtbahnen vom Rolltor |
| Halle | groß, sachlich | Hallenstrahler mit Lichtkegeln, Tageslicht durch Oberlichter |
| RZ | kalt, sauber | Lichtbänder, blaue Gangbeleuchtung, LED-Wände |
| Fjord | weit, nordisch | flache Sonne, Nebel, Polarlicht bei Nacht |

Technik:
- Tone Mapping **AgX** (Three.js), Belichtung je Standort und Tageszeit.
- Sonne mit **Kaskaden-Schatten** (3 Kaskaden) in Halle, RZ und Fjord; eine eng gefasste Schattenkarte in kleinen Räumen.
- Je Raum **bis zu zwei Lampen mit Schatten** (Spot oder Punkt, 1024 px), die wichtigsten zuerst.
- Indirektes Licht über **Raum-Umgebungskarten** (einmal je Standort aus der Szene gerendert, PMREM) statt einer generischen Umgebung.
- Lichtbahnen (Fenster, Tor, Hallenstrahler) als günstige Kegel-Geometrie mit Rauschen, dazu Staubpartikel.

## 4. Materialregeln (PBR)

- Alles ist `MeshStandardMaterial` oder `MeshPhysicalMaterial` (Glas, Klarlack) mit **Farbe, Normal, Rauheit** (und Metall, wo nötig). AO kommt aus GTAO.
- Texturen bleiben **prozedural** (im Code erzeugt, deterministisch mit festem Startwert), jetzt als Satz aus Farbe + Höhe → Normal + Rauheit. Keine fremden Texturen.
- Texel-Dichte: 512 px je Meter an Dingen in Griffweite, 256 px je Meter an Wänden und Böden, Kacheln ohne sichtbare Wiederholung (zwei überlagerte Maßstäbe).
- Rauheit nie glatt 0 oder 1: Kunststoff 0,45–0,7, lackiertes Blech 0,3–0,5, blankes Alu 0,25–0,4, Beton 0,8–0,95.
- Metall ist entweder 0 oder 1, dazwischen nur an Übergängen (Rost, Lackabrieb).
- Leuchtendes (LED, Bildschirm, Neon) hat `emissive` in echten Verhältnissen: LEDs 2–4, Monitor 1, Neon 3. Bloom greift erst ab Helligkeit 1.
- Staub: Geräte bekommen einen Staubwert (0–1), der Rauheit anhebt und die Farbe Richtung `#B8B0A2` mischt.

## 5. Maßstab

- 1 Einheit = 1 Meter. Augenhöhe 1,62 m, Türen 2,0 × 0,9 m, Tischhöhe 0,74 m, Steckdose 0,3 m, Lichtschalter 1,05 m.
- Hardware in echten Maßen: ATX-Tower 0,45 × 0,2 × 0,45 m, Grafikkarte 0,27 × 0,11 × 0,04 m, 120-mm-Lüfter, 19-Zoll-Rack 0,6 × 1,0 × 2,0 m, 20-Fuß-Container 6,06 × 2,44 × 2,59 m.
- Kanten: Fase 1–3 mm an Hardware, 5–10 mm an Möbeln. Keine messerscharfen Kanten.

## 6. Modelle aus Blender

- Gebaut mit Python-Skripten in `tools/blender/` (ohne Fenster), Export als GLB nach `src/assets/models/`.
- Ein Modell = ein Skript. Das Skript ist die Quelle, das GLB das Ergebnis; beide liegen im Git.
- Materialien im GLB tragen **Namen aus der Material-Bibliothek** (z. B. `blech_schwarz`, `alu`, `kunststoff_grau`, `led_gruen`). Die Engine ersetzt sie beim Laden durch die geteilten PBR-Materialien. So bleiben GLBs klein und der Stil einheitlich.
- Knoten mit festen Namen: `spin_*` dreht sich (Lüfter), `led_*` blinkt, `slot_*` markiert Einbauplätze, `lod1`/`lod2` sind die Fernstufen.
- Figuren (Papa, Opa, Deniz, Spieler-Hände): Skelett mit den Clips `idle`, `walk`, `work`, `wave`.
- Lizenz: alles selbst erstellt. Jede Datei steht in `docs/assets.md`.

## 7. Nachbearbeitung

Reihenfolge: Szene → GTAO → Auswahl-Kontur → Hände → Bloom → Tone Mapping (AgX) → Farbstimmung je Standort → Vignette, feines Korn, leichte chromatische Aberration am Rand → SMAA.

- Bloom dezent (Stärke 0,35, Schwelle 1,0).
- Tiefenunschärfe nur in Kamerafahrten (Hinsetzen, Nahansicht).
- Der **3D-Monitor ist ausgenommen**: Sein Bild muss dieselben Farben haben wie der Browser im Sitzen (Wunschprofil Paket 22). Kein Bloom, keine Farbstimmung auf der Bildschirmfläche.
- Alle Stufen haben Farbstimmung und Vignette, auch „niedrig“.
- Auf „Ultra“ spiegeln Laminat, RZ-Fliesen und versiegelter Beton die Lichtquellen und vereinfachte Geräte der Szene. Ein gemeinsames Bild in halber Breite und Höhe reicht je Standort. Die Rauheit bestimmt die Unschärfe. Hände, Monitorinhalt und HUD kommen in dieser Aufnahme nicht vor.
- „Ultra“ tastet die Geometrie vor GTAO mehrfach ab, wenn der Treiber passende Farb- und Tiefenpuffer unterstützt. Die Farbstimmung schärft Weltpixel leicht und kontrastbegrenzt nach. Die Alpha-Maske aus `protectScreen` schützt den 3D-Monitor auch vor additivem Geräteschein.
- Heiße Abluft darf auf „Ultra“ den Hintergrund unmittelbar am Auslass um höchstens 1,25 Bildpunkte versetzen. Hände, Monitor, Wärmebild und HUD bleiben lesbar.
- Wandfüße, Laufwege und Träger tragen ab „mittel“ Gebrauchsspuren. „Mittel“ und „hoch“ lesen dafür vorberechnete PBR-Karten, „Ultra“ berechnet die Variation in Raumkoordinaten. In Keller, Halle und Fjord nimmt dort der Dunst mit der Entfernung zu. Tageslichtstrahlen richten sich nach dem Sonnenstand. Im RZ bleiben die Lichtkegel der Lampen an den beleuchteten Flächen sichtbar.

## 8. HUD und Ton

- HUD: dunkles Glas (`rgba(18,20,24,0.72)`, Unschärfe 12 px), 12 px Radius, eine Akzentfarbe (Orange). Schrift Fredoka für Zahlen und Titel, Nunito für Text. Höchstens eine Zeile je Hinweis.
- Alarme: eine Zeile oben Mitte mit Symbol, Ort und Handgriff. Rot nur für „jetzt handeln“.
- Ton: weiter 100 % Synthese. Neu: Positions-Ton (Geräte summen dort, wo sie stehen), Raumhall je Standort, eigene Klänge für Schalter, Druckluft, schleifenden Lüfter, Alarm.

## 9. Performance-Budget

Zielgerät „hoch“: GTX 1060 / RX 580 bei 1080p. Zielgerät „niedrig“: integrierte Grafik (Iris Xe) bei 1080p mit Skalierung 0,7.

Für **„Ultra“ gelten 2560 × 1440 auf der Radeon RX 6800 und mindestens 60 fps**. Das gilt auch für die volle Halle bei Nacht und 3.000 laufende S19 im Fjord. Der Richtwert von höchstens 12 ms je Bild lässt Reserve bis zum nächsten Bildwechsel. Automatisch startet auf erkannten starken Karten mit „Ultra“. Zwei Messfenster von je drei Sekunden unter 59,5 fps schalten auf „hoch“. Ein absichtlich niedrigeres Bildratenlimit wird berücksichtigt.

„Ultra“ nutzt in großen Standorten drei Sonnenkarten mit 4096 × 4096 und bis zu vier kameranahe Lampenkarten mit 2048 × 2048 Texeln. Im laufenden Betrieb werden reguläre Kartenaktualisierungen über die Bilder verteilt. Die Bodenspiegelung zeichnet höchstens vier Gruppen. Der Geräteschein nutzt eine gemeinsame Instanzzeichnung und vier vorhandene Lichtplätze für Nachbarn.

Der Messlauf erfasst nach dem Aufwärmen je 180 Bilder und schreibt Median und 95. Perzentil als ℹ-Zeilen. Mit gültigen WebGL-Zeitabfragen meldet er die GPU-Zeit und zusätzlich den tatsächlichen Bildabstand. Sonst zählt der Bildabstand bei aufgehobener Begrenzung. Ein Median über 16,6 ms färbt das Szenario rot.

```powershell
$env:PLAYTEST_GPU = '1'
node scripts/playtest/playtest.mjs --only tech-fps-ultra --out playtest-out/ultra
```

| Größe | hoch | mittel | niedrig |
|---|---|---|---|
| Bildrate | 60 fps | 60 fps | 30 fps |
| Draw-Calls (volles RZ) | ≤ 1.000 | ≤ 800 | ≤ 600 |
| Dreiecke im Bild | ≤ 1,5 Mio. | ≤ 900.000 | ≤ 400.000 |
| Schattenkarten | 3 Kaskaden à 2048 + 2 Lampen à 1024 | 2 Kaskaden à 1024 + 1 Lampe à 512 | keine |
| Nachbearbeitung | alles | ohne GTAO, Bloom halbe Auflösung | nur Farbstimmung und Vignette |
| Texturen | bis 1024 px, Helden-Objekte 2048 px | bis 1024 px | bis 512 px |
| Texturspeicher | ≤ 512 MB | ≤ 256 MB | ≤ 128 MB |

Weitere Grenzen:
- GLB je Modell ≤ 400 kB (Figuren ≤ 1,5 MB), alle Modelle zusammen ≤ 25 MB.
- Dreiecke je Modell: Hardware in der Hand ≤ 15.000, Gerät LOD0 ≤ 20.000, LOD1 ≤ 4.000, LOD2 ≤ 600, Möbel ≤ 8.000, Figur ≤ 25.000.
- Standortwechsel ohne Ruckler über 50 ms, Ladezeit bis zum Titel ≤ 5 s.
- Auf dem Entwicklungsrechner (RX 6800) gilt für die bisherigen Referenzszenen auf „hoch“ das Ziel von über 120 fps.

Für den Fjord mit laufenden S19 in Reihen gelten auf der RX 6800 bei 1366 × 768 und Stufe „hoch“ diese Grenzen. Die Kamera steht am Eingang. Draw-Calls und Dreiecke zählen für das teuerste vollständige Bild einschließlich Schatten, Händen und Nachbearbeitung.

| Geräte | Draw-Calls | Dreiecke | Mittlere Zeit in `world.renderFrame()` |
|---:|---:|---:|---:|
| 3.000 | ≤ 600 | ≤ 1,5 Mio. | ≤ 12 ms |
| 7.200 | ≤ 900 | ≤ 1,5 Mio. | ≤ 16 ms |

Der Aufbau von 3.000 Geräten verteilt sich auf Bilder mit höchstens 50 ms Aufbauzeit je Bild. Das Szenario `tech-grossfarm` misst 30 Bilder bei 3.000 Geräten. Der Node-Test `test/instanzen.test.mjs` zählt den Farbpass der Geräte für alle vier Farmgrößen.

Ab 257 Geräten werden mindestens acht Geräte gleicher Bauform und Bestückung in 8 × 8 m großen Feldern gemeinsam gezeichnet. In Griffweite bleiben die bewegten Originalmodelle und ihre Schatten. Beim Entfernen folgen die mittlere Modellstufe und dann verdichtete Fernstufen mit einer Statusleuchte je Gerät. Für den Rückweg gelten versetzte Schaltschwellen. Dünne Anschlusskabel und Abluftpfeile werden in der Nähe gezeichnet.

Gemessen wird nach jeder Etappe: Draw-Calls und Dreiecke über `renderer.info` (Playwright-Szenarien in `scripts/playtest/scenarios-technik.mjs`), Bildrate auf echter Grafikkarte.
