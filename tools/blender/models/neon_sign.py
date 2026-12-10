from math import cos, sin

from lib.geometry import box, join, tube
from lib.hardware import build_levels


def detail(lod):
    edge = (.009, .004, 0)[lod]
    dark = "blech_schwarz"
    box("Standplatte", (0, 0, .020), (.50, .298, .040), dark, edge)
    for x in (-.196, .196):
        box("Wandhalterung", (x, .033, .55), (.027, .036, 1.036), "stahl", edge / 3)
        box("Abstandhalter", (x, .021, 1.155), (.045, .049, .264), "kunststoff_schwarz", edge / 3)
    box("Schildrahmen", (0, 0, 1.12), (.956, .025, .436), dark, edge)
    box("Rückplatte", (0, -.014, 1.12), (.915, .008, .397), "kunststoff_schwarz", edge / 2)
    tube("Netzkabel", [(.392, .015, .909), (.380, -.004, .848), (.264, -.011, .808),
                      (.221, .002, .756), (.212, .014, .18), (.187, .028, .042)],
         .006, "gummi", (8, 6, 4)[lod])
    count = (29, 17, 9)[lod]
    sides = (8, 6, 5)[lod]
    blue = []
    for start in (.12, 3.26):
        arc = [(cos(a) * .162, -.048, 1.12 + sin(a) * .162)
               for a in (start + 2.90 * i / (count - 1) for i in range(count))]
        blue.append(tube("Münzkontur", arc, .008, "led_blau", sides))
    join(blue, "led_blau")
    yellow = []
    for y in (1.084, 1.156):
        yellow.append(tube("Querstrich", [(-.094, -.054, y), (.096, -.054, y)],
                           .007, "led_gelb", sides))
    for x in (-.041, .037):
        yellow.append(tube("Schrägstrich", [(x - .022, -.037, 1.021), (x + .022, -.037, 1.216)],
                           .007, "led_gelb", sides))
    join(yellow, "led_gelb")
    if lod < 2:
        for x in (-.397, .397):
            for z in (.956, 1.284):
                box("Rahmenschraube", (x, -.019, z), (.012, .005, .012), "stahl", .002)


def build():
    build_levels("neon_sign", detail)
