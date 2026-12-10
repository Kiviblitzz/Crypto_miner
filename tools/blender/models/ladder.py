from functools import partial

from lib import build_levels, cylinder, slats
from lib.moebel_a import beam, panel
from lib.raum_a import schraube


def detail(lod):
    b = partial(panel, lod)
    for sign in (-1, 1):
        for seite in (-1, 1):
            x = sign * (.218 if seite < 0 else .194)
            y = seite * .519
            beam(lod, "Leiterholm", (x, y, .039), (sign * .176, seite * .064, 1.84),
                 .037, .058, "alu")
            b("Rutschfester Fuß", (x, y, .022), (.064, .062, .044), "gummi", .007)
        b("Gelenkplatte", (sign * .179, 0, 1.831), (.068, .228, .101), "stahl")
        beam(lod, "Spreizsicherung", (sign * .195, -.329, .82), (sign * .185, .332, .82),
             .017, .032, "stahl")
        if lod < 2:
            cylinder("Gelenkbolzen", (sign * .218, -.013, 1.837), .022, .017,
                     "alu", (12, 8)[lod], (1, 0, 0))
    b("Standplattform", (0, -.007, 1.867), (.423, .285, .066), "alu", .006)
    for i in range(6):
        z = .29 + .255 * i
        y = -.519 + .455 * (z - .039) / 1.801
        b("Trittstufe", (0, y - .005, z), (.426 - .013 * i, .105, .036), "alu")
        b("Vordere Stufenkante", (0, y - .050, z - .012), (.407 - .013 * i, .017, .043), "stahl")
        if lod < 2:
            slats("Trittrille", (0, y - .002, z + .018), (.384 - .013 * i, .005, .004),
                  "stahl", (4, 2)[lod], .019, 1)
        if lod == 0:
            for x in (-.185 + .006 * i, .185 - .006 * i):
                schraube("Stufenniet", (x, y - .060, z), .005)
    for z, y in ((.42, .423), (1.22, .218)):
        b("Hinterer Querholm", (0, y, z), (.38, .036, .040), "alu")
    if lod < 2:
        beam(lod, "Rückseitiger Diagonalholm", (-.17, .423, .42), (.17, .218, 1.22),
             .023, .017, "stahl")


def build():
    build_levels("ladder", detail)
