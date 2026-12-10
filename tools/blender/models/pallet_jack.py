from functools import partial

from lib import build_levels, cylinder, tube
from lib.moebel_a import panel, rod
from lib.raum_a import lack, radachse, schraube

GELB = "figur_helm"


def detail(lod):
    b = partial(panel, lod)
    n = (20, 12, 8)[lod]
    for x, seite in ((-.195, "l"), (.195, "r")):
        b("Gabelzinke", (x, -.242, .101), (.16, 1.067, .055), GELB, .012)
        b("Einlaufschräge", (x, -.766, .085), (.141, .068, .034), GELB, .014)
        for i, y in enumerate((-.654, -.548)):
            achse = radachse(f"load_{seite}{i}", (x, y, .041))
            cylinder("Lastrolle", (0, 0, 0), .041, .075, "kunststoff_grau", n).parent = achse
        if lod < 2:
            b("Gabelfalz", (x + .060, -.208, .068), (.019, .84, .034), GELB, .004)
            b("Gabelfalz", (x - .060, -.208, .068), (.019, .84, .034), GELB, .004)
    b("Gabelbrücke", (0, .294, .171), (.54, .225, .202), GELB, .024)
    b("Stoßkante", (0, .397, .13), (.493, .044, .064), "blech_schwarz", .008)
    for x, seite in ((-.107, "l"), (.107, "r")):
        achse = radachse("steer_" + seite, (x, .511, .093))
        cylinder("Lenkrad", (0, 0, 0), .093, .074, "gummi", n).parent = achse
        if lod < 2:
            cylinder("Lenkradnabe", (0, 0, .038), .043, .013, "alu", n).parent = achse
    cylinder("Drehschemel", (0, .5, .196), .137, .061, "blech_schwarz", n)
    cylinder("Hubpumpe", (0, .485, .293), .075, .19, "stahl", n)
    rod("Deichsel", (0, .501, .32), (0, .667, .998), .024, "blech_schwarz", n)
    tube("Griffbügel", [(-.022, .662, .99), (-.125, .686, 1.038), (-.164, .718, 1.139),
                       (-.146, .746, 1.18), (.146, .746, 1.18), (.164, .718, 1.139),
                       (.125, .686, 1.038), (.022, .662, .99)], .020, "gummi", (10, 8, 6)[lod])
    b("Griffsteg", (0, .670, 1.004), (.077, .042, .036), "blech_schwarz")
    if lod < 2:
        rod("Senkhebel", (.099, .707, 1.083), (.075, .721, 1.15), .012, "stahl", 8)
    if lod == 0:
        cylinder("Deichselbolzen", (0, .497, .321), .022, .144, "alu", 12, (1, 0, 0))
        for x in (-.212, .212):
            schraube("Schraubkopf der Traverse", (x, .311, .273), .011, (0, 0, 1))


def build():
    lack(GELB, 0xC89E39)
    build_levels("pallet_jack", detail)
