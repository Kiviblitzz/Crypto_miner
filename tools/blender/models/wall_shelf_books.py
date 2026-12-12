"""Wandbord auf zwei Dreieckskonsolen mit Büchern und kleiner Keramik."""
from lib.neu_wohnen import book, levels


def detail(stage):
    stage.box("Birkenbord", (0, -.002, .097), (1, .282, .024), "holz_hell", .004)
    for x in (-.345, .345):
        stage.pipe("Wandkonsole", [(x, .137, .005), (x, .137, .085), (x, -.089, .085), (x, .137, .005)], .005, "lack_grau")
    x = -.434
    for j in range(9 if stage.lod < 2 else 5):
        w = (.035, .045, .052, .04)[j%4]
        book(stage, x+w/2, -.010+(j%3)*.008, .109, w, .183, .16+.019*(j%4),
             ("stoff_blau", "stoff_rot", "holz_dunkel", "stoff_beige")[j%4])
        x += w+.003
    for i, mat in enumerate(("stoff_rot", "stoff_beige")):
        stage.box("Liegendes Buch", (.18-i*.011, .016, .122+.026*i), (.239, .178, .026), mat)
    stage.turn("Vase", (.365, .019, .109), [(.038, 0), (.056, .035), (.059, .083), (.034, .12), (.022, .148), (.026, .154), (.02, .154), (.016, .143)], "keramik")
    if stage.lod < 2:
        for x in (-.345, .345):
            stage.disc("Schraubkopf", (x, .130, .039), .006, .003, "zink", (0, -1, 0), 10)


def build():
    levels("wall_shelf_books", detail, (0, -.006, .064))
