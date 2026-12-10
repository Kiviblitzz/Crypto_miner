from functools import partial

from lib import build_levels, cylinder
from lib.moebel_a import panel, pull
from lib.moebel_b import glass
from lib.raum_a import lack, schraube, studiovorschau
from lib.sicherheitszeichen import warnspannung


def ziffer(b, x, y, z, kontur):
    for zeile, spalte, waagerecht in kontur:
        b("Anzeige-Segment", (x+spalte*.012, y, z+zeile*.009),
          (.018, .001, .003) if waagerecht else (.003, .001, .013),
          "figur_streifen", 0)


def detail(lod):
    b = partial(panel, lod)
    hell, dunkel = "blech_weiss", "blech_schwarz"
    b("Sockel", (0, .011, .048), (.762, .374, .096), dunkel, .008)
    b("Seitenteil", (-.389, .022, 1.042), (.022, .356, 1.916), hell, .005)
    b("Seitenteil", (.389, .022, 1.042), (.022, .356, 1.916), hell, .005)
    b("Rückwand", (0, .191, 1.04), (.76, .018, 1.907), hell)
    b("Abdeckung", (0, .020, 1.98), (.76, .35, .040), hell)
    b("Tür unten", (0, -.171, .423), (.784, .049, .662), hell, .007)
    b("Tür oben", (0, -.171, 1.834), (.784, .049, .259), hell, .007)
    for x in (-.331, .331):
        b("Türholm", (x, -.171, 1.231), (.122, .049, .954), hell, .006)
    if lod == 2:
        b("Dichtungsrahmen", (0, -.169, 1.232), (.558, .018, .965), dunkel, .003)
    if lod < 2:
        for x in (-.265, .265):
            b("Fensterdichtung", (x, -.187, 1.229), (.014, .012, .962), dunkel, .001)
        for z in (.756, 1.703):
            b("Fensterdichtung", (0, -.187, z), (.524, .012, .014), dunkel, .001)
        glass(b("Sichtfenster", (0, -.177, 1.229), (.521, .003, .935), "glas", 0))
    b("Montageblech", (0, .035, 1.23), (.59, .029, .981), "kunststoff_grau")
    for z in (.93, 1.108, 1.286):
        b("Hutschiene und Sicherungsreihe", (0, -.031 if lod < 2 else -.183, z),
          (.469, .077 if lod < 2 else .009, .083), "kunststoff_weiss", .004)
        if lod < 2:
            for i in range(10):
                x = (i-4.5)*.045
                b("Trennfuge", (x+.023, -.071, z), (.002, .002, .079), dunkel, 0)
                b("Sicherungshebel", (x, -.076, z+.004), (.027, .014, .025), dunkel, .002)
                if lod == 0:
                    b("Kreiskennung", (x, -.071, z-.026), (.028, .002, .011),
                      "kunststoff_grau", 0)
    front = -.097 if lod < 2 else -.193
    b("Messfeld", (0, front+.006, 1.543), (.459, .012, .148), dunkel)
    for x in (-.144, 0, .144):
        b("Digitalanzeige", (x, front-.002, 1.566), (.108, .004, .047), "figur_oberteil")
        if lod == 0:
            ziffer(b, x-.017, front-.0045, 1.566,
                   ((2, 0, True), (1, 1, False), (0, 0, True), (-1, -1, False), (-2, 0, True)))
            ziffer(b, x+.018, front-.0045, 1.566,
                   ((2, 0, True), (1, 1, False), (0, 0, True), (-1, 1, False), (-2, 0, True)))
        if lod < 2:
            b("Statusdiode", (x, front-.002, 1.513), (.013, .004, .009), "led_gruen")
            b("Kontrolltaste", (x+.030, front-.002, 1.513), (.014, .004, .013),
              "kunststoff_grau")
    if lod < 2:
        pull(lod, .331, -.176, 1.026, .126, True, dunkel)
        for z in (.34, 1.77):
            cylinder("Scharnierrolle", (-.386, -.178, z), .012, .087, "stahl", 10)
        for z in (.217, .245, .273, .301, .329):
            b("Auslassschlitz", (0, -.196, z), (.458, .002, .011), dunkel, 0)
    if lod == 0:
        for x in (-.348, .348):
            for z in (.146, 1.905):
                schraube("Türschraube", (x, -.197, z))
        b("Typenschild", (-.192, -.196, 1.864), (.223, .003, .041), "alu", 0)
        for i in range(3):
            b("Typenschildzeile", (-.192, -.198, 1.851+i*.012),
              (.175-i*.027, .001, .003), dunkel, 0)
    warnspannung(.012, -.196, .548, .125, lod)


def build():
    lack("figur_helm", 0xD9AA43)
    lack("figur_oberteil", 0x415157)
    lack("figur_streifen", 0x99C4AF)
    build_levels("pdu_cabinet", detail)


def preview(engine):
    studiovorschau("pdu_cabinet", engine, 1.15)
