"""Bodenstehender Heizkessel mit Brennerautomat und koaxialem Abgasanschluss."""
from lib import build_levels, cylinder, tube
from lib.neu_technik import FRONT, casing, collar, dial, panel, vanes

BEVEL = 0


def detail(lod):
    n = (12, 8, 4)[lod]
    panel("Kesselrahmen", (0, 0, .062), (.555, .548, .124), "gusseisen")
    casing("Kesselmantel", (0, .045, 0), [(.11, .578, .495, .026), (.157, .600, .510, .035),
           (1.468, .600, .510, .035), (1.535, .565, .482, .035)], "lack_rot", (2, 1, 1)[lod])
    panel("Revisionsfuge", (0, -.209, .728), (.502, .013, .996), "gummi")
    panel("Feuertür", (0, -.222, .728), (.481, .026, .970), "lack_grau")
    casing("Brennerautomat", (-.038, -.243, 0), [(.354, .285, .108, .022), (.396, .328, .114, .036),
           (.608, .328, .114, .036), (.642, .271, .104, .024)], "blech_schwarz", 1)
    if lod < 2:
        vanes("Brenneransaugung", (-.038, -.300, .501), .213, .141, (10, 5)[lod], .004, "lack_grau")
    panel("Messpult", (0, -.215, 1.364), (.484, .047, .165), "kunststoff_grau")
    dial((-.104, -.244, 1.376), .049, lod)
    cylinder("Sollwertsteller", (.071, -.247, 1.365), .025, .027, "kunststoff_beige", n, FRONT)
    cylinder("led_on", (.183, -.244, 1.368), .008, .009, "led_gruen", 8, FRONT)
    if lod == 0:
        for x in (-.207, .207):
            for z in (.302, 1.120):
                cylinder("Türverschluss", (x, -.240, z), .013, .018, "zink", 6, FRONT)
        panel("Wartungsschild", (-.133, -.236, .970), (.119, .003, .052), "papier")
        for i in range(3):
            panel("Aufdruck", (-.14, -.238, .959+i*.010), (.065+i*.009, .001, .003), "kunststoff_grau")
    for x in (-.182, .182):
        tube("Heizkreis", [(x, -.026, 1.518), (x, -.026, 1.752), (x, .017, 1.819), (x, .204, 1.819)],
             .017, "kupfer", n)
        cylinder("Ventilkörper", (x, -.026, 1.664), .025, .055, "messing", 6)
        if lod < 2:
            cylinder("Rohrverschraubung", (x, .194, 1.819), .022, .023, "messing", 6, (0, 1, 0))
            panel("Knebel", (x, -.049, 1.665), (.068, .030, .015),
                  "kunststoff_rot" if x < 0 else "kunststoff_blau")
    tube("Abgasbogen", [(0, .162, 1.503), (0, .162, 1.690), (0, .104, 1.821),
                       (0, .081, 1.924), (0, .081, 2.273)], .074, "edelstahl", n)
    collar("Revisionsmuffe", (0, .081, 2.272), .080, .064, .056, "zink", n)
    if lod == 0:
        for z in (1.975, 2.175):
            cylinder("Spannband", (0, .081, z), .077, .018, "zink", 12)


def build():
    build_levels("boiler", detail)
