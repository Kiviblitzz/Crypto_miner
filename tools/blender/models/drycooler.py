"""V-Rückkühler mit geneigten Lamellenblöcken und zwei ziehenden Ventilatoren."""
from lib import build_levels, cylinder
from lib.neu_technik import UP, X, collar, guard, panel, rotor, shroud, strut


def detail(lod):
    for x in (-.880, .880):
        for y in (-.373, .373):
            panel("Fußplatte", (x, y, .019), (.173, .193, .038), "zink")
            strut("Tragstütze", (x, y, .036), (x, y*.62, .711), .075, .061, "lack_blau")
        panel("Querjoch", (x, 0, .573), (.09, .84, .078), "lack_blau")
    for s in (-1, 1):
        a, b = (0, s*.138, .563), (0, s*.412, 1.343)
        strut("Registerkern", a, b, 1.748, .056, "blech_schwarz")
        if lod < 2:
            count = (66, 21)[lod]
            for i in range(count):
                x = (i/(count-1)-.5)*1.716
                strut("Registerfinne", (x, s*.170, .570), (x, s*.444, 1.331),
                      .007 if lod == 0 else .015, .021, "alu")
        if lod < 2:
            for z in (.795, 1.113):
                y = .138+(z-.563)*.274/.780+.049
                panel("Halteband", (0, s*y, z), (1.755, .015, .015), "zink")
        for z, y in ((.565, .154), (1.355, .430)):
            panel("Registerfalz", (0, s*y, z), (1.97, .11, .060), "lack_grau")
        cylinder("Rohrsammler", (0, s*.119, .542), .043, 1.88, "kupfer", (16, 10, 6)[lod], X)
        if lod < 2:
            collar("Sammlerflansch", (-.945, s*.119, .542), .068, .034, .052, "messing", 12, X)
    for x in (-.924, 0, .924):
        panel("Lüfterbrücke", (x, 0, 1.37), (.084, .866, .067), "lack_grau")
    for i, x in enumerate((-.466, .466)):
        collar("Einlauflippe", (x, 0, 1.440), .426, .365, .120, "lack_grau", (36, 20, 8)[lod], UP)
        if lod < 2:
            shroud("Dachblech", (x, 0, 1.400), .931, .902, .394, (32, 16)[lod], "lack_grau")
        rotor("f"+str(i), (x, 0, 1.445), UP, .354, 7, lod, "gusseisen")
        if lod < 2:
            guard("Schutzrost", (x, 0, 1.476), UP, .359, lod, rings=5)
    if lod == 0:
        for s in (-1, 1):
            strut("Registerabschluss", (-.902, s*.136, .566), (-.902, s*.411, 1.342), .053, .066, "zink")
    panel("Anschlusskasten", (-.914, -.123, .915), (.142, .250, .267), "lack_blau")


def build():
    build_levels("drycooler", detail)
