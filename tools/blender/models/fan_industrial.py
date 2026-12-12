"""Transportabler Trommellüfter in einem schwenkbaren Stahlbügel."""
from lib import build_levels, cylinder, lathe, tube
from lib.neu_technik import FRONT, X, guard, orient, panel, rotor, strut


def detail(lod):
    n = (40, 20, 12)[lod]
    for s in (-1, 1):
        x = s*.456
        panel("Kufe", (x, 0, .021), (.058, .470, .042), "gummi")
        for y in (-.178, .175):
            strut("Tragbock", (x, y, .04), (x, .012, .59), .035, .035, "lack_gelb")
        cylinder("Klemmknauf", (s*.464, .012, .588), .045, .042, "gusseisen", n, X)
    profile = [(.433, -.131), (.449, -.153), (.461, -.151), (.462, .143),
               (.448, .163), (.425, .163), (.422, .141), (.426, -.128)]
    if lod == 2:
        profile = [(.429, -.151), (.461, -.151), (.461, .163), (.425, .163)]
    orient(lathe("Trommelmantel", (0, 0, .588), profile, "lack_gelb", n, hollow=True), FRONT)
    rotor("blades", (0, -.057, .588), FRONT, .413, 6, lod, "gusseisen")
    cylinder("Außenläufer", (0, .074, .588), .097, .151, "lack_grau", n, (0, 1, 0))
    for end in ((-.37, .75), (.37, .75), (0, .169)):
        strut("Motorstern", (0, .109, .588), (end[0], .109, end[1]), .033, .022, "zink")
    panel("Tragegriffsteg", (0, .003, 1.088), (.223, .030, .024), "gummi")
    for x in (-.102, .102):
        panel("Grifflasche", (x, .003, 1.058), (.017, .025, .066), "lack_gelb")
    if lod < 2:
        guard("Vordergitter", (0, -.164, .588), FRONT, .427, lod, rings=7)
        guard("Hintergitter", (0, .149, .588), (0, 1, 0), .423, lod, rings=3)
        panel("Klemmdose", (.302, .131, .791), (.108, .065, .102), "lack_grau")
        tube("Motorleitung", [(.30, .154, .765), (.279, .157, .708), (.113, .143, .639),
                            (.075, .140, .623)], .009, "gummi", 8)


def build():
    build_levels("fan_industrial", detail)
