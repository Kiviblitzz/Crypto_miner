"""Abgehängte Gitterrinne mit gebogenen Körben und gebündelten Leitungen."""
from math import sin, tau

from lib import build_levels, cylinder, tube
from lib.neu_technik import X, ceiling_preview, panel


def detail(lod):
    n = (8, 6, 4)[lod]
    for x in (-.697, .697):
        for y in (-.129, .129):
            cylinder("Deckenrosette", (x, y, -.008), .021, .016, "zink", n)
            cylinder("Gewindestab", (x, y, -.348), .006, .678, "zink", n)
            if lod < 2:
                cylinder("Kontermutter", (x, y, -.694), .012, .011, "stahl", 6)
        panel("Hängebügel", (x, 0, -.692), (.035, .300, .016), "lack_grau")
    for y in (-.145, .145):
        for z in (-.596, -.693):
            cylinder("Randdraht", (0, y, z), .005, 1.998, "zink", n, X)
    for y in (-.084, 0, .084):
        cylinder("Längsdraht", (0, y, -.695), .005, 1.998, "zink", n, X)
    count = (21, 9, 3)[lod]
    for i in range(count):
        x = -.992+1.984*i/(count-1)
        tube("Drahtkorb", [(x, -.142, -.594), (x, -.142, -.678), (x, -.132, -.690),
             (x, .132, -.690), (x, .142, -.678), (x, .142, -.594)], .004, "zink", n)
    for i, (y, r, m) in enumerate(((-.084, .019, "gummi"), (-.042, .016, "gummi"),
            (.006, .019, "kunststoff_blau"), (.058, .013, "gummi"), (.089, .010, "kupfer"))):
        steps = (12, 6, 2)[lod]
        tube("Leitungsstrang", [(1.996*(j/steps-.5), y+.008*sin(tau*j/steps+i),
             -.688+r+.003*sin(tau*j/steps)**2) for j in range(steps+1)], r, m, n)
    if lod == 0:
        for x in (-.56, .31, .72):
            tube("Bindegurt", [(x, -.105, -.675), (x, -.101, -.653), (x, -.076, -.645),
                 (x, .092, -.655), (x, .100, -.674)], .004, "kunststoff_schwarz", 6)


def build():
    build_levels("cable_tray", detail)


def preview(engine):
    ceiling_preview("cable_tray", engine, .76)
