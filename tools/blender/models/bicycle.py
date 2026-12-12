"""Angelehntes Stadtfahrrad mit Diamantrahmen, Schutzblechen und Gepäckträger."""
from math import asin, cos, pi, radians, sin, tau
import bpy
from lib.geometry import empty, mesh
from lib.neu_wohnen import collect, levels, studio


def wheel(stage, frame, x, name):
    pivot = empty("spin_"+name+stage.suffix, (x, 0, .325), frame)
    pivot.rotation_euler.x = pi/2
    n = (40, 24, 8)[stage.lod]
    if stage.lod<2:
        tire = stage.turn("Ballonreifen", (0, 0, 0), [(.296, -.009), (.302, -.017), (.315, -.017), (.3266, -.006),
                   (.3266, .006), (.315, .017), (.302, .017), (.296, .009)], "gummi", n, True)
        rim = stage.turn("Felgenbett", (0, 0, 0), [(.299, -.011), (.301, .011), (.286, .008), (.286, -.008)], "alu", n, True)
        parts = [tire, rim]
    else:
        verts = [(r*cos(tau*i/n), r*sin(tau*i/n), z) for r, z in ((.326, -.01), (.326, .01), (.286, .01), (.286, -.01)) for i in range(n)]
        faces = [(r*n+i, r*n+(i+1)%n, ((r+1)%4)*n+(i+1)%n, ((r+1)%4)*n+i) for r in range(4) for i in range(n)]
        parts = [mesh("Bereifung", verts, faces, "gummi")]
    parts.append(stage.disc("Nabenkörper", (0, 0, 0), .021, .096, "edelstahl", sides=(16, 8, 4)[stage.lod]))
    for i in range((24, 12, 4)[stage.lod]):
        a = tau*i/(24, 12, 4)[stage.lod]
        parts.append(stage.rod("Drahtspeiche", (.018*cos(a+.58), .018*sin(a+.58), .032*(-1)**i),
                           (.287*cos(a), .287*sin(a), 0), .0017, "zink", sides=4))
    collect(parts, "Laufrad").parent = pivot


def detail(stage):
    frame = empty("Geneigtes Fahrrad", (0, -.04523126, .00236594), stage.root)
    frame.rotation_euler.x = radians(-8)
    wheel(stage, frame, .55, "front")
    wheel(stage, frame, -.55, "rear")
    before = set(bpy.context.scene.objects)
    crank = (-.135, 0, .3)
    saddle = (-.28, 0, .762)
    head = (.305, 0, .838)
    fork = (.38, 0, .657)
    blue = "lack_blau"
    for a, b, r in ((crank, saddle, .025), (saddle, head, .021), (crank, fork, .027), (head, fork, .028)):
        stage.rod("Rahmenrohr", a, b, r, blue)
    for side in (-1, 1):
        rear = (-.55, side*.052, .325)
        stage.rod("Sitzstrebe", saddle, rear, .011, blue)
        stage.rod("Kettenstrebe", (-.135, side*.03, .3), rear, .013, blue)
        stage.pipe("Gabelscheide", [(.378, side*.024, .668), (.426, side*.052, .491), (.55, side*.052, .325)], .013, blue)
    stage.rod("Sattelstütze", saddle, (-.324, 0, .897), .015, "chrom")
    seat = stage.pad("Satteldecke", (-.305, 0, .917), (.222, .15, .046), "leder_schwarz", .57)
    for vertex in seat.data.vertices:
        vertex.co.y *= 1-.6*max(0, vertex.co.x/.111)
    stage.rod("Vorbau", head, (.303, 0, .980), .017, "chrom")
    stage.pipe("Tourenlenker", [(.269, -.249, .994), (.322, -.143, 1.005), (.335, -.069, .979), (.303, 0, .98),
                          (.335, .069, .979), (.322, .143, 1.005), (.269, .249, .994)], .010, "chrom")
    for side in (-1, 1):
        grip_y = .265 if side == 1 else -.2615
        stage.rod("Lenkergriff", (.261, grip_y, .996), (.31, side*.161, 1.006), .017, "gummi")
    if stage.lod<2:
        for sign in (-1, 1):
            radius = .339 if sign == 1 else .3375
            pts = [(sign*.55+radius*cos(a), 0, .325+radius*sin(a)) for a in
                 [(.08 if sign>0 else .30)+j*(2.76 if sign>0 else 2.71)/(14, 8)[stage.lod] for j in range((14, 8)[stage.lod]+1)]]
            stage.pipe("Schutzblechrücken", pts, .008, "zink")
        stage.disc("Kettenrad", (-.135, -.059, .3), .084, .009, "edelstahl", (0, -1, 0))
        stage.disc("Ritzel", (-.55, -.059, .325), .047, .015, "stahl", (0, -1, 0))
        stage.pipe("Kette", [(-.55, -.068, .372), (-.138, -.068, .384), (-.072, -.068, .35), (-.051, -.068, .30),
                         (-.078, -.068, .238), (-.135, -.068, .216), (-.55, -.068, .278), (-.595, -.068, .325), (-.55, -.068, .372)], .0045, "gusseisen")
        for side in (-1, 1):
            stage.rod("Tretkurbel", (-.135, .084*side, .3), (-.135+.086*side, .084*side, .3+.106*side), .009, "chrom")
            stage.box("Blockpedal", (-.135+.086*side, .122*side, .3+.106*side), (.083, .084, .019), "gummi", .004)
            stage.pipe("Gepäckbügel", [(-.55, side*.05, .325), (-.694, side*.064, .711), (-.407, side*.064, .711), (-.32, side*.023, .765)], .005, "zink")
            stage.rod("Bremshebel", (.309, side*.164, 1.005), (.379, side*.223, .99), .006, "alu")
            stage.pipe("Bowdenzug", [(.361, side*.204, .991), (.425, side*.15, .936), (.419, side*.064, .831), (.38, side*.036, .673)], .003, "gummi")
        for x in (-.667, -.57, -.473):
            stage.rod("Trägersteg", (x, -.064, .71), (x, .064, .71), .004, "zink")
    parts = [o for o in bpy.context.scene.objects if o not in before]
    collect(parts, "Fahrradrahmen", (-.21, 0, .539), (0, -2*asin(.1526432186), 0)).parent = frame


def build():
    levels("bicycle", detail)


def preview(engine):
    studio("bicycle", engine, (.62, -1.7, .50))
