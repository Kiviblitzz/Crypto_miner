from lib.neu_hardware import block, brace, levels, rig_bay, rig_slots

CARDS = tuple((i-2.5)*.14 for i in range(6))
HEIGHT = .365


def detail(lod):
    rig_bay(lod, .96, HEIGHT, CARDS, -.080, (.325,))
    if lod < 2:
        for x in (-.458, .458):
            brace("Seitenstrebe", (x, -.187, .050), (x, .185, .338), .015, .004, "zink")
        block("Kabelkamm", (-.21, .175, .057), (.25, .023, .013), "kunststoff_grau")


def build():
    levels("rig_frame6", (-.458, -.208, .009), detail)
    rig_slots(HEIGHT, CARDS, -.080, (.325,))
