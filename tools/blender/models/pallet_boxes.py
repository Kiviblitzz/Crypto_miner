"""Kreuzgestapelte Versandkartons auf einer Vierwegepalette."""

from lib import empty, mesh
from lib.neu_gewerbe import levels, pallet, panel, studio, transparent


def base(lod,stage):
    pallet((0,0,0),1.2,.8,.144,lod)
    if lod==0:
        from lib import cylinder
        for x in (-.523,0,.523):
            for y in (-.335,-.167,0,.167,.335):
                cylinder("Nagelkopf",(x,y,.1441),.0035,.0006,"gusseisen",8)


def load(lod,stage):
    for row in range(3):
        count=3 if row==1 else 2
        w=1.056/count
        z=.144+row*.319
        for col in range(count):
            x=(col+.5-count/2)*w
            for y in (-.177,.177) if lod<2 else (0,):
                d=.349 if lod<2 else .703
                panel("Faltkarton",(x,y,z+.1585),(w-.004,d,.317),"karton",.003 if lod==0 else 0)
                if lod<2:
                    panel("Klebeband",(x,y,z+.3175),(.041,d,.001),"holz")
                    if y<0:
                        panel("Bandende",(x,y-d/2-.0006,z+.278),(.041,.0012,.078),"holz")
                        if lod==0 and (row+col)%2==0:
                            panel("Versandlabel",(x+.071,y-d/2-.001,z+.197),(.098,.0018,.071),"papier")
                            for i in range(9):
                                panel("Strichcode",(x+.042+i*.007,y-d/2-.0021,z+.199),
                                      (.002+(i%3)*.0008,.0007,.030),"gusseisen")
    for x in (-.309,.309):
        panel("Umreifung oben",(x,0,1.103),(.021,.719,.004),"lack_gruen")
        for y in (-.356,.356):
            panel("Spannband",(x,y,.626),(.021,.004,.954),"lack_gruen")
    if lod<2:
        outline=[(-.532,-.322),(-.504,-.359),(.505,-.359),(.532,-.319),
                 (.532,.318),(.501,.359),(-.501,.359),(-.532,.318)]
        turns=(4,2)[lod]
        for j in range(turns):
            z=.163+.920*j/turns
            verts=[(x,y,z+dz+.012*(i%3)) for dz in (0,.890/turns) for i,(x,y) in enumerate(outline)]
            wrap=mesh("Wickelfolie",verts,[(i,(i+1)%8,(i+1)%8+8,i+8) for i in range(8)],"folie")
            wrap.parent=stage


def build():
    transparent("folie",.28)
    levels("pallet_basis",(0,-.345,.011),base,parent=empty("pallet"))
    levels("load_basis",(-.263,-.177,.307),load,parent=empty("load"))


def preview(engine):
    studio("pallet_boxes",engine,(-1,-1.7,.95))
