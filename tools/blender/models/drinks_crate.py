from lib import cylinder, join
from lib.hardware import build_levels
from lib.moebel_b import glass, profile
from lib.raum_b import panels, studio


def detail(lod):
    p = panels(lod)
    green, dark = "pcb_gruen", "kunststoff_schwarz"
    p("Kistenboden", (0, 0, .012), (.394, .294, .024), green, .005)
    if lod < 2:
        for x in (-.191, .191):
            for y in (-.141, .141):
                p("Eckstütze", (x, y, .129), (.018, .018, .240), green, .004)
    for x in (-.191, .191):
        p("Stirnwand", (x, 0, .083 if lod < 2 else .104), (.018, .300, .158 if lod < 2 else .200),
          green, .003)
        p("Griffsteg", (x, 0, .236), (.018, .300, .025), green, .004)
        for y in (-.100, .100) if lod < 2 else (-.100,):
            p("Stirnpfosten", (x, y, .197), (.018, .034, .065), green)
    for y in (-.141, .141):
        p("Seitenwand", (0, y, .074), (.400, .018, .123), green, .005)
        p("Randwulst", (0, y, .236), (.400, .018, .025), green, .004)
        if lod < 2:
            for x in (-.137, -.069, 0, .069, .137):
                p("Verstärkungsrippe", (x, y, .179), (.020, .018, .101), green, .002)
            p("Schildmulde", (.004, y * 1.054, .081), (.206, .003, .056), dark, .002)
    if lod == 0:
        for i in range(4):
            p("Flaschentrenner", ((i - 1.5) * .071, 0, .064), (.004, .267, .083), green, 0)
        for i in range(3):
            p("Flaschentrenner", (0, (i - 1) * .064, .064), (.354, .004, .083), green, 0)

    if lod == 2:
        # Aus der Ferne verdeckt das Gitter die Flaschenkörper.
        for y in (-.064, 0, .064):
            for x in (-.133, -.066, 0, .066, .133):
                if (x, y) in ((0, 0), (-.066, -.064), (.133, .064)):
                    continue
                cylinder("Flaschenhals", (x, y, .260), .012, .073, "stahl", 5)
                cylinder("Kronkorken", (x, y, .296), .013, .008, "gold", 6)
        return
    sides = (12, 7)[lod]
    bottles = []
    for row in range(4):
        for col in range(5):
            if (row, col) in ((0, 1), (1, 3), (3, 0)):
                continue
            at = ((col - 2) * .071, (row - 1.5) * .064, .023)
            bottles.append(glass(profile("Flasche", at,
                                  [(.024, 0), (.028, .010), (.028, .161), (.025, .180),
                                   (.012, .203), (.011, .268), (.012, .273)], "glas", sides)))
            tint = ("holz", green)[(row + col) % 2]
            if lod == 0:
                profile("Getönte Innenwand", at, [(.023, .004), (.026, .019), (.026, .159),
                                                   (.022, .177), (.009, .204), (.009, .269)],
                        tint, 10)
            else:
                cylinder("Flaschenkörper innen", (at[0], at[1], .127), .024, .202, tint, sides)
            cylinder("Kronkorken", (at[0], at[1], .296), .013, .008,
                     ("stahl", "gold")[col % 2], sides)
            if lod == 0:
                cylinder("Papierbanderole", (at[0], at[1], .131),
                         .0286, .048, "karton", sides)
    join(bottles, "Flaschenglas")


def build():
    build_levels("drinks_crate", detail)


def preview(engine):
    studio("drinks_crate", engine)
