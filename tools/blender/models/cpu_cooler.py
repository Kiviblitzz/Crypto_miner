from lib import cable, cylinder, fasteners
from lib.neu_hardware import FRONT, block, cut_plate, fan, levels


def detail(lod):
    cut_plate("Kupferfuß", (0, .012, .004), (.049, .046, .008), .003, "kupfer")
    block("Spannbrücke", (0, .012, .011), (.087, .018, .006), "zink")
    for x in (-.038, -.014, .014, .038):
        if lod < 2:
            cable("Wärmerohr", [(x*.45, .008, .008), (x*.6, .012, .018), (x, .018, .024),
                  (x, .018, .151)], .0032, "kupfer", bend=.007, sides=(8, 6)[lod])
            cylinder("Rohrabschluss", (x, .018, .155), .0033, .010, "kupfer", 12)
    count = (22, 12, 4)[lod]
    for i in range(count):
        z = .030+i*(.118/(count-1))
        cut_plate("Stanzlamelle", (0, .0145, z), (.120, .051, .0016 if lod == 0 else .003),
                  .006, "alu")
    cut_plate("Turmabschluss", (0, .0145, .151), (.12, .051, .003), .006, "lack_grau")
    fan("fan", (0, -.0256, .092), .12, .026, FRONT, lod)
    if lod < 2:
        for x in (-.048, .048):
            block("Auflagepad", (x, -.0385, .047), (.016, .003, .012), "gummi")
        for x in (-.058, .058):
            cable("Federbügel", [(x, -.031, .051), (x, -.010, .052), (x, .016, .063),
                  (x, .018, .117), (x, -.008, .130), (x, -.031, .132)], .00135, "edelstahl", bend=.004, sides=5)
        fasteners("Federschraube", [(x, .012, .014) for x in (-.036, .036)], .0045, "stahl")


def build():
    levels("cpu_cooler", (0, .012, .004), detail)
