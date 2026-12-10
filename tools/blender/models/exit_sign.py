from functools import partial
from math import cos, sin, tau

from lib import build_levels, cylinder, material
from lib.moebel_a import panel
from lib.raum_a import lack
from lib.sicherheitszeichen import zeichen

PIKTOGRAMM = "figur_streifen"


def detail(lod):
    b = partial(panel, lod)
    b("Aluminiumprofil", (0, 0, .073), (.37, .055, .146), "alu", .006)
    b("Leuchtfläche", (0, -.027, .073), (.348, .001, .123), "led_gruen", 0)
    for x in (-.134, .134):
        if lod < 2:
            cylinder("Abhängung", (x, 0, .194), .0026, .098, "stahl", 8 if lod == 0 else 6)
        else:
            b("Abhängung", (x, 0, .194), (.005, .005, .098), "stahl")
        b("Deckenaufnahme", (x, 0, .245), (.041, .035, .010), "alu", .002)
        if lod == 0:
            cylinder("Kabelhülse", (x, 0, .151), .006, .013, "stahl", 10)
    figur = [
        ((-.23, -.14), (-.05, -.13), (.06, -.06), (.26, -.28), (.36, -.23),
         (.13, .08), (.06, .16), (.17, .11), (.32, .20), (.26, .27), (.16, .21),
         (-.02, .32), (-.18, .27), (-.32, .11), (-.25, .05), (-.14, .16),
         (-.07, .19), (-.16, -.01), (-.28, -.02), (-.39, -.22), (-.29, -.25)),
        tuple((.004+.077*cos(i*tau/(12 if lod == 0 else 8)),
               .412+.077*sin(i*tau/(12 if lod == 0 else 8))) for i in range(12 if lod == 0 else 8)),
    ]
    zeichen("Fliehende Person", -.043, -.028, .071, .106, figur, PIKTOGRAMM)
    zeichen("Türöffnung", -.089, -.028, .073, .106, [
        ((-.39, -.45), (-.39, .49), (.37, .49), (.37, .411), (-.31, .411), (-.31, -.45)),
        ((-.39, -.45), (.41, -.45), (.41, -.38), (-.39, -.38)),
    ], PIKTOGRAMM)
    zeichen("Richtungspfeil", .096, -.028, .073, .124, [
        ((-.46, -.083), (.142, -.083), (.142, -.265), (.46, 0), (.142, .265),
         (.142, .083), (-.46, .083)),
    ], PIKTOGRAMM)
    if lod == 0:
        for x in (-.172, .172):
            b("Profilstoß", (x, .025, .073), (.002, .006, .14), "stahl", 0)


def build():
    lack(PIKTOGRAMM, 0xF5F5EA)
    for name, staerke in (("led_gruen", 1.6), (PIKTOGRAMM, 3.4)):
        farbe = material(name)
        shader = farbe.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Emission Color"].default_value = farbe.diffuse_color
        shader.inputs["Emission Strength"].default_value = staerke
    build_levels("exit_sign", detail)
