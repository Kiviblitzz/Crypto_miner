"""Gemeinsame Blech- und Lüfterdetails für Regale und Kühlgeräte."""

from math import atan2, cos, sin, tau

from mathutils import Vector

from .geometry import box, mesh, ring, tube


def panels(lod, material, bevel=.004):
    def panel(name, at, size, mat=material):
        return box(name, at, size, mat, bevel if lod == 0 else bevel / 2 if lod == 1 else 0)
    return panel


def lochblech(name, at, size, columns, rows, material, opening=(.72, .68)):
    """Einzelne Durchbrüche in einer Platte in der XZ-Ebene."""
    dx, dz = size[0] / columns, size[1] / rows
    hx, hz = dx * opening[0] / 2, dz * opening[1] / 2
    verts, faces = [], []
    for row in range(rows):
        z = (row - (rows - 1) / 2) * dz
        for column in range(columns):
            x = (column - (columns - 1) / 2) * dx
            for side in (-1, 1):
                start = len(verts)
                for w, h in ((dx / 2, dz / 2), (hx, hz)):
                    verts.extend((x + a * w, side * .0004, z + b * h)
                                 for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)))
                for i in range(4):
                    j = (i + 1) % 4
                    face = (start + i, start + j, start + j + 4, start + i + 4)
                    faces.append(face if side == -1 else face[::-1])
    return mesh(name, verts, faces, material, at)


def duese(name, at, outer, inner, depth, material, sides, axis=(0, -1, 0)):
    obj = ring(name, at, outer, inner, depth, material, sides)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(axis))
    return obj


def auslassblende(name, at, size, radius, lod, material, axis=(0, -1, 0)):
    """Schließt den Spalt zwischen der eckigen Blende und dem runden Lüfter."""
    w, h = size[0] / 2, size[1] / 2
    corners = {atan2(y, x) % tau for x in (-w, w) for y in (-h, h)}
    sides = (32, 16, 8)[lod]
    angles = sorted(corners | {i * tau / sides for i in range(sides)})
    verts, faces = [], []
    for angle in angles:
        x, y = cos(angle), sin(angle)
        edge = 1 / max(abs(x) / w, abs(y) / h)
        verts.extend(((x * edge, y * edge, 0), (x * radius, y * radius, 0)))
    for i in range(0, len(verts), 2):
        j = (i + 2) % len(verts)
        faces.append((i, j, j + 1, i + 1))
    obj = mesh(name, verts, faces, material, at)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(axis))
    return obj


def schutzkorb(name, at, radius, lod, *, depth=.04, axis=(0, -1, 0), material="stahl"):
    """Drei bis acht Drahtringe mit gewölbten Radialstreben."""
    rotation = Vector((0, 0, 1)).rotation_difference(Vector(axis))
    center = Vector(at)
    sides = (32, 16, 8)[lod]
    rings = (8, 3, 1)[lod]
    wire = max(.0016, radius * .009)
    for i in range(1, rings + 1):
        r = radius * (.15 + .85 * i / rings)
        p = center + rotation @ Vector((0, 0, depth * (1 - (r / radius) ** 2)))
        duese(name, p, r, r - wire, wire, material, sides, axis)
    for i in range((8, 4, 2)[lod]):
        angle = tau * i / (8, 4, 2)[lod]
        points = [center + rotation @ Vector((r * cos(angle), r * sin(angle),
                                             depth * (1 - (r / radius) ** 2)))
                  for r in (radius * .15, radius * .64, radius)]
        tube(name, points, wire * .44, material, 4)


def schlauch(name, route, radius, lod, material):
    """Offener Faltenschlauch. route(t) läuft entlang der Schlauchmitte."""
    folds, sides = ((27, 24), (10, 12), (1, 8))[lod]
    points = [Vector(route(i / (folds * 2))) for i in range(folds * 2 + 1)]
    verts, faces = [], []
    for i, point in enumerate(points):
        tangent = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        along_x = Vector((1, 0, 0))
        along_y = tangent.cross(along_x).normalized()
        width = radius * (.86 if i % 2 == 0 and lod < 2 else 1)
        for j in range(sides):
            angle = tau * j / sides
            verts.append(point + width * (cos(angle) * along_x + sin(angle) * along_y))
            if i:
                a, b = (i - 1) * sides, i * sides
                k = (j + 1) % sides
                faces.append((a + j, a + k, b + k, b + j))
    return mesh(name, verts, faces, material, smooth=True)
