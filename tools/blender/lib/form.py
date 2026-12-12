"""Formteile für den Modellbau. Längen und UV-Abstände in Metern."""

import math

from mathutils import Quaternion, Vector

from .geometry import box, cylinder, join, mesh, shade, slats, tube
from .moebel_a import cushion
from .moebel_b import profile


def lathe(name, at, outline, mat, sides=24, *, hollow=False):
    """Profil (Radius, Höhe) von unten nach oben. Spitzen auf der Achse teilen einen Punkt."""
    if len(outline) < 2 or sides < 3 or any(r < 0 for r, _ in outline) or not any(r for r, _ in outline):
        raise ValueError("Ein Drehprofil braucht zwei Profilpunkte und mindestens drei Seiten")
    if all(r > 0 for r, _ in outline):
        return profile(name, at, outline, mat, sides, hollow=hollow)
    if hollow or any(r == 0 for r, _ in outline[1:-1]):
        raise ValueError("Nur Enden eines geschlossenen Vollkörpers dürfen auf der Achse liegen")
    verts, rows, faces = [], [], []
    for r, z in outline:
        start = len(verts)
        angles = range(sides) if r else range(1)
        verts.extend((r*math.cos(i*math.tau/sides), r*math.sin(i*math.tau/sides), z) for i in angles)
        rows.append(list(range(start, len(verts))))
    for lower, upper in zip(rows, rows[1:]):
        for i in range(sides):
            j = (i+1) % sides
            if len(lower) == 1:
                faces.append((lower[0], upper[j], upper[i]))
            elif len(upper) == 1:
                faces.append((lower[i], lower[j], upper[0]))
            else:
                faces.append((lower[i], lower[j], upper[j], upper[i]))
    if len(rows[0]) > 1:
        faces.append(rows[0][::-1])
    if len(rows[-1]) > 1:
        faces.append(rows[-1])
    return mesh(name, verts, faces, mat, at, smooth=True)


def rounded_box(name, at, size, mat, radius=.004, segments=3):
    obj = box(name, at, size, mat, min(radius, min(size) * .49), segments)
    shade(obj)
    return obj


def rounded_cylinder(name, at, radius, depth, mat, rim=.002, sides=24, segments=3):
    r = min(rim, radius * .49, depth * .49)
    if r <= 0:
        return cylinder(name, at, radius, depth, mat, sides)
    outline = []
    for sign in (-1, 1):
        for i in range(segments + 1):
            angle = math.pi / 2 * (i / segments if sign == 1 else 1 - i / segments)
            outline.append((radius - r + r * math.cos(angle),
                            sign * (depth / 2 - r + r * math.sin(angle))))
    return profile(name, at, outline, mat, sides)


def cable(name, points, radius, mat, *, bend=.025, sag=0, sides=8):
    """Kreisbögen tangential zwischen geraden Teilstücken, Durchhang in Welt-Z."""
    path = [Vector(p) for p in points]
    if len(path) < 2 or any((a-b).length < 1e-7 for a, b in zip(path, path[1:])):
        raise ValueError("Ein Kabel braucht mindestens zwei verschiedene aufeinanderfolgende Punkte")
    route = [path[0]]

    def span(end):
        start = route[-1]
        if sag:
            depth = min(sag, (end - start).xy.length * .35)
            for t in (.25, .5, .75):
                route.append(start.lerp(end, t) - Vector((0, 0, depth * math.sin(math.pi*t)**2)))
        route.append(end)

    for a, b, c in zip(path, path[1:], path[2:]):
        incoming, outgoing = b-a, c-b
        angle = incoming.angle(outgoing)
        if angle > math.pi - 1e-4:
            raise ValueError("Kabelkehre mit zwei versetzten Knickpunkten bauen")
        if angle < 1e-4 or bend <= 0:
            span(b)
            continue
        cut = min(bend * math.tan(angle/2), .45 * min(incoming.length, outgoing.length))
        axis = incoming.cross(outgoing).normalized()
        start = b - incoming.normalized() * cut
        center = start + axis.cross(incoming.normalized()) * (cut / math.tan(angle/2))
        span(start)
        steps = math.ceil(angle / math.radians(22.5))
        for i in range(1, steps + 1):
            route.append(center + Quaternion(axis, angle*i/steps) @ (start-center))
    span(path[-1])
    return tube(name, route, radius, mat, sides)


def folded_sheet(name, at, size, mat, *, flange=.025, bead=.004):
    """Blech in XY mit hochgezogenen Längsrändern und mittiger Prägesicke."""
    w, length, t = size
    half = w/2
    if not 0 < t < min(w/4, flange) or not 0 <= bead < w/5:
        raise ValueError("Sicke, Blechstärke oder Abkantung außerhalb des Querschnitts")
    upper = [(-half, flange), (-half, 0)]
    if bead:
        upper.extend([(-2*bead, 0), (-bead, bead), (bead, bead), (2*bead, 0)])
    upper.extend([(half, 0), (half, flange)])
    # Innenseite über parallele Versatzgeraden, auch an den Knicken geschlossen.
    line = [Vector(p) for p in upper]
    normals = [Vector((-(b-a).y, (b-a).x)).normalized() for a, b in zip(line, line[1:])]
    inner = []
    for i, p in enumerate(line):
        n = normals[min(i, len(normals)-1)]
        bisector = (normals[max(0, i-1)] + n).normalized()
        inner.append(p + bisector * (t / bisector.dot(n)))
    outline = line + inner[::-1]
    n = len(outline)
    verts = [(x, y, z) for y in (-length/2, length/2) for x, z in outline]
    faces = [tuple(range(n)), tuple(reversed(range(n, 2*n)))]
    for i in range(n):
        j = (i+1) % n
        faces.append((i, i+n, j+n, j))
    return mesh(name, verts, faces, mat, at)


def louvers(name, at, size, mat, *, count=12, coarse=False):
    """Schräg stehende Lamellen in XZ, bei kleinem Budget weniger Reihen."""
    w, depth, height = size
    count = max(1, count // 3 if coarse else count)
    pitch = height / count
    parts = slats(name, at, (w, depth, min(depth*.25, pitch*.35)), mat, count, pitch, axis=2)
    for part in parts:
        part.rotation_euler.x = math.radians(28)
    return join(parts, name)


def perforated_plate(name, at, size, mat, *, grid=(8, 4), coarse=False):
    """Platte in XY mit achteckigen Durchbrüchen und geschlossenen Lochwänden."""
    w, h, t = size
    nx, ny = (max(1, v//2 if coarse else v) for v in grid)
    verts, faces, indices = [], [], {}

    def vertex(x, y, z):
        key = (round(x, 10), round(y, 10), z)
        if key not in indices:
            indices[key] = len(verts)
            verts.append(key)
        return indices[key]

    for i in range(nx):
        for j in range(ny):
            x, y = ((i+.5)/nx-.5)*w, ((j+.5)/ny-.5)*h
            rings = []
            for z in (-t/2, t/2):
                outer, hole = [], []
                for k in range(8):
                    u, v = math.cos(k*math.tau/8), math.sin(k*math.tau/8)
                    f = max(abs(u), abs(v))
                    outer.append(vertex(x + w*u/(2*nx*f), y + h*v/(2*ny*f), z))
                    r = .36 * min(w/nx, h/ny)
                    hole.append(vertex(x + r*u, y + r*v, z))
                rings.append((outer, hole))
            (bottom, low), (top, high) = rings
            for k in range(8):
                m = (k+1) % 8
                faces.extend([(top[k], top[m], high[m], high[k]),
                              (bottom[m], bottom[k], low[k], low[m]),
                              (high[k], high[m], low[m], low[k])])
                if ((i == nx-1 and k in (7, 0)) or (i == 0 and k in (3, 4))
                        or (j == ny-1 and k in (1, 2)) or (j == 0 and k in (5, 6))):
                    faces.append((bottom[k], bottom[m], top[m], top[k]))
    return mesh(name, verts, faces, mat, at)


def fasteners(name, points, radius, mat, *, kind="screw", axis=(0, 0, 1)):
    """Positionen sind Auflagepunkte. Z zeigt entlang der Montageachse nach außen."""
    profiles = {
        "screw": (6, [(1, 0), (1, .53), (.82, .65)]),
        "rivet": (12, [(1, 0), (.97, .20), (.74, .41), (.32, .53)]),
        "foot": (12, [(1, 0), (.95, .65), (.79, .84)]),
    }
    sides, outline = profiles[kind]
    outline = [(r*radius, z*radius) for r, z in outline]
    parts = []
    for point in points:
        part = profile(name, point, outline, mat, sides)
        part.rotation_mode = "QUATERNION"
        part.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(axis))
        parts.append(part)
    return parts


def handle(name, at, width, reach, radius, mat):
    obj = cable(name, [(-width/2, 0, 0), (-width/2, -reach, 0),
                       (width/2, -reach, 0), (width/2, 0, 0)],
                radius, mat, bend=min(width/4, reach*.4))
    obj.location = at
    return obj


def knob(name, at, radius, height, mat):
    return profile(name, at, [(radius*.68, 0), (radius*.68, height*.18),
                              (radius, height*.28), (radius, height*.87),
                              (radius*.85, height)], mat, 16)


def toggle(name, at, height, mat, tilt=.35):
    base = cylinder(name, at, height*.27, height*.18, "edelstahl", 12)
    lever = profile(name, at, [(height*.10, 0), (height*.11, height*.65),
                               (height*.17, height*.76), (height*.15, height)], mat, 12)
    lever.rotation_euler.y = tilt
    return join([base, lever], name)


def connector(name, at, radius, depth, mat, *, socket=False):
    """Rundstecker oder Buchse mit versenktem Kontaktbett, Montagefläche in XY."""
    outline = [(radius, 0), (radius, depth), (radius*.75, depth),
               (radius*.75, depth*.22)]
    housing = profile(name, at, outline, mat, 16)
    x, y, z = at
    parts = [housing]
    for sign in (-1, 1):
        p = (x + sign*radius*.32, y, z+depth*.22)
        if socket:
            parts.append(profile(name, p, [(radius*.22, 0), (radius*.22, depth*.39),
                                 (radius*.13, depth*.39), (radius*.13, 0)], "messing", 10, hollow=True))
        else:
            parts.append(cylinder(name, (p[0], y, p[2]+depth*.57), radius*.13,
                                  depth*1.14, "messing", 10))
    return join(parts, name)


def label(name, at, size, mat="papier"):
    w, h = (s / 2 for s in size)
    return mesh(name, [(-w, 0, -h), (w, 0, -h), (w, 0, h), (-w, 0, h)],
                [(0, 1, 2, 3)], mat, at)
