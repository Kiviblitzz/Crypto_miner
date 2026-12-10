from functools import partial
from math import cos, sin, tau

from lib import build_levels, cylinder, tube
from lib.moebel_a import panel, rod
from lib.raum_a import deckenvorschau, lack


def detail(lod):
    b = partial(panel, lod)
    n = (8, 6, 4)[lod]
    for x in (-.734, .734):
        cylinder("Deckenanker", (x, 0, -.012), .026, .024, "stahl", n)
        cylinder("Gewindestange", (x, 0, -.312), .008, .599, "stahl", n)
        b("Tragjoch", (x, 0, -.608), (.041, .3, .025), "stahl")
        if lod < 2:
            for z in (-.032, -.634):
                cylinder("Mutter", (x, 0, z), .016, .012, "stahl", 6)
        if lod == 0:
            for z in (-.068, -.59):
                tube("Sichtbares Gewinde", [(x + .008 * cos(tau * i / 8),
                     .008 * sin(tau * i / 8), z + .00075 * i) for i in range(33)],
                     .0014, "alu", 4)
    for y in (-.145, .145):
        for z in (-.695, -.606):
            rod("Längsdraht", (-.995, y, z), (.995, y, z), .005, "stahl", n)
    if lod < 2:
        for y in (-.095, -.048, 0, .048, .095):
            rod("Bodendraht", (-.995, y, -.695), (.995, y, -.695), .0045, "stahl", n)
    anz = (21, 11, 5)[lod]
    for i in range(anz):
        x = -.995 + 1.99 * i / (anz - 1)
        tube("Drahtbügel", [(x, -.145, -.602), (x, -.145, -.686), (x, -.134, -.695),
                          (x, .134, -.695), (x, .145, -.686), (x, .145, -.602)],
             .0045, "stahl", (6, 5, 4)[lod])
    kabel = [(-.095, .014, "gummi"), (-.068, .010, "gummi"), (-.038, .016, "figur_oberteil"),
             (.004, .011, "figur_helm"), (.041, .017, "gummi"), (.084, .013, "figur_oberteil")]
    for i, (y, r, mat) in enumerate(kabel if lod < 2 else kabel[::2] + [kabel[3]]):
        teile = (14, 8, 3)[lod]
        tube("Kabel", [(-.993 + 1.986 * j / teile, y + .008 * sin(tau * j / teile + i),
                        -.691 + r + .005 * sin(tau * j / teile + i / 2))
                       for j in range(teile + 1)], r, mat, n)
    if lod == 0:
        for x in (-.56, .12, .68):
            b("Kabelbinder", (x, -.004, -.661), (.012, .206, .005), "kunststoff_schwarz", 0)


def build():
    lack("figur_oberteil", 0x2F587E)
    lack("figur_helm", 0xC4A43F)
    build_levels("cable_tray", detail)


def preview(engine):
    deckenvorschau("cable_tray", engine, -.70)
