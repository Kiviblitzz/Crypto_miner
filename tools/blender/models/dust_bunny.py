from math import cos, sin, tau
from random import Random

from lib.geometry import mesh, tube
from lib.moebel_b import levels, profile


def _detail(lod, stage):
    rng = Random(4007)
    for x, y, radius, stretch in ((-.143, -.073, .082, .67), (.087, .054, .095, .72),
                                  (.126, -.110, .055, .78)):
        sides = (36, 16, 8)[lod]
        tiers = (5, 3, 2)[lod]
        verts, faces = [], []
        for ring in range(tiers):
            t = ring / (tiers - 1)
            for i in range(sides):
                a = tau * i / sides
                tooth = 1 + .15 * sin(3 * a + x * 10) + .10 * cos(6 * a + t)
                r = radius * (1 - .90 * t ** 1.6) * tooth
                z = radius * t * (.235 + .045 * sin(a * 4 + t * 2))
                verts.append((r * cos(a), r * sin(a) * stretch, z))
        for ring in range(tiers - 1):
            for i in range(sides):
                a, b = ring * sides + i, ring * sides + (i + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        faces.extend([tuple(reversed(range(sides))), tuple(range((tiers - 1) * sides, tiers * sides))])
        mesh("Flusen", verts, faces, "stoff", (x, y, 0), smooth=True)
        if lod == 0:
            for i in range(11):
                a = tau * (i + rng.random()) / 11
                r = radius * rng.uniform(.31, .75)
                tuft = radius * rng.uniform(.15, .31)
                profile("Wollflocke", (x + cos(a) * r, y + sin(a) * r * stretch, .004),
                        [(tuft * .85, 0), (tuft, tuft * .26), (tuft * .70, tuft * .63),
                         (tuft * .28, tuft * .76)], "stoff", 9, stretch=.65 + rng.random() * .28)
            for i in range(32):
                a = tau * (i + rng.random()) / 32
                r = radius * rng.uniform(.47, .83)
                dx, dy = cos(a), sin(a) * stretch
                tube("Lose Faser", [(x + dx * r, y + dy * r, .008),
                                    (x + dx * r * 1.13, y + dy * r * 1.14, .011),
                                    (x + dx * r * 1.28 - dy * .007, y + dy * r * 1.26, .008),
                                    (x + dx * r * 1.37 - dy * .010, y + dy * r * 1.37, .001)],
                     rng.uniform(.0004, .00095), "stoff", 5)


def build():
    levels("dust_bunny", _detail)
