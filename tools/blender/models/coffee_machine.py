from lib import cylinder, ring, tube
from lib.moebel_b import glass, levels, profile
from lib.raum_b import panels, studio


def detail(lod, stage):
    p = panels(lod)
    sides = (32, 20, 8)[lod]
    dark, grey = "kunststoff_schwarz", "kunststoff_grau"
    p("Sockel", (0, 0, .027), (.250, .350, .054), dark, .011)
    p("Wasserturm", (0, .117, .172), (.204, .111, .258), dark, .012)
    p("Tankdeckel", (0, .041, .328), (.224, .263, .044), grey, .010)
    p("Filtergehäuse", (0, -.053, .294), (.218, .194, .058), dark, .014)
    cylinder("Filtertrichter", (0, -.061, .259), .069, .039, grey, sides)
    if lod < 2:
        glass(p("Wasserstand", (-.103, .112, .199), (.004, .036, .125), "glas"))
        for i in range((5, 3)[lod]):
            p("Wasserstandsstrich", (-.106, .119, .163 + i * .022), (.003, .017, .003),
              "kunststoff_weiss", 0)
        p("Deckelgriff", (0, -.058, .342), (.096, .039, .015), dark)
    p("Wippschalter", (-.082, -.171, .026), (.035, .006, .021), grey)
    p("led_on", (-.082, -.174, .029), (.012, .002, .005), "led_rot", .001)
    cylinder("Warmhalteplatte", (0, -.057, .055), .093, .011, "stahl", sides)

    at = (0, -.061, 0)
    glass(profile("Glaskanne", at,
                  [(.071, .060), (.083, .066), (.092, .089), (.092, .151), (.082, .187),
                   (.073, .208), (.072, .219), (.068, .219), (.065, .201), (.087, .148),
                   (.088, .092), (.077, .070), (.071, .068)], "glas", sides, hollow=True))
    profile("Kaffeefüllung", at, [(.071, .068), (.086, .088), (.087, .126)], "pcb_schwarz", sides)
    cylinder("Kannendeckel", (0, -.061, .215), .075, .014, dark, sides)
    p("Ausguss", (-.061, -.095, .201), (.041, .029, .015), grey, .005)
    tube("Kannengriff", [(.068, -.062, .211), (.108, -.067, .209), (.124, -.068, .188),
                        (.125, -.071, .151), (.111, -.071, .118), (.085, -.070, .110)],
         .009, dark, (12, 8, 4)[lod])
    if lod == 0:
        ring("Kannenband", (0, -.061, .081), .090, .085, .007, "stahl", sides)


def build():
    levels("coffee_machine", detail)


def preview(engine):
    studio("coffee_machine", engine, margin=1.28, direction=(-1.5, -2, 1.15))
