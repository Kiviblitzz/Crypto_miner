from math import cos, sin, tau

from lib import build_levels, cylinder, fan, mesh, slats, tube
from lib.technik_b import auslassblende, duese, panels, schutzkorb


def waben(name, at, width, columns, rows, side=None):
    radius = width / (1.75 * columns)
    verts, faces = [], []
    for row in range(rows):
        z = (row - (rows - 1) / 2) * radius * 1.50
        for column in range(columns):
            x = (column - (columns - 1) / 2 + (.24 if row % 2 else -.24)) * radius * 1.75
            start = len(verts)
            for scale in (1, .73):
                for i in range(6):
                    angle = tau * (i + .5) / 6
                    u, v = x + radius * scale * cos(angle), z + radius * scale * sin(angle)
                    verts.append((0, side * u, v) if side else (-u, 0, v))
            for i in range(6):
                j = (i + 1) % 6
                faces.append((start + i, start + j, start + j + 6, start + i + 6))
    mesh(name, verts, faces, "karton", at)


def detail(lod):
    shell = panels(lod, "blech_weiss", .008)
    for x in (-.57, .57):
        shell("Standkufe", (x, 0, .035), (.202, .948, .070), "blech_schwarz")
    shell("Wasserwanne", (0, .049, .212), (1.470, .856, .300))
    shell("Oberhaube", (0, 0, 1.812), (1.470, .970, .176))
    for x in (-.697, .697):
        for y in (-.445, .445):
            shell("Gefalztes Eckprofil", (x, y, 1.055), (.065, .061, 1.46))
    for side in (-1, 1):
        shell("Wabenblock", (side * .693, .037, 1.014), (.065, .755, 1.264), "holz")
        for z in (.389, 1.638):
            shell("Padschiene", (side * .729, .036, z), (.006, .770, .053), "blech_schwarz")
        if lod < 2:
            waben("Verdunstungspad seitlich", (side * .730, .031, 1.013), .691,
                  (11, 4)[lod], (22, 9)[lod], side)
    shell("Wabenblock hinten", (0, .442, 1.014), (1.310, .062, 1.264), "holz")
    if lod < 2:
        waben("Verdunstungspad hinten", (0, .476, 1.013), 1.267,
              (21, 8)[lod], (22, 9)[lod])
        slats("Padsicherung", (0, .479, 1.013), (.013, .010, 1.282),
              "stahl", (5, 3)[lod], .241)
    for x in (-.625, .625):
        shell("Seitliche Frontblende", (x, -.436, 1.030), (.212, .088, 1.415))
    for z in (.483, 1.624):
        shell("Frontfalz", (0, -.440, z), (1.132, .076, .169))
    auslassblende("Lüfterblech", (0, -.449, 1.056), (1.163, 1.151), .495, lod, "blech_schwarz")
    duese("Ausblaskanaldüse", (0, -.424, 1.056), .520, .472, .096,
          "kunststoff_schwarz", (40, 20, 10)[lod])
    fan("blades", (0, -.397, 1.056), 1.064, .074, (0, -1, 0), lod, blades=7, frame=False)
    if lod < 2:
        schutzkorb("Ausblasschutz", (0, -.472, 1.056), .474, lod, depth=.008)
        shell("Revisionsgriff", (.526, -.386, .215), (.110, .018, .035), "kunststoff_grau")
    tube("Wasserzulauf", [(-.632, -.403, .183), (-.632, -.360, .183),
                         (-.632, -.340, .162), (-.632, -.340, .095)], .016, "kupfer", (12, 8, 6)[lod])
    cylinder("Wasserkupplung", (-.632, -.431, .183), .024, .053, "stahl",
             (16, 10, 8)[lod], (0, -1, 0))
    shell("Ventilschaft", (-.632, -.409, .206), (.022, .022, .028), "stahl")
    shell("Absperrhebel", (-.603, -.409, .219), (.075, .016, .009), "kunststoff_grau")


def build():
    build_levels("cooler_evap", detail)
