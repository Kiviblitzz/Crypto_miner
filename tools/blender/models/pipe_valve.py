from functools import partial
from math import cos, sin, tau

from lib import build_levels, cylinder, empty, ring
from lib.moebel_a import panel, rod
from lib.moebel_b import profile
from lib.raum_a import fuellen, lack

BLAU = "figur_oberteil"
ACHSE = (1, 0, 0)


def detail(lod):
    b = partial(panel, lod)
    n = (28, 16, 8)[lod]
    cylinder("Wasserrohr", (0, 0, .294), .15, 1.986, "stahl", n, ACHSE)
    for x in (-.71, .71):
        b("Standplatte", (x, 0, .022), (.22, .50, .044), "stahl")
        b("Auflager", (x, 0, .105), (.113, .258, .16), "blech_schwarz")
        schelle = ring("Rohrauflager", (x, 0, .294), .166, .148, .065, "stahl", n)
        schelle.rotation_euler.y = tau / 4
        if lod == 0:
            for y in (-.196, .196):
                cylinder("Fundamentschraube", (x, y, .052), .019, .016, "stahl", 6)
    for x in (-.976, -.253, .253, .976):
        if lod == 2 and abs(x) > .9:
            continue
        cylinder("Flansch", (x, 0, .294), .190, .048, "stahl", n, ACHSE)
        if lod == 0:
            for i in range(8):
                a = tau * i / 8
                cylinder("Flanschbolzen", (x, .170 * cos(a), .294 + .170 * sin(a)),
                         .012, .066, "alu", 6, ACHSE)
    cylinder("Schieberkörper", (0, 0, .294), .186, .445, BLAU, n, ACHSE)
    profile("Ventilhaube", (0, 0, 0), [(.157, .384), (.152, .457), (.128, .49),
                                    (.075, .52), (.065, .54)], BLAU, n)
    b("Deckelflansch", (0, 0, .474), (.337, .276, .045), BLAU, .009)
    cylinder("Stopfbuchse", (0, 0, .549), .055, .049, "stahl", n)
    cylinder("Spindel", (0, 0, .595), .021, .091, "alu", n)
    rad = empty("spin_wheel", (0, 0, .660))
    teile = [ring("Handradkranz", (0, 0, 0), .179, .145, .034, "figur_weste", n),
             cylinder("Handradnabe", (0, 0, 0), .045, .055, "figur_weste", n)]
    for i in range((5, 4, 3)[lod]):
        a = tau * i / (5, 4, 3)[lod]
        teile.append(rod("Handradspeiche", (0, 0, 0), (.160 * cos(a), .160 * sin(a), 0),
                         .011, "figur_weste", (10, 8, 4)[lod]))
    fuellen(rad, teile, "Handrad")


def build():
    lack(BLAU, 0x38647E)
    lack("figur_weste", 0x983B34)
    build_levels("pipe_valve", detail)
