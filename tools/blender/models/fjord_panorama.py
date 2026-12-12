"""Gletschertal mit gestaffelten Graten, Speicherseitenarm und Kraftwerk am Kai."""

from math import cos, exp, sin, tau
from random import Random

from mathutils.bvhtree import BVHTree

from lib.neu_kulisse import Baugruppe, linear, preview_view, suffix

NAME = "fjord_panorama"
HUETTEN = ((-49,59,5.2,4), (-52.5,72,4.3,3.5), (-52,86,5.8,4.4), (-58,101,4.7,3.8))
UFER = ((20,-43,73), (66,-45,72), (112,-56,69), (160,-63,61),
        (212,-72,30), (274,-99,1), (358,-163,-70), (440,-224,-146), (510,-259,-204))


def mische(a,b,t):
    return tuple(x+(y-x)*t for x,y in zip(a,b))


def ufer(y,side):
    for a,b in zip(UFER,UFER[1:]):
        if y <= b[0]:
            i = 1 if side < 0 else 2
            t = (y-a[0])/(b[0]-a[0])
            return a[i]+(b[i]-a[i])*t+.9*sin(y*.043)*sin(t*3.14159)
    return UFER[-1][1 if side<0 else 2]


def fels(side,y,t):
    # Zwei unterschiedlich verwitterte Rücken mit tiefen Querrinnen und Gletscherkaren.
    first = exp(-((t-.36-.04*sin(y*.052))/ .17)**2)
    second = exp(-((t-.74-.058*cos(y*.026))/ .21)**2)
    wall = (54+21*sin(.036*y+side)+13*cos(.073*y))*(.78+y/570)
    massif = (112+38*sin(.025*y+side*2)+20*cos(.049*y+1))*(.76+y/680)
    strata = 6*sin(y*.15+13*t)*sin(t*9)+3.6*cos(y*.27-26*t)
    shore = min(1,max(0,(t-.047)*8))
    return -1.05+min(2.4,t*12)+(first*wall+second*massif+strata)*shore


def gebirge(b,lod):
    for side,edge in ((-1,-445.05740),(1,252.71463)):
        n = (57,33,12)[lod]
        ts = ((-.010,0,.022,.049,.082,.14,.21,.28,.36,.44,.53,.62,.70,.78,.86,.94,1),
              (-.010,0,.05,.12,.22,.33,.44,.57,.70,.84,1),
              (-.010,.06,.33,.57,.76,1))[lod]
        rows = []
        for j in range(n):
            y = 20+490*(j/(n-1))**1.13
            shore = ufer(y,side)
            far = min(edge,shore+194) if side > 0 else max(edge,shore-195)
            for t in ts:
                x = shore+(far-shore)*t
                rise = min(1,(y-20)/48)
                height = -3.2 if t < 0 else -2.6+(fels(side,y,t)+2.6)*rise
                rows.append((x,y,height))
        # Die höchste Silhouette ist in allen Stufen der westliche Hauptgrat.
        peak = max(p[2] for p in rows)
        factor = (191.79776 if side < 0 else 159.3)/peak
        points = [(x,y,z*factor if z>0 else z) for x,y,z in rows]
        m = len(ts)
        faces = []
        for j in range(n-1):
            for i in range(m-1):
                a = j*m+i
                tris = ((a,a+1,a+m+1),(a,a+m+1,a+m)) if (j+i)%2 else ((a,a+1,a+m),(a+1,a+m+1,a+m))
                faces.extend(f if side>0 else f[::-1] for f in tris)
        start = b.add(points,faces,0x697565,True)
        for k,(x,y,z) in enumerate(points):
            t = ts[k%m]
            moss = .5+.5*sin(.092*y+22*t)
            cleavage = .5+.5*cos(.107*y+41*t-.055*z)
            stone = mische(linear(0x4F5A58),linear(0x989489),.12+.48*moss+.28*cleavage)
            grass = mische(linear(0x405C4B),linear(0x778361),moss)
            rgb = mische(grass,stone,min(1,max(0,(z-18)/34)))
            snow = min(1,max(0,(z-79-20*cos(y*.12+19*t)-21*sin(y*.071-13*t))/14))
            rgb = mische(rgb,linear(0xEFF3EF),snow*(.66+.34*cleavage))
            if t < .04:
                rgb = mische(linear(0x99978A),rgb,max(0,t/.04))
            b.paint[start+k] = mische(rgb,linear(0xA1B8CC),.58*(y/510)**1.28)


def talende(b,lod):
    n = (19,11,5)[lod]
    points = []
    for row in range(3):
        for i in range(n):
            t = i/(n-1)
            x = -413+t*380
            crest = 53+22*sin(t*6.2)+12*sin(t*13.4)+7*cos(t*31)
            points.append((x, (472,496,510)[row], (-2.8,crest*.54,crest)[row]))
    faces = [(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(2) for i in range(n-1)]
    start = b.add(points,faces,0x80939B,True)
    for i,(_,_,z) in enumerate(points):
        b.paint[start+i] = mische(linear(0x899BA6),linear(0xD2DFE8),max(0,min(1,(z-36)/42)))


def nadelwald(b,lod):
    ground = BVHTree.FromPolygons(b.points,b.faces)
    rng = Random(966)
    for i in range((38,14,2)[lod]):
        side = 1 if i%2 else -1
        y = rng.uniform(48,290)
        x = ufer(y,side)+side*rng.uniform(7,28)
        if side > 0 and y < 183 and x < 82 or side < 0 and y < 111 and x > -63:
            continue
        point = ground.ray_cast((x,y,210),(0,0,-1))[0]
        if point is None:
            continue
        h = rng.uniform(4.0,8.0)
        n = (6,5,4)[lod]
        phase = rng.random()*tau
        rows = [(.04,.04),(.13,.25),(.43,.13),(.36,.21),(.68,.085),(.61,.15),(.99,.004)]
        if lod:
            rows = [(.04,.04),(.17,.24),(.48,.16),(.99,.004)]
        rings = [[(x+r*h*cos(j*tau/n+phase),y+r*h*sin(j*tau/n+phase),
                   point.z+h*(z+.028*sin(j*4+phase))) for j in range(n)] for z,r in rows]
        b.loft(rings,(0x39594C,0x4C6758,0x466453)[i%3])


def kraftwerk(b,lod,lights):
    x,y = 64,25
    b.box((x,y,2.77),(14,10,9.20),0xABADA2)
    b.box((x,y+.05,7.53),(14.8,10.2,.36),0x526266)
    b.pane(x,19.95,.32,9.8,4.2,0x5D706C)
    if lod < 2:
        for i in range(6):
            b.pane(58.35+i*2.23,19.96,5.23,1.52,1.34,0x657A7D)
        for k in range(3):
            b.pane(x-3.1+k*3.1,19.945,.32,.115,4.2,0xA5AD9F)
    arc = [(40+34*i/(8,5,2)[lod], 133+6*(2*i/(8,5,2)[lod]-1)**2)
           for i in range((8,5,2)[lod]+1)]
    for (x1,y1),(x2,y2) in zip(arc,arc[1:]):
        points = [(xx,yy+off,h) for xx,yy in ((x1,y1),(x2,y2))
                  for off,h in ((-5,-2.1),(2,-2.1),(1.6,33),(-1.6,33))]
        b.add(points,[(0,4,7,3),(3,7,6,2),(2,6,5,1)],0xA0A59F)
        if lod < 2:
            b.add([(xx,yy+off,h) for xx,yy in ((x1,y1),(x2,y2)) for off,h in
                   ((-1.94,32.62),(-1.94,33.18),(1.85,33.18))],
                  [(0,3,4,1),(1,4,5,2)],0xBBC0B4)
            b.box((x1,y1-1.65,33.69),(.18,.18,1.05),0x445C5D)
            b.add([(xx,yy-1.65,z) for xx,yy in ((x1,y1),(x2,y2)) for z in (34.08,34.21)],
                  [(0,2,3,1)],0x54696A)
    # Eigenes Oberwasser liegt auf Stauhöhe. Unterwasser läuft in die Wasserfläche des Standorts.
    b.add([(40,139.8,31.7),(57,135.2,31.7),(74,139.8,31.7),(83,176,31.7),(49,176,31.7)],
          [(0,1,2,3,4)],0x68898D)
    for sign,x in ((-1,40),(1,74)):
        bank = [(-.9,122),(.43,133),(1,145),(1,177),(.1,186),(-1.3,178),(-1.45,140)]
        if lod==2:
            bank = [bank[i] for i in (0,2,3,5)]
        rows = []
        for level,radius in ((-2.8,18),(18,10),(35,5.6)):
            row = [(x-sign*dx*radius,y+.18*level*cos(i*2.9)-max(0,148-y)*max(0,1-level/31)*.72,
                    level+(min(1,max(0,level/25))*(1.9+3.6*sin(i*3.9+x))))
                   for i,(dx,y) in enumerate(bank)]
            rows.append(row if sign<0 else row[::-1])
        if lod==2:
            rows = [rows[0],rows[-1]]
        start = b.loft(rows,0x768079,False)
        for i in range(start,len(b.points)):
            j = i-start
            band = j//len(bank)
            c = (0x686F6D,0x8B8D82,0x738064)[band*2 if lod==2 else band]
            b.paint[i] = tuple(v*(.86+.17*cos(j*2.3)) for v in linear(c))
    b.loft([[(x,y,h) for x,y in ((42,174),(84,173),(96,190),(39,197))]
            for h in (-2.4,32.4)],0x75816F,False)
    if lod < 2:
        # Das rechte Widerlager geht mit Schuttfächern und Felsbänken in den Berghang über.
        b.add([(68,120,-2),(78,108,-2),(112,114,1),(135,155,40),(113,189,37),(77,184,32),
               (75,145,35),(87,139,27),(97,155,30)],
              [(0,1,7,6),(1,2,7),(2,3,8,7),(3,4,8),(4,5,6,8),(6,7,8)],0x778477,True)
    for x in (60.8,66.1):
        route = [(x,29.8,2.8),(x,50,5.4),(x-2.6,91,16.3),(x-4.4,133.7,26)]
        for a,end in zip(route,route[1:]):
            b.pipe(a,end,1.25,1.25,(12,8,4)[lod],0x71898C)
        if lod < 2:
            for a,end in zip(route,route[1:]):
                for t in (.23,.66):
                    p = mische(a,end,t)
                    b.pipe(p,mische(a,end,t+.014),1.37,1.37,10,0x465F66)
                    b.box((p[0],p[1],(p[2]-2)/2),(3.25,1.45,p[2]+2),0x8B938A)
    for x in (49,65):
        y = 133+6*((x-57)/17)**2
        b.box((x,y-1.42,34.02),(.31,.31,2.80),0x505E60)
        if lights:
            lights.box((x,y-1.58,35.36),(.86,.46,.39),"led_gelb")


def boote(b,lod,lights):
    for i,(x,y,w,d) in enumerate(HUETTEN):
        z = 2.92
        b.box((x,y,.46),(w,d,4.92),(0x994E40,0x9E6C52,0xA55543,0x855446)[i])
        ridge = [(x-w*.54,z),(x,z+1.79),(x+w*.54,z)]
        pts = [(px,yy,pz) for yy in (y-d/2-.23,y+d/2+.23) for px,pz in ridge]
        b.add(pts,[(0,2,1),(3,4,5)],0x955142)
        b.add(pts,[(0,1,4,3),(1,2,5,4)],0x4D5554)
        b.pane(x,y-d/2-.01,1.02,1.50,1.31,0xE3DFCF)
        if lod < 2:
            b.box((x+w*.31,y+.36,z+1.23),(.39,.46,1.2),0x65655F)
            for dx in (-1,1):
                b.pane(x+dx*(w*.5-.09),y-d/2-.015,-.85,.14,3.77,0xC8C5AE)
        if lights:
            for dx in (-.34,.34):
                lights.pane(x+dx,y-d/2-.024,1.19,.54,.96,"led_gelb")
    b.box((-41,78,-.60),(15,2.40,.46),0x907B60)
    if lod < 2:
        hull = [(-.83,-2.1),(.72,-2.1),(.99,.48),(.58,1.39),(0,2.23),(-.64,1.42),(-.98,.44)]
        b.loft([[(-33.2+x*k,76+y*k,z) for x,y in hull] for k,z in ((.67,-1.89),(1,-1.10))],
               0xD1CCB5,False,caps=False)
        b.loft([[(-33.2+x*k,76+y*k,z) for x,y in hull] for k,z in ((1,-1.10),(.78,-1.54))],
               0x796E56,False)
        b.box((-33.2,75.72,-1.17),(1.72,.35,.08),0xB6A583)
        for x in (-47,-42,-37,-34):
            for y in (77.1,78.9):
                b.pipe((x,y,-3.1),(x,y,-.4),.15,.15,6,0x6E6553)


def build():
    lights = Baugruppe()
    for lod in range(3):
        land = Baugruppe()
        gebirge(land,lod)
        talende(land,lod)
        nadelwald(land,lod)
        kraftwerk(land,lod,lights if lod==0 else None)
        boote(land,lod,lights if lod==0 else None)
        land.object(NAME+suffix(lod))
    lights.object("led_fjord")


def preview(engine):
    # Die große Fjordoberfläche baut die Engine. Im Studio ersetzt sie diese einzelne Fläche.
    water = Baugruppe()
    water.add([(-550,-65,-1.6),(550,-65,-1.6),(550,530,-1.6),(-550,530,-1.6)],[(0,1,2,3)],0x3D6675)
    plane = water.object("Unterwasser")
    from lib.finish import AO
    plane.data.attributes.new(AO,"FLOAT","POINT").data.foreach_set("value",[1.]*4)
    preview_view(NAME,engine,(5,-88,24),(4,207,47),0,(1060,620),lens=23)
