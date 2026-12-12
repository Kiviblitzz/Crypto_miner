from lib import cable, cylinder, slats
from lib.neu_hardware import BLACK, UP, block, cut_plate, fan, fins, levels, port, ribbon


def detail(lod):
    cut_plate("FPGA-Träger", (0, .003, .012), (.207, .151, .003), .003, "pcb_gruen")
    for x in (-.09, .09):
        for y in (-.060, .064):
            cylinder("Distanzhülse", (x, y, .00525), .0045, .0105, "messing", 6)
    block("BGA", (-.014, .012, .017), (.054, .052, .007), BLACK)
    block("Kühlerbasis", (-.014, .012, .023), (.056, .056, .005), "alu")
    fins("Kühlfinnen", (-.014, .012, .0335), (.055, .055, .016), (12, 6, 2)[lod], 0, "lack_blau")
    fan("fan", (-.014, .012, .048), .046, .012, UP, lod)
    for x in (.038, .064):
        for y in (-.010, .027):
            block("DDR-Baustein", (x, y, .016), (.017, .027, .005), BLACK)
    if lod < 2:
        for y in (-.044, .056):
            for x in (.042, .057, .072):
                cylinder("Pufferkondensator", (x, y, .018), .003, .009, "alu", 10)
        for x in (-.056, .086):
            block("Stiftwanne", (x, .006, .017), (.009, .070, .007), BLACK)
            for dx in (-.0022, .0022):
                slats("GPIO-Stift", (x+dx, .006, .022), (.0013, .0013, .004), "gold", (17, 8)[lod], (.004, .008)[lod], axis=1)
    port("USB-B", (.020, -.072, .022), .015, .014, .015, lod, "kunststoff_blau")
    port("Ethernet", (.054, -.072, .022), .020, .017, .021, lod)
    block("IDC-Wanne", (-.081, .022, .019), (.018, .047, .011), BLACK)
    block("Programmierstecker", (-.137, .022, .008), (.026, .046, .016), "kunststoff_grau", .001)
    ribbon("JTAG-Flachband", [(-.080, .022, .024), (-.096, .022, .036), (-.108, .022, .037),
           (-.123, .022, .028), (-.136, .022, .016)], .040, "kunststoff_beige", lod == 0)
    block("USB-Adapter", (.135, -.026, .009), (.030, .018, .017), BLACK, .002 if lod == 0 else 0)
    block("Steckerblech", (.111, -.026, .009), (.020, .012, .006), "edelstahl")
    cable("USB-Leitung", [(.020, -.070, .022), (.020, -.088, .009), (.073, -.088, .004),
          (.138, -.088, .005), (.140, -.060, .006), (.135, -.033, .009)], .003, "gummi",
          bend=.012 if lod < 2 else 0, sides=(8, 6, 4)[lod])
    if lod < 2:
        slats("Prüfkontakte", (-.066, .076, .014), (.002, .016, .002), "messing", 5, .004)
    block("Prüfstecker", (-.066, .084, .013), (.023, .014, .018), "kunststoff_beige")


def build():
    levels("fpga_board", (0, 0, .012), detail)
