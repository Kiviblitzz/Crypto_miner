from functools import partial
from math import cos, sin, tau

from lib import build_levels, cylinder, ring, slats, tube
from lib.moebel_a import panel
from lib.raum_a import deckenvorschau, schraube


def detail(lod):
    b = partial(panel, lod)
    n = (32, 16, 8)[lod]
    achse = (1, 0, 0)
    # Der Falz läuft schraubenförmig über den Mantel.
    rohr = ring("Wickelfalzrohr", (0, 0, -.25), .232, .221, 1.974, "alu", n)
    rohr.rotation_euler.y = tau / 4
    cylinder("Dunkler Rohrinnenraum", (0, 0, -.25), .221, 1.74, "blech_schwarz", n, achse)
    if lod < 2:
        steps = (180, 85)[lod]
        tube("Spiralfalz", [(-.982 + 1.964 * i / steps, .233 * cos(tau * 6.4 * i / steps),
                           -.25 + .233 * sin(tau * 6.4 * i / steps))
                          for i in range(steps + 1)], .004, "stahl", (5, 4)[lod])
    for x in (-.987, -.68, .68, .987):
        if lod == 2 and abs(x) > .9:
            continue
        band = ring("Rohrschelle", (x, 0, -.25), .250, .226, .026, "stahl", n)
        band.rotation_euler.y = tau / 4
        if abs(x) < .9:
            b("Deckenlasche", (x, 0, -.031), (.046, .078, .062), "stahl")
        if lod == 0:
            schraube("Schellenschraube", (x, -.036, -.025), .008)
    b("Auslasskasten", (.155, -.219, -.25), (.61, .060, .163), "stahl")
    b("Öffnung", (.155, -.249, -.25), (.558, .003, .127), "blech_schwarz", 0)
    slats("Auslasslamelle", (.155, -.251, -.25), (.556, .012, .008), "alu",
          (8, 6, 3)[lod], (.015, .020, .039)[lod], axis=2)
    if lod == 0:
        for x in (-.134, .444):
            for z in (-.315, -.185):
                schraube("Gitterverschraubung", (x, -.251, z), .004)


def build():
    build_levels("duct_segment", detail)


def preview(engine):
    deckenvorschau("duct_segment", engine, -.50)
