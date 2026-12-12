"""Bodenkonsole mit separater Ansaugkassette und schwenkbarer Ausblaswalze."""
from lib import build_levels, cylinder, empty, tube
from lib.neu_technik import casing, panel, vanes

BEVEL = 0


def detail(lod):
    panel("Aufstellwanne", (0, 0, .020), (.97, .47, .040), "lack_grau")
    casing("Sockelwärmetauscher", (0, .016, 0), [(.040, .863, .356, .025), (.294, .885, .36, .025)],
           "lack_grau", 1)
    panel("Register", (0, -.166, .174), (.765, .01, .17), "blech_schwarz")
    vanes("Registerfalten", (0, -.175, .174), .748, .164, (12, 6, 3)[lod], .014, "alu")
    casing("Kassettenmantel", (0, .006, 0), [(.285, .885, .321, .047), (.374, .942, .388, .058),
           (.522, .954, .405, .073), (.617, .936, .372, .080), (.649, .894, .330, .074)],
           "kunststoff_weiss", (3, 2, 1)[lod])
    panel("Luftschacht", (0, -.188, .387), (.841, .030, .091), "kunststoff_schwarz")
    flap = empty("slot_flap", (0, -.196, .360))
    flap.rotation_euler.x = .27
    casing("Schwenkbare Luftklappe", (0, -.012, 0), [(.001, .818, .040, .011),
           (.012, .822, .048, .014)], "kunststoff_beige", 1).parent = flap
    if lod < 2:
        for x in (-.405, -.205, 0, .205, .405):
            panel("Leitschaufel", (x, -.202, .392), (.006, .026, .057), "kunststoff_grau")
        panel("Empfänger", (.346, -.193, .513), (.101, .025, .024), "bildschirm")
        for y in (-.074, -.039, -.004, .031, .066, .101):
            panel("Deckelschlitz", (0, y, .650), (.743, .011, .002), "kunststoff_grau")
    for x, mat in ((-.396, "gummi"), (-.363, "kupfer")):
        tube("Serviceleitung", [(x, .173, .178), (x, .209, .204), (x, .209, .676)], .011, mat, (10, 6, 4)[lod])
        cylinder("Anschlussmutter", (x, .209, .686), .017, .028, "messing", 6)


def build():
    build_levels("ac_split", detail)
