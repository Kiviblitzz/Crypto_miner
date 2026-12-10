from lib.geometry import box, cylinder, slats
from lib.moebel_b import glass, levels, profile


def _bottle(x, y, z, kind, lod):
    mats = ("pcb_gruen", "karton", "kunststoff_grau")
    height = (.154, .143, .160)[kind]
    r = (.024, .023, .022)[kind]
    sides = (12, 8, 6)[lod]
    profile("Flasche", (x, y, z), [(r * .84, 0), (r, .008), (r, height - .042),
                                   (.010, height - .022), (.010, height - .005)],
            mats[kind], sides)
    if lod < 2:
        cylinder("Kronkorken", (x, y, z + height - .005), .012, .008, "alu", sides)
    if lod == 0:
        profile("Banderole", (x, y, z + .032), [(r + .0007, 0), (r + .0007, .042)],
                ("kunststoff_weiss", "karton", "kunststoff_weiss")[(kind + 1) % 3], sides)


def _detail(lod, stage):
    white, dark = "blech_weiss", "kunststoff_schwarz"
    edge = (.006, .002, 0)[lod]
    for x in (-.185, .185):
        for y in (-.155, .172):
            box("Fuß", (x, y, .012), (.045, .045, .024), "gummi", edge)
    box("Rückwand", (0, .227, .432), (.500, .046, .816), white, edge)
    for x in (-.231, .231):
        box("Isolierte Außenwand", (x, .018, .480), (.036, .416, .662), white, edge)
        box("Türprofil", (x, -.208, .458), (.029, .040, .742), dark, edge)
    box("Kompressorsockel", (0, .014, .087), (.500, .461, .128), white, edge)
    box("Deckel", (0, .015, .830), (.50, .455, .040), white, edge)
    for z in (.105, .810):
        box("Türquerprofil", (0, -.207, z), (.474, .042, .051), dark, edge)
    glass(box("Türglas", (0, -.217, .455), (.442, .006, .660), "glas", 0))
    for z in (.575, .728):
        box("Griffhalter", (.202, -.235, z), (.026, .027, .019), dark, edge)
    box("Türgriff", (.202, -.243, .651), (.023, .014, .173), "alu", edge)
    box("led_light", (0, -.167, .785), (.391, .012, .013), "led_blau", edge)
    for row, z in enumerate((.167, .365, .563)):
        box("Regalboden", (0, .009, z), (.449, .365, .013), "blech_weiss", edge)
        box("Regalfront", (0, -.172, z + .003), (.434, .018, .022), "alu", edge)
        if lod < 2:
            for col in range(6 if lod == 0 else 4):
                x = (col - (2.5 if lod == 0 else 1.5)) * (.064 if lod == 0 else .096)
                _bottle(x, -.115, z + .007, (col // 2 + row) % 3, lod)
                if lod == 0 and (row + col) % 4:
                    _bottle(x + .005, -.042, z + .007, (col // 2 + row) % 3, lod)
        else:
            for x in (-.139, 0, .139):
                cylinder("Flasche", (x, -.10, z + .078), .023, .142, "pcb_gruen", 6)
    if lod == 0:
        slats("Frontgitter", (0, -.220, .056), (.30, .007, .003), dark, 4, .006, axis=2)


def build():
    levels("fridge_drinks", _detail)
