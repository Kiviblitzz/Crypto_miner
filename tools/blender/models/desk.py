"""Birkenplatte auf Stahlbeinen mit flacher Schublade und Kabelkorb."""
from lib.neu_wohnen import levels


def detail(stage):
    stage.box("Arbeitsplatte", (0, 0, .7245), (1.4, .7, .033), "holz_hell", .005)
    for x in (-.621, .621):
        for y in (-.272, .272):
            stage.disc("Rohrbein", (x, y, .363), .025, .69, "stahl")
            stage.disc("Nivellierfuß", (x, y, .012), .023, .024, "gummi")
            if stage.lod < 2:
                stage.disc("Anschraubplatte", (x, y, .697), .049, .015, "stahl")
    stage.box("Unterzug", (0, .258, .679), (1.24, .037, .054), "stahl")
    stage.box("Schubkasten", (-.399, -.03, .638), (.353, .446, .14), "blech_weiss", .008)
    stage.box("Front", (-.399, -.26, .643), (.363, .022, .124), "holz_hell", .004)
    if stage.lod < 2:
        stage.pipe("Griff", [(-.448, -.271, .661), (-.448, -.292, .661), (-.35, -.292, .661), (-.35, -.271, .661)], .005, "stahl")
        for y in (.202, .239, .276):
            stage.rod("Korbboden", (-.17, y, .61), (.48, y, .61), .003, "stahl")
        for x in (-.16, .16, .47):
            stage.pipe("Korbaufhängung", [(x, .201, .702), (x, .201, .61), (x, .277, .61), (x, .277, .702)], .003, "stahl")
    if not stage.lod:
        stage.hoop("Kabeldurchlass", (.49, .245, .7404), .031, .024, .001, "gummi")
        stage.disc("Bürstenlippe", (.49, .245, .741), .024, .0008, "gummi")
        note = stage.box("Merkzettel", (-.497, -.273, .64), (.053, .001, .047), "papier", 0)
        note.rotation_euler.y = -.074


def build():
    levels("desk", detail, (0, 0, .726))


def preview(engine):
    from lib.neu_wohnen import studio
    studio("desk", engine, (-.8, -1.7, .78))
