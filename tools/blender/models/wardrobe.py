"""Zweitüriger Kleiderschrank mit weißer Front, Eichenkante und Griffmulden."""
from lib.neu_wohnen import levels


def detail(stage):
    stage.box("Sockel", (0, .013, .043), (.953, .48, .086), "holz_dunkel")
    for x in (-.488, .488):
        stage.box("Korpusseite", (x, .012, .984), (.024, .526, 1.832), "holz_hell", .004)
    for z in (.094, 1.886):
        stage.box("Korpusplatte", (0, .012, z), (.958, .526, .028), "holz_hell")
    stage.box("Rückwand", (0, .269, .982), (.962, .011, 1.785), "spanplatte")
    for side in (-1, 1):
        x = side*.2395
        stage.box("Türblatt", (x, -.252, .984), (.474, .024, 1.777), "blech_weiss", .004)
        stage.box("Griffleiste", (side*.022, -.269, 1.01), (.02, .012, .231), "holz_hell", .005)
        if stage.lod < 2:
            for z in (.911, 1.107):
                stage.box("Griffbock", (side*.022, -.263, z), (.018, .016, .018), "zink")
    if not stage.lod:
        for z in (.23, 1.72):
            for x in (-.469, .469):
                stage.disc("Bandkappe", (x, -.264, z), .004, .001, "zink", (0, -1, 0), 10)


def build():
    levels("wardrobe", detail, (-.488, .025, .975))
