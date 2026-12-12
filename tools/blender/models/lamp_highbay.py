"""Abgependelter Tiefstrahler mit Kühlstern und gebördeltem Reflektorrand."""

from math import cos, sin, tau
from lib import cable, cylinder, lathe, material, ring
from lib.neu_gewerbe import levels, panel, rod, studio, suffix


def detail(lod, stage):
    n = (32,16,8)[lod]
    lathe("Deckendose",(0,0,-.055),[(.034,0),(.060,.014),(.063,.050),(.060,.055)],"stahl",n)
    rod("Pendelrohr",(0,0,-.051),(0,0,-1.015),.010,"stahl",(10,8,4)[lod])
    lathe("Kühlguss",(0,0,-1.228),[(.083,0),(.117,.024),(.111,.095),(.069,.177),(.035,.186)],
          "gusseisen",n)
    cylinder("Kabelklemme",(0,0,-1.034),.030,.076,"zink",n)
    rim=[(.216,-1.500),(.225,-1.492),(.223,-1.481),(.191,-1.385),(.135,-1.277),
         (.092,-1.216),(.081,-1.219),(.130,-1.282),(.185,-1.387),(.213,-1.482)]
    lathe("Tiefziehschirm",(0,0,0),rim,"alu",n,hollow=True)
    cylinder("led_bulb"+suffix(lod),(0,0,-1.461),.194,.010,"bildschirm",n,(0,0,-1)).parent=stage
    if lod < 2:
        for i in range((16,8)[lod]):
            a=tau*i/(16,8)[lod]
            fin=panel("Kühlrippe",(.096*cos(a),.096*sin(a),-1.144),(.064,.009,.115),"stahl")
            fin.rotation_euler.z=a
        cable("Anschlussleitung",[(.023,0,-.05),(.043,0,-.29),(.016,.015,-.63),(.022,.004,-.92),
              (.056,0,-1.080)],.005,"gummi",bend=.035,sides=6)
        ring("Scheibendichtung",(0,0,-1.469),.203,.192,.009,"kunststoff_schwarz",n)
    if lod==0:
        for i in range(4):
            a=tau*i/4
            clip=panel("Glashalteklammer",(.201*cos(a),.201*sin(a),-1.472),(.029,.013,.012),"zink")
            clip.rotation_euler.z=a


def build():
    led = material("bildschirm").node_tree.nodes.get("Principled BSDF")
    led.inputs["Emission Color"].default_value = (.86,.91,1,1)
    led.inputs["Emission Strength"].default_value = 1.8
    levels("lamp_highbay",(0,0,-.015),detail)


def preview(engine):
    studio("lamp_highbay",engine,(-.82,-1,-.50))
