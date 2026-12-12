"""Beidseitig abgestützte Stufenleiter mit Spreizgelenk und gerillten Tritten."""

from mathutils import Quaternion
from lib import cylinder
from lib.neu_gewerbe import beam, levels, panel


def detail(lod, stage):
    for side in (-1,1):
        for face in (-1,1):
            x0, x1 = side*.219, side*.169
            beam("Strangpressholm",(x0,face*.515,.045),(x1,face*.046,1.838),.042,.059,"alu")
            panel("Gummischuh",(x0,face*.515,.026),(.062,.070,.052),"gummi",(.008,.003,0)[lod])
        panel("Gelenklasche",(side*.179,0,1.815),(.038,.177,.116),"lack_blau",.007 if lod==0 else 0)
        cylinder("Gelenkniet",(side*.200,0,1.822),.021,.010,"zink",(16,10,6)[lod],(1,0,0))
        beam("Spreizband vorn",(side*.200,-.308,.83),(side*.200,.016,.79),.013,.028,"zink")
        beam("Spreizband hinten",(side*.200,.016,.79),(side*.200,.307,.83),.013,.028,"zink")
    for i in range(6):
        z = .285 + i*.256
        t = (z-.045)/1.793
        y = -.515+.469*t
        width = .44-.10*t
        panel("Trittprofil",(0,y,z),(width,.119,.034),"alu")
        if lod < 2:
            for j in range(5 if lod==0 else 2):
                panel("Trittrille",(0,y-.045+.019*j,z+.0177),(width-.010,.004,.0015),"zink")
        if lod == 0:
            for side in (-1,1):
                cylinder("Blindniet",(side*width*.504,y,z),.006,.012,"edelstahl",10,(1,0,0))
    for z in (.37,1.12):
        y = .515-.469*(z-.045)/1.793
        panel("Stützstrebe",(0,y,z),(.396,.029,.045),"alu")
    panel("Podest",(0,-.014,1.871),(.400,.265,.058),"lack_blau",(.010,.004,0)[lod])
    if lod < 2:
        for j in range(6):
            panel("Riffelung",(0,-.113+j*.038,1.899),(.36,.009,.002),"gummi")


def build():
    # Quaternion des ursprünglichen schrägen Holmes in Blender-Koordinaten.
    rot = Quaternion((.04565262,.00570098,.12378384,.99124211)).normalized()
    levels("ladder",(-.197,-.2915,.9395),detail,rotation=rot)
