"""Gemeinsame Bauteile für die offenen Mining-Rahmen."""

import math

from .geometry import box, cylinder, empty, mesh, tube
from .hardware import build_levels, fan


def panel(lod, name, at, size, material, bevel=.0015):
    return box(name, at, size, material, (bevel, bevel / 2, 0)[lod])


def socket(lod, name, at, size, surround="stahl", side=-1):
    """Buchse in einer senkrechten Blende, entlang der Y-Achse."""
    x, y, z = at
    w, d, h = size
    panel(lod, name, at, size, surround, .0008)
    box("Buchsenöffnung", (x, y + side * d / 2, z), (w * .72, .001, h * .65),
        "kunststoff_schwarz", 0)


def _profile(lod, name, at, length, axis, material):
    if lod or material != "alu":
        size = [.02, .02, .02]
        size[axis] = length
        return panel(lod, name, at, size, material)

    # Vier Nuten im Querschnitt. Die zwei inneren Schultern halten die Nutsteine.
    edge = [(-.009, -.010), (-.003, -.010), (-.003, -.008), (-.005, -.008),
            (-.005, -.005), (.005, -.005), (.005, -.008), (.003, -.008),
            (.003, -.010), (.009, -.010)]
    cross = []
    for _ in range(4):
        cross.extend(edge)
        edge = [(-y, x) for x, y in edge]
    n = len(cross)
    verts = [(x, y, z) for z in (-length / 2, length / 2) for x, y in cross]
    faces = [list(reversed(range(n))), list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, j + n, i + n))
    obj = mesh(name, verts, faces, material, at)
    if axis == 0:
        obj.rotation_euler.y = math.pi / 2
    if axis == 1:
        obj.rotation_euler.x = math.pi / 2
    return obj


def build_rig(name, count, pitch, width, height, steel=False):
    """Rahmen mit freien Einbauplätzen. Vorderkante an der oberen Kartenleiste."""
    material = "blech_schwarz" if steel else "alu"
    x_end, y_end = width / 2 - .022, .208
    card_y, card_z = -.162, height - .052
    gpu_x = [(i - (count - 1) / 2) * pitch for i in range(count)]
    mobo_x = -.08 if count == 6 else 0
    psu_x = (width / 2 - .155,) if count == 6 else (width / 2 - .155, -width / 2 + .155)

    def detail(lod):
        def rail(at, length, axis):
            _profile(lod, "Nutprofil" if not steel else "Stahlprofil", at, length, axis, material)

        for x in (-x_end, x_end):
            for y in (-y_end, y_end):
                panel(lod, "Gummifuß", (x, y, .009), (.044, .044, .018), "gummi")
                rail((x, y, (height + .008) / 2), height - .028, 2)
            for z in (.039, height - .010):
                rail((x, 0, z), 2 * y_end + .02, 1)
        for y in (-y_end, y_end):
            rail((0, y, .039), 2 * x_end - .02, 0)
        for y in (.026, .116):
            box("Auflageschiene", (0, y, .0395), (2 * x_end - .02, .020, .020),
                material, .001 if lod == 0 else 0)
        rail((0, card_y, card_z), 2 * x_end - .02, 0)
        rail((0, .142, height - .010), 2 * x_end - .02, 0)
        box("Riser-Schiene", (0, .105, height - .075),
            (2 * x_end - .02, .023, .030), material, .001 if lod == 0 else 0)
        if lod == 0:
            for x in (-x_end, x_end):
                box("Riser-Schienenhalter", (x, .105, height - .044),
                    (.018, .023, .080), material, .001)

        panel(lod, "Mainboard-Träger", (mobo_x, .018, .054), (.325, .266, .009), "stahl")
        for x in psu_x:
            panel(lod, "Netzteilwanne", (x, .103, .052), (.176, .208, .010), material)
            if lod < 2:
                for sign in (-1, 1):
                    panel(lod, "Netzteil-Anschlag", (x + sign * .082, .103, .066),
                          (.010, .200, .019), material)
        if lod < 2:
            for x in (mobo_x - .134, mobo_x + .134):
                for y in (-.084, .120):
                    cylinder("Abstandshalter", (x, y, .064), .0045, .012, "gold", 8)
            for x in (-x_end, x_end):
                for y in (-y_end, y_end):
                    sign = 1 if x < 0 else -1
                    for z in (.057, height - .038):
                        panel(lod, "Winkelblech", (x + sign * .019, y, z),
                              (.053, .012, .027), "stahl")
                        if lod == 0:
                            for dx in (0, .028):
                                cylinder("Winkelschraube", (x + sign * dx, y - .007, z),
                                         .004, .003, "alu", 8, (0, -1, 0))
            for i, x in enumerate(gpu_x):
                panel(lod, "Kartenhalter", (x, card_y, card_z + .013),
                      (.027, .036, .007), "stahl")
                if lod == 0:
                    cylinder("Rändelschraube", (x - .008, card_y - .008, card_z + .019),
                             .0038, .006, "alu", 8)
                    end = mobo_x + (i - (count - 1) / 2) * .022
                    tube("Riser-Kabel", [(x, .087, height - .063), (x, .068, height - .071),
                         (x, .058, height - .103), (x, .069, height - .133),
                         (x, .074, height - .158), ((x + end) / 2, .049, .103),
                         (end, -.012, .066)], .0032, "gummi", 6)
                    box("Riser-Stecker", (x, .104, height - .054), (.016, .032, .012),
                        "pcb_gruen", .001)
        if steel:
            for z in (.111, .239):
                rail((0, -.191, z), 2 * x_end - .02, 0)
            for i, x in enumerate((-.504, -.168, .168, .504)):
                fan(f"f{i}", (x, -.197, .175), .12, .024, (0, -1, 0), lod,
                    grill=lod < 2, frame=lod < 2, blades=7)

    build_levels(name, detail)
    empty("slot_mobo", (mobo_x, .018, .070))
    for i, x in enumerate(psu_x):
        empty("slot_psu" if i == 0 else "slot_psu1", (x, .103, .057))
    for i, x in enumerate(gpu_x):
        empty(f"slot_gpu{i}", (x, card_y, card_z + .017))
