from lib import cylinder, fasteners, folded_sheet
from lib.neu_hardware import BLACK, FRONT, BACK, block, cut_plate, fan, fins, id_plate, levels, port, ribbon


def detail(lod):
    for x in (-.049, .049):
        block("Schwingkufe", (x, 0, .006), (.024, .274, .012), "gummi")
    cut_plate("Pressmantel", (0, 0, .073), (.125, .299, .122), .004, "alu")
    for x in (-.0645, .0645):
        if lod < 2:
            fins("Kühlprofil", (x, 0, .074), (.006, .297, .109), (16, 6)[lod], 2)
        else:
            block("Profilwange", (x, 0, .073), (.006, .296, .106), "alu")
    for name, y, axis in (("in", -.161, FRONT), ("out", .161, BACK)):
        fan(name, (0, y, .073), .12, .023, axis, lod, guard=True)
    folded_sheet("Steuerwanne", (-.012, .042, .134), (.093, .171, .0014), "zink", flange=.020, bead=0)
    block("Controllerplatine", (-.012, .042, .140), (.086, .162, .003), "pcb_gruen")
    port("Ethernet", (-.031, -.032, .151), .021, .018, .021, lod)
    for x, tag, mat in ((.002, "ok", "led_gruen"), (.018, "err", "led_rot")):
        cylinder("led_"+tag, (x, -.024, .152), .0025, .005, mat, (12, 8, 6)[lod], FRONT)
    if lod < 2:
        block("SoC", (-.017, .043, .144), (.022, .023, .005), BLACK)
        block("Statusleiste", (.010, -.021, .149), (.029, .006, .012), BLACK)
        for y in (-.092, -.008, .076):
            block("PCIe-Stromanschluss", (.048, y, .143), (.022, .024, .018), "kunststoff_beige", .001)
            for x in (.043, .052):
                for dy in (-.007, 0, .007):
                    block("Kontaktschacht", (x, y+dy, .1522), (.005, .004, .0005), BLACK)
        for y in (.017, .051, .085):
            block("IDC", (.019, y, .146), (.009, .021, .009), "kunststoff_beige")
            ribbon("Datenband", [(.018, y, .149), (.026, y, .156), (.033, y, .158),
                   (.038, y, .155), (.041, y, .135)], .013, "kunststoff_grau", lod == 0)
        id_plate((-.019, -.099, .1343), .062, .039, lod)
        if lod == 0:
            fins("Speicherrippen", (-.016, .046, .149), (.024, .026, .008), 6, 0)
            fasteners("Distanzbolzen", [(x, y, .142) for x in (-.048, .025)
                      for y in (-.033, .115)], .003, "messing")
            for x in (-.058, .058):
                for z in (.018, .127):
                    block("Zuganker", (x, 0, z), (.009, .304, .007), "edelstahl")


def build():
    levels("asic_s9", (0, 0, .073), detail)
