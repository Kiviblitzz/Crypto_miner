from functools import partial
from math import cos, sin, tau

from lib import build_levels, cylinder
from lib.moebel_a import panel
from lib.moebel_b import profile
from lib.raum_a import lack, schraube, studiovorschau
from lib.sicherheitszeichen import warnspannung, zeichen

GRUEN = "figur_oberteil"
ROT = "figur_weste"
BLAUSCHILD = "figur_streifen"
WEISS = "kunststoff_weiss"

KREUZ = [((-.16, -.5), (.16, -.5), (.16, -.16), (.5, -.16), (.5, .16), (.16, .16),
          (.16, .5), (-.16, .5), (-.16, .16), (-.5, .16), (-.5, -.16), (-.16, -.16))]


def augensymbol(x, z):
    wege = [
        ((-.45, -.05), (-.27, .065), (0, .11), (.27, .065), (.45, -.05),
         (.32, -.05), (.22, -.004), (0, .047), (-.22, -.004), (-.32, -.05)),
        ((-.45, -.05), (-.27, -.19), (0, -.244), (.27, -.19), (.45, -.05),
         (.32, -.05), (.22, -.133), (0, -.17), (-.22, -.133), (-.32, -.05)),
        ((-.08, -.06), (0, .025), (.08, -.06), (0, -.155)),
    ]
    for dx in (-.21, 0, .21):
        wege.append(((dx, .22), (dx+.050, .29), (dx, .35), (dx-.050, .29)))
    zeichen("Augenduschen-Symbol", x, -.006, z, .131, wege)


def detail(lod):
    b = partial(panel, lod)
    b("Pulverbeschichtete Wandtafel", (0, .076, .45), (1.2, .028, .9), "blech_weiss", .007)
    b("Kopfleiste", (0, .056, .793), (1.166, .012, .169), GRUEN, .004)
    b("Trennleiste", (0, .053, .596), (1.12, .014, .021), "alu")
    b("Erste-Hilfe-Kasten", (-.294, -.007, .349), (.45, .139, .322), GRUEN, .018)
    b("Deckelfalz", (-.294, -.080, .348), (.411, .011, .278), GRUEN, .009)
    b("Tragegriff", (-.294, .005, .526), (.174, .036, .020), "gummi")
    if lod < 2:
        for x in (-.352, -.236):
            b("Griffstütze", (x, .005, .508), (.018, .035, .031), "gummi")
            b("Deckelverschluss", (x, -.077, .444), (.039, .026, .035), "kunststoff_schwarz")
    zeichen("Erste-Hilfe-Kreuz", -.294, -.086, .347, .134, KREUZ)
    zeichen("Kreuz in Kopfleiste", -.472, .048, .793, .094, KREUZ)
    b("Augenduschenhalter", (.270, .031, .333), (.467, .066, .418), BLAUSCHILD, .010)
    b("Augenduschen-Schild", (.269, -.002, .484), (.281, .004, .103), GRUEN)
    augensymbol(.269, .483)
    for x in (.161, .377):
        b("Flaschenaufnahme", (x, -.015, .179), (.157, .139, .087), BLAUSCHILD, .014)
        if lod < 2:
            n = 20 if lod == 0 else 10
            profile("Augenspülflasche", (x, -.018, .213),
                    [(.042, 0), (.048, .010), (.048, .149), (.036, .171), (.022, .177)],
                    WEISS, n)
            cylinder("Spülkopf", (x, -.018, .403), .036, .034, GRUEN, n)
            cylinder("Sicherungsband", (x, -.018, .390), .027, .011, ROT, n)
        else:
            cylinder("Augenspülflasche", (x, -.018, .307), .048, .188, WEISS, 6)
        b("Flaschenetikett", (x, -.065, .285), (.066, .007, .068), BLAUSCHILD)
    warnspannung(.465, .047, .787, .124, lod)
    if lod < 2:
        b("Hinweisfeld", (-.175, .048, .795), (.292, .004, .092), WEISS, 0)
        for i, breite in enumerate((.210, .157, .185)):
            b("Hinweiszeile", (-.198, .045, .768+i*.022), (breite, .003, .006), GRUEN, 0)
        radius = .045
        zeichen("Gebotszeichen", .242, .048, .788, 1,
                [tuple((radius*cos(i*tau/16), radius*sin(i*tau/16)) for i in range(16))],
                BLAUSCHILD)
        zeichen("Schutzbrille", .242, .047, .788, .069, [
            ((-.5, .15), (.5, .15), (.36, -.16), (.15, -.20), (.02, -.08),
             (-.02, -.08), (-.15, -.20), (-.36, -.16)),
        ])
    if lod == 0:
        for x in (-.561, .561):
            for z in (.039, .611, .857):
                schraube("Tafelbefestigung", (x, .058 if z < .70 else .047, z), .008)
        for x in (.161, .377):
            for j in range(3):
                b("Etikettendruck", (x, -.069, .266+j*.017),
                  (.037, .001, .004), WEISS, 0)


def build():
    lack(GRUEN, 0x35725B)
    lack(ROT, 0xB5523D)
    lack(BLAUSCHILD, 0x567385)
    lack("figur_helm", 0xE2B442)
    build_levels("safety_board", detail)


def preview(engine):
    studiovorschau("safety_board", engine, 1.10)
