from math import cos, pi, sin, tau

from lib import cable, cylinder, lathe, tube
from lib.neu_hardware import BLACK, FRONT, block, cut_plate, levels, socket_cup


def detail(lod):
    for x in (-.139, .139):
        cut_plate("Gummischuh", (x, 0, .011), (.022, .20, .022), .005, "gummi")
        cable("Rohrständer", [(x, -.078, .014), (x, -.066, .028), (x, .069, .037),
              (x*.74, .070, .103), (x*.59, .070, .282), (x*.50, .063, .335)],
              .0075, "zink", bend=.017 if lod < 2 else 0, sides=(10, 6, 4)[lod])
    block("Bügelgriff", (0, .063, .337), (.158, .035, .026), BLACK, .007 if lod < 2 else 0)
    z = .161
    block("Achstraverse", (0, .072, z), (.218, .014, .026), "zink", .003 if lod == 0 else 0)
    cylinder("Trommelachse", (0, .065, z), .018, .032, "stahl", (16, 12, 8)[lod], FRONT)
    n = (40, 24, 10)[lod]
    cylinder("Wickelkern", (0, 0, z), .102, .108, BLACK, n, (0, 1, 0))
    for sign in (-1, 1):
        outline = [(.052, -.007), (.111, -.002), (.130, -.006), (.138, -.003), (.138, .004),
                 (.131, .009), (.112, .007), (.081, .005), (.045, .010)]
        flange = lathe("Trommelteller", (0, sign*.057, z), outline if lod < 2 else
                     [(.13, -.004), (.138, .004), (.072, .009)], "lack_orange", n)
        flange.rotation_euler.x = -sign*pi/2
    if lod < 2:
        turns, steps = (12, 25) if lod == 0 else (7, 14)
        spiral = [(.108*cos(tau*i/steps), -.048+.096*i/(steps*turns),
                 z+.108*sin(tau*i/steps)) for i in range(steps*turns+1)]
        tube("Mantelleitung", spiral, .0045 if lod == 0 else .0067, "gummi", 6 if lod == 0 else 4)
    cylinder("Verteiler", (0, -.071, z), .087, .015, BLACK, n, FRONT)
    for x, dz in ((-.037, .025), (.037, .025), (0, -.039)):
        socket_cup(lod, (x, -.087, z+dz), .024, FRONT)
    cylinder("Thermoschutz", (0, -.081, z+.058), .007, .008, "kunststoff_rot", 12, FRONT)
    cylinder("Kurbelzapfen", (.083, -.078, z+.076), .006, .026, "zink", 10, FRONT)
    cylinder("Drehgriff", (.083, -.088, z+.076), .011, .024, BLACK, (16, 10, 6)[lod], FRONT)
    if lod == 0:
        for i in range(8):
            block("Griffrippe", (-.043+i*.012, .063, .348), (.003, .026, .004), "gummi", .001)


def build():
    levels("extension_reel", (-.139, 0, .011), detail)
