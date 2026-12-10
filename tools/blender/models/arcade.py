from lib.geometry import box, cylinder, mesh
from lib.moebel_b import face, levels, profile

BLACK = "blech_schwarz"
PLASTIC = "kunststoff_schwarz"


def _side(x, lod):
    # Seitenwange mit Kniekante, Bedienpult und überstehendem Kopf.
    contour = [(-.238, .016), (-.238, .875), (-.300, .918), (-.282, 1.012),
               (-.180, 1.071), (-.142, 1.400), (-.218, 1.498), (-.218, 1.649),
               (-.173, 1.700), (.226, 1.700), (.272, 1.656), (.300, 1.503), (.300, .016)]
    verts = [(x + side * .010, y, z) for side in (-1, 1) for y, z in contour]
    n = len(contour)
    faces = [tuple(range(n)), tuple(reversed(range(n, 2 * n)))]
    faces.extend((j, i, i + n, j + n) for i in range(n) for j in ((i + 1) % n,))
    mesh("Seitenwange", verts, faces, BLACK)
    if lod < 2:
        stripe = [(-.233, .915), (-.270, .943), (-.260, .999), (.234, .999),
                  (.234, .975), (-.205, .975), (-.224, .947), (-.185, .923)]
        side = -1 if x < 0 else 1
        points = [(x + side * .0106, y, z) for y, z in stripe]
        mesh("Zierstreifen", points, [tuple(range(len(points))) if side < 0
                                     else tuple(reversed(range(len(points))))], "pcb_gruen")


def _detail(lod, stage):
    edge = (.006, .003, 0)[lod]
    for x in (-.239, .239):
        _side(x, lod)
    stage.scale.y = .79
    box("Bodenschwelle", (0, .019, .025), (.482, .524, .050), PLASTIC, edge)
    box("Rückwand", (0, .285, .823), (.463, .029, 1.602), BLACK, edge)
    box("Front unter Pult", (0, -.216, .468), (.462, .041, .856), BLACK, edge)
    box("Unterer Tritt", (0, -.228, .089), (.462, .030, .096), "gummi", edge)
    box("Kopfdeckel", (0, .021, 1.681), (.467, .443, .038), BLACK, edge)
    box("Marquee-Rahmen", (0, -.189, 1.569), (.467, .043, .156), PLASTIC, edge)
    box("led_marquee", (0, -.213, 1.569), (.425, .006, .112), "led_gelb", edge)
    box("Lautsprecherblende", (0, -.138, 1.472), (.464, .100, .041), BLACK, edge)

    bezel = box("Röhrenrahmen", (0, -.141, 1.267), (.458, .039, .421), PLASTIC, edge)
    bezel.rotation_euler.x = -.113
    screen = face("screen" if lod == 0 else f"Bildfläche_{lod}", (0, -.162, 1.269),
                  (.348, .261), "bildschirm", stage)
    screen.rotation_euler.x = -.113
    control = box("Bedienpult", (0, -.202, .989), (.469, .183, .058), "pcb_gruen", edge)
    control.rotation_euler.x = .18
    cylinder("Joystickmanschette", (-.121, -.210, 1.016), .028, .009, "gummi", (18, 12, 8)[lod])
    cylinder("Joystickstange", (-.121, -.210, 1.043), .006, .054, "stahl", (12, 8, 6)[lod])
    profile("Joystickknauf", (-.121, -.210, 1.068),
            [(.012, -.018), (.019, -.010), (.021, 0), (.019, .011), (.010, .019)],
            "kupfer", (20, 12, 8)[lod])
    for i, (x, y) in enumerate(((.042, -.232), (.093, -.223), (.145, -.212),
                                 (.068, -.175), (.120, -.165), (.171, -.154))):
        z = 1.020 + .18 * (y + .202)
        cylinder("Spieltaste", (x, y, z), .017, .011,
                 ("kunststoff_weiss", "kunststoff_grau", "kupfer")[i % 3],
                 (16, 10, 6)[lod], (0, -.18, 1))
    if lod < 2:
        box("Münztür", (.047, -.240, .603), (.182, .015, .202), "stahl", edge)
        box("Münzeinwurf", (.083, -.250, .657), (.030, .008, .053), PLASTIC, edge)
        box("Münzausgabe", (.083, -.250, .558), (.048, .008, .035), PLASTIC, edge)
    if lod == 0:
        for x in (-.142, .142):
            for i in range(5):
                box("Lautsprecherschlitz", (x, -.190, 1.462 + i * .005),
                    (.074, .005, .002), "gummi", 0)
        for x in (.004, .080):
            cylinder("Starttaste", (x, -.144, 1.031), .009, .008, "kunststoff_grau", 10)


def build():
    levels("arcade", _detail)
