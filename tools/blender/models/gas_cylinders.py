from functools import partial

from lib import build_levels, cylinder, tube
from lib.moebel_a import panel, rod
from lib.moebel_b import profile
from lib.raum_a import lack, schraube, studiovorschau

ROT = "figur_weste"


def detail(lod):
    b = partial(panel, lod)
    n = (24, 16, 6)[lod]
    for x in (-.47, .47):
        b("Wandschiene", (x, .156, .795), (.06, .038, 1.59), "stahl")
        b("Fußkonsole", (x, .008, .041), (.06, .334, .082), "stahl")
    b("Unterer Querträger", (0, .068, .059), (.94, .178, .052), "stahl")
    for z in (.52, 1.09):
        b("Wandtraverse", (0, .146, z), (.95, .045, .087), "stahl")
    for x in (-.328, 0, .328):
        at = (x, -.014, 0)
        profil = [(.107, .076), (.134, .096), (.140, .139), (.140, 1.243),
                  (.129, 1.322), (.089, 1.377), (.036, 1.409)]
        if lod < 2:
            cylinder("Standring", (x, -.014, .078), .121, .059, "blech_schwarz", n)
        else:
            profil = [(.121, .054), (.140, .139), (.140, 1.243), (.036, 1.409)]
        profile("Löschgasflasche", at, profil, ROT, n)
        for z in (.52, 1.09) if lod < 2 else (.52,):
            cylinder("Halteband", (x, -.014, z), .143, .040, "stahl", n)
            if lod == 0:
                b("Bandverschluss", (x + .057, -.149, z), (.055, .029, .054), "alu")
        cylinder("Flaschenventil", (x, -.014, 1.445), .035, .078, "gold", n)
        tube("Hochdruckschlauch", [(x, -.014, 1.476), (x, -.014, 1.539), (x, .033, 1.588),
                                  (x, .095, 1.61)], .015, "gummi", (10, 8, 4)[lod])
        if lod < 2:
            cylinder("Ventilspindel", (x, -.036, 1.462), .024, .053, "stahl", 8, (0, -1, 0))
            b("Prüfkarte", (x, -.156, .945), (.093, .003, .13), "kunststoff_weiss", .001)
        if lod == 0:
            schraube("Schraube am Band", (x + .066, -.165, 1.09))
            cylinder("Manometerring", (x + .047, -.075, 1.459), .023, .017, "stahl", n, (0, -1, 0))
            cylinder("Manometerblatt", (x + .047, -.084, 1.459), .018, .003,
                     "kunststoff_weiss", n, (0, -1, 0))
    rod("Sammelrohr", (-.458, .087, 1.61), (.474, .087, 1.61), .034, "stahl", n)
    cylinder("Anschlussstutzen", (.431, .087, 1.65), .031, .099, "stahl", n)
    if lod < 2:
        for x in (-.463, .462):
            cylinder("Rohrverschraubung", (x, .087, 1.61), .047, .035, "gold", 8, (1, 0, 0))


def build():
    lack(ROT, 0x963731)
    build_levels("gas_cylinders", detail)


def preview(engine):
    studiovorschau("gas_cylinders", engine, 1.10)
