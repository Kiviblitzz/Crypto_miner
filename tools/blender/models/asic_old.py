from lib import cable, fasteners, folded_sheet
from lib.neu_hardware import BLACK, FRONT, block, fan, fins, levels, port


def detail(lod):
    for x in (-.052, .052):
        block("Gleitschiene", (x, 0, .005), (.024, .279, .010), "gummi")
    folded_sheet("Offene Trägerwanne", (0, 0, .010), (.140, .300, .002), "zink", flange=.023, bead=.003)
    for y in (-.115, .141):
        for x in (-.067, .067):
            block("Eckfalte", (x, y, .089), (.006, .013, .142), "lack_grau")
        block("Kantbrücke", (0, y, .156), (.14, .013, .008), "lack_grau")
    fan("in", (0, -.133, .075), .12, .024, FRONT, lod, guard=True)
    for i, x in enumerate((-.044, 0, .044)):
        block("Hashplatine", (x, .009, .083), (.003, .229, .127), "pcb_gruen")
        for y in ((-.061, .008, .077) if lod < 2 else (.009,)):
            length = .055 if lod < 2 else .207
            block("Wärmespreizer", (x-.004, y, .085), (.005, length, .087), "alu")
            if lod < 2:
                fins("Kühlkamm", (x-.014, y, .085), (.016, length, .084), (9, 4)[lod], 2)
                block("Leistungsdrossel", (x+.004, y, .131), (.006, .018, .013), BLACK)
        if lod < 2:
            block("Stromleiste", (x, .10, .145), (.015, .033, .011), "kunststoff_beige")
            cable("Versorgung", [(x, .105, .148), (x+.008, .123, .149), (x+.010, .132, .121),
                  (x+.006, .135, .040)], .0024, "lack_gelb", bend=.007, sides=5)
    if lod < 2:
        port("Seriell", (-.035, -.125, .146), .024, .012, .023, lod)
        block("Schnittstellenkarte", (-.028, -.106, .138), (.057, .041, .002), "pcb_gruen")
        if lod == 0:
            fasteners("Deckelschraube", [(x, y, .157) for x in (-.059, .059)
                      for y in (-.115, .141)], .004, "stahl")


def build():
    levels("asic_old", (-.052, 0, .005), detail)
