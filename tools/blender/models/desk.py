from functools import partial

import bpy

from lib.geometry import _apply, box, cylinder, ring, uv_meters
from lib.hardware import build_levels
from lib.moebel_a import panel, pull


def _top(lod):
    x, y = .442, .284
    count = (24, 12)[lod]
    top = box("Furnierplatte", (0, 0, .726), (1.4, .7, .028), "holz", .005 if lod == 0 else 0)
    cutter = cylinder("Kabelbohrung", (x, y, .726), .027, .060, "holz", count)
    modifier = top.modifiers.new("Kabelbohrung", "BOOLEAN")
    modifier.object = cutter
    _apply(top, modifier)
    bpy.data.objects.remove(cutter, do_unlink=True)
    # Die Bohrung soll keine geglätteten Normalen über die Tischfläche ziehen.
    for face in top.data.polygons:
        face.use_smooth = False
    uv_meters(top)
    ring("Kabeldurchlass", (x, y, .739), .036, .023, .004,
         "kunststoff_schwarz", count)


def _desk(lod):
    block = partial(panel, lod)
    steel = "stahl"
    if lod < 2:
        _top(lod)
    else:
        block("Tischplatte", (0, 0, .726), (1.4, .7, .028))
    for x in (-.653, .653):
        for y in (-.294, .294):
            block("Stahlbein", (x, y, .355), (.034, .034, .690), steel)
            block("Bodengleiter", (x, y, .006), (.036, .036, .012), "gummi")
        block("Seitentraverse", (x, 0, .686), (.034, .60, .036), steel)
    block("Hintere Traverse", (0, .290, .663), (1.29, .029, .042), steel)
    block("Rollcontainer", (.430, -.026, .285), (.378, .485, .502))
    block("Containerdeckel", (.430, -.026, .546), (.390, .49, .022))
    for z, h in ((.443, .168), (.273, .158), (.112, .152)):
        block("Schubladenfront", (.430, -.274, z), (.348, .022, h))
        pull(lod, .430, -.285, z + .032, .110, mat="kunststoff_grau")
    for x in (.287, .573):
        for y in (-.207, .160):
            cylinder("Containerrolle", (x, y, .018), .018, .017, "gummi",
                     (12, 8, 6)[lod], (1, 0, 0))


def build():
    build_levels("desk", _desk)
