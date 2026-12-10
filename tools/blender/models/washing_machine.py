from math import cos, sin, tau

from lib import cylinder, join, ring
from lib.moebel_b import glass, levels, profile
from lib.raum_b import panels, pivot, studio


def detail(lod, stage):
    p = panels(lod)
    sides = (40, 24, 8)[lod]
    white, dark = "blech_weiss", "kunststoff_schwarz"
    p("Blechmantel", (0, .026, .408), (.600, .548, .776), white, .008)
    p("Deckplatte", (0, .022, .823), (.596, .554, .054), "kunststoff_weiss", .006)
    if lod < 2:
        for x in (-.235, .235):
            for y in (-.199, .232):
                cylinder("Stellfuß", (x, y, .020), .025, .04, "gummi", 8)
    else:
        p("Sockel", (0, .020, .022), (.520, .494, .044), "gummi")
    p("Bedienblende", (0, -.258, .762), (.586, .030, .082), "kunststoff_weiss")
    p("Waschmittelfach", (-.163, -.277, .763), (.205, .012, .060), white)
    p("Griffmulde", (-.163, -.285, .750), (.104, .004, .011), "kunststoff_grau", .001)
    p("Tastenfeld", (.187, -.277, .765), (.145, .012, .046), dark)
    if lod < 2:
        for x in (.141, .169, .195):
            p("Taste", (x, -.284, .759), (.015, .005, .012), "kunststoff_grau", .001)
        p("Filterklappe", (.209, -.250, .112), (.092, .010, .076), "kunststoff_weiss")
    cylinder("Programmwahl", (.005, -.280, .763), .030, .026, "kunststoff_grau",
             sides, (0, -1, 0))
    if lod < 2:
        p("Markierung", (.005, -.294, .781), (.003, .003, .012), "kunststoff_weiss", 0)

    at = (0, -.255, .442)
    rotor = pivot(stage, "spin_drum", at, (0, -1, 0))
    drum = [cylinder("Trommelboden", (0, 0, .008), .168, .010, "stahl", sides)]
    shell = profile("Trommelwand", (0, 0, 0),
                    [(.171, .013), (.171, .031), (.154, .031), (.154, .013)],
                    "alu", sides, hollow=True)
    drum.append(shell)
    if lod < 2:
        for i in range(3):
            a = tau * i / 3
            lift = p("Wäschemitnehmer", (.095 * cos(a), .095 * sin(a), .016),
                     (.104, .024, .015), "alu")
            lift.rotation_euler.z = a
            drum.append(lift)
    if lod == 0:
        for radius, count in ((.045, 10), (.079, 16), (.122, 22)):
            for i in range(count):
                a = tau * (i + radius) / count
                drum.append(cylinder("Lochprägung", (radius * cos(a), radius * sin(a), .0134),
                                     .0026, .0007, dark, 6))
    for part in drum:
        part.parent = rotor
    join(drum, "Trommel")
    for label, outer, inner, depth, mat, y in (
        ("Dichtung", .215, .161, .029, "gummi", -.263),
        ("Türkranz", .226, .184, .024, "kunststoff_weiss", -.286),
        ("Innenlippe", .186, .168, .012, "stahl", -.291),
    ):
        lip = ring(label, (0, y, at[2]), outer, inner, depth, mat, sides)
        lip.rotation_euler.x = tau / 4
    glass(cylinder("Bullauge", (0, -.287, at[2]), .175, .007, "glas", sides, (0, -1, 0)))
    if lod < 2:
        p("Türgriff", (.196, -.292, at[2]), (.035, .014, .072), "kunststoff_grau", .005)
        p("Scharnier", (-.215, -.280, at[2]), (.035, .017, .080), white, .005)


def build():
    levels("washing_machine", detail)


def preview(engine):
    studio("washing_machine", engine, direction=(-1.25, -2, 1.15))
