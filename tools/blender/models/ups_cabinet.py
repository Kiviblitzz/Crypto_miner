from functools import partial

from lib import build_levels, cylinder, slats
from lib.moebel_a import panel
from lib.moebel_b import face
from lib.raum_a import schraube


def detail(lod):
    b = partial(panel, lod)
    b("Stahlkorpus", (0, .022, .96), (.599, .852, 1.920), "blech_schwarz", .008)
    b("Montageblech", (0, -.413, 1.047), (.543, .032, 1.714), "stahl")
    b("Sockelblende", (0, -.417, .080), (.549, .035, .098), "blech_schwarz")
    b("Klappgriff-Mulde", (.237, -.435, 1.14), (.036, .012, .148), "kunststoff_schwarz")
    b("Klappgriff", (.237, -.442, 1.14), (.014, .014, .113), "alu")
    b("Bedienfeld", (-.058, -.432, 1.65), (.311, .022, .208), "kunststoff_schwarz")
    b("Displayrahmen", (-.086, -.444, 1.665), (.190, .009, .099), "kunststoff_grau")
    for z, h in ((.424, .357), (1.075, .520)):
        b("Lüftungsfeld", (-.02, -.432, z), (.450, .014, h), "blech_schwarz")
        slats("Lüftungslamelle", (-.02, -.440, z), (.415, .012, .009), "stahl",
              (int(h / .018), int(h / .038), 4)[lod], (.018, .038, h / 5)[lod], axis=2)
    b("Kabelhaube", (0, .159, 1.948), (.362, .262, .056), "blech_schwarz")
    for x in (-.096, 0, .096):
        cylinder("Kabeldurchführung", (x, .16, 1.976), .031, .048, "gummi", (16, 12, 6)[lod])
    if lod < 2:
        for x in (-.14, -.087, -.034):
            b("Funktionstaste", (x, -.449, 1.588), (.026, .007, .014), "kunststoff_grau", .002)
        for z in (.254, 1.833):
            b("Scharnier", (-.259, -.438, z), (.022, .019, .052), "blech_schwarz")
    if lod == 0:
        for x in (-.235, .195):
            for z in (.266, .582, .835, 1.313):
                schraube("Gitterschraube", (x, -.441, z), .004)


def build():
    build_levels("ups_cabinet", detail)
    face("screen", (-.086, -.450, 1.665), (.169, .077), "bildschirm", None)
    for name, z, mat in (("led_ok", 1.691, "led_gruen"), ("led_warn", 1.652, "led_gelb")):
        cylinder(name, (.049, -.449, z), .009, .008, mat, 12, (0, -1, 0))
