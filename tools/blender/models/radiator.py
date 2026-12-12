"""Gliederheizkörper mit zwei Wassersäulen je Gussglied und geriffeltem Thermostat."""
from math import cos, sin, tau
from lib import build_levels, cylinder, lathe, tube
from lib.neu_technik import X, casing, orient, panel


def detail(lod):
    n = (20, 12, 8)[lod]
    count = (19, 13, 9)[lod]
    pitch = .814/count
    for z in (.148, .551):
        cylinder("Nippelsammler", (-.029, 0, z), .045, .851, "blech_weiss", n, X)
    for i in range(count):
        x = -.030+pitch*(i+.5-count/2)
        w = pitch*.73
        if lod == 2:
            panel("Gussglied", (x, 0, .355), (w, .117, .459), "blech_weiss")
            continue
        if lod == 1:
            casing("Gussglied", (x, 0, 0), [(.116, w*.8, .086, .009), (.156, w, .117, .012),
                   (.224, w*.75, .092, .012), (.500, w*.75, .092, .012), (.545, w, .117, .012),
                   (.583, w*.75, .091, .009)], "blech_weiss", 1)
            continue
        for y in (-.031, .031):
            casing("Wasserkanal", (x, y, 0), [(.116, w*.83, .036, .009), (.145, w, .055, .011),
                   (.184, w*.82, .053, .011), (.215, w*.72, .039, .010),
                   (.493, w*.72, .040, .010), (.535, w, .055, .011),
                   (.567, w, .055, .011), (.583, w*.75, .034, .009)], "blech_weiss", 1)
    for x in (-.341, .278):
        panel("Wandlasche", (x, .050, .318), (.041, .020, .185), "zink")
    tube("Rücklaufbogen", [(-.432, 0, .148), (-.467, 0, .148), (-.487, 0, .122), (-.487, 0, 0)],
         .013, "kupfer", n)
    cylinder("Ventil", (.408, 0, .551), .023, .059, "messing", n, X)
    cylinder("Verschraubung", (.436, 0, .551), .028, .018, "zink", 6, X)
    orient(lathe("Thermostat", (.448, 0, .551), [(.028, -.004), (.033, .003), (.031, .041),
           (.025, .051)], "kunststoff_beige", n), X)
    if lod == 0:
        for i in range(14):
            a = tau*i/14
            rib = panel("Griffrippe", (.469, .031*cos(a), .551+.031*sin(a)),
                      (.036, .005, .006), "kunststoff_beige")
            rib.rotation_euler.x = a


def build():
    build_levels("radiator", detail)
