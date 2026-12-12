from lib.neu_hardware import block, brace, extrusion, levels, rig_bay, rig_slots

CARDS = tuple((i-3.5)*.11 for i in range(8))
PSUS = (.325, -.325)
HEIGHT = .405


def detail(lod):
    rig_bay(lod, .96, HEIGHT, CARDS, 0, PSUS)
    for x in (-.458, .458):
        brace("Lochbanddiagonale", (x, -.190, .052), (x, .188, .384), .017, .005, "zink")
    if lod < 2:
        extrusion((0, .208, .175), .896, 0, lod)
        for x in (-.24, 0, .24):
            block("Leitungsclip", (x, .199, .175), (.017, .013, .028), "kunststoff_blau")


def build():
    levels("rig_frame8", (-.458, -.208, .009), detail)
    rig_slots(HEIGHT, CARDS, 0, PSUS)
