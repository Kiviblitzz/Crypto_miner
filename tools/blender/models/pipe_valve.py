"""Flanschschieber mit Gussoberteil, Stopfbuchse und gekröpftem Handrad."""
from math import cos, sin, tau

from lib import build_levels, cylinder, empty, join, lathe
from lib.neu_technik import X, collar, panel, strut


def detail(lod):
    n = (28, 16, 8)[lod]
    for s in (-1, 1):
        x = s*.681
        panel("Ankerplatte", (x, 0, .020), (.217, .500, .040), "zink")
        panel("Rohrstuhl", (x, 0, .115), (.094, .209, .154), "gusseisen")
        if lod < 2:
            collar("Anschlussrohr", (s*.615, 0, .289), .135, .118, .772, "zink", n, X)
        else:
            cylinder("Anschlussrohr", (s*.610, 0, .289), .135, .790, "zink", n, X)
        for d in (.266, .984):
            if d > .9 and lod < 2:
                collar("Losflansch", (s*.976, 0, .289), .181, .130, .048, "lack_blau", n, X)
            else:
                cylinder("Flansch", (s*d, 0, .289), .181, .050, "lack_blau", n, X)
            if lod == 0:
                for i in range(8):
                    a = tau*i/8
                    cylinder("Bundmutter", (s*(1.000 if d > .9 else d+.032), .160*cos(a), .289+.160*sin(a)),
                             .012, .018, "zink", 6, X)
    cylinder("Schieberkörper", (0, 0, .289), .176, .497, "lack_blau", n, X)
    lathe("Gusshaube", (0, 0, 0), [(.152, .331), (.164, .408), (.170, .430), (.17, .457),
           (.137, .469), (.081, .519), (.058, .540)], "lack_blau", n)
    cylinder("Stopfbuchsbrille", (0, 0, .546), .061, .026, "messing", n)
    cylinder("Spindel", (0, 0, .597), .018, .092, "edelstahl", n)
    wheel = empty("spin_wheel", (0, 0, .660))
    parts = [collar("Radkranz", (0, 0, 0), .168, .147, .024, "lack_rot", n),
             cylinder("Nabenkappe", (0, 0, 0), .038, .055, "lack_rot", n)]
    for i in range(3 if lod == 2 else 5):
        a = tau*i/(3 if lod == 2 else 5)
        parts.append(strut("Radspeiche", (0, 0, -.016), (.156*cos(a), .156*sin(a), .003),
                           .017, .012, "lack_rot"))
    join(parts, "Handrad").parent = wheel


def build():
    build_levels("pipe_valve", detail)
