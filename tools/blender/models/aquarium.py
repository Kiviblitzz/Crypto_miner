from math import cos, sin, tau
from random import Random

from lib.geometry import box, mesh, tube
from lib.moebel_b import glass, levels, profile


def _weed(x, y, height, lod):
    count = (8, 5, 3)[lod]
    steps = (6, 4, 3)[lod]
    for i in range(count):
        a = i * 2.4
        h = height * (1 - .065 * i)
        dx, dy = cos(a), sin(a)
        spread = .017 + .010 * i
        verts = []
        for step in range(steps + 1):
            t = step / steps
            r = .007 + spread * t ** 1.8
            w = .0008 + .017 * sin(t * tau / 2)
            for side in (-1, 0, 1):
                shift = w * side
                verts.append((x + dx * r - dy * shift, y + dy * r + dx * shift,
                              .718 + h * t - .004 * abs(side)))
        faces = [(3 * j + k, 3 * j + k + 1, 3 * j + k + 4, 3 * j + k + 3)
                 for j in range(steps) for k in range(2)]
        leaf = mesh("Wasserpflanze", verts, faces, "pcb_gruen", smooth=True)
        leaf.data.materials[0].use_backface_culling = False


def _detail(lod, stage):
    edge = (.007, .003, 0)[lod]
    dark = "kunststoff_schwarz"
    for x in (-.419, .419):
        for y in (-.127, .127):
            box("Möbelfuß", (x, y, .020), (.073, .075, .040), dark, edge)
    box("Unterschrank", (0, .014, .328), (.972, .371, .589), "holz", edge)
    for x in (-.242, .242):
        box("Schranktür", (x, -.167, .326), (.471, .024, .550), "holz", edge)
    if lod < 2:
        for x in (-.060, .060):
            tube("Türgriff", [(x - .028, -.178, .542), (x - .028, -.196, .542),
                             (x + .028, -.196, .542), (x + .028, -.178, .542)],
                 .004, "stahl", (8, 5)[lod])
    box("Beckenunterlage", (0, 0, .639), (1, .40, .044), dark, edge)
    box("Lichtabdeckung", (0, 0, 1.078), (1, .40, .044), dark, edge)
    box("Leuchtenträger", (0, .021, 1.052), (.89, .048, .014), "alu", edge)
    box("led_light", (0, .021, 1.042), (.86, .021, .015), "led_blau", edge)
    for x in (-.488, .488):
        glass(box("Seitenscheibe", (x, 0, .857), (.006, .389, .400), "glas", 0))
    for y in (-.193, .193):
        glass(box("Längsscheibe", (0, y, .857), (.970, .006, .400), "glas", 0))
    glass(box("Wasserspiegel", (0, 0, 1.019), (.961, .379, .003), "glas", 0))

    box("Kiesbett", (0, 0, .683), (.963, .378, .047), "karton", edge)
    rng = Random(205)
    if lod < 2:
        for i in range((96, 29)[lod]):
            x, y = rng.uniform(-.459, .459), rng.uniform(-.171, .171)
            r = rng.uniform(.007, .023)
            profile("Kiesel", (x, y, .703), [(r * .82, 0), (r, r * .42), (r * .64, r * .69)],
                    ("karton", "kunststoff_grau", "holz", "alu")[i % 4], (7, 5)[lod],
                    stretch=rng.uniform(.54, 1))
    _weed(-.253, .068, .262, lod)
    _weed(.296, -.034, .189, lod)
    if lod < 2:
        profile("Dekostein", (.060, -.050, .708),
                [(.055, 0), (.062, .026), (.042, .060), (.024, .070)],
                "kunststoff_grau", (9, 6)[lod], stretch=.68)


def build():
    levels("aquarium", _detail)
