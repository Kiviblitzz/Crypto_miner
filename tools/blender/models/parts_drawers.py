from lib import box, join, mesh
from lib.moebel_b import glass, levels
from lib.raum_b import panels


def detail(lod, stage):
    p = panels(lod)
    dark = "kunststoff_grau"
    p("Rückwand", (0, -.007, .2), (.568, .014, .374), "blech_schwarz")
    for x in (-.291, .291):
        p("Seitenwand", (x, -.073, .2), (.018, .146, .400), dark, .005)
    for z in (.010, .390):
        p("Rahmenabschluss", (0, -.073, z), (.568, .146, .020), dark, .004)
    for i in range(4):
        p("Bodenschiene", (0, -.076, .056 + .072 * (i + 1)), (.568, .143, .007), dark)
    for i in range(5):
        p("Führungsschiene", ((i - 2) * .094, -.076, .202), (.006, .143, .360), dark)

    panes = []
    for row in range(5):
        for col in range(6):
            x = (col - 2.5) * .094
            z = .059 + row * .072
            y = -.153 if (row, col) == (1, 1) else -.146
            if lod == 2:
                verts = [(x - .043, y, z - .026), (x + .043, y, z - .026),
                         (x + .043, y, z + .032), (x - .043, y, z + .032)]
                panes.append(glass(mesh("Schubladenfenster", verts, [(0, 1, 2, 3)], "glas")))
            else:
                panes.append(glass(p("Schubladenfront", (x, y, z + .002),
                                     (.086, .004, .060), "glas", .002)))
                if lod == 0:
                    for dx in (-.042, .042):
                        panes.append(glass(p("Durchsichtige Wange", (x + dx, y + .058, z - .012),
                                             (.004, .114, .033), "glas", .001)))
            p("Griffleiste", (x, y - .005, z - .012), (.070, .004, .012),
              "kunststoff_weiss", .001)
            if lod < 2 and (row + col) % 3:
                for i in range((3, 1)[lod]):
                    bit = box("Kleinteil", (x + (i - 1) * .016, y + .022 + .009 * i, z - .011),
                              (.025, .020, .015), ("stahl", "kupfer", "pcb_gruen")[col % 3], 0)
                    bit.rotation_euler.z = .24 * (i - 1)
    join(panes, "Schubladenglas").parent = stage


def build():
    levels("parts_drawers", detail)
