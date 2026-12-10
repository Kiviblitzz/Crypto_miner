from functools import partial

from lib import build_levels, cylinder, ring
from lib.moebel_a import beam, panel, rod
from lib.raum_a import lack, radachse, schraube, studiovorschau

LACK = "figur_oberteil"


def detail(lod):
    b = partial(panel, lod)
    n = (16, 12, 8)[lod]
    b("Wagenkasten", (-.03, .014, .473), (.59, .405, .682), LACK, .009)
    b("Untere Stoßkante", (-.03, .01, .145), (.611, .420, .046), "blech_schwarz", .008)
    b("Schubladenschacht", (-.03, -.196, .48), (.549, .020, .618), "blech_schwarz")
    for z, h in ((.244, .132), (.391, .146), (.513, .080), (.603, .086), (.704, .096)):
        b("Schubladenfront", (-.03, -.207, z), (.521, .026, h), LACK, .004)
        b("Griffleiste", (-.03, -.222, z + h / 2 - .017), (.465, .016, .020), "alu", .003)
    b("Ablageboden", (-.03, .006, .819), (.62, .432, .028), "gummi", .006)
    for y in (-.216, .216):
        b("Aufkantung", (-.03, y, .889), (.62, .018, .122), LACK)
    for x in (-.332, .272):
        b("Aufkantung", (x, 0, .889), (.016, .425, .122), LACK)
    for x, seite in ((-.258, "l"), (.200, "r")):
        for y, lage in ((-.151, "front"), (.151, "rear")):
            achse = radachse(lage + "_" + seite, (x, y, .052))
            cylinder("Laufrolle", (0, 0, 0), .052, .043, "gummi", n).parent = achse
            b("Lenkrollenhalter", (x, y, .105), (.065, .072, .051), "stahl")
            if lod < 2:
                cylinder("Rollenachse", (0, 0, 0), .022, .053, "alu", n).parent = achse
    rod("Schiebebügel", (.352, -.146, .812), (.352, .146, .812), .013, "gummi", n)
    for y in (-.146, .146):
        rod("Bügelarm", (.260, y, .786), (.352, y, .812), .012, "stahl", n)
    if lod < 2:
        beam(lod, "Hammerstiel", (-.257, -.098, .852), (-.044, .079, .852), .032, .032, "holz")
        beam(lod, "Hammerkopf", (-.092, .124, .856), (.006, .019, .856), .044, .038, "stahl")
        rod("Schraubendreherheft", (.078, -.153, .851), (.135, -.043, .851), .015, "figur_weste", n)
        rod("Schraubendreherklinge", (.135, -.043, .851), (.178, .045, .850), .004, "stahl", 8)
    if lod == 0:
        ring("Schlüsselkopf", (.142, .115, .846), .032, .021, .010, "stahl", n)
        beam(lod, "Ringschlüssel", (.122, .089, .846), (.039, -.009, .846), .021, .011, "stahl")
        schraube("Schloss", (.215, -.223, .754), .009)


def build():
    lack(LACK, 0x395E70)
    build_levels("tool_trolley", detail)


def preview(engine):
    studiovorschau("tool_trolley", engine, 1.16)
