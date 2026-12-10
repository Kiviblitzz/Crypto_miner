from functools import partial

from lib.geometry import cylinder, slats
from lib.hardware import build_levels
from lib.moebel_a import beam, panel


def _shelf(lod):
    p = partial(panel, lod)
    for x in (-.477, .477):
        for y in (-.177, .177):
            p("Holzpfosten", (x, y, .9), (.046, .046, 1.8))
    for z in (.142, .656, 1.168, 1.696):
        for y in (-.159, .159):
            p("Auflageholz", (0, y, z - .039), (.950, .045, .054))
        count = (8, 6, 3)[lod]
        pitch = .386 / count
        slats("Regallatte", (0, 0, z), (.95, pitch - .006, .024), "holz",
              count, pitch, axis=1, bevel=.004 if lod == 0 else 0)
        if lod < 2:
            for x in (-.477, .477):
                cylinder("Schraubenkopf", (x, -.201, z - .037), .006, .003,
                         "stahl", (10, 6)[lod], (0, -1, 0))
    beam(lod, "Kreuzstrebe", (-.475, .187, .17), (.475, .187, 1.70), .035, .019, "holz")
    if lod < 2:
        beam(lod, "Kreuzstrebe", (.475, .166, .17), (-.475, .166, 1.70), .035, .019, "holz")


def build():
    build_levels("shelf_cellar", _shelf)
