"""Kellerlichtschacht. Die Vorderseite zeigt nach -Y, die Öffnung nach oben."""

from functools import partial
from math import cos, sin
from random import Random

from lib import mesh
from lib.ausstattung_c import hof_farbmaterial, vorderansicht
from lib.moebel_a import panel
from lib.moebel_b import glass, levels
from models.hof_fassade import Hof, linear


def schacht(lod):
    beton = Hof()
    beton.mauer(0, .151, 0, .8, .048, .5, 0x8F918B)
    beton.mauer(0, .029, 0, .8, .196, .044, 0x686860)
    for x in (-.368, .368):
        beton.mauer(x, .029, .044, .064, .196, .456, 0x81847C)
    stufen = ((.044, 0x666961), (.13, 0x77796F), (.236, 0x888C83),
              (.333, 0x969990), (.439, 0xA1A59C), (.5, 0xBEC1B7))
    for (z, unten), (oben, hell) in zip(stufen, stufen[1:]):
        beton.schild(0, .126, z, .672, oben-z, unten)
        beton.farben[-2:] = [(*linear(hell), 1)]*2
    beton.schild(0, .125, .243, .672, .005, 0x71766F)
    if lod < 2:
        beton.schild(0, .125, .102, .672, .004, 0x58574F)
        beton.schild(-.16, .125, .111, .003, .13, 0x717064)
        beton.schild(.19, .125, .249, .004, .149, 0x9B9787)

    rng = Random(880)
    for i in range((18, 9, 1)[lod]):
        x, y = rng.uniform(-.305,.31), rng.uniform(-.041,.103)
        z = .046+i*.00012
        a = rng.uniform(0,6.28)
        r, w = rng.uniform(.009,.028), rng.uniform(.003,.011)
        dx, dy = cos(a), sin(a)
        beton.teil([(x-r*dx,y-r*dy,z), (x+w*dy,y-w*dx,z), (x+r*dx,y+r*dy,z+.002),
                    (x-w*dy,y+w*dx,z), (x,y,z+.004)], [(0,1,4),(1,2,4),(2,3,4),(3,0,4)],
                   (0x936E42,0x60462F,0x996B46,0x766737)[i % 4])
    suffix = f"_lod{lod}" if lod else ""
    return beton.objekt("Schachtbeton" + suffix)


def detail(lod, stage):
    b = partial(panel, lod)
    schacht(lod).parent = stage
    for z in (.025, .475):
        b("Fensterrahmen", (0, -.129, z), (.8, .092, .050), "kunststoff_weiss", .004)
        b("Dichtung", (0, -.113, z + (.023 if z < .25 else -.023)),
          (.716, .021, .010), "gummi", .001)
    for x in (-.375, .375):
        b("Seitliches Fensterprofil", (x, -.129, .250), (.050, .092, .40), "kunststoff_weiss", .004)
        b("Seitliche Dichtung", (x*.931, -.113, .250), (.010, .021, .40), "gummi", .001)
    glass(b("Fensterglas", (0, -.096, .250), (.708, .005, .400), "glas", 0))
    for z in (.114, .383):
        b("Gitterquerriegel", (0, -.056, z), (.725, .019, .025), "stahl", .002)
    for i in range(-4, 5, 1 if lod == 0 else 2):
        b("Gitterstab", (i*.077, -.055, .250), (.015, .015, .403), "stahl", .002)
    punkte, flaechen = [], []
    for i in range(-3, 4, 1 if lod < 2 else 3):
        x, start = i*.094, len(punkte)
        punkte.extend([(x-.006, -.067, .469), (x+.006, -.067, .469),
                       (x+.006, .127, .469), (x-.006, .127, .469),
                       (x-.006, -.067, .481), (x+.006, -.067, .481),
                       (x+.006, .127, .481), (x-.006, .127, .481)])
        flaechen.extend([(start+3, start+2, start+1, start),
                         (start, start+1, start+5, start+4),
                         (start+4, start+5, start+6, start+7)])
    mesh("Schachtrost", punkte, flaechen, "stahl")
    if lod < 2:
        b("Fenstergriff", (.302, -.160, .243), (.018, .021, .097), "alu", .003)


def build():
    hof_farbmaterial()
    levels("light_well", detail)


def preview(engine):
    vorderansicht("light_well", engine, (-.19, -1, .17), .85, vertexfarben=True)
