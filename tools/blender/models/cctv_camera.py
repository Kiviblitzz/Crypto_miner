from functools import partial

from mathutils import Matrix, Vector

from lib import build_levels, cylinder, ring, tube
from lib.moebel_a import panel
from lib.raum_a import lack, schraube

DREHUNG = Matrix.Rotation(.20, 3, "X")
KAMERA = Vector((0, -.024, .176))
ACHSE = DREHUNG @ Vector((0, -1, 0))
LINSE = "figur_oberteil"


def punkt(x, y, z):
    return KAMERA + DREHUNG @ Vector((x, y, z))


def detail(lod):
    b = partial(panel, lod)
    n = (24, 14, 8)[lod]
    b("Wandplatte", (0, .156, .082), (.18, .018, .164), "alu", .006)
    tube("Abgewinkelter Wandarm", [(0, .151, .058), (0, .044, .058),
                                  (0, -.005, .081), (0, -.011, .115)],
         .017, "stahl", (12, 8, 6)[lod])
    cylinder("Kugelgelenk", (0, -.013, .111), .030, .044, "blech_schwarz", n)
    b("Gelenkfuß", (0, -.017, .124), (.079, .095, .018), "alu")
    for name, pos, size, mat, fase in (
        ("Druckgussgehäuse", (0, .008, -.003), (.132, .221, .103), "blech_weiss", .016),
        ("Schwarze Frontblende", (0, -.105, -.003), (.113, .017, .084), "gummi", .011),
        ("Sonnendach", (0, -.005, .052), (.152, .250, .014), "blech_weiss", .007),
    ):
        obj = b(name, punkt(*pos), size, mat, fase)
        obj.rotation_euler.x = .20
    if lod < 2:
        for x in (-.072, .072):
            obj = b("Seitlicher Regenschutz", punkt(x, -.011, .039), (.008, .238, .024), "blech_weiss", .003)
            obj.rotation_euler.x = .20
    cylinder("Objektivglas", punkt(0, -.115, -.003), .029, .008, LINSE, n, ACHSE)
    if lod < 2:
        obj = ring("Objektivfassung", punkt(0, -.116, -.003), .044, .034, .012,
                   "kunststoff_schwarz", n)
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(ACHSE)
        for x in (-.064, .064):
            for z in (.028, .133):
                schraube("Wandplattenschraube", (x, .145, z))
        tube("Anschlussleitung", [(0, .084, .139), (.018, .111, .107),
                                  (.021, .126, .056), (.012, .145, .044)],
             .005, "gummi", 6)
    if lod == 0:
        cylinder("Linsenreflex", punkt(-.008, -.1192, .007), .006, .001,
                 "figur_schuh", 12, ACHSE)
        for i in range(-2, 3):
            b("Kühlrippe", (.062, .009+i*.024, .160), (.011, .007, .034), "alu", .002)
        for x in (-.041, .041):
            cylinder("IR-Fenster", punkt(x, -.114, -.021), .008, .003,
                     "figur_streifen", 12, ACHSE)


def build():
    lack(LINSE, 0x374D53)
    lack("figur_streifen", 0x75463B)
    lack("figur_schuh", 0x698D94)
    build_levels("cctv_camera", detail)
