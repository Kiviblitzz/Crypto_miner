from lib import cylinder, empty, slats
from lib.neu_hardware import block, brace, cut_plate, levels

CARDS = (-.153, -.051, .051, .153)
PLASTIC = "kunststoff_blau"


def detail(lod):
    cut_plate("Spritzgussboden", (0, 0, .012), (.446, .446, .016), .021, PLASTIC)
    for x in (-.211, .211):
        for y in (-.211, .211):
            block("Hohleckholm", (x, y, .132), (.037, .037, .264), PLASTIC, .003 if lod == 0 else 0)
    for side in (-1, 1):
        for along_x in (True, False):
            def point(u, z):
                return (u, side*.222, z) if along_x else (side*.222, u, z)
            def rail(name, u, z, length, depth, height, mat=PLASTIC):
                size = (length, depth, height) if along_x else (depth, length, height)
                block(name, point(u, z), size, mat, .0012 if lod == 0 else 0)
            for z, h in ((.019, .026), (.148, .014), (.255, .018)):
                rail("Stapelrand", 0, z, .444, .022, h)
            rail("Griffunterkante", 0, .190, .402, .015, .013)
            for u in (-.139, .139):
                if lod < 2:
                    rail("Griffwange", u, .220, .125, .015, .061)
            for i in range((8, 5, 3)[lod]):
                n = (8, 5, 3)[lod]
                u = -.201+i*.402/n
                brace("Diagonale Gussrippe", point(u, .031), point(u+.402/n, .147),
                      .012, .012, PLASTIC)
                if lod < 2:
                    brace("Kreuzrippe", point(u, .147), point(u+.402/n, .032),
                          .009, .009, PLASTIC)
            if lod == 0:
                rail("Geprägtes Markenfeld", 0, .163, .088, .018, .036)
                rail("Einleger", 0, .164, .069, .0188, .021, "kunststoff_beige")
    cut_plate("Montagebrett", (-.036, .016, .026), (.345, .268, .016), .009, "holz_hell")
    for y, z in ((-.136, .260), (.134, .249)):
        block("Kartenlatte", (0, y, z), (.455, .034, .023), "holz_hell")
    for x in CARDS:
        block("Blechclip", (x, -.136, .274), (.025, .038, .006), "zink")
        if lod < 2:
            cylinder("Spanplattenschraube", (x, -.145, .278), .004, .006, "zink", 8)
    if lod < 2:
        for x in (-.209, .209):
            for y in (-.136, .134):
                block("Kabelbinder", (x, y, .269 if y < 0 else .258), (.009, .038, .007), "gummi")
    block("Probestück Platine", (-.051, .007, .036), (.277, .218, .004), "pcb_gruen")
    block("Probestück Netzteil", (.148, .050, .064), (.123, .160, .088), "blech_schwarz")
    if lod < 2:
        block("Sockel", (-.022, .032, .045), (.049, .047, .014), "kunststoff_schwarz")
        block("Wärmeverteiler", (-.022, .032, .054), (.036, .035, .004), "alu")
        for x in (-.13, -.104, -.078):
            block("Kartensteckplatz", (x, .040, .043), (.007, .082, .010), "kunststoff_schwarz")
        slats("Speicherbank", (.027, -.004, .044), (.005, .103, .012), "pcb_schwarz", 3, .010)
        for i in range(5):
            cylinder("Elko", (-.053+i*.011, -.042, .045), .003, .015, "alu", 8)
        block("Netzteilaufdruck", (.148, .052, .1083), (.084, .045, .0006), "blech_weiss")
        slats("Kenndaten", (.144, .052, .1087), (.054, .002, .0003), "blech_schwarz", 4, .005, axis=1)


def build():
    levels("rig_crate", (0, 0, .012), detail)
    for i, x in enumerate(CARDS):
        empty(f"slot_gpu{i}", (x, -.136, .278))
    empty("slot_mobo", (-.051, .007, .034))
    empty("slot_psu", (.148, .049, .020))
