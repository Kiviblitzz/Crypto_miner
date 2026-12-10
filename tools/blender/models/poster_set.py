"""Drei gerahmte Drucke. Jedes Bild hat seinen eigenen Ursprung unten mittig."""

from math import cos, sin, tau
from random import Random

from lib.ausstattung_c import hof_farbmaterial, vorderansicht
from lib.moebel_b import levels
from models.hof_fassade import Hof


def flaeche(bild, y, punkte, farbe):
    orientierung = sum(x1*z2-x2*z1 for (x1,z1),(x2,z2) in
                       zip(punkte, punkte[1:]+punkte[:1]))
    kanten = tuple(range(len(punkte)))
    bild.teil([(x,y,z) for x,z in punkte], [kanten if orientierung > 0 else kanten[::-1]], farbe)


def bergsee(bild, lod):
    bild.schild(0, -.010, .077, .384, .546, 0xD5DDD8)
    flaeche(bild, -.0104, [(-.192,.312), (.192,.312), (.192,.437), (.132,.477),
                          (.076,.452), (.007,.536), (-.047,.474), (-.092,.518),
                          (-.131,.481), (-.192,.442)], 0x697C82)
    flaeche(bild, -.0108, [(-.192,.309), (.192,.309), (.192,.413), (.136,.395),
                          (.078,.437), (.013,.490), (-.049,.419), (-.107,.436),
                          (-.152,.375), (-.192,.391)], 0x51696E)
    flaeche(bild, -.0110, [(.013,.490), (.083,.432), (.037,.451), (.022,.440),
                          (.008,.459), (-.015,.449), (-.029,.443)], 0xE2DFD1)
    flaeche(bild, -.0107, [(-.132,.481), (-.092,.518), (-.048,.476), (-.079,.485),
                          (-.097,.477), (-.111,.487)], 0xE8E8DE)
    bild.schild(0, -.0112, .077, .384, .243, 0x668A89)
    flaeche(bild, -.0116, [(-.192,.320), (.192,.320), (.192,.277), (.101,.258),
                          (.05,.203), (-.005,.177), (-.063,.249), (-.13,.263),
                          (-.192,.240)], 0x809B95)
    flaeche(bild, -.0121, [(-.192,.077), (-.022,.077), (-.062,.121), (-.137,.139),
                          (-.168,.171), (-.192,.170)], 0x464F40)
    flaeche(bild, -.0122, [(.192,.316), (.192,.242), (.162,.244), (.124,.270),
                          (.073,.296), (.038,.299), (.072,.311)], 0x42594D)
    punkte = 14 if lod == 0 else 8
    flaeche(bild, -.0105, [( .111+.026*cos(i*tau/punkte), .555+.026*sin(i*tau/punkte))
                          for i in range(punkte)], 0xEBCEA3)
    rng = Random(188)
    for i in range((23,10,3)[lod]):
        x, z = rng.uniform(-.135,.145), rng.uniform(.099,.307)
        bild.schild(x, -.0119, z, rng.uniform(.011,.058), .0018, (0x98B0A4,0x597D7B,0xB8BDB0)[i%3])
    for i in range((11,6,2)[lod]):
        x, z = -.186+i*.0094, .150-i*.0043
        h = rng.uniform(.020,.056)
        flaeche(bild, -.0125, [(x-.008,z),(x+.008,z),(x+.001,z+h)], (0x344D41,0x526653)[i%2])


def platine(bild, lod):
    bild.schild(0, -.010, .077, .384, .546, 0x244D46)
    for i in range((19,11,6)[lod]):
        links = i % 2 == 0
        x = -.174 if links else .174
        k = i//2
        z = .173+k*.039
        ziel = (-1 if links else 1)*(.043 + k%3*.009)
        biegung = x*.63
        s = 1 if links else -1
        farbe = (0x97A679,0xC4A36D,0x5E8B73)[i%3]
        flaeche(bild, -.011, [(x,z-.002),(biegung,z-.002),(biegung+s*.034,z+s*.037-.002),
                             (ziel,z+s*.037-.002),(ziel,z+s*.037+.002),
                             (biegung+s*.034-.002*s,z+s*.037+.002),(biegung-.002*s,z+.002),
                             (x,z+.002)], farbe)
        bild.schild(x, -.0114, z-.005, .012, .010, farbe)
    for x, z, w, h in ((-.02,.278,.102,.127), (.099,.462,.067,.067), (-.094,.469,.056,.049),
                       (.067,.137,.060,.036), (-.061,.554,.080,.027)):
        bild.schild(x, -.0117, z-.009, w+.030, h+.018, 0x82A083)
        bild.schild(x, -.0120, z, w, h, 0x263936)
        bild.schild(x-.012, -.0123, z+h*.70, w*.34, .004, 0xB6B99E)
        for i in range((6,4,0)[lod]):
            bild.schild(x+w*(i/6-.42), -.0124, z-.010, .0035, .012, 0xDEC38C)
    if lod < 2:
        for i in range((12,6)[lod]):
            x = -.124+i*.021
            bild.schild(x, -.0115, .096, .009, .026, 0xA6AE83)


def spielfigur(bild, lod):
    bild.schild(0, -.010, .077, .384, .546, 0x303743)
    punkte = (32,20,12)[lod]
    flaeche(bild, -.0105, [(.139*cos(i*tau/punkte), .355+.158*sin(i*tau/punkte))
                          for i in range(punkte)], 0x945E53)
    for i in range((10,6,3)[lod]):
        bild.schild(0, -.0108, .203+i*.020, .29, .004, 0x303743)
    # Eigene Figur mit Raumhelm, Visier und angehobenem Arm.
    raster = (
        "....AAAA.....", "...ABBBBA....", "..ABBCCBBA...", "..ABCCCCCA...",
        "..ABCDDDCA...", "...ACCCCA.AA.", "....EEEE.ABBA", "...EFBFFEABA.",
        "..AEFFFEAABA.", ".ABEFFFEAA...", ".ABEEEEFA....", "..AAFAFAA....",
        "....AE.AE....", "...AEE.AEE...", "...AAA.AAA...",
    )
    palette = dict(A=0x202832, B=0x92A9A3, C=0x567D83, D=0xC8D6C1, E=0xCF965D, F=0xE7BB7A)
    for reihe, pixel in enumerate(raster):
        i = 0
        while i < len(pixel):
            zeichen = pixel[i]
            ende = i+1
            while ende < len(pixel) and pixel[ende] == zeichen:
                ende += 1
            if zeichen in palette:
                bild.schild((i+ende)*.012/2-.078, -.0113, .454-reihe*.015,
                            (ende-i)*.0121, .0151, palette[zeichen])
            i = ende
    bild.schild(0, -.0113, .137, .222, .008, 0x899793)
    for x, z in ((-.137,.514), (.132,.485), (.104,.558), (-.125,.191), (.142,.186))[:(5,3,1)[lod]]:
        bild.schild(x, -.0113, z, .022, .004, 0xD2AC73)
        bild.schild(x, -.0114, z-.008, .004, .020, 0xD2AC73)


def detail(lod, stage):
    for i, (motiv, rahmen) in enumerate(((bergsee,0x564437), (platine,0x353934), (spielfigur,0x494044))):
        bild = Hof()
        bild.mauer(0, .003, 0, .5, .022, .7, rahmen)
        bild.schild(0, -.0088, .026, .448, .648, 0xD8CFB9)
        for x in (-.237,.237):
            bild.mauer(x, -.011, 0, .026, .006, .7, rahmen)
        for z in (0,.675):
            bild.mauer(0, -.011, z, .448, .006, .025, rahmen)
        if lod < 2:
            for x in (-.223,.223):
                bild.schild(x, -.0141, .025, .003, .650, 0x6E6251)
            for z in (.023,.675):
                bild.schild(0, -.0141, z, .450, .003, 0x6E6251)
        if lod == 0:
            for x in (-.246,.246):
                bild.schild(x, -.0142, .007, .0014, .687, 0x837665)
            for z in (.007,.691):
                bild.schild(0, -.0142, z, .491, .0014, 0x837665)
        motiv(bild, lod)
        suffix = f"_lod{lod}" if lod else ""
        obj = bild.objekt("poster_" + "abc"[i] + suffix)
        obj.location = ((i-1)*.59, 0, 0)
        obj.parent = stage


def build():
    hof_farbmaterial()
    levels("poster_set", detail)


def preview(engine):
    vorderansicht("poster_set", engine, (-.09, -1, .12), .84, vertexfarben=True)
