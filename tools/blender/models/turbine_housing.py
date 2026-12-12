"""Francis-Aggregat mit Spiralgehäuse, Kupplung und geripptem Generator."""
from math import cos, sin, tau

from lib import build_levels, cylinder, lathe, mesh, rounded_box
from lib.neu_technik import FRONT, X, collar, orient, panel


def volute(lod):
    sections, sides = ((42, 18), (22, 10), (10, 5))[lod]
    verts, faces = [], []
    for i in range(sections+1):
        t = i/sections
        a = tau*(.245+t*.95)
        r = .235+.173*t
        q = .073+.133*t
        for j in range(sides):
            b = tau*j/sides
            d = r+q*cos(b)
            verts.append((.90*q*sin(b), d*cos(a), d*sin(a)))
    # Der tangentiale Zulauf setzt am letzten Querschnitt der Spirale an.
    neck = ((.034, .414, .16, .20), (-.135, .418, -.10, .19), (-.365, .371, -.24, .181),
            (-.551, .309, -.14, .177), (-.630, .305, 0, .177))
    for y, z, slope, q in (neck if lod < 2 else neck[::2]):
        for j in range(sides):
            b = tau*j/sides
            verts.append((q*sin(b), y+q*cos(b)*slope, z+q*cos(b)*(1-slope*slope)**.5))
    for i in range(len(verts)//sides-1):
        for j in range(sides):
            k = (j+1)%sides
            faces.append((i*sides+j, (i+1)*sides+j, (i+1)*sides+k, i*sides+k))
    faces.append(tuple(reversed(range(sides))))
    mesh("Spiralgehäuse", verts, faces, "lack_gruen", (-.548, 0, .745), smooth=True)


def detail(lod):
    n = (32, 16, 8)[lod]
    panel("Fundament", (0, 0, .067), (2.20, 1.60, .134), "beton")
    for y in (-.35, .35):
        panel("Maschinenschiene", (0, y, .178), (1.96, .14, .088), "lack_grau")
    for x, w in ((-.55, .56), (.535, .75)):
        panel("Gussbock", (x, 0, .300), (w, .758, .228), "gusseisen")
    volute(lod)
    cylinder("Deckel", (-.715, 0, .745), .330, .122, "lack_gruen", n, X)
    collar("Saugflansch", (-.880, 0, .745), .298, .188, .225, "gusseisen", n, X)
    collar("Druckstutzen", (-.548, -.639, 1.050), .232, .162, .083, "lack_gruen", n, FRONT)
    cylinder("Kupplungsschutz", (-.072, 0, .745), .178, .445, "lack_gelb", n, X)
    orient(lathe("Generator", (.543, 0, .745), [(.217, -.41), (.31, -.34), (.347, -.271),
           (.347, .274), (.294, .359), (.246, .415)], "lack_gruen", n), X)
    cylinder("Lüfterhaube", (.976, 0, .745), .264, .124, "lack_grau", n, X)
    if lod < 2:
        for i in range((28, 12)[lod]):
            a = tau*i/(28, 12)[lod]
            fin = panel("Kühlsteg", (.55, .35*cos(a), .745+.35*sin(a)), (.561, .051, .014), "lack_gruen")
            fin.rotation_euler.x = a
        for i in range(10 if lod == 0 else 4):
            a = tau*i/(10 if lod == 0 else 4)
            cylinder("Stiftschraube", (-.997, .252*cos(a), .745+.252*sin(a)), .015, .025, "zink", 6, X)
    panel("Klemmenkastenfuß", (.518, 0, 1.114), (.280, .307, .130), "gusseisen")
    rounded_box("Klemmenkasten", (.518, 0, 1.296), (.481, .432, .270), "lack_gruen",
                radius=.025 if lod == 0 else 0, segments=2)
    panel("Deckelfalz", (.518, 0, 1.465), (.505, .456, .070), "lack_gruen")
    if lod == 0:
        cylinder("Kabelstutzen", (.518, -.238, 1.255), .051, .071, "messing", 12, FRONT)
        for x in (-.896, .890):
            for y in (-.345, .345):
                cylinder("Ankerschraube", (x, y, .231), .022, .022, "zink", 6)


def build():
    build_levels("turbine_housing", detail)
