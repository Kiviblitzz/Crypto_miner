from math import cos, sin, tau

from lib import build_levels, cylinder, material, tube
from lib.moebel_b import profile
from lib.raum_a import deckenvorschau


def detail(lod):
    n = (32, 16, 8)[lod]
    cylinder("Deckenteller", (0, 0, -.015), .056, .03, "stahl", n)
    cylinder("Abhängestange", (0, 0, -.511), .012, .968, "stahl", (12, 8, 6)[lod])
    cylinder("Seilaufnahme", (0, 0, -1.019), .048, .052, "blech_schwarz", n)
    profile("Vorschaltgerät", (0, 0, 0),
            [(.101, -1.204), (.113, -1.184), (.113, -1.08), (.103, -1.045),
             (.062, -1.035)], "blech_schwarz", n)
    profile("Geprägter Tiefstrahlreflektor", (0, 0, 0),
            [(.224, -1.492), (.225, -1.48), (.206, -1.392), (.164, -1.296),
             (.105, -1.218), (.092, -1.204), (.089, -1.220), (.151, -1.305),
             (.193, -1.403), (.213, -1.48), (.213, -1.492), (.218, -1.5)],
            "alu", n, hollow=True)
    cylinder("led_bulb", (0, 0, -1.461), .193, .021, "figur_streifen", n, (0, 0, -1))
    if lod < 2:
        for i in range((14, 8)[lod]):
            a = tau * i / (14, 8)[lod]
            tube("Kühlrippe", [(.107 * cos(a), .107 * sin(a), z) for z in (-1.18, -1.075)],
                 .008, "stahl", 5)
    if lod == 0:
        tube("Anschlussleitung", [(0, 0, -.034), (.041, .008, -.22), (.021, .016, -.53),
                                  (.036, .008, -.83), (.067, 0, -1.053)], .005, "gummi", 8)


def build():
    shader = material("figur_streifen").node_tree.nodes.get("Principled BSDF")
    shader.inputs["Metallic"].default_value = 0
    shader.inputs["Roughness"].default_value = .46
    shader.inputs["Emission Color"].default_value = (.78, .87, 1, 1)
    shader.inputs["Emission Strength"].default_value = 2.4
    build_levels("lamp_highbay", detail)


def preview(engine):
    deckenvorschau("lamp_highbay", engine, -.55, kippen=True)
