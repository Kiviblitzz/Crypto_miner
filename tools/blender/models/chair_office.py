from functools import partial

from lib.geometry import cylinder
from lib.hardware import build_levels
from lib.moebel_a import beam, cushion, panel, rod


def _chair(lod):
    p = partial(panel, lod)
    dark = "kunststoff_schwarz"
    sides = (16, 10, 6)[lod]
    cylinder("Nabe", (0, 0, .097), .052, .063, dark, sides)
    for x, y in ((-.18, -.270), (.18, -.270), (-.267, .090), (.267, .090), (0, .270)):
        beam(lod, "Sternarm", (0, 0, .114), (x, y, .064), .043, .032, dark)
        p("Rollengabel", (x, y, .046), (.032, .034, .047), dark)
        for offset in ((-.021, .021) if lod < 2 else (0,)):
            cylinder("Rolle", (x + offset, y, .030), .030, .024 if lod < 2 else .057,
                     "gummi", sides, (1, 0, 0))
    for z, r, h, mat in ((.220, .031, .25, dark), (.382, .017, .102, "stahl")):
        cylinder("Gasfeder", (0, 0, z), r, h, mat, sides)
    p("Sitzträger", (0, .008, .425), (.430, .374, .052), dark)
    cushion("Sitzpolster", (0, -.015, .467), (.467, .444, .111), lod, sag=.016)
    beam(lod, "Lehnenträger", (0, .093, .408), (0, .216, .815), .08, .045, "stahl")
    shell = cushion("Lehnenschale", (0, .205, .846), (.443, .090, .509), lod, dark)
    shell.rotation_euler.x = -.105
    back = cushion("Rückenpolster", (0, .161, .845), (.415, .113, .494), lod)
    back.rotation_euler.x = -.105
    for x in (-.257, .257):
        beam(lod, "Armstütze", (x * .80, .108, .421), (x, .087, .663), .036, .037, dark)
        p("Armauflage", (x, -.020, .675), (.070, .253, .038), dark, .010)
    if lod < 2:
        rod("Sitzhebel", (.112, .013, .411), (.231, -.031, .396), .008, "stahl", sides)
        p("Hebelgriff", (.229, -.035, .396), (.066, .027, .019), dark, .004)


def build():
    build_levels("chair_office", _chair)
