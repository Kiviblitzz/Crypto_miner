import bpy

from .geometry import box, empty
from .hardware import build_levels


def branch(name, builder, at=(0, 0, 0)):
    """Ein eigener Ast mit drei wählbaren Detailstufen."""
    root = empty(name, at)
    build_levels(name + "_basis", builder)
    for suffix in ("", "_lod1", "_lod2"):
        bpy.data.objects[name + "_basis" + suffix].parent = root
    return root


def card_base(lod, length):
    """Die kurzen und langen Karten teilen sich Breite und Doppelslot-Blende."""
    edge = (.0015, .0007, 0)[lod]
    box("Backplate", (.002, 0, .003), (length - .008, .100, .006), "blech_schwarz", edge)
    box("Leiterplatte", (.002, .003, .008), (length - .008, .101, .004), "pcb_schwarz", edge)
    box("PCIe-Zunge", (-.054, -.049, .008), (.085, .011, .004), "pcb_gruen", 0)
    box("Goldkontakte", (-.054, -.052, .008), (.078, .004, .0042), "gold", 0)
    x = -length / 2 + .002
    box("Slotblech", (x, 0, .020), (.004, .110, .040), "stahl", edge)
    if lod < 2:
        for y in (-.032, -.012, .012):
            box("Bildbuchse", (x - .001, y, .014), (.002, .015, .009), "kunststoff_schwarz", 0)
        for y in (-.035, -.020, -.005, .010, .025, .040):
            box("Luftschlitz", (x - .001, y, .029), (.002, .009, .004), "kunststoff_schwarz", 0)
    box("Strombuchse", (length / 2 - .030, .044, .017), (.025, .020, .014),
        "kunststoff_schwarz", edge)
    return edge
