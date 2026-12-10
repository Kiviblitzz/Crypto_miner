"""Kombi-Automat mit vier Warenreihen hinter der Glastür."""

from functools import partial
from math import cos, sin, tau

from lib import build_levels, material, mesh
from lib.ausstattung_c import vorderansicht
from lib.moebel_a import panel
from lib.moebel_b import glass, profile
from lib.raum_a import lack


def ware(b, lod):
    farben = ("figur_helm", "figur_oberteil", "karton", "figur_hose", "figur_weste")
    for reihe, z in enumerate((.586, .821, 1.055, 1.290)):
        b("Fachboden", (-.103, -.136, z), (.595, .445, .024), "stahl", .003)
        b("Preisschiene", (-.103, -.355, z-.009), (.596, .022, .027), "kunststoff_grau", .002)
        for i in range(5 if lod < 2 else 4):
            x = -.342+i*(.118 if lod < 2 else .153)
            farbe = farben[(i+2*reihe) % len(farben)]
            if reihe < 2 and lod < 2:
                n = (12, 8)[lod]
                profil = ([(.030,0), (.033,.007), (.033,.108), (.029,.116)]
                          if reihe == 1 or i % 2 == 0 else
                          [(.025,0), (.029,.013), (.029,.104), (.014,.131), (.013,.154)])
                profile("Getränkedose oder Flasche", (x, -.256, z+.012), profil, farbe, n)
                hoehe = profil[-1][1]
                profile("Deckel", (x, -.256, z+.011+hoehe), [(profil[-1][0],0),
                        (profil[-1][0],.005)], "alu", n)
            else:
                h = .109 + .018*((i+reihe) % 3)
                obj = b("Snackpackung", (x, -.252, z+.011+h/2), (.075, .047, h), farbe, .010)
                obj.rotation_euler.z = ((i+reihe) % 3-1)*.12
            if lod < 2:
                b("Etikett", (x, -.287, z+.065), (.043, .013, .041), "kunststoff_weiss", 0)
                b("Preisfeld", (x, -.368, z-.008), (.043, .003, .014), "kunststoff_weiss", 0)
            if lod == 0:
                # Die vordere Windung hält die erste Packung im Fach.
                punkte = [(x+r*cos(t*tau/10), -.336+t*.003, z+.060+r*sin(t*tau/10))
                           for t in range(15) for r in (.039,.045)]
                mesh("Förderspirale", punkte, [(j,j+2,j+3,j+1) for j in range(0,28,2)], "stahl")
                b("Fachteiler", (x+.055, -.081, z+.04), (.004, .335, .056), "kunststoff_grau", 0)


def detail(lod):
    b = partial(panel, lod)
    b("Rückwand", (0, .375, .946), (.90, .050, 1.758), "blech_schwarz", .006)
    for x in (-.421, .421):
        b("Seitenteil", (x, .003, .946), (.058, .784, 1.758), "blech_schwarz", .007)
    b("Deckel", (0, .003, 1.817), (.90, .794, .066), "blech_schwarz", .010)
    b("Unterbau", (0, .005, .266), (.89, .78, .440), "blech_schwarz", .008)
    b("Sockel", (0, .028, .038), (.825, .690, .076), "kunststoff_schwarz", .007)
    b("Äußerer Türsteg", (-.412, -.379, 1.077), (.047, .042, 1.249), "alu", .004)
    b("Bedienfeld", (.305, -.370, 1.131), (.228, .058, 1.374), "figur_hose", .006)
    for z in (.477, 1.686):
        b("Querprofil", (-.083, -.377, z), (.705, .046, .040), "figur_hose", .004)
    b("Kopfblende", (-.096, -.373, 1.668), (.636, .042, .227), "figur_hose", .003)
    b("led_warenauslage", (-.105, -.328, 1.543), (.587, .024, .014), "figur_streifen", .002)
    if lod < 2:
        b("Leuchtleiste innen", (-.386, -.349, 1.037), (.013, .021, .980), "figur_streifen", .002)
        b("Leuchtleiste innen", (.179, -.349, 1.037), (.013, .021, .980), "figur_streifen", .002)
    glass(b("Sicherheitsglas", (-.105, -.380, 1.024), (.625, .006, 1.066), "glas", 0))
    b("Ausgabemulde", (-.068, -.393, .273), (.588, .013, .251), "kunststoff_schwarz", .005)
    b("Ausgabeklappe", (-.068, -.397, .294), (.537, .006, .164), "kunststoff_grau", .002)
    b("Griffkante", (-.068, -.396, .211), (.506, .008, .016), "alu", .002)
    b("Displayrahmen", (.305, -.394, 1.460), (.147, .012, .073), "kunststoff_schwarz", .003)
    b("Display", (.305, -.398, 1.461), (.121, .004, .043), "bildschirm", .001)
    if lod < 2:
        b("Statuslicht", (.341, -.400, 1.461), (.031, .002, .005), "led_blau", 0)
    b("Münzeinwurf", (.305, -.396, 1.327), (.091, .008, .059), "alu", .002)
    b("Münzschlitz", (.303, -.398, 1.325), (.034, .004, .010), "gummi", .001)
    b("Rückgabefach", (.307, -.397, .821), (.087, .006, .057), "kunststoff_schwarz", .002)
    if lod < 2:
        for i in range(12):
            x, z = .305+(i % 3-1)*.034, 1.226-(i//3)*.035
            b("Taste", (x, -.398, z), (.025, .004, .022), "kunststoff_grau", .002)
            if lod == 0:
                b("Tastenmarke", (x, -.4005, z), (.007, .001, .009), "kunststoff_weiss", 0)
    else:
        b("Tastenfeld", (.305, -.396, 1.173), (.10, .008, .135), "kunststoff_grau", 0)
    if lod == 0:
        for i in range(9):
            b("Lüftungsschlitz", (.448, .235, .28+i*.025), (.004, .185, .012),
              "kunststoff_schwarz", .002)
        b("Typenschild", (.45, .111, 1.525), (.001, .12, .057), "kunststoff_grau", .001)
    ware(b, lod)


def build():
    for mat, farbe in (("figur_hose", 0x334E5A), ("figur_weste", 0xB4703D),
                       ("figur_streifen", 0xF3E9CF), ("figur_helm", 0xA99153),
                       ("figur_oberteil", 0x874947)):
        lack(mat, farbe)
    # Warmweißes Leuchtprofil aus dem Material der bestehenden Leuchtschilder.
    shader = material("figur_streifen").node_tree.nodes.get("Principled BSDF")
    shader.inputs["Emission Color"].default_value = (.86, .82, .67, 1)
    shader.inputs["Emission Strength"].default_value = 1.65
    status = material("led_blau")
    shader = status.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Emission Color"].default_value = status.diffuse_color
    shader.inputs["Emission Strength"].default_value = 1.6
    build_levels("vending_machine", detail)


def preview(engine):
    vorderansicht("vending_machine", engine, (-.34, -1, .23), 1.10)
