from lib.geometry import box, cylinder, slats
from lib.moebel_b import face, levels


def _detail(lod, stage):
    edge = (.006, .003, 0)[lod]
    white, dark = "blech_weiss", "kunststoff_schwarz"
    box("Bodenplatte", (0, 0, .016), (.50, .50, .032), "stahl", edge)
    box("Standprofil", (0, .082, .205), (.19, .23, .354), "blech_schwarz", edge)
    box("Schaltschrank", (0, .008, .730), (.396, .305, .740), white, edge)
    box("Tür", (0, -.153, .728), (.385, .024, .704), white, edge)
    box("Bedienfeld", (0, -.172, .889), (.291, .020, .277), "kunststoff_grau", edge)
    box("Displayrahmen", (0, -.185, .941), (.217, .011, .100), dark, edge)
    if lod == 0:
        face("screen", (0, -.191, .941), (.189, .078), "bildschirm", stage)
    else:
        box("Anzeigefläche", (0, -.191, .941), (.189, .002, .078), "bildschirm", 0)
    for x, name, color in zip((-.071, 0, .071), ("ok", "warn", "err"), ("gruen", "gelb", "rot")):
        cylinder("Fassung", (x, -.187, .838), .015, .011, dark, (16, 10, 6)[lod], (0, -1, 0))
        cylinder(f"led_{name}", (x, -.195, .838), .011, .007, "led_" + color,
                 (16, 10, 6)[lod], (0, -1, 0))
    box("Türgriff", (.153, -.173, .665), (.031, .025, .097), dark, edge)
    for x in (-.090, .090):
        count = (8, 5, 3)[lod]
        slats("Lüftungsschlitz", (x, -.165, .506), (.125, .003, .006), dark, count, .014, axis=2)
    for x in (-.118, -.060, .060, .118):
        cylinder("Kabelverschraubung", (x, -.074, .342), .020, .033, dark, 6)
        if lod < 2:
            cylinder("Überwurfmutter", (x, -.074, .337), .023, .011, "alu", 6)
    box("Lüftungsgitter hinten", (0, .163, .889), (.270, .012, .150), dark, edge)
    slats("Gitterlamelle", (0, .171, .889), (.242, .009, .009), "stahl", 6, .020, axis=2)
    box("Typenschild", (.095, .164, .668), (.115, .009, .068), "alu", edge)
    box("Kabeleinführung", (-.083, .164, .458), (.155, .025, .078), dark, edge)
    for x in (-.120, -.046):
        cylinder("Kabeltülle hinten", (x, .187, .458), .019, .026, "gummi", 10, (0, 1, 0))
    if lod == 0:
        for z, width in ((.687, .073), (.673, .056), (.659, .079)):
            box("Aufdruck Typenschild", (.087, .169, z), (width, .001, .004), dark, 0)
        for z in (.515, .978):
            box("Türband", (-.186, -.166, z), (.027, .015, .047), "stahl", .002)
        for x in (-.20, .20):
            for y in (-.20, .20):
                cylinder("Bodenanker", (x, y, .034), .012, .008, "alu", 6)


def build():
    levels("load_guard", _detail)
