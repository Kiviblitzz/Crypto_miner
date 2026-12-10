from lib.geometry import box, cylinder, empty, slats, tube
from lib.hardware import build_levels
from lib.technik_a import panel, socket


_CARDS = (-.153, -.051, .051, .153)


def _crate(lod):
    plastic = "kunststoff_grau"

    def part(name, at, size, material=plastic):
        panel(lod, name, at, size, material, .003)

    part("Kistenboden", (0, 0, .012), (.431, .431, .016))
    for x in (-.215, .215):
        for y in (-.215, .215):
            part("Kistenecke", (x, y, .132), (.032, .032, .264))
    for s in (-1, 1):
        side = s * .220
        for z in (.023, .248):
            part("Kistenwulst", (side, 0, z), (.026, .418, .032))
            part("Kistenwulst", (0, side, z), (.418, .026, .032))
        bars = (15, 9, 3)[lod]
        for z in ((.058, .097, .136, .175, .208) if lod < 2 else (.084, .171)):
            box("Gittersteg", (side, 0, z), (.015, .415, .008), plastic, 0)
            box("Gittersteg", (0, side, z), (.415, .015, .008), plastic, 0)
        pitch = .390 / (bars - 1)
        slats("Gitterrippe", (side, 0, .131), (.011, .009, .187), plastic,
              bars, pitch, axis=1)
        slats("Gitterrippe", (0, side, .131), (.009, .011, .187), plastic,
              bars, pitch)
        # Formrand der Griffmulde. Innen bleiben die Gitteröffnungen sichtbar.
        if lod < 2:
            for y in (-.052, .052):
                part("Griffwange", (side, y, .219), (.020, .014, .029))
            part("Griffsteg", (side, 0, .209), (.020, .10, .010))

    part("Holzbrett", (-.050, .010, .025), (.313, .256, .016), "holz")
    part("Kartenleiste", (0, -.136, .261), (.451, .032, .024), "holz")
    part("Hintere Kartenauflage", (0, .133, .250), (.444, .024, .022), "holz")
    part("Mainboard", (-.051, .007, .040), (.283, .229, .003), "pcb_gruen")
    part("Netzteil", (.148, .049, .067), (.119, .163, .094), "blech_schwarz")
    part("CPU-Kühlkörper", (-.103, .061, .055), (.058, .065, .027), "alu")
    if lod < 2:
        socket(lod, "Netzbuchse", (.150, .132, .060), (.028, .009, .020), side=1)
        slats("Kühlrippe", (-.103, .061, .076), (.002, .062, .016),
              "alu", (9, 5)[lod], (.006, .012)[lod])
        for x in _CARDS:
            part("Kartenwinkel", (x, -.136, .275), (.021, .034, .005), "stahl")
        for x in (-.205, .205):
            for y in (-.136, .133):
                part("Kabelbinder", (x, y, .266), (.009, .046, .016), "gummi")
        if lod == 0:
            for x in _CARDS:
                cylinder("Holzschraube", (x, -.142, .279), .0038, .004, "stahl", 8)
                tube("Riser-Schlaufe", [(x, .109, .245), (x, .081, .230), (x, .076, .192),
                     (x, .087, .154), (x * .66, .067, .099), (x * .60 - .045, .050, .043)],
                     .003, "gummi", 6)
            part("Netzteil-Typenschild", (.147, .054, .115), (.080, .072, .002), "blech_weiss")
            for x in (-.060, -.048):
                part("RAM", (x, .036, .064), (.004, .095, .039), "pcb_schwarz")


def build():
    build_levels("rig_crate", _crate)
    empty("slot_mobo", (-.051, .007, .034))
    empty("slot_psu", (.148, .049, .020))
    for i, x in enumerate(_CARDS):
        empty(f"slot_gpu{i}", (x, -.136, .278))
