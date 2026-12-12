"""Schreibtischstuhl mit Doppellaufrollen, Gaslift und zwei Stoffschalen."""
from math import cos, sin, tau
from lib.neu_wohnen import levels, plank


def detail(stage):
    for i in range(5):
        a = tau*i/5
        x, y = .253*cos(a), .253*sin(a)
        plank(stage, "Fußausleger", (.025*cos(a), .025*sin(a), .123), (x, y, .067), .040, .033, "lack_grau")
        for offset in (-.013, .013) if stage.lod < 2 else (0,):
            stage.disc("Laufrolle", (x-offset*sin(a), y+offset*cos(a), .030), .030, .018,
                   "gummi", (-sin(a), cos(a), 0), (16, 10, 6)[stage.lod])
        if stage.lod < 2:
            stage.disc("Rollenzapfen", (x, y, .056), .011, .036, "stahl")
    stage.turn("Gasfeder", (0, 0, 0), [(.04, .082), (.041, .114), (.028, .145), (.028, .287), (.017, .292), (.017, .407)], "stahl")
    stage.box("Wippmechanik", (0, .015, .409), (.233, .214, .046), "kunststoff_schwarz", .008)
    stage.pad("Sitz", (0, -.045, .464), (.503, .510, .107), "stoff_blau", .37, .012)
    stage.box("Rückenbügel", (0, .215, .65), (.080, .047, .473), "kunststoff_schwarz", .016)
    back = stage.pad("Rückenlehne", (0, .241, .877), (.462, .104, .470), "stoff_blau", .48, .014)
    back.rotation_euler.x = -.064
    for side in (-1, 1):
        stage.pipe("Armstütze", [(side*.205, .119, .436), (side*.267, .116, .474), (side*.272, .097, .634)], .014, "lack_grau")
        stage.box("Armpolster", (side*.272, -.004, .643), (.056, .241, .035), "kunststoff_schwarz", .015)
    if stage.lod < 2:
        stage.rod("Verstellhebel", (.078, .06, .403), (.202, -.054, .383), .005, "stahl")
        stage.pad("Griffstück", (.211, -.059, .382), (.069, .034, .02), "kunststoff_schwarz")
    if not stage.lod:
        for z in (.80, .84, .88):
            stage.pipe("Quernaht", [(-.17, .193, z), (-.08, .188, z-.004), (0, .188, z-.005), (.17, .193, z)], .0018, "stoff")


def build():
    levels("chair_office", detail, (0, 0, .097))
