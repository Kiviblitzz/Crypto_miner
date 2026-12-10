from math import cos, pi, sin

from lib import build_levels, cylinder, slats
from lib.technik_b import duese, panels, schlauch


def detail(lod):
    case = panels(lod, "kunststoff_weiss", .016)
    case("Gehäuse", (0, -.071, .407), (.470, .318, .696))
    case("Gerundeter Deckel", (0, -.069, .769), (.462, .322, .050))
    case("Sockel", (0, -.068, .073), (.441, .302, .068), "kunststoff_grau")
    for x in (-.168, .168):
        for y in (-.167, .028):
            if lod < 2:
                case("Rollenhalter", (x, y, .049), (.039, .035, .039), "kunststoff_grau")
            cylinder("Lenkrolle", (x, y, .025), .025, .029, "gummi", (16, 10, 8)[lod], (1, 0, 0))

    case("Dunkler Luftauslass", (0, -.226, .634), (.394, .006, .157), "kunststoff_schwarz")
    for part in slats("Ausblaslamellen", (0, -.2284, .634), (.373, .011, .008),
                      "kunststoff_grau", (8, 5, 3)[lod], (.017, .029, .052)[lod], axis=2):
        part.rotation_euler.x = -.35
    case("Luftfilter", (0, -.226, .243), (.382, .006, .205), "kunststoff_schwarz")
    slats("Ansaugschlitze", (0, -.230, .243), (.353, .010, .004),
          "kunststoff_weiss", (20, 9, 3)[lod], (.0095, .020, .066)[lod], axis=2)
    case("Bedienfeld", (0, -.107, .797), (.310, .117, .006), "kunststoff_grau")
    case("Temperaturanzeige", (0, -.114, .799), (.087, .054, .002), "bildschirm")
    if lod < 2:
        for x in (-.115, -.076, .076, .115):
            cylinder("Bedientaste", (x, -.110, .799), .012, .002, "kunststoff_schwarz", (12, 8)[lod])
        for x in (-.233, .233):
            case("Seitliche Griffmulde", (x, -.051, .688), (.004, .102, .030), "kunststoff_grau")

    # 3 cm gerade, 90°-Bogen, danach senkrecht. Die Mittellinie misst 60 cm.
    bend = .074
    arc = pi * bend / 2
    start_z = .790 - .600 + .030 + arc - bend
    hose_x = -.126

    def route(t):
        distance = .600 * t
        if distance <= .030:
            return (hose_x, .077 + distance, start_z)
        if distance < .030 + arc:
            angle = (distance - .030) / bend
            return (hose_x, .107 + bend * sin(angle), start_z + bend * (1 - cos(angle)))
        return (hose_x, .181, start_z + bend + distance - .030 - arc)

    duese("Schlauchadapter", (hose_x, .094, start_z), .063, .045, .023, "kunststoff_grau",
          (28, 16, 8)[lod], (0, 1, 0))
    schlauch("Abluftschlauch", route, .054, lod, "kunststoff_grau")
    duese("Schlauchmündung", (hose_x, .181, .792), .054, .042, .016, "kunststoff_grau",
          (28, 16, 8)[lod], (0, 0, 1))


def build():
    build_levels("ac_mobile", detail)
