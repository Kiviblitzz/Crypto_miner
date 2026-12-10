from lib import build_levels, cylinder, fan
from lib.technik_b import panels, schutzkorb


def detail(lod):
    case = panels(lod, "kunststoff_grau", .003)
    sides = (48, 24, 12)[lod]
    cylinder("Runder Standfuß", (0, 0, .020), .235, .040, "gummi", sides)
    cylinder("Gewölbte Fußschale", (0, 0, .043), .222, .028, "kunststoff_schwarz", sides)
    cylinder("Stangenaufnahme", (0, 0, .081), .052, .060, "kunststoff_grau", (24, 12, 8)[lod])
    cylinder("Unteres Standrohr", (0, 0, .391), .019, .620, "stahl", (24, 12, 8)[lod])
    cylinder("Teleskoprohr", (0, 0, .879), .012, .384, "alu", (20, 12, 8)[lod])
    cylinder("Klemmring", (0, 0, .696), .024, .044, "kunststoff_schwarz", (24, 12, 8)[lod])
    case("Bediengriff", (0, -.010, 1.046), (.060, .084, .161))
    cylinder("Motorkappe", (0, .035, 1.208), .059, .113, "kunststoff_weiss",
             (32, 16, 8)[lod], (0, 1, 0))
    cylinder("Drehschalter", (0, .053, 1.273), .015, .020, "kunststoff_schwarz", (16, 8, 6)[lod])
    fan("blades", (0, -.037, 1.208), .454, .037, (0, -1, 0), lod, blades=3, frame=False)
    schutzkorb("Vorderer Drahtkorb", (0, -.062, 1.208), .221, lod, depth=.044)
    if lod < 2:
        schutzkorb("Hinterer Drahtkorb", (0, -.058, 1.208), .220, lod,
                   depth=.073, axis=(0, 1, 0))
        cylinder("Nabenschild", (0, -.099, 1.208), .048, .014, "kunststoff_weiss",
                 (28, 12)[lod], (0, -1, 0))
        for x in (-.221, .221):
            case("Korbklammer", (x, -.060, 1.208), (.012, .016, .025))


def build():
    build_levels("fan_stand", detail)
