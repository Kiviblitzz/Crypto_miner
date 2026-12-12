"""Stehautomaten-Kabinett mit Streifengrafik, CRT, Münztür und Kugelstick."""
from lib.geometry import mesh
from lib.neu_wohnen import levels, relief, studio


def detail(stage):
    stage.root.scale.y = .79
    contour = [(-.236, .015), (.28, .015), (.30, .13), (.30, 1.51), (.247, 1.70), (-.18, 1.70),
             (-.223, 1.641), (-.223, 1.493), (-.127, 1.421), (-.170, 1.075), (-.295, 1.009), (-.30, .92), (-.236, .865)]
    for sign in (-1, 1):
        vv = [(sign*x, y, z) for x in (.230, .249) for y, z in contour]
        n = len(contour)
        faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
        faces += [(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)]
        mesh("Lackierte Wange", vv, [f if sign>0 else tuple(reversed(f)) for f in faces], "lack_blau")
        if stage.lod < 2:
            for j, mat in enumerate(("lack_orange", "kunststoff_beige")):
                k = .035*j
                poly = [(.193, .24+k), (.193, .31+k), (-.140, .647+k), (-.14, .877+k), (-.196, .916+k), (-.196, .589+k)]
                relief("Flankenstreifen", [(sign*.2494, y, z) for y, z in poly][::sign], mat)
    stage.box("Sockelleiste", (0, .016, .039), (.471, .519, .078), "gummi")
    stage.box("Rückwand", (0, .269, .845), (.465, .04, 1.64), "blech_schwarz")
    stage.box("Kniefront", (0, -.214, .468), (.465, .037, .812), "lack_blau")
    stage.box("Marqueekasten", (0, .016, 1.59), (.464, .449, .209), "blech_schwarz", .008)
    stage.keep(stage.box("Lichtkasten", (0, -.213, 1.569), (.430, .011, .133), "led_gelb"), "led_marquee")
    if stage.lod < 2:
        for i in range(7):
            mark = stage.box("Marqueestrahl", ((i-3)*.046, -.22, 1.569), (.014, .001, .083-.011*abs(i-3)), "lack_orange", 0)
            mark.rotation_euler.y = -.45
    frame = stage.box("Monitorblende", (0, -.137, 1.27), (.461, .044, .42), "kunststoff_schwarz", .013)
    frame.rotation_euler.x = -.113
    screen = mesh(("screen", "Bildfläche_1", "Bildfläche_2")[stage.lod],
                [(-.179, 0, -.134), (.179, 0, -.134), (.179, 0, .134), (-.179, 0, .134)], [(0, 1, 2, 3)], "bildschirm", (0, -.162, 1.269))
    for loop, uv in zip(screen.data.uv_layers.active.uv, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop.vector = uv
    screen.rotation_euler.x = -.113
    stage.keep(screen)
    stage.box("Bedienpult", (0, -.201, .976), (.463, .187, .066), "lack_orange", .009)
    fascia = stage.box("Pultunterkante", (0, -.258, .912), (.461, .019, .092), "blech_schwarz", .004)
    fascia.rotation_euler.x = .60
    stage.disc("Staubschutz", (-.124, -.219, 1.011), .031, .006, "gummi")
    stage.disc("Stick", (-.124, -.219, 1.044), .006, .064, "chrom")
    stage.turn("Kugelknauf", (-.124, -.219, 1.081), [(.009, -.023), (.021, -.012), (.024, 0), (.020, .014), (.008, .023)], "kunststoff_rot")
    for i in range(6):
        stage.disc("Drucktaste", (.045+.049*(i%3), -.237+.058*(i//3)+.008*(i%3), 1.015), .018, .012,
               ("kunststoff_beige", "kunststoff_rot")[i//3], sides=(16, 10, 5)[stage.lod])
    stage.box("Münztür", (0, -.239, .608), (.208, .018, .245), "blech_schwarz", .008)
    if stage.lod < 2:
        for z, h in ((.656, .055), (.551, .036)):
            stage.box("Einwurfrahmen", (.031, -.251, z), (.047, .01, h), "edelstahl")
            stage.box("Einwurfschlitz", (.031, -.257, z), (.029, .003, h*.27), "gummi", 0)


def build():
    levels("arcade", detail)


def preview(engine):
    studio("arcade", engine, (-.68, -1, .31))
