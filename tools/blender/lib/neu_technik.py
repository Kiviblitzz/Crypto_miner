"""Formteile für Klima-, Energie- und Haustechnik. Maße in Metern."""

from math import cos, pi, sin, tau

import bpy
from mathutils import Vector

from . import box, cylinder, empty, join, lathe, mesh, ring
from .preview import render_preview

X, FRONT, UP = (1, 0, 0), (0, -1, 0), (0, 0, 1)


def panel(name, at, size, mat):
    return box(name, at, size, mat, 0)


def orient(obj, axis):
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector(UP).rotation_difference(Vector(axis).normalized())
    return obj


def collar(name, at, outer, inner, depth, mat, sides, axis=UP):
    return orient(ring(name, at, outer, inner, depth, mat, sides), axis)


def strut(name, start, end, width, thickness, mat):
    a, b = Vector(start), Vector(end)
    return orient(panel(name, (a+b)/2, (width, thickness, (b-a).length), mat), b-a)


def casing(name, at, sections, mat, corners=3):
    """Gerundete Gehäusekontur mit wechselnder Breite, Tiefe, Höhe und Eckradius."""
    verts, faces = [], []
    for z, w, d, radius in sections:
        for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
            for j in range(corners + 1):
                a = pi/2 * (i + j/corners)
                verts.append((sx*(w/2-radius)+radius*cos(a), sy*(d/2-radius)+radius*sin(a), z))
    n = 4*(corners+1)
    for k in range(len(sections)-1):
        for i in range(n):
            j = (i+1) % n
            faces.append((k*n+i, k*n+j, (k+1)*n+j, (k+1)*n+i))
    faces.extend((tuple(reversed(range(n))), tuple(range(len(verts)-n, len(verts)))))
    return mesh(name, verts, faces, mat, at, smooth=True)


def vanes(name, at, width, height, count, depth, mat):
    """Gekantete Leitbleche mit heller Lippe und beschatteter Flanke."""
    verts, faces = [], []
    pitch = height/count
    for i in range(count):
        z = (i+.5)*pitch-height/2
        k = len(verts)
        for y, dz in ((depth*.5, pitch*.31), (-depth*.5, -pitch*.07),
                      (-depth*.45, -pitch*.24)):
            verts.extend(((width/2, y, z+dz), (-width/2, y, z+dz)))
        faces.extend(((k+1, k, k+2, k+3)[::-1], (k+3, k+2, k+4, k+5)[::-1]))
    return mesh(name, verts, faces, mat, at)


def shroud(name, at, width, height, radius, sides, mat, axis=UP):
    """Ebener Lüfterflansch zwischen rechteckigem Ausschnitt und runder Düse."""
    verts, faces = [], []
    for i in range(sides):
        a = tau*i/sides
        x, y = cos(a), sin(a)
        scale = max(abs(x), abs(y))
        verts.extend(((width*x/(2*scale), height*y/(2*scale), 0), (radius*x, radius*y, 0)))
    for i in range(sides):
        j = (i+1)%sides
        faces.append((2*i, 2*j, 2*j+1, 2*i+1))
    return orient(mesh(name, verts, faces, mat, at), axis)


def grille(name, at, width, height, cols, rows, web, mat):
    """Offenes Stanzraster als durchgehende Platte mit rechteckigen Öffnungen."""
    verts, faces = [], []
    for j in range(rows):
        for i in range(cols):
            cx, cz = ((i+.5)/cols-.5)*width, ((j+.5)/rows-.5)*height
            k = len(verts)
            for margin in (0, web/2):
                verts.extend((cx+sx*(width/cols/2-margin), 0, cz+sz*(height/rows/2-margin))
                             for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1)))
            for q in range(4):
                t = (q+1)%4
                faces.append((k+q, k+t, k+t+4, k+q+4))
    return mesh(name, verts, faces, mat, at)


def rotor(name, at, axis, radius, blades, lod, mat="kunststoff_grau"):
    """Gepfeilte, angestellte Schaufeln. Alle Punkte liegen im lokalen Nabenraum."""
    stand = orient(empty("Halter_"+name, at), axis)
    pivot = empty("spin_"+name, parent=stand)
    n = (20, 12, 6)[lod]
    if lod == 2:
        # Eine geschlossene Kontur reicht für die rotierende Fernsilhouette.
        verts = []
        for i in range(3):
            for r, f in ((.22, 0), (.93, .22), (1, .39), (.26, .35)):
                a = tau*(i+f)/3
                verts.append((radius*r*cos(a), radius*r*sin(a), 0))
        count = len(verts)
        verts += [(x, y, -radius*.005) for x, y, _ in verts]
        mesh("Rotor", verts, [tuple(range(count)), tuple(reversed(range(count, 2*count)))], mat).parent = pivot
        return pivot
    verts, faces = [], []
    for i in range(blades):
        k = len(verts)
        for r, sweep, chord, pitch in ((.19, 0, .32, .045), (.60, .17, .48, .066), (.98, .42, .33, .041)):
            for edge in (-1, 1):
                a = tau*(i+sweep+edge*chord/2)/blades
                verts.append((radius*r*cos(a), radius*r*sin(a), radius*pitch*edge))
        verts.extend((x, y, z-radius*.012) for x, y, z in verts[k:k+6])
        for a, b, c, d in ((0, 2, 3, 1), (2, 4, 5, 3)):
            faces.extend(((k+a, k+b, k+c, k+d), (k+d+6, k+c+6, k+b+6, k+a+6)))
        for a, b in ((0, 2), (2, 4), (4, 5), (5, 3), (3, 1), (1, 0)):
            faces.append((k+b, k+a, k+a+6, k+b+6))
    blade = mesh("Schaufeln", verts, faces, mat, smooth=True)
    hub = lathe("Nabe", (0, 0, 0), [(radius*.23, -radius*.065), (radius*.24, radius*.031),
                (radius*.19, radius*.095), (radius*.07, radius*.115)], mat, n)
    join([hub, blade], "Rotor").parent = pivot
    return pivot


def guard(name, at, axis, radius, lod, mat="zink", rings=5):
    """Konzentrische Drahtringe mit leicht gewölbten radialen Stegen."""
    segments = (32, 16)[lod]
    count = rings if lod == 0 else 2
    parts = []
    for i in range(1, count+1):
        r = radius*i/count
        z = radius*.055*(1-(i/count)**2)
        wire = radius*(.009 if lod == 0 else .015)
        parts.append(lathe(name, (0, 0, 0), [(r-wire, z), (r, z-wire), (r+wire, z), (r, z+wire)],
                           mat, segments, hollow=True))
    for i in range(8 if lod == 0 else 4):
        a = i*tau/(8 if lod == 0 else 4)
        parts.append(strut(name, (0, 0, radius*.044), (radius*cos(a), radius*sin(a), 0),
                           radius*.016, radius*.013, mat))
    obj = join(parts, name)
    obj.location = at
    return orient(obj, axis)


def dial(at, radius, lod):
    x, y, z = at
    n = (20, 12, 8)[lod]
    cylinder("Instrumentenring", at, radius, radius*.31, "edelstahl", n, FRONT)
    front = y-radius*.17
    cylinder("Zifferblatt", (x, front, z), radius*.86, radius*.06, "kunststoff_weiss", n, FRONT)
    pointer = panel("Zeiger", (x+radius*.17, front-radius*.054, z+radius*.16),
                    (radius*.065, radius*.03, radius*.66), "blech_schwarz")
    pointer.rotation_euler.y = .76
    if lod == 0:
        for i in range(7):
            a = (i-3)*.65
            mark = panel("Teilstrich", (x+radius*.67*sin(a), front-radius*.05, z+radius*.67*cos(a)),
                         (radius*.038, radius*.025, radius*.14), "blech_schwarz")
            mark.rotation_euler.y = a


def digits(name, at, value, height, mat):
    """Sieben Segmente je Ziffer, als bedruckte oder hinterleuchtete Frontfläche."""
    segments = ((0, .45, .48, .10), (.22, .23, .09, .38), (.22, -.23, .09, .38),
                (0, -.45, .48, .10), (-.22, -.23, .09, .38), (-.22, .23, .09, .38), (0, 0, .47, .09))
    patterns = ("012345", "12", "01643", "01236", "5612", "05623", "054326", "012", "0123456", "012356")
    verts, faces = [], []
    for i, digit in enumerate(value):
        center = (i-(len(value)-1)/2)*.69
        for segment in patterns[int(digit)]:
            x, z, w, h = segments[int(segment)]
            k = len(verts)
            verts.extend(((center+x+s*w/2)*height, 0, (z+t*h/2)*height)
                         for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1)))
            faces.append((k, k+1, k+2, k+3))
    return mesh(name, verts, faces, mat, at)


def display(name, at, size, mat):
    w, h = size
    obj = mesh(name, [(-w/2, 0, -h/2), (w/2, 0, -h/2), (w/2, 0, h/2), (-w/2, 0, h/2)],
               [(0, 1, 2, 3)], mat, at)
    for uv, coord in zip(obj.data.uv_layers.active.uv, ((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.vector = coord
    return obj


def ceiling_preview(name, engine, height):
    for obj in bpy.context.scene.objects:
        if obj.parent is None:
            obj.location.z += height
    render_preview(name, engine)
