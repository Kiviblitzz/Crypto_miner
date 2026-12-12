"""Betonfertigteil mit Drehkippfenster, verzinkter Rostauflage und Hofablauf."""

from math import cos, sin, tau
from random import Random

from lib.geometry import box, empty
from lib.materials import material
from lib.neu_kulisse import Baugruppe, preview_view, suffix

BEVEL = .0008


def innenraum(lod):
    shell = Baugruppe()
    # Nach hinten auskragender Schacht mit konischen Wangen.
    shell.box((0, .151, .25), (.8, .048, .50), 0x92948A)
    for side in (-1, 1):
        rings = [[(side*x, y, z) for x, y in ((.40, -.082), (.40, .128),
                  (inner, .128), (inner, -.082))] for z, inner in ((.035, .333), (.5, .365))]
        shell.loft([row if side == 1 else row[::-1] for row in rings], 0x9E9E93, False)
    shell.box((0, .025, .02), (.8, .215, .04), 0x716C5F)
    for row in range((5, 3, 1)[lod]):
        h = .44/(5, 3, 1)[lod]
        shell.pane(0, .126, .04+row*h, .74, h-.002, (0x85867B, 0x93958B, 0x999B90,
                                                       0xA1A59A, 0xACADA2)[row])
    rng = Random(63)
    for i in range((19, 8, 3)[lod]):
        x, y = rng.uniform(-.305, .31), rng.uniform(-.043, .101)
        if abs(x-.22) < .04 and abs(y-.03) < .04:
            continue
        a, r = rng.random()*tau, rng.uniform(.011, .028)
        direction = (cos(a), sin(a))
        shell.add([(x + r*(u*direction[0]-v*direction[1]), y+r*(u*direction[1]+v*direction[0]),
                    .041+rise*r) for u, v, rise in ((-1, 0, 0), (-.15, -.4, .10), (1, 0, .12),
                    (.14, .44, .09), (0, 0, .28))], [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)],
                  (0x875B39, 0xAA8450, 0x705238)[i % 3])
    return shell


def build():
    glas = material("glas")
    glas.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = .18
    for lod in range(3):
        end = suffix(lod)
        root = empty("light_well" + end)
        innenraum(lod).object("Schachtbeton"+end, parent=root)
        grille = Baugruppe()
        for x in (-.377, .377):
            grille.box((x, -.133, .25), (.046, .084, .414), "kunststoff_weiss")
        for z in (.022, .478):
            grille.box((0, -.133, z), (.8, .084, .044), "kunststoff_weiss")
        for x in (-.349, .349):
            grille.box((x, -.106, .25), (.015, .020, .412), "gummi")
        for z in (.05, .45):
            grille.box((0, -.106, z), (.686, .020, .012), "gummi")
        pane = box("Fensterglas", (0, -.096, .25), (.697, .004, .408), "glas", 0)
        pane.parent = root
        # Der Randwinkel trägt den Pressrost auf vier Seiten.
        for x in (-.355, .355):
            grille.box((x, .024, .471), (.02, .203, .020), "zink")
        for y in (-.072, .122):
            grille.box((0, y, .471), (.69, .009, .020), "zink")
        for i in range(-(7, 5, 3)[lod], (7, 5, 3)[lod]+1):
            grille.box((i*(.047, .065, .104)[lod], .025, .466), (.004, .19, .030), "stahl")
        for y in ((-.045, .023, .087) if lod == 0 else (.050,)):
            grille.box((0, y, .473), (.697, .004, .010), "zink")
        grille.box((.361, -.166, .272), (.026, .018, .064), "edelstahl")
        grille.box((.334, -.168, .253), (.064, .014, .012), "edelstahl")
        for z in (.043, .457):
            grille.box((0, -.149, z), (.709, .039, .015), "kunststoff_weiss")
        for x in (-.351, .351):
            grille.box((x, -.149, .25), (.015, .039, .40), "kunststoff_weiss")
        if lod < 2:
            for z in (.115, .389):
                grille.pipe((-.353, -.167, z-.026), (-.353, -.167, z+.026), .008, .008, 8, "zink")
            grille.pipe((.22, .029, .040), (.22, .029, .043), .028, .028, 12, "gusseisen")
            for dx in (-.012, 0, .012):
                grille.box((.22+dx, .029, .0435), (.006, .030, .001), "stahl")
        grille.object("Gehäuse"+end, (0, -.129, .025), root)


def preview(engine):
    preview_view("light_well", engine, (-.44, -1.32, .87), (0, 0, .26), 1.06, (800, 600))
