from math import cos, sin, tau

import bpy
from mathutils import Vector

from lib import box, build_levels, cylinder, empty, fan, mesh, ring, slats, tube
from lib.geometry import join
from lib.nachtrag import branch
from lib.technik_b import duese, panels


MODULES = tuple((i - 3.5) * 1.45 for i in range(8))


def flat_rotor(name, at, radius, axis=(0, 0, 1), blades=4):
    pivot = empty("spin_" + name, at)
    pivot.rotation_mode = "QUATERNION"
    pivot.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(axis))
    verts = []
    for i in range(blades):
        pitch = tau / blades
        for r, offset in ((.29, 0), (.97, .43), (1, .61), (.29, .55)):
            a = (i + offset) * pitch
            verts.append((radius * r * cos(a), radius * r * sin(a), 0))
    mesh("Rotor-Silhouette", verts, [tuple(range(len(verts)))],
         "kunststoff_grau").parent = pivot
    return pivot


def corrugated(name, start, end, lower, upper, depth, count, material):
    """Ein Trapezprofil ohne verdeckte Rückwand."""
    dx, dy = (end[0] - start[0]) / count, (end[1] - start[1]) / count
    step = (dx * dx + dy * dy) ** .5
    nx, ny = dy / step * depth, -dx / step * depth
    verts = []
    for i in range(count):
        for offset, raised in ((0, 0), (.19, 1), (.56, 1), (.76, 0)):
            x = start[0] + dx * (i + offset) + nx * raised
            y = start[1] + dy * (i + offset) + ny * raised
            verts.extend(((x, y, lower), (x, y, upper)))
    verts.extend(((end[0], end[1], lower), (end[0], end[1], upper)))
    mesh(name, verts, [(i, i + 2, i + 3, i + 1) for i in range(0, len(verts) - 2, 2)], material)


def intake_filters(lod):
    count = (12, 3)[lod]
    parts = [box("Filterbett", (0, -1.451, 1.494), (1.275, .029, 1.390), "kunststoff_schwarz", 0)]
    for z in (.805, 2.183):
        parts.append(box("Filterrahmen", (0, -1.467, z), (1.29, .029, .040), "stahl", 0))
    for blade in slats("Ansauglamelle", (0, -1.462, 1.490), (1.233, .030, .026),
                       "alu", count, (.116, .49)[lod], axis=2):
        blade.rotation_euler.x = -.35
        parts.append(blade)
    model = join(parts, "Ansaugfilter")
    for i, x in enumerate(MODULES):
        grille = model if i == 0 else model.copy()
        if i:
            bpy.context.collection.objects.link(grille)
        grille.parent = empty("Filtermodul", (x, 0, 0))


def detail(lod):
    shell = panels(lod, "blech_weiss", .008 if lod == 0 else 0)
    dark = "blech_schwarz"
    shell("Bodenrahmen", (0, 0, .110), (12.470, 2.970, .220), "stahl")
    for y in (-1.409, 1.409):
        shell("Dachlängsträger", (0, y, 2.812), (12.470, .152, .176), "stahl")
    for x in (-6.145, 6.145):
        shell("Dachquerträger", (x, 0, 2.812), (.180, 2.666, .176), "stahl")
    shell("Dachhaut", (0, 0, 2.832), (12.130, 2.705, .096))
    for x in (-6.145, 6.145):
        for y in (-1.382, 1.382):
            shell("Ecksäule", (x, y, 1.45), (.180, .205, 2.90), "stahl")
            if lod < 2:
                for z in (.12, 2.78):
                    shell("ISO-Eckbeschlag", (x, y, z), (.179, .204, .211), "stahl")
                    if lod == 0:
                        shell("Twistlock-Öffnung", (x, y * 1.073, z), (.074, .008, .053), dark)
    if lod < 2:
        slats("Dachsicke", (0, 0, 2.886), (.044, 2.723, .020),
              "alu", (27, 11)[lod], (.44, 1.06)[lod])
        for start, end in (((-6.066, -1.390), (6.066, -1.390)),
                           ((6.066, 1.390), (-6.066, 1.390))):
            for lower, upper in ((.215, .745), (2.250, 2.745)):
                corrugated("Längswand", start, end, lower, upper, .068, (32, 10)[lod], "blech_weiss")
        corrugated("Stirnwand", (6.184, -1.310), (6.184, 1.310),
                   .219, 2.743, .032, (12, 6)[lod], "blech_weiss")
    else:
        for y in (-1.394, 1.394):
            shell("Unteres Wandband", (0, y, .496), (12.110, .138, .560))
            shell("Oberes Wandband", (0, y, 2.497), (12.110, .138, .503))
        shell("Stirnwand", (6.184, 0, 1.45), (.081, 2.66, 2.47))

    for side in (-1, 1):
        y = -1.398 if side == -1 else 1.349
        shell("Wandfeld", (0, y, 1.497), (12.109, .129, 1.517), dark)
        if lod < 2:
            for i in range(9):
                box("Feldpfosten", ((i - 4) * 1.45, side * 1.441, 1.495),
                    (.082, .087, 1.539), "stahl", 0)
    if lod < 2:
        intake_filters(lod)
    for i, x in enumerate(MODULES):
        if lod == 0:
            rotor = fan(f"e{i}", (x, 1.448, 1.495), 1.267, .062,
                        (0, 1, 0), lod, blades=6, frame=False)
        else:
            rotor = flat_rotor(f"e{i}", (x, 1.424, 1.495), .55, (0, 1, 0), blades=3)
        if lod < 2:
            frame = duese("Abluftdüse", (x, 1.461, 1.495), .631, .560, .040,
                          "stahl", (32, 10)[lod], (0, 1, 0))
            if lod == 0:
                slats("Abluftschutz", (x, 1.482, 1.495), (.992, .005, .012),
                      "stahl", 3, .254, axis=2)
            if i == 0:
                first_frame = frame.data
            else:
                frame.data = first_frame
        if i == 0:
            first_rotor = rotor.children[0].data
        else:
            rotor.children[0].data = first_rotor
    if lod == 2:
        shell("Filterband", (0, -1.450, 1.494), (11.420, .036, 1.390), "kunststoff_schwarz")

    for side in (-1, 1):
        y = side * .656
        shell("Stirntür", (-6.140, y, 1.468), (.120, 1.289, 2.470))
        if lod < 2:
            corrugated("Türsicken", (-6.201, y + .608), (-6.201, y - .608),
                       .340, 2.605, .018, (6, 4)[lod], "blech_weiss")
        for offset in (-.348, .348):
            rod_y = y + offset
            if lod < 2:
                cylinder("Verriegelungsstange", (-6.221, rod_y, 1.424), .014, 2.37, "stahl",
                         (12, 8)[lod])
            if lod == 0:
                for z in (.306, 1.030, 1.873, 2.526):
                    box("Stangenführung", (-6.222, rod_y, z), (.024, .053, .033), "stahl", .002)
                tube("Riegelgriff", [(-6.224, rod_y, .99), (-6.227, rod_y + .141, .99),
                                     (-6.218, rod_y + .166, 1.005)], .008, dark, 6)
        if lod < 2:
            for z in (.468, 1.479, 2.458):
                shell("Türband", (-6.212, side * 1.205, z), (.032, .167, .055), "stahl")

    shell("Stromkasten", (-.626, -1.461, .512), (.652, .047, .460), dark)
    shell("Stromkastentür", (-.626, -1.482, .512), (.581, .006, .392), "stahl")
    if lod < 2:
        shell("Stromkastengriff", (-.422, -1.483, .512), (.039, .004, .118), "gummi")
        tube("Zuleitung", [(-.717, -1.466, .299), (-.717, -1.468, .268),
                           (-.745, -1.463, .244), (-1.345, -1.463, .244)], .012, "gummi", 6)
    if lod < 2:
        cylinder("Warnleuchtenfuß", (-5.85, -1.419, 2.420), .047, .037, dark, (16, 10)[lod])
    cylinder("led_warn", (-5.85, -1.419, 2.473), .042, .072, "led_gelb", (20, 12, 6)[lod])


def roof(lod):
    edge = (.008, 0, 0)[lod]
    for unit, center in enumerate((-2.37, 2.37)):
        if lod < 2:
            for y in (-.72, .72):
                box("Auflager", (center, y, 2.941), (4.06, .13, .12), "stahl", 0)
                slats("Kühlerlamellen", (center, y, 3.116), (.052, .036, .165),
                      "alu", (15, 5)[lod], (.250, .75)[lod])
            box("Wärmetauscher", (center, 0, 3.076), (4.12, 1.45, .16), "blech_schwarz", edge)
            for y in (-.77, .77):
                box("Längsblende", (center, y, 3.225), (4.18, .16, .08), "blech_weiss", edge)
            for x in (-2.03, -.67, .67, 2.03):
                box("Lüfterbrücke", (center + x, 0, 3.225), (.13, 1.38, .08), "blech_weiss", edge)
        else:
            box("Trockenkühler", (center, 0, 3.11), (4.18, 1.70, .31), "blech_schwarz", 0)
        for i, x in enumerate((-1.34, 0, 1.34)):
            name, at = f"r{unit * 3 + i}", (center + x, 0, 3.27)
            if lod < 2:
                guard = ring("Einlaufring", at, .623, .536, .045, "stahl", (22, 8)[lod])
                if unit == i == 0:
                    first_guard = guard.data
                else:
                    guard.data = first_guard
            rotor = flat_rotor(name, at, .53, blades=(7, 5, 3)[lod])
            if unit == i == 0:
                first_rotor = rotor.children[0].data
            else:
                rotor.children[0].data = first_rotor

    for y, material in ((-.10, "kupfer"), (.10, "stahl")):
        outer = y * 5.5
        tube("Vorlauf" if y < 0 else "Rücklauf",
             [(-6.198, y, .88), (-6.198, y, 2.78), (-6.18, y, 2.97),
              (-6.02, outer, 3.03), (-4.44, outer, 3.10)], .043, material, (8, 6, 4)[lod])
        tube("Dachverteiler", [(-.30, outer, 3.10), (.30, outer, 3.10)],
             .043, material, (8, 6, 4)[lod])
        if lod < 2:
            for z in (1.16, 2.61):
                cylinder("Rohrschelle", (-6.194, y, z), .047, .052, "blech_schwarz", (12, 8)[lod])


def build():
    build_levels("container_40", detail)
    branch("hydro", roof)
