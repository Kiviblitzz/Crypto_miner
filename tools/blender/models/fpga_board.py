from lib.geometry import box, cylinder, mesh, slats, tube
from lib.hardware import build_levels, fan
from lib.technik_a import panel, socket


def _ribbon(name, path, width, material, offset=0, thickness=.002):
    verts = [(x, y + offset + dy, z + dz) for x, y, z in path
             for dy, dz in ((-width / 2, -thickness / 2), (width / 2, -thickness / 2),
                            (width / 2, thickness / 2), (-width / 2, thickness / 2))]
    faces = [(0, 1, 2, 3)]
    for row in range(len(path) - 1):
        i = 4 * row
        for side in range(4):
            a, b = i + side, i + (side + 1) % 4
            faces.append((a, a + 4, b + 4, b))
    faces.append(tuple(range(len(verts) - 1, len(verts) - 5, -1)))
    mesh(name, verts, faces, material)


def _fpga(lod):
    def part(name, at, size, material="kunststoff_schwarz"):
        panel(lod, name, at, size, material)

    part("Entwicklerplatine", (0, 0, .012), (.20, .15, .004), "pcb_gruen")
    for x in (-.087, .087):
        for y in (-.062, .062):
            cylinder("Abstandshalter", (x, y, .005), .005, .010, "stahl", (12, 8, 6)[lod])
            if lod == 0:
                cylinder("Befestigungsschraube", (x, y, .014), .0038, .002, "alu", 8)
    part("FPGA", (-.014, .012, .017), (.062, .059, .006))
    part("Kühlkörperbasis", (-.014, .012, .024), (.055, .052, .010), "alu")
    slats("Alulamellen", (-.014, .012, .034), (.002, .052, .014), "alu",
          (11, 6, 3)[lod], (.0048, .0096, .0192)[lod])
    fan("fan", (-.014, .012, .048), .046, .012, (0, 0, 1), lod, blades=7)

    for x in (.035, .063):
        part("Speicherchip", (x, .011, .017), (.019, .040, .005))
    socket(lod, "Ethernet", (.039, -.064, .023), (.023, .017, .017))
    socket(lod, "USB", (.007, -.065, .020), (.015, .016, .011))
    part("Erweiterungsbuchse", (.085, .018, .020), (.015, .071, .010))
    part("Flachbandstecker", (-.085, .015, .020), (.021, .055, .013))
    part("IDC-Gegenstecker", (-.135, .015, .006), (.030, .055, .012))
    part("USB-Steckergehäuse", (.136, -.045, .008), (.028, .017, .016))
    part("USB-Steckerblech", (.102, -.045, .007), (.019, .013, .008), "stahl")
    ribbon = [(-.089, .015, .027), (-.102, .015, .034), (-.115, .015, .034),
              (-.125, .015, .025), (-.131, .015, .014), (-.135, .015, .011)]
    _ribbon("Flachbandkabel", ribbon if lod < 2 else ribbon[::2] + [ribbon[-1]],
            .049, "kunststoff_grau")
    path = [(0.007, -.073, .021), (.007, -.079, .013), (.030, -.088, .007),
            (.085, -.087, .007), (.136, -.079, .007), (.143, -.066, .007),
            (.136, -.053, .007)]
    tube("USB-Kabel", path, .003, "gummi", (8, 6, 4)[lod])
    socket(lod, "GPIO-Erweiterung", (-.060, .076, .019), (.052, .029, .012),
           "kunststoff_grau", side=1)
    if lod < 2:
        for i in range(-2, 3):
            stripe = [(x, y, z + .001) for x, y, z in ribbon]
            _ribbon("Adermarkierung", stripe, .0011, "kunststoff_weiss", i * .009, .0003)
        slats("Erweiterungskontakte", (.085, .018, .025), (.005, .0013, .002),
              "gold", (24, 10)[lod], (.0028, .006)[lod], axis=1)
        for x in (-.071, -.057, -.043, -.029):
            part("Taster", (x, -.054, .019), (.009, .010, .010), "kunststoff_grau")
        for x in (-.048, -.038, -.027, -.015):
            box("Statusfenster", (x, -.044, .017), (.0035, .004, .003), "kunststoff_weiss", 0)


def build():
    build_levels("fpga_board", _fpga)
