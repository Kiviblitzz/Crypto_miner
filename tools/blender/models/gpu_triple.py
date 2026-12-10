from lib import box, build_levels, fan, slats, tube
from lib.nachtrag import card_base


def detail(lod):
    edge = card_base(lod, .30)
    box("Kühlerbasis", (.004, 0, .013), (.280, .090, .007), "alu", edge)
    if lod < 2:
        slats("Alulamelle", (.005, 0, .020), (.0015, .096, .016), "alu",
              (36, 16)[lod], (.0077, .017)[lod])
        tube("Heatpipe", [(-.127, -.030, .019), (-.109, -.043, .020),
                         (.115, -.043, .020), (.135, -.031, .019)], .003, "kupfer", 6)
    for y in (-.048, .048):
        box("Haubenschiene", (.006, y, .033), (.288, .012, .014), "blech_schwarz", edge)
        if lod < 2:
            for x in (-.091, 0, .091):
                box("Zierkante", (x, y, .039), (.066, .006, .002), "stahl", 0)
    for i, x in enumerate((-.089, .004, .097)):
        fan(f"f{i}", (x, 0, .033), .091, .011, (0, 0, 1), lod, blades=8, frame=lod < 2)


def build():
    build_levels("gpu_triple", detail)
