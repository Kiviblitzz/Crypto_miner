from functools import partial
from math import cos, sin

from lib.hardware import build_levels
from lib.moebel_a import panel, pull, rod


def _wardrobe(lod):
    p = partial(panel, lod)
    for x in (-.488, .488):
        p("Spanplattenseite", (x, .025, .975), (.024, .489, 1.826))
    p("Deckplatte", (0, .012, 1.888), (1, .526, .024))
    p("Schrankboden", (0, .014, .078), (.956, .507, .024))
    p("Sockel", (0, .007, .030), (.951, .435, .060))
    p("Rückwand", (0, .267, .989), (.956, .016, 1.775), "karton")
    p("Hutablage", (0, .015, 1.596), (.951, .480, .021))
    if lod < 2:
        rod("Kleiderstange", (-.469, .012, 1.520), (.469, .012, 1.520), .012, "stahl",
            (14, 8)[lod])
        for z in (.444, .825):
            p("Wäschefach", (.258, .015, z), (.438, .477, .020))
        p("Fachtrennwand", (.031, .016, .836), (.023, .478, 1.506))
    p("Linke Tür", (-.246, -.228, .978), (.487, .024, 1.782))
    pull(lod, -.051, -.240, 1.005, .125, vertical=True)

    angle = .042
    hinge = .491
    def door_point(offset, front_y, z):
        return (hinge + offset * cos(angle) - front_y * sin(angle),
                -.222 + offset * sin(angle) + front_y * cos(angle), z)

    door = p("Angelehnte Tür", door_point(-.237, 0, .976), (.474, .023, 1.779))
    door.rotation_euler.z = angle
    grip = p("Rechter Griffbügel", door_point(-.436, -.029, 1.004), (.016, .012, .125), "stahl")
    grip.rotation_euler.z = angle
    if lod < 2:
        for z in (.955, 1.053):
            p("Rechter Griffansatz", door_point(-.436, -.018, z), (.013, .014, .014), "stahl")


def build():
    build_levels("wardrobe", _wardrobe)
