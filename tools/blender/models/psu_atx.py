from lib import cable, fasteners
from lib.neu_hardware import BLACK, UP, block, cut_plate, fan, honeycomb, levels


def detail(lod):
    cut_plate("Bodenwanne", (0, 0, .003), (.150, .160, .006), .002, "blech_schwarz")
    for x in (-.073, .073):
        block("Mantel", (x, -.002, .043), (.004, .154, .077), "lack_grau")
    for x in (-.0675, .0675):
        block("Deckelfalz", (x, 0, .0835), (.015, .160, .005), "blech_schwarz")
    for y in (-.070, .070):
        block("Deckelsteg", (0, y, .0835), (.120, .020, .005), "blech_schwarz")
    fan("fan", (0, 0, .074), .12, .016, UP, lod, guard=True, wire_sides=24)
    for x in (-.069, .018):
        block("Gittersteg", (x, -.077, .042), (.009, .004, .077), "lack_grau")
    for z in (.012, .074):
        block("Rahmenfalz", (-.026, -.077, z), (.081, .004, .011), "lack_grau")
    if lod < 2:
        honeycomb((-.026, -.078, .043), .084, .055, (5, 3)[lod], (11, 6)[lod], "zink")
    else:
        block("Abluftfeld", (-.026, -.077, .043), (.083, .003, .055), "zink")
    block("Geräteeinlass", (.047, -.074, .042), (.052, .009, .078), "blech_schwarz")
    cut_plate("IEC-Flansch", (.046, -.078, .055), (.038, .003, .026), .001, BLACK)
    block("IEC-Mulde", (.046, -.0792, .055), (.029, .0006, .018), "gummi")
    if lod < 2:
        for dx, dz in ((-.008, 0), (0, .004), (.008, 0)):
            block("Flachstift", (.046+dx, -.0798, .053+dz), (.0028, .0003, .006), "messing")
        block("Schalterrahmen", (.046, -.078, .026), (.024, .003, .013), BLACK)
        block("Netzwippe", (.046, -.079, .026), (.017, .002, .010), "lack_rot", .0005)
    block("Kabelaustritt", (0, .054, .040), (.14, .004, .068), "blech_schwarz")
    if lod < 2:
        for i, mat in enumerate((BLACK, "lack_gelb", BLACK, "lack_rot")):
            z = .032+i*.0038
            cable("Abgebundene Litze", [(.044, .055, z), (.044, .067, z), (.030, .074, z),
                  (-.028, .074, z), (-.048, .068, z), (-.053, .062, z)], .0022, mat, bend=.005, sides=6)
        block("Kabelbinder", (0, .074, .0377), (.006, .006, .017), BLACK, .001)
        fasteners("Deckelschraube", [(x, y, .083) for x in (-.067, .067) for y in (-.071, .071)], .003, "zink")
        if lod == 0:
            block("Leistungsetikett", (-.0749, .008, .044), (.0002, .096, .043), "papier")
            for z, w in ((.054, .068), (.046, .075), (.042, .065), (.038, .072), (.034, .049)):
                block("Druckzeile", (-.075, .008, z), (.0001, w, .0014), "kunststoff_grau")


def build():
    levels("psu_atx", (0, 0, .003), detail)
