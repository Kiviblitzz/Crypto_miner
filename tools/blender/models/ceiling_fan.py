"""Vier profilierte Holzflügel mit geschwungenen Haltearmen und Glasglocke."""

from math import cos, sin, tau
from lib import cylinder, lathe, mesh
from lib.neu_gewerbe import levels, merge, suffix, studio


def detail(lod, stage):
    n = (24,12,8)[lod]
    lathe("Deckenbaldachin",(0,0,.292),[(.033,0),(.052,.006),(.078,.029),(.080,.053),(.075,.062)],"lack_grau",n)
    cylinder("Hängerohr",(0,0,.241),.014,.116,"edelstahl",n)
    lathe("Glockenmotor",(0,0,.07),[(.088,0),(.125,.012),(.149,.038),(.149,.079),(.140,.095),
          (.099,.117),(.039,.128)],"lack_grau",n)
    lathe("Opalglas",(0,0,0),[(.035,0),(.070,.009),(.094,.028),(.105,.058),(.104,.076)],"keramik",n)
    if lod < 2:
        cylinder("Fassungsring",(0,0,.075),.109,.014,"messing",n)
        for i in range((12,6)[lod]):
            a=i*tau/(12,6)[lod]
            vent = cylinder("Kühlöffnung",(.123*cos(a),.123*sin(a),.164),.006,.0025,"gusseisen",8)
            vent.rotation_euler.y = .3*cos(a)
    blades = cylinder("blades"+suffix(lod),(0,0,.131),.154,.019,"messing",n)
    blades.parent = stage
    parts=[]
    for arm in range(4):
        angle = tau*arm/4
        def sweep(name, shape, thickness, mat):
            verts=[(r*cos(angle)-t*sin(angle),r*sin(angle)+t*cos(angle), .17*t+z)
                   for z in (-thickness/2,thickness/2) for r,t in shape]
            k=len(shape)
            return mesh(name,verts,[tuple(reversed(range(k))),tuple(range(k,k*2))]+
                        [(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)],mat)
        parts.append(sweep("Flügelbeschlag",[(.127,-.017),(.182,-.034),(.241,-.056),(.272,-.033),
            (.210,.010),(.135,.021)],.012,"messing"))
        parts.append(sweep("Gedrehtes Blatt",[(.204,-.045),(.302,-.058),(.505,-.030),(.576,-.010),
            (.600,.009),(.598,.063),(.579,.080),(.533,.084),(.331,.064),(.230,.040),(.202,.012)],
            .010,"holz_dunkel"))
        if lod < 2:
            for r,t in ((.231,-.015),(.258,.003)):
                parts.append(cylinder("Linsenkopfschraube",(r*cos(angle)-t*sin(angle),
                             r*sin(angle)+t*cos(angle),-.006+t*.17),.007,.004,"messing",(10,6)[lod]))
    merge(parts,"spin_fluegel"+suffix(lod),(0,0,0),blades)


def build():
    levels("ceiling_fan",(0,0,.292),detail)


def preview(engine):
    studio("ceiling_fan",engine,(-.7,-1,-.65))
