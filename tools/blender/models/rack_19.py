from math import radians

from lib import box, build_levels, cylinder, empty, slats, tube
from lib.technik_b import lochblech, panels


def detail(lod):
    case = panels(lod, "blech_schwarz", .005 if lod == 0 else 0)
    for z in (.055, 2.076):
        case("Sockel oder Deckel", (0, .114, z), (.6, 1.24, .048))
    for x in (-.273, .273):
        for y in (-.465, .684):
            case("Standkufe", (x, y, .016), (.054, .075, .032), "gummi")
            case("Eckprofil", (x, y, 1.069), (.048, .051, 1.980))
        case("Seitenteil", (x * 1.063, .113, 1.073), (.020, 1.105, 1.940))
        for y in (-.389, .594):
            case("19-Zoll-Schiene", (x * .88, y, 1.077), (.038, .034, 1.936), "stahl")
            if lod < 2:
                slats("Käfigmutter", (x * .88, y - .018, 1.026), (.010, .003, .009),
                      "kunststoff_schwarz", (42, 16)[lod], (.04445, .114)[lod], axis=2)
        for z in (.18, 1.13, 1.95):
            case("Kabelrinne", (x * .92, .121, z), (.028, .972, .033), "kunststoff_grau")

    # Offene Rückseite mit senkrechter Stromleiste.
    case("PDU", (.168, .671, 1.006), (.070, .075, 1.72), "kunststoff_schwarz")
    for z in (.20, 1.907):
        case("Rückwärtiges Querprofil", (0, .700, z), (.510, .058, .047))
    cylinder("led_pdu", (.168, .710, 1.803), .006, .004, "led_gruen", (12, 8, 6)[lod], (0, 1, 0))
    if lod < 2:
        slats("Steckdosen", (.168, .710, 1.01), (.045, .008, .041),
              "kunststoff_grau", (12, 6)[lod], (.125, .25)[lod], axis=2)
        for z in (.43, .76, 1.09, 1.42, 1.75):
            case("Kabelfinger", (-.236, .689, z), (.060, .040, .034), "kunststoff_grau")
    if lod == 0:
        for i in range(4):
            x = -.215 + i * .013
            tube("Patchkabel", [(x, -.377, 1.963), (x, -.446, 1.963),
                               (x - .018, -.464, 1.893), (-.238, -.439, 1.78 - i * .08),
                               (-.248, -.388, 1.73 - i * .08)], .003, "gummi", 6)

    case("Switch", (0, -.252, 1.961), (.482, .291, .044), "kunststoff_grau")
    if lod < 2:
        slats("Netzwerkbuchse", (.01, -.399, 1.961), (.014, .004, .011),
              "kunststoff_schwarz", (20, 10)[lod], (.019, .039)[lod])
    for i in range(4):
        box(f"led_sw{i}", (-.169 + i * .019, -.402, 1.975),
            (.006, .003, .003), "led_gruen" if i < 3 else "led_gelb", 0)

    if lod < 2:
        for i in range(12):
            for x in (-.218, .218):
                case("Auflageschiene", (x, .102, .16 + i * .145), (.031, .989, .011))

    # Das Lochblech hängt an der rechten Seite, die Ansaugfront bleibt sichtbar.
    door = empty("Türscharnier", (.276, -.498, 0))
    door.rotation_euler.z = radians(23)
    for x in (-.539, -.012):
        case("Türholm", (x, 0, 1.067), (.026, .028, 1.980)).parent = door
    for z in (.090, 2.044):
        case("Türabschluss", (-.274, 0, z), (.547, .028, .032)).parent = door
    if lod < 2:
        lochblech("Perforierte Ansaugtür", (-.275, 0, 1.067), (.506, 1.921),
                  (12, 6)[lod], (42, 18)[lod], "blech_schwarz", (.80, .74)).parent = door
    else:
        for x in (-.440, -.275, -.11):
            case("Türstege", (x, 0, 1.067), (.024, .008, 1.920)).parent = door
    case("Schließgriff", (-.505, -.025, 1.059), (.025, .023, .168), "kunststoff_grau").parent = door
    if lod == 0:
        for z in (.19, 1.91):
            cylinder("Scharnierbolzen", (.276, -.498, z), .012, .105, "stahl", 10)


def build():
    build_levels("rack_19", detail)
    for i in range(12):
        empty(f"slot_{i}", (0, .102, .166 + i * .145))
