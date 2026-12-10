from functools import partial
from math import cos, sin, tau

from lib import build_levels, cylinder, mesh, tube
from lib.moebel_a import panel
from lib.moebel_b import profile
from lib.raum_a import lack, schraube, studiovorschau

GRUEN = "figur_oberteil"
ACHSE = (1, 0, 0)


def spirale(lod):
    """Der Spiralquerschnitt wächst zum tangentialen Einlauf hin."""
    laengs, quer = ((38, 20), (22, 12), (12, 6))[lod]
    verts = []
    for i in range(laengs + 1):
        t = i / laengs
        a = tau * (.20 + t * .98)
        r = .231 + .171 * t
        q = .099 + .118 * t
        for j in range(quer):
            b = tau * j / quer
            w = r + q * sin(b)
            verts.append((.83 * q * cos(b), w * cos(a), w * sin(a)))
    faces = [tuple(reversed(range(quer)))]
    for i in range(laengs):
        for j in range(quer):
            a, b = i * quer + j, i * quer + (j + 1) % quer
            faces.append((a, b, b + quer, a + quer))
    faces.append(tuple(range(laengs * quer, (laengs + 1) * quer)))
    mesh("Spiralkammer", verts, faces, GRUEN, (-.586, 0, .73), smooth=True)


def detail(lod):
    b = partial(panel, lod)
    n = (28, 16, 8)[lod]
    b("Fundamentplatte", (0, 0, .061), (2.20, 1.6, .122), "stahl", .017)
    b("Maschinenschlitten", (.041, 0, .168), (1.971, 1.165, .132), "blech_schwarz", .016)
    b("Turbinenfüße", (-.57, 0, .294), (.614, .610, .152), GRUEN)
    b("Generatorfüße", (.613, 0, .300), (.755, .620, .172), GRUEN)
    spirale(lod)
    achsz = .73
    cylinder("Seitendeckel", (-.806, 0, achsz), .348, .161, GRUEN, n, ACHSE)
    cylinder("Deckelflansch", (-.886, 0, achsz), .364, .045, "stahl", n, ACHSE)
    cylinder("Wellenlager", (-.963, 0, achsz), .154, .142, GRUEN, n, ACHSE)
    einlauf = [(-.586, .186, 1.089), (-.586, .085, 1.124), (-.586, -.080, 1.140),
               (-.586, -.255, 1.111), (-.586, -.422, 1.038), (-.586, -.602, 1.014),
               (-.586, -.663, 1.014)]
    tube("Tangentialstutzen", einlauf if lod < 2 else einlauf[::3], .201,
         GRUEN, (24, 14, 6)[lod])
    cylinder("Einlassflansch", (-.586, -.680, 1.014), .268, .070, "stahl", n, (0, -1, 0))
    cylinder("Einlassdichtung", (-.586, -.719, 1.014), .215, .011, "gummi", n, (0, -1, 0))
    cylinder("Wellenabdeckung", (-.11, 0, achsz), .205, .482, "blech_schwarz", n, ACHSE)
    motor = profile("Generatorgehäuse", (.604, 0, achsz),
                    [(.233, -.402), (.294, -.372), (.308, -.326),
                     (.308, .326), (.289, .38), (.225, .409)], GRUEN, n)
    motor.rotation_euler.y = tau / 4
    cylinder("Lüfterhaube", (1.017, 0, achsz), .247, .113, "blech_schwarz", n, ACHSE)
    if lod < 2:
        count = (26, 12)[lod]
        for i in range(count):
            angle = tau * i / count
            rippe = b("Kühlrippe", (.605, .312 * cos(angle), achsz + .312 * sin(angle)),
                      (.57, .025, .049), GRUEN, .004)
            rippe.rotation_euler.x = angle - tau / 4
    b("Klemmenkastenfuß", (.556, .012, 1.10), (.395, .358, .152), GRUEN)
    b("Klemmenkasten", (.556, .012, 1.295), (.46, .449, .269), GRUEN, .017)
    b("Klemmenkastendeckel", (.556, .012, 1.465), (.483, .469, .070), GRUEN, .013)
    if lod == 0:
        for i in range(12):
            a = tau * i / 12
            schraube("Deckelschraube", (-.914, .327 * cos(a), achsz + .327 * sin(a)), .013, (-1, 0, 0))
            schraube("Flanschschraube", (-.586 + .238 * cos(a), -.718, 1.014 + .238 * sin(a)), .013)
        for x in (-.94, .94):
            for y in (-.59, .59):
                schraube("Fußschraube", (x, y, .13), .024, (0, 0, 1))


def build():
    lack(GRUEN, 0x3A6256)
    build_levels("turbine_housing", detail)


def preview(engine):
    studiovorschau("turbine_housing", engine, 1.10)
