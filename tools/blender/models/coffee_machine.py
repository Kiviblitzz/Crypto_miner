"""Filtermaschine mit Glaskanne, Schwenkfilter und Füllstandsskala."""
from lib.geometry import mesh
from lib.neu_wohnen import collect, levels, studio


def detail(stage):
    stage.box("Heizsockel", (0, 0, .026), (.25, .350, .052), "kunststoff_schwarz", .012)
    stage.box("Reservoir", (0, .114, .179), (.202, .112, .268), "kunststoff_beige", .016)
    stage.box("Haube", (0, .037, .323), (.222, .259, .054), "kunststoff_beige", .013)
    stage.turn("Schwenkfilter", (0, -.061, .235), [(.023, 0), (.05, .013), (.084, .059), (.085, .074)], "kunststoff_schwarz")
    stage.disc("Warmhalteplatte", (0, -.061, .054), .093, .01, "edelstahl")
    vessel = stage.turn("Kannenglas", (0, -.061, 0), [(.066, .060), (.082, .069), (.088, .09), (.084, .169), (.063, .188),
                  (.063, .205), (.069, .21), (.063, .212), (.058, .203), (.059, .19), (.080, .168), (.084, .092), (.078, .072)], "glas", hollow=True)
    spout = mesh("Ausgießnase", [(-.061, -.086, .199), (-.082, -.073, .213), (-.085, -.061, .215),
               (-.082, -.049, .213), (-.061, -.036, .199), (-.066, -.061, .199)],
               [(0, 1, 2, 5), (5, 2, 3, 4)], "glas")
    stage.keep(collect([vessel, spout], "Glaskanne", (0, -.061, 0)))
    stage.turn("Kaffee", (0, -.061, .064), [(.065, 0), (.079, .012), (.084, .032), (.082, .071)], "holz_dunkel")
    stage.turn("Kannendeckel", (0, -.061, .207), [(.066, 0), (.071, .004), (.056, .013), (.026, .015)], "kunststoff_schwarz")
    stage.pipe("Kannenhenkel", [(.063, -.061, .199), (.106, -.061, .201), (.125, -.061, .181), (.125, -.061, .128),
                         (.113, -.061, .111), (.081, -.061, .108)], .009, "kunststoff_schwarz")
    stage.keep(stage.box("Kontrollleuchte", (-.082, -.174, .029), (.022, .002, .009), "led_rot"), "led_on")
    if stage.lod < 2:
        stage.keep(stage.box("Wasserstand", (-.103, .112, .199), (.005, .028, .132), "glas", 0))
        for i in range(5):
            stage.box("Literstrich", (-.106, .108, .146+.024*i), (.002, .016 if i%2 else .024, .002), "kunststoff_schwarz", 0)
        stage.hoop("Kannenband", (0, -.061, .093), .089, .084, .007, "edelstahl")
        stage.box("Filtergriff", (.085, -.063, .285), (.032, .050, .014), "kunststoff_schwarz", .005)
    if not stage.lod:
        for i in range(4):
            stage.box("Tassenmarke", (.007, -.146+i*.0007, .112+i*.014), (.020, .001, .002), "papier", 0)
        for i in range(5):
            stage.box("Entlüftung", (0, .113+i*.009, .350), (.084, .003, .0006), "kunststoff_schwarz", 0)


def build():
    levels("coffee_machine", detail, (0, 0, .027))


def preview(engine):
    studio("coffee_machine", engine, (.80, -1, .38))
