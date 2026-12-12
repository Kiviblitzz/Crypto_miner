"""Kleine Hängelampe mit Opalglas, gerolltem Rand und Porzellanfassung."""
from lib.neu_wohnen import levels


def detail(stage):
    stage.turn("Baldachin", (0, 0, 0), [(.022, -.042), (.053, -.031), (.069, -.011), (.069, 0)], "blech_weiss")
    stage.disc("Textilkabel", (0, 0, -.063), .004, .045, "gummi")
    stage.turn("Fassung", (0, 0, -.1), [(.028, -.02), (.032, -.01), (.027, .012), (.018, .022)], "keramik")
    shade = stage.turn("Glasschirm", (0, 0, 0), [(.17, -.223), (.175, -.218), (.171, -.207), (.142, -.18),
                   (.124, -.151), (.076, -.119), (.029, -.111), (.025, -.119), (.069, -.126),
                   (.118, -.156), (.165, -.212)], "glas", hollow=True)
    stage.keep(shade)
    stage.hoop("Messingreif", (0, 0, -.218), .175, .169, .004, "messing")
    stage.keep(stage.turn("Birne", (0, 0, -.227), [(.008, -.023), (.023, -.015), (.031, 0), (.030, .019), (.017, .039), (.013, .052)], "led_gelb"), "led_bulb")
    stage.turn("Birnenhals", (0, 0, -.176), [(.014, 0), (.021, .014), (.021, .045), (.015, .058)], "keramik")


def build():
    levels("ceiling_lamp", detail, (0, 0, -.019))


def preview(engine):
    from lib.neu_wohnen import studio
    studio("ceiling_lamp", engine, (1, -2, -.8), floor=False)
