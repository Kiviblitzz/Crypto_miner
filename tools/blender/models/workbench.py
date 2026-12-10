from functools import partial
from math import cos, sin, tau

from lib.geometry import cylinder, mesh, ring
from lib.hardware import build_levels
from lib.moebel_a import beam, panel, rod


def _pegboard(lod):
    p = partial(panel, lod)
    if lod == 2:
        p("Lochwand", (0, .282, 1.435), (1.89, .026, .676), "holz")
        return
    columns, rows, sides = (31, 11, 6) if lod == 0 else (16, 6, 6)
    width, height = 1.878, .660
    dx, dz = width / columns, height / rows
    outer = ((-1, -1), (0, -1), (1, -1), (1, 1), (0, 1), (-1, 1))
    verts, faces = [], []
    for row in range(rows):
        z = (row + .5) * dz + 1.105
        for column in range(columns):
            x = (column + .5) * dx - width / 2
            start = len(verts)
            verts.extend((x + u * dx / 2, .266, z + v * dz / 2) for u, v in outer)
            verts.extend((x + .007 * cos(tau * (i - 2) / sides), .266,
                          z + .007 * sin(tau * (i - 2) / sides)) for i in range(sides))
            for i in range(sides):
                j = (i + 1) % sides
                faces.append((start + i, start + j, start + sides + j, start + sides + i))
    mesh("Gelochte Hartfaserplatte", verts, faces, "holz")
    p("Dunkler Abstand hinter den Löchern", (0, .297, 1.435),
      (1.894, .013, .679), "blech_schwarz", 0)
    for x in (-.943, .943):
        p("Lochwandrahmen", (x, .279, 1.435), (.027, .045, .680))
    for z in (1.100, 1.770):
        p("Lochwandrahmen", (0, .279, z), (1.871, .043, .020))


def _tools(lod):
    p = partial(panel, lod)
    for x, z, angle in ((-.730, 1.591, .22), (-.573, 1.503, -.17)):
        handle = p("Schraubendreherheft", (x, .235, z), (.043, .033, .115), "kunststoff_grau")
        handle.rotation_euler.y = angle
        rod("Schraubendreherklinge", (x - .118 * sin(angle), .235, z - .118 * cos(angle)),
            (x, .235, z), .008, "stahl", (10, 6)[lod])
    p("Hammerheft", (.104, .224, 1.442), (.047, .035, .273))
    p("Hammerkopf", (.105, .224, 1.575), (.174, .051, .059), "stahl")
    if lod == 0:
        for i in range(3):
            x, z = .392 + i * .135, 1.445 + i * .043
            for h in (z - .090, z + .090):
                handle = ring("Ringschlüsselkopf", (x + (h - z) * .28, .236, h),
                              .028, .016, .014, "stahl", 12)
                handle.rotation_euler.x = tau / 4
            beam(lod, "Ringschlüssel", (x - .020, .237, z - .071), (x + .020, .237, z + .071),
                 .026, .012, "stahl")


def _bench(lod):
    p = partial(panel, lod)
    p("Massive Arbeitsplatte", (0, 0, .864), (2, .7, .072), bevel=.010)
    for x in (-.913, .913):
        for y in (-.268, .268):
            p("Werkbankbein", (x, y, .417), (.103, .102, .834))
        p("Querholm", (x, 0, .260), (.089, .547, .078))
        p("Lochwandpfosten", (x, .320, 1.274), (.068, .059, 1.052))
    p("Untere Ablage", (0, .026, .294), (1.797, .480, .037))
    p("Vordere Zarge", (0, -.289, .769), (1.820, .061, .128))
    p("Hintere Zarge", (0, .291, .761), (1.820, .061, .137))
    _pegboard(lod)
    if lod < 2:
        _tools(lod)

    sides = (20, 12, 8)[lod]
    x = -.610
    cylinder("Schraubstock-Drehteller", (x, -.240, .916), .091, .037, "stahl", sides)
    p("Gusskörper", (x, -.235, .955), (.140, .139, .069), "blech_schwarz", .010)
    for y in (-.319, -.216):
        p("Backenhalter", (x, y, 1.002), (.188, .061, .085), "blech_schwarz", .009)
        p("Spannbacke", (x, y, 1.050), (.175, .046, .022), "stahl")
    rod("Spindel", (x, -.338, .970), (x, -.220, .970), .018, "stahl", sides)
    rod("Knebel", (x - .066, -.341, .917), (x + .066, -.341, 1.022), .007, "stahl", sides)
    if lod == 0:
        for x in (-.849, .849):
            for y in (-.279, .279):
                cylinder("Plattenschraube", (x, y, .899), .007, .002, "stahl", 10)


def build():
    build_levels("workbench", _bench)
