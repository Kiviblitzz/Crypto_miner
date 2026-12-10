from functools import partial
from math import cos, exp, sin, tau

from lib import build_levels, cylinder, mesh
from lib.moebel_a import panel
from lib.raum_a import lack, studiovorschau

BLAU = "figur_oberteil"
GRAU = "figur_streifen"


def fass(lod, x, y, boden, mat, drehung):
    n = (24, 14, 8)[lod]
    # Rollreifen, Falz und versenkter Spunddeckel sind Teil der Blechhaut.
    umriss = (
        [(0, .273), (.011, .290), (.024, .290), (.036, .281),
        (.263, .281), (.277, .294), (.304, .294), (.320, .281),
        (.554, .281), (.566, .294), (.592, .294), (.608, .281),
        (.843, .281), (.855, .294), (.877, .294), (.880, .279),
         (.862, .266)],
        [(0, .281), (.021, .294), (.275, .281), (.294, .294), (.319, .281),
         (.571, .281), (.588, .294), (.610, .281), (.880, .292), (.863, .265)],
        [(0, .284), (.293, .294), (.584, .294), (.880, .293)],
    )[lod]
    vertices = []
    for z, r in umriss:
        for i in range(n):
            winkel = i*tau/n
            beule = .015*exp(-((cos(winkel-drehung)-1)/.18)**2 - ((z-.432)/.13)**2)
            radius = r - beule if lod < 2 else r
            vertices.append((radius*cos(winkel), radius*sin(winkel), z))
    faces = [tuple(reversed(range(n)))]
    for j in range(len(umriss)-1):
        a = j*n
        faces.extend((a+i, a+(i+1)%n, a+(i+1)%n+n, a+i+n) for i in range(n))
    faces.append(tuple(range(len(vertices)-n, len(vertices))))
    mesh("Gebördeltes Stahlfass", vertices, faces, mat, (x, y, boden), smooth=True)
    if lod < 2:
        for richtung, radius in ((1, .035), (-1, .024)):
            cylinder("Sechskant-Spund", (x+.15*cos(drehung)*richtung,
                                        y+.15*sin(drehung)*richtung, boden+.869),
                     radius, .014, "stahl", 10 if lod == 0 else 6)
        b = partial(panel, lod)
        b("Inventarschild", (x, y-.282, boden+.476), (.145, .015, .062), "kunststoff_weiss", 0)
        if lod == 0:
            for i in range(3):
                b("Aufdruck", (x-.036, y-.290, boden+.462+i*.013),
                  (.037+i*.014, .001, .004), "blech_schwarz", 0)


def detail(lod):
    b = partial(panel, lod)
    if lod == 2:
        b("Palette", (-.42, -.175, .07), (.80, 1, .14), "holz")
    else:
        for x in (-.741, -.420, -.099):
            b("Kufenbrett", (x, -.175, .015), (.105, 1, .030), "holz")
            for y in (-.56, -.175, .21):
                b("Klotz", (x, y, .065), (.105, .134, .079), "holz")
        for y in (-.614, -.395, -.175, .045, .264):
            b("Palettenbrett", (-.42, y, .122), (.80, .122, .036), "holz", .006)
    fass(lod, -.42, -.19, .14, BLAU, -2.0)
    fass(lod, .526, -.27, 0, GRAU, -1.6)
    fass(lod, .48, .381, 0, BLAU, -2.6)


def build():
    lack(BLAU, 0x48677F)
    lack(GRAU, 0x737B7C)
    build_levels("barrel_set", detail)


def preview(engine):
    studiovorschau("barrel_set", engine, 1.08)
