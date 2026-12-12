"""Standventilator mit emailliertem Tellerfuß und zweischaligem Drahtkorb."""
from lib import build_levels, cylinder, lathe
from lib.neu_technik import FRONT, collar, guard, orient, panel, rotor

def detail(lod):
    n = (32, 16, 8)[lod]
    lathe("Ballastfuß", (0, 0, 0), [(.215, 0), (.235, .009), (.235, .025), (.219, .048),
          (.116, .060), (.048, .075)], "kunststoff_beige", n)
    cylinder("Standsäule", (0, 0, .388), .021, .651, "lack_grau", n)
    cylinder("Spannmuffe", (0, 0, .714), .029, .056, "kunststoff_schwarz", n)
    cylinder("Auszug", (0, 0, .900), .014, .349, "chrom", n)
    panel("Neigegelenk", (0, .012, 1.103), (.053, .054, .107), "kunststoff_beige")
    orient(lathe("Motorhaube", (0, .047, 1.208), [(.062, -.069), (.068, -.034),
           (.057, .044), (.034, .060)], "kunststoff_beige", n), (0, 1, 0))
    cylinder("Oszillationsknopf", (0, .065, 1.270), .012, .025, "kunststoff_grau", 12)
    collar("Korbwulst", (0, -.032, 1.208), .221, .214, .016, "alu", n, FRONT)
    rotor("blades", (0, -.037, 1.208), FRONT, .205, 3, lod, "kunststoff_blau")
    if lod < 2:
        for y, axis in ((-.073, FRONT), (.011, (0, 1, 0))):
            guard("Drahtkorb", (0, y, 1.208), axis, .217, lod, rings=6)
            collar("Korbansatz", (0, (y-.032)/2, 1.208), .218, .213, abs(y+.032), "zink", n, FRONT)
        cylinder("Emblem", (0, -.088, 1.208), .036, .010, "kunststoff_beige", n, FRONT)
        for z in (1.079, 1.102, 1.125):
            panel("Stufentaste", (0, -.017, z), (.022, .007, .012), "kunststoff_grau")


def build():
    build_levels("fan_stand", detail)
