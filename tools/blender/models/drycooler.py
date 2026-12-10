from lib import build_levels, cylinder, fan, slats, tube
from lib.technik_b import auslassblende, duese, panels, schutzkorb


def detail(lod):
    case = panels(lod, "blech_weiss", .006)
    for x in (-.847, .847):
        for y in (-.365, .365):
            case("Aufstellfuß", (x, y, .030), (.264, .230, .060), "stahl")
            case("Stahlstütze", (x, y, .317), (.073, .082, .563), "stahl")
        case("Auflager", (x, 0, .444), (.091, .890, .089), "stahl")
    for y in (-.450, .450):
        valve_space = .036 if y > 0 else 0
        case("Längsrahmen", (0, y, .565), (1.970, .070, .172))
        case("Lamellenpaket", (0, y * .903 - valve_space, .969), (1.766, .095, .713), "blech_schwarz")
        slats("Lamellen Stirnkante", (0, y * 1.013 - valve_space, .970), (.006, .019, .704),
              "alu", (58, 24, 2)[lod], (.030, .071, .435)[lod])
        case("Kantenfalz oben", (0, y, 1.352), (1.970, .070, .090))
        if lod < 2:
            for z in (.731, .974, 1.219):
                case("Bindestrebe Lamellenpaket", (0, y * 1.025 - valve_space, z), (1.750, .010, .015), "stahl")
    for x in (-.919, .919):
        case("Gehäuseendblech", (x, 0, .984), (.132, .841, .757))
    case("Kanaltrennwand", (0, 0, 1.317), (.109, .847, .135))
    for i, x in enumerate((-.466, .466)):
        if lod < 2:
            auslassblende("Lüfterdeck", (x, 0, 1.403), (.932, .874), .398, lod,
                          "blech_weiss", (0, 0, 1))
        duese("Venturiring", (x, 0, 1.451), .418, .372, .098, "blech_schwarz",
              (36, 16, 8)[lod], (0, 0, 1))
        rotor = fan(f"f{i}", (x, 0, 1.445), .847, .066, (0, 0, 1), lod, blades=6, frame=False)
        if i == 0:
            first = rotor.children[0].data
        else:
            rotor.children[0].data = first
        if lod < 2:
            schutzkorb("Drahtgitter oben", (x, 0, 1.490), .383, lod, depth=.007, axis=(0, 0, 1))
    case("Wetterschutz Elektrik", (-.946, -.247, 1.027), (.078, .233, .242), "kunststoff_grau")
    for z, r in ((.789, .026), (1.160, .022)):
        path = [(-.877, .372, z), (-.852, .421, z), (-.788, .443, z),
                (.784, .443, z), (.882, .405, z), (.905, .350, z)]
        if lod < 2:
            tube("Rohrverteiler", path, r, "kupfer", (12, 8)[lod])
        else:
            case("Rohrverteiler", (0, .443, z), (1.70, r * 2, r * 2), "kupfer")
        cylinder("Flansch", (.906, .367, z), r * 1.45, .039, "stahl",
                 (16, 10, 6)[lod], (0, 1, 0))
        case("Ventilschaft", (.819, .429, z + .028), (.037, .033, .045), "stahl")
        case("Absperrhebel", (.819, .429, z + .050), (.098, .022, .012), "kunststoff_grau")
        if lod == 0:
            for x in (-.69, -.24, .24, .69):
                tube("Verteilerabgang", [(x, .445, z), (x, .430, z + .044),
                                        (x, .419, z + .083)], .011, "kupfer", 8)


def build():
    build_levels("drycooler", detail)
