"""Doppelspind mit vorgezogenen Türfalzen, Drehriegel und Hutablage."""

from lib import cylinder, empty, louvers
from lib.neu_gewerbe import lettering, levels, merge, panel, studio


def door(lod,stage,sign):
    x = -sign*.278
    hinge=empty("Türscharnier",(x,-.207,0),stage)
    hinge.rotation_euler.z = 0 if sign==1 else .22
    c = sign*.136
    parts=[panel("Abgekantete Front",(c,0,.936),(.272,.020,1.682),"lack_gruen",.004 if lod==0 else 0)]
    for z in (.294,1.58):
        parts.append(panel("Lüftungsausschnitt",(c,-.011,z),(.17,.003,.090),"gusseisen"))
        if lod<2:
            parts.append(louvers("Gestanzte Schlitze",(c,-.017,z),(.17,.012,.089),"lack_gruen",count=6,coarse=lod==1))
    parts.append(cylinder("Riegelrosette",(sign*.200,-.019,.946),.023,.019,"edelstahl",(18,10,6)[lod],(0,-1,0)))
    parts.append(panel("Drehknebel",(sign*.200,-.025,.941),(.016,.006,.052),"gummi"))
    if lod<2:
        parts.append(panel("Etikettenrahmen",(c,-.012,1.407),(.099,.006,.045),"alu"))
        parts.append(panel("Namensschild",(c,-.016,1.407),(.085,.003,.031),"papier"))
    if lod==0:
        parts.append(lettering("01" if sign==1 else "02",(c,-.0178,1.396),.030,"gusseisen"))
    merge(parts,"Spindtür",(c,0,.936),hinge)


def detail(lod,stage):
    panel("Dach",(0,0,1.782),(.60,.480,.036),"lack_grau")
    panel("Rücken",(0,.229,.923),(.580,.022,1.692),"lack_grau")
    panel("Unterboden",(0,.004,.085),(.60,.472,.045),"lack_grau")
    for x in (-.287,0,.287):
        panel("Fachwand",(x,.010,.928),(.022,.452,1.672),"lack_grau")
    for x in (-.256,.256):
        for y in (-.167,.174):
            panel("Stellfuß",(x,y,.034),(.064,.062,.068),"gusseisen")
    if lod<2:
        panel("Hutablage",(.143,.020,1.46),(.26,.401,.018),"zink")
        cylinder("Kleiderstange",(.143,.040,1.40),.009,.26,"alu",12,(1,0,0))
        for x in (-.278,.278):
            for z in (.21,1.69):
                cylinder("Türband",(x,-.211,z),.009,.08,"zink",12)
    door(lod,stage,1)
    door(lod,stage,-1)


def build():
    levels("locker",(0,.002,.073),detail)


def preview(engine):
    studio("locker",engine,(-.58,-1.50,.36))
