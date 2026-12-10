from functools import partial
from math import cos, sin, tau

from lib import build_levels, mesh
from lib.moebel_a import panel


def lochfeld():
    # Jede Zelle trägt einen durchgehenden, oben angefasten Lochrand.
    n, pitch = 9, .06
    richtungen = [(cos(i*tau/8), sin(i*tau/8)) for i in range(8)]
    punkte, flaechen = [], []
    for zeile in range(n):
        for spalte in range(n):
            x, y = (spalte-4)*pitch, (zeile-4)*pitch
            start = len(punkte)
            for radius, z in ((pitch/2, .035), (.021, .035), (.018, .032),
                              (.018, .026), (pitch/2, .026)):
                for dx, dy in richtungen:
                    skala = radius/max(abs(dx), abs(dy)) if radius == pitch/2 else radius
                    punkte.append((x+skala*dx, y+skala*dy, z))
            for ring in range(4):
                a, b = start+ring*8, start+(ring+1)*8
                for i in range(8):
                    j = (i+1) % 8
                    flaechen.append((a+i, a+j, b+j, b+i))
    mesh("Durchbrochene Lochplatte", punkte, flaechen, "alu")


def detail(lod):
    b = partial(panel, lod)
    if lod == 0:
        lochfeld()
        for d in (-.285, .285):
            b("Tragrahmen", (d, 0, .0175), (.030, .54, .035), "stahl", .002)
            b("Tragrahmen", (0, d, .0175), (.6, .030, .035), "stahl", .002)
            b("Unterzug", (d*.84, 0, .015), (.012, .54, .022), "stahl", 0)
    else:
        b("Belüftungsplatte", (0, 0, .0175), (.6, .6, .035), "alu")
        if lod == 1:
            for d in (-.262, .262):
                b("Randfalz", (d, 0, .0345), (.012, .54, .002), "stahl", 0)
                b("Randfalz", (0, d, .0345), (.54, .012, .002), "stahl", 0)


def build():
    build_levels("floor_vent_tile", detail)
