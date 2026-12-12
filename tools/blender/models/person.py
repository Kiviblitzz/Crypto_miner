"""Arbeitskleidung in A-Pose mit gegliederten Händen, modelliertem Gesicht und Schutzhelm."""

from math import cos, exp, pi, sin, tau

import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from lib.figur import action, armature, attach, bind, blend
from lib.geometry import empty
from lib.materials import material
from lib.neu_kulisse import Baugruppe, preview_view, suffix

ANIMATED = True
SIDES = (("l", 1), ("r", -1))
SKIN, SHIRT, PANTS, SHOES = ("figur_" + name for name in ("haut", "oberteil", "hose", "schuh"))
HAIR, TAPE, VEST, HAT = ("figur_" + name for name in ("haar", "streifen", "weste", "helm"))


def joints(sign):
    shoulder = Vector((sign * .202, 0, 1.397))
    elbow = Vector((sign * .360, .002, 1.166))
    wrist = Vector((sign * .475, -.012, .955))
    palm = Vector((sign * .523, -.020, .859))
    hip = Vector((sign * .090, .007, .897))
    knee = Vector((sign * .096, -.017, .489))
    ankle = Vector((sign * .103, .016, .091))
    toe = Vector((sign * .103, -.139, .040))
    return shoulder, elbow, wrist, palm, hip, knee, ankle, toe


def skeleton():
    bones = []

    def chain(parent, names, points):
        for name, start, end in zip(names, points, points[1:]):
            bones.append((name, parent, start, end))
            parent = name

    chain(None, ("hips", "spine", "chest", "neck", "head"),
          [(0, 0, z) for z in (.897, 1.052, 1.248, 1.435, 1.526, 1.750)])
    for side, sign in SIDES:
        arm = [part + "_" + side for part in ("upper_arm", "lower_arm", "hand")]
        leg = [part + "_" + side for part in ("upper_leg", "lower_leg", "foot")]
        points = joints(sign)
        chain("chest", arm, points[:4])
        chain("hips", leg, points[4:])
    return armature(bones)


def winkel(n):
    return [tau*i/n-pi/2 for i in range(n)]


def oval(x,y,z,rx,ry,n):
    return [(x+rx*cos(a),y+ry*sin(a),z) for a in winkel(n)]


class Figur(Baugruppe):
    def __init__(self):
        super().__init__()
        self.weights = []

    def rest(self, bone):
        self.weights.extend([bone]*(len(self.points)-len(self.weights)))

    def stoff(self, rings, bones, mat):
        self.loft(rings,mat)
        for row,bone in zip(rings,bones):
            self.weights.extend([bone]*len(row))

    def haut(self,rig,name):
        obj = self.object(name)
        bind(obj,rig,self.weights)
        return obj


def rumpfgewicht(z):
    if z < 1.08:
        return blend("hips","spine",min(1,max(0,(z-.95)/.13)))
    return blend("spine","chest",min(1,max(0,(z-1.11)/.20)))


# Ärmelansatz, Brust, Taille und fallender Hemdsaum.
RUMPF = ((.981,.170,.111,.008),(1.004,.172,.112,.009),(1.022,.162,.106,.007),
         (1.078,.155,.103,.007),(1.142,.158,.110,.006),(1.245,.185,.125,.003),
         (1.335,.198,.126,.003),(1.401,.192,.100,.007),(1.446,.134,.069,.014),
         (1.461,.064,.053,.012))
KOPF = ((1.514,.039,.047,-.004),(1.531,.052,.065,-.010),(1.547,.067,.080,-.008),
        (1.565,.075,.088,-.005),(1.583,.079,.090,-.004),(1.605,.085,.097,.001),
        (1.622,.089,.097,.002),(1.641,.088,.096,.003),(1.654,.087,.095,.004),
        (1.666,.088,.097,.005),(1.689,.087,.097,.008),(1.713,.080,.088,.009),
        (1.736,.061,.071,.010),(1.748,.035,.045,.011))


def profil(table,z):
    for a,b in zip(table,table[1:]):
        if z <= b[0]:
            t = max(0,(z-a[0])/(b[0]-a[0]))
            return [x+t*(y-x) for x,y in zip(a[1:],b[1:])]
    return table[-1][1:]


def gesichtspunkt(z,a):
    w,d,cy = profil(KOPF,z)
    x = w*cos(a)
    front = max(0,-sin(a))
    def relief(cx,cz,rx,rz):
        return exp(-((abs(x)-cx)/rx)**2-((z-cz)/rz)**2)
    y = cy+d*sin(a)
    y += front*(.014*relief(.033,1.647,.023,.013)-.008*relief(.052,1.619,.022,.023)
                -.014*relief(0,1.548,.043,.012)-.006*relief(.031,1.665,.025,.013)
                -.008*relief(0,1.578,.026,.015))
    # Nasenwurzel, Rücken, Flügel und Lippen liegen in der Gesichtshaut.
    y -= front*(.022*relief(0,1.640,.010,.030)+.023*relief(0,1.617,.014,.012)
                +.015*relief(.014,1.612,.007,.007)+.004*relief(.009,1.581,.014,.003)
                +.005*relief(0,1.574,.020,.004)-.003*relief(0,1.578,.020,.002))
    return (x,y,z)


FRONT = (0,.115,.22,.33,.47,.64,.85,1.10,1.34,pi/2)
KOPFWINKEL = [-pi/2+a for a in FRONT] + [i*pi/8 for i in range(1,9)] + [
    3*pi/2-a for a in reversed(FRONT[1:-1])]


def gesichtstiefe(x,z):
    # Die Auflagen folgen der facettierten Vorderfläche des Kopfrings.
    a = [gesichtspunkt(z,t-pi/2) for t in FRONT]
    for p,q in zip(a,a[1:]):
        if abs(x) <= q[0]:
            return p[1]+(q[1]-p[1])*(abs(x)-p[0])/(q[0]-p[0])
    return a[-1][1]


def gesicht(b,lod):
    n = (24,12,6)[lod]
    indices = (range(len(KOPF)), (0,2,4,6,8,10,12,13),(0,2,7,10,13))[lod]
    heights = [KOPF[i][0] for i in indices]
    if lod==0:
        heights = sorted(heights+[1.574,1.578,1.612,1.617,1.648])
    if lod==1:
        heights = sorted(heights+[1.617,1.648])
    angles = (KOPFWINKEL,[-pi/2,-1.40,-1.16,-.74,0,pi/4,pi/2,3*pi/4,pi,pi+.74,pi+1.16,pi+1.40],
              winkel(n))[lod]
    head = [[gesichtspunkt(z,a) for a in angles] for z in heights]
    start = len(b.faces)
    b.loft(head,SKIN)
    if lod==2:
        b.rest("head")
        return
    skull = BVHTree.FromPolygons(b.points,b.faces[start:])

    def surface_y(x,z):
        return skull.ray_cast((x,-1,z),(0,1,0))[0].y

    for s in (-1,1):
        # Muschel mit erhöhtem Helixrand und eingezogener Mitte.
        n = 12 if lod==0 else 6
        rings = [[(s*(xx+.002*sin(a)), .009+scale*(.016*cos(a)+.006*sin(a)),
                   1.620+scale*.030*sin(a)) for a in winkel(n)] for xx,scale in
                 ((.080,.87),(.096,1),(.101,.68),(.094,.34))]
        if lod==1:
            rings.pop(2)
        b.loft([row if s>0 else row[::-1] for row in rings],SKIN)
        cx,cz = s*.034,1.648
        angles = winkel(16 if lod==0 else 8)
        def auge(t,scale,lift):
            x = cx+.0160*scale*cos(t)
            z = cz+scale*(.0054*sin(t)*(.73+.27*abs(sin(t)))+.0012*s*cos(t))
            return (x,surface_y(x,z)-lift,z)
        # Sklera und Iris sind benachbarte Ringe. Die Pupille kann nicht im Augapfel verschwinden.
        iris = [(cx+.0051*cos(a),surface_y(cx+.0051*cos(a),cz+.0047*sin(a))-.0068,
                 cz+.0047*sin(a)) for a in angles]
        white = [auge(a,1,.0042) for a in angles]
        b.loft([white,iris],TAPE,caps=False)
        b.add(iris,[tuple(range(len(iris)))],SHOES)
        lid = [[auge(a,1.39,-.0006) for a in angles]]
        if lod==0:
            lid.append([auge(a,1.10,.0048) for a in angles])
        b.loft(lid+[white],SKIN,caps=False)
        if lod==0:
            # Brauen laufen an der Schläfe spitz aus.
            brow = []
            for t,h in ((-1,.0008),(-.50,.0024),(0,.0027),(.50,.0021),(1,.0005)):
                x = cx+s*.024*t
                z = 1.663+.003*(1-t*t)-.002*t
                brow.extend([(x,surface_y(x,z)-.0025,z-h*.64),(x,surface_y(x,z)-.0025,z+h*.67)])
            b.add(brow,[(i,i+2,i+3,i+1) if s>0 else (i+1,i+3,i+2,i) for i in range(0,8,2)],HAIR)
        else:
            pts = [(s*x,surface_y(s*x,z)-.002,z) for x,z in
                   ((.014,1.663),(.034,1.668),(.055,1.663),(.034,1.665))]
            b.add(pts,[(3,2,1,0) if s>0 else (0,1,2,3)],HAIR)
    if lod==0:
        lip = []
        for k in range(9):
            t = (k-4)/4
            x,z = t*.023,1.578+.0024*t*t
            lip.extend([(x,gesichtstiefe(x,z)-.0012,z+dz*(1-.82*t*t)) for dz in (-.00045,.00045)])
        b.add(lip,[(i,i+2,i+3,i+1) for i in range(0,16,2)],HAIR)
    b.rest("head")


def kleid(b,lod):
    n = (20,10,6)[lod]
    ids = (range(10),(0,2,3,5,7,8,9),(0,3,6,8,9))[lod]
    rows,bones = [],[]
    for i in ids:
        z,w,d,y = RUMPF[i]
        rows.append([(w*cos(a),y+d*sin(a)*(1+.025*cos(5*a+7*z)),
                      z+(.007*sin(3*a+.65*i) if i<5 else 0)) for a in winkel(n)])
        bones.append(rumpfgewicht(z))
    b.stoff(rows,bones,SHIRT)
    neck = [(1.434,.064,.055,.013),(1.471,.053,.047,.012),(1.525,.052,.048,.008),(1.551,.059,.055,.006)]
    if lod==2:
        neck = [neck[0],neck[-1]]
    b.stoff([oval(0,y,z,w,d,n) for z,w,d,y in neck],
            [blend("neck","head",max(0,min(1,(z-1.48)/.065))) for z,*_ in neck],SKIN)
    if lod < 2:
        b.loft([oval(0,.012,z,w,d,n) for z,w,d in ((1.448,.077,.064),(1.463,.069,.061),(1.47,.062,.054))],SHIRT)
        b.rest("neck")


def hose(b,lod):
    n = (12,8,6)[lod]
    profile = [(.115,.103,.015,.054,.060),(.130,.103,.013,.059,.064),
               (.154,.103,.014,.054,.059),(.174,.102,.016,.058,.063),
               (.306,.101,.024,.065,.067),(.423,.098,-.002,.058,.061),
               (.468,.097,-.015,.064,.070),(.495,.096,-.019,.063,.071),
               (.523,.096,-.014,.065,.069),(.633,.095,.003,.075,.081),
               (.791,.089,.009,.088,.097)]
    ids = (range(len(profile)),(0,2,4,6,8,10),(0,7,10))[lod]
    angles = [tau*i/n for i in range(n)]
    halves, seam = [], {}

    def point(p,weight):
        index = len(b.points)
        b.points.append(p)
        b.weights.append(weight)
        return index

    def strip(lo,hi,reverse=False):
        for i in range(len(lo)):
            j = (i+1)%len(lo)
            face = (lo[i],lo[j],hi[j],hi[i])
            b.faces.append(face[::-1] if reverse else face)
            b.surfaces.append(PANTS)
            b.smooth.append(True)

    for side,s in SIDES:
        upper,lower = "upper_leg_"+side,"lower_leg_"+side
        last = []
        for i in ids:
            z,x,y,w,d = profile[i]
            weight = blend(lower,upper,min(1,max(0,(z-.427)/.13)))
            row = [point((s*(x+w*sin(a)),y-d*cos(a),
                          z+(.009*sin(2*a+i) if i in (1,2,3,6,7,8) else 0)),weight) for a in angles]
            if last:
                strip(last,row,s<0)
            last = row
        row = []
        for i,a in enumerate(angles):
            inner = i==0 or i>=n//2
            if inner and i in seam:
                row.append(seam[i])
                continue
            px = 0 if inner else s*.178*sin(a)
            vertex = point((px,.008-.117*cos(a),.894+.075*min(0,sin(a))),
                           "hips" if inner else blend(upper,"hips",.55))
            if inner:
                seam[i] = vertex
            row.append(vertex)
        strip(last,row,s<0)
        halves.append(row[:n//2+1])
        if lod==0:
            # Aufgesetzte Cargotasche mit überstehender Klappe an der äußeren Oberschenkelseite.
            pouch = [[(s*(x+.010*cos(t)),.009+d*sin(t),z+.003*sin(2*t)) for t in winkel(8)]
                     for z,x,d in ((.644,.153,.045),(.650,.163,.052),(.740,.163,.058),
                                   (.748,.168,.061),(.767,.159,.059))]
            b.loft(pouch if s>0 else [ring[::-1] for ring in pouch],PANTS)
            b.rest(upper)
    last = halves[0]+halves[1][-2:0:-1]
    for z,w,d in ((.943,.174,.119),(1.002,.154,.105)):
        row = [point((w*sin(a),.008-d*cos(a),z),"hips") for a in angles]
        strip(last,row)
        last = row


def schuhe(b,side,s,lod):
    foot = "foot_"+side
    # Breite Zehenkappe, eingezogene Taille unter dem Spann, abgesetzte Laufsohle.
    sole = [(-.041,-.165),(-.026,-.184),(.031,-.184),(.054,-.157),(.057,-.090),
            (.045,-.022),(.050,.047),(.038,.076),(-.032,.076),(-.048,.052),(-.041,-.011),(-.054,-.10)]
    if lod:
        sole = [sole[j] for j in ((0,1,2,3,4,7,8,9) if lod==1 else (0,2,4,7,8,9))]
    rows = [[(s*.103+px*f,py*g+off,z) for px,py in sole] for z,f,g,off in
            ((0,.95,.98,0),(.012,1,1,0),(.026,1,.998,.001),(.038,.97,.99,.001),
             (.064,.94,.87,.009),(.097,.82,.59,.017),(.142,.79,.43,.018))]
    if lod==2:
        b.loft([rows[j] for j in (0,4,6)],SHOES)
    else:
        b.loft(rows[:3],SHOES)
        b.loft([rows[j] for j in ((2,3,4,5,6) if lod==0 else (2,4,6))],SHOES)
    if lod==0:
        for j in range(3):
            y = -.107+j*.016
            z = .091+j*.013
            b.pipe((s*.103-.025,y,z),(s*.103+.025,y+.007,z+.002),.0025,.0025,5,PANTS)
    b.rest(foot)
def fingerhand(b,side,s,forearm):
    hand,lower = "hand_"+side,"lower_arm_"+side

    def point(p,w=hand):
        i = len(b.points)
        b.points.append(p)
        b.weights.append(w)
        return i

    def face(ids):
        b.faces.append(ids if s>0 else ids[::-1])
        b.surfaces.append(SKIN)
        b.smooth.append(True)

    def strip(lo,hi):
        for i in range(len(lo)):
            j = (i+1)%len(lo)
            face((lo[i],lo[j],hi[j],hi[i]))

    # Die Zwischenfingerfalten teilen sich jeweils einen Punkt mit beiden Nachbarfingern.
    outside,inside = [],[]
    span = (-.061,-.040,-.018,.003,.022)
    roots = [point((s*.510,y,.878 if i in (0,4) else .884)) for i,y in enumerate(span)]
    for k,length in enumerate((.063,.070,.065,.052)):
        y = (span[k]+span[k+1])/2
        ry = (span[k+1]-span[k])/2
        a = winkel(6)
        base = [point((s*(.512+.014*cos(t)),y+ry*sin(t),.872+.003*k)) if j not in (0,3)
                else roots[k+int(j==3)] for j,t in enumerate(a)]
        outside.extend(base[:3])
        inside.extend([base[0],base[5],base[4]])
        last = []
        for t,scale,curl in ((1,.40,.009),(.93,.80,.010),(.51,1,.005)):
            cx = .512+.039*t-curl
            ring = [point((s*(cx+.0093*scale*cos(angle)),y+ry*.95*scale*sin(angle),
                           .875-t*length+.002*k)) for angle in a]
            if last:
                strip(last,ring)
            else:
                face(ring[::-1])
            last = ring
        strip(last,base)
    outside.append(roots[-1])
    inside.append(roots[-1])
    rim = outside+inside[-2:0:-1]
    shape = []
    for k,i in enumerate(rim):
        f = (b.points[i][1]-(span[-1]+span[0])/2)/((span[-1]-span[0])/2)
        shape.append(((1 if k<len(outside) else -1)*max(0,1-f*f)**.52,f))
    for z,x,y,w,d in ((.892,.506,-.018,.023,.043),(.920,.492,-.015,.028,.041)):
        row = [point((s*(x+w*u),y+d*v,z)) for u,v in shape]
        strip(rim,row)
        rim = row
    for k,(z,x,y,w,d) in enumerate(forearm):
        weight = blend(lower,hand,.75 if k==0 else .19 if k==1 else 0)
        row = [point((s*(x+w*u),y+d*v,z),weight) for u,v in shape[::2]]
        if k==0:
            for i in range(len(row)):
                a,h,c = (rim[(2*i+j)%len(rim)] for j in range(3))
                j = (i+1)%len(row)
                face((a,h,row[i]))
                face((h,c,row[j],row[i]))
        else:
            strip(rim,row)
        rim = row
    thumb = ((.498,-.079,.858,.005,.006),(.499,-.079,.865,.009,.009),
             (.497,-.069,.885,.011,.012),(.491,-.055,.905,.014,.016),
             (.494,-.039,.924,.014,.016))
    b.loft([oval(s*x,y,z,w,d,8) for x,y,z,w,d in thumb],SKIN)
    b.rest(hand)


def arme(b,side,s,lod):
    upper,lower,hand = [k+"_"+side for k in ("upper_arm","lower_arm","hand")]
    n = (10,6,5)[lod]
    # Vom hochgeschobenen Ärmelbund über Ellbogen und Bizeps zur Schulter.
    sleeve = [(1.112,.390,-.002,.048,.052),(1.124,.385,-.002,.053,.057),
              (1.143,.374,0,.048,.054),(1.157,.367,.002,.058,.061),
              (1.176,.353,.003,.055,.061),(1.201,.336,.004,.059,.065),
              (1.251,.302,.003,.065,.071),(1.325,.256,.003,.071,.074),
              (1.382,.208,.001,.079,.077),(1.413,.184,.004,.069,.069),(1.430,.157,.008,.048,.045)]
    ids = (range(len(sleeve)),(0,1,3,5,7,9,10),(0,4,8,10))[lod]
    rows,bones = [],[]
    for i in ids:
        z,x,y,w,d = sleeve[i]
        rows.append([(s*x+w*cos(a),y+d*sin(a),z+.006*cos(2*a+i*.8)) for a in winkel(n)])
        bones.append(blend(lower,upper,min(1,max(0,(z-1.10)/.12))) if i<8 else blend(upper,"chest",.19*(i-7)))
    b.stoff(rows,bones,SHIRT)
    forearm = [(.938,.481,-.014,.028,.032),(.968,.468,-.010,.029,.035),
               (1.025,.439,-.007,.034,.044),(1.084,.405,-.004,.045,.050),(1.13,.377,0,.044,.048)]
    if lod==0:
        fingerhand(b,side,s,forearm)
        return
    ids = (0,2,3,4) if lod==1 else (0,3,4)
    arm_rows = [oval(s*x,y,z,w,d,n) for z,x,y,w,d in (forearm[i] for i in ids)]
    arm_weights = [blend(lower,hand,.6 if i==0 else .18 if i==1 else 0) for i in ids]
    # Der Handrücken ist flacher als der Daumenballen. Vier Finger stehen in Tiefenrichtung nebeneinander.
    palm = [(.868,.511,-.019,.020,.038),(.883,.508,-.019,.026,.043),(.912,.498,-.018,.030,.045),
            (.941,.480,-.014,.029,.035),(.964,.471,-.012,.025,.030)]
    if lod==2:
        rows = [oval(s*x,y,z,w,d,n) for z,x,y,w,d in ((.819,.535,-.02,.010,.020),palm[1])]
        b.stoff(rows+arm_rows,[hand]*len(rows)+arm_weights,SKIN)
        return
    rows = [oval(s*x,y,z,w,d,n) for z,x,y,w,d in palm[:3]]
    b.stoff(rows+arm_rows,[hand]*len(rows)+arm_weights,SKIN)
    b.loft([oval(s*x,-.016,z,w,d,n) for z,x,w,d in
            ((.819,.535,.011,.024),(.849,.524,.021,.036),(.883,.509,.023,.039))],SKIN)
    thumb = [(s*.501,-.084,.863,.006,.007),(s*.498,-.082,.875,.010,.009),
             (s*.488,-.069,.900,.012,.013),(s*.490,-.049,.921,.016,.018)]
    b.loft([oval(x,y,z,w,d,6) for x,y,z,w,d in thumb[::2]+[thumb[-1]]],SKIN)
    b.rest(hand)


def haare(rig,lod):
    b = Baugruppe()
    n = (32,12,6)[lod]
    rows = []
    for t in ((0,.12,.34,.57,.79,.92,1) if lod==0 else (0,.23,.72,1) if lod==1 else (0,.68,1)):
        ring = []
        for a in winkel(n):
            front = max(0,-sin(a))
            edge = 1.568+.131*front**.78+.070*abs(cos(a))**9
            edge += .010*sin(a*3+.4)*front-.031*exp(-((front-.26)/.13)**2)+.003*cos(9*a)
            z = edge+t*(1.764-edge)+.004*sin(pi*t)*cos(a+.5)
            w,d,y = profil(KOPF,min(1.748,z-.008*t))
            factor = min(1,(1.768-z)/.012)
            # Der kurze Seitenscheitel zieht vom Stirnansatz nach hinten.
            part = exp(-((cos(a)-.36-.19*t)/.093)**2)
            sculpt = -.0006 if t==0 else .007+.005*sin(11*a+6*t)+.004*cos(a+.6)-.006*part
            ring.append(((w+sculpt)*factor*cos(a)-.009*t,
                         y+(d+sculpt)*factor*sin(a),z))
        rows.append(ring)
    b.loft(rows,HAIR,caps=False)
    b.add(rows[-1],[tuple(range(n))],HAIR)
    attach(b.object("haare"+suffix(lod)),rig,"head")


def helm(rig,lod):
    b = Baugruppe()
    n = (20,10,6)[lod]
    rows = []
    p = [(1.656,.092,.102,.018),(1.655,.111,.117,.044),(1.661,.112,.119,.044),
         (1.668,.100,.109,.010),(1.702,.099,.107,0),(1.741,.081,.090,0),
         (1.768,.049,.059,0),(1.778,.017,.024,0)]
    for i in (range(8),(0,1,3,5,7),(1,4,7))[lod]:
        z,w,d,peak = p[i]
        rows.append([(w*cos(a),.008+d*sin(a)-peak*max(0,-sin(a))**5,
                      z+.004*abs(cos(a))**8) for a in winkel(n)])
    b.loft(rows,HAT)
    attach(b.object("helm"+suffix(lod)),rig,"head")


def weste(rig,lod):
    b = Figur()
    n = (26,14,8)[lod]
    # Alle Bahnen folgen denselben Brustumfängen wie das Hemd. Am Armloch endet jede Bahn separat.
    levels = ((1.013,1.066,1.090,1.134,1.159,1.245,1.335,1.401,1.446,1.465),
              (1.013,1.066,1.09,1.134,1.159,1.245,1.335,1.42,1.465),(1.013,1.090,1.245,1.465))[lod]
    columns = []
    for j in range(n+1):
        a = -pi/2+.033+(tau-.066)*j/n
        shoulder = abs(cos(a))
        if shoulder <= .57:
            neck = 1.297 if sin(a)<0 else 1.433
            end = neck+(1.46-neck)*shoulder/.57
        else:
            end = 1.46-.243*((shoulder-.57)/.43)**1.5
        col = []
        prev = 0
        for h in levels:
            z = min(h,end)
            if z>prev:
                w,d,y = profil(RUMPF,z)
                col.append(len(b.points))
                b.points.append(((w+.011)*cos(a),y+(d+.016)*sin(a),z))
                b.weights.append(rumpfgewicht(z))
            else:
                col.append(col[-1])
            prev = z
        columns.append(col)
    for k,(left,right) in enumerate(zip(columns,columns[1:])):
        stripe = k in (n//12,n-1-n//12,n//2-1-n//12,n//2+n//12)
        for i,h in enumerate(levels[1:]):
            ring = (left[i],right[i],right[i+1],left[i+1])
            face = tuple(dict.fromkeys(ring))
            if len(face)<3:
                continue
            b.faces.append(face)
            b.surfaces.append(TAPE if h in (1.090,1.159) or stripe and h>1.159 else VEST)
            b.smooth.append(True)
    if lod==0:
        for col in (columns[0],columns[-1]):
            for ia,ib in zip(col,col[1:]):
                if ia==ib:
                    break
                a,c = b.points[ia],b.points[ib]
                b.pipe(a,c,.002,.002,4,SHOES)
                b.rest(rumpfgewicht((a[2]+c[2])/2))
    b.haut(rig,"weste"+suffix(lod))


def falten(rig):
    b = Baugruppe()
    for s in (-1,1):
        for j in range(2):
            row = []
            for i in range(5):
                x = s*(.052+i*.0035)
                z = 1.640+j*.005-i*.0014
                row.extend([(x,gesichtstiefe(x,z)-.0018,z+dz) for dz in (-.0005,.0005)])
            b.add(row,[(i,i+2,i+3,i+1) if s>0 else (i+1,i+3,i+2,i) for i in range(0,8,2)],SKIN)
    attach(b.object("hautfalten"),rig,"head")


def standing():
    return {name: angles for side, sign in SIDES for name, angles in (
        (f"upper_arm_{side}", (-5, sign * 17, 0)),
        (f"lower_arm_{side}", (-7, sign * 12, 0)),
    )}


def idle(frame):
    phase = tau * (frame % 120) / 120
    lean = sin(phase)
    breath = (1 - cos(2 * phase)) / 2
    pose = standing() | {
        "hips": (0, 1.1 * lean, 0), "spine": (-.8 * breath, -1.7 * lean, 0),
        "chest": (2.1 * breath, .4 * lean, -1.2 * lean),
        "head": (1.5 * lean, .8 * lean, 5 * sin(phase / 2) ** 4),
    }
    return (.010 * lean, 0, .004 * breath), pose


def walk(frame):
    phase = tau * (frame % 30) / 30
    pose = {
        "hips": (0, 2 * sin(phase), 4 * cos(phase)),
        "spine": (-2, -1.5 * sin(phase), -2 * cos(phase)),
        "chest": (1, -.5 * sin(phase), -5 * cos(phase)),
        "head": (-1, 0, 2 * cos(phase)),
    }
    for side, sign in SIDES:
        p = phase + (pi if sign < 0 else 0)
        swing, stride = sin(p), cos(p)
        knee = 5 + 46 * max(0, -swing) ** 1.7 + 7 * max(0, swing)
        thigh = -29 * stride - 13 * max(0, -swing)
        pose.update({
            f"upper_leg_{side}": (thigh, 0, 0), f"lower_leg_{side}": (knee, 0, 0),
            f"foot_{side}": (max(-22, min(25, -thigh - knee + 18 * swing)), 0, 0),
            f"upper_arm_{side}": (21 * stride, sign * 6, 0),
            f"lower_arm_{side}": (-12 - 11 * max(0, stride), sign * 9, 0),
        })
    return (.008 * sin(phase), 0, 0), pose


def work(frame):
    phase = tau * (frame % 60) / 60
    pose = {"spine": (3, 0, 0), "chest": (4, 0, 0), "head": (12, 0, 3 * sin(phase))}
    for side, sign in SIDES:
        pulse = sign * sin(4 * phase)
        pose.update({
            f"upper_arm_{side}": (-28, sign * 3, 0),
            f"lower_arm_{side}": (-58 + 4 * pulse, sign * (22 + 3 * cos(2 * phase)), 0),
            f"hand_{side}": (7 * pulse, sign * 10 * cos(4 * phase), sign * 8 * pulse),
        })
    return (0, 0, -.004), pose


def wave(frame):
    # Zwei Winker. An den Clipgrenzen steht der Arm wieder locker.
    lift, elbow, wrist = {
        0: (0, 0, 0), 5: (.25, .25, 0), 12: (1, 1, 0),
        17: (1, .80, -15), 23: (1, 1.24, 15), 29: (1, .80, -15),
        35: (1, 1.24, 15), 41: (1, 1, 0), 49: (.46, .42, 0),
        56: (0, 0, 0), 60: (0, 0, 0),
    }[frame]
    pose = standing() | {
        "chest": (0, 4 * lift, 3 * lift), "head": (0, -6 * lift, -6 * lift),
        "upper_arm_r": (-5 - 14 * lift, -17 + 109 * lift, 0),
        "lower_arm_r": (-7 - 2 * lift, 35 * elbow - 12 * (1 - lift), 0),
        "hand_r": (5 * lift, wrist, 0),
    }
    return (.013 * lift, 0, .006 * lift), pose


def build():
    bpy.context.scene.render.fps = 30
    rig = skeleton()
    for lod in range(3):
        body = Figur()
        kleid(body,lod)
        gesicht(body,lod)
        hose(body,lod)
        for side,s in SIDES:
            schuhe(body,side,s,lod)
            arme(body,side,s,lod)
        body.haut(rig,"koerper"+suffix(lod))
        haare(rig,lod)
        helm(rig,lod)
        weste(rig,lod)
    falten(rig)
    attach(empty("slot_hand_r",joints(-1)[2].lerp(joints(-1)[3],.48)),rig,"hand_r")
    for mat,r in ((SKIN,.60),(SHIRT,.85),(PANTS,.89),(HAIR,.78),(VEST,.78),(TAPE,.56),(HAT,.42),(SHOES,.62)):
        shader = material(mat).node_tree.nodes["Principled BSDF"]
        shader.inputs["Metallic"].default_value = 0
        shader.inputs["Roughness"].default_value = r
    action(rig,"idle",range(0,121,10),idle)
    # Das Abrollprofil gehört zum bestehenden Gehclip und bestimmt die Hubkurve der Hüfte.
    soles = {}
    for side,s in SIDES:
        bone = "foot_"+side
        inv = rig.data.bones[bone].matrix_local.inverted()
        soles[bone] = [inv @ Vector(p) for z,y,w,d in ((0,-.045,.049,.128),(.006,-.046,.056,.135),
                       (.020,-.047,.058,.137),(.047,-.045,.057,.133)) for p in oval(s*.103,y,z,w,d,24)]
    action(rig,"walk",range(31),walk,soles=soles)
    action(rig,"work",range(0,61,2),work)
    action(rig,"wave",(0,5,12,17,23,29,35,41,49,56,60),wave)


def preview(engine):
    rig = bpy.data.objects["Skelett"]
    rig.animation_data.action = bpy.data.actions["idle"]
    bpy.context.scene.frame_set(0)
    preview_view("person",engine,(-1.15,-4.8,1.49),(0,0,.91),1.98,(740,880),hidden=("helm","hautfalten"))
