from math import cos, sin, tau

from mathutils import Vector

from lib.geometry import cylinder, mesh
from lib.hardware import build_levels
from lib.materials import material
from lib.moebel_a import beam, cushion, panel, rod

JOINTS = ((0, .029, .040), (0, .096, .294), (0, -.117, .415))
BRIM = (0, -.192, .331)


def _shade(lod):
    sides = (24, 16, 10)[lod]
    # Geschlossenes Blechprofil vom Hals bis zur eingerollten Schirmkante.
    rings = ((.024, 0), (.039, .030), (.075, .090), (.079, .095),
             (.074, .096), (.069, .090), (.034, .032), (.020, .003))
    verts = [(r * cos(tau * i / sides), r * sin(tau * i / sides), h)
             for r, h in rings for i in range(sides)]
    faces = []
    for row in range(len(rings)):
        a = row * sides
        b = ((row + 1) % len(rings)) * sides
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((a + i, a + j, b + j, b + i))
    shade = mesh("Lampenschirm", verts, faces, "blech_schwarz", JOINTS[-1], smooth=True)
    shade.rotation_mode = "QUATERNION"
    shade.rotation_quaternion = (Vector(BRIM) - Vector(JOINTS[-1])).to_track_quat("Z", "Y")
    enamel = shade.data.materials
    enamel.append(material("blech_weiss"))
    for face in shade.data.polygons[4 * sides:]:
        face.material_index = 1


def _lamp(lod):
    dark = "blech_schwarz"
    sides = (24, 14, 8)[lod]
    cylinder("Standteller", (0, 0, .012), .137, .024, dark, sides)
    cylinder("Abdeckung", (0, 0, .028), .125, .012, dark, sides)
    panel(lod, "Kippschalter", (.072, -.106, .036), (.025, .037, .017), "kunststoff_grau")
    for a, b in zip(JOINTS, JOINTS[1:]):
        for x in (-.019, .019):
            beam(lod, "Gelenkarm", (x, *a[1:]), (x, *b[1:]), .013, .021, dark)
    for at in JOINTS:
        cylinder("Gelenkbolzen", at, .020, .052, "stahl", sides, (1, 0, 0))
    if lod < 2:
        for x in (-.031, .031):
            rod("Zugfeder", (x, .052, .111), (x, .087, .245), .006, "stahl", sides)
            rod("Federdraht", (x, .083, .239), (x, .093, .284), .0018, "stahl", 6)
    _shade(lod)


def build():
    build_levels("desk_lamp", _lamp)
    cushion("led_bulb", (0, -.167, .365), (.050, .060, .050), 2, "led_gelb", .82)
