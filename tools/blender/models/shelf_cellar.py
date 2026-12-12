"""Verzinktes Steckregal mit geschlitzten Winkelprofilen und eingelegten Böden."""
from lib.neu_wohnen import levels, lined_sheet, studio


def angle(stage, x, y, side, back):
    # Gelochter Schenkel: die Zwischenräume bleiben tatsächlich offen.
    verts, faces = [], []
    rows = (24, 12, 1)[stage.lod]
    for j in range(rows):
        z = .012+j*1.78/rows
        h = 1.78/rows
        u = [0, .011, .020, .033]
        v = [0, .32*h, .66*h, h]
        k = len(verts)
        for dz in v:
            verts.extend((x-side*dx, y, z+dz) for dx in u)
        for r in range(3):
            for c in range(3):
                if (r, c) == (1, 1):
                    continue
                a = k+4*r+c
                faces.append((a, a+1, a+5, a+4))
    lined_sheet("Lochprofil", verts, faces, "zink", .0009)
    stage.box("Winkelschenkel", (x-side*.002, y-back*.018, .9), (.004, .036, 1.8), "zink", .0006)


def detail(stage):
    for side in (-1, 1):
        for back in (-1, 1):
            x, y = side*.50, back*.197
            angle(stage, x, y, side, back)
            stage.box("Fußkappe", (x-side*.018, y-back*.009, .01), (.036, .024, .02), "kunststoff_schwarz")
    for z in (.12, .519, .918, 1.317, 1.716):
        stage.box("Einlegeboden", (0, 0, z), (.973, .378, .014), "spanplatte")
        for y in (-.191, .191):
            stage.box("Längstraverse", (0, y, z-.015), (.984, .014, .042), "zink", .001)
        for x in (-.486, .486):
            stage.box("Quertraverse", (x, 0, z-.015), (.014, .372, .042), "zink", .001)
    for sign in (-1, 1):
        stage.rod("Kreuzverband", (sign*.48, .194, .17), (-sign*.48, .199, 1.70), .005, "zink", sides=4)
    if stage.lod<2:
        for x in (-.416, .416):
            stage.box("Fachmarke", (x, -.200, 1.302), (.08, .005, .024), "papier", 0)


def build():
    levels("shelf_cellar", detail, (-.477, -.177, .9))


def preview(engine):
    studio("shelf_cellar", engine, (-.88, -1.8, .5))
