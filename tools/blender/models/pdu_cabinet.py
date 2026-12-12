"""Stromverteiler mit verglastem Messfeld und drei Abgangsgruppen."""
from lib import build_levels, cylinder, label, mesh, rounded_box
from lib.neu_technik import FRONT, dial, panel, vanes


def detail(lod):
    panel("Sockel", (0, .009, .058), (.764, .371, .116), "gusseisen")
    panel("Montagerückwand", (0, .176, 1.037), (.8, .048, 1.926), "lack_grau")
    for x in (-.384, .384):
        panel("Seitenwand", (x, 0, 1.039), (.032, .387, 1.921), "lack_grau")
    panel("Dach", (0, 0, 1.972), (.8, .398, .056), "blech_weiss")
    for z, h in ((.407, .615), (1.794, .303)):
        rounded_box("Türblech", (0, -.173, z), (.775, .046, h), "blech_weiss", radius=.009 if lod < 2 else 0, segments=1)
    for x in (-.333, .333):
        panel("Holm", (x, -.172, 1.177), (.109, .046, .934), "blech_weiss")
    panel("DIN-Einbaufeld", (0, .012, 1.178), (.563, .047, .954), "blech_schwarz")
    for i, z in enumerate((.875, 1.085, 1.292)):
        panel("Reihensicherung", (0, -.073, z), (.506, .125, .129), "kunststoff_beige")
        for j in range((9, 6, 1)[lod]):
            x = ((j+.5)/(9, 6, 1)[lod]-.5)*.49
            panel("Koppelhebel", (x, -.142, z+.012), (.030 if lod < 2 else .390, .015, .037),
                  ("kunststoff_blau", "kunststoff_schwarz", "kunststoff_rot")[i])
            if lod == 0:
                panel("Beschriftungsstreifen", (x, -.137, z-.035), (.030, .003, .013), "papier")
    for x in (-.162, 0, .162):
        if lod < 2:
            dial((x, -.084, 1.519), .051, lod)
        else:
            label("Instrument", (x, -.09, 1.519), (.085, .072), "kunststoff_weiss")
    panel("Sichtfenster", (0, -.177, 1.229), (.563, .003, .932), "glas")
    for z in (.748, 1.621):
        panel("Dichtleiste", (0, -.175, z), (.570, .014, .086), "gummi")
    panel("Drehriegel", (.330, -.193, 1.093), (.039, .014, .121), "kunststoff_schwarz")
    if lod < 2:
        panel("Kühlfeld", (0, -.194, .318), (.564, .009, .161), "blech_schwarz")
        vanes("Schutzkiemen", (0, -.197, .32), .548, .147, (10, 5)[lod], .005, "lack_grau")
        label("Leistungsschild", (-.177, -.197, 1.823), (.215, .054), "alu")
        if lod == 0:
            triangle = [(-.058, 0, -.033), (.058, 0, -.033), (0, 0, .067)]
            mesh("Warnschild", triangle, [(0, 1, 2)], "kunststoff_schwarz", (.214, -.197, .534))
            mesh("Warnfeld", [(x*.87, y, z*.87) for x, y, z in triangle], [(0, 1, 2)],
                 "kunststoff_gelb", (.214, -.198, .534))
            bolt = [(.012, .035), (-.020, .000), (-.004, .000), (-.012, -.021), (.019, .011), (.003, .011)]
            mesh("Spannungszeichen", [(x, 0, z) for x, z in bolt], [tuple(range(6))],
                 "blech_schwarz", (.214, -.199, .534))
        for x in (-.37, .37):
            for z in (.18, 1.89):
                cylinder("Deckelschraube", (x, -.197, z), .008, .005, "zink", 6, FRONT)


def build():
    build_levels("pdu_cabinet", detail)
