from functools import partial

from lib.geometry import box, cylinder, tube
from lib.hardware import build_levels
from lib.moebel_a import cushion, panel


def _keyboard(lod):
    p = partial(panel, lod)
    dark, gray = "kunststoff_schwarz", "kunststoff_grau"
    p("Tastaturgehäuse", (-.103, 0, .011), (.44, .14, .022), dark)
    p("Tastaturblende", (-.103, .001, .021), (.425, .129, .014), gray)
    for row, y in enumerate((.054, .031, .009, -.013, -.035, -.055)):
        if lod < 2:
            widths = (
                (.019,) * 14,
                (.018,) * 13 + (.032,),
                (.029,) + (.018,) * 13,
                (.037,) + (.018,) * 11 + (.028,),
                (.043,) + (.018,) * 10 + (.038,),
                (.025, .025, .025, .116, .025, .025, .025),
            )[row]
            cursor = -.308
            for i, width in enumerate(widths):
                gap = .008 if row == 0 and i in (1, 5, 9) else 0
                cursor += gap
                box("Taste", (cursor + width / 2, y, .030), (width - .0025, .015, .009),
                    dark, .001 if lod == 0 and width > .033 else 0)
                if lod == 0 and row < 5 and (i < 13 or row > 1):
                    box("Tastenlegende", (cursor + .0055, y + .0028, .0346),
                        (.0030, .0028, .0002), "kunststoff_weiss", 0)
                cursor += width
            for column in range(4):
                p("Ziffernblock", (.029 + column * .018, y, .030), (.015, .015, .009), dark, 0)
            for x in ((-.013,) if row == 4 else (-.032, -.013, .006) if row in (1, 2, 5) else ()):
                p("Navigationstaste", (x, y, .030), (.016, .015, .009), dark, 0)
        else:
            p("Tastenreihe", (-.171, y, .030), (.273, .015, .009), dark)
            p("Ziffernreihe", (.056, y, .030), (.069, .015, .009), dark)
    p("Mauspad", (.224, 0, .0025), (.198, .166, .005), "stoff", .001)
    cushion("Mausgehäuse", (.227, -.001, .025), (.069, .114, .044), lod, dark, .57)
    if lod < 2:
        for x in (.210, .244):
            cap = cushion("Maustaste", (x, .028, .043), (.030, .047, .008), lod, dark, .60)
            cap.rotation_euler.x = -.175
        cylinder("Scrollrad", (.227, .025, .048), .008, .008, "gummi", 12, (1, 0, 0))
        if lod == 0:
            tube("Mauskabel", [(.226, .054, .019), (.227, .074, .008), (.225, .083, .004),
                              (.205, .089, .004), (.179, .085, .004)], .0014, "gummi", 6)


def build():
    build_levels("keyboard_mouse", _keyboard)
