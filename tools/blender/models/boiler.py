from math import cos, sin

from lib import cylinder, ring, tube
from lib.moebel_b import levels
from lib.raum_b import panels


def detail(lod, stage):
    p = panels(lod)
    sides = (16, 12, 8)[lod]
    white, dark = "blech_weiss", "blech_schwarz"
    p("Sockel", (0, 0, .058), (.54, .540, .116), dark, .006)
    p("Kessel", (0, .050, .826), (.60, .500, 1.444), white, .006)
    p("Obere Abdeckung", (0, .043, 1.550), (.582, .493, .072), "stahl", .005)
    p("Wartungstür", (0, -.207, .683), (.520, .030, 1.022), white, .005)
    p("Brennerhaube", (-.056, -.251, .461), (.368, .098, .308), dark, .006)
    p("Brennerblende", (-.056, -.298, .479), (.289, .004, .233), "kunststoff_grau")
    if lod < 2:
        for z in (.401, .420, .439, .458, .477):
            p("Luftschlitz", (-.066, -.301, z), (.176, .002, .005), dark, 0)
        tube("Wartungsgriff", [(.203, -.219, .936), (.203, -.243, .936),
                              (.203, -.243, 1.040), (.203, -.219, 1.040)], .008, "gummi", 6)
    p("Bedienkasten", (0, -.218, 1.371), (.505, .044, .182), dark, .005)
    cylinder("Manometerring", (-.124, -.245, 1.366), .060, .025, "stahl", sides, (0, -1, 0))
    cylinder("Manometerblatt", (-.124, -.259, 1.366), .052, .004, "kunststoff_weiss",
             sides, (0, -1, 0))
    needle = p("Druckzeiger", (-.116, -.262, 1.377), (.004, .003, .030), dark, 0)
    needle.rotation_euler.y = .61
    if lod == 0:
        for i in range(7):
            a = (i - 3) * .68
            mark = p("Skalenstrich", (-.124 + sin(a) * .043, -.262, 1.366 + cos(a) * .043),
                     (.002, .002, .007), dark, 0)
            mark.rotation_euler.y = a
    cylinder("Regler", (.091, -.249, 1.366), .032, .027, "kunststoff_grau", sides, (0, -1, 0))
    cylinder("led_on", (.183, -.244, 1.368), .008, .009, "led_gruen", 8, (0, -1, 0))

    for x, grip in ((-.194, "kupfer"), (.194, "stahl")):
        tube("Heizungsrohr", [(x, -.021, 1.570), (x, -.021, 1.795),
                             (x, .018, 1.858), (x, .195, 1.858)], .015, "kupfer", 8 if lod < 2 else 4)
        cylinder("Überwurfmutter", (x, -.021, 1.667), .025, .037, "stahl", 8)
        p("Ventilgriff", (x, -.063, 1.711), (.077, .012, .025), grip)
        p("Ventilstift", (x, -.043, 1.711), (.016, .040, .016), "stahl")
    tube("Abgasrohrbogen", [(0, .152, 1.555), (0, .152, 1.692), (0, .126, 1.785),
                           (0, .091, 1.888), (0, .091, 2.279)], .073, "stahl", sides)
    ring("Abgasrohr-Endmuffe", (0, .091, 2.274), .081, .068, .052, "stahl", sides)
    if lod < 2:
        cylinder("Rohrschelle", (0, .091, 2.098), .077, .027, "alu", sides)


def build():
    levels("boiler", detail)
