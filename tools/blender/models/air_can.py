from lib.geometry import box, cylinder, empty, tube
from lib.moebel_b import levels, profile


def _detail(lod, stage):
    sides = (32, 18, 12)[lod]
    body = [(.027, 0), (.031, .0015), (.0325, .006), (.0325, .159),
            (.031, .168), (.024, .178), (.018, .181)]
    profile("Dosenblech", (0, 0, 0), body if lod < 2 else body[::2], "alu", sides)
    profile("Papierbanderole", (0, 0, .022), [(.0326, 0), (.0326, .128)],
            "kunststoff_weiss", sides)
    for z in (.035, .137):
        profile("Farbstreifen", (0, 0, z), [(.0327, 0), (.0327, .010)], "pcb_gruen", sides)
    cylinder("Ventilkragen", (0, 0, .181), .020, .010, "stahl", sides)
    box("Sprühkopf", (0, .002, .199), (.041, .041, .042), "kunststoff_schwarz",
        (.005, .002, 0)[lod], 2 if lod == 0 else 1)
    trigger = empty("trigger", (0, -.013, .200), stage) if lod == 0 else None
    box("Abzug", (0, -.020, .193) if trigger is None else (0, -.007, -.007),
        (.022, .014, .030), "pcb_gruen", (.003, .001, 0)[lod]).parent = trigger
    cylinder("Düse", (0, -.020, .210), .006, .008, "alu", (16, 10, 6)[lod], (0, -1, 0))
    tube("Sprühröhrchen", [(0, -.023, .210), (0, -.070, .211), (0, -.132, .212)],
         .00145, "pcb_gruen", (10, 6, 5)[lod])
    if lod == 0:
        box("Etikettfeld", (0, -.033, .107), (.021, .003, .029), "pcb_gruen", .002)
        for z, width in ((.108, .014), (.103, .010), (.098, .012)):
            box("Blindzeile", (0, -.035, z), (width, .001, .0016), "kunststoff_weiss", 0)


def build():
    levels("air_can", _detail)
