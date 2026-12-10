from lib.geometry import cylinder, tube
from lib.moebel_b import levels, profile


def _detail(lod, stage):
    sides = (40, 24, 12)[lod]
    profile("Beschwerter Standteller", (0, 0, 0),
            [(.130, 0), (.140, .005), (.140, .018), (.126, .027), (.045, .031)],
            "blech_schwarz", sides)
    cylinder("Standrohr", (0, 0, .672), .010, 1.303, "stahl", (24, 12, 8)[lod])
    cylinder("Untere Hülse", (0, 0, .057), .015, .068, "kunststoff_schwarz", sides)
    cylinder("Fassung", (0, 0, 1.348), .023, .087, "kunststoff_schwarz", (20, 12, 8)[lod])
    profile("Stoffschirm", (0, 0, 1.332),
            [(.146, 0), (.150, .004), (.107, .261), (.104, .268),
             (.099, .268), (.101, .261), (.144, .004), (.143, 0)],
            "stoff", sides, hollow=True)
    profile("led_bulb", (0, 0, 1.368),
            [(.011, 0), (.017, .014), (.027, .031), (.029, .049),
             (.023, .066), (.010, .074)], "led_gelb", (20, 12, 8)[lod])
    if lod < 2:
        for x, y in ((.143, 0), (-.0715, .124), (-.0715, -.124)):
            tube("Schirmstrebe", [(x, y, 1.340), (x * .14, y * .14, 1.337)],
                 .002, "stahl", (8, 5)[lod])
        tube("Zugkette", [(0, .013, 1.348), (.020, .014, 1.331),
                        (.022, .014, 1.266), (.023, .014, 1.209)], .0013, "stahl", (8, 4)[lod])
        cylinder("Kettenknauf", (.023, .014, 1.205), .006, .016, "kunststoff_schwarz", 10)


def build():
    levels("floor_lamp", _detail)
