from lib import cable, cylinder, mesh, slats
from lib.neu_hardware import BLACK, FRONT, block, cut_plate, levels, prism


def detail(lod):
    outline = [(-.143, -.090), (-.093, -.090), (0, -.026), (.093, -.090), (.143, -.090),
               (.127, -.069), (.039, .039), (.051, .078), (.036, .090), (-.036, .090),
               (-.051, .078), (-.039, .039), (-.127, -.069)]
    prism("Gabelständer", (0, 0, 0), outline, .016, "lack_grau")
    cut_plate("Gelenksäule", (0, .039, .096), (.048, .038, .169), .008, "blech_schwarz")
    cylinder("Neigelager", (0, .027, .169), .021, .096, "zink", (24, 12, 8)[lod], (1, 0, 0))
    cut_plate("Gelenkplatte", (0, .009, .202), (.108, .016, .096), .006, BLACK)
    cut_plate("LCD-Rücken", (0, -.032, .251), (.497, .039, .295), .006, "blech_schwarz")
    for x in (-.245, .245):
        block("Seitlicher Rahmen", (x, -.054, .253), (.010, .012, .294), BLACK, .001 if lod == 0 else 0)
    block("Kopfleiste", (0, -.054, .393), (.480, .012, .014), BLACK)
    block("Kinnleiste", (0, -.054, .118), (.480, .012, .025), BLACK)
    if lod < 2:
        cut_plate("Elektronikbuckel", (0, -.004, .224), (.305, .033, .171), .014, "kunststoff_grau")
        slats("Konvektion", (0, .0125, .282), (.004, .001, .031), BLACK, (26, 9)[lod], (.009, .026)[lod])
        for x in (.143, .159, .175, .191):
            block("OSD-Taste", (x, -.0595, .117), (.009, .002, .003), "kunststoff_grau", .0005)
        cylinder("Einschalter", (.218, -.060, .117), .004, .002, "zink", 12, FRONT)
        cable("Displayleitung", [(.092, .010, .164), (.092, .022, .143), (.039, .042, .113),
              (.019, .056, .076), (.019, .059, .030), (.045, .071, .007), (.113, .083, .004)],
              .0031, "gummi", bend=.009, sides=(8, 5)[lod])


def build():
    levels("monitor_lcd", (0, 0, .011), detail)
    screen = mesh("screen", [(-.238, 0, -.127), (.238, 0, -.127), (.238, 0, .127), (-.238, 0, .127)],
                  [(0, 1, 2, 3)], "bildschirm", (0, -.059, .258))
    for loop, uv in zip(screen.data.uv_layers.active.uv, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.vector = uv
