from lib import cable, folded_sheet
from lib.neu_hardware import BLACK, FRONT, block, cut_plate, fan, fins, levels, port


def detail(lod):
    for x in (-.095, .095):
        block("Auflage", (x, .067, .004), (.034, .103, .008), "gummi")
    cut_plate("Desktop-Hub", (0, .065, .022), (.254, .131, .028), .009, "lack_grau")
    cut_plate("Portdeckel", (0, .065, .037), (.249, .126, .003), .008, "blech_schwarz")
    for row, y in enumerate((.038, .091)):
        for i in range(5):
            x = (i-2)*.046
            if lod < 2:
                block("USB-Stecker", (x, y, .045), (.014, .007, .014), "zink")
            block("Stickplatine", (x, y, .079), (.027, .005, .080), "pcb_gruen")
            h = .043+.004*((i+row)%2)
            block("Wärmespreizer", (x, y-.004, .089), (.029, .005, h), "alu")
            if lod < 2:
                fins("Kleinkühler", (x, y-.010, .089), (.028, .009, h), (6, 3)[lod], 0,
                     "lack_blau" if row else "alu")
                block("Quarz", (x-.006, y-.004, .059), (.008, .003, .010), "edelstahl")
                if lod == 0:
                    block("Spannungsregler", (x+.006, y-.004, .057), (.009, .003, .007), BLACK)
                    block("USB-Portkragen", (x, y, .039), (.021, .012, .002), BLACK)
    folded_sheet("Lüfterschuh", (0, -.094, .0015), (.100, .073, .0015), "zink", flange=.020, bead=.002)
    for x in (-.036, .036):
        block("Stütze", (x, -.091, .028), (.008, .014, .050), "lack_grau")
    block("Sohlenstreifen", (0, -.094, .0008), (.095, .071, .0016), "gummi")
    fan("fan", (0, -.091, .066), .083, .018, FRONT, lod, guard=True)
    if lod < 2:
        port("Uplink", (.082, -.0005, .021), .015, .009, .016, lod, "kunststoff_blau")
        cable("Ventilatorleitung", [(.037, -.091, .035), (.059, -.083, .017), (.064, -.048, .004),
              (.077, -.026, .004), (.082, -.001, .020)], .0023, BLACK, bend=.008, sides=6)


def build():
    levels("usb_hub", (0, .065, .022), detail)
