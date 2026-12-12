"""Differentialfahrwerk mit Stereokamera, Parallelgreifer und kontaktierender Ladeschale."""

from math import cos, sin, tau

from mathutils import Matrix, Vector

from lib.form import lathe
from lib.geometry import box, cylinder, empty, join
from lib.neu_kulisse import Baugruppe, suffix

BEVEL = .0006


def schale(b, outline, sections, surface):
    b.loft([[(x*scale,y*scale,z) for x,y in outline] for z,scale in sections],surface,False)


def fahrwerk(lod,root):
    b = Baugruppe()
    contour = [(-.077,-.148),(.077,-.148),(.122,-.099),(.122,.091),
               (.088,.148),(-.088,.148),(-.122,.091),(-.122,-.099)]
    if lod == 2:
        contour = [(-.117,-.134),(.117,-.134),(.117,.14),(-.117,.14)]
    schale(b,contour,[(.059,.94),(.070,1),(.091,1)],"gummi")
    schale(b,contour,[(.091,.98),(.128,.97),(.155,.79)],"lack_gelb")
    b.box((0,.075,.160),(.131,.091,.029),"kunststoff_schwarz")
    sides = (18,12,6)[lod]
    for z,top,r,r2,col in ((.151,.185,.041,.046,"alu"),(.184,.227,.029,.029,"gummi"),
                           (.226,.248,.041,.038,"alu")):
        if lod == 2:
            if z != .151:
                continue
            top = .248
        b.pipe((-.016,.017,z),(-.016,.017,top),r,r2,sides,col)
    # Der Kopf hat gerundete Wangen, eine überstehende Braue und zwei versenkte Objektive.
    head = [(-.100,-.052),(-.084,-.074),(.051,-.074),(.070,-.054),
            (.070,.026),(.050,.048),(-.080,.048),(-.100,.030)]
    if lod == 2:
        head = [(-.098,-.072),(.067,-.072),(.067,.041),(-.098,.041)]
    schale(b,head,[(.242,.86),(.253,1),(.309,1),(.334,.84)],"kunststoff_beige")
    b.box((-.016,-.072,.287),(.131,.013,.046),"kunststoff_schwarz")
    eyes = Baugruppe()
    for x in (-.053,.021):
        if lod < 2:
            b.pipe((x,-.073,.291),(x,-.081,.291),.019,.017,sides,"alu")
        eyes.pipe((x,-.080,.291),(x,-.085,.291),.012,.011,(16,10,5)[lod],"led_blau")
    eyes.object("led_eye"+suffix(lod),(-.053,-.083,.291),root)
    b.pipe((-.020,.105,.025),(.020,.105,.025),.025,.025,sides,"gummi")
    if lod < 2:
        for i in range((5,3)[lod]):
            y = .042+i*.014
            b.box((0,y,.176),(.103,.004,.004),"alu")
        for side in (-1,1):
            b.pipe((side*.044,-.139,.106),(side*.044,-.151,.106),.010,.010,12,"kunststoff_schwarz")
        if lod == 0:
            b.box((-.016,-.069,.314),(.125,.013,.009),"lack_gelb")
            for x in (-.074,.042):
                for y in (-.038,.017):
                    b.pipe((x,y,.334),(x,y,.3355),.0032,.0027,6,"alu")
    b.object("Gehäuse"+suffix(lod),(0,0,.081),root)


def rad(side,sign,lod,root):
    spin = empty("spin_wheel_"+side+suffix(lod),(sign*.134,-.038,.064),root)
    spin.rotation_mode = "QUATERNION"
    spin.rotation_quaternion = Vector((0,0,1)).rotation_difference(Vector((sign,0,0)))
    n = (28,16,8)[lod]
    profile = ((.044,-.022),(.059,-.020),(.064,-.015),(.064,.013),(.060,.020),(.045,.022))
    if lod == 2:
        profile = ((.059,-.02),(.064,.012),(.053,.022))
    tire = lathe("Reifen",(0,0,0),profile,"gummi",n)
    tire.parent = spin
    if lod == 0:
        lugs = Baugruppe()
        for i in range(20):
            a = tau*i/20
            quad = [(r*cos(a+da),r*sin(a+da),z) for r,da,z in
                    ((.062,-.073,.016),(.062,.014,.016),(.056,.123,.022),(.056,.035,.022))]
            lugs.add(quad,[(0,1,2,3)],"gummi")
        join([tire,lugs.object("Schulterprofil",parent=spin)],tire.name)
    hub = lathe("Radnabe",(0,0,.023),[(.045,-.004),(.042,.001),(.031,.004)],"alu",n)
    hub.parent = spin
    if lod < 2:
        for x,y in ((-.019,0),(.019,0),(0,-.019),(0,.019)):
            cylinder("Nabenschraube",(x,y,.028),.0044,.0035,"kunststoff_schwarz",6).parent = spin


def greifer(lod,root):
    arm = empty("arm"+suffix(lod),(.098,.032,.156),root)
    sides = (16,10,5)[lod]
    for name,p,r,depth in (("Armgelenk",(0,0,0),.030,.035),("Ellenbogen",(.025,-.044,.079),.021,.039)):
        cylinder(name,p,r,depth,"alu",sides,(1,0,0)).parent = arm
    # Zwei Wangen halten den oberen Getriebekopf. Ihre lokale Achse folgt der Strebe.
    b = Baugruppe()
    for dx in (-.011,.011):
        b.pipe((dx,0,.003),(.025+dx,-.044,.077),.010,.009,6,"lack_gelb")
    brace = b.object("Armstrebe")
    brace.parent,brace.location = arm,(.025,-.023,.039)
    inverse = Matrix.Rotation(.52,3,"X")
    for vertex in brace.data.vertices:
        vertex.co = inverse @ (vertex.co-brace.location)
    brace.rotation_euler.x = -.52
    edge = (.003,.001,0)[lod]
    box("Unterarm",(.025,-.080,.082),(.042,.074,.028),"kunststoff_beige",edge).parent = arm
    for s,x in ((-1,.010),(1,.041)):
        b = Baugruppe()
        pts = [(x-.005,-.111),(x+.005,-.111),(x+.005+s*.004,-.139),
               (x-s*.004,-.149),(x-.005+s*.002,-.14)]
        b.loft([[(px,py,z) for px,py in pts[::-1]] for z in (.073,.091)],"kunststoff_schwarz",False)
        b.object("Greiferfinger",(x,-.129,.082),arm)


def station(lod,root):
    b = Baugruppe()
    base = [(-.4665,-.136),(-.441,-.159),(-.071,-.159),(-.02,-.115),
            (-.02,.16),(-.061,.197),(-.439,.197),(-.4665,.167)]
    if lod == 2:
        base = [(-.4665,-.159),(-.02,-.159),(-.02,.197),(-.4665,.197)]
    b.loft([[(x,y,z) for x,y in base] for z in (.001,.039)],"gummi",False)
    rings = [[(x+(.002 if x<-.24 else -.004), y+inset if y<0 else y-inset,
               h+(slope if y>0 else 0)) for x,y in base]
             for h,inset,slope in ((.039,.003,0),(.181,.005,.052),(.202,.018,.042))]
    b.loft(rings,"lack_grau",False)
    b.box((-.241,-.158,.174),(.153,.026,.046),"kunststoff_schwarz")
    lamp = box("led_dock"+suffix(lod),(-.241,-.175,.174),(.091,.008,.013),"led_gruen",
               .002 if lod==0 else 0)
    lamp.parent = root
    b.box((.174,.02,.005),(.26,.31,.010),"gummi")
    b.box((.03,.115,.017),(.105,.058,.032),"kunststoff_schwarz")
    for x in (.14,.21,.26):
        b.box((x,.048,.012),(.013,.062,.007),"messing")
    if lod < 2:
        for j in range((9,5)[lod]):
            x = -.416+j*(.029,.056)[lod]
            b.add([(x+dx,y,.202+.042*(y+.141)/.32+.002) for dx,y in
                   ((-.006,.005),(.006,.005),(.006,.066),(-.006,.066))],
                  [(0,1,2,3)],"kunststoff_schwarz")
        for x in (-.407,-.075):
            b.box((x,-.156,.116),(.032,.014,.093),"gummi")
    b.object("Gehäuse"+suffix(lod),(-.241,.019,.115),root)


def build():
    bot = empty("bot",(.24,0,0))
    dock = empty("dock")
    for lod in range(3):
        stage = empty("bot_basis"+suffix(lod),parent=bot)
        fahrwerk(lod,stage)
        for side,sign in (("l",-1),("r",1)):
            rad(side,sign,lod,stage)
        greifer(lod,stage)
        station(lod,empty("dock_basis"+suffix(lod),parent=dock))


def preview(engine):
    from lib.preview import render_preview
    render_preview("robi",engine)
