from lib.geometry import box, slats, tube
from lib.hardware import build_levels, fan
from lib.technik_a import panel


def _cooler(lod):
    def part(name, at, size, material="alu"):
        panel(lod, name, at, size, material)

    part("Kontaktplatte", (0, .012, .004), (.048, .052, .008), "kupfer")
    part("Montagejoch", (0, .012, .011), (.087, .017, .008), "stahl")
    part("Wärmeverteiler", (0, .012, .013), (.052, .053, .012))
    part("Lamellenkern", (0, .013, .097), (.093, .045, .107))
    part("Abdeckplatte", (0, .013, .155), (.120, .054, .006), "blech_schwarz")
    if lod < 2:
        slats("Kühllamelle", (0, .013, .097), (.118, .054, .0013),
              "alu", (34, 15)[lod], (.0032, .0074)[lod], axis=2)
        for x in (-.042, -.025, .025, .042):
            # Jede U-förmige Leitung geht von der Front durch den CPU-Block nach hinten.
            tube("Heatpipe", [(x, -.003, .156), (x, -.003, .057),
                 (x * .55, -.003, .034), (x * .38, .002, .018),
                 (x * .38, .016, .018), (x * .38, .027, .024),
                 (x * .55, .033, .035), (x, .033, .057), (x, .033, .160)],
                 .003, "kupfer", (10, 6)[lod])
        for side in (-1, 1):
            x = side * .058
            tube("Lüfterbügel", [(x, -.035, .050), (x, -.016, .060),
                 (x, .020, .068), (x, .020, .116), (x, -.016, .125),
                 (x, -.035, .135)], .00135, "stahl", 6)
    else:
        for x in (-.037, .037):
            box("Heatpipe-Fuß", (x, .014, .032), (.006, .037, .032), "kupfer", 0)
    fan("fan", (0, -.0256, .092), .12, .026, (0, -1, 0), lod, frame=True)


def build():
    build_levels("cpu_cooler", _cooler)
