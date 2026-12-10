from functools import partial
from math import pi

from lib import build_levels, cylinder, ring
from lib.moebel_a import panel
from lib.moebel_b import profile
from lib.raum_a import lack, schraube

GELB = "figur_helm"


def detail(lod):
    b = partial(panel, lod)
    n = (24, 16, 8)[lod]
    b("Beschwerter Gummifuß", (0, 0, .032), (.35, .35, .064), "gummi", .019)
    profile("Pfostensockel", (0, 0, 0), [(.093, .064), (.093, .076), (.061, .113), (.056, .135)],
            "blech_schwarz", n)
    for i in range(6):
        cylinder("Warnstreifen", (0, 0, .135 + (i + .5) * .132), .056, .132,
                 GELB if i % 2 == 0 else "blech_schwarz", n)
    profile("Pfostenkappe", (0, 0, 0), [(.056, .927), (.059, .935), (.059, .947), (.044, .954)],
            GELB, n)
    for x in (-.065, .065):
        auge = ring("Kettenöse", (x, 0, .964), .036, .023, .017, "stahl", (20, 12, 8)[lod])
        auge.rotation_euler.x = pi / 2
    if lod < 2:
        for x in (-.117, .117):
            for y in (-.117, .117):
                schraube("Fußschraube", (x, y, .065), .010, (0, 0, 1))
    if lod == 0:
        for x in (-.13, .13):
            b("Sicke im Sockel", (x, 0, .065), (.012, .142, .008), "kunststoff_schwarz", .002)


def build():
    lack(GELB, 0xCBA63A)
    build_levels("barrier_post", detail)
