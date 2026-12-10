import math

from lib.geometry import cylinder, ring, slats
from lib.hardware import build_levels
from lib.technik_a import panel, socket


def _hydro(lod):
    def shell(name, at, size, material="alu"):
        panel(lod, name, at, size, material, .002)

    for x in (-.062, .062):
        shell("Standkufe", (x, -.016, .007), (.028, .347, .014), "gummi")
    shell("Gehäuse", (0, -.021, .105), (.169, .364, .182))
    shell("Deckel", (0, -.021, .203), (.17, .366, .014), "blech_weiss")
    shell("Stirnblende", (0, -.195, .106), (.17, .016, .180), "blech_schwarz")
    shell("Stirnkante", (0, -.201, .027), (.17, .008, .015), "blech_schwarz")
    shell("Rückblende", (0, .167, .105), (.17, .014, .181), "blech_schwarz")
    shell("Anschlussfeld", (0, -.203, .165), (.143, .0004, .042), "stahl")
    socket(lod, "RJ45", (-.050, -.2005, .166), (.025, .007, .019))
    socket(lod, "Strombuchse", (.045, -.200, .166), (.029, .008, .021))
    cylinder("led_ok", (-.022, -.2038, .166), .0027, .0024, "led_gruen",
             (12, 8, 6)[lod], (0, -1, 0))
    # Die Dichtung sitzt im Stutzen und lässt die Öffnung sichtbar.
    for x in (-.043, .043):
        cylinder("Sechskantmutter", (x, .177, .105), .023, .012,
                 "kupfer", 6, (0, 1, 0))
        port = ring("Schlauchstutzen", (x, .193, .105), .015, .010, .024,
                    "kupfer", (20, 12, 8)[lod])
        port.rotation_euler.x = -math.pi / 2
        cylinder("Dichtung innen", (x, .188, .105), .010, .006,
                 "gummi", (16, 10, 6)[lod], (0, 1, 0))
        if lod < 2:
            for y in (.186, .199):
                lip = ring("Stutzenwulst", (x, y, .105), .016, .010, .003,
                           "kupfer", (20, 12)[lod])
                lip.rotation_euler.x = -math.pi / 2
    if lod < 2:
        shell("Typenschild", (.023, -.203, .089), (.075, .001, .042), "stahl")
        slats("Kennzeilen", (.021, -.2036, .089), (.049, .0004, .002),
              "blech_weiss", (6, 3)[lod], .005, axis=2)
        for x in (-.068, .068):
            for z in (.042, .155):
                cylinder("Blendenschraube", (x, -.203, z), .0038, .004,
                         "stahl", 8, (0, -1, 0))


def build():
    build_levels("asic_hydro", _hydro)
