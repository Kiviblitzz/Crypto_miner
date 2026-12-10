from math import cos, sin, tau

from lib import cylinder, ring
from lib.moebel_a import rod
from lib.moebel_b import levels, profile
from lib.raum_b import panels, pivot


def detail(lod, stage):
    p = panels(lod)
    sides = (32, 16, 8)[lod]
    for i in range(4):
        a = tau * i / 4
        x, y = cos(a), sin(a)
        rod("Spreizbein", (.150 * x, .150 * y, .020), (.035 * x, .035 * y, .367),
            .017, "stahl", (12, 8, 4)[lod])
        cylinder("Gummifuß", (.154 * x, .154 * y, .018), .021, .036, "gummi", (12, 8, 4)[lod])
    ring("Fußring", (0, 0, .180), .140, .124, .015, "stahl", sides)
    cylinder("Standrohr", (0, 0, .358), .036, .165, "blech_schwarz", sides)
    cylinder("Sitzspindel", (0, 0, .492), .018, .185, "stahl", sides)
    if lod < 2:
        for i in range((8, 4)[lod]):
            ring("Spindelgang", (0, 0, .447 + i * (.009, .019)[lod]), .021, .017, .004,
                 "stahl", (16, 8)[lod])
        p("Klemmhebel", (.056, 0, .413), (.099, .018, .019), "gummi", .004)
    seat = pivot(stage, "spin_seat", (0, 0, .571))
    cylinder("Sitzteller", (0, 0, -.021), .142, .032, "holz", sides).parent = seat
    profile("Runder Polstersitz", (0, 0, 0),
            [(.143, -.020), (.163, -.013), (.171, .002), (.169, .014), (.156, .025), (.124, .029)],
            "stoff", sides).parent = seat
    if lod < 2:
        ring("Umlaufender Keder", (0, 0, -.001), .172, .166, .004, "gummi", sides).parent = seat


def build():
    levels("stool", detail)
