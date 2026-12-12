from lib import cylinder, empty, fasteners, slats
from lib.neu_hardware import BACK, BLACK, FRONT, block, cut_plate, fan, levels, port


def distant():
    block("Standkufen", (0, 0, .009), (.162, .330, .018), "gummi")
    block("Grundwanne", (0, 0, .032), (.198, .444, .028), "blech_schwarz")
    block("Deckblech", (0, 0, .444), (.200, .446, .012), "lack_grau")
    block("Kabelwand", (.097, 0, .240), (.006, .431, .402), "blech_schwarz")
    block("Glas links", (-.098, -.001, .246), (.004, .403, .368), "glas")
    for x in (-.084, .084):
        block("Frontwange", (x, -.213, .240), (.032, .024, .400), "lack_grau")
    for z, h in ((.074, .070), (.395, .087)):
        block("Frontblende", (0, -.214, z), (.14, .020, h), BLACK)
    block("Heckblech", (0, .220, .168), (.195, .010, .247), "lack_grau")
    fan("front", (0, -.192, .202), .12, .023, FRONT, 2)
    fan("rear", (-.010, .209, .348), .12, .023, BACK, 2, guard=True)
    cylinder("led_power", (-.010, -.2243, .416), .0025, .0014, "led_blau", 6, FRONT)


def detail(lod):
    if lod == 2:
        distant()
        return
    for x in (-.075, .075):
        for y in (-.165, .165):
            cut_plate("Standfuß", (x, y, .009), (.036, .054, .018), .005, "gummi")
    cut_plate("Stahlboden", (0, 0, .022), (.196, .442, .008), .006, "blech_schwarz")
    cut_plate("Deckblech", (0, 0, .446), (.200, .446, .008), .004, "lack_grau")
    block("Kabelwand", (.097, 0, .234), (.006, .432, .418), "blech_schwarz")
    block("Glas links", (-.098, -.001, .246), (.004, .403, .368), "glas", .001)
    for y in (-.209, .209):
        block("Fensterpfosten", (-.096, y, .238), (.008, .015, .406), "blech_schwarz")
    for z, h in ((.046, .043), (.435, .016)):
        block("Fensterrahmen", (-.096, 0, z), (.008, .421, h), "blech_schwarz")
    for x in (-.088, .088):
        cut_plate("Frontwange", (x, -.212, .233), (.024, .026, .419), .006, "lack_grau")
    block("Staubfilterlade", (0, -.214, .049), (.155, .020, .050), BLACK)
    block("Oberes Bedienmodul", (0, -.214, .407), (.158, .020, .070), BLACK)
    block("Einbauschacht", (0, -.223, .365), (.150, .003, .022), "blech_schwarz")
    fan("front", (0, -.192, .202), .12, .023, FRONT, lod)
    for side in (-1, 1):
        block("Filterrand", (side*.074, -.214, .214), (.008, .011, .280), BLACK)
    for i in range((23, 10)[lod]):
        z = .083+i*.254/((23, 10)[lod]-1)
        for side in (-1, 1):
            rib = block("Geknickte Filterlamelle", (side*.036, -.218, z), (.074, .006, .0035), "lack_grau")
            rib.rotation_euler.y = side*.12
    cylinder("Startknopf", (-.037, -.223, .416), .008, .003, "edelstahl", 16, FRONT)
    cylinder("led_power", (-.010, -.2243, .416), .0025, .0014, "led_blau", 10, FRONT)
    if lod < 2:
        for x in (.025, .052):
            port("Front-USB", (x, -.225, .416), .014, .006, .009, lod, "kunststoff_blau")
        fasteners("Glasschraube", [(-.0974, y, z) for y in (-.185, .184)
                  for z in (.079, .412)], .004, "gummi", axis=(-1, 0, 0))
        block("Platinenschlitten", (.087, .049, .255), (.004, .312, .312), "zink")
        for y in (-.044, .126):
            block("Prägesicke", (.083, y, .247), (.006, .010, .185), "zink", .002)
        for y in (-.044, .165):
            for z in (.133, .386):
                cylinder("Board-Abstand", (.082, y, z), .004, .008, "messing", 6, (-1, 0, 0))
        for y in (-.087, .180):
            block("Kabelöse", (.083, y, .197), (.006, .018, .041), "gummi", .003)
        for y in (-.122, -.077):
            block("Kabeldurchführung", (.082, y, .254), (.006, .023, .088), "gummi", .003)
        block("Schachtwange", (-.084, .044, .072), (.005, .341, .068), "blech_schwarz")
        block("Netzteilabdeckung", (0, .044, .107), (.178, .341, .004), "blech_schwarz")
        slats("Schlitzfeld", (0, .105, .4495), (.111, .004, .001), BLACK, (13, 6)[lod], (.009, .018)[lod], axis=1)
    for x, w in ((-.086, .024), (.078, .042)):
        block("Heckfalz", (x, .220, .242), (w, .010, .397), "lack_grau")
    for z, h in ((.037, .024), (.113, .021), (.273, .020), (.417, .047)):
        block("Hecksteg", (0, .221, z), (.154, .008, h), "lack_grau")
    slats("PCI-Blindbleche", (0, .222, .192), (.141, .004, .010), "zink",
          (7, 5, 2)[lod], (.020, .030, .070)[lod], axis=2)
    fan("rear", (-.010, .209, .348), .12, .023, BACK, lod, guard=True)


def build():
    levels("pc_tower", (0, 0, .446), detail)
    for name, at in (("mobo", (.078, .064, .264)), ("psu", (.006, .119, .061)), ("cpu", (.066, .095, .316))):
        empty("slot_"+name, at)
    for i, z in enumerate((.215, .171, .127)):
        empty(f"slot_gpu{i}", (.028, .077, z))
