"""Dreifach-Rohrtrasse auf Konsolen mit Pressfittings und Isolierschale."""
from lib import build_levels, cylinder
from lib.neu_technik import X, panel, strut


def detail(lod):
    n = (24, 12, 8)[lod]
    for x in (-.567, .567):
        panel("Wandplatte", (x, .213, .062), (.087, .024, .124), "zink")
        panel("Ausleger", (x, 0, .088), (.064, .450, .025), "zink")
        strut("Konsolenstrebe", (x, .20, .019), (x, -.145, .077), .033, .016, "zink")
    for y, z, r, mat in ((-.143, .163, .043, "kupfer"), (-.003, .168, .052, "edelstahl"),
                      (.129, .183, .073, "schaumstoff")):
        cylinder("Medienrohr", (0, y, z), r, 2, mat, n, X)
        for x in (-.567, .567):
            panel("Distanzstück", (x, y, (.100+z-r)/2), (.043, .034, z-r-.099), "gummi")
            if lod < 2:
                cylinder("Spannband", (x, y, z), r+.008, .034, "zink", n, X)
            if lod == 0:
                for s in (-1, 1):
                    panel("Schellenohr", (x, y+s*(r+.006), z), (.034, .026, .008), "zink")
                    cylinder("Schraubkopf", (x, y+s*(r+.011), z+.007), .006, .006, "stahl", 6)
        if lod < 2:
            for x in ((-.22, .13, .83) if mat == "schaumstoff" else (-.34, .72)):
                cylinder("Stoßband" if mat == "schaumstoff" else "Presswulst", (x, y, z),
                         r+.004, .022 if mat == "schaumstoff" else .053,
                         "gummi" if mat == "schaumstoff" else mat, n, X)


def build():
    build_levels("pipe_bundle", detail)
