"""Zwei geschlossene Lieferkartons und ein aufgeklappter mit Tomatenstempel."""
from math import cos, sin, tau
from lib.geometry import empty
from lib.neu_wohnen import levels, relief, studio


def detail(stage):
    for i, (x, y, a) in enumerate(((0, 0, 0), (.002, -.001, -.022))):
        for label, z, w, h, mat in (("Faltschale", .010, .33, .020, "karton"), ("Deckelrand", .021, .333, .006, "karton")):
            part = stage.box(label, (x, y, .024*i+z), (w, w, h), mat)
            part.rotation_euler.z = a
        if stage.lod<2:
            stage.box("Papiersiegel", (x-.084, y-.165, .024*i+.014), (.046, .001, .012), "papier", 0)
    stage.box("Schachtelboden", (0, 0, .050), (.336, .336, .005), "karton")
    for x in (-.166, .166):
        stage.box("Faltwand", (x, 0, .061), (.004, .331, .019), "karton")
    for y in (-.166, .166):
        stage.box("Steckwand", (0, y, .061), (.33, .004, .019), "karton")
    hinge = empty("Deckelfalz oben", (0, .164, .068), stage.root)
    hinge.rotation_euler.x = -.235
    lid = stage.box("Geöffneter Deckel", (0, -.164, .002), (.330, .328, .005), "karton")
    lid.parent = hinge
    for side in (-1, 1):
        stage.box("Randlasche", (side*.162, -.163, -.006), (.006, .322, .014), "karton").parent = hinge
    stage.box("Vorderlasche", (0, -.326, -.005), (.319, .007, .015), "karton").parent = hinge
    if stage.lod<2:
        for x in (-.142, .142):
            stage.box("Geprägter Rahmen", (x, -.164, .0048), (.002, .273, .001), "lack_rot", 0).parent = hinge
        for y in (-.029, -.299):
            stage.box("Geprägter Rahmen", (0, y, .0048), (.286, .002, .001), "lack_rot", 0).parent = hinge
    segments = (24, 12, 8)[stage.lod]
    tomato = relief("Tomatenstempel", [(.061*cos(tau*i/segments), -.168+.052*sin(tau*i/segments), .0054) for i in range(segments)], "lack_rot")
    tomato.parent = hinge
    star = [(.038*(1 if i%2 else .35)*cos(tau*i/10), -.141+.027*(1 if i%2 else .35)*sin(tau*i/10), .0061) for i in range(10)]
    relief("Kelchblätter", star, "lack_gruen").parent = hinge
    if not stage.lod:
        for x in (-.071, 0, .071):
            stage.box("Dampfprägung", (x, -.090, .005), (.037, .004, .001), "lack_rot", 0).parent = hinge
        stage.box("Unterseite der Lasche", (0, -.327, -.01), (.052, .004, .008), "papier").parent = hinge


def build():
    levels("pizza_boxes", detail, (0, 0, .012))


def preview(engine):
    studio("pizza_boxes", engine, (-.7, -1, .72))
