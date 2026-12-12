"""Gestecktes Weitspannregal mit C-Ständern, Riegelklauen und Spanplatten."""
from lib import build_levels, cylinder, empty
from lib.neu_technik import FRONT, grille, panel, strut

HEIGHTS = (.130, .700, 1.270, 1.840)


def detail(lod):
    for s in (-1, 1):
        x = s*.462
        for t in (-1, 1):
            y = t*.212
            panel("Schuhplatte", (x, y, .012), (.046, .046, .024), "zink")
            panel("Ständersteg", (x+s*.015, y, 1.006), (.009, .042, 1.988), "lack_blau")
            if lod == 0:
                face = grille("Einhängelochung", (x, y+t*.019, 1.011), .034, 1.978, 1, 46, .020, "lack_blau")
                if t > 0:
                    face.rotation_euler.z = 3.141593
            else:
                panel("Ständerfalz", (x, y+t*.017, 1.011), (.039, .009, 1.978), "lack_blau")
        for i in range(3):
            z = HEIGHTS[i]
            a, b = (-.197, .197) if i%2 else (.197, -.197)
            strut("Fachwerkdiagonale", (x, a, z), (x, b, HEIGHTS[i+1]), .018, .017, "zink")
    for z in HEIGHTS:
        panel("Fachboden", (0, 0, z-.010), (.915, .414, .020), "spanplatte")
        for y in (-.204, .204):
            panel("Kastentraverse", (0, y, z-.042), (.903, .034, .058), "lack_orange")
            if lod < 2:
                for x in (-.437, .437):
                    panel("Anschlussklaue", (x, y, z-.051), (.046, .047, .082), "lack_orange")
                    if lod == 0:
                        cylinder("Sicherungsstift", (x, y-.025, z-.042), .006, .010, "zink", 8, FRONT)
        if lod < 2:
            for x in (-.212, .212):
                panel("Tiefenauflage", (x, 0, z-.030), (.026, .395, .019), "zink")


def build():
    build_levels("shelf_heavy", detail)
    for row, z in enumerate(HEIGHTS):
        for col, x in enumerate((-.232, .232)):
            empty(f"slot_{row*2+col}", (x, 0, z))
