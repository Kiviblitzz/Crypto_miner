"""Flacher gewebter Kelim mit gezacktem Mittelband und ungebleichten Fransen."""
from math import sin
from lib.neu_wohnen import levels, relief


def detail(stage):
    stage.box("Gewebe", (0, 0, .006), (1.524, 1.10, .012), "stoff_rot", .005)
    for side in (-1, 1):
        for x, w in ((.728, .016), (.68, .032)):
            stage.box("Borte", (side*x, 0, .0124), (w, 1.092, .0015), "stoff_beige", 0)
        n = (58, 32, 14)[stage.lod]
        for i in range(n):
            y = (i/(n-1)-.5)*1.075
            dx = .037-.005*abs(sin(i*3))
            relief("Kettfaden", [(side*.76, y-.003, .009), (side*(.76+dx), y-.003+.003*sin(i), .002),
                    (side*.8, y+.003, .002), (side*.76, y+.004, .009)][::side], "stoff_beige")
    for row in (-1, 0, 1):
        for i in range(5):
            x = (i-2)*.255 + .015*(row%2)
            y = row*.319
            for w, h, z, mat in ((.124, .142, .0133, "stoff_beige"), (.084, .099, .0142, "stoff_blau"), (.031, .044, .015, "stoff_rot")):
                relief("Rautenmuster", [(x-w, y, z), (x, y-h, z), (x+w, y, z), (x, y+h, z)], mat)
    if not stage.lod:
        for i in range(66):
            y = (i-32.5)*.0163
            stage.rod("Schussrippe", (-.748, y, .012), (-.703, y, .012), .0008, "stoff", 4)


def build():
    levels("rug", detail)
