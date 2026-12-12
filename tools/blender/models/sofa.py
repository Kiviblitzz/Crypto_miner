"""Zweisitzer mit losen Rückenkissen, Kappnähten und Holzfüßen."""
from lib.neu_wohnen import levels


def detail(stage):
    for x in (-.629, .629):
        for y in (-.337, .337):
            stage.turn("Konischer Fuß", (x, y, 0), [(.035, 0), (.049, .116)], "holz_dunkel", (12, 8, 4)[stage.lod])
    stage.box("Untergestell", (0, 0, .207), (1.444, .796, .213), "stoff_blau", .035)
    stage.box("Rückenrahmen", (0, .354, .476), (1.43, .142, .466), "stoff_blau", .043)
    for side in (-1, 1):
        stage.pad("Armlehne", (side*.676, -.012, .392), (.148, .826, .386), "stoff_blau", .29)
        stage.pad("Sitzkissen", (side*.30, -.071, .347), (.591, .672, .154), "stoff_blau", .28, .012)
        back = stage.pad("Rückenkissen", (side*.301, .259, .595), (.603, .211, .413), "stoff_blau", .34, .009)
        back.rotation_euler.x = -.105
        if stage.lod < 2:
            stage.pipe("Polsterkeder", [(side*.301-.259, -.398, .355), (side*.301+.259, -.398, .355),
                                    (side*.301+.284, -.383, .355)], .0024, "stoff")
    accent = stage.pad("Zierkissen", (-.397, .084, .524), (.297, .116, .291), "stoff_rot", .55, .006)
    accent.rotation_euler = (-.29, -.25, .12)
    if stage.lod < 2:
        stage.box("Webetikett", (.721, -.29, .223), (.005, .033, .016), "stoff_beige")


def build():
    levels("sofa", detail, (-.629, -.337, .046))
