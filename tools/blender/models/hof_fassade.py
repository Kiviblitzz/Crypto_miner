"""Hinterhof in Metern. Die Straße und der Baum liegen vor der Fassade (-Y)."""

from math import cos, sin, tau
from random import Random

import bpy
from mathutils import Vector

from lib import material, mesh
from lib.export import ROOT

NAME = "hof_fassade"
NACHTFENSTER = {(0, 0): .62, (0, 1): .90, (0, 2): .72, (1, 2): .52}


def linear(rgb):
    return tuple(v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4
                 for v in ((rgb >> shift & 255)/255 for shift in (16, 8, 0)))


class Hof:
    def __init__(self):
        self.punkte, self.flaechen, self.farben = [], [], []
        self.glatt, self.leuchtflaechen = [], {}

    def teil(self, punkte, flaechen, farbe, *, glatt=False):
        start = len(self.punkte)
        self.punkte.extend(punkte)
        self.flaechen.extend(tuple(start+i for i in flaeche) for flaeche in flaechen)
        self.glatt.extend([glatt]*len(flaechen))
        rgb = linear(farbe)
        self.farben.extend([(*rgb, 1)]*len(punkte))

    def mauer(self, x, y, z, breite, tiefe, hoehe, farbe, *, sichtseite=True):
        wand = [(3, 2, 1, 0), (4, 5, 6, 7), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
        if sichtseite:
            wand.append((0, 1, 5, 4))
        self.teil([(x+i*breite/2, y+j*tiefe/2, z+k*hoehe)
                   for k in (0, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                  wand, farbe)

    def schild(self, x, y, z, breite, hoehe, farbe, *, licht=None):
        if licht:
            self.leuchtflaechen[len(self.flaechen)] = [(.25 + .5 * wert, .55) for wert in licht]
        self.teil([(x+i*breite/2, y, z+j*hoehe)
                   for i, j in ((-1, 0), (1, 0), (1, 1), (-1, 1))], [(0, 1, 2, 3)], farbe)

    def lichtwand(self, start):
        # Unterer Bereich der Nachtmaske in house.js.
        for i in range(start, len(self.flaechen)):
            self.leuchtflaechen[i] = [((x+6)/9.44, .45*(z-.905)/2.75)
                                      for x, _, z in (self.punkte[j] for j in self.flaechen[i])]

    def rohr(self, start, ende, radius, duenn, seiten, farbe):
        a, b = Vector(start), Vector(ende)
        achse = (b-a).normalized()
        quer = achse.orthogonal().normalized()
        hoch = achse.cross(quer)
        punkte = [p+r*(cos(i*tau/seiten)*quer+sin(i*tau/seiten)*hoch)
                  for p, r in ((a, radius), (b, duenn)) for i in range(seiten)]
        flaechen = [(i, (i+1)%seiten, (i+1)%seiten+seiten, i+seiten) for i in range(seiten)]
        flaechen.append(tuple(range(seiten, 2*seiten)))
        self.teil(punkte, flaechen, farbe)
        self.glatt[-seiten-1:-1] = [True]*seiten

    def krone(self, x, y, z, breite, tiefe, hoehe, seiten, farbe, rng):
        punkte = [(x-.15*breite, y, z-hoehe)]
        for ring, radius in ((-.45, .81), (.26, 1), (.74, .61)):
            for i in range(seiten):
                winkel = tau*(i+ring*.34)/seiten
                r = radius*rng.uniform(.81, 1.16)
                punkte.append((x+breite*r*cos(winkel), y+tiefe*r*sin(winkel),
                               z+hoehe*(ring+rng.uniform(-.17, .17))))
        punkte.append((x+.08*breite, y, z+hoehe))
        flaechen = [(0, 1+(i+1)%seiten, 1+i) for i in range(seiten)]
        for ring in range(2):
            for i in range(seiten):
                a, b = 1+ring*seiten+i, 1+ring*seiten+(i+1)%seiten
                flaechen.extend(((a, b, b+seiten), (a, b+seiten, a+seiten)))
        flaechen.extend((1+2*seiten+i, 1+2*seiten+(i+1)%seiten, len(punkte)-1)
                        for i in range(seiten))
        self.teil(punkte, flaechen, farbe, glatt=True)
        for i, (_, _, h) in enumerate(punkte):
            licht = (.65+.29*(h-z+hoehe)/hoehe)*rng.uniform(.88, 1.1)
            self.farben[-len(punkte)+i] = tuple(c*licht for c in linear(farbe)) + (1,)

    def objekt(self, name):
        obj = mesh(name, self.punkte, self.flaechen, "blech_weiss")
        farben = obj.data.color_attributes.new(name="Hoffarben", type="BYTE_COLOR", domain="POINT")
        farben.data.foreach_set("color", [v for farbe in self.farben for v in farbe])
        obj.data.polygons.foreach_set("use_smooth", self.glatt)
        if self.leuchtflaechen:
            maske = obj.data.uv_layers.new(name="Nachtmaske", do_init=False)
            for flaeche in obj.data.polygons:
                uv = self.leuchtflaechen.get(flaeche.index)
                for i, loop in enumerate(flaeche.loop_indices):
                    maske.uv[loop].vector = uv[i] if uv else (.25, .55)
        return obj


def putz(hof, x, y, z, w, h, farbe, spalten, zeilen):
    rng = Random(z)
    punkte = [(x + w*i/spalten, y, z + h*j/zeilen)
              for j in range(zeilen+1) for i in range(spalten+1)]
    schritt = spalten+1
    flaechen = [(a, a+1, a+1+schritt, a+schritt)
                for j in range(zeilen) for a in range(j*schritt, j*schritt+spalten)]
    hof.teil(punkte, flaechen, farbe)
    grundfarbe = linear(farbe)
    for i, (_, _, hoehe) in enumerate(punkte):
        patina = (.86 + .15*(hoehe-z)/h)*rng.uniform(.88, 1.09)
        hof.farben[-len(punkte)+i] = tuple(c*patina for c in grundfarbe) + (1,)


def fenster(hof, x, z, stock, nummer, lod):
    hell = (0xB7ABA0, 0xC9BCAF, 0xC1B5A9)[(nummer+stock) % 3]
    if lod == 0:
        punkte = [(x+i*w/2, y, z+h+j*hoehe)
                  for y, h, w, hoehe in ((.462, -.085, 1.29, 1.70), (.554, 0, 1.12, 1.48))
                  for i, j in ((-1, 0), (1, 0), (1, 1), (-1, 1))]
        for i, farbe in enumerate((0x9E968B, hell, 0x988D81, hell)):
            j = (i+1) % 4
            hof.teil([punkte[k] for k in (i, j, j+4, i+4)], [(0, 1, 2, 3)], farbe)
    else:
        hof.schild(x, .572, z-.085, 1.29, 1.70, hell)
    hof.schild(x, .561, z, 1.12, 1.48, 0x878079)
    hof.schild(x, .546, z+.049, 1.010, 1.37, 0xDED9CB)
    farbe = (0x525D61, 0x555E65, 0x796C59, 0x515555, 0x657077)[(stock*3+nummer) % 5]
    staerke = NACHTFENSTER.get((stock, nummer))
    licht = tuple(staerke*k for k in (.42, .64, 1, .70)) if staerke else None
    hof.schild(x, .537, z+.107, .907, 1.25, farbe, licht=licht)
    hof.schild(x, .531, z+.134, .048, 1.254, 0xD4D0C2)
    if lod < 2:
        hof.mauer(x, .467, z-.083, 1.33, .244, .084, 0xA39A8B)
        hof.schild(x, .530, z+.996, .923, .039, 0xD4D0C2)
        if (stock+nummer) % 3 == 1:
            hof.schild(x+.245, .534, z+.896, .390, .442 if lod == 0 else .30, 0xA39A86)
    elif staerke:
        hof.schild(x, .530, z+.996, .923, .039, 0xD4D0C2)
    else:
        hof.schild(x, .522, z-.082, 1.33, .082, 0xA39A8B)
    if lod == 0:
        hof.schild(x-.234, .535, z+1.062, .36, .238, 0x687579 if nummer % 2 else 0x7A847F)
        hof.schild(x, .525, z+.285, .915, .045, 0xB3AEA1)


def balkon(hof, lod):
    x, z = 2.24, 3.775
    hof.mauer(x, .043, z, 1.81, 1.11, .131, 0xA39684)
    hof.mauer(x, -.478, z+.13, 1.76, .073, .082, 0x626568)
    hof.mauer(x, -.484, z+1.026, 1.80, .060, .055, 0x545754)
    for dx in (-.869, .869):
        hof.mauer(x+dx, .021, z+1.026, .057, 1.03, .055, 0x545754)
        for y in ((-.484, -.034, .481) if lod == 0 else (-.484, .481)):
            hof.mauer(x+dx, y, z+.15, .043, .048, .91, 0x626568)
    for i in range(-4, 5, 1 if lod == 0 else 2 if lod == 1 else 5):
        hof.mauer(x+i*.188, -.481, z+.19, .028, .03, .865, 0x646965)
    if lod < 2:
        for dx in ((-.74, .74) if lod == 0 else (.74,)):
            hof.mauer(x+dx, .313, z-.282, .112, .45, .29, 0x89857E)
    if lod == 0:
        for i in (-1, 0, 1):
            hof.mauer(x+i*.304, -.368, z+.131, .17, .153, .132, 0x905D45)
            hof.krone(x+i*.304, -.365, z+.31, .15, .115, .14, 5, 0x65794A, Random(311+i))


def baum(hof, lod):
    n = (8, 6, 5)[lod]
    start_punkte = len(hof.punkte)
    punkte = [(-3.49, -.92, .075), (-3.56, -.92, 1.27), (-3.42, -.91, 2.50),
              (-3.28, -.87, 3.64), (-3.38, -.85, 4.77)]
    radien = (.143, .112, .089, .057, .018)
    for i in range(len(punkte)-1):
        hof.rohr(punkte[i], punkte[i+1], radien[i], radien[i+1], n, 0x6E5746)
    for i, ende in ((1, (-4.12, -.82, 3.13)), (2, (-4.56, -.81, 3.89)),
                    (2, (-2.86, -.88, 3.72)), (3, (-2.28, -.83, 4.31)),
                    (3, (-3.70, -.84, 5.29))):
        if lod < 2 or i != 3:
            hof.rohr(punkte[i], ende, radien[i]*.54, .012, n, 0x75614D)
    kronen = [
        (-3.62, 4.34, .82, .98, 0x587149), (-2.85, 4.53, .88, .88, 0x65794C),
        (-4.37, 3.96, .72, .62, 0x5E7047), (-3.73, 4.99, .66, .72, 0x748050),
        (-2.30, 4.22, .58, .62, 0x737F51), (-3.97, 3.38, .52, .47, 0x516747),
        (-3.20, 5.06, .55, .50, 0x758650), (-4.55, 4.48, .62, .51, 0x657C54),
        (-2.74, 3.97, .44, .45, 0x526847), (-3.25, 4.10, .50, .47, 0x536945),
    ]
    for i, (x, z, breite, hoehe, farbe) in enumerate(kronen[:(10, 6, 2)[lod]]):
        hof.krone(x, -.87+(i % 3)*.10, z, breite*.87, .27, hoehe, (7, 7, 5)[lod],
                  farbe, Random(261+i))
    for i in range(start_punkte, len(hof.punkte)):
        x, y, z = hof.punkte[i]
        hof.punkte[i] = (x-.93, y, z)


def laterne(hof, lod):
    x = -1.60
    if lod == 0:
        hof.mauer(x, .488, 2.954, .14, .16, .15, 0x46433D)
    else:
        hof.schild(x, .405, 2.954, .14, .15, 0x46433D)
    hof.mauer(x, .361, 2.92, .32, .29, .075, 0x3B3B36)
    hof.mauer(x, .361, 2.53, .24, .24, .064, 0x3B3B36)
    hof.leuchtflaechen[len(hof.flaechen)] = [(.5, .9)] * 4
    hof.schild(x, .242, 2.594, .218, .326, 0xA89670)
    for k in (-1, 1):
        hof.schild(x+k*.114, .239, 2.58, .022, .35, 0x3B3B36)
    if lod == 0:
        hof.schild(x, .238, 2.58, .019, .35, 0x454239)


def hofszene(lod):
    hof = Hof()
    hof.mauer(0, 0, 0, 12, 2.6, .075, 0x88847A)
    for z, h, farbe in ((.075, .83, 0xA39987), (.905, 2.75, 0xC3AC97),
                        (3.655, 2.62, 0xCDB69C), (6.275, 2.60, 0xD4BEA1)):
        hof.mauer(-1.28, .938, z, 9.44, .724, h, farbe, sichtseite=lod != 0)
        start = len(hof.flaechen) - (lod != 0)
        if lod == 0:
            putz(hof, -6, .576, z, 9.44, h, farbe, 10, 2 if z < .9 else 3)
        if z == .905:
            hof.lichtwand(start)
    hof.mauer(4.72, .813, .075, 2.56, .974, 8.92, 0xA99180)
    hof.mauer(-1.28, .891, 8.872, 9.44, .817, .128, 0xA59586)
    hof.schild(4.72, .323, .086, 2.54, .72, 0x8C8175)
    hof.schild(4.65, .322, 6.42, 2.38, .21, 0xAF9683)
    for z in (3.659, 6.278):
        hof.schild(-1.28, .568, z-.046, 9.44, .084, 0xB39D89)
    if lod < 2:
        hof.mauer(-1.28, .514, .811, 9.44, .129, .111, 0xB6A995)
        for i in range(7):
            h = .905+i*1.107
            hof.schild(-5.914, .570, h, .167, .991, 0xBAA794)
            hof.schild(3.361, .570, h, .115, .991, 0xB39A85)
        rng = Random(860)
        for i in range(12 if lod == 0 else 6):
            x = rng.uniform(3.57, 5.77)
            z = rng.uniform(.98, 7.79)
            for reihe in range(2 if lod == 0 else 1):
                hof.schild(x+reihe*.056, .321, z+reihe*.090, rng.uniform(.11, .34), .066,
                           (0xA17D6A, 0xAE8B73, 0xA68576)[i % 3])
        for x in (-5.53, -4.85, -4.17, .53, 1.21, 1.89, 2.57):
            hof.schild(x, .576, .232, .57, .365, 0x978C7D)
    for stock, z in enumerate((1.45, 4.01, 6.60)):
        for nummer, x in enumerate((-4.64, -2.35, -.05, 2.24)):
            fenster(hof, x, z, stock, nummer, lod)
    hof.schild(-2.39, .567, .076, .87, .78, 0x636260)
    if lod < 2:
        hof.schild(-2.39, .555, .118, .61, .63, 0x77716A)
    if lod < 2:
        hof.schild(-2.39, .553, .500, .47, .146, 0x57595A)
    balkon(hof, lod)
    rohr = [(3.10, .52, 8.92), (3.10, .469, 8.60), (3.10, .469, 1.25),
            (3.16, .416, 1.08), (3.16, .416, .23)]
    for a, b in zip(rohr, rohr[1:]):
        hof.rohr(a, b, .067, .067, (10, 7, 4)[lod], 0x737573)
    laterne(hof, lod)
    baum(hof, lod)
    return hof


def build():
    nodes = material("blech_weiss").node_tree
    farben = nodes.nodes.new("ShaderNodeVertexColor")
    farben.layer_name = "Hoffarben"
    shader = nodes.nodes.get("Principled BSDF")
    shader.inputs["Metallic"].default_value = 0
    shader.inputs["Roughness"].default_value = .88
    nodes.links.new(farben.outputs["Color"], shader.inputs["Base Color"])
    for lod, suffix in enumerate(("", "_lod1", "_lod2")):
        hofszene(lod).objekt(NAME + suffix)


def preview(engine):
    scene = bpy.context.scene
    for obj in scene.objects:
        obj.hide_render = obj.name.endswith(("_lod1", "_lod2"))
    for name, energy, einfall, farbe in (
        ("Nachmittagssonne", 2.1, (-5, -8, 9), (1, .86, .72)),
        ("Himmelslicht", .80, (3, -5, 7), (.79, .88, 1)),
    ):
        lampe = bpy.data.lights.new(name, "SUN")
        lampe.energy, lampe.angle, lampe.color = energy, .20, farbe
        licht = bpy.data.objects.new(name, lampe)
        licht.rotation_euler = (-Vector(einfall)).to_track_quat("-Z", "Y").to_euler()
        scene.collection.objects.link(licht)
    scene.world = bpy.data.worlds.new("Hofhimmel")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (.20, .25, .31, 1)
    kamera = bpy.data.objects.new("Kamera", bpy.data.cameras.new("Kamera"))
    scene.collection.objects.link(kamera)
    scene.camera = kamera
    kamera.location = (1.7, -22, 6.3)
    kamera.rotation_euler = (Vector((0, .34, 4.49))-kamera.location).to_track_quat("-Z", "Y").to_euler()
    kamera.data.type = "ORTHO"
    kamera.data.ortho_scale = 13.8
    scene.render.engine = engine
    scene.display.shading.color_type = "VERTEX"
    scene.display.shading.show_cavity = True
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 840
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(ROOT / "docs/img/umbau/modelle" / (NAME + ".png"))
    bpy.ops.render.render(write_still=True)
