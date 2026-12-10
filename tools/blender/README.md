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
- Windows im Projektordner `tools/blender/.venv/Scripts/python.exe tools/blender/build.py beispiel`
- Blender CLI `blender --background --factory-startup --python-exit-code 1 --python tools/blender/build.py -- beispiel`
- Alle Modelle mit `--all` bauen. `--preview` rendert zusätzlich ein PNG, optional mit `--workbench`.
- Prüfen mit `node scripts/assets/manifest.mjs` und `npm test`.

