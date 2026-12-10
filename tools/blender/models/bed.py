from functools import partial
from math import exp, pi, sin

from lib.geometry import mesh
from lib.hardware import build_levels
from lib.moebel_a import cushion, panel


def _blanket(lod):
    nx, ny = ((22, 14), (12, 8), (6, 4))[lod]
    verts = []
    for layer in (0, 1):
        for j in range(ny + 1):
            v = j / ny
            for i in range(nx + 1):
                u = i / nx
                x = -.48 + 1.37 * u + .05 * sin(v * 7 + u) * (1 - u)
                # Zusätzliche Stützpunkte an der Seite halten die Decke vor der Matratze.
                edge = .040
                y = -.472 + (edge * j / 3 if j <= 3 else edge + .855 * (j - 3) / (ny - 3))
                y += .0025 * sin(u * 17 + v * 3)
                w = (y + .472) / .895
                fold = .014 * sin(27 * w + 5 * u + 2 * sin(u * 7))
                fold += .025 * exp(-((u - .16 - .07 * sin(w * 6)) / .14) ** 2)
                fold += .016 * exp(-((u - .58) / .30) ** 2) * sin(w * 12 - u * 9)
                overhang = max(0, min(1, (-.450 - y) / .021))
                drop = .116 * overhang ** 1.4
                z = .449 + max(-.009, fold * sin(pi * u / 2 + .75)) - drop - .011 * layer
                verts.append((x, y, z))
    stride = nx + 1
    layer = stride * (ny + 1)
    faces = []
    for j in range(ny):
        for i in range(nx):
            a = j * stride + i
            face = (a, a + 1, a + 1 + stride, a + stride)
            faces.extend((face, tuple(k + layer for k in reversed(face))))
    rim = (list(range(nx + 1)) + [j * stride + nx for j in range(1, ny + 1)]
           + [ny * stride + i for i in range(nx - 1, -1, -1)]
           + [j * stride for j in range(ny - 1, 0, -1)])
    for a, b in zip(rim, rim[1:] + rim[:1]):
        faces.append((b, a, a + layer, b + layer))
    return mesh("Zerknüllte Decke", verts, faces, "stoff", smooth=True)


def _bed(lod):
    p = partial(panel, lod)
    for x in (-.941, .941):
        for y in (-.420, .420):
            p("Bettfuß", (x, y, .129), (.078, .078, .258))
    for y in (-.454, .454):
        p("Längszarge", (0, y, .242), (1.922, .042, .175))
    p("Kopfbrett", (-.971, 0, .315), (.058, .95, .370))
    p("Fußbrett", (.978, 0, .225), (.044, .95, .190))
    cushion("Matratze", (.003, 0, .351), (1.896, .885, .150), lod, "stoff", .22)
    if lod < 2:
        # Heller Bezug unter der Decke und schmaler Keder an der Matratze.
        cushion("Matratzenbezug", (.003, 0, .398), (1.890, .881, .061), lod,
                "kunststoff_weiss", .20)
    else:
        panel(lod, "Matratzenbezug", (.003, 0, .406), (1.88, .879, .044), "kunststoff_weiss")
    pillow = cushion("Kopfkissen", (-.723, .067, .453), (.371, .553, .091),
                     lod, "kunststoff_weiss", .47, .010)
    pillow.rotation_euler.z = -.105
    _blanket(lod)


def build():
    build_levels("bed", _bed)
