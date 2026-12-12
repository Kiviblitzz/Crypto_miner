from math import pi

from lib import cable, cylinder, fasteners, lathe
from lib.neu_hardware import BLACK, FRONT, block, cut_plate, id_plate, levels, port


def detail(lod):
    for x in (-.062, .062):
        block("Isolierschuh", (x, -.016, .007), (.034, .340, .014), "gummi")
    cut_plate("Grundwanne", (0, -.020, .024), (.170, .370, .020), .007, "zink")
    for i, z in enumerate((.047, .082, .117, .152)):
        block("Hashkassette", (0, .009, z), (.154, .314, .025), "blech_schwarz" if i%2 else "lack_grau")
        cut_plate("Wasserkühlplatte", (0, .009, z+.0155), (.166, .320, .006), .008, "alu")
        if lod < 2:
            for x in (-.082, .082):
                block("Decknaht", (x, .009, z+.016), (.003, .320, .002), "kupfer")
    cut_plate("Steuerdeckel", (0, -.020, .189), (.170, .364, .040), .008, "lack_grau")
    block("Bedienblech", (0, -.196, .177), (.166, .012, .059), "blech_schwarz", .001)
    port("RJ45", (-.049, -.205, .166), .021, .018, .018, lod)
    cylinder("led_ok", (-.022, -.2038, .166), .0027, .0024, "led_gruen", 10, FRONT)
    for x, color in ((-.044, "lack_blau"), (.044, "lack_rot")):
        if lod < 2:
            cylinder("Sammelrohr", (x, -.163, .100), .012, .148, "kupfer", (16, 10, 6)[lod])
        cylinder("Verschraubung", (x, -.163, .098), .018, .021, "messing", 6, (0, 1, 0))
        profile = [( .012, 0), (.016, .004), (.016, .010), (.014, .012), (.014, .024),
                   (.017, .026), (.017, .030), (.010, .030), (.009, .022)]
        obj = lathe("Schnellkupplung", (x, -.175, .098), profile if lod < 2 else
                    [(.015, 0), (.017, .030), (.009, .030), (.009, .018)], "edelstahl", (20, 12, 8)[lod])
        obj.rotation_euler.x = pi/2
        if lod < 2:
            cylinder("Kennring", (x, -.194, .098), .015, .005, color, 16, (0, 1, 0))
            for z in (.048, .083, .118, .153):
                cable("Sammlerbogen", [(x, -.147, z), (x, -.163, z)], .0042, "kupfer", sides=6)
    for x in (-.059, .059):
        block("Rückwandfalz", (x, .187, .103), (.019, .036, .151), "zink")
    if lod < 2:
        id_plate((-.021, -.131, .2093), .073, .043, lod)
        fasteners("Deckelbolzen", [(x, y, .2074) for x in (-.073, .073)
                  for y in (-.183, .147)], .004, "zink")
        block("Leistungseingang", (.043, -.204, .168), (.032, .002, .023), BLACK)


def build():
    levels("asic_hydro", (-.062, -.016, .007), detail)
