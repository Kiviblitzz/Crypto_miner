from lib.geometry import box, cylinder, empty, slats
from lib.hardware import build_levels, fan


def _tower(lod):
    black, steel = "blech_schwarz", "stahl"
    bevel = .002 if lod == 0 else .001 if lod == 1 else 0
    def panel(name, at, size, mat=black):
        return box(name, at, size, mat, bevel if lod == 0 or min(size) >= .008 else 0)

    # Stahlrahmen und Glas. Die vier Füße legen die Standfläche fest.
    panel("Deckel", (0, 0, .446), (.20, .446, .008))
    panel("Boden", (0, 0, .022), (.20, .446, .008))
    if lod < 2:
        for x in (-.070, .070):
            for y in (-.161, .161):
                panel("Gummifuß", (x, y, .009), (.038, .046, .018), "gummi")
    else:
        panel("Standfuß", (0, 0, .009), (.156, .34, .018), "gummi")
    panel("Rechte Seitenwand", (.097, 0, .233), (.006, .426, .414))
    panel("Glas links", (-.098, -.001, .246), (.004, .406, .366), "glas")
    panel("Unterer Glasrahmen", (-.097, 0, .042), (.006, .426, .031))
    panel("Oberer Glasrahmen", (-.097, 0, .433), (.006, .426, .019))
    for y in (-.211, .211):
        panel("Seitenpfosten", (-.094, y, .234), (.012, .012, .416))

    # Blende mit echtem Luftdurchlass.
    for x in (-.084, .084):
        panel("Frontprofil", (x, -.216, .231), (.031, .018, .418), "kunststoff_schwarz")
    panel("Frontsockel", (0, -.216, .050), (.139, .018, .055), "kunststoff_schwarz")
    panel("Bedienfeld", (0, -.215, .414), (.139, .018, .050), "kunststoff_schwarz")
    front = fan("front", (0, -.192, .202), .12, .023, (0, -1, 0), lod)
    count = (29, 13, 3)[lod]
    slats("Frontgitter", (0, -.221, .237), (.141, .004, .0028 if lod < 2 else .007),
          steel, count, .306 / (count - 1), axis=2)
    if lod < 2:
        for x in (-.043, .043):
            box("Gittersteg", (x, -.218, .237), (.0015, .004, .315), black, 0)
    cylinder("Einschalter", (-.036, -.2239, .416), .009, .0022, steel,
             (16, 10, 6)[lod], (0, -1, 0))
    cylinder("led_power", (-.010, -.2243, .416), .0025, .0014,
             "led_blau", (12, 8, 6)[lod], (0, -1, 0))
    if lod == 0:
        panel("Reset-Taster", (.011, -.224, .416), (.008, .002, .008), "kunststoff_grau")
        for x in (.035, .053):
            panel("Front-USB", (x, -.224, .416), (.013, .002, .006))
            box("USB-Zunge", (x, -.2249, .415), (.009, .0002, .0014), "kunststoff_grau", 0)

    # Rückwand aus Streifen um Lüfter, Slotbleche und Netzteil-Ausschnitt.
    panel("Rückwand links", (-.084, .221, .244), (.030, .008, .387))
    panel("Rückwand rechts", (.077, .221, .244), (.044, .008, .387))
    panel("Rückwand oben", (0, .221, .419), (.145, .008, .047))
    panel("Rückwand Mitte", (0, .221, .282), (.145, .008, .022))
    panel("Rückwand unten", (0, .221, .111), (.145, .008, .035))
    rear = fan("rear", (-.010, .209, .348), .12, .023, (0, 1, 0), lod, grill=True)
    rear.children[0].data = front.children[0].data
    slats("Slotblech", (0, .222, .199), (.116, .005, .012), steel,
          (7, 5, 2)[lod], (.019, .025, .060)[lod], axis=2)
    panel("Netzteilrahmen unten", (0, .221, .032), (.146, .008, .012))
    panel("Netzteil-Schacht", (.006, .119, .061), (.159, .185, .069))
    if lod < 2:
        panel("Netzteilblende", (.002, .211, .064), (.136, .008, .046), steel)
        panel("Kaltgerätebuchse", (.037, .215, .065), (.026, .007, .019), "kunststoff_schwarz")
        slats("Netzteilgitter", (-.033, .215, .065), (.046, .004, .002),
              black, (6, 3)[lod], .005, axis=2)
        panel("Trennblech", (.005, .026, .103), (.163, .359, .005))

        # Blick durch die linke Seitenwand auf Platine und Steckplätze.
        panel("Mainboard-Träger", (.084, .058, .253), (.006, .320, .305), steel)
        panel("Mainboard", (.078, .064, .264), (.003, .245, .304), "pcb_gruen")
        panel("CPU-Sockel", (.071, .095, .316), (.010, .044, .044), steel)
        panel("Chipsatz-Kühler", (.070, .095, .216), (.012, .036, .029), "alu")
        slats("RAM-Sockel", (.073, .027, .315), (.009, .005, .119),
              "kunststoff_schwarz", (4, 2)[lod], .009, axis=1)
        slats("PCIe-Sockel", (.074, .089, .194), (.007, .104, .006),
              "kunststoff_schwarz", (3, 2)[lod], .021, axis=2)
        if lod == 0:
            for y in (-.039, .159):
                for z in (.128, .394):
                    cylinder("Mainboard-Schraube", (.075, y, z), .003, .002, steel, 8, (-1, 0, 0))
            slats("Kondensatorbank", (.072, .130, .362), (.009, .006, .006),
                  "alu", 6, .010, axis=1, bevel=.001)
            slats("Deckelfugen", (0, .110, .4495), (.127, .003, .001),
                  "kunststoff_schwarz", 9, .009, axis=1)


def build():
    build_levels("pc_tower", _tower)
    empty("slot_mobo", (.078, .064, .264))
    empty("slot_psu", (.006, .119, .061))
    empty("slot_cpu", (.066, .095, .316))
    for i, z in enumerate((.226, .180, .134)):
        empty(f"slot_gpu{i}", (.028, .077, z))

