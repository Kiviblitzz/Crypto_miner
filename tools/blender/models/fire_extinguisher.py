"""Aufhängelöscher mit Fußring, Pressgriff und Schlauchhalter."""

from math import cos, pi, sin
from lib import cable, cylinder, lathe, mesh, ring
from lib.neu_gewerbe import beam, levels, panel, prism, studio


def detail(lod, stage):
    n = (32,16,8)[lod]
    red = "lack_rot"
    panel("Hängeschiene",(0,-.008,.235),(.069,.016,.374),"edelstahl")
    panel("Haken",(0,-.034,.341),(.048,.061,.031),"edelstahl")
    lathe("Gezogener Kessel",(0,-.093,0),[(.054,.012),(.065,.023),(.070,.045),(.070,.318),
          (.068,.342),(.058,.366),(.033,.385),(.021,.390)],red,n)
    lathe("Stoßring",(0,-.093,0),[(.065,0),(.071,.004),(.072,.028),(.068,.033)],"gummi",n)
    cylinder("Ventilblock",(0,-.093,.405),.026,.035,"messing",n)
    for z,tip in ((.412,.427),(.436,.455)):
        beam("Pressgriff",(-.018,-.095,z),(.078,-.095,tip),.023,.024,red)
    cylinder("Manometer",(-.008,-.13,.407),.022,.028,"edelstahl",n,(0,-1,0))
    cylinder("Zifferblatt",(-.008,-.145,.407),.018,.003,"papier",n,(0,-1,0))
    cable("Löschschlauch",[(-.022,-.093,.405),(-.083,-.085,.414),(-.090,-.093,.354),
          (-.087,-.119,.192),(-.067,-.152,.167)],.008,"gummi",bend=.020,sides=(10,6,4)[lod])
    beam("Strahlrohr",(-.067,-.152,.166),(-.047,-.169,.213),.019,.016,"gummi")
    panel("Wandschild",(0,-.004,.55),(.20,.008,.10),red,.002 if lod==0 else 0)
    prism("Flaschensymbol","XZ",[(-.036,.516),(-.036,.562),(-.029,.568),(-.029,.580),
          (-.012,.580),(-.012,.569),(-.004,.561),(-.004,.516)],-.0088,-.0082,"papier")
    if lod < 2:
        # Das Etikett liegt gekrümmt auf dem Kesselmantel.
        angles = [i*.18 for i in range(-4,5)]
        verts = [(.0704*sin(a),-.093-.0704*cos(a),z) for z in (.140,.299) for a in angles]
        mesh("Anwendungsetikett",verts,[(i,i+1,i+10,i+9) for i in range(8)],"papier")
        for z,w in ((.274,.036),(.258,.029),(.218,.034),(.205,.030),(.191,.035)):
            panel("Etikettendruck",(0,-.164,z),(w,.001,.004),red if z>.25 else "gummi")
        beam("Zeiger",(-.008,-.147,.407),(.001,-.147,.418),.002,.001,"gummi")
        pin = ring("Sicherungsring",(-.034,-.121,.424),.014,.011,.003,"edelstahl",16)
        pin.rotation_euler.x = pi/2
        panel("Düsenclip",(-.058,-.166,.193),(.035,.025,.013),"gummi")
    if lod == 0:
        cable("Piktogrammschlauch",[(-.027,-.010,.575),(-.050,-.010,.573),(-.052,-.010,.550)],
              .002,"papier",bend=.004,sides=6)
        for x in (-.086,.086):
            cylinder("Schilderniet",(x,-.009,.55),.003,.003,"edelstahl",10,(0,-1,0))


def build():
    levels("fire_extinguisher",(0,-.009,.216),detail)


def preview(engine):
    studio("fire_extinguisher",engine,(-.50,-1,.27))
