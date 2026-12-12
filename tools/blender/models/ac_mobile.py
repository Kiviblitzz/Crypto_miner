"""Rollbarer Monoblock mit geblasener Haube und stehendem Faltenbalg."""
from math import pi

from lib import build_levels, cylinder, lathe, tube
from lib.neu_technik import X, casing, collar, digits, panel, vanes

BEVEL = 0


def detail(lod):
    for x in (-.166, .166):
        for y in (-.165, .025):
            cylinder("Doppelrolle", (x, y, .028), .028, .038, "gummi", (12, 8, 4)[lod], X)
            if lod < 2:
                panel("Gabel", (x, y, .053), (.027, .032, .039), "zink")
    casing("Tropfwanne", (0, -.071, 0), [(.045, .384, .264, .05), (.086, .435, .301, .055)],
           "kunststoff_grau", 1)
    casing("Blasform", (0, -.070, 0), [(.076, .423, .283, .061), (.19, .454, .31, .065),
           (.61, .470, .320, .067), (.752, .457, .306, .068)], "kunststoff_weiss", (3, 2, 1)[lod])
    casing("Bedienhaube", (0, -.070, 0), [(.752, .457, .306, .068), (.785, .446, .294, .065),
           (.795, .413, .264, .056)], "kunststoff_beige", (3, 2, 1)[lod])
    panel("Folientastatur", (0, -.105, .797), (.252, .078, .006), "kunststoff_grau")
    panel("LCD", (-.049, -.105, .799), (.094, .046, .002), "bildschirm")
    if lod == 0:
        digits("Temperatur", (-.049, -.105, .8004), "23", .033, "kunststoff_weiss").rotation_euler.x = -pi/2
    for x in ((.035, .072, .106) if lod < 2 else ()):
        cylinder("Kurzhubtaste", (x, -.106, .798), .010, .004, "kunststoff_weiss", 8)
    panel("Ausblasöffnung", (0, -.228, .609), (.312, .008, .130), "kunststoff_schwarz")
    vanes("Schwenklamellen", (0, -.231, .609), .298, .122, (7, 4, 3)[lod], .008, "alu")
    if lod < 2:
        for x in (-.145, .145):
            panel("Ansaugkassette", (x, -.219, .293), (.057, .014, .194), "kunststoff_grau")
            vanes("Filterrippen", (x, -.228, .294), .053, .188, (12, 6)[lod], .009, "kunststoff_weiss")
    n = (12, 8, 8)[lod]
    path = [(-.107, .065, .331), (-.107, .143, .331), (-.107, .181, .367), (-.107, .181, .420)]
    tube("Abluftbogen", path if lod < 2 else path[::3], .049, "kunststoff_grau", n)
    steps = (9, 5, 1)[lod]
    profile = [(.046, .415)]
    for i in range(steps):
        z = .417+i*.369/steps
        profile.extend([(.054, z), (.047, z+.20*.369/steps)])
    profile.extend([(.047, .786), (.042, .786), (.042, .415)])
    lathe("Spiralschlauch", (-.107, .181, 0), profile, "kunststoff_beige", n, hollow=True)
    collar("Steckkragen", (-.107, .181, .790), .054, .043, .020, "kunststoff_grau", n)


def build():
    build_levels("ac_mobile", detail)
