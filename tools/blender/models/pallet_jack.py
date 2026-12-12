"""Handhubwagen mit Tandemrollen, Pumpenblock und gelochter Gabelbrücke."""

from lib import cable, cylinder, lathe
from lib.neu_gewerbe import axle, levels, panel, prism, rod, studio


def detail(lod,stage):
    n=(20,12,8)[lod]
    yellow="lack_gelb"
    for sign,side in ((-1,"l"),(1,"r")):
        x=sign*.195
        prism("Gabelrücken","XY",[(x-.079,-.731),(x-.053,-.800),(x+.052,-.800),(x+.080,-.730),
              (x+.080,.300),(x-.080,.300)],.083,.112,yellow)
        for dx in (-.070,.070):
            prism("Umgelegte Zinkenwange","YZ",[(-.765,.083),(-.715,.050),(-.51,.049),(.28,.067),
                  (.28,.094),(-.765,.094)],x+dx-.008,x+dx+.008,yellow)
        for i,y in enumerate((-.654,-.548)):
            pivot=axle("load_"+side+str(i),(x,y,.041),sign,stage,lod)
            cylinder("Lastrolle",(0,0,0),.041,.087,"kunststoff_beige",n).parent=pivot
        pivot=axle("steer_"+side,(sign*.107,.511,.093),sign,stage,lod)
        cylinder("Lenkrad",(0,0,0),.093,.072,"gummi",n).parent=pivot
        if lod<2:
            cylinder("Lenkradnabe",(0,0,.038),.044,.009,"zink",n).parent=pivot
        prism("Brückenwange","YZ",[(.162,.089),(.342,.082),(.445,.222),(.416,.287),(.304,.303)],
              x-.055,x+.055,yellow)
    panel("Gabeljoch",(0,.304,.191),(.523,.096,.160),yellow,.014 if lod==0 else 0)
    cylinder("Drehkranz",(0,.504,.183),.123,.046,"gusseisen",n)
    lathe("Pumpenblock",(0,.499,.201),[(.076,0),(.080,.044),(.068,.135),(.048,.148)] if lod<2 else [(.076,0),(.048,.148)],"gusseisen",n)
    rod("Pumpenkolben",(0,.498,.343),(0,.445,.425),.030,"chrom",n)
    rod("Deichselrohr",(0,.489,.318),(0,.660,1.002),.023,"gusseisen",n)
    cable("Umlaufender Griff",[(0,.661,.994),(-.115,.683,1.018),(-.167,.720,1.117),(-.140,.746,1.180),
          (.140,.746,1.180),(.167,.720,1.117),(.115,.683,1.018),(0,.661,.994)],.020,"gummi",
          bend=.027 if lod<2 else 0,sides=(10,6,4)[lod])
    if lod<2:
        rod("Absenkklinke",(.094,.698,1.051),(.102,.730,1.148),.010,"lack_rot",8)
        cylinder("Pumpenbolzen",(0,.488,.328),.023,.154,"zink",12,(1,0,0))
    if lod==0:
        for x in (-.195,.195):
            for y in (-.654,-.548):
                cylinder("Achsstummel",(x+.075,y,.060),.009,.012,"zink",8,(1,0,0))
        cable("Ventilzug",[(.098,.710,1.078),(.024,.654,.951),(.022,.520,.385),(.059,.498,.299)],
              .0035,"stahl",bend=.018,sides=6)


def build():
    levels("pallet_jack",(-.195,-.242,.101),detail)


def preview(engine):
    studio("pallet_jack",engine,(-1.17,-1.23,.77))
