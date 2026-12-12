from lib import fasteners
from lib.neu_hardware import UP, card_base, fan, heatpack, levels, power_header, prism, shroud_rail


def detail(lod):
    card_base(lod, .270)
    heatpack(lod, .004, .244, 3)
    for side in (-1, 1):
        shroud_rail(-.129, .135, side, lod, "lack_rot")
    for x in (-.051, .067):
        fan("fan0" if x < 0 else "fan1", (x, 0, .033), .091, .011, UP, lod, bare_far=True, blades=9)
    if lod == 2:
        return
    for x, w in ((-.111, .030), (.008, .028), (.122, .026)):
        prism("Lüfterbrücke", (x, 0, .027), [(-w/2, -.045), (0, -.048), (w/2, -.038),
              (w/2, .040), (0, .047), (-w/2, .040)], .011, "blech_schwarz")
    power_header(.099, .043, .017, lod)
    if lod == 0:
        fasteners("Haubenbolzen", [(x, y, .037) for x in (-.108, .008, .125)
                  for y in (-.032, .032)], .003, "edelstahl")


def build():
    levels("gpu_dual", (.004, .001, .003), detail)
