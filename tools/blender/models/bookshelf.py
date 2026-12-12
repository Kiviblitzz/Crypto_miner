"""Schmales Billy-Regal mit Taschenbüchern, Stehsammlern und Aufbewahrungsbox."""
from math import sin
from lib.neu_wohnen import book, levels

COVERS = ("stoff_rot", "stoff_blau", "holz_dunkel", "stoff_beige")


def detail(stage):
    for x in (-.389, .389):
        stage.box("Wange", (x, 0, .9), (.022, .30, 1.8), "holz_hell")
    stage.box("Hartfaserrücken", (0, .147, .922), (.76, .006, 1.753), "spanplatte", 0)
    stage.box("Sockelblende", (0, -.116, .028), (.758, .021, .056), "holz_hell")
    for z in (.059, .401, .739, 1.077, 1.415, 1.789):
        stage.box("Fachboden", (0, 0, z), (.759, .298, .022), "holz_hell")
    for row, (start, count) in enumerate(((-.35, 7), (-.07, 6), (-.32, 8), (-.06, 5), (-.35, 8))):
        x = start
        z = (.07, .412, .75, 1.088, 1.426)[row]
        for j in range(count if stage.lod < 2 else 3):
            width = (.031, .043, .037, .057)[(j+row)%4] * (1 if stage.lod < 2 else 1.65)
            height = .19 + .025*((j*7+row)%5)
            book(stage, x+width/2, -.019+.004*(j%3), z, width, .195+.009*(j%3), height, COVERS[(j+row)%4])
            x += width+.002
        if row in (0, 3) and stage.lod < 2:
            # Der geneigte Band stützt sich mit der oberen Ecke am Nachbarbuch ab.
            h = .190
            book(stage, x+.017+h*sin(.25), -.024, z, .034, .178, h, "stoff_beige", tilt=-.25)
    for z, x in ((.07, .249), (.75, .229)):
        stage.box("Archivbox", (x, .004, z+.075), (.216, .248, .15), "stoff_blau", .005)
        stage.box("Deckel", (x, .004, z+.154), (.224, .256, .013), "stoff_blau")
        if stage.lod < 2:
            stage.box("Beschriftungsfenster", (x, -.122, z+.09), (.084, .003, .035), "papier")
    if stage.lod < 2:
        for i in range(3):
            stage.box("Liegendes Heft", (-.233+i*.006, 0, 1.101+i*.026), (.229, .206, .025), COVERS[i])


def build():
    levels("bookshelf", detail, (-.389, 0, .9))
