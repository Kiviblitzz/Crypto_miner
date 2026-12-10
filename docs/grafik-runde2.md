# Grafik, Runde 2 – Befund und Bauliste

Stand: Zweig `umbau`, Version 0.59.0, Stufe **Ultra**, echte Grafikkarte (AMD Radeon RX 6800, D3D11).
Angesehen über `scripts/playtest/drive.mjs`, Sitzung `gfxad`, 1920×1080 (Bildrate bei 2560×1440 gemessen).
Alle Bilder liegen in `playtest-drive/gfxad/`. Bildnamen unten ohne Ordner.

Abkürzungen, die ich benutzt habe (verfälschen den Spielstand, nicht das Bild): `standort`, `uhr`, Kamera per `js` gesetzt,
Geräte per `game.addObject(...)` erzwungen hingestellt, Sicherungen per `opsGrace` stillgelegt, alle Standorte freigeschaltet.
Die Bilder `065`–`071` sind **Versuche**: dort habe ich zur Laufzeit Lichter, Dunst, Ziegelmaß oder Tonkurve verstellt, um Zielwerte zu finden. Am Code wurde nichts geändert.

---

## 1. Gesamturteil

1. Das Bild ist überall **flach und milchig**: AgX ohne Kontrastkurve plus ein Raumdunst, der in Keller, Halle und Fjord schon nach wenigen Metern beginnt, hebt das Schwarz an und nimmt jeder Szene die Tiefe (`011`, `040`, `070` gegen `071`).
2. **Lampen leuchten, aber beleuchten nichts über sich**: Auf Ultra sind die Raumleuchten nach unten gerichtete Strahler, dazu kommt ein schwaches Himmelslicht mit brauner Bodenfarbe – Decken in Wohnung, Keller und Werkstatt sind deshalb braun bis schwarz, auch direkt neben einer hellen Röhre (`013`, `033`, `025`).
3. Die **Flächen verraten den Baukasten**: Ziegel sind 62 × 22 cm groß, der Putz hat ein grobes Beulenmuster, Böden sind wolkig-unscharf, und kein Raum hat Schmutz, Kanten oder Farbwechsel, an denen das Auge hängen bleibt (`031`, `015`, `049`).
4. Die **Geräte leben aus der Entfernung nicht**: 18 Racks in der Halle sind schwarze Blöcke, LEDs sieht man erst aus zwei Metern, das grüne Bodenleuchten wirkt aufgemalt, und die Stromkabel hängen als schnurgerade schwarze Striche von der Decke und lesen sich wie Darstellungsfehler (`042`, `034`, `062`).
5. Figuren, einige alte Kastenmodelle und die Außenwelt (Fassade, Panorama, Fensterlicht) liegen sichtbar **unter dem Niveau der neuen Blender-Modelle** und ziehen das Gesamtbild herunter (`029`, `012`, `058`, `077`).

Was gut ist und bleiben soll: Sonnenfleck auf dem Wohnungsboden (`002`), Schreibtischlampe nachts (`006`), Morgensonne an der Werkstattwand (`038`), der Rack-Gang bei Nacht (`046`, `053`), die Hallen- und Fjord-Architektur, die neuen Modelle Fahrrad, Waschmaschinen, Rig, ASIC, Standventilator.

### Bildrate (Pflicht: 60 bei 2560×1440)

Der `fps`-Befehl des Treibers ist auf den Bildtakt begrenzt (60,1) und sagt nichts über die Reserve. Ich habe deshalb 90–120 Bilder am Stück gerendert und nach jedem Bild die GPU zum Abschluss gezwungen (`gl.readPixels`), 2560×1440, Ultra, Standorte mit meinen Testgeräten:

| Standort | Median | p95 |
|---|---|---|
| Werkstatt | 12,5–14,5 ms | 20,5 ms |
| RZ | 13,8 ms | 21,8 ms |
| Fjord | 11,2 ms | 15,4 ms |
| Halle | 16,7 ms | 23,6 ms |

Diese Messung ist streng (erzwungenes Warten nach jedem Bild) und liegt deshalb über der echten Bildzeit. Die genannten „etwa 110 Bilder/s“ konnte ich so **nicht bestätigen**; die Halle hat nach dieser Messung kaum Reserve. Folgerung für alle Pakete: nichts einbauen, was pro Bild Fläche kostet (keine neuen Vollbild-Durchgänge, keine neuen Schattenlichter). Jedes Paket misst vorher und nachher mit genau diesem Schnipsel in der Halle und im RZ:

```
js const gl=world.renderer.getContext(),px=new Uint8Array(4),t=[];for(let i=0;i<120;i++){const s=performance.now();world.renderFrame(0.016);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);t.push(performance.now()-s);}t.sort((a,b)=>a-b);return t[60].toFixed(2)+' ms'
```

Erlaubt ist je Paket höchstens +0,5 ms Median in der Halle.

---

## 2. Die wirksamsten Änderungen (nach Wirkung je Aufwand)

Kosten: „0“ heißt nur Zahlen oder Texturen, kein Mehraufwand pro Bild.

### 1 · Dunst zurücknehmen
- **Heute:** Keller, Halle und Fjord liegen unter einem blaugrauen Schleier. In der Halle sind Wände in 15 m Entfernung schon ausgewaschen (`070`, `040`, `042`), der Keller wirkt wie voller Rauch (`011`, `023`).
- **Danach:** Dunst nur als Tiefenstaffelung auf große Entfernung; Schwarz bleibt schwarz.
- **Wo:** `src/world/gfx/lightshafts.js`, `roomFog`, Zeile 110 (`near = { keller:.65, halle:2.6, fjord:5.5 }`); Farbe und Ende in `src/world/world.js` Zeile 526.
- **Zielwerte:** `near` Keller 3,5 · Halle 12 · Fjord 25. Dunstfarbe innen nicht mehr einheitlich `0x9fb8d0`: Keller `0x8f8f8c`, Werkstatt `0x9a938a`, Halle/RZ `0x8fa0b0`. Ende (`far`) unverändert.
- **Versuch:** `071` (Halle, near 30/far 400) – Kontrast da, aber Wände zu hart dunkel; deshalb 12 statt 30. `066` (Keller ohne Dunst).
- **Kosten:** 0.
- **Fertig, wenn:** Halle 12 Uhr, Standpunkt (22 | 14), Blick nach (6 | 4): Firmenschild an der Rückwand ist satt orange lesbar, die Containerwand links ist dunkelblau statt hellgrau.

### 2 · Kontrast und Schwarzpunkt in die Farbkorrektur
- **Heute:** AgX liefert ein weiches, entsättigtes Bild; die Farbkorrektur kennt nur Sättigung, Wärme und Vignette. Alles wirkt wie durch eine Milchglasscheibe (`002`, `031`, `049`).
- **Danach:** Klare Tiefen, etwas kräftigere Farben, Lichter unverändert.
- **Wo:** `src/world/gfx/post.js`, `GradeShader`, nach Zeile 37; neue Spalte `contrast` in `LOOK` (Zeile 4–11); gesetzt wird der Uniform in `src/world/world.js` `renderFrame` (Zeile 2508 ff., dort wo `sat` und `warm` gesetzt werden).
- **Zielwerte:** nach Zeile 37 einfügen: `rgb=max(vec3(0.),(rgb-.015)/.985); rgb=mix(rgb,rgb*rgb*(3.-2.*rgb),contrast);` mit `contrast` kinder 0,30 · keller 0,40 · werkstatt 0,35 · halle 0,40 · rz 0,35 · fjord 0,35. Sättigung: keller 0,85 → 0,95 · rz 0,90 → 0,96 · halle 0,93 → 1,0. Wärme keller −0,045 → −0,02 (der Keller ist heute einfarbig blaugrau).
- **Versuch:** Die Kurve selbst konnte ich nicht live einsetzen (Vermutung für die Zahlen). Als Bildziel dient `068`: gleiche Szene mit ACES-Tonkurve bei 0,72-facher Belichtung. ACES selbst **nicht** übernehmen: `protectScreen` (post.js Zeile 74) ist auf die AgX-Zeile des OutputPass zugeschnitten.
- **Kosten:** 0 (zwei Rechenzeilen im vorhandenen Durchgang).
- **Fertig, wenn:** Werkstatt 12 Uhr, (9,0 | 7,2) → (3 | 2): Bild liegt sichtbar näher an `068` als an `067`; im Histogramm reicht das Schwarz bis unter 8/255 (Schatten unter dem Regal).

### 3 · Decken bekommen Licht
- **Heute:** Decke der Wohnung schlammbraun und dunkler als die Wände (`002`, `009`), Kellerdecke fast schwarz, mittags wie nachts (`013`, `025`), Werkstattdecke schwarz direkt über leuchtenden Röhren (`033`, `037`). Nachts ist der Keller trotz zweier glühender Birnen zu dunkel zum Arbeiten (`025`).
- **Danach:** Um jede Leuchte ein heller Hof an der Decke, der nach außen abfällt; die Decke ist tagsüber die hellste große Fläche eines Wohnraums.
- **Wo:** `src/world/gfx/shadows.js`, `createLamps` (Zeile ~160) und `assignLamps` (Zeile 164–193): Auf Ultra werden Deckenleuchten zu Strahlern mit Winkel 0,88 senkrecht nach unten. Dazu `src/world/world.js` Zeile 205 (Halbkugellicht, Bodenfarbe `0x6b5440`), Zeile 2596 ff. (`hemi.intensity = 0.15 + day*0.3`), Zeile 2628 (Helligkeit der Raumlichter je Bild).
- **Zielwerte:**
  - Je Standort bis zu **3 zusätzliche Punktlichter ohne Schatten** („Deckenhof“) an den drei kameranächsten Deckenleuchten: gleiche Farbe und Reichweite wie die Leuchte, Stärke 1,0 × Leuchtenstärke im Keller, 1,25 × in der Werkstatt, 0,8 × in der Wohnung; Position 0,42 m unter der Decke. Gleiche Tag-/Strom-Skalierung wie die übrigen Raumlichter. Nur für Räume bis 3,6 m Höhe (Wohnung, Keller, Werkstatt); Halle, RZ und Fjord haben helle Decken.
  - Bodenfarbe des Halbkugellichts je Stil statt Braun: Wohnung `0xcbb9a2`, Keller `0x8d8b86`, Werkstatt `0x8a7a6c`, Halle/RZ/Fjord `0x8e98a4`.
  - `hemi.intensity = 0.22 + day*0.38`.
  - Die Sonderlösung `fill` (world.js Zeile 2604, nur Werkstatt in der Dämmerung) kann danach entfallen.
- **Versuch:** `065` Keller 23 Uhr mit zwei Punktlichtern (Stärke 4, Reichweite 7, y 2,08): Raum lesbar, Decke lebt. `067` Werkstatt 12 Uhr mit drei Punktlichtern (Stärke 7, Reichweite 9): Decke und Träger sichtbar.
- **Kosten:** gemessen in der Werkstatt bei 2560×1440: 13,1 ms ohne, 13,0 ms mit drei Punktlichtern – nicht messbar. Achtung: die Lichtzahl darf sich zur Laufzeit nicht ändern (sonst werden alle Materialien neu übersetzt) – also beim Start anlegen und über die Stärke schalten.
- **Fertig, wenn:** Keller 23 Uhr, (6,3 | 4,4) → (1,5 | 0,8): Kessel, Regal und Waschmaschinen sind klar erkennbar wie in `065`; Werkstatt 12 Uhr Blick zur Decke (Bild wie `033`): Betonstruktur und Träger sichtbar.
- **Nebenwirkung:** Sobald die Decke Licht bekommt, sieht man ihr grobes Relief (`065`, `067`). Änderung 5 gehört deshalb zwingend dazu.

### 4 · Ziegel auf echtes Maß
- **Heute:** Ein Ziegel misst etwa 62 × 22 cm, alle gleich sauber orangerot – die Werkstatt wirkt wie aus Spielzeugsteinen (`031`, `032`, `035`).
- **Danach:** Ziegel 25 × 7,5 cm, Steine leicht unterschiedlich, Fuge hellgrau.
- **Wo:** `src/world/rooms.js` Zeile 733, 771, 809 (`TEX.brick([4, 2])`); Muster in `src/world/gfx/pbr.js` Zeile 47 (4 Steine × 8 Lagen je Kachel) und Farbgebung Zeile 72.
- **Zielwerte:** Wiederholung = Wandlänge in m / 1,0 waagrecht, Raumhöhe / 0,6 senkrecht: lange Wand (10 m) `[10, 6]`, kurze Wand (8 m) `[8, 6]`, Nischen entsprechend ihrer Breite. Je Stein eine feste Helligkeitsabweichung ±12 %, etwa jeder zwölfte Stein deutlich dunkler; Fuge `#b9b2a6`. `reliefScale.brick` 0,34 → 0,45 (bei kleinen Steinen braucht die Fuge mehr Tiefe).
- **Versuch:** `067` (Wiederholung 10 × 6 zur Laufzeit gesetzt) – das Maß stimmt sofort.
- **Kosten:** 0. Auf Stufe Ultra bleibt die Kachel bei 1024; Flimmern in der Ferne prüfen (Anisotropie ist gesetzt? Nicht nachgesehen).
- **Fertig, wenn:** Werkstatt, Figur am Werktisch im Bild: auf Kopfhöhe der Figur liegen etwa 24 Ziegellagen zwischen Boden und Scheitel (heute etwa 8).

### 5 · Putz und Beton: Beulen raus, feines Korn rein
- **Heute:** Wände im Keller sehen „gehämmert“ aus, große weiche Beulen von 30–40 cm (`015`, `023`, `029`); in der Wohnung fleckige Orangenhaut an der Decke im Streiflicht (`009`).
- **Danach:** Glatt gestrichene Wand mit feinem Korn, das man erst aus einem Meter sieht.
- **Wo:** `src/world/gfx/pbr.js` Zeile 46 (`plaster`: `0.26 + 0.18*n + 0.38*f*f`) und Zeile 43 (`concrete`); `src/world/materials.js` Zeile 139 (`reliefScale`).
- **Zielwerte:** `plaster`: `0.30 + 0.04*n + 0.30*f*f`. `concrete`: Anteil des groben Rauschens 0,28 → 0,12. `reliefScale`: plaster 0,14 → 0,07 · concrete 0,19 → 0,12.
- **Kosten:** 0.
- **Fertig, wenn:** Keller 12 Uhr, Wand aus 1,5 m im Streiflicht der Birne: keine Beulen größer als eine Hand erkennbar.

### 6 · Racks und Geräte leben auf Entfernung
- **Heute:** 18 Racks mit 216 ASICs stehen in der Halle als schwarze Blöcke; LEDs sieht man erst im Gang (`042`, `045` gegen `043`, `046`). Im RZ wirken 40 Racks winzig und tot (`049`).
- **Danach:** Aus 20 m sieht man an jedem laufenden Rack eine Reihe grüner Punkte und einen Lichtschimmer im Gang.
- **Wo:** `src/world/models.js` (Rack-Bestückung), `src/world/instanzen.js`, `src/world/gfx/lod.js` (ferne Stufe fasst LED-Punkte zusammen, Zeile 4), Blender-Skript `tools/blender/models/rack_19.py`. Diese Stellen habe ich nur überflogen – wo genau die LEDs in der Ferne verloren gehen, ist **Vermutung**.
- **Zielwerte:** LED-Fläche am Gerät mindestens 12 × 12 mm; `emissiveIntensity` der Status-LEDs 3–4 → 6 (liegt dann sicher über der Bloom-Schwelle 1,0); in der fernen Stufe je Rack ein leuchtender Streifen (ein Rechteck, 1,8 m × 15 mm, gleiche Farbe wie die LEDs); je Rackreihe ein grünliches, schattenloses Bodenlicht wie im Gang von `046`.
- **Kosten:** 1 Rechteck je Rack in der fernen Stufe, im Instanz-Stapel – praktisch 0.
- **Fertig, wenn:** Halle 23 Uhr, (22 | 14) → Rackblock: jedes Rack zeigt eine erkennbare grüne LED-Zeile.

### 7 · Stromkabel sehen aus wie Kabel
- **Heute:** In Werkstatt und Halle hängen schnurgerade schwarze Striche von der Decke zu den Geräten, dazu eine dicke schwarze Stange mitten im Raum (`034`, `035`, `038`, `062` bei x≈720). Im Standbild lesen sie sich als Fehler.
- **Danach:** Erkennbare Leitungen: von einer Dose oder Trasse an der Decke, mit leichtem Durchhang und Bogen zum Gerät.
- **Wo:** `src/world/world.js`, `hallCable` (Zeile 1345) und `devCableParts` (Zeile 1391).
- **Zielwerte:** Durchmesser 12–16 mm statt Haarlinie; Farbe Dunkelgrau `0x2b2d30`, Rauheit 0,6 (nicht reines Schwarz); oberes Ende mit Abzweigdose (8 × 8 × 5 cm, Blech hell); die Senkrechte mit 3–5 cm seitlichem Durchhang als Kurve aus 6 Abschnitten. Ob die dicke Stange eine gewollte Steigleitung ist, weiß ich nicht – dann als Kabelkanal mit Schellen ausführen.
- **Kosten:** wenige Hundert Dreiecke.
- **Fertig, wenn:** Werkstatt 12 Uhr, Bild wie `034`: niemand hält die Leitungen für Striche im Bild.

### 8 · Grünes Bodenleuchten und Spiegelflecken
- **Heute:** Unter Geräten liegen grüne Pfützen, auch mittags und teils neben dem Gerät (`034`, `035`, `067`). Auf Hallen- und RZ-Boden schwimmen unscharfe helle Flecken und weiße Rechtecke (`040` bei x≈310/y≈810, `070` bei x≈1340/y≈870, `048`, `049`) – das sind die „wolkigen Wischflecken“.
- **Danach:** Das Geräteleuchten ist nur im Dunkeln deutlich; Spiegelungen sind als Spiegelbild einer Lampe oder LED erkennbar oder gar nicht da.
- **Wo:** `src/world/gfx/device-light.js` Zeile 95–96 (`distance=.76; intensity=.065`); `src/world/gfx/surfaces.js` (`surfaceShader`, Spiegelanteil und Unschärfestufe `1.0+5.2*roughness`); `src/world/gfx/reflection.js`.
- **Zielwerte:** Gerätelicht × (1 − 0,8 × Tageslichtanteil), Reichweite 0,76 → 0,5, Position an der LED-Seite des Geräts. Spiegel: Unschärfe `0.5 + 3.0*roughness`, Spiegelanteil bei Rauheit über 0,5 auf null. Ursache der Flecken ist **Vermutung** (unscharfe Spiegelung der Oberlichter und Leuchten); im Zweifel Spiegelstärke im RZ halbieren.
- **Kosten:** 0 oder negativ.
- **Fertig, wenn:** RZ 12 Uhr leer, (34 | 22) → Raummitte: keine hellen Wolken ohne erkennbare Lichtquelle darüber.

### 9 · Fenster: nicht ausgebrannt, nachts bewohnt
- **Heute:** Wohnungsfenster mittags weiß, um 18:30 immer noch weiß ohne Abendfarbe (`002`, `009`); aus der Nähe ein milchiger Schleier vor der Fassade (`076`); nachts ist die Fassade gegenüber einheitlich dunkel, kein einziges erleuchtetes Fenster (`077`, `006`). Kellerfenster: weißer Fleck mit Lichthof, dahinter nur ein weißes Rechteck (`011`, `012`). Werkstatt- und Hallenfenster ebenso ausgebrannt (`031`, `070`).
- **Danach:** Mittags sieht man aus drei Metern die Fassade durch das Fenster; abends ist das Fensterlicht orange; nachts leuchtet etwa jedes dritte Fenster gegenüber warm.
- **Wo:** `src/world/world.js` Zeile 2595–2597 (Nachtfarbe Fassade, Fensterglas) und Zeile 2613 (`winK`); `src/world/rooms.js` Zeile 550 (Vorhang `curtainOld`, Deckkraft 0,9), Zeile 556 (Fensterlicht Wohnung, Stärke 21), Zeile 663 und 687 (Kellerlichtschacht), Zeile 748 und 859; `src/world/house.js` `buildHof` (Zeile 552–575, `nightMats` wird dort verworfen); Blender: `hof_fassade.py`, `light_well.py`.
- **Zielwerte:** Vorhang-Deckkraft 0,9 → 0,55. Helle Fensterflächen höchstens Leuchtstärke 0,9 (unter der Bloom-Schwelle), Kellerschacht als sichtbarer Betonschacht mit Gitter. Fensterlichtfarbe über den Tag: mittags `0xffeed4`, bei Sonnenstand unter 15° `0xffb070`. Nachts 30–40 % der Fassadenfenster mit `0xffc98a`, Leuchtstärke 1,2; eine Hoflaterne.
- **Kosten:** 0.
- **Fertig, wenn:** Wohnung 12 Uhr, (2,6 | 2,8) → Fenster: Fassadenfenster zählbar. Wohnung 22 Uhr, (1,6 | 1,2) → Fenster (wie `077`): mindestens drei warm leuchtende Fenster.

### 10 · Leuchtende Dinge werfen Licht auf ihre Umgebung
- **Heute:** Monitor nachts fast schwarz, kein Schein auf Tisch und Tastatur (`007`); Lichterkette beleuchtet die Wand nicht (`006`, `076`); Deckenlampe der Wohnung ohne Wirkung an der Decke (`006`).
- **Danach:** Bildschirm wirft einen kühlen Schein auf Tischplatte und Stuhl; die Lichterkette zeichnet eine warme Girlande an die Wand.
- **Wo:** `src/world/materials.js` Zeile 224 (`screen`, Leuchtstärke 1), Zeile 225 (`lampShade`); `src/world/monitor.js`; Lichter der Wohnung in `src/world/rooms.js` Zeile 554–556.
- **Zielwerte:** Bildschirm-Leuchtstärke bei Betrieb 1 → 1,8; ein Punktlicht ohne Schatten 12 cm vor dem Bildschirm, `0x9fc4ff`, Stärke 0,5, Reichweite 1,6 (nur nachts spürbar). Lichterkette: kein Licht je Birne, sondern ein aufgemalter warmer Schein als halbtransparentes Band auf der Wand (ein Rechteck, additiv, `0xffb060`, Deckkraft 0,25). Deckenlampe Wohnung: wird durch Änderung 3 erledigt.
- **Kosten:** 1 Punktlicht, 1 Rechteck.
- **Fertig, wenn:** Wohnung 22 Uhr, Bild wie `007`: Tastatur und Tischkante sind bläulich aufgehellt.

### 11 · Figuren
- **Heute:** Knetfigur: Punktaugen, kaum Nase, Fausthandschuh-Hände, graue Haare auf junger glatter Haut, einfarbige Kleidung (`029`). Im Keller steht die Figur mit ausgebreiteten Armen vor einer leeren Wand (`023`, `024`) – die Arbeitspose ohne Arbeitsplatz sieht kaputt aus.
- **Danach:** Gesicht mit Brauen, Nase, Lidschatten; Hände mit abgesetztem Daumen und angedeuteten Fingern; Kleidung mit Nähten, Kragen, zweiter Farbe; Opa mit dunklerer, faltiger gezeichneter Haut.
- **Wo:** `tools/blender/models/person.py` (`facial_features` Zeile 183, `hand_surface` Zeile 386, `section`/`head_point` Zeile 145–166), `tools/blender/lib/figur.py`; Posenwahl `src/world/figuren.js` `figurClip` (Zeile 12) und Zeile 197 (`static && work`), Aufstellung `syncPeople` Zeile 215–229.
- **Zielwerte:** Nasenhöhe 2,9 → 4 cm Vorsprung, Brauen als dunkles Band 4 mm, Augen mit Weiß + Iris + Lid; Finger als vier Rillen; Hautrauheit 0,55–0,65 statt glatt. Arbeitspose nur, wenn im Umkreis von 0,8 m vor der Figur ein Arbeitsplatz steht, sonst `idle`.
- **Kosten:** +300 bis 500 Dreiecke je Figur in der nahen Stufe.
- **Fertig, wenn:** Keller, Figur aus 1,2 m frontal (wie `029`): Gesicht hat erkennbare Nase und Brauen; keine Figur steht mit gespreizten Armen vor leerer Wand.

### 12 · Alte Kastenmodelle ersetzen
- **Heute:** Zwischen den guten neuen Modellen stehen sichtbar alte Körper: Kartonstapel als einfarbige Quader (`012` rechts, `065`), Heizkessel als weißer Kasten mit aufgemalter Front (`011`, `065`), mobile Klimaanlage als weißer Block (`023`), Dartscheibe als flache Scheibe mit Schriftzeichen (rooms.js Zeile 703), Vorhänge als starre Flächen und blauer Sitzsack-Würfel in der Wohnung (`002`), Klimaschrank im RZ als hellgrauer Schrank mit Mini-Anzeige (`052`), Hallenstützen als blaue Quader ohne Fußplatte (`040`, `070`).
- **Danach:** Jedes dieser Teile hat gefaste Kanten, mindestens zwei Materialien und ein Detail, das den Zweck zeigt (Griff, Schlauch, Lüftungsgitter, Klebeband, Fußplatte mit Schrauben).
- **Wo:** `tools/blender/models/boiler.py`, `ac_mobile.py`, `cooler_crac.py`; Kartons `src/world/furniture.js` Zeile 310 und `rooms.js` Zeile 888–896; Vorhang `rooms.js` Zeile 550; Stützen in `rooms.js` (Hallenteil ab Zeile 845).
- **Zielwerte:** Fase 3–6 mm an allen Gehäusekanten; Karton: Klappenfuge, Klebeband `0xc8a878`, Rauheit 0,89; Stützenfuß 30 × 30 × 1,5 cm mit vier Schraubenköpfen, unten 20 cm Schrammen-Streifen dunkler.
- **Kosten:** je Modell unter 1500 Dreiecke, Budget in `tools/blender/lib/budget.py` beachten.
- **Fertig, wenn:** Keller 12 Uhr, Bild wie `012`: kein Gegenstand im Bild besteht aus einem einzigen ungefasten Quader.

### 13 · Gebrauchsspuren und Übergänge
- **Heute:** Jede Fläche ist neu und gleichmäßig. Wand trifft Decke in einer harten Kante ohne Leiste (`033`), Kellerboden ohne Flecken, Werkstattboden braun-wolkig und unscharf (`031`), Fjordboden einheitlich grau (`055`).
- **Danach:** Dunkler Rand in Raumecken und am Wandfuß, Laufspuren zwischen Tür und Arbeitsplätzen, Wasserfleck unter dem Kellerfenster, Ölflecken in der Werkstatt, Reifenspuren am Rolltor.
- **Wo:** `src/world/gfx/surfaces.js` (`bakePatina`, `surfaceShader`); Raumteile in `src/world/rooms.js`.
- **Zielwerte:** Patina in Ecken bis 18 % dunkler auf 25 cm Breite; 4–8 feste Flecken je Raum (Größe 0,3–1,2 m, 10–20 % dunkler, Rauheit −0,15 bei Öl, +0,05 bei Staub); Deckenleiste oder Schattenfuge 2 cm in Wohnung und RZ.
- **Kosten:** 0 (in die vorhandene Patina eingerechnet).
- **Fertig, wenn:** Werkstatt 12 Uhr Totale: man erkennt ohne Geräte, wo gearbeitet und gefahren wird.

### 14 · Rechenzentrum füllen
- **Heute:** 36 × 24 m graue Kiste: riesige leere Bodenfläche, glatte graue Wandplatten, 40 Racks verlieren sich (`048`, `049`); Lochplatten mit übergroßen Löchern (`053` Gangmitte); Leitstand-Bildschirm klein; Büromonitor hinter Glas ein blaues Rechteck (`052`).
- **Danach:** Der Raum liest sich als Rechenzentrum, auch leer.
- **Wo:** `src/world/rooms.js` Zeile 982–1055.
- **Zielwerte:** Kabeltrassen (Gitterrinne 30 cm breit) in 2,6 m Höhe über jeder Rackreihe, gelbe Trassen für Glasfaser; Wand: farbiges Band (Firmenorange) auf 1,1–1,3 m Höhe und Fugenraster 1,2 m; Bodenmarkierung der Kaltgänge blau wie im Gang von `053`; Lochplatten: Lochdurchmesser im Muster halbieren (Wiederholung verdoppeln).
- **Kosten:** ein zusammengefasstes Mesh für die Trassen.
- **Fertig, wenn:** RZ 12 Uhr leer, Totale wie `048`: Decke, Wand und Boden haben je mindestens ein gliederndes Element.

### 15 · Rohre und lose Teile
- **Heute:** Im Keller enden Rohre offen vor der Wandecke (`012`, etwa x 975 / y 465) und senkrechte Stäbe hängen frei von der Decke (`011`, `012`, `013`, `065` bei x≈975/y≈350). Im Fjord habe ich aus meinen Blickwinkeln keine offenen Enden gefunden (`059`, `061`); die Kragarme der Bühne enden dort stumpf in der Luft (`059`).
- **Danach:** Jedes Rohr endet in Wand, Decke, Bogen oder Kappe; jeder Abhänger verbindet Rohr und Decke.
- **Wo:** `src/world/rooms.js` Zeile 629–650 (Keller), Zeile 1131–1143 (Fjord). **Vermutung** zur Ursache der hängenden Stäbe: Zeile 645 `boxGeo(.028, h - y, .027, x, y, z)` setzt den Abhänger mittig auf Rohrhöhe statt auf `(h + y) / 2`, er ragt also zur Hälfte nach unten.
- **Kosten:** 0.
- **Fertig, wenn:** Keller 12 Uhr, Rundumblick an der Decke: kein freies Ende.

### 16 · Einzelfehler (klein, aber auffällig)
- **Spielautomat spiegelverkehrt:** Schrift „INSERT COIN“ und der Titel sind von vorn gespiegelt (`034`, `037`, `067` rechts). `src/world/models.js` Zeile 882–899 (`arcadeScreen`): Textur waagrecht spiegeln (`repeat.x = -1; offset.x = 1`) oder UV im `arcade.py` drehen.
- **Heller Fleck an der Wohnungswand** hinter dem Wandregal und eine dünne helle Naht an der Rückwand oben/rechts (`004`). Ursache nicht gesucht.
- **Sicherungskasten** im Keller ohne Beschriftung und im Dunkeln (`026`); Flur hinter der Kellertür grellweiß, ohne Lichtschein in den Keller.
- **Rolltor** der Werkstatt flach dunkelgrau (`031`); Lamellen brauchen Relief wie das Hallentor in `070`.
- **Schwarzer Punkt** in der Fjord-Fensterfront nachts (`060`, x 1553 / y 360) – Vogel oder Fehler, nicht geklärt.

### 17 · Hauptmenü
- **Heute:** Das Titelbild ist dunkelbraun abgesoffen; das linke Drittel (Bett, Kleiderstange) ist fast schwarz, der Schreibtisch matt (`078`).
- **Danach:** Schreibtischszene so hell wie im Spiel um 20 Uhr, Abdunklung nur als Verlauf hinter den Knöpfen (links 0,75 → bei 45 % Breite 0).
- **Wo:** Menü-Overlay in der Oberfläche (Datei nicht gesucht) und die Menükamera in `src/world/world.js`.
- **Kosten:** 0.

### 18 · Außenwelt gleicht sich dem Innenraum an
- **Heute:** Fjord-Panorama aus harten, flach schattierten Dreiecken mit Kegeltannen (`058`), Hofbaum als grüner Klumpen (`076`), Fassade als glatte Pastellfläche. Innen PBR, außen Pappkulisse.
- **Danach:** Weich schattierte Berge mit Schneegrenze und Dunststaffelung, Tannen mit drei Astlagen, Fassade mit Putzstruktur, Sockel und Fensterlaibung.
- **Wo:** `tools/blender/models/fjord_panorama.py`, `gewerbe_panorama.py`, `hof_fassade.py`; `src/world/house.js` `buildHof`.
- **Kosten:** Panorama bleibt ein Mesh; Dreiecksbudget +30 %.

---

## 3. Mängel je Standort

### Wohnung
1. Decke schlammbraun, dunkler als die Wände, auch mittags (`002`, `009`).
2. Wände, Decke, Boden, Möbel im selben Beigeton – kein Farbakzent außer Kleidung und Poster (`001`, `002`).
3. Fenster mittags und abends weiß, kein Abendrot (`002`, `009`); milchiger Schleier aus der Nähe (`076`).
4. Nachts kein einziges erleuchtetes Fenster gegenüber (`077`).
5. Monitor nachts ohne Schein, PC-Innenlicht schwach (`007`).
6. Lichterkette und Deckenlampe ohne Wirkung auf Wand und Decke (`006`, `076`).
7. Heller Fleck hinter dem Wandregal, helle Naht an der Rückwand (`004`).
8. Vorhänge starr, Sitzwürfel ein Quader, Holzmaserung am Schreibtisch zu groß (`002`, `003`).

### Keller
1. Einfarbig blaugrau unter Dunst (`011`, `023`).
2. Decke fast schwarz, Birnen ohne Wirkung; um 23 Uhr zu dunkel (`013`, `025`; Ziel `065`).
3. Wände mit großem Beulenrelief (`015`, `023`, `029`).
4. Fenster: weißer Fleck mit Lichthof, kein Lichtschacht zu sehen (`011`, `012`).
5. Rohre enden offen, Stäbe hängen frei (`012`, `013`).
6. Kartonstapel, Kessel, Klimagerät, Dartscheibe als alte Kastenkörper (`012`, `023`, `065`).
7. Grüne Lichtpfützen am Boden auch mittags (`023`, `024`).
8. Sicherungskasten dunkel und unbeschriftet; Flur grellweiß ohne Lichtschein in den Raum (`026`).

### Werkstatt
1. Ziegel dreifach zu groß und einheitlich (`031`, `032`).
2. Decke und Träger schwarz über leuchtenden Röhren (`033`, `037`; Ziel `067`).
3. Kabel als schwarze Striche, dicke Stange im Raum (`034`, `035`, `062`).
4. Spielautomat spiegelverkehrt (`034`, `067`).
5. Boden braun-wolkig, unscharf, ohne Spuren (`031`).
6. Rolltor flach, Fenster daneben ausgebrannt (`031`).
7. Nachts schlammbraune Wände, nur Lichtinseln am Boden (`037`).
8. Splitgerät stand bei mir am Boden (`034`) – ich habe es erzwungen aufgestellt; ob das Spiel es an die Wand hängt, ist ungeprüft.

### Halle
1. Milchiger Dunst ab etwa 15 m (`040`, `070`; Ziel zwischen `070` und `071`).
2. Tag und Nacht sehen fast gleich aus (`042`, `045`).
3. Racks aus der Ferne tote schwarze Blöcke (`042`, `045`).
4. Schwimmende Spiegelflecken und weiße Rechtecke am Boden (`040`, `070`).
5. Stützen ohne Fußplatte, ohne Schrammen (`040`, `070`).
6. Rack von der Seite und von hinten eine schwarze Platte (`043`).
7. Fenster neben dem Tor ausgebrannt (`070`).

### RZ
1. Leere graue Kiste, nichts gliedert Wand und Decke (`048`).
2. Wolkige helle Flecken auf den Bodenplatten (`048`, `049`).
3. Racks verlieren sich im Raum, keine Trassen, keine Einhausung (`049`).
4. Lochplatten mit zu großen Löchern (`053`).
5. Klimaschrank als glatter Schrank mit Mini-Anzeige (`052`).
6. Büromonitor hinter Glas ein blaues Rechteck (`052`).
7. Bild insgesamt kühl-grau und kontrastarm; der Gang bei Nacht ist die einzige starke Ansicht (`050`, `053`).

### Fjord
1. Innen mittags und nachts fast gleich; das Tageslicht der Fensterfront erreicht den Raum kaum (`056`, `060`).
2. Dunst nimmt der 64-m-Halle die Schwärze (`055`, `056`).
3. Boden gleichmäßig grau-wolkig, keine Fahrspuren (`055`, `061`).
4. Panorama flach schattiert, Kegeltannen – Stilbruch zum Innenraum (`058`).
5. Container als glatte Kästen; der grüne Leuchtstreifen ist das einzige Lebenszeichen (`056`, `057` nicht angesehen).
6. Wellblechwände sehr dunkel und gleichförmig, keine Gliederung auf Augenhöhe (`059`).
7. Kragarme der Bühne enden stumpf (`059`).
8. Schwarzer Punkt in der Fensterfront nachts (`060`).

### Hände und Sichtmodell
- Getragener ASIC sitzt gut im Bild und ist sauber beleuchtet (`062`, `065`).
- Arm mit Ärmel und Sprühdose wirkt wie die Figuren: glatte Knete, Finger nur angedeutet (`064`).

---

## 4. Arbeitspakete

Keine Datei kommt in zwei Paketen vor. **Reihenfolge:** Paket A zuerst und allein (alles Weitere wird unter dem neuen Licht beurteilt). Danach B, C, D, E, F gleichzeitig.

### Paket A – Licht, Bild, Kabel (zuerst)
- **Ziel:** Änderungen 1, 2, 3, 7, 10 (nur der Lichtteil), 17 (Menükamera).
- **Dateien:** `src/world/world.js`, `src/world/gfx/post.js`, `src/world/gfx/lightshafts.js`, `src/world/gfx/shadows.js`, `src/world/monitor.js`.
- **Zielwerte:** siehe Änderungen 1–3 und 7. Lichtanzahl nach dem Laden eines Standorts fest lassen.
- **Abnahme (vorher/nachher, Ultra):**
  - Keller 23:00, Standpunkt (6,3 | 4,4), Blick (1,5 | 0,8), Neigung −0,05 → wie `065`.
  - Keller 12:00, Blick zur Decke (Bild wie `013`) → Decke grau statt schwarz.
  - Werkstatt 12:00, (9,0 | 7,2) → (3 | 2), Neigung −0,03 → Decke wie `067`, Kontrast wie `068`.
  - Halle 12:00, (22 | 14) → (6 | 4), Neigung 0,02 → zwischen `070` und `071`.
  - Wohnung 12:00 Totale wie `002` → Decke heller als die Wände.
  - Bildzeit Halle und RZ mit dem Schnipsel aus Abschnitt 1: höchstens +0,5 ms.

### Paket B – Flächen und Räume
- **Ziel:** Änderungen 4, 5, 9 (Raumteil: Vorhang, Fensterflächen, Kellerschacht), 10 (Leuchtstärke Bildschirm in `materials.js`, Schein der Lichterkette), 13, 14, 15, Kartons in der Halle, Stützenfüße, Rolltor.
- **Dateien:** `src/world/rooms.js`, `src/world/materials.js`, `src/world/gfx/pbr.js`, `src/world/gfx/surfaces.js`.
- **Zielwerte:** siehe Änderungen 4, 5, 13, 14, 15. Bibliotheksmaterialien für die Blender-Modelle (`named`, materials.js Zeile 247–258) bekommen eine feine Rauheitsstreuung ±0,05 über die vorhandene Patina, damit Blech und Kunststoff nicht wie eingefärbt aussehen.
- **Abnahme:**
  - Werkstatt 12:00, (9,0 | 7,2) → (3 | 2): Ziegelmaß wie `067`.
  - Keller 12:00, (3,5 | 2,5) → Wand aus 1,5 m: keine Beulen (heute `015`).
  - Keller 12:00 Rundumblick Decke: keine freien Rohrenden, keine hängenden Stäbe (heute `012`, `013`).
  - RZ 12:00 leer, (34 | 22) → (10 | 8): Trassen, Wandband, Kaltgangmarkierung sichtbar (heute `048`).
  - Wohnung 12:00, (1,6 | 1,2) → (0,9 | −1,4), Neigung 0,12: Fassade ohne Milchschleier (heute `076`).

### Paket C – Geräte in Betrieb
- **Ziel:** Änderungen 6, 8, Spielautomat aus 16.
- **Dateien:** `src/world/models.js`, `src/world/instanzen.js`, `src/world/gfx/lod.js`, `src/world/gfx/device-light.js`, `src/world/gfx/reflection.js`.
- **Hinweis:** Der Spiegelanteil sitzt in `surfaces.js` (Paket B). Paket C ändert nur, was gespiegelt wird und wie scharf das Spiegelbild gerendert wird; die zwei Zahlen aus Änderung 8 für `surfaces.js` gehen als Notiz an Paket B.
- **Abnahme:**
  - Halle 23:00 mit 18 Racks, (22 | 14) → Rackblock: LED-Zeile an jedem Rack (heute `045`).
  - RZ 12:00 leer, Totale: keine Wolkenflecken (heute `048`).
  - Werkstatt 12:00, Bild wie `034`: Spielautomat lesbar, grünes Bodenlicht mittags kaum sichtbar.
  - Bildzeit Halle mit 18 vollen Racks: höchstens +0,5 ms.

### Paket D – Figuren und Hände
- **Ziel:** Änderung 11, Arm im Sichtmodell.
- **Dateien:** `src/world/figuren.js`, `src/world/viewmodel.js`, `src/world/papa.js`, `tools/blender/models/person.py`, `tools/blender/lib/figur.py`, das erzeugte Figurenmodell unter `src/assets/`.
- **Abnahme:**
  - Keller 12:00, Figur frontal aus 1,2 m (wie `029`): Nase, Brauen, Finger erkennbar.
  - Keller 12:00, Bild wie `023`: keine Figur mit gespreizten Armen vor leerer Wand.
  - Werkstatt 12:00, Putzmittel in der Hand (wie `064`): Hand mit Daumen und Fingern.

### Paket E – Modelle nachziehen (Blender)
- **Ziel:** Änderung 12 (ohne die Teile, die in `rooms.js` liegen).
- **Dateien:** `tools/blender/models/boiler.py`, `ac_mobile.py`, `ac_split.py`, `cooler_crac.py`, `rack_19.py`, `roller_door.py`, die daraus erzeugten Modelle unter `src/assets/`, `src/world/furniture.js`, `docs/assets.md`.
- **Abnahme:**
  - Keller 12:00, (6,3 | 4,4) → (1,5 | 0,8): Kessel und Klimagerät mit Fasen und Details (heute `011`, `065`).
  - RZ 12:00, Klimaschrank aus 2 m (wie `052`): Lüftungsgitter, Anzeige, Griffe.
  - Halle 12:00, Rack von der Seite (wie `043`): Seitenwand mit Sicken, Rückseite mit Tür.

### Paket F – Außenwelt
- **Ziel:** Änderungen 9 (Fassadenteil, Nachtfenster, Laterne) und 18.
- **Dateien:** `src/world/house.js`, `tools/blender/models/hof_fassade.py`, `gewerbe_panorama.py`, `fjord_panorama.py`, `light_well.py`, die daraus erzeugten Modelle.
- **Hinweis:** Die Nachtfarbe der Fassade wird in `world.js` Zeile 2595–2597 gesetzt (Paket A). Paket F liefert nur die Materialien in der Liste `nightMats`; die Formel bleibt.
- **Abnahme:**
  - Wohnung 22:00, (1,6 | 1,2) → (0,9 | −1,4), Neigung 0,12: mindestens drei leuchtende Fenster (heute `077`).
  - Fjord 12:00, (40 | 34) → (46 | 40), Neigung 0,08: Berge weich schattiert, Tannen mit Astlagen (heute `058`).
  - Fjord 23:00 Totale wie `060`: Nordlicht bleibt.

---

## 5. Was ich nicht ansehen konnte

- **Wetter** (Regen, Schnee, Bewölkung): nicht angesehen.
- **Bildrate:** nur die eigene strenge Messung oben; die echte Bildrate ohne Bildtakt-Begrenzung konnte ich mit dem Treiber nicht messen.
- **Stufen niedrig/mittel/hoch:** nicht angesehen (nur Ultra; Bildzeit „hoch“ in der Werkstatt 11,1 ms).
- **Morgens/abends** nur in Wohnung (18:30), Werkstatt (08:00) und Fjord (17:00); Halle, RZ, Keller nur 12 und 23 Uhr.
- **Aufgenommen, aber nicht angesehen:** `005`, `008`, `010`, `028`, `030`, `036`, `039`, `041`, `044`, `047`, `051`, `055`, `057`.
- **Tragen eines Pakets** (Karton in der Hand) und das Tablet beim Aufstellen: nicht gesehen, der Aufruf schlug fehl. Hände nachts nicht geprüft.
- **Abluftflimmern, Staub auf Geräten, Stromausfall-Licht, Notbeleuchtung:** nicht geprüft.
- **Fjord:** Wasserkraft-Geräte nur als Container aus 30 m; Turbinenraum und Trockenkühler nicht aus der Nähe.
- **Code:** `models.js`, `instanzen.js`, `lod.js`, `reflection.js`, `house.js`, `furniture.js` und die Blender-Skripte habe ich nur nach Stichworten durchsucht. Zeilenangaben dort sind Fundstellen, keine geprüfte Ursache. Die Kontrastkurve aus Änderung 2 ist nicht live erprobt.
- Die Figur in Arbeitspose vor leerer Wand (`023`) kann an meinem erzwungenen Spielstand liegen (kein Rig am vorgesehenen Platz).
