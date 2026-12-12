"""Sanitätsstation mit abnehmbarem Verbandkoffer und zwei Augenduschen."""

from math import pi
from lib import cylinder, handle, lathe
from lib.neu_gewerbe import lettering, levels, panel, prism, studio


def cross(x,y,z,r):
    a = .34*r
    points = [(-a,-r),(a,-r),(a,-a),(r,-a),(r,a),(a,a),(a,r),(-a,r),(-a,a),(-r,a),(-r,-a),(-a,-a)]
    prism("Rettungszeichen","XZ",[(x+u,z+v) for u,v in points],y-.001,y,"blech_weiss")


def detail(lod, stage):
    n = (20,12,6)[lod]
    panel("Montagetafel",(0,.076,.45),(1.2,.028,.9),"blech_weiss",(.011,.005,0)[lod])
    panel("Beschriftungsstreifen",(0,.058,.778),(1.16,.009,.176),"lack_gruen")
    cross(-.473,.052,.778,.058)
    panel("Wandhalter",(-.263,.043,.337),(.49,.042,.326),"zink")
    panel("Kofferschale",(-.263,-.019,.328),(.502,.103,.341),"kunststoff_rot",(.031,.017,0)[lod])
    panel("Deckeldichtung",(-.263,-.065,.328),(.498,.012,.329),"gummi",.008 if lod<2 else 0)
    panel("Kofferdeckel",(-.263,-.073,.328),(.492,.027,.317),"kunststoff_rot",(.013,.006,0)[lod])
    panel("Kennzeichnung",(-.263,-.087,.33),(.15,.003,.15),"lack_gruen")
    cross(-.263,-.089,.33,.053)
    if lod==2:
        panel("Tragegriff",(-.263,-.026,.523),(.205,.028,.082),"gummi")
    else:
        grip = handle("Tragebügel",(-.263,-.026,.488),.195,.078,.012,"gummi")
        grip.rotation_euler.x = -pi/2
    for x in (-.444,-.082):
        panel("Schnappverschluss",(x,-.066,.475),(.047,.046,.048),"kunststoff_beige")
    panel("Flaschenhalter",(.296,.035,.329),(.397,.052,.36),"lack_gruen",.01 if lod==0 else 0)
    for x in (.202,.395):
        panel("Fußschale",(x,-.015,.181),(.144,.143,.070),"kunststoff_blau",.008 if lod==0 else 0)
        lathe("Spülflasche",(x,-.016,.208),[(.045,0),(.054,.010),(.054,.161),(.049,.182),(.025,.205)],
              "kunststoff_weiss",n)
        lathe("Augenmuschel",(x,-.016,.412),[(.024,0),(.024,.020),(.045,.048),(.043,.061)],
              "kunststoff_blau",n)
        if lod < 2:
            cylinder("Flaschenband",(x,-.016,.314),.0545,.060,"lack_blau",n)
    if lod == 0:
        lettering("ERSTE HILFE",(.022,.052,.742),.100,"blech_weiss")
        lettering("AUGENSPÜLUNG",(.298,.055,.560),.034,"lack_gruen")
        for x in (-.57,.57):
            for z in (.034,.867):
                cylinder("Befestigung",(x,.051,z),.008,.008,"edelstahl",12,(0,-1,0))
    elif lod == 1:
        lettering("ERSTE HILFE",(.022,.052,.742),.100,"blech_weiss")


def build():
    levels("safety_board",(0,.076,.45),detail)


def preview(engine):
    studio("safety_board",engine,(-.42,-1,.24))
