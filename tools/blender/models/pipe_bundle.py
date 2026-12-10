from functools import partial

from mathutils import Vector

from lib import build_levels, cylinder, ring
from lib.moebel_a import beam, panel
from lib.raum_a import lack, schraube

DAEMMUNG = "figur_streifen"


def schelle(x, y, z, radius, lod):
    n = (16, 10)[lod]
    obj = ring("Zweiteilige Rohrschelle", (x, y, z), radius+.009, radius-.001,
               .037, "stahl", n)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((1, 0, 0)))
    if lod == 0:
        for s in (-1, 1):
            box = panel(lod, "Schellenlasche", (x, y+s*(radius+.011), z),
                        (.037, .025, .009), "stahl", .002)
            schraube("Schellenschraube", box.location + Vector((0, 0, .009)), .007, (0, 0, 1))


def detail(lod):
    b = partial(panel, lod)
    n = (24, 14, 8)[lod]
    achse = (1, 0, 0)
    b("Konsolenschiene", (0, 0, .078), (.080, .45, .039), "blech_schwarz")
    b("Anschraubplatte", (0, .210, .060), (.142, .030, .12), "stahl")
    beam(lod, "Konsolendiagonale", (0, .204, .018), (0, -.132, .071), .042, .023, "stahl")
    for x in (-.49, .49):
        b("Schellenschwelle", (x, 0, .096), (.061, .380, .025), "blech_schwarz")
    for y, z, radius, mat in ((-.143, .166, .039, "kupfer"), (0, .169, .052, "stahl"),
                              (.128, .182, .073, DAEMMUNG)):
        cylinder("Rohr", (0, y, z), radius, 2, mat, n, achse)
        if lod < 2:
            for x in (-.49, .49):
                schelle(x, y, z, radius, lod)
                b("Schellenfuß", (x, y, .111), (.044, .045, .032), "stahl")
            x = -.742 if mat == DAEMMUNG else .663
            cylinder("Falz der Dämmung" if mat == DAEMMUNG else "Pressmuffe",
                     (x, y, z), radius+.004, .022 if mat == DAEMMUNG else .077,
                     "alu" if mat == DAEMMUNG else mat, n, achse)
        if lod == 0 and mat == DAEMMUNG:
            b("Längsnaht der Dämmung", (0, y, z+radius), (1.96, .010, .003), "alu", 0)
            for x in (-.85, .27, .824):
                cylinder("Wickelband", (x, y, z), radius+.002, .015, "alu", n, achse)
    if lod == 0:
        for x in (-.044, .044):
            schraube("Ankerkopf", (x, .194, .039), .008)


def build():
    lack(DAEMMUNG, 0x898A81)
    build_levels("pipe_bundle", detail)
