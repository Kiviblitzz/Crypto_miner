from functools import partial

from lib import build_levels
from lib.moebel_a import panel
from lib.moebel_b import profile
from lib.raum_a import lack, studiovorschau

ORANGE = "figur_weste"


def detail(lod):
    b = partial(panel, lod)
    n = (28, 16, 8)[lod]
    b("Eckiger Gummifuß", (0, 0, .016), (.30, .30, .032), "gummi", .010)
    profile("Breiter Antritt", (0, 0, 0),
            [(.126, .032), (.126, .045), (.110, .064), (.084, .193)],
            ORANGE, n)
    profile("Unteres Reflexband", (0, 0, 0), [(.084, .193), (.068, .263)], "kunststoff_weiss", n)
    profile("Mittlerer Kegel", (0, 0, 0), [(.068, .263), (.053, .335)], ORANGE, n)
    profile("Oberes Reflexband", (0, 0, 0), [(.053, .335), (.039, .402)], "kunststoff_weiss", n)
    profile("Kegelform mit Grifföffnung", (0, 0, 0),
            [(.039, .402), (.023, .493), (.018, .50), (.013, .50), (.012, .485), (.019, .402)],
            ORANGE, n, hollow=True)
    if lod < 2:
        for x in (-.112, .112):
            b("Fußsicke", (x, 0, .033), (.009, .20, .007), "gummi", .002)
    if lod == 0:
        for x in (-.121, .121):
            for y in (-.121, .121):
                b("Stapelnase", (x, y, .034), (.021, .021, .009), "gummi", .003)


def build():
    lack(ORANGE, 0xD2642B)
    build_levels("traffic_cone", detail)


def preview(engine):
    studiovorschau("traffic_cone", engine, 1.12)
