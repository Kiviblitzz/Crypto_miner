from functools import partial

from lib import build_levels, cylinder, empty, slats
from lib.moebel_a import panel
from lib.raum_a import fuellen, schraube


def tuer(lod, x, winkel):
    b = partial(panel, lod)
    scharnier = empty("Türscharnier", (x, -.207, 0))
    scharnier.rotation_euler.z = winkel
    richtung = 1 if x < 0 else -1
    mitte = richtung * .136
    teile = [b("Türblech", (mitte, 0, .936), (.272, .020, 1.694), "blech_weiss"),
             b("Griffmulde", (richtung * .238, -.012, .982), (.032, .007, .112), "blech_schwarz"),
             b("Ziehgriff", (richtung * .231, -.020, .980), (.011, .012, .071), "alu")]
    for z in (.30, 1.58):
        if lod == 2:
            teile.append(b("Lüftungsfeld", (mitte, -.011, z), (.146, .004, .069), "kunststoff_grau"))
        else:
            teile.extend(slats("Lüftungsschlitz", (mitte, -.011, z), (.142, .004, .009),
                                "blech_schwarz", (6, 4)[lod], (.013, .018)[lod], 2))
            if lod == 0:
                teile.extend(slats("Lüftungsprägung", (mitte, -.015, z + .004), (.145, .007, .006),
                                    "stahl", 6, .013, 2))
    if lod == 0:
        teile.append(b("Blanker Etikettenhalter", (mitte, -.015, 1.431),
                       (.074, .008, .032), "stahl", .002))
        teile.append(b("Etikettenfläche", (mitte, -.020, 1.431),
                       (.063, .004, .024), "kunststoff_weiss", .001))
        teile.append(schraube("Schließzylinder", (richtung * .236, -.019, 1.066), .008))
    fuellen(scharnier, teile, "Spindtür")
    if lod < 2:
        for z in (.23, 1.638):
            cylinder("Bandrolle", (x, -.219, z), .009, .063, "stahl", (10, 6)[lod])


def detail(lod):
    b = partial(panel, lod)
    b("Blechboden", (0, .002, .073), (.60, .476, .065), "blech_schwarz")
    b("Dachblech", (0, .002, 1.783), (.60, .476, .034), "blech_weiss")
    b("Rückwand", (0, .228, .921), (.59, .024, 1.698), "blech_schwarz")
    for x in (-.289, 0, .289):
        b("Seitenwand", (x, .007, .926), (.022, .455, 1.687), "stahl")
    for x in (-.255, .255):
        for y in (-.185, .185):
            b("Kunststofffuß", (x, y, .023), (.065, .064, .046), "gummi")
    if lod < 2:
        b("Hutablage", (.144, 0, 1.455), (.265, .423, .022), "blech_schwarz")
        b("Fachboden", (.144, 0, .322), (.265, .423, .022), "stahl")
    tuer(lod, -.278, 0)
    tuer(lod, .278, .22)


def build():
    build_levels("locker", detail)
