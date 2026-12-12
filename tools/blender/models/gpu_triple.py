from lib.neu_hardware import UP, block, card_base, fan, heatpack, levels, power_header, prism, shroud_rail


def detail(lod):
    card_base(lod, .300)
    heatpack(lod, .002, .276, 2)
    for sign in (-1, 1):
        shroud_rail(-.145, .150, sign, lod, "zink")
    for i, x in enumerate((-.089, .004, .097)):
        fan(f"f{i}", (x, 0, .033), .091, .011, UP, lod, blades=7, bare_far=True)
    if lod == 2:
        return
    for x in (-.138, -.0425, .0505, .145):
        block("Querjoch", (x, 0, .032), (.010, .091, .012), "lack_grau")
        for side in (-1, 1):
            shape = [(-.009, .042), (-.005, .020), (.008, .041), (.002, .048)]
            prism("Facettenspange", (x if abs(x) < .1 else x*.93, 0, .0374),
                  shape if side > 0 else [(u, -v) for u, v in reversed(shape)], .002, "zink")
    power_header(.093, .042, .017, lod)


def build():
    levels("gpu_triple", (.002, 0, .003), detail)
