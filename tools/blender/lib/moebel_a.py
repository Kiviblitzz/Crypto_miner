"""Gemeinsame Formen für die Wohnung und die Werkstatt."""

from math import copysign, cos, pi, sin, tau

from mathutils import Vector

from .geometry import box, cylinder, mesh


def panel(lod, name, at, size, mat="holz", bevel=.006):
    """Fase an dünnen Platten auf die verfügbare Materialstärke begrenzen."""
    edge = min(bevel, min(size) * .23) if lod == 0 else 0
    return box(name, at, size, mat, edge)


def rod(name, start, end, radius, mat, sides):
    a, b = Vector(start), Vector(end)
    return cylinder(name, (a + b) / 2, radius, (b - a).length, mat, sides, b - a)


def beam(lod, name, start, end, width, depth, mat):
    a, b = Vector(start), Vector(end)
    obj = panel(lod, name, (a + b) / 2, (width, depth, (b - a).length), mat, .003)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = (b - a).to_track_quat("Z", "Y")
    return obj


def pull(lod, x, y, z, width=.095, vertical=False, mat="stahl"):
    """Bügelgriff vor einer Front, mit zwei Ansätzen."""
    block = (.016, .012, width) if vertical else (width, .012, .016)
    panel(lod, "Griffbügel", (x, y - .018, z), block, mat, .003)
    if lod < 2:
        for side in (-1, 1):
            step = side * (width / 2 - .010)
            at = (x, y - .007, z + step) if vertical else (x + step, y - .007, z)
            panel(lod, "Griffansatz", at, (.014, .014, .014), mat, .002)


def cushion(name, at, size, lod, mat="stoff", power=.37, sag=0):
    """Gepolsterter Körper mit gerundeten Ecken und optionaler Sitzmulde."""
    def soft(value):
        return copysign(abs(value) ** power, value)

    sides, rows = ((24, 10), (16, 6), (8, 4))[lod]
    x, y, z = (value / 2 for value in size)
    verts = [(0, 0, -z)]
    for row in range(1, rows):
        angle = pi * row / rows
        scale = soft(sin(angle))
        for i in range(sides):
            u = scale * soft(cos(tau * i / sides))
            v = scale * soft(sin(tau * i / sides))
            height = -soft(cos(angle))
            dip = sag * max(0, height) * (1 - u * u) * (1 - v * v)
            verts.append((x * u, y * v, z * height - dip))
    verts.append((0, 0, z - sag))
    faces = []
    for i in range(sides):
        j = (i + 1) % sides
        faces.append((0, 1 + j, 1 + i))
        for row in range(rows - 2):
            a = 1 + row * sides
            faces.append((a + i, a + j, a + j + sides, a + i + sides))
        a = 1 + (rows - 2) * sides
        faces.append((a + i, a + j, len(verts) - 1))
    return mesh(name, verts, faces, mat, at, smooth=True)


def face_screen(at, width, height):
    """Bildfläche nach vorn, UVs über die gesamte sichtbare Fläche."""
    x, z = width / 2, height / 2
    obj = mesh("screen", [(-x, 0, -z), (x, 0, -z), (x, 0, z), (-x, 0, z)],
               [(0, 1, 2, 3)], "bildschirm", at)
    for loop, uv in zip(obj.data.uv_layers.active.uv, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.vector = uv
    return obj


def carton(lod, opened):
    """Faltschachtel aus einzelnen Pappen. Der offene Karton bleibt innen hohl."""
    at_top = .296 if opened else .290
    for x in (-.197, .197):
        panel(lod, "Stirnwand", (x, 0, at_top / 2), (.006, .300, at_top), "karton", .002)
    for y in (-.147, .147):
        panel(lod, "Längswand", (0, y, at_top / 2), (.388, .006, at_top), "karton", .002)
    panel(lod, "Boden", (0, 0, .005), (.392, .292, .010), "karton", .002)
    if opened:
        # Aufgerichtete Laschen federn nach außen. Der Karton wird am Boden ausgerichtet.
        for sign, length, angle in ((-1, .143, .38), (1, .147, .13)):
            y = sign * (.147 + length / 2 * sin(angle))
            flap = panel(lod, "Lange Klappe", (0, y, at_top + length / 2 * cos(angle)),
                         (.391, length, .005), "karton", .001)
            flap.rotation_euler.x = sign * (pi / 2 - angle)
        for sign, angle in ((-1, .14), (1, .18)):
            length = .126
            x = sign * (.195 + length / 2 * sin(angle))
            flap = panel(lod, "Kurze Klappe", (x, 0, at_top + length / 2 * cos(angle)),
                         (length, .285, .005), "karton", .001)
            flap.rotation_euler.y = -sign * (pi / 2 - angle)
        panel(lod, "Klebebandrest", (.1998, .005, .272),
              (.0015, .048, .045), "holz", .0003)
    else:
        for y in (-.075, .075):
            panel(lod, "Deckelklappe", (0, y, .294), (.395, .148, .008), "karton", .001)
        panel(lod, "Klebeband", (0, 0, .2984), (.396, .048, .0014), "holz", .0003)
        for x in (-.199, .199):
            panel(lod, "Klebeband um die Kante", (x, 0, .268), (.0015, .048, .060), "holz", .0003)
    # Die Etikettfläche bleibt an der Vorderseite auch beim offenen Karton sichtbar.
    panel(lod, "Versandetikett", (.064, -.1517, .187), (.138, .0008, .090),
          "kunststoff_weiss", 0)
    if lod < 2:
        for i, w in enumerate((.072, .057, .065)):
            panel(lod, "Adresszeile", (.042, -.1527, .212 - i * .012), (w, .0004, .002),
                  "kunststoff_grau", 0)
    if lod == 0:
        for i, width in enumerate((.0018, .0028, .0012) * 5):
            panel(lod, "Strichcode", (.023 + i * .0049, -.1527, .158), (width, .0004, .014),
                  "kunststoff_schwarz", 0)
