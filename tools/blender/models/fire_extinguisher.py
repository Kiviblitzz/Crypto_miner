from functools import partial

from lib import build_levels, cylinder, mesh, tube
from lib.moebel_a import beam, panel
from lib.moebel_b import profile
from lib.raum_a import lack, schraube

ROT = "figur_weste"


def detail(lod):
    b = partial(panel, lod)
    n = (24, 16, 8)[lod]
    b("Wandschiene", (0, -.009, .216), (.073, .018, .357), "stahl")
    b("Unterer Wandhaken", (0, -.032, .027), (.088, .061, .041), "stahl")
    profile("Druckbehälter", (0, -.092, 0),
            [(.046, 0), (.061, .014), (.065, .038), (.065, .319), (.059, .351),
             (.034, .384), (.022, .391)], ROT, n)
    cylinder("Kopfstück", (0, -.092, .403), .028, .035, "stahl", n)
    beam(lod, "Tragegriff", (-.016, -.104, .417), (.073, -.104, .431), .021, .034, ROT)
    beam(lod, "Druckhebel", (-.015, -.104, .451), (.082, -.104, .458), .019, .031, ROT)
    cylinder("Manometerring", (-.006, -.146, .411), .021, .017, "stahl", n, (0, -1, 0))
    cylinder("Manometerblatt", (-.006, -.156, .411), .017, .004, "kunststoff_weiss", n, (0, -1, 0))
    schlauch = [(-.023, -.094, .411), (-.068, -.091, .412), (-.091, -.093, .380),
                (-.09, -.122, .222), (-.080, -.152, .188)]
    tube("Löschschlauch", schlauch, .009, "gummi", (10, 8, 6)[lod])
    tube("Düse", [(-.08, -.152, .193), (-.068, -.168, .221)], .012, "kunststoff_schwarz", 8)
    b("Piktogrammschild", (0, -.005, .55), (.20, .010, .10), ROT)
    if lod < 2:
        b("Piktogramm Flasche", (-.008, -.011, .542), (.025, .003, .036), "kunststoff_weiss", .003)
        b("Piktogramm Griff", (-.002, -.011, .564), (.020, .003, .007), "kunststoff_weiss", .001)
        tube("Piktogramm Schlauch", [(-.010, -.012, .561), (-.027, -.012, .558), (-.027, -.012, .540)],
             .0027, "kunststoff_weiss", 6)
        mesh("Piktogramm Flamme", [(.007, -.013, .524), (.036, -.013, .524), (.039, -.013, .538),
                                  (.030, -.013, .535), (.026, -.013, .554), (.013, -.013, .539)],
             [(0, 1, 2, 3, 4, 5)], "kunststoff_weiss")
    if lod == 0:
        b("Zeiger", (-.005, -.159, .415), (.003, .002, .013), "blech_schwarz", 0).rotation_euler.y = .55
        b("Blankes Prüffeld", (0, -.158, .244), (.058, .003, .080), "kunststoff_weiss", .001)
        for x in (-.087, .087):
            schraube("Schildschraube", (x, -.011, .55), .003)


def build():
    lack(ROT, 0xB4302E)
    build_levels("fire_extinguisher", detail)
