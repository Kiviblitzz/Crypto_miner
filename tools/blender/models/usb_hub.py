from lib.geometry import box, slats
from lib.hardware import build_levels, fan
from lib.technik_a import panel, socket


def _hub(lod):
    def part(name, at, size, material="blech_schwarz"):
        panel(lod, name, at, size, material, .002)

    part("USB-Hub Aluminiumgehäuse", (0, .065, .022), (.252, .131, .031))
    part("Buchsenplatte", (0, .065, .0375), (.243, .120, .004), "alu")
    for x in (-.090, .090):
        part("Hub-Fuß", (x, .065, .004), (.031, .105, .008), "gummi")
    for x in (-.124, .124):
        part("Seitendeckel", (x, .065, .022), (.006, .125, .030), "kunststoff_grau")
    if lod < 2:
        socket(lod, "USB-Uplink", (-.063, .127, .022), (.017, .005, .010), side=1)
        socket(lod, "Strombuchse", (-.033, .127, .022), (.013, .005, .010), side=1)
        part("Typenschild", (.076, .003, .021), (.058, .004, .010), "blech_weiss")
        for x in (-.101, -.088, -.075, -.062, -.049):
            box("Hub-Statusfenster", (x, -.0005, .027), (.005, .001, .004), "kunststoff_weiss", .0004)
    for row, y in enumerate((.043, .096)):
        for i in range(5):
            x = (i - 2) * .046
            part("USB-Stecker", (x, y, .044), (.014, .009, .012), "stahl")
            part("Stick-Leiterplatte", (x, y, .082), (.022, .004, .074), "pcb_gruen")
            z = .084 + .006 * ((i + row) % 2)
            part("Stick-Kühlkörper", (x, y - .005, z), (.028, .009, .048), "alu")
            if lod < 2:
                slats("Stick-Kühlrippe", (x, y - .010, z), (.002, .009, .048), "alu",
                      (7, 4)[lod], (.004, .0075)[lod])
                if lod == 0:
                    part("Quarz", (x + .004, y + .002, .059), (.007, .004, .005), "stahl")
                    part("Regler", (x - .004, y + .002, .065), (.009, .004, .007), "pcb_schwarz")
    part("Lüfterfuß", (0, -.098, .007), (.102, .065, .014), "gummi")
    for x in (-.032, .032):
        part("Lüfterbügel", (x, -.091, .037), (.011, .017, .052), "stahl")
    fan("fan", (0, -.091, .066), .083, .018, (0, -1, 0), lod,
        blades=7, grill=lod < 2)


def build():
    build_levels("usb_hub", _hub)
