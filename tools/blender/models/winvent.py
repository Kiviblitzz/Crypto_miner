from lib import build_levels, cylinder, fan, slats
from lib.technik_b import auslassblende, duese, panels, schutzkorb, schlauch


def detail(lod):
    case = panels(lod, "kunststoff_weiss", .006)
    case("Fensterbankauflage", (0, 0, .022), (.470, .470, .044), "gummi")
    case("Klemmschiene unten", (0, -.040, .059), (.470, .104, .048))
    case("Klemmschiene oben", (0, -.040, .491), (.470, .104, .038))
    for x in (-.203, .203):
        case("Teleskopplatte", (x, -.043, .271), (.064, .052, .401))
        case("Seitliche Fensterdichtung", (x * 1.122, -.044, .274), (.014, .071, .407), "gummi")
        if lod < 2:
            slats("Schieberillen", (x, -.071, .271), (.049, .006, .005),
                  "kunststoff_grau", (18, 8)[lod], (.020, .046)[lod], axis=2)
    for z in (.111, .439):
        case("Lüfterplatte", (0, -.034, z), (.348, .052, .058))
    for x in (-.151, .151):
        case("Lüfterplattensteg", (x, -.035, .275), (.053, .051, .313))
    auslassblende("Fensterplatte", (0, -.062, .273), (.352, .344), .150, lod, "kunststoff_weiss")
    duese("Dichtring", (0, -.036, .273), .167, .139, .069, "kunststoff_schwarz",
          (32, 16, 8)[lod])
    fan("blades", (0, -.033, .273), .318, .044, (0, -1, 0), lod, blades=5, frame=False)
    if lod < 2:
        schutzkorb("Ansaugschutz", (0, -.074, .273), .151, lod, depth=.012)
        cylinder("Klemmschraube", (.179, -.092, .491), .014, .022, "kunststoff_grau", (16, 10)[lod])
    schlauch("Kurzer Fensterschlauch", lambda t: (0, -.008 + t * .229, .273),
             .148, lod, "gummi")
    duese("Fensterauslass", (0, .223, .273), .154, .136, .024,
          "kunststoff_grau", (28, 16, 8)[lod], (0, 1, 0))


def build():
    build_levels("winvent", detail)
