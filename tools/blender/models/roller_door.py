from functools import partial

from lib import build_levels, cylinder, mesh
from lib.moebel_a import panel
from lib.nachtrag import branch
from lib.raum_a import schraube, studiovorschau


def detail(lod):
    b = partial(panel, lod)
    for x in (-1.396, 1.396):
        b("Führungsschiene", (x, -.063, 1.49), (.139, .126, 2.98), "stahl", .006)
        b("Schienenschatten", (x, -.129, 1.49), (.043, .010, 2.98), "blech_schwarz")
        if lod < 2:
            b("Schienenfalz", (x - .032, -.135, 1.49), (.020, .018, 2.98), "alu")
        if lod == 0:
            for z in (.16, .69, 1.36, 2.03, 2.73):
                schraube("Schienenbefestigung", (x + .044, -.129, z), .009)
    b("Rollkasten", (0, -.125, 3.035), (3.0, .25, .330), "blech_schwarz", .006)
    b("Revisionsdeckel", (0, -.235, 3.040), (2.932, .027, .255), "stahl", .006)
    if lod < 2:
        b("Revisionstrennfuge", (0, -.249, 3.130), (2.879, .002, .004), "blech_schwarz", 0)
    if lod == 0:
        for x in (-1.41, -.71, 0, .71, 1.41):
            schraube("Deckelschraube", (x, -.249, 3.156), .006)
    b("Tastergehäuse", (1.435, -.150, 1.234), (.090, .059, .220), "kunststoff_grau")
    for z, mat in ((1.281, "kunststoff_weiss"), (1.193, "blech_schwarz")):
        cylinder("Taster", (1.435, -.180, z), .022, .017, mat, (16, 10, 6)[lod], (0, -1, 0))
    if lod == 0:
        b("Tasterzuleitung", (1.452, -.139, 1.858), (.017, .024, 1.028), "kunststoff_schwarz")


def lamellen(lod):
    b = partial(panel, lod)
    anzahl = (30, 20, 10)[lod]
    h = 2.855 / anzahl
    profil = [(-.016, -2.874)]
    for i in range(anzahl):
        z = -2.874 + i * h
        profil.extend(((-.0275, z + .005), (-.0275, z + h - .005), (-.016, z + h)))
    verts = [(x, y, z) for y, z in profil for x in (-1.34, 1.34)]
    faces = [(i, i + 1, i + 3, i + 2) for i in range(0, len(verts) - 2, 2)]
    i = len(verts)
    verts.extend((x, .0275, z) for z in (-2.874, -.019) for x in (-1.34, 1.34))
    faces.append((i, i + 2, i + 3, i + 1))
    mesh("Gefalteter Torpanzer", verts, faces, "stahl")
    b("Untere Abschlussleiste", (0, -.004, -2.869), (2.71, .069, .067), "blech_schwarz")
    b("Dichtlippe", (0, -.006, -2.901), (2.687, .048, .018), "gummi")


def build():
    build_levels("roller_door", detail)
    branch("door", lamellen, (0, -.065, 2.91))


def preview(engine):
    studiovorschau("roller_door", engine, 1.18)
