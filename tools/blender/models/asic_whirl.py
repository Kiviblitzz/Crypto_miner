from lib import cable, cylinder, louvers
from lib.neu_hardware import BACK, BLACK, FRONT, block, cut_plate, fan, fins, id_plate, levels, port


def detail(lod):
    for x in (-.058, .058):
        block("Auflagesohle", (x, 0, .006), (.024, .351, .012), "gummi")
    cut_plate("Hashkanal", (0, 0, .082), (.144, .370, .140), .006, "alu")
    for name, side, axis in (("in", -1, FRONT), ("out", 1, BACK)):
        fan(name, (0, side*.195, .083), .12, .024, axis, lod, guard=True, blades=7, wire_sides=24)
    for x in (-.053, .053):
        block("PSU-Sattel", (x, 0, .155), (.019, .335, .006), "zink")
    cut_plate("Aufsatznetzteil", (-.007, .010, .189), (.128, .385, .060), .005, "lack_grau")
    block("Steuerblende", (0, -.193, .183), (.138, .027, .049), "blech_schwarz", .002)
    port("Netzwerk", (.030, -.210, .184), .023, .018, .022, lod)
    for x, tag, mat in ((-.014, "ok", "led_gruen"), (0, "err", "led_rot")):
        cylinder("led_"+tag, (x, -.208, .186), .0028, .004, mat, (12, 8, 6)[lod], FRONT)
    block("Hinterer Montagefalz", (0, .207, .145), (.123, .006, .010), "zink")
    if lod < 2:
        for x in (-.073, .073):
            fins("Seitenstrang", (x, 0, .083), (.004, .353, .114), (9, 4)[lod], 2)
        for x in (-.051, .039):
            block("Presssicke", (x, .012, .219), (.008, .350, .002), "zink")
        id_plate((-.006, .087, .2193), .067, .040, lod)
        for y in (-.08, .044, .126):
            block("Stromschuh", (.064, y, .152), (.015, .024, .010), "kupfer")
            cable("Leistungslitze", [(.052, y, .178), (.066, y, .178), (.068, y, .169), (.064, y, .155)],
                  .0033, BLACK, bend=.004, sides=5)
        louvers("Netzteilauslass", (0, .202, .187), (.093, .005, .041), "zink", count=9, coarse=lod == 1)


def build():
    levels("asic_whirl", (-.058, 0, .006), detail)
