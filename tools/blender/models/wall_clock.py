"""Analoge Küchenuhr mit Bakelitrand und applizierten Stundenstrichen."""
from math import cos, pi, sin, tau
from lib.geometry import empty
from lib.neu_wohnen import levels, relief, studio


def detail(stage):
    for name, y, r, depth, mat in (("Gehäuserücken", -.011, .15, .022, "lack_rot"), ("Zifferblatt", -.019, .14, .012, "papier")):
        stage.disc(name, (0, y, .15), r, depth, mat, (0, -1, 0))
    stage.hoop("Lünette", (0, -.024, .15), .15, .137, .018, "lack_rot", True)
    n = (60, 24, 12)[stage.lod]
    for i in range(n):
        a = tau*i/n
        major = i%(n//12) == 0
        r = .120 if major else .129
        tick = stage.box("Stundenindex", (sin(a)*r, -.0254, .15+cos(a)*r),
                   (.006 if major else .002, .0016, .021 if major else .005), "holz_dunkel", 0)
        tick.rotation_euler.y = a
    for name, y, length, width in (("hand_h", -.026, .078, .008), ("hand_m", -.030, .110, .004)):
        pivot = empty(name+stage.suffix, (0, y, .15), stage.root)
        blade = relief("Zeigerblatt", [(-width, 0, -.012), (width, 0, -.012), (width*.6, 0, length), (0, 0, length+.006), (-width*.6, 0, length)], "kunststoff_schwarz")
        blade.parent = pivot
    stage.disc("Messingstift", (0, -.032, .15), .009, .004, "messing", (0, -1, 0))
    stage.keep(stage.disc("Uhrglas", (0, -.035, .15), .137, .006, "glas", (0, -1, 0)))


def build():
    levels("wall_clock", detail, (0, 0, .15), (pi/2, 0, 0))


def preview(engine):
    import bpy
    # Gleiche Zeigerstellung wie bei der Platzierung im Spiel.
    bpy.data.objects["hand_h"].rotation_euler.y = -55*pi/180
    bpy.data.objects["hand_m"].rotation_euler.y = pi/3
    studio("wall_clock", engine, (-.16, -1, .1))
