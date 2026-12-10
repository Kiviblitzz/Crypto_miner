from math import cos, sin, tau

from lib.geometry import box, cylinder, tube
from lib.moebel_b import levels, profile


def _detail(lod, stage):
    dark, steel = "kunststoff_schwarz", "stahl"
    edge = (.004, .002, 0)[lod]
    for x in (-.139, .139):
        box("Fuß", (x, 0, .011), (.022, .20, .022), "gummi", edge)
        tube("Bügel", [(x, .074, .013), (x, .078, .042), (x * .66, .072, .105),
                       (x * .52, .072, .300), (x * .49, .067, .338)],
             .008, steel, (12, 8, 4)[lod])
    box("Tragegriff", (0, .061, .336), (.157, .043, .028), dark, edge, 2 if lod == 0 else 1)
    z = .160
    sides = (36, 20, 10)[lod]
    cylinder("Seiltrommel", (0, .001, z), .106, .108, "gummi", sides, (0, -1, 0))
    outline = [(.128, -.008), (.138, -.004), (.138, .008), (.129, .013),
               (.113, .008), (.054, .009), (.050, .004)]
    for y in (-.058, .059):
        flange = profile("Trommelflansch", (0, y, z), outline if lod < 2 else outline[::2],
                         "kunststoff_grau", sides)
        flange.rotation_euler.x = 1.57079632679 if y < 0 else -1.57079632679
    if lod < 2:
        turns, steps = (15, 30) if lod == 0 else (7, 16)
        path = [(.109 * cos(tau * i / steps), -.045 + .093 * i / (turns * steps),
                 z + .109 * sin(tau * i / steps)) for i in range(turns * steps + 1)]
        tube("Aufgewickeltes Kabel", path, .0034 if lod == 0 else .0067, "gummi",
             (6, 5)[lod])
    front = (0, -.078, z)
    cylinder("Steckdosenfeld", front, .089, .018, "pcb_gruen", sides, (0, -1, 0))
    for x, dz in ((-.041, .023), (.041, .023), (0, -.043)):
        cylinder("Steckdose", (x, -.088, z + dz), .024, .004, dark, (18, 10, 6)[lod], (0, -1, 0))
        if lod < 2:
            for dx in (-.009, .009):
                cylinder("Kontaktloch", (x + dx, -.091, z + dz), .004, .003, "gummi", 8, (0, -1, 0))
    cylinder("Kurbelgriff", (.063, -.084, z + .092), .012, .032, dark, (16, 10, 6)[lod], (0, -1, 0))


def build():
    levels("extension_reel", _detail)
