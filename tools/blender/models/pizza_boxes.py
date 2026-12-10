from lib import box, empty
from lib.moebel_b import levels
from lib.raum_b import panels, studio


def detail(lod, stage):
    p = panels(lod)
    for x, y, z, angle in ((0, 0, .012, 0), (.002, -.001, .036, -.022)):
        base = p("Pizzakarton", (x, y, z), (.333, .333, .024), "karton")
        base.rotation_euler.z = angle
        seam = p("Deckelfalz", (x, -.166, z + .004), (.287, .004, .003), "holz", .001)
        seam.rotation_euler.z = angle
    p("Boden", (0, 0, .051), (.336, .336, .006), "karton")
    for x in (-.165, .165):
        p("Seitenlasche", (x, 0, .062), (.006, .332, .017), "karton")
    for y in (-.166, .166):
        p("Kartonfalz", (0, y, .062), (.330, .006, .017), "karton")

    deckel = empty("Deckelfalz oben", (0, .164, .068), stage)
    deckel.rotation_euler.x = -.235
    parts = [p("Geöffneter Deckel", (0, -.164, .002), (.330, .328, .005), "karton")]
    for x in (-.162, .162):
        parts.append(p("Randlasche", (x, -.163, -.006), (.006, .322, .014), "karton"))
    parts.append(p("Vorderlasche", (0, -.326, -.005), (.319, .007, .015), "karton"))
    if lod < 2:
        for x in (-.142, .142):
            parts.append(p("Geprägter Rahmen", (x, -.164, .0048), (.003, .271, .001), "holz", 0))
        for y in (-.029, -.299):
            parts.append(p("Geprägter Rahmen", (0, y, .0048), (.286, .003, .001), "holz", 0))
    if lod == 0:
        for x in (-.071, 0, .071):
            parts.append(box("Dampfprägung", (x, -.090, .005), (.038, .005, .001), "holz", .0004))
        parts.append(p("Unterseite der Lasche", (0, -.327, -.010), (.048, .004, .008), "holz"))
    for part in parts:
        part.parent = deckel


def build():
    levels("pizza_boxes", detail)


def preview(engine):
    studio("pizza_boxes", engine, margin=1.12)
