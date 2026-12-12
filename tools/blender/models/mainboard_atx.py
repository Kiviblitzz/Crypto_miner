from lib import cable, cylinder, empty, ring, slats
from lib.neu_hardware import BLACK, block, cut_plate, fins, levels, port


def detail(lod):
    cut_plate("ATX-Laminat", (0, 0, .0012), (.305, .244, .0024), .004, "pcb_gruen")
    block("LGA-Sockel", (.040, .028, .0056), (.054, .055, .0064), BLACK)
    block("Kontaktbett", (.040, .028, .010), (.036, .038, .0024), "gold")
    for x in (.018, .062):
        block("Spannrahmen", (x, .028, .011), (.008, .053, .004), "edelstahl")
    for y in (.005, .051):
        block("Rahmensteg", (.04, y, .011), (.038, .007, .004), "edelstahl")
    if lod < 2:
        cable("Sockelhebel", [(.017, .055, .011), (.068, .055, .011), (.070, .048, .010),
              (.070, .002, .009), (.066, -.002, .008)], .0015, "chrom", bend=.002, sides=6)
        fins("LGA-Federkontakte", (.04, .028, .0114), (.033, .035, .0006), (21, 9)[lod], 0, "messing")
    for i, x in enumerate((.080, .091, .102, .113)):
        mat = "kunststoff_beige" if i%2 else BLACK
        for dx in ((-.0022, .0022) if lod < 2 else (0,)):
            block("DIMM-Bank", (x+dx, .015, .007), (.0024 if lod < 2 else .006, .128, .0092), mat)
        if lod < 2:
            for y in (-.050, .080):
                block("Auswerfer", (x, y, .011), (.007, .007, .010), mat, .001)
    for i, x in enumerate((-.133, -.112, -.091, -.070, -.049, -.028)):
        length = .085 if i in (0, 2, 4) else .033
        mat = "kunststoff_blau" if i in (0, 4) else BLACK
        block("PCIe-Slot", (x, .084-length/2, .0068), (.008, length, .0088), mat)
        if lod < 2:
            block("Kontaktfuge", (x, .084-length/2, .0113), (.003, length-.003, .00022), "pcb_schwarz")
            block("Rasthebel", (x, .084-length, .011), (.008, .007, .005), "kunststoff_beige")
    for x, y, w, d in ((.043, .081, .072, .020), (.004, .033, .014, .060), (-.040, -.065, .042, .030)):
        cut_plate("Kühlersockel", (x, y, .005), (w, d, .0052), .003, "alu")
        fins("Rippenkamm", (x, y, .013), (w, d, .012), (10, 5, 2)[lod], 0, "lack_blau")
    for x, w, h in ((-.071, .024, .016), (-.041, .022, .023), (-.009, .030, .029),
                  (.030, .026, .030), (.068, .027, .027), (.106, .030, .022)):
        block("I/O-Schirm", (x, .111, .0024+h/2), (w, .022, h), "zink", .0008 if lod == 0 else 0)
        if lod < 2:
            for z in (.009, .017) if h > .022 else (.009,):
                block("Buchseneinsatz", (x, .1219, z), (w*.70, .0002, .006), BLACK)
    for x in (-.086, .122):
        block("Blendenwange", (x, .118, .017), (.003, .007, .029), "zink")
    block("I/O-Falz", (.018, .119, .0325), (.211, .005, .003), "edelstahl")
    if lod < 2:
        for i in range((9, 5)[lod]):
            x = -.009+i*.009
            cylinder("Feststoffkondensator", (x, -.017, .0084), .0034, .012, "alu", 12)
            block("Drossel", (x, -.028, .0068), (.007, .008, .008), "kunststoff_grau")
        cylinder("Batteriehalter", (-.10, -.043, .005), .014, .0052, BLACK, 20)
        cylinder("Knopfzelle", (-.10, -.043, .0087), .010, .0022, "edelstahl", 24)
        block("ATX-24-Pol", (.138, .013, .010), (.013, .054, .015), BLACK)
        for x in (.135, .141):
            slats("Stromkontakte", (x, .013, .0176), (.003, .0027, .0003), "messing", 12, .0043, axis=1)
        for x in (-.12, -.099, -.078):
            port("SATA", (x, -.113, .008), .016, .010, .016, lod, "kunststoff_blau")
        for x in (-.14, 0, .14):
            for y in (-.11, .092):
                ring("Masseauge", (x, y, .0027), .004, .002, .0005, "messing", 12)
        if lod == 0:
            for x, y in ((-.050, -.033), (-.008, -.064), (.082, -.072)):
                block("TQFP", (x, y, .0042), (.018, .018, .0036), BLACK)
                for dx in (-.010, .010):
                    slats("Gullwing-Pin", (x+dx, y, .003), (.002, .0008, .0012), "zink", 10, .0015, axis=1)
            for i in range(8):
                y = -.102+i*.0022
                cable("Leiterzug", [(.123, y, .00255), (.072+i*.003, y, .00255),
                      (.055+i*.003, y+.017, .00255), (.030, y+.017, .00255)], .00024,
                      "messing", bend=0, sides=4)


def build():
    levels("mainboard_atx", (0, 0, .0012), detail)
    empty("slot_cpu", (.040, .028, .014))
