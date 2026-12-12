"""Dreiflaschenwagen mit Stahlwanne, Ventilkappen und vorgelegter Sicherungskette."""

from math import cos, sin, tau
from lib import cable, cylinder, lathe, mesh
from lib.neu_gewerbe import band, levels, panel, studio


def detail(lod,stage):
    n=(24,12,8)[lod]
    panel("Schaufel",(0,-.008,.032),(.932,.317,.034),"zink")
    for x in (-.469,.469):
        panel("Bodenauflage",(x,-.008,.018),(.049,.317,.036),"gummi")
        cylinder("Transportrad",(x,.070,.105),.105,.062,"gummi",n,(1,0,0))
        if lod<2:
            cylinder("Radnabe",(x,.070,.105),.047,.063,"zink",12,(1,0,0))
        panel("Rahmenholm",(x,.134,.818),(.045,.039,1.461),"lack_blau")
    for z in (.406,1.108,1.510):
        panel("Querbügel",(0,.131,z),(.941,.040,.051),"lack_blau")
    for i,x in enumerate((-.317,0,.317)):
        color=("lack_grau","lack_blau","lack_grau")[i]
        contour=[(.107,0),(.127,.017),(.137,.055),(.137,1.156),(.134,1.207),
                 (.123,1.267),(.095,1.319),(.056,1.351),(.032,1.364)]
        if lod==2:
            contour=[contour[j] for j in (0,2,3,6,8)]
        band("Druckflasche",(x,-.018,.050),contour,[color if j<3 else "blech_weiss" for j in range(len(contour)-1)],n)
        cap=[(.046,0),(.051,.014),(.050,.092),(.043,.115),(.023,.126)]
        lathe("Ventilschutzkappe",(x,-.018,1.412),cap if lod<2 else [cap[0],cap[2],cap[-1]],"lack_gruen",n)
        if lod<2:
            panel("Kappenöffnung",(x,-.067,1.468),(.043,.004,.046),"gusseisen",.002 if lod==0 else 0)
            cylinder("Standring",(x,-.018,.084),.132,.042,"gusseisen",n)
            panel("Prüfetikett",(x,-.155,1.024),(.087,.004,.138),"papier")
        if lod==0:
            for j in range(4):
                panel("Prüffeld",(x,-.158,1.056-j*.020),(.053-j*.005,.001,.005),"lack_blau")
    if lod<2:
        cable("Schiebegriff",[(-.469,.135,1.524),(-.469,.135,1.643),(-.425,.135,1.684),
              (.425,.135,1.684),(.469,.135,1.643),(.469,.135,1.524)],.015,"lack_blau",bend=.035,sides=8)
        cable("Seitliche Kette links",[(-.469,.133,.823),(-.466,-.097,.792),(-.44,-.146,.773)],
              .006,"zink",bend=.021,sides=6)
        cable("Seitliche Kette rechts",[(.469,.133,.823),(.466,-.097,.792),(.44,-.146,.773)],
              .006,"zink",bend=.021,sides=6)
        if lod==0:
            verts,faces=[],[]
            for i in range(28):
                x=-.441+.0326*i
                z=.726+.046*(x/.441)**2
                off=len(verts)
                for r in (1,.58):
                    for j in range(8):
                        a=tau*j/8
                        verts.append((x+.023*r*cos(a),-.156-.004*r*sin(a),z+(.013 if i%2 else .006)*r*sin(a)))
                faces.extend((off+j,off+(j+1)%8,off+(j+1)%8+8,off+j+8) for j in range(8))
            mesh("Sicherungskette",verts,faces,"zink")
        else:
            cable("Sicherungskette",[(-.44,-.148,.773),(0,-.158,.726),(.44,-.148,.773)],.007,"zink",bend=.02,sides=6)
    else:
        panel("Schiebegriff",(0,.135,1.68),(.964,.025,.038),"lack_blau")
        for x in (-.469,.469):
            panel("Griffstütze",(x,.135,1.583),(.026,.026,.172),"lack_blau")


def build():
    levels("gas_cylinders",(-.470,.156,.795),detail)


def preview(engine):
    studio("gas_cylinders",engine,(-.65,-1.40,.55))
