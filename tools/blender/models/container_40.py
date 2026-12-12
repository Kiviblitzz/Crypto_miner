"""ISO-Technikcontainer mit acht Gegenstrom-Feldern und abnehmbarem Hydro-Dach."""
import bpy
from lib import build_levels, cylinder, empty, join, mesh, tube
from lib.neu_technik import UP, collar, panel, rotor, shroud, vanes

BAYS = tuple((i-3.5)*1.45 for i in range(8))
BACK = (0, 1, 0)
BEVEL = 0


def corrugation(name, x0, x1, y, low, high, count, depth):
    verts, faces = [], []
    for i in range(count):
        for f, offset in ((0, 0), (.18, 0), (.29, 1), (.67, 1), (.78, 0)):
            x = x0+(x1-x0)*(i+f)/count
            verts.extend(((x, y+offset*depth, low), (x, y+offset*depth, high)))
    verts.extend(((x1, y, low), (x1, y, high)))
    for k in range(0, len(verts)-2, 2):
        face = (k, k+2, k+3, k+1)
        faces.append(face if depth < 0 else face[::-1])
    return mesh(name, verts, faces, "blech_weiss")


def intake(lod):
    parts = [panel("Filtersitz", (0, -1.408, 1.496), (1.344, .070, 1.265), "blech_schwarz"),
           vanes("Tropfenabscheider", (0, -1.457, 1.496), 1.281, 1.172, (16, 6)[lod], .044, "zink")]
    for x in (-.653, .653):
        parts.append(panel("Kassettenholm", (x, -1.450, 1.496), (.036, .064, 1.258), "lack_grau"))
    module = join(parts, "Ansaugfilter")
    for i, x in enumerate(BAYS):
        obj = module if i == 0 else module.copy()
        if i:
            bpy.context.collection.objects.link(obj)
        obj.parent = empty("Filtermodul", (x, 0, 0))


def detail(lod):
    panel("Bodenrost", (0, 0, .097), (12.47, 2.976, .194), "lack_blau")
    panel("Dachhaut", (0, 0, 2.849), (12.47, 2.976, .102), "lack_blau")
    for s in (-1, 1):
        for t in (-1, 1):
            x, y = s*6.129, t*1.377
            panel("Ecksäule", (x, y, 1.44), (.203, .182, 2.66), "lack_blau")
            if lod < 2:
                for z in (.145, 2.743):
                    panel("Eckbeschlag", (x, y, z), (.211, .216, .233), "gusseisen")
                    panel("Twistlock-Auge", (x, t*1.487, z), (.083, .002, .048), "gummi")
        for low, high in ((.194, .855), (2.134, 2.80)):
            if lod < 2:
                corrugation("Trapezblech", -6.034, 6.034, s*1.390, low, high, (39, 8)[lod], s*.070)
            else:
                panel("Sickenband", (0, s*1.415, (low+high)/2), (12.13, .089, high-low), "blech_weiss")
        if lod < 2:
            for i in range(9):
                panel("Feldpfosten", ((i-4)*1.45, s*1.395, 1.493), (.099, .13, 1.288), "lack_blau")
    panel("Geschlossene Stirnwand", (6.173, 0, 1.50), (.100, 2.72, 2.65), "blech_weiss")
    if lod < 2:
        intake(lod)
    else:
        panel("Ansaugband", (0, -1.425, 1.495), (11.74, .083, 1.28), "lack_grau")
        panel("Ausblasfeld", (0, 1.349, 1.495), (11.74, .096, 1.28), "blech_schwarz")
    for i, x in enumerate(BAYS):
        at = (x, 1.448 if lod == 0 else 1.424, 1.495)
        fan = rotor("e"+str(i), at, BACK, .548, 6, 0 if lod == 0 else 2, "kunststoff_grau")
        fan.children[0].scale.z = .54
        if i == 0:
            blades = fan.children[0].data
        else:
            fan.children[0].data = blades
        if lod < 2:
            shroud("Düsenblech", (x, 1.433, 1.495), 1.458, 1.287, .572,
                         (24, 12)[lod], "lack_grau", BACK)
            collar("Ausblasdüse", (x, 1.452, 1.495), .607, .567, .064,
                       "blech_schwarz", (24, 8)[lod], BACK)
            if lod == 0:
                for dz in (-.216, 0, .216):
                    panel("Schutzsteg", (x, 1.486, 1.495+dz), (1.065, .004, .014), "zink")
    for t in (-1, 1):
        y = t*.666
        panel("Stirntür", (-6.147, y, 1.494), (.138, 1.305, 2.592), "blech_weiss")
        if lod < 2:
            for j in range((5, 2)[lod]):
                panel("Türpressung", (-6.213, y+(j-((5, 2)[lod]-1)/2)*(.19, .62)[lod], 1.53),
                      (.018, .056, 2.080), "lack_grau")
            for off in (-.35, .35):
                yy = y+off
                cylinder("Drehstange", (-6.224, yy, 1.466), .016, 2.452, "zink", (12, 6)[lod])
                for z in ((.349, .924, 1.895, 2.593) if lod == 0 else (.349, 2.593)):
                    panel("Führungsschelle", (-6.223, yy, z), (.036, .079, .047), "gusseisen")
                panel("Stangenverschluss", (-6.224, yy+.090, 1.031), (.027, .212, .032), "zink")
    panel("Anschlussfeld", (-.69, -1.437, .487), (.724, .099, .441), "lack_grau")
    cylinder("led_warn", (-5.85, -1.419, 2.473), .042, .072, "led_gelb", (16, 8, 6)[lod])


def roof(lod):
    for k, c in enumerate((-2.37, 2.37)):
        if lod == 2:
            panel("Dachkühler", (c, 0, 3.090), (4.20, 1.56, .337), "lack_grau")
        else:
            panel("Rippenregister", (c, 0, 3.093), (4.23, 1.55, .274), "blech_schwarz")
            for s in (-1, 1):
                panel("Lagerbock", (c, s*.572, 2.937), (3.92, .109, .106), "zink")
                vanes("Registerblende", (c, s*.786, 3.102), 4.09, .204, (6, 3)[lod],
                      .021, "alu").rotation_euler.z = 0 if s < 0 else 3.141593
        for j, dx in enumerate((-1.34, 0, 1.34)):
            at = (c+dx, 0, 3.270)
            if lod < 2:
                shroud("Kühlerhaube", (at[0], 0, 3.236), 1.351, 1.645, .539,
                       (20, 12)[lod], "lack_grau")
                collar("Einlauflippe", at, .591, .534, .045, "zink", (24, 12)[lod])
            fan = rotor("r"+str(3*k+j), at, UP, .499, 5, 0 if lod == 0 else 2, "kunststoff_grau")
            if lod < 2:
                # Flache Dachrotoren bleiben unter der vorgegebenen Dachhöhe.
                fan.children[0].scale.z = .35
            if k == j == 0:
                shared = fan.children[0].data
            else:
                fan.children[0].data = shared
    if lod < 2:
        for s in (-1, 1):
            tube("Steigleitung", [(-6.195, s*.152, .783), (-6.195, s*.152, 2.744),
                 (-6.140, s*.152, 2.952), (-5.928, s*.45, 3.062), (-4.417, s*.45, 3.062)],
                 .043, "kupfer" if s < 0 else "edelstahl", (10, 6)[lod])
            tube("Verbindungsleitung", [(-.30, s*.45, 3.062), (.30, s*.45, 3.062)],
                 .043, "kupfer" if s < 0 else "edelstahl", (10, 6)[lod])


def build():
    build_levels("container_40", detail)
    group = empty("hydro")
    build_levels("hydro_basis", roof)
    for suffix in ("", "_lod1", "_lod2"):
        bpy.data.objects["hydro_basis"+suffix].parent = group
