from lib.hardware import build_levels
from lib.moebel_a import cushion, panel


def _sofa(lod):
    for x in (-.629, .629):
        for y in (-.337, .337):
            panel(lod, "Holzklotz", (x, y, .046), (.110, .112, .092))
    cushion("Polstersockel", (0, 0, .202), (1.450, .850, .246), lod, power=.25)
    if lod < 2:
        cushion("Rückenkasten", (0, .302, .461), (1.428, .225, .636), lod, power=.24)
    else:
        panel(lod, "Rückenkasten", (0, .302, .461), (1.428, .225, .636), "stoff")
    for x in (-.626, .626):
        cushion("Armlehnenpolster", (x, -.008, .387), (.248, .792, .437), lod, power=.33)
    for x, sag, turn in ((-.247, .026, -.018), (.247, .014, .016)):
        seat = cushion("Sitzkissen", (x, -.110, .366), (.481, .565, .177), lod,
                       power=.27, sag=sag)
        seat.rotation_euler.z = turn
        back = cushion("Rückenkissen", (x, .178, .579), (.485, .228, .431), lod, power=.37)
        back.rotation_euler.x = -.178


def build():
    build_levels("sofa", _sofa)
