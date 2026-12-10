from functools import partial

from lib import build_levels, cylinder, mesh, ring
from lib.moebel_a import beam, panel
from lib.moebel_b import profile
from lib.raum_a import lack, schraube, studiovorschau

GELB = "figur_helm"
DUNKEL = "blech_schwarz"


def zinke(x):
    # Die Zinke liegt waagerecht. Die Unterseite steigt zur Spitze an.
    profil = [(-1.20, .068), (-.46, .030), (-.36, .030), (-.36, .255),
              (-.42, .255), (-.46, .087), (-1.20, .082)]
    n = len(profil)
    vertices = [(x + dx, y, z) for dx in (-.052, .052) for y, z in profil]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    faces += [(i, (i+1) % n, (i+1) % n + n, i+n) for i in range(n)]
    mesh("Geschmiedete Zinke", vertices, faces, "stahl")


def detail(lod):
    b = partial(panel, lod)
    n = (24, 14, 8)[lod]
    b("Unterzug", (0, .33, .24), (.94, 1.52, .26), DUNKEL, .026)
    b("Batterie und Gegengewicht", (0, .805, .48), (.98, .79, .53), GELB, .072)
    b("Haube", (0, .652, .768), (.92, .74, .082), GELB, .026)
    b("Trittwanne", (0, .095, .475), (.91, .54, .061), DUNKEL)
    b("Armaturenträger", (0, -.205, .80), (.88, .22, .45), GELB, .018)
    b("Armaturenbrett", (0, -.194, 1.028), (.84, .202, .06), DUNKEL, .013)
    b("Sitzkissen", (0, .452, .94), (.43, .40, .12), "gummi", .043)
    r = b("Rückenlehne", (0, .641, 1.116), (.41, .105, .31), "gummi", .038)
    r.rotation_euler.x = -.13
    b("Schutzdach", (0, .289, 2.071), (1.01, .96, .058), DUNKEL, .017)
    b("Masttraverse", (0, -.364, 1.857), (.60, .12, .09), DUNKEL)
    b("Gabelträger", (0, -.439, .274), (.65, .072, .165), DUNKEL)
    for s in (-1, 1):
        x = s * .437
        beam(lod, "Vorderer Dachpfosten", (x, -.176, 1.02), (x, -.137, 2.053), .056, .064, DUNKEL)
        beam(lod, "Hinterer Dachpfosten", (x, .86, .65), (x, .674, 2.054), .069, .075, DUNKEL)
        b("Mastschiene", (s*.273, -.36, 1.018), (.083, .136, 1.777), DUNKEL, .008)
        zinke(s*.235)
        for y, radius, width in ((-.188, .244, .175), (.828, .173, .139)):
            mitte = s*(.55-width/2)
            if lod == 0:
                tyre = profile("Vollgummireifen", (mitte, y, radius),
                               [(radius*.91, -width/2), (radius, -width*.38),
                                (radius, width*.38), (radius*.91, width/2)], "gummi", n)
                tyre.rotation_euler.y = 1.57079632679
            else:
                cylinder("Vollgummireifen", (mitte, y, radius), radius, width, "gummi", n, (1, 0, 0))
            if lod < 2:
                cylinder("Stahlfelge", (s*.544, y, radius), radius*.56, .010, "stahl", n, (1, 0, 0))
                cylinder("Radnabe", (s*.549, y, radius), radius*.24, .002, DUNKEL, n, (1, 0, 0))
        if lod < 2:
            b("Einstieg", (s*.432, .127, .343), (.207, .284, .056), "stahl", .008)
            b("Innere Hubschiene", (s*.216, -.365, 1.13), (.043, .101, 1.46), "stahl", .004)
            b("Rückstrahler", (s*.343, 1.199, .594), (.101, .002, .042), "led_rot", .001)
        if lod == 0:
            for z in (.38, .44, .50, .56, .62):
                b("Batterieentlüftung", (s*.490, .771, z), (.003, .225, .015), DUNKEL, 0)
            for x in (s*.146, s*.246):
                schraube("Schraube am Gabelträger", (x, -.478, .296), .012)
    if lod < 2:
        cylinder("Hubzylinder", (0, -.319, .623), .046, .82, DUNKEL, n)
        cylinder("Kolbenstange", (0, -.319, 1.245), .024, .58, "stahl", n)
        lenkrad = ring("Lenkrad", (-.15, -.104, 1.124), .151, .126, .022, "gummi", n)
        lenkrad.rotation_euler.x = .33
        b("Lenkradspeiche", (-.15, -.104, 1.124), (.265, .03, .019), DUNKEL)
        b("Anzeige", (.147, -.188, 1.06), (.125, .093, .008), "figur_oberteil")
        cylinder("Bedienhebel", (.282, -.079, 1.083), .011, .154, "stahl", 8)
        cylinder("Hebelknauf", (.282, -.079, 1.158), .024, .032, "gummi", 8)
    if lod == 0:
        b("Warnleuchte mit Sockel", (.342, .59, 2.014), (.106, .089, .035), "led_gelb", .008)
        b("Typenschild", (-.491, .832, .693), (.003, .144, .032), "kunststoff_weiss", 0)


def build():
    lack(GELB, 0xD6A53B)
    lack("figur_oberteil", 0x526561)
    build_levels("forklift", detail)


def preview(engine):
    studiovorschau("forklift", engine, 1.13)
