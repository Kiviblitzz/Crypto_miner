from math import radians

from lib import box, build_levels, cylinder, empty, mesh, slats
from lib.technik_b import panels


def sicken(side, x, centers):
    verts, faces = [], []
    for y in centers:
        start = len(verts)
        for depth, offset in ((-.001, -.031), (.004, -.021), (.004, .021), (-.001, .031)):
            verts.extend((x + side * depth, y + offset, z) for z in (.198, 1.948))
        for i in range(start, start + 6, 2):
            face = (i, i + 2, i + 3, i + 1)
            faces.append(face if side > 0 else face[::-1])
    mesh("Seitensicken", verts, faces, "blech_schwarz")


def tuergitter(at, rows, height=1.92):
    verts, faces = [], []

    def streifen(x, y, z, width, height):
        # Deckungsgleiche Vorder- und Rückflächen werden beim Export zusammengelegt.
        for side in (-1, 1):
            i = len(verts)
            verts.extend((x + dx * width / 2, y + side * .0008, z + dz * height / 2)
                         for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1)))
            face = (i, i + 1, i + 2, i + 3)
            faces.append(face if side < 0 else face[::-1])

    for i in range(rows):
        streifen(0, 0, (i - (rows - 1) / 2) * (height - .02) / rows, .506, .026)
    for x in (-.165, 0, .165):
        streifen(x, .0015, 0, .023, height)
    return mesh("Türgitter", verts, faces, "blech_schwarz", at)


def detail(lod):
    case = panels(lod, "blech_schwarz", .005 if lod == 0 else 0)
    trim = panels(lod, "kunststoff_grau", 0)
    for z in (.055, 2.076):
        case("Sockel oder Deckel", (0, .114, z), (.6, 1.24, .048))
    for x in (-.273, .273):
        for y in (-.465, .684):
            trim("Standkufe", (x, y, .016), (.054, .075, .032), "gummi")
            case("Eckprofil", (x, y, 1.069), (.048, .051, 1.980))
        side = -1 if x < 0 else 1
        edge = x * 1.063 + side * .010
        inset = .004 if lod < 2 else 0
        case("Seitenteil", (edge - side * (inset + .010), .113, 1.073), (.020, 1.105, 1.940))
        if lod < 2:
            sicken(side, edge - side * inset, (-.245, .115, .475) if lod == 0 else (-.245, .475))
        for y in (-.389, .594):
            trim("19-Zoll-Schiene", (x * .88, y, 1.077), (.038, .034, 1.936), "stahl")
        if lod == 0:
            for z in (.18, 1.95):
                trim("Kabelrinne", (x * .92, .121, z), (.028, .972, .033))

    trim("PDU", (.168, .671, 1.006), (.070, .075, 1.72), "kunststoff_schwarz")
    for z in (.20, 1.907):
        trim("Rückwärtiges Querprofil", (0, .700, z), (.510, .058, .047), "blech_schwarz")
        case("Rücktürabschluss", (0, .724, z), (.528, .019, .032))
    for x in (-.253, .253):
        case("Rücktürholm", (x, .724, 1.054), (.028, .019, 1.737))
    tuergitter((0, .730, 1.054), (9, 5, 2)[lod], 1.67)
    trim("Rücktürgriff", (-.231, .729, 1.049), (.028, .010, .144))
    cylinder("led_pdu", (.168, .710, 1.803), .006, .004, "led_gruen", (12, 8, 6)[lod], (0, 1, 0))
    if lod == 0:
        slats("Steckdosen", (.168, .710, 1.01), (.045, .008, .041),
              "kunststoff_grau", 6, .25, axis=2)

    trim("Switch", (0, -.252, 1.961), (.482, .291, .044))
    if lod == 0:
        slats("Netzwerkbuchse", (.01, -.399, 1.961), (.014, .004, .011),
              "kunststoff_schwarz", 10, .039)
    for i in range(4):
        box(f"led_sw{i}", (-.169 + i * .019, -.402, 1.975),
            (.006, .003, .003), "led_gruen" if i < 3 else "led_gelb", 0)

    if lod == 0:
        for x in (-.240, .240):
            verts = [(x + dx, -.407, .16 + i * .145 + dz)
                     for i in range(12)
                     for dx, dz in ((-.008, -.005), (.008, -.005), (.008, .005), (-.008, .005))]
            faces = [(i, i + 1, i + 2, i + 3) for i in range(0, len(verts), 4)]
            mesh("Auflagemarkierungen", verts, faces, "kunststoff_schwarz")

    # Das Lochblech hängt an der rechten Seite, die Ansaugfront bleibt sichtbar.
    door = empty("Türscharnier", (.276, -.498, 0))
    door.rotation_euler.z = radians(23)
    for x in (-.539, -.012):
        case("Türholm", (x, 0, 1.067), (.026, .028, 1.980)).parent = door
    for z in (.090, 2.044):
        case("Türabschluss", (-.274, 0, z), (.547, .028, .032)).parent = door
    tuergitter((-.275, 0, 1.067), (12, 6, 3)[lod]).parent = door
    trim("Schließgriff", (-.505, -.025, 1.059), (.025, .023, .168)).parent = door
    if lod == 0:
        for z in (.19, 1.91):
            cylinder("Scharnierbolzen", (.276, -.498, z), .012, .105, "stahl", 10)


def build():
    build_levels("rack_19", detail)
    for i in range(12):
        empty(f"slot_{i}", (0, .102, .166 + i * .145))
