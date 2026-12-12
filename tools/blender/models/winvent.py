"""Fenstereinsatz mit Schiebewangen, Wandhülse und Rückschlagklappen."""
from lib import build_levels, lathe
from lib.neu_technik import FRONT, casing, collar, guard, orient, panel, rotor, vanes


def detail(lod):
    n = (36, 20, 12)[lod]
    casing("Fensterbankauflage", (0, 0, 0), [(0, .47, .47, .019), (.028, .47, .47, .019),
           (.038, .448, .446, .018)], "kunststoff_beige", 2)
    for x in (-.197, .197):
        panel("Klemmwange", (x, -.009, .269), (.076, .070, .466), "kunststoff_beige")
        if lod < 2:
            vanes("Schiebelabyrinth", (x, -.051, .275), .052, .34, (16, 6)[lod], .012, "kunststoff_grau")
    for z in (.087, .455):
        panel("Montagejoch", (0, -.009, z), (.47, .077, .105), "kunststoff_weiss")
    panel("Dichtleiste", (0, -.009, .504), (.468, .085, .012), "gummi")
    collar("Wandhülse", (0, .075, .273), .177, .153, .285, "kunststoff_weiss", n, FRONT)
    orient(lathe("Ansaugtrichter", (0, -.075, .273), [(.151, -.025), (.153, .015),
           (.169, .031), (.184, .031), (.179, -.021)], "kunststoff_beige", n, hollow=True), FRONT)
    rotor("blades", (0, -.033, .273), FRONT, .145, 5, lod, "kunststoff_blau")
    if lod < 2:
        guard("Berührungsschutz", (0, -.109, .273), FRONT, .165, lod, mat="alu", rings=4)
    collar("Regenschutzkragen", (0, .220, .273), .179, .152, .030, "lack_grau", n, (0, 1, 0))
    for i in (-1, 0, 1):
        flap = panel("Rückschlagklappe", (0, .204, .273+i*.083),
                     (.276 if i == 0 else .222, .010, .084), "alu")
        flap.rotation_euler.x = -.35


def build():
    build_levels("winvent", detail)
