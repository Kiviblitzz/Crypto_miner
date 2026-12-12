"""Frontlader mit offenem Trommelausschnitt, Knebelblende und Ablaufschlauch."""
from math import cos, pi, sin, tau
from lib.geometry import empty, mesh
from lib.neu_wohnen import collect, levels, studio


def detail(stage):
    for x in (-.242, .242):
        for y in (-.201, .207):
            stage.disc("Stellfuß", (x, y, .019), .026, .038, "gummi", sides=(12, 8, 4)[stage.lod])
    for x in (-.289, .289):
        stage.box("Seitenblech", (x, .012, .422), (.022, .52, .78), "blech_weiss", .004)
    stage.box("Rückwand", (0, .258, .425), (.567, .021, .78), "zink", .003)
    stage.box("Arbeitsdeckel", (0, .011, .828), (.599, .554, .044), "kunststoff_weiss", .006)
    # Frontblech vom rechteckigen Rand bis zur ausgestanzten Türöffnung.
    n = (40, 24, 8)[stage.lod]
    verts = []
    for row in (0, 1):
        for i in range(n):
            a = tau*i/n
            x, z = cos(a), sin(a)
            if row:
                verts.append((.196*x, -.252, .442+.196*z))
            else:
                edge = max(abs(x), abs(z))
                verts.append((.298*x/edge, -.251, .442+(.369 if z>0 else .406)*z/edge))
    mesh("Frontprägung", verts, [(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)], "blech_weiss")
    stage.box("Bedienfeld", (0, -.254, .748), (.591, .035, .126), "kunststoff_weiss", .005)
    stage.box("Einspüllade", (-.181, -.277, .755), (.206, .013, .081), "blech_weiss")
    stage.box("Griffkehle", (-.181, -.285, .74), (.135, .007, .013), "kunststoff_grau")
    stage.disc("Programmwähler", (.010, -.278, .757), .039, .031, "edelstahl", (0, -1, 0))
    stage.box("Index", (.01, -.295, .777), (.004, .003, .016), "kunststoff_schwarz", 0)
    stage.box("Anzeigefenster", (.177, -.275, .764), (.139, .009, .038), "kunststoff_schwarz")
    for outer, inner, y, d, mat in ((.224, .178, -.265, .028, "gummi"), (.223, .178, -.282, .026, "kunststoff_weiss"), (.183, .168, -.290, .011, "chrom")):
        stage.hoop("Türkranz", (0, y, .442), outer, inner, d, mat, True)
    rotor = empty("spin_drum"+stage.suffix, (0, -.255, .442), stage.root)
    rotor.rotation_euler.x = pi/2
    pieces = [stage.turn("Trommelboden", (0, 0, .008), [(.148, -.038), (.165, -.027), (.167, .007)], "edelstahl")]
    for j in range(3):
        a = tau*j/3
        paddle = stage.box("Wäschemitnehmer", (.10*cos(a), .10*sin(a), .017), (.105, .024, .016), "edelstahl", .006)
        paddle.rotation_euler.z = a
        pieces.append(paddle)
    if not stage.lod:
        for i in range(24):
            a = tau*i/24
            pieces.append(stage.disc("Lochprägung", (.128*cos(a), .128*sin(a), .0154), .004, .0007, "gusseisen", sides=6))
    collect(pieces, "Trommel", (0, 0, .008)).parent = rotor
    pane = stage.turn("Bullauge", (0, -.287, .442), [(.158, -.017), (.173, -.004), (.175, .002), (.159, .008), (.124, .012)], "glas")
    pane.rotation_euler.x = pi/2
    stage.keep(pane)
    stage.pipe("Ablaufschlauch", [(.215, .274, .14), (.188, .284, .225), (.179, .286, .659), (.119, .286, .72), (.052, .286, .688), (.051, .28, .623)], .014, "gummi")
    if stage.lod < 2:
        stage.box("Griffstück", (.196, -.289, .447), (.032, .016, .079), "kunststoff_grau", .006)
        stage.box("Türscharnier", (-.209, -.271, .445), (.030, .032, .081), "kunststoff_weiss", .005)
        for x in (.131, .167, .203):
            stage.box("Optionstaste", (x, -.275, .719), (.025, .01, .012), "kunststoff_grau")
        stage.box("Pumpenklappe", (.198, -.255, .138), (.118, .008, .085), "kunststoff_weiss", .006)
        for i in range(10):
            a = (-.82+i*.18)*pi
            stage.disc("Programmpunkt", (.01+.051*sin(a), -.273, .757+.051*cos(a)), .002, .002, "kunststoff_grau", (0, -1, 0), 6)


def build():
    levels("washing_machine", detail, (0, .026, .408))


def preview(engine):
    studio("washing_machine", engine, (-.69, -1.4, .51))
