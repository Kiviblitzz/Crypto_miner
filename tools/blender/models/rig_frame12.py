from lib.neu_hardware import FRONT, block, fan, levels, rig_bay, rig_slots

CARDS = tuple((i-5.5)*.12 for i in range(12))
PSUS = (.575, -.575)
HEIGHT = .425


def detail(lod):
    rig_bay(lod, 1.46, HEIGHT, CARDS, 0, PSUS)
    for z in (.115, .235):
        block("Lüfterwinkel", (0, -.198, z), (1.396, .012, .014), "zink")
    for i, x in enumerate((-.504, -.168, .168, .504)):
        fan(f"f{i}", (x, -.197, .175), .12, .024, FRONT, lod, guard=True, bare_far=True, blades=7, wire_sides=12)


def build():
    levels("rig_frame12", (-.708, -.208, .009), detail)
    rig_slots(HEIGHT, CARDS, 0, PSUS)
