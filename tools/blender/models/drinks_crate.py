"""Mehrwegkiste für zwölf Braunglasflaschen mit zwei freien Fächern."""
from lib.neu_wohnen import collect, levels, studio


def detail(stage):
    blue = "kunststoff_blau"
    stage.box("Boden", (0, 0, .012), (.395, .294, .024), blue, .005)
    for x in (-.191, .191):
        for y in (-.141, .141):
            stage.box("Ecksäule", (x, y, .115), (.018, .018, .23), blue, .005)
        for z, h in ((.064, .108), (.211, .038)):
            stage.box("Querwand", (x, 0, z), (.018, .30, h), blue, .005)
        if stage.lod<2:
            for y in (-.106, .106):
                stage.box("Griffwange", (x, y, .153), (.018, .042, .093), blue, .004)
    for y in (-.141, .141):
        for z, h in ((.062, .104), (.204, .046)):
            stage.box("Längswand", (0, y, z), (.40, .018, h), blue, .005)
        for x in (-.119, 0, .119):
            stage.box("Rippe", (x, y, .146), (.019, .017, .087), blue)
        if stage.lod<2:
            stage.box("Pfandschild", (0, y*1.058, .064), (.126, .001, .038), "kunststoff_beige", .001)
    bottles = []
    for j in range(3):
        for i in range(4):
            if (i, j) in ((1, 0), (3, 2)):
                continue
            x, y = (i-1.5)*.094, (j-1)*.095
            if stage.lod == 2:
                stage.turn("Flaschenkopf", (x, y, .181), [(.027, 0), (.011, .044), (.014, .119)], "holz_dunkel", 5)
                continue
            outline = [(.027, 0), (.034, .009), (.034, .138), (.031, .158), (.015, .183), (.012, .249), (.015, .257), (.014, .269)]
            bottles.append(stage.turn("Flasche", (x, y, .023), outline, "glas_dunkel", (14, 8)[stage.lod]))
            stage.turn("Malztrunk", (x, y, .029), [(.027, 0), (.032, .009), (.032, .132), (.027, .154), (.012, .179), (.010, .238)], "holz_dunkel", (12, 6)[stage.lod])
            stage.disc("Kronkorken", (x, y, .295), .015, .010, "messing", sides=(16, 8)[stage.lod])
            if not stage.lod:
                stage.disc("Bauchbanderole", (x, y, .130), .0344, .044, "papier", sides=14)
    if bottles:
        stage.keep(collect(bottles, "Flaschenglas", (-.142, -.096, .023)))


def build():
    levels("drinks_crate", detail, (0, 0, .012))


def preview(engine):
    studio("drinks_crate", engine, (-1, -1.3, 1.05))
