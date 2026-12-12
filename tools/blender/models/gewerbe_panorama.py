"""Gewerbehof einer Metallwerkstatt mit Sheddach, Kesselhaus und Mittelspannungsleitung."""

from math import cos, sin, tau
from random import Random

from lib.neu_kulisse import Baugruppe, preview_view, suffix

NAME = "gewerbe_panorama"


def werkhalle(b, lod):
    x, w, front, back, traufe = -3.60, 10.1, -.02, 2.25, 3.40
    b.box((x,(front+back)/2,(traufe+.07)/2), (w,back-front,traufe-.07), 0xA49F8D)
    for i in range(4):
        left = x-w/2+i*w/4
        profile = [(left,traufe), (left+w/4-.22,traufe+1.12), (left+w/4,traufe)]
        pts = [(px,y,z) for y in (front-.07,back+.04) for px,z in profile]
        b.add(pts, [(0,2,1), (3,4,5)], 0x929185)
        b.add(pts, [(0,1,4,3)], 0x626E6B)
        b.add(pts, [(1,2,5,4)], 0xA8BEBC)
        if lod < 2:
            for j in range(4):
                t = (j+.5)/4
                b.pipe((left+(w/4-.22)*t,front-.07,traufe+1.12*t),
                       (left+(w/4-.22)*t,back+.04,traufe+1.12*t), .019,.019,4,0x82908A)
    for i in range(4):
        cx = -7.29+2.42*i
        b.pane(cx,front-.01,2.38,1.98,.70,0x536565)
        if lod < 2:
            for k in (-1,0,1):
                b.pane(cx+k*.49,front-.018,2.38,.034,.70,0xC0BCAD)
            b.pane(cx,front-.021,2.80,1.98,.032,0xC0BCAD)
    for cx in (-6.10,-2.36):
        b.pane(cx,front-.013,.09,2.10,2.05,0x576F72)
        if lod < 2:
            for j in range(8):
                b.pane(cx,front-.024,.18+j*.239,2.05,.021,0x84938C)
            for s in (-1,1):
                b.box((cx+s*1.12,front-.05,1.17),(.093,.14,2.2),0xABA995)
    if lod == 0:
        for i in range(13):
            b.pane(-8.37+i*.76,front-.007,3.14,.026,.26,0x7E8275)
        for cx in (-6.10,-2.36):
            for s in (-1,1):
                b.pipe((cx+s*1.22,-.37,.07),(cx+s*1.22,-.37,.81),.072,.072,8,0xBD994D)
                b.pipe((cx+s*1.22,-.37,.53),(cx+s*1.22,-.37,.62),.074,.074,8,0x554F45)


def kesselhaus(b,lod):
    b.box((4.68,1.21,1.42),(6.85,2.22,2.70),0xAA7F66)
    b.box((4.68,1.16,2.83),(7.05,2.33,.16),0x747B73)
    b.pane(3.28,.092,.35,2.55,1.65,0x596760)
    for i in range(3 if lod < 2 else 1):
        b.pane(2.46+i*.82,.082,.35,.048,1.65,0xBCB3A1)
    x,y = 5.79,1.27
    for z,top,rad,r2,color in ((2.91,3.49,.62,.48,0x9E7361),(3.49,6.78,.48,.318,0xA27057),
                               (6.78,7.88,.318,.288,0xB1846C),(7.88,8,.325,.325,0x756D62)):
        b.pipe((x,y,z),(x,y,top),rad,r2,(20,12,6)[lod],color)
    if lod < 2:
        for j in range(6):
            z = 3.8+j*.66
            r = .48-(z-3.49)*.162/3.29 if z <= 6.78 else .318-(z-6.78)*.03/1.10
            b.pipe((x,y,z),(x,y,z+.04),r+.010,r+.009,(20,12)[lod],0x6E6860)
        b.pipe((x,y,7.998),(x,y,8),.252,.252,12,0x4C4D48)
        b.pane(6.7,.085,.09,1.10,1.97,0x7A8477)
    if lod == 0:
        for dx in (-.123,.123):
            b.pipe((x+dx,y-.57,3.26),(x+dx,y-.432,7.36),.018,.018,6,0x61675F)
        for j in range(15):
            b.box((x,y-.57+j*.009,3.34+j*.278),(.246,.031,.023),0x7C8279)


def mast(b,x,y,h,lod):
    def width(t):
        return .39*(1-t)+.115*t
    for side in (-1,1):
        a,bend = (x+side*width(0),y,.065),(x+side*width(1),y,h)
        b.pipe(a,bend,.049,.028,(6,5,3)[lod],0x75837E)
    for j in range((5,4,2)[lod]):
        n = (5,4,2)[lod]
        t,k = j/n,(j+1)/n
        for sign in (-1,1):
            b.pipe((x+sign*width(t),y,.065+(h-.065)*t),
                   (x-sign*width(k),y,.065+(h-.065)*k),.026,.018,3,0x83908A)
    b.box((x,y,h-.12),(1.72,.13,.115),0x74817B)
    if lod < 2:
        for s in (-1,1):
            b.pipe((x+s*.76,y,h-.07),(x+s*.76,y,h+.18),.085,.06,8,0xB4BBB0)


def baum(b,x,y,h,lod,seed):
    rng = Random(seed)
    b.pipe((x,y,.07),(x+.07,y,h*.78),h*.052,.035,(7,5,3)[lod],0x716554)
    for k in range((6,4,1)[lod]):
        a = k*2.39
        spread = .23*h if k else 0
        cx,cy = x+cos(a)*spread, y+sin(a)*spread*.43
        cz = h*(1 if k==0 else .70+.12*rng.random())
        radius = h*(.43 if lod==2 else .275)
        n = (8,6,5)[lod]
        rings = [[(cx+radius*factor*cos(i*tau/n+phase),cy+.56*radius*factor*sin(i*tau/n+phase),
                   cz+radius*(z+.13*rng.uniform(-1,1))) for i in range(n)]
                 for factor,z,phase in ((.33,-.94,0),(.97,-.33,.25),(.85,.45,0),(.26,.86,.24))]
        start = b.loft(rings,(0x6F805C,0x75875E,0x687D5B)[k%3])
        for i in range(start,len(b.points)):
            base = b.paint[i]
            bright = .80+.31*((i-start)//n)/3
            b.paint[i] = tuple(c*bright for c in base)


def build():
    for lod in range(3):
        b = Baugruppe()
        b.box((0,0,.035),(20,4.7,.07),0x918F81)
        werkhalle(b,lod)
        kesselhaus(b,lod)
        for x,h in ((-8.92,5.23),(2.14,5.83)):
            mast(b,x,-.56,h,lod)
        if lod < 2:
            for offset in (-.76,.76):
                points = [(-8.92+11.06*t+offset,-.56,5.41+.6*t-.96*t*(1-t)) for t in (0,.25,.5,.75,1)]
                for a,c in zip(points,points[1:]):
                    b.pipe(a,c,.013,.013,4,0x555C58)
        for i,(x,y,h) in enumerate(((-8.68,.68,2.64),(.08,-1.02,2.51),(8.44,.52,3.38))):
            baum(b,x,y,h,lod,167+i)
        # Zaunfelder lassen die breite Zufahrt vor dem linken Rolltor frei.
        for left,right in ((-9.85,-7.49),(-4.76,9.85)):
            n = round((right-left)/2.3)
            for i in range(n+1):
                x = left+(right-left)*i/n
                b.box((x,-1.89,.681),(.073,.073,1.23),0x62746B)
            for z in (.37,1.12):
                b.box(((left+right)/2,-1.88,z),(right-left,.039,.037),0x748279)
            if lod < 2:
                for i in range(round((right-left)/(.27 if lod==0 else .54))):
                    x = left+.17+i*(.27 if lod==0 else .54)
                    b.box((x,-1.87,.69),(.024,.024,1.07),0x87938A)
        b.object(NAME+suffix(lod))


def preview(engine):
    preview_view(NAME,engine,(-3,-25,8.35),(0,0,3.7),22.2,(1050,510))
