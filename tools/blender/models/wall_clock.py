from math import cos, sin, tau

from lib import cylinder, empty, mesh
from lib.moebel_b import glass, levels, profile
from lib.raum_b import panels


def detail(lod, stage):
    p = panels(lod)
    sides = (48, 24, 16)[lod]
    center = (0, 0, .15)
    bezel = profile("Gehäusering", center,
                    [(.129, 0), (.145, .004), (.150, .010), (.150, .027),
                     (.141, .038), (.135, .038), (.135, .012), (.129, .007)],
                    "blech_schwarz", sides, hollow=True)
    bezel.rotation_euler.x = tau / 4
    cylinder("Zifferblatt", (0, -.016, .15), .139, .009, "kunststoff_weiss", sides, (0, -1, 0))
    dark = "kunststoff_schwarz"
    for i in range(60):
        if i % (1, 5, 15)[lod]:
            continue
        a = tau * i / 60
        major = i % 5 == 0
        r = .119 if major else .127
        mark = p("Index", (r * sin(a), -.021, .15 + r * cos(a)),
                 (.009 if major else .002, .002, .024 if major else .009), dark, 0)
        mark.rotation_euler.y = a

    suffix = f"_lod{lod}" if lod else ""
    for name, y, reach, width in (("hand_h", -.026, .082, .014), ("hand_m", -.030, .116, .007)):
        # Die Blender-Vorderachse -Y wird im glTF als lokale Z-Achse exportiert.
        hand = empty(name + suffix, (0, y, .15), stage)
        paddle = mesh("Zeigerblatt", [(-width / 2, 0, -.018), (width / 2, 0, -.018),
                                       (width / 2, 0, reach - .012), (0, 0, reach),
                                       (-width / 2, 0, reach - .012)], [(0, 1, 2, 3, 4)], dark)
        paddle.parent = hand
    cylinder("Nabenkappe", (0, -.032, .15), .010, .006, "kupfer", (16, 12, 8)[lod], (0, -1, 0))
    glass(cylinder("Uhrglas", (0, -.035, .15), .137, .003, "glas", sides, (0, -1, 0)))


def build():
    levels("wall_clock", detail)
