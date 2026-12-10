from math import hypot

from mathutils import Vector

from lib.geometry import box, cylinder, mesh, tube
from lib.moebel_b import levels, profile


def _lead(lod):
    anchors = [Vector(p) for p in [
        (0, 0, .016), (.040, 0, .007), (.080, -.018, .004), (.16, -.044, .004),
        (.250, -.012, .004), (.270, .055, .004), (.222, .115, .004), (.140, .124, .004),
        (.091, .080, .004), (.110, .037, .004), (.180, .014, .004), (.260, .021, .014),
        (.330, .061, .004), (.387, .127, .004), (.462, .132, .004), (.515, .087, .004),
        (.513, .021, .004), (.461, -.024, .004), (.389, -.032, .004), (.342, .003, .004),
        (.340, .047, .004), (.371, .081, .004), (.418, .089, .014),
    ]]
    steps = (4, 2, 1)[lod]
    path = []
    for i, (b, c) in enumerate(zip(anchors, anchors[1:])):
        a = anchors[max(0, i - 1)]
        d = anchors[min(len(anchors) - 1, i + 2)]
        for j in range(steps):
            t = j / steps
            point = b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (d - a + 3 * (b - c))))
            point.z = max(.004, point.z)
            path.append(point)
    path.append(anchors[-1])
    scale = 1.5 / sum((b - a).length for a, b in zip(path, path[1:]))
    points = [(-.204 - p.x * scale, .003 + p.y * scale, p.z) for p in path]
    tube("Anschlussleitung", points, .0037, "gummi", (8, 6, 5)[lod])
    plug = Vector(points[-1])
    direction = (plug - Vector(points[-2]))
    direction.z = 0
    direction.normalize()
    plug.z = .018
    cross = Vector((-direction.y, direction.x, 0))
    center = plug + direction * .014
    cylinder("Winkelstecker", center, .018, .028, "kunststoff_schwarz", (16, 10, 8)[lod], direction)
    for side in (-1, 1):
        cylinder("Steckerstift", center + direction * .020 + cross * (.009 * side),
                 .0021, .012, "stahl", 6, direction)


def _socket_rim(x, sides):
    corners = [(-.0275, -.030), (.0275, -.030), (.0275, .030), (-.0275, .030)]
    outer, inner = [], []
    for i, (a, b) in enumerate(corners):
        c, d = corners[(i + 1) % 4]
        for j in range(sides // 4):
            t = 4 * j / sides
            u, v = a + t * (c - a), b + t * (d - b)
            outer.append((u, v, .039))
            r = .0235 / hypot(u, v)
            inner.append((u * r, v * r, .039))
    faces = [(i, (i + 1) % sides, (i + 1) % sides + sides, i + sides) for i in range(sides)]
    mesh("Abdeckung um Steckdose", outer + inner, faces, "kunststoff_weiss", (x, 0, 0))


def _detail(lod, stage):
    white, dark = "kunststoff_weiss", "kunststoff_schwarz"
    edge = (.003, .0015, 0)[lod]
    box("Unterteil", (0, 0, .009), (.398, .059, .018), "kunststoff_grau", edge)
    if lod < 2:
        box("Oberteil", (0, 0, .025), (.400, .060, .014), white, edge)
        box("Schalterblende", (.16675, 0, .0355), (.0665, .060, .007), white, edge)
        box("Endkappe", (-.19825, 0, .0355), (.0035, .060, .007), white, 0)
        for y in (-.029, .029):
            box("Deckelkante", (-.0315, y, .0355), (.330, .002, .007), white, 0)
    else:
        box("Oberteil", (0, 0, .025), (.400, .060, .028), white, 0)
    sides = (24, 16, 8)[lod]
    for i in range(6):
        x = -.169 + i * .055
        if lod < 2:
            _socket_rim(x, sides)
            profile("Steckdosentopf", (x, 0, .039),
                    [(.024, -.004), (.024, .001), (.0205, .001), (.019, -.004), (.007, -.006)],
                    dark, sides)
        else:
            cylinder("Steckdose", (x, 0, .039), .023, .002, dark, sides)
        if lod < 2:
            for y in (-.0095, .0095):
                cylinder("Kontaktloch", (x, y, .0360), .0033, .0016, "gummi", (10, 6)[lod])
            for dx in (-.019, .019):
                box("Schutzkontakt", (x + dx, 0, .039), (.003, .008, .002), "stahl", .0004)
    box("Schalterfassung", (.166, 0, .039), (.035, .031, .002), dark, edge)
    box("led_on", (.166, 0, .039), (.024, .023, .002), "led_rot", edge)
    cylinder("Knickschutz", (-.204, .003, .016), .006, .014, "gummi", 8, (-1, 0, 0))
    _lead(lod)


def build():
    levels("power_strip", _detail)
