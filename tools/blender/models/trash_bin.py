from math import cos, sin, tau

from lib import cylinder
from lib.hardware import build_levels
from lib.moebel_b import profile
from lib.raum_b import panels, studio


def detail(lod):
    sides = (32, 16, 12)[lod]
    p = panels(lod)
    dark, grey = "kunststoff_schwarz", "kunststoff_grau"
    cylinder("Standboden", (0, 0, .012), .098, .024, dark, sides)
    profile("Konischer Eimer", (0, 0, 0),
            [(.100, .018), (.106, .050), (.124, .293), (.130, .315),
             (.120, .315), (.110, .285), (.088, .042), (.090, .018)],
            grey, sides, hollow=True)
    profile("Umlaufender Deckelfalz", (0, 0, 0),
            [(.130, .302), (.138, .306), (.140, .312), (.140, .327),
             (.133, .335), (.095, .350)], dark, sides)
    p("Tritt", (0, -.107, .037), (.084, .062, .026), dark, .006)
    p("Pedalauflage", (0, -.113, .052), (.065, .038, .006), grey)
    if lod < 2:
        p("Deckelscharnier", (0, .123, .310), (.074, .028, .030), grey)
        for i in range((12, 6)[lod]):
            a = tau * i / (12, 6)[lod]
            rib = p("Formrippe", (.111 * cos(a), .111 * sin(a), .150),
                    (.007, .005, .209), grey, .002)
            rib.rotation_euler = (0, .084, a)
    if lod == 0:
        for x in (-.023, -.008, .008, .023):
            p("Pedalrille", (x, -.114, .056), (.003, .027, .003), dark, 0)


def build():
    build_levels("trash_bin", detail)


def preview(engine):
    studio("trash_bin", engine, direction=(-1.15, -2, 1.25))
