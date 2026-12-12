"""Konischer Papierkorb aus Streckmetall, mit verstärktem Boden und Bördelrand."""
from math import cos, sin, tau
from lib.geometry import mesh
from lib.neu_wohnen import levels, lined_sheet


def detail(stage):
    stage.turn("Bodenschale", (0, 0, 0), [(.104, 0), (.110, .005), (.112, .034), (.108, .038)], "lack_grau")
    stage.hoop("Oberer Rand", (0, 0, .344), .14, .132, .012, "lack_grau")
    # Diagonale Bänder überkreuzen sich auf dem konischen Mantel.
    count, steps = ((28, 9), (16, 6), (10, 4))[stage.lod]
    verts, faces = [], []
    for sign in (-1, 1):
        for i in range(count):
            start = len(verts)
            for j in range(steps+1):
                t = j/steps
                a = tau*i/count+sign*t*.79
                r = .11+.026*t+sign*.0004
                for delta in (-.013, .013):
                    verts.append((r*cos(a+delta), r*sin(a+delta), .031+.310*t))
                if j:
                    k = start+2*j
                    faces.append((k-2, k-1, k+1, k))
    lined_sheet("Streckgitter", verts, faces, "lack_grau", .0006, smooth=True)
    for k, (x, y, z) in enumerate(((-.038, .012, .050), (.041, .019, .053), (.006, -.031, .076))):
        # Gefaltete Zettel mit unregelmäßiger Oberkante und nach innen geknickten Ecken.
        n = (12, 8, 6)[stage.lod]
        verts = []
        for i in range(n):
            a = tau*i/n+k
            width = .047+.009*cos(3*a+k)
            for r, h in ((.42, -.014), (1, .007+.009*sin(3*a)), (.71+.23*sin(5*a), .030+.014*cos(2*a)), (.35, .023)):
                verts.append((r*width*cos(a), r*.041*sin(a), h))
        faces = [(4*i+j, 4*((i+1)%n)+j, 4*((i+1)%n)+j+1, 4*i+j+1) for i in range(n) for j in range(3)]
        faces.extend((tuple(reversed(range(0, n*4, 4))), tuple(range(3, n*4, 4))))
        mesh("Geknüllter Zettel", verts, faces, "papier", (x, y, z))


def build():
    levels("trash_bin", detail, (0, 0, .012))
