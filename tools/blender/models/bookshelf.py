from math import radians

from lib import cylinder
from lib.hardware import build_levels
from lib.raum_b import panels


BOOKS = ("karton", "blech_schwarz", "pcb_gruen", "stoff", "holz", "kunststoff_grau")


def detail(lod):
    p = panels(lod)
    for x in (-.389, .389):
        p("Regalseite", (x, 0, .9), (.022, .300, 1.800), "holz", .006)
    for z in (.099, .416, .762, 1.115, 1.454, 1.788):
        p("Regalbrett", (0, -.002, z), (.756, .289, .024), "holz", .005)
    p("Rückwand", (0, .143, .937), (.756, .014, 1.685), "karton")
    p("Sockelblende", (0, -.090, .050), (.757, .024, .100), "holz")
    for row, z in enumerate((.428, .774, 1.127, 1.466)):
        x = -.347 if row % 2 == 0 else -.319
        for i in range((8, 6, 4)[lod]):
            width = .028 + .009 * ((i * 3 + row * 2) % 4)
            height = .163 + .020 * ((i * 7 + row * 2) % 6)
            depth = .134 + .024 * ((i + row) % 4)
            mat = BOOKS[(i + 2 * row) % len(BOOKS)]
            center = (x + width / 2, .073 - depth / 2, z + height / 2)
            leaning = i == 5 and row in (0, 3)
            book = p("Buchrücken", center, (width, depth, height), mat, .003)
            if leaning:
                book.rotation_euler.y = radians(-8)
                book.location.x += .011
            if lod == 0 and not leaning:
                p("Buchschnitt", (center[0], center[1] + .003, z + height - .001),
                  (width - .007, depth - .012, .004), "kunststoff_weiss", 0)
                if i % 2 == 0:
                    for dy in (.028, .039):
                        p("Rückenprägung", (center[0], center[1] - depth / 2, z + height - dy),
                          (width * .76, .002, .003), "gold", 0)
            x += width + (.007 if leaning else .002)

    for x, mat in ((.183, "kunststoff_grau"), (.266, "pcb_gruen")):
        p("Ordner", (x, -.005, .903), (.074, .251, .270), mat, .004)
        if lod < 2:
            p("Rückenschild", (x, -.132, .954), (.044, .004, .082), "kunststoff_weiss", .001)
            cylinder("Griffloch", (x, -.134, .828), .012, .006, "kunststoff_schwarz", 12, (0, -1, 0))
    p("Aufbewahrungskiste", (.096, -.002, .205), (.462, .243, .188), "karton", .006)
    p("Stülpdeckel", (.096, -.002, .305), (.476, .254, .039), "karton", .005)
    p("Griffmulde", (.096, -.125, .266), (.094, .005, .026), "holz", .004)


def build():
    build_levels("bookshelf", detail)
