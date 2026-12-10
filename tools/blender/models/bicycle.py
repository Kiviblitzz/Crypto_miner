from math import cos, radians, sin, tau

import bpy

from lib import cylinder, empty, join, ring, tube
from lib.moebel_a import rod
from lib.moebel_b import levels
from lib.raum_b import panels, pivot


def wheel(lod, frame, name, x):
    p = panels(lod)
    sides = (40, 24, 8)[lod]
    hub = pivot(frame, "spin_" + name, (x, 0, .325), (0, -1, 0))
    parts = [
        ring("Reifen", (0, 0, 0), .325, .299, .034, "gummi", sides),
        ring("Felge", (0, 0, 0), .305, .290, .021, "alu", sides),
        cylinder("Nabe", (0, 0, 0), .021, .100, "stahl", (16, 10, 4)[lod]),
    ]
    spokes = (24, 12, 4)[lod]
    for i in range(spokes):
        a = tau * i / spokes
        if lod < 2:
            parts.append(rod("Speiche", (.017 * cos(a + .34), .017 * sin(a + .34), (-1)**i * .035),
                             (.293 * cos(a), .293 * sin(a), 0), .0017, "stahl", (6, 4)[lod]))
        elif i < 2:
            spoke = p("Speichenpaar", (0, 0, 0), (.589, .005, .006), "stahl")
            spoke.rotation_euler.z = a
            parts.append(spoke)
    if lod < 2 and name == "rear":
        parts.append(cylinder("Ritzel", (0, 0, .045), .050, .013, "stahl", sides))
    for part in parts:
        part.parent = hub
    join(parts, "Laufrad")


def detail(lod, stage):
    p = panels(lod)
    lean = radians(8)
    frame = empty("Geneigtes Fahrrad", (0, -.325 * sin(lean), .017 * sin(lean)), stage)
    frame.rotation_euler.x = -lean
    wheel(lod, frame, "front", .550)
    wheel(lod, frame, "rear", -.550)
    before = set(bpy.context.scene.objects)
    blue, dark = "pcb_gruen", "kunststoff_schwarz"
    sides = (12, 8, 4)[lod]
    rear, front = (-.550, 0, .325), (.550, 0, .325)
    crank, seat, upper, crown = (-.135, 0, .302), (-.285, 0, .776), (.338, 0, .848), (.397, 0, .659)
    for label, a, b, r in (
        ("Sitzrohr", crank, seat, .021), ("Oberrohr", seat, upper, .018),
        ("Unterrohr", crank, crown, .024), ("Steuerrohr", upper, crown, .024),
        ("Sattelstütze", seat, (-.317, 0, .889), .013),
    ):
        rod(label, a, b, r, blue if label != "Sattelstütze" else "alu", sides)
    for side in (-1, 1):
        end_rear = (rear[0], side * .058, rear[2])
        end_front = (front[0], side * .051, front[2])
        rod("Kettenstrebe", (-.127, side * .038, .304), end_rear, .012, blue, sides)
        rod("Sitzstrebe", (-.285, side * .018, .741), end_rear, .009, blue, sides)
        tube("Gabelscheide", [(.393, side * .027, .670), (.458, side * .043, .457),
                             end_front], .010, blue, sides)
    p("Sattel", (-.321, 0, .912), (.223, .141, .034), dark, .016)
    p("Sattelnase", (-.187, 0, .911), (.106, .065, .030), dark, .013)
    rod("Lenkervorbau", upper, (.327, 0, .993), .016, "alu", sides)
    tube("Gebogener Lenker", [(.284, -.258, .994), (.327, -.180, 1.012),
                              (.350, -.090, .997), (.327, 0, .979),
                              (.350, .090, .997), (.327, .180, 1.012),
                              (.284, .258, .994)], .011, "alu", sides)
    for y in (-1, 1):
        rod("Lenkergriff", (.284, y * .265, .994), (.323, y * .166, 1.011),
            .017, "gummi", sides)
    if lod < 2:
        for i in (-1, 1):
            r = .337
            points = [(i * .55 + r * cos(a), 0, .325 + r * sin(a))
                      for a in [(.22 + j * 2.67 / (10, 6)[lod]) for j in range((10, 6)[lod] + 1)]]
            tube("Schutzblech", points, .018, "stahl", sides)
        cylinder("Kettenblatt", (-.135, -.058, .302), .080, .012, "stahl", sides, (0, -1, 0))
        rod("Kettenlauf", (-.545, -.056, .371), (-.135, -.058, .382), .006, dark, sides)
        rod("Kettenrücklauf", (-.545, -.056, .280), (-.135, -.058, .222), .006, dark, sides)
        for y, z in ((-.111, .409), (.111, .190)):
            rod("Tretkurbel", (-.135, y, .302), (-.178, y, z), .011, "stahl", sides)
            p("Pedal", (-.178, y * 1.39, z), (.065, .080, .015), dark)
        p("Heckreflektor", (-.683, -.003, .568), (.021, .049, .029), "kupfer", .004)
    if lod == 0:
        for side in (-1, 1):
            rod("Bremshebel", (.324, side * .181, 1.001), (.402, side * .234, .986),
                .005, "stahl", 6)
            tube("Bowdenzug", [(.384, side * .188, .985), (.428, side * .133, .923),
                               (.438, side * .057, .821), (.399, side * .028, .671)], .003, dark, 6)
        for x in (-.550, .550):
            for y in (-1, 1):
                rod("Schutzblechstrebe", (x, y * .056, .325), (x - .283, y * .010, .523),
                    .003, "alu", 6)
    parts = [obj for obj in bpy.context.scene.objects if obj not in before]
    join(parts, "Fahrradrahmen").parent = frame


def build():
    levels("bicycle", detail)
