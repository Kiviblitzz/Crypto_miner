"""Versandkarton mit stumpf gestoßenen Klappen und umlaufendem Packband."""
from lib.neu_wohnen import carton, levels


def detail(stage):
    carton(stage, .291)
    for sign in (-1, 1):
        stage.box("Verschlussklappe", (0, sign*.0745, .294), (.395, .147, .007), "karton", .001)
        stage.box("Bandüberstand", (sign*.1993, 0, .259), (.0014, .050, .073), "holz", 0)
    stage.box("Packband", (0, 0, .29825), (.399, .050, .0015), "holz", .0004)
    if stage.lod<2:
        for x in (-.148, .142):
            stage.box("Heftklammer", (x, .114, .2977), (.016, .002, .001), "zink", 0)
        stage.box("Daumenschlitz", (.197, -.001, .206), (.005, .062, .010), "holz_dunkel", .002)


def build():
    levels("box_cardboard", detail, (-.197, 0, .145))
