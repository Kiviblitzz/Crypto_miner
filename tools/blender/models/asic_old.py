from lib.geometry import cylinder, slats, tube
from lib.hardware import build_levels, fan
from lib.technik_a import panel, socket


def _old(lod):
    def part(name, at, size, material="stahl"):
        panel(lod, name, at, size, material)

    for x in (-.052, .052):
        part("Gummischiene", (x, 0, .005), (.018, .246, .010), "gummi")
        part("Blechfalz", (x * 1.29, .003, .022), (.00584, .278, .024))
        part("Oberer Holm", (x * 1.29, .003, .126), (.00584, .278, .011))
    part("Blechwanne", (0, .012, .012), (.14, .276, .004))
    for side in (-1, 1):
        for x in (-.065, .065):
            part("Montagewinkel", (x, side * .139, .078), (.010, .022, .118))
        part("Stirnfalz", (0, side * .139, .138), (.14, .022, .010))
    for x in (-.036, .010, .056):
        part("Hashboard", (x, .009, .075), (.003, .245, .107), "pcb_gruen")
        part("Kühlkörperbasis", (x - .008, .015, .077), (.014, .226, .094), "alu")
        if lod < 2:
            slats("Kühlrippen", (x - .023, .015, .077), (.017, .226, .003),
                  "alu", (11, 5)[lod], (.0084, .021)[lod], axis=2)
            for z in (.042, .108):
                part("Hashboard-Stromstecker", (x, .132, z), (.019, .019, .013),
                     "kunststoff_schwarz")
    part("Controller-Träger", (0, .056, .135), (.13, .146, .006))
    part("Controller-Platine", (0, .059, .143), (.115, .130, .003), "pcb_gruen")
    socket(lod, "RJ45", (-.041, -.002, .151), (.022, .019, .018))
    if lod < 2:
        part("Controller", (.006, .041, .148), (.029, .031, .006), "kunststoff_schwarz")
        part("Spannungsregler", (-.033, .047, .148), (.013, .021, .006), "kunststoff_schwarz")
        for x in (-.036, 0, .036):
            part("Pfostenstecker", (x, .092, .150), (.023, .015, .011), "kunststoff_weiss")
        if lod == 0:
            for x in (-.046, 0, .046):
                tube("Controller-Kabel", [(x, .093, .153), (x, .114, .154),
                     (x, .135, .147), (x, .142, .134), (x, .141, .120)],
                     .003, "gummi", 6)
            for x in (-.046, .047):
                for y in (.012, .110):
                    cylinder("Schraube", (x, y, .146), .0028, .003, "alu", 8)
    fan("in", (0, -.133, .075), .12, .024, (0, -1, 0), lod, grill=True)


def build():
    build_levels("asic_old", _old)
