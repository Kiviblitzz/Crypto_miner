"""Flache Gewerbehofkulisse. Die Fenster- und Torseite liegt vor dem Modell (-Y)."""

from random import Random

import bpy
from mathutils import Vector

from lib.ausstattung_c import hof_farbmaterial
from lib.export import ROOT
from models.hof_fassade import Hof, linear


NAME = "gewerbe_panorama"


def halle(hof, lod):
    hof.mauer(-2.70, 1.68, .055, 13.0, 1.34, 5.85, 0x7F8B8D)
    farbe = linear(0x7F8B8D)
    hof.farben[-8:-4] = [tuple(c*.82 for c in farbe) + (1,)]*4
    hof.mauer(-2.70, 1.675, .055, 13.0, 1.35, .76, 0x9E9B8F)
    # Attika und Dachkante reichen über den Sockelbau hinaus.
    hof.mauer(-2.70, 1.65, 5.81, 13.13, 1.40, .335, 0x414E55)
    hof.mauer(-2.70, 1.65, 6.14, 13.16, 1.40, .093, 0x727D7F)
    hof.mauer(-2.73, 1.76, 6.223, 12.96, 1.17, .087, 0x565E60)
    if lod < 2:
        # Flanken der Trapezrippen fangen das seitliche Sonnenlicht.
        n = (59, 29)[lod]
        for i in range(n):
            x = -9.14+i*12.88/n
            profil = [(x,1.007),(x+.030,.951),(x+.089,.951),(x+.127,1.007)]
            farbe = (0x899496, 0x849194, 0x8B9696)[i % 3]
            hof.teil([(a,y,z) for z in (.816,5.812) for a,y in profil],
                     [(j,j+1,j+5,j+4) for j in range(3)], farbe)
            hof.farben[-4:] = [tuple(c*.72 for c in linear(farbe)) + (1,)]*4
        hof.schild(-2.7, .946, .783, 13.00, .057, 0x6C7779)

    for x, w in ((-6.70,2.92),(-2.99,2.92),(.21,1.11)):
        hof.schild(x, .929, .061, w+.16, (3.53 if w > 2 else 2.26), 0x566367)
        hof.schild(x, .921, .095, w, (3.43 if w > 2 else 2.15), 0xA3ACA9 if x < -5 else 0x778783)
        if w > 2:
            for z in (.32,.85,1.38,1.91,2.44,2.97) if lod == 0 else (.84,1.91,2.97):
                hof.schild(x, .918, z, w, .025, 0x65746F)
            for dx in (-.87,0,.87) if lod < 2 else (0,):
                hof.schild(x+dx, .914, 2.62, .68, .32, 0x52646B)
                if lod == 0:
                    hof.schild(x+dx, .912, 2.786, .62, .126, 0x83969A)
        else:
            hof.schild(x, .916, 1.49, .63, .48, 0x546970)
            if lod < 2:
                hof.schild(x+.35, .912, 1.05, .18, .045, 0x4F5552)
    for i, x in enumerate((-7.45,-4.43,-1.30,1.78)):
        hof.schild(x, .921, 4.64, 2.53, .78, 0x586467)
        hof.schild(x, .913, 4.70, 2.40, .65, (0x4F676F,0x61787E)[i%2])
        if lod < 2:
            for dx in (-.40,.40):
                hof.schild(x+dx, .906, 4.68, .042, .69, 0xA1AAA6)
            hof.schild(x, .906, 5.13, 2.41, .072, 0x789094)
    if lod < 2:
        for x in (-9.05,3.54):
            hof.rohr((x,.917,.20),(x,.917,5.81),.054,.054,(10,6)[lod],0x526267)
        for x in (-5.01,-1.25):
            hof.mauer(x,.695,.058,.11,.11,.55,0xC2A365)
            hof.mauer(x,.695,.368,.113,.113,.12,0x525452)
        hof.mauer(1.38,.917,2.84,1.38,.071,.53,0xC1BCAC)
        for x, w in ((1.38,1.07),(1.17,.65)):
            hof.schild(x,.877,3.10 if w > 1 else 2.96,w,.051,0x4B635D)


def transporter(hof, lod):
    # Karosserie als durchgehendes Blechprofil mit schräger Windschutzscheibe.
    x, y = 2.56, -.562
    sil = [(-2.31,.47),(2.29,.47),(2.39,.65),(2.32,1.06),(1.83,1.36),
           (1.22,2.06),(.81,2.17),(-2.11,2.17),(-2.31,1.96)]
    n = len(sil)
    hof.teil([(x+a,y+d,z) for d in (-.43,.43) for a,z in sil],
             [tuple(range(n)),tuple(reversed(range(n,2*n)))]+
             [(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)], 0xC6C9BC)
    hof.mauer(x+.02,y,.441,4.76,.848,.199,0x414A4C)
    hof.mauer(x-.57,y-.442,.620,3.47,.029,.127,0x535A56)
    hof.teil([(x+a,y-.433,z) for a,z in ((.61,1.345),(1.69,1.345),(1.16,1.984),(.61,1.984))],
             [(0,1,2,3)], 0x4F666E)
    hof.teil([(x+a,y+d,z) for d,a,z in ((-.369,1.792,1.413),(.369,1.792,1.413),
                                                (.358,1.235,2.059),(-.358,1.235,2.059))],
             [(0,1,2,3)], 0x526A73)
    hof.schild(x+2.118,y-.435,.794,.295,.218,0xE2D9B6)
    hof.schild(x-2.250,y-.434,.772,.100,.317,0x934F43)
    seiten = (16,10,6)[lod]
    for v in (-1.38,1.47):
        for s in (-1,1):
            hof.rohr((x+v,y+s*.31,.347),(x+v,y+s*.493,.347),.34,.34,seiten,0x282E30)
            if lod < 2 or s < 0:
                hof.rohr((x+v,y+s*.493,.347),(x+v,y+s*.496,.347),.184,.184,seiten,0x87908D)
    if lod < 2:
        for a,z,h in ((.575,.76,1.24),(-1.73,.76,1.23)):
            hof.schild(x+a,y-.435,z,.025,h,0x939E96)
        for a in (.76,-1.54):
            hof.schild(x+a,y-.442,1.167,.137,.031,0x596562)
        hof.mauer(x+1.68,y-.49,1.401,.157,.200,.112,0x545F61)
        hof.schild(x-.61,y-.435,.966,1.60,.113,0xA5AE9E)
    if lod == 0:
        for v in (-1.38,1.47):
            hof.rohr((x+v,y-.496,.347),(x+v,y-.502,.347),.075,.075,10,0x525C5C)
        hof.schild(x-.72,y-.437,1.098,1.30,.060,0xA5AE9E)


def zaun(hof, lod):
    y = -1.72
    for x in (-9.88,-7.41,-4.94,-2.47,5.18,7.53,9.88):
        hof.mauer(x,y,.056,.075,.096,1.44,0x5C6D68)
    for x,w in ((-6.175,7.41),(7.53,4.70)):
        for z in (.241,1.369):
            hof.schild(x,y-.05,z,w,.040,0x626F67)
    if lod < 2:
        # Zwei Richtungen je Feld. Offene Rauten lassen die Tore dahinter lesbar.
        for start, n in ((-9.85,3),(5.21,2)):
            for feld in range(n):
                w = 2.47 if start < 0 else 2.35
                x = start+feld*w
                for i in range((9,5)[lod]):
                    for s in (-1,1):
                        x0 = x+.019+(w-.05)*(i+.5)/(9 if lod == 0 else 5)
                        x1 = x0+s*.53
                        x1 = min(x+w-.063,max(x+.013,x1))
                        if abs(x1-x0) > .035:
                            h = 1.084*abs(x1-x0)/.53
                            hof.teil([(x0,y-.045,.281),(x0+.012,y-.045,.281),
                                      (x1+.012,y-.045,.281+h),(x1,y-.045,.281+h)],
                                     [(0,1,2,3)],0x85928A)


def baeume(hof, lod):
    for i,(x,y,z,breite,hoehe) in enumerate(((7.27,1.46,6.20,1.57,1.80),
                                             (5.17,1.65,4.57,1.23,1.36),
                                             (8.64,.98,4.18,1.00,1.08))):
        rng = Random(82+i)
        n = (8,6,4)[lod]
        hof.rohr((x,y,.052),(x-.11,y,z),.154,.076,n,0x65594A)
        hof.krone(x,y,z,breite*.83,.54,hoehe,n,0x637D50,rng)
        if lod < 2:
            for s in (-1,1):
                ende = (x+s*breite*.61,y-.11,z-hoehe*(.36 if s < 0 else .19))
                hof.rohr((x,y,z-2.63),ende,.076,.022,n,0x65594A)
                hof.krone(*ende,breite*.60,.46,hoehe*.54,n,0x75875A if s < 0 else 0x536E49,rng)
        if lod == 0:
            for j in range(4):
                hof.krone(x+(j-1.5)*.49,y-.29,z+(j%2-.75)*hoehe*.82,breite*.57,
                          .33,hoehe*.42,7,(0x536A48,0x7A8958)[j%2],rng)


def szene(lod):
    hof = Hof()
    hof.mauer(0,0,0,20,4.70,.055,0x777A74)
    hof.mauer(6.7,1.65,.054,6.22,1.20,.12,0x7E8669)
    halle(hof,lod)
    zaun(hof,lod)
    transporter(hof,lod)
    baeume(hof,lod)
    for x,y in ((-8.68,-.58),(6.78,-1.14)):
        n = (10,7,4)[lod]
        hof.rohr((x,y,.055),(x,y,.43),.127,.106,n,0x777E79)
        hof.rohr((x,y,.42),(x,y,5.33),.066,.045,n,0x687678)
        hof.rohr((x,y,5.33),(x+.19,y,5.53),.046,.044,n,0x687678)
        hof.mauer(x+.36,y,5.497,.40,.23,.076,0x55666A)
        hof.mauer(x+.415,y,5.488,.27,.15,.014,0xCCC5AB)
    if lod < 2:
        for x in (-6.77,-4.59,-2.41,1.0,3.2,5.4):
            hof.mauer(x,-1.01,.055,.064,1.53,.005,0xA99F7E)
    if lod == 0:
        rng = Random(23)
        for i in range(16):
            x, y = rng.uniform(-9.85,9.85), rng.uniform(-2.25,.84)
            w, d = .08+i%7*.11, .015+i%5*.020
            links = min(9.98-w, x)
            hof.teil([(links,y,.057), (links+w,y,.057), (links+w,y+d,.057), (links,y+d,.057)],
                     [(0,1,2,3)], 0x72756F)
    return hof


def build():
    hof_farbmaterial()
    for lod,suffix in enumerate(("", "_lod1", "_lod2")):
        szene(lod).objekt(NAME+suffix)


def preview(engine):
    scene = bpy.context.scene
    for obj in scene.objects:
        obj.hide_render = obj.name.endswith(("_lod1", "_lod2"))
    for name,energie,richtung,farbe in (
        ("Sonne",2.4,(-7,-6,9),(1,.88,.74)),
        ("Himmelslicht",.80,(3,-5,7),(.78,.89,1)),
    ):
        lampe = bpy.data.lights.new(name,"SUN")
        lampe.energy, lampe.angle, lampe.color = energie,.19,farbe
        licht = bpy.data.objects.new(name,lampe)
        licht.rotation_euler = (-Vector(richtung)).to_track_quat("-Z","Y").to_euler()
        scene.collection.objects.link(licht)
    scene.world = bpy.data.worlds.new("Hofhimmel")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (.20,.26,.33,1)
    cam = bpy.data.objects.new("Kamera",bpy.data.cameras.new("Kamera"))
    scene.collection.objects.link(cam)
    cam.location = (-3.0,-29,7.4)
    cam.rotation_euler = (Vector((0,0,3.90))-cam.location).to_track_quat("-Z","Y").to_euler()
    cam.data.type, cam.data.ortho_scale = "ORTHO",22.2
    scene.camera = cam
    scene.render.engine = engine
    scene.display.shading.color_type = "VERTEX"
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 600
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(ROOT / "docs/img/umbau/modelle" / (NAME+".png"))
    bpy.ops.render.render(write_still=True)
