from functools import partial

from lib.geometry import box, cylinder, slats
from lib.hardware import build_levels
from lib.moebel_a import face_screen, panel


def _monitor(lod):
    block = partial(panel, lod)
    dark = "kunststoff_schwarz"
    block("Standfuß", (0, 0, .011), (.276, .180, .022), dark)
    block("Fußabdeckung", (0, .012, .025), (.219, .139, .009), "kunststoff_grau", .003)
    block("Hals", (0, .035, .073), (.079, .055, .100), dark)
    block("Gelenk", (0, .023, .149), (.123, .065, .072), dark)
    block("Rückwand", (0, -.013, .248), (.496, .070, .298), dark, .008)
    # Der Rahmen steht vor dem LCD und lässt Platz für die Bildfläche.
    for x in (-.244, .244):
        block("Seitlicher Rahmen", (x, -.054, .249), (.012, .018, .302), dark, .002)
    block("Oberer Rahmen", (0, -.054, .392), (.479, .018, .016), dark, .003)
    block("Unterer Rahmen", (0, -.054, .114), (.479, .018, .034), dark, .003)
    if lod < 2:
        slats("Lüftung hinten", (0, .0225, .338), (.004, .002, .013),
              "kunststoff_grau", (20, 10)[lod], .012)
        for x in (.146, .165, .184, .203):
            box("Menütaste", (x, -.0635, .111), (.011, .003, .005), "kunststoff_grau", .001)
        cylinder("Einschalter", (.221, -.064, .111), .0052, .003, "kunststoff_grau", 10, (0, -1, 0))
        box("Statusfenster", (.221, -.064, .118), (.004, .002, .001), "led_gruen", 0)


def build():
    build_levels("monitor_lcd", _monitor)
    face_screen((0, -.059, .258), .476, .254)
