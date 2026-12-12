"""Kleinteilemagazin mit gestaffelten Schubkästen und beschrifteten Griffmulden."""

from lib import cylinder, mesh
from lib.neu_gewerbe import lettering, levels, merge, panel, transparent, studio


def detail(lod,stage):
    dark = "lack_blau"
    panel("Rückenchassis",(0,-.007,.20),(.586,.014,.390),dark)
    for x in (-.292,.292):
        panel("Seitenprofil",(x,-.074,.20),(.016,.148,.40),dark)
    for z in (.010,.39):
        panel("Abkantung",(0,-.074,z),(.575,.148,.020),dark)
    panes=[]
    for row in range(4):
        count=6 if row>0 else 3
        w=.568/count
        z=.064+row*.090
        panel("Laufboden",(0,-.075,z-.043),(.574,.144,.006),"lack_grau")
        for col in range(count):
            x=(col+.5-count/2)*w
            y=-.153 if (row,col)==(1,2) else -.146
            # Leicht vorgezogener transparenter Griff mit umgefalteter Lippe.
            hw=w*.5-.003
            outline=[(x-hw,y,z-.039),(x+hw,y,z-.039),(x+hw,y,z+.035),(x-hw,y,z+.035),
                     (x-hw,y-.006,z+.043),(x+hw,y-.006,z+.043)]
            panes.append(mesh("Frontfenster",outline,[(0,1,2,3),(3,2,5,4)],"glas"))
            if lod==2:
                panel("Sichtbare Füllung",(x,-.120,z-.011),(w-.014,.045,.045),"kunststoff_beige")
                continue
            for sign in (-1,1):
                panel("Schubkastenwange",(x+sign*(hw-.002),-.091,z-.009),(.004,.112,.060),"kunststoff_beige")
            panel("Grifflasche",(x,y-.003,z-.021),(w*.67,.008,.021),"kunststoff_beige")
            if lod==0:
                lettering(str(10*row+col+1).zfill(2),(x,y-.0075,z-.025),.014,"gusseisen")
                for i in range(3):
                    piece=cylinder("Aderendhülse",(x+(i-1)*w*.19,-.129+.011*(i%2),z-.028),
                                   .006,.023,("messing","kupfer","zink")[(row+col)%3],8,(1,0,0))
                    piece.rotation_mode="XYZ"
                    piece.rotation_euler.z += .22*i
            else:
                panel("Kleinteile",(x,-.125,z-.021),(w*.68,.024,.021),"messing")
    origin=(-.235,-.146,.061) if lod<2 else (0,0,0)
    merge(panes,"Schubladenglas",origin,stage)


def build():
    transparent()
    levels("parts_drawers",(0,-.007,.20),detail)


def preview(engine):
    studio("parts_drawers",engine,(-.45,-1,.38))
