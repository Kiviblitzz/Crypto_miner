from functools import partial

from lib.geometry import cylinder, mesh, ring, tube
from lib.hardware import build_levels
from lib.moebel_a import panel, pull


def _bowl():
    # Achteckiger Rand, gebogene Seiten und ein tiefer Boden.
    verts = []
    for w, d, cut, z in ((.480, .415, .023, .902), (.413, .347, .032, .902),
                         (.391, .325, .033, .884), (.317, .258, .031, .761),
                         (.281, .223, .029, .749)):
        x, y = w / 2, d / 2
        verts.extend(((-x + cut, -y, z), (x - cut, -y, z), (x, -y + cut, z),
                      (x, y - cut, z), (x - cut, y, z), (-x + cut, y, z),
                      (-x, y - cut, z), (-x, -y + cut, z)))
    faces = []
    for row in range(4):
        a = row * 8
        for i in range(8):
            j = (i + 1) % 8
            faces.append((a + i, a + j, a + 8 + j, a + 8 + i))
    faces.append(tuple(range(32, 40)))
    return mesh("Spülbecken", verts, faces, "alu", (-.308, -.052, 0), smooth=True)


def _kitchen(lod):
    p = partial(panel, lod)
    white, top = "kunststoff_weiss", "kunststoff_grau"
    p("Sockelblende", (0, .040, .047), (1.148, .484, .094), top)
    p("Unterschrank", (0, .031, .413), (1.184, .535, .643), "holz")
    for x in (-.297, .297):
        p("Unterschranktür", (x, -.250, .421), (.570, .029, .632), white)
        p("Untere Blende", (x, -.252, .791), (.570, .029, .097), white)
        pull(lod, x, -.267, .691, .128)
        if x > 0:
            pull(lod, x, -.267, .789, .128)
    for x in (-.585, .585):
        p("Wangenstreifen", (x, .021, .790), (.029, .556, .156))
    for x, y, w, d in ((-.5665, 0, .067, .600), (.2585, 0, .683, .600),
                       (-.308, -.2725, .450, .055), (-.308, .220, .450, .160)):
        p("Arbeitsplatte", (x, y, .878), (w, d, .044), top, 0)
    p("Arbeitsplattenkante", (0, -.297, .878), (1.2, .006, .043), top, .003)
    p("Wandabschluss", (0, .280, .921), (1.199, .034, .042), top)
    _bowl()
    sides = (24, 16, 10)[lod]
    cylinder("Siebkorb", (-.31, -.051, .752), .021, .006, "stahl", sides)
    cylinder("Hahnfuß", (-.322, .186, .919), .026, .035, "stahl", sides)
    tube("Wasserhahn", [(-.322, .186, .929), (-.322, .186, 1.058), (-.322, .174, 1.094),
                       (-.322, .147, 1.106), (-.322, .063, 1.104), (-.322, .034, 1.083),
                       (-.322, .032, 1.059)], .011, "stahl", (12, 8, 6)[lod])
    if lod < 2:
        p("Mischhebel", (-.291, .189, .951), (.075, .018, .013), "alu")

    p("Kochfeld", (.292, -.026, .906), (.469, .479, .016), "blech_schwarz", .003)
    for x, y, radius in ((.210, .054, .104), (.383, -.134, .079)):
        cylinder("Gusskochplatte", (x, y, .922), radius, .022, "kunststoff_schwarz", sides)
        if lod < 2:
            ring("Plattenkante", (x, y, .916), radius + .005, radius - .002, .005, "stahl", sides)
        if lod == 0:
            for r in (.64 * radius, .82 * radius):
                ring("Rille in Kochplatte", (x, y, .933), r, r - .0014, .0006, top, 24)
    if lod < 2:
        for x in (.141, .207):
            cylinder("Kochfeldknebel", (x, -.199, .924), .019, .025, "kunststoff_schwarz", sides)
            p("Markierung", (x, -.194, .937), (.0025, .018, .001), white)

    p("Oberschrankkorpus", (0, .133, 1.745), (1.183, .334, .510))
    for x in (-.296, .296):
        p("Oberschranktür", (x, -.042, 1.745), (.570, .028, .480), white)
        pull(lod, x, -.056, 1.563, .128)
    if lod < 2:
        p("Unterboden", (0, .120, 1.481), (1.179, .349, .023), white)


def build():
    build_levels("kitchenette", _kitchen)
