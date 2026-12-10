from lib.geometry import box, cylinder, slats
from lib.hardware import build_levels, fan
from lib.technik_a import panel, socket


def _whirl(lod):
    def shell(name, at, size, material="alu"):
        panel(lod, name, at, size, material, .002)

    for x in (-.058, .058):
        shell("Standkufe", (x, 0, .006), (.026, .375, .012), "gummi")
        shell("Seitenwand", (x * 1.21, 0, .082), (.005, .376, .140))
        if lod < 2:
            for z in (.033, .045, .117, .129):
                shell("Längssicke", (x * 1.24, 0, z), (.00616, .365, .004))
    shell("Boden", (0, 0, .015), (.144, .388, .006))
    shell("Trennblech", (0, 0, .158), (.144, .408, .011), "blech_schwarz")
    shell("Netzteil", (0, .010, .191), (.142, .390, .058), "blech_schwarz")
    shell("Netzteildeckel", (0, .010, .217), (.145, .394, .006))
    shell("Anschlussblende", (0, -.196, .187), (.145, .022, .047), "blech_schwarz")
    shell("Griffauflage", (0, .060, .218), (.051, .133, .004), "blech_schwarz")
    if lod < 2:
        for y in (.006, .114):
            shell("Griffbügel", (0, y, .218), (.032, .018, .004), "kunststoff_grau")
        for x in (-.073, .073):
            slats("Netzteil-Luftschlitz", (x, .070, .187), (.003, .005, .026),
                  "kunststoff_schwarz", (18, 8)[lod], (.012, .027)[lod], axis=1)
    for side, label in ((-1, "in"), (1, "out")):
        for z in (.022, .144):
            shell("Stirnflansch", (0, side * .201, z), (.15, .018, .012), "stahl")
        for x in (-.069, .069):
            shell("Stirnprofil", (x, side * .201, .083), (.012, .018, .117), "stahl")
        fan(label, (0, side * .195, .083), .12, .024, (0, side, 0), lod, grill=True)
    socket(lod, "RJ45", (-.041, -.206, .188), (.027, .005, .020))
    socket(lod, "Kaltgerätebuchse", (.038, .202, .184), (.030, .006, .021), side=1)
    if lod < 2:
        shell("Netzschalter", (-.010, .202, .182), (.016, .006, .018), "kunststoff_schwarz")
        box("Typenschild", (.023, -.2072, .193), (.034, .0007, .011), "blech_weiss", 0)
    for x, name, material in ((-.014, "ok", "led_gruen"), (.000, "err", "led_rot")):
        cylinder("led_" + name, (x, -.208, .186), .0027, .003, material,
                 (12, 8, 6)[lod], (0, -1, 0))


def build():
    build_levels("asic_whirl", _whirl)
