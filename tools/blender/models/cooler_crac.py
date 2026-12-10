from lib import build_levels, cylinder, slats
from lib.technik_b import panels


def detail(lod):
    case = panels(lod, "blech_weiss", .006)
    case("Umlaufender Sockel", (0, 0, .072), (1.970, .970, .144), "blech_schwarz")
    case("Schrankkörper", (0, .005, 1.063), (1.938, .881, 1.824), "blech_schwarz")
    case("Aufgesetzter Deckel", (0, 0, 1.973), (1.970, .970, .054))
    for x in (-.962, .962):
        case("Glattes Seitenteil", (x, .005, .997), (.044, .924, 1.714))
    for x in (-.644, 0, .644):
        case("Dichtfuge", (x, -.440, 1.170), (.633, .024, 1.503), "gummi")
        case("Glatte Revisionsfront", (x, -.457, 1.176), (.617, .026, 1.474))
        case("Bodengitterrahmen", (x, -.448, .247), (.625, .029, .265), "kunststoff_schwarz")
        slats("Bodengitterlamellen", (x, -.468, .245), (.591, .026, .008),
              "stahl", (13, 7, 3)[lod], (.018, .035, .070)[lod], axis=2)
        case("Bündiger Türgriff", (x + .251, -.474, 1.112), (.040, .021, .170), "kunststoff_grau")
        if lod == 0:
            for z in (.545, 1.770):
                case("Türscharnier", (x - .294, -.468, z), (.022, .021, .086), "stahl")
            for z in (.451, .516):
                case("Falzprägung", (x, -.471, z), (.489, .003, .005))
    case("HMI-Rahmen", (-.639, -.472, 1.549), (.262, .016, .178), "kunststoff_schwarz")
    case("Temperaturanzeige", (-.659, -.481, 1.566), (.179, .006, .106), "bildschirm")
    for x, name, mat in ((-.527, "ok", "led_gruen"), (-.495, "err", "led_rot")):
        cylinder("led_" + name, (x, -.481, 1.443), .008, .006, mat, (16, 10, 8)[lod], (0, -1, 0))
    if lod < 2:
        slats("Folientasten", (-.642, -.482, 1.493), (.020, .005, .010),
              "kunststoff_grau", 4, .037)
        case("Rückwärtiger Lufteinlass", (0, .452, 1.323), (1.753, .043, 1.065), "kunststoff_schwarz")
        slats("Ansauglamellen hinten", (0, .472, 1.323), (1.692, .019, .011),
              "stahl", (28, 12)[lod], (.036, .081)[lod], axis=2)


def build():
    build_levels("cooler_crac", detail)
