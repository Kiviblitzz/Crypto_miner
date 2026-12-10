from lib import box, build_levels, empty, slats, tube
from lib.technik_b import panels


def detail(lod):
    case = panels(lod, "kunststoff_weiss", .012)
    case("Standfuß", (0, 0, .023), (.97, .470, .046), "gummi")
    case("Truhensockel", (0, .021, .162), (.862, .368, .256), "blech_weiss")
    for x in (-.353, .353):
        case("Sockelfalz", (x, -.162, .153), (.035, .015, .222), "kunststoff_grau")
    case("Split-Gehäuse", (0, .014, .476), (.956, .374, .329))
    case("Frontblende", (0, -.183, .533), (.929, .061, .212))
    case("Luftkanal", (0, -.178, .388), (.830, .065, .069), "kunststoff_schwarz")
    for x in (-.445, .445):
        case("Auslasswange", (x, -.188, .388), (.055, .061, .080))
    case("Ansaugbett", (0, -.012, .640), (.850, .306, .018), "kunststoff_grau")
    slats("Ansauglamellen", (0, -.014, .650), (.835, .008, .010), "kunststoff_weiss",
          (21, 10, 4)[lod], (.013, .028, .077)[lod], axis=1)
    if lod < 2:
        case("Anzeigefenster", (.340, -.215, .498), (.089, .004, .021), "bildschirm")
        for x in (-.285, 0, .285):
            case("Luftleitsteg", (x, -.192, .393), (.006, .034, .065), "kunststoff_grau")

    # Der Drehpunkt liegt an der unteren Kante des Luftkanals.
    flap = empty("slot_flap", (0, -.196, .360))
    flap.rotation_euler.x = .27
    box("Schwenkbare Luftklappe", (0, -.012, .008), (.822, .048, .013),
        "kunststoff_weiss", .003 if lod < 2 else 0).parent = flap
    for offset, material in ((0, "gummi"), (.023, "kupfer")):
        tube("Kältemittelleitung", [(-.268 + offset, .190, .325), (-.357 + offset, .200, .326),
                                   (-.420 + offset, .204, .371), (-.439 + offset, .204, .458),
                                   (-.439 + offset, .204, .700)], .010, material, (12, 8, 6)[lod])


def build():
    build_levels("ac_split", detail)
