# Blender-Modelle
Ein Modellskript liegt unter `tools/blender/models/<name>.py`, sein GLB unter `src/assets/models/`.
Baue in Metern mit Z nach oben, der Vorderseite nach −Y und der Standflächenmitte bei (0, 0, 0).

```python
from lib import box, build_levels, empty

def detail(lod):
    # Mittelpunkt und Kantenlängen in Metern. Fernstufen sparen Fasen und Kleinteile.
    box("Gehäuse", (0, 0, .10), (.30, .20, .20), "blech_schwarz",
        bevel=(.002, .001, 0)[lod], segments=(2, 1, 1)[lod])
    if lod < 2:
        box("Klappe", (0, -.10, .10), (.08, .006, .06), "alu", bevel=.001)
    if lod == 0:
        box("Griff", (0, -.104, .10), (.02, .006, .012), "gummi", bevel=.001)

def build():
    build_levels("beispiel", detail)
    empty("slot_einsatz", (0, 0, .10))
```

`build_levels` gruppiert Geschwisterstufen und verbindet statische Meshes je Stufe. Bei einzelnen Meshes erstellt `make_lods(obj)` zwei Decimate-Kopien.
`box`, `cylinder`, `tube`, `ring` und `slats` legen UVs in Metern an. Nach eigenen Geometrieänderungen `uv_meters(obj)` verwenden.
`fan` baut einen `spin_*`-Knoten an der Nabe. `led_*` und gemeinsame `slot_*` bleiben als eigene Knoten erhalten.
Materialnamen stehen in `lib/materials.py`, Budgets und Modellklassen in `lib/budget.py`. Bildtexturen bleiben in der Engine.
Die Projektumgebung verwendet Blender-Python 5.3.1 mit dem mitgelieferten glTF-Exporter und Meshopt-Encoder.

- Windows im Projektordner `tools/blender/.venv/Scripts/python.exe tools/blender/build.py beispiel`
- Blender CLI `blender --background --factory-startup --python-exit-code 1 --python tools/blender/build.py -- beispiel`
- Alle Modelle mit `--all` bauen. `--preview` rendert zusätzlich ein PNG, optional mit `--workbench`.
- Prüfen mit `node scripts/assets/manifest.mjs` und `npm test`.

## Kanten, Normalen und Verschattung

Der Bau ergänzt in LOD0 an ausreichend langen, konvexen Kanten ab 65° eine Fase. Die automatische Breite beträgt 0,4 % der längsten Modellabmessung, begrenzt auf 1–8 mm. Nachbarflächen begrenzen die Breite an schmalen Teilen. Zwei Segmente ergeben einen runden Lichtsaum. Bei knappem Dreiecks- oder Dateibudget versucht der Bau ein Segment auf längeren Kanten und anschließend die Ausgangsgeometrie. Das Protokoll nennt Modell, Stufe und überschrittene Grenze. Der zusätzliche Nahaufwand ist auf 25 % des Ausgangsmeshes begrenzt, mit 96 Dreiecken Spielraum für kleine Modelle. LOD1 und LOD2 erhalten nur das Normalenfinish. Ab 58° bleiben Normalen getrennt. Geskinnte und an Knochen befestigte Teile behalten ihre modellierte Schattierung.

Bei Meshes mit aufgemalter Vertexfarbe bewahrt der Bau die Geometrie des Motivs und seiner UV-Masken. Dadurch bleiben auch die beleuchteten Fenster der Hoffassade reproduzierbar. Explizit modellierte Rundungen dieser Teile bleiben erhalten. Die Budgetprüfung verwirft zusätzlich Fasen, die eine Außenkante um mehr als 2 mm versetzen.

`BEVEL = .002` oben im Modellskript setzt die Breite in Metern fest. `BEVEL = 0` schaltet die automatische Fase ab. Beim Einzel- oder Serienbau überschreibt `--bevel .003` die Modellvorgabe. In Python gilt `build_model(name, preview, engine, *, bevel=None, preview_dir=None)`. Der Aufruf veröffentlicht das geprüfte GLB und gibt `None` zurück.

Für jedes Vertex prüfen 16 feste Strahlen die Umgebung der jeweiligen Detailstufe. Nahe Flächen verdecken stärker als entfernte. Die Bodenebene liegt in Blender bei Z = 0, in glTF bei Y = 0. Rotorknoten werden im eigenen Koordinatensystem gebacken. Verknüpfte, baugleiche statische Module teilen den Mittelwert ihrer Einbauorte. Im GLB trägt jedes Primitive lineares RGB8 in `COLOR_0` (0,35–1, normalisiert, Meshopt). Vorhandene Bemalung liegt auf `COLOR_1`, Steuermasken auf ihren bisherigen UV-Kanälen. EEVEE und Workbench zeigen die Verschattung im Vorschaubild.

```powershell
tools/blender/.venv/Scripts/python.exe tools/blender/build.py rack_19 --preview --preview-dir "$env:TEMP/hashwerk-vorschau"
```

## Formteile

Die Helfer sind aus `lib` importierbar. Alle folgenden Beispiele sind einzelne Bauteile. `at = (0, 0, .20)` bezeichnet ihre Position in Metern. Die Funktionen liefern ein Blender-Meshobjekt, `fasteners` liefert eine Liste einzeln drehbarer Meshobjekte. Neue Oberflächen bekommen dieselbe metrische Projektion wie `uv_meters`.

| Bauteil | Beispiel |
|---|---|
| Gerundeter Quader mit Außenmaßen und Kantenradius | `rounded_box("Gehäuse", at, (.30, .16, .10), "lack_blau", radius=.008, segments=3)` |
| Zylinder mit gerundeten Stirnkanten, Achse Z | `rounded_cylinder("Dose", at, .06, .12, "zink", rim=.005, sides=24, segments=3)` |
| Drehkörper aus (Radius, Höhe), von unten nach oben. Bei Hohlprofilen läuft der Umriss zurück zur Unterkante | `lathe("Isolator", at, [(.018, 0), (.027, .012), (.015, .034), (0, .042)], "keramik", sides=20)` |
| Rohr, Schlauch oder Kabel mit tangentialen Bögen und Durchhang pro Spannweite | `cable("Leitung", [(0, 0, .35), (.25, 0, .35), (.25, .20, .2)], .006, "gummi", bend=.04, sag=.025, sides=8)` |
| Gekantetes Blech in XY mit zwei hochgezogenen Rändern und mittiger Sicke | `folded_sheet("Wanne", at, (.30, .40, .0015), "edelstahl", flange=.025, bead=.004)` |
| Schräg stehende Lüftungslamellen in XZ, weniger Reihen in der Ferne | `louvers("Auslass", at, (.30, .025, .18), "lack_grau", count=12, coarse=lod > 0)` |
| Lochblech in XY mit durchgehenden Löchern und Innenwänden. Die Sparstufe halbiert beide Rasterzahlen | `perforated_plate("Lüfterdeckel", at, (.25, .12, .002), "alu", grid=(8, 4), coarse=lod > 0)` |
| Schraubenköpfe an Auflagepunkten. `axis` zeigt nach außen | `fasteners("Schraube", [(-.08, 0, .2), (.08, 0, .2)], .005, "stahl", kind="screw", axis=(0, -1, 0))` |
| Gewölbte Nieten | `fasteners("Niete", [(-.08, 0, .2), (.08, 0, .2)], .004, "zink", kind="rivet")` |
| Abgesetzte Gummifüße | `fasteners("Fuß", [(-.08, 0, 0), (.08, 0, 0)], .014, "gummi", kind="foot")` |
| Polster mit Sitzmulde, Detailstufe 0–2 | `cushion("Kissen", at, (.45, .42, .12), lod, "stoff_beige", power=.32, sag=.012)` |
| Bügelgriff vor einer Front, Breite, Ausladung, Rohradius | `handle("Griff", at, .12, .035, .006, "chrom")` |
| Knopf mit abgesetztem Hals, Radius und Höhe | `knob("Wähler", at, .012, .018, "kunststoff_rot")` |
| Kippschalter mit Sockel, Neigung in Radiant | `toggle("Netzschalter", at, .025, "gummi", tilt=.35)` |
| Rundstecker mit Messingstiften | `connector("Stecker", at, .012, .020, "kunststoff_schwarz")` |
| Buchse mit versenkten Kontakthülsen | `connector("Anschluss", at, .012, .020, "kunststoff_beige", socket=True)` |
| Etikett als eigene Fläche vor einer XZ-Front. Die Position um einen kleinen Betrag vor das Trägermaterial setzen | `label("Typenschild", (0, -.081, .20), (.08, .04), "papier")` |

