from lib import build_levels, cylinder, mesh
from lib.technik_b import panels


def gitter(name, at, width, count, pitch, front):
    verts, faces = [], []
    for i in range(count):
        z = (i - (count - 1) / 2) * pitch
        start = len(verts)
        for y, h in ((0, z - .006), (.010, z), (.003, z + .006)):
            verts.extend((x, front * y, h) for x in (-width / 2, width / 2))
        for j in (start, start + 2):
            face = (j, j + 1, j + 3, j + 2)
            faces.append(face if front < 0 else face[::-1])
    mesh(name, verts, faces, "stahl", at)


def anzeige():
    # Siebensegment-Anzeige mit 21 °C und zwei Statuszeilen.
    segments = ((0, .027, .024, .004), (.014, .014, .004, .022),
                (.014, -.014, .004, .022), (0, -.027, .024, .004),
                (-.014, -.014, .004, .022), (0, 0, .024, .004))
    marks = [(left + x, 1.574 + z, w, h)
             for left, indices in ((-.723, (0, 1, 3, 4, 5)), (-.680, (1, 2)))
             for x, z, w, h in (segments[i] for i in indices)]
    marks.extend([(-.646, 1.598, .010, .010), (-.628, 1.574, .032, .004), (-.633, 1.556, .024, .004)])
    verts = [(x + dx * w / 2, 0, z + dz * h / 2) for x, z, w, h in marks
             for dx, dz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    faces = [(i, i + 1, i + 2, i + 3) for i in range(0, len(verts), 4)]
    mesh("Temperaturwert", verts, faces, "kunststoff_grau", (0, -.4845, 0))


def detail(lod):
    case = panels(lod, "blech_weiss", .006)
    trim = panels(lod, "kunststoff_schwarz", 0)
    case("Umlaufender Sockel", (0, 0, .072), (1.970, .970, .144), "blech_schwarz")
    case("Schrankkörper", (0, .005, 1.063), (1.938, .881, 1.824), "blech_schwarz")
    case("Aufgesetzter Deckel", (0, 0, 1.973), (1.970, .970, .054))
    for x in (-.962, .962):
        case("Seitenteil", (x, .005, .997), (.044, .924, 1.714))
    for x in (-.644, 0, .644):
        trim("Dichtfuge", (x, -.440, 1.170), (.633, .024, 1.503), "gummi")
        case("Revisionsfront", (x, -.457, 1.176), (.617, .026, 1.474))
        case("Bodengitterrahmen", (x, -.448, .247), (.625, .029, .265), "blech_schwarz")
        gitter("Bodengitterlamellen", (x, -.470, .245), .591,
               (13, 7, 3)[lod], (.018, .035, .070)[lod], -1)
        trim("Griffmulde", (x + .251, -.472, 1.112), (.061, .006, .180))
        trim("Türgriff", (x + .266, -.479, 1.112), (.024, .012, .147), "stahl")
        if lod == 0:
            for z in (.545, 1.770):
                trim("Türscharnier", (x - .294, -.468, z), (.022, .021, .086), "stahl")
    case("HMI-Rahmen", (-.639, -.472, 1.549), (.322, .016, .213), "kunststoff_schwarz")
    trim("Temperaturanzeige", (-.668, -.481, 1.570), (.212, .006, .110), "bildschirm")
    for x, name, mat in ((-.527, "ok", "led_gruen"), (-.495, "err", "led_rot")):
        cylinder("led_" + name, (x, -.481, 1.443), .008, .006, mat, (8, 8, 8)[lod], (0, -1, 0))
    if lod < 2:
        anzeige()
        for x in (-.739, -.702, -.665, -.628):
            trim("Folientaste", (x, -.482, 1.471), (.020, .005, .013), "kunststoff_grau")
        trim("Rückwärtiger Lufteinlass", (0, .452, 1.323), (1.753, .043, 1.065))
        gitter("Ansauglamellen hinten", (0, .472, 1.323), 1.692,
               (25, 12)[lod], (.041, .081)[lod], 1)


def build():
    build_levels("cooler_crac", detail)
