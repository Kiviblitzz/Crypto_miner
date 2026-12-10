from lib.geometry import box, cylinder, empty, slats
from lib.hardware import build_levels
from lib.technik_a import panel, socket


_CPU = (.040, .028)


def _mainboard(lod):
    def part(name, at, size, material="kunststoff_schwarz"):
        panel(lod, name, at, size, material, .001)

    part("ATX-Leiterplatte", (0, 0, .0012), (.305, .244, .0024), "pcb_gruen")
    x, y = _CPU
    part("Sockelfassung", (x, y, .006), (.052, .052, .008))
    part("Sockel-Halterahmen", (x, y, .011), (.047, .046, .003), "stahl")
    part("Kontaktfeld", (x, y, .013), (.035, .034, .002), "gold")
    part("Sockelhebel", (x + .027, y + .001, .010), (.004, .056, .004), "alu")
    if lod < 2:
        slats("Kontaktreihen", (x, y, .0141), (.0005, .029, .0003), "stahl",
              (16, 8)[lod], (.002, .004)[lod])
    for i, x in enumerate((.076, .087, .098, .109)):
        material = "kunststoff_grau" if i % 2 == 0 else "kunststoff_schwarz"
        part("DIMM-Sockel", (x, .015, .007), (.007, .132, .009), material)
        if lod < 2:
            for y in (-.051, .081):
                part("DIMM-Verriegelung", (x, y, .013), (.006, .007, .006), "kunststoff_weiss")

    for i, x in enumerate((-.133, -.113, -.093, -.073, -.053, -.033)):
        length = .088 if i in (0, 2, 5) else .032
        y = .095 - length / 2
        mat = "blech_weiss" if i == 2 else "kunststoff_schwarz"
        part("PCIe-Sockel", (x, y, .006), (.009, length, .008), mat)
        if lod < 2:
            box("PCIe-Führung", (x, y, .010), (.002, length - .008, .0006), "pcb_schwarz", 0)
            if length > .05:
                part("PCIe-Halteclip", (x, y - length / 2, .012), (.010, .006, .008), "kunststoff_grau")

    for x, y, w, d in ((.049, .075, .071, .019), (-.033, -.074, .038, .034),
                       (.012, .032, .015, .055)):
        part("Kühlkörper", (x, y, .008), (w, d, .011), "alu")
        if lod < 2:
            slats("Kühlrippen", (x, y, .016), (.0015, d, .008), "alu",
                  (11, 6)[lod], w * .090 if lod == 0 else w * .17)
    cylinder("Batteriehalter", (-.085, -.037, .0045), .013, .005, "kunststoff_schwarz",
             (20, 12, 8)[lod])
    cylinder("Knopfzelle", (-.085, -.037, .0077), .010, .004, "alu", (24, 16, 8)[lod])
    part("ATX-Stromleiste", (.133, .020, .010), (.012, .054, .015))
    connectors = ((-.063, .023, .017), (-.036, .020, .021), (-.004, .028, .028),
                  (.031, .023, .026), (.066, .028, .024), (.106, .030, .018))
    for z in (.004, .032):
        part("Anschlussblendenkante", (.027, .117, z), (.205, .003, .004), "stahl")
    left = -.0755
    for x, width, height in connectors:
        right = x - width / 2
        if right - left > .0005:
            part("Anschlussblendensteg", ((left + right) / 2, .117, .018),
                 (right - left, .003, .028), "stahl")
        socket(lod, "I/O-Buchse", (x, .112, .004 + height / 2), (width, .018, height), side=1)
        if height < .026:
            part("Anschlussblende", (x, .117, .017 + height / 2),
                 (width, .003, .026 - height), "stahl")
        left = x + width / 2
    part("Anschlussblendenrand", (.12525, .117, .018), (.0085, .003, .028), "stahl")
    if lod < 2:
        for x in (-.001, .014, .029, .044, .059):
            cylinder("Kondensator", (x, -.015, .008), .0035, .011, "alu", (12, 8)[lod])
        for x, y in ((-.143, -.111), (.143, -.111), (-.143, .109), (.143, .109)):
            cylinder("Schraubauge", (x, y, .0026), .0036, .0008, "gold", 8)
        for x in (-.113, -.094, -.075):
            part("SATA-Buchse", (x, -.108, .006), (.015, .019, .007), "kunststoff_grau")
    if lod == 0:
        for x, y in ((-.057, -.042), (-.016, -.048), (.082, -.073), (-.121, -.054)):
            part("IC", (x, y, .0042), (.013, .013, .0032))
            for dx in (-.0072, .0072):
                slats("IC-Pins", (x + dx, y, .003), (.002, .0006, .0006), "stahl", 8, .0014, axis=1)
        for x in (.130, .136):
            slats("Stromkontakte", (x, .020, .0175), (.003, .002, .001), "kunststoff_grau",
                  12, .004, axis=1)


def build():
    build_levels("mainboard_atx", _mainboard)
    empty("slot_cpu", (*_CPU, .014))
