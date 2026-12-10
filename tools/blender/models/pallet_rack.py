from functools import partial

from lib import build_levels
from lib.moebel_a import beam, panel
from lib.raum_a import lack, studiovorschau

BLAU = "figur_oberteil"
ORANGE = "figur_weste"
FOLIE = "figur_streifen"


def palette(lod, x, z, breite, hoehe):
    b = partial(panel, lod)
    if lod == 2:
        b("Palettenholz", (x, 0, z+.063), (breite, .93, .126), "holz")
    else:
        for i in (-1, 0, 1):
            b("Kufe", (x+i*(breite*.39), 0, z+.017), (.10, .93, .034), "holz", 0)
        for i in (-1, 0, 1):
            b("Querholz", (x, i*.379, z+.064), (breite, .11, .070), "holz", 0)
        for i in (-2, -1, 0, 1, 2):
            b("Deckbrett", (x+i*breite*.189, 0, z+.113), (breite*.159, .93, .028), "holz", .002)
    b("Folienhaube", (x, 0, z+.127+hoehe/2), (breite-.07, .76, hoehe), FOLIE, .029)
    if lod < 2:
        for i in range(1, 5 if lod == 0 else 3):
            h = i*hoehe*(.19 if lod == 0 else .30)
            band = b("Überlappende Wicklung", (x, 0, z+.127+h),
                     (breite-.056, .771, .019), "kunststoff_weiss", 0)
            band.rotation_euler.y = .022 * (-1)**i
        b("Versandetikett", (x-.126, -.389, z+.127+hoehe*.69), (.113, .003, .082),
          "kunststoff_weiss", 0)
        if lod == 0:
            for i, dicke in enumerate((.003, .006, .002, .004, .003, .007)):
                b("Strichcode", (x-.166+i*.012, -.391, z+.11+hoehe*.69),
                  (dicke, .001, .026), "blech_schwarz", 0)


def detail(lod):
    b = partial(panel, lod)
    for x in (-1.30, 1.30):
        for y in (-.495, .495):
            b("Lochständer", (x, y, 2.25), (.10, .087, 4.5), BLAU, .006)
            b("Fußplatte", (x, y, .009), (.10, .110, .018), "stahl")
            if lod == 0 and y < 0:
                for i in range(36):
                    b("Stanzloch", (x, -.539, .15+i*.119), (.019, .002, .035),
                      "blech_schwarz", 0)
        for z in ((.42, 1.70, 2.99, 4.28) if lod < 2 else (.42, 2.35, 4.28)):
            b("Waagerechter Verbinder", (x, 0, z), (.050, .970, .048), BLAU)
        enden = ((.42, 1.70), (2.99, 1.70), (2.99, 4.28)) if lod < 2 else ((.42, 2.35), (4.28, 2.35))
        for unten, oben in enden:
            beam(lod, "Diagonale Aussteifung", (x, -.475, unten), (x, .475, oben),
                 .041, .043, BLAU)
    for ebene, z in enumerate((.34, 1.66, 2.98)):
        for y in (-.474, .474):
            b("Kastentraverse", (0, y, z), (2.53, .067, .13), ORANGE, .006)
        if lod < 2:
            for x in (-1.247, 1.247):
                b("Einhängebügel", (x, -.525, z), (.084, .023, .204), ORANGE)
            b("Fachkennzeichnung", (-.94, -.509, z), (.137, .003, .043),
              "kunststoff_weiss", 0)
        for seite in (-1, 1):
            x = seite * .62
            palette(lod, x, z+.065, 1.08 if seite < 0 else 1.14,
                    (.86, .96, .74)[ebene] + seite*.066)


def build():
    lack(BLAU, 0x385F86)
    lack(ORANGE, 0xCF702C)
    lack(FOLIE, 0x8B8E83)
    build_levels("pallet_rack", detail)


def preview(engine):
    studiovorschau("pallet_rack", engine, 1.28)
