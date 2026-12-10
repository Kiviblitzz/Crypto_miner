"""Eichenregal mit Büchern und gesammelten Kleinigkeiten."""

from functools import partial
from math import cos, sin

from lib import build_levels, cylinder, material, mesh, tube
from lib.moebel_a import beam, panel, rod
from lib.moebel_b import profile
from lib.raum_a import lack, schraube, studiovorschau


def buecher(b, lod):
    x = -.445
    reihe = ((.036, .239, .161, "figur_oberteil"), (.040, .209, .159, "karton"),
             (.026, .184, .137, "figur_hose"), (.046, .245, .182, "pcb_gruen"),
             (.028, .222, .161, "stoff"), (.045, .211, .178, "figur_helm"))
    for i, (w, h, d, farbe) in enumerate(reihe if lod < 2 else reihe[::2]):
        mitte = x+w/2
        b("Einband", (mitte, .059-d/2, .08+h/2), (w, d, h), farbe, .002)
        if lod < 2:
            b("Buchschnitt", (mitte, .054-d/2, .08+h-.001), (w-.008, d-.015, .006),
              "kunststoff_weiss", 0)
        if lod == 0:
            for dz in (.042, .054, h-.027):
                b("Rückenprägung", (mitte, .058-d, .08+h-dz), (w*.67, .001, .003),
                  "gold" if i % 2 == 0 else "kunststoff_weiss", 0)
        x += w+.003
    for i, (w, d, h) in enumerate(((.168, .143, .024), (.145, .131, .020))[:2 if lod < 2 else 1]):
        band = b("Liegendes Buch", (-.098, -.032, .091+i*.022), (w, d, h),
                 ("holz", "figur_oberteil")[i], .002)
        band.rotation_euler.z = -.09+i*.16


def pflanze(lod):
    x, y = .112, -.024
    n = (16, 10, 7)[lod]
    profile("Terrakottatopf", (x, y, .08), [(.039, 0), (.052, .068), (.054, .081),
                                             (.047, .081), (.045, .066)], "karton", n, hollow=True)
    cylinder("Pflanzerde", (x, y, .148), .045, .007, "gummi", n)
    verts, faces = [], []
    for i in range((9, 6, 4)[lod]):
        a = i*2.39996
        dx, dy = cos(a), sin(a)
        r, h = .046+.010*(i % 5), .051+.024*(i % 4)
        breite = .010+.002*(i % 3)
        start = (x, y, .152)
        ende = (x+dx*r, y+dy*r, .158+h)
        mx, my, mz = x+dx*r*.51, y+dy*r*.51, .164+h*.63
        j = len(verts)
        verts.extend([start, (mx-dy*breite, my+dx*breite, mz), (mx, my, mz+.008),
                      (mx+dy*breite, my-dx*breite, mz), ende])
        faces.extend([(j, j+2, j+1), (j+1, j+2, j+4), (j, j+3, j+2), (j+2, j+3, j+4)])
    mesh("Blattrosette", verts, faces, "blatt", smooth=True)


def pokal(lod):
    x, y = .302, .011
    n = (18, 12, 8)[lod]
    profile("Pokalfuß", (x, y, .080), [(.047, 0), (.047, .025), (.042, .030)], "blech_schwarz", n)
    profile("Kelch", (x, y, .108), [(.027, 0), (.012, .023), (.012, .049),
                                     (.031, .060), (.046, .088), (.051, .114),
                                     (.043, .114), (.037, .087), (.020, .063)], "gold", n, hollow=True)
    if lod < 2:
        for s in (-1, 1):
            tube("Pokalhenkel", [(x+s*k, y, z) for k, z in
                                 ((.046,.210), (.070,.217), (.077,.200), (.068,.182), (.042,.169))],
                 .004, "gold", (8, 5)[lod])


def figur(b, lod):
    x, y = .427, -.066
    n = (12, 8, 6)[lod]
    cylinder("Figurensockel", (x, y, .086), .041, .012, "blech_schwarz", n)
    b("Roboterkörper", (x, y, .147), (.050, .030, .047), "figur_hose", .003)
    b("Roboterkopf", (x, y, .190), (.044, .031, .032), "figur_streifen", .004)
    b("Visier", (x, y-.016, .192), (.034, .003, .011), "bildschirm", .001)
    for s in (-1, 1):
        b("Roboterbein", (x+s*.013, y, .112), (.013, .022, .040), "figur_hose", .002)
        if lod < 2:
            rod("Roboterarm", (x+s*.023, y, .159), (x+s*.032, y-.006, .126), .006,
                "alu", n)
    if lod == 0:
        rod("Antenne", (x+.011, y, .201), (x+.020, y, .226), .0025, "stahl", 6)


def detail(lod):
    b = partial(panel, lod)
    b("Regalbrett", (0, -.006, .064), (1, .274, .034), "holz", .006)
    for x in (-.344, .344):
        b("Wandschiene", (x, .136, .034), (.038, .014, .068), "stahl", .002)
        beam(lod, "Regalwinkel", (x, .129, .013), (x, -.077, .051), .022, .014, "stahl")
        if lod == 0:
            schraube("Schraube", (x, .127, .029), .005)
    buecher(b, lod)
    pflanze(lod)
    pokal(lod)
    figur(b, lod)


def build():
    lack("figur_helm", 0x8B594D)
    lack("figur_oberteil", 0x485C66)
    material("blatt").use_backface_culling = False
    build_levels("wall_shelf_books", detail)


def preview(engine):
    studiovorschau("wall_shelf_books", engine, .88)
