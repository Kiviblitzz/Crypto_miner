"""Zweifeld-Klimaschrank mit separatem Steuerabteil und Bodenrückluft."""
from math import pi

from lib import build_levels, cylinder
from lib.neu_technik import FRONT, casing, digits, panel, vanes

BEVEL = 0


def detail(lod):
    panel("Maschinensockel", (0, 0, .081), (1.91, .928, .162), "gusseisen")
    casing("Gehäusefalz", (0, 0, 0), [(.13, 1.943, .910, .021), (1.948, 1.943, .910, .021),
           (1.953, 1.97, .970, .021), (2, 1.97, .970, .021)], "lack_grau", 1)
    for x, w in ((-.671, .567), (-.072, .596), (.591, .693)):
        panel("Türdichtung", (x, -.473, 1.17), (w, .017, 1.46), "gummi")
        # Die Türfüllungen sitzen vor dem zurückgesetzten Rückenteil.
        panel("Revisionstür", (x, -.468, 1.17), (w-.015, .030, 1.440), "blech_weiss")
        panel("Servicegriff", (x+w*.37, -.480, 1.09), (.026, .010, .143), "kunststoff_schwarz")
        panel("Filtersitz", (x, -.469, .284), (w, .020, .221), "blech_schwarz")
        vanes("Filterkassette", (x, -.482, .284), w-.026, .210, (13, 6, 3)[lod], .006, "alu")
        if lod < 2:
            for z in (.655, 1.715):
                panel("Türband", (x-w*.44, -.479, z), (.017, .010, .075), "zink")
    panel("Bedienterminal", (-.662, -.472, 1.53), (.401, .019, .184), "kunststoff_schwarz")
    panel("Prozessanzeige", (-.691, -.482, 1.552), (.222, .004, .094), "bildschirm")
    if lod < 2:
        digits("Solltemperatur", (-.741, -.4845, 1.552), "21", .062, "kunststoff_weiss")
        for i in range(3):
            panel("Lastbalken", (-.675+i*.030, -.4845, 1.548), (.020, .001, .012+i*.008), "kunststoff_weiss")
        for x in (-.778, -.730, -.682):
            panel("Folientaste", (x, -.483, 1.478), (.025, .003, .012), "kunststoff_grau")
    for name, x, mat in (("led_ok", -.527, "led_gruen"), ("led_err", -.495, "led_rot")):
        cylinder(name, (x, -.481, 1.443), .008, .006, mat, 8, FRONT)
    if lod < 2:
        for s in (-1, 1):
            # Seitlicher Filtereinschub mit zwei versenkten Schnellverschlüssen.
            panel("Filterdeckel", (s*.973, .015, .779), (.008, .697, .779), "lack_grau")
            for y in (-.284, .315):
                cylinder("Schnellverschluss", (s*.979, y, .788), .017, .010, "zink", 8, (s, 0, 0))
        for x in (-.47, .47):
            panel("Rückfilter", (x, .470, 1.18), (.86, .018, 1.08), "blech_schwarz")
            vanes("Wetterschutz", (x, .480, 1.18), .83, 1.03, (20, 8)[lod], .007, "zink").rotation_euler.z = pi


def build():
    build_levels("cooler_crac", detail)
