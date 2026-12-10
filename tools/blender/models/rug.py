from math import cos, sin, tau

from lib import mesh
from lib.hardware import build_levels


def detail(lod):
    # Flache Bordüre mit einer gezackten Webkante.
    steps = (32, 16, 8)[lod]
    sizes = ((1, 1), (.965, .946), (.930, .892), (.892, .844), (.869, .811))
    vertices = []
    for row, (sx, sy) in enumerate(sizes):
        for i in range(steps):
            corner = i / (steps // 4)
            a, b = ((-1, -1), (1, -1), (1, 1), (-1, 1))[int(corner)]
            c, d = ((1, -1), (1, 1), (-1, 1), (-1, -1))[int(corner)]
            t = corner % 1
            x, y = a + (c - a) * t, b + (d - b) * t
            wave = 1 - .012 * (1 - cos(tau * (i % 5) / 5)) * (1 if row == 0 else .30)
            z = .0123 + .0027 * cos(tau * i / steps)
            vertices.append((x * .80 * sx * wave, y * .55 * sy * wave, z))
    vertices += [(x, y, 0) for x, y, _ in vertices[:steps]]
    for row in range(len(sizes) - 1):
        a = row * steps
        faces = [(a + i, a + (i + 1) % steps, a + steps + (i + 1) % steps, a + steps + i)
                 for i in range(steps)]
        mesh("Gewebte Bordüre", vertices, faces, "karton" if row in (1, 3) else "stoff")
    start = steps * (len(sizes) - 1)
    center = len(vertices)
    vertices.append((0, 0, .014))
    mesh("Teppichfeld", vertices, [(start + i, start + (i + 1) % steps, center)
                                  for i in range(steps)], "stoff")
    bottom = steps * len(sizes)
    faces = [(i, bottom + i, bottom + (i + 1) % steps, (i + 1) % steps) for i in range(steps)]
    faces.append(tuple(reversed(range(bottom, bottom + steps))))
    mesh("Eingefasste Kante", vertices, faces, "stoff")

    if lod < 2:
        # Rauten aus versetzten Schussfäden.
        pitch = (.086, .132)[lod]
        for iy in range(-2, 3):
            for ix in range(-5, 6):
                if (abs(ix) + abs(iy)) % 2:
                    continue
                x, y = ix * pitch, iy * pitch
                shape = [(x - .022, y, .015), (x, y - .010, .015),
                         (x + .022, y, .015), (x, y + .010, .015)]
                mesh("Rautenstich", shape, [(0, 1, 2, 3)], "karton")
        if lod == 0:
            for sign in (-1, 1):
                for i in range(-15, 16):
                    x = i * .048
                    y = sign * (.505 + .002 * sin(i))
                    edge = sign * (.546 - .004 * cos(i))
                    mesh("Kettfaden", [(x - .003, y, .0149), (x + .003, y, .0149),
                                      (x + .004, edge, .0149), (x - .003, edge, .0149)],
                         [(0, 1, 2, 3) if sign > 0 else (3, 2, 1, 0)], "karton")


def build():
    build_levels("rug", detail)
