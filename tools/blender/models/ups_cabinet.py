"""Modulare Online-USV mit herausziehbaren Batteriekassetten."""
from lib import build_levels, cylinder, rounded_box
from lib.neu_technik import FRONT, display, panel, vanes


def detail(lod):
    panel("Gerätesockel", (0, .005, .062), (.572, .840, .124), "gusseisen")
    rounded_box("Schrankmantel", (0, .020, 1.017), (.599, .856, 1.846), "lack_grau", radius=.012, segments=1)
    panel("Einbaurahmen", (0, -.406, 1.017), (.554, .021, 1.790), "blech_schwarz")
    for i in range(5):
        z = .284+i*.262
        panel("Batterieeinschub", (0, -.419, z), (.524, .024, .241), "kunststoff_grau")
        panel("Lüfteröffnung", (-.037, -.433, z), (.337, .007, .155), "kunststoff_schwarz")
        vanes("Kiemen", (-.037, -.438, z), .329, .148, (11, 5, 2)[lod], .009, "lack_grau")
        if lod < 2:
            panel("Entriegelung", (.192, -.435, z), (.045, .018, .116), "kunststoff_blau")
    panel("Bedienterminal", (0, -.426, 1.678), (.522, .041, .354), "blech_schwarz")
    panel("Displayfassung", (-.086, -.446, 1.665), (.190, .006, .094), "kunststoff_grau")
    if lod < 2:
        for x in (-.155, -.104, -.053):
            panel("Kurzhubtaste", (x, -.448, 1.582), (.031, .009, .015), "kunststoff_grau")
        panel("Batterietrenner", (.177, -.441, 1.679), (.068, .016, .097), "kunststoff_rot")
    panel("Durchführungsplatte", (0, .142, 1.951), (.396, .262, .034), "blech_schwarz")
    for x in (-.124, 0, .124):
        cylinder("Kabelverschraubung", (x, .146, 1.974), .034, .052, "gummi", (16, 10, 6)[lod])


def build():
    build_levels("ups_cabinet", detail)
    display("screen", (-.086, -.450, 1.665), (.169, .077), "bildschirm")
    for name, z, mat in (("led_ok", 1.691, "led_gruen"), ("led_warn", 1.652, "led_gelb")):
        cylinder(name, (.049, -.449, z), .009, .008, mat, 12, FRONT)
