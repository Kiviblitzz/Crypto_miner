"""Wetterfeste Rohrkamera mit verschiebbarem Blechvisier und IR-Kranz."""

from math import cos, sin, tau
from mathutils import Vector
from lib import cable, cylinder, lathe
from lib.neu_gewerbe import levels, panel, prism, studio

AXIS = Vector((0,-.988,-.154)).normalized()
CENTER = Vector((0,.094,.191))


def detail(lod, stage):
    n = (32,16,8)[lod]
    panel("Anschlussdose",(0,.147,.082),(.18,.036,.164),"blech_weiss",(.013,.005,0)[lod])
    cable("Gussarm",[(0,.132,.066),(0,.061,.066),(0,.018,.089),(0,.014,.132)],
          .017,"lack_grau",bend=.017,sides=(16,10,6)[lod])
    cylinder("Klemmgelenk",(0,.014,.128),.025,.057,"gusseisen",n,(1,0,0))
    barrel = lathe("Objektivgehäuse",CENTER,[(.044,0),(.058,.013),(.058,.169),(.063,.177),
                 (.063,.19),(.057,.199)],"blech_weiss",n)
    barrel.rotation_euler = AXIS.to_track_quat("Z","Y").to_euler()
    for name,r,t,d,mat in (("Gummifassung",.055,.199,.008,"gummi"),
                           ("Infrarotblende",.050,.205,.005,"kunststoff_schwarz"),
                           ("Fokussierring",.028,.208,.009,"gusseisen"),
                           ("Frontlinse",.021,.214,.003,"glas_dunkel")):
        cylinder(name,CENTER + AXIS*t,r,d,mat,n,AXIS)
    # Der Falz folgt der Neigung der Optik und überragt die Frontlinse.
    shape = [(-.1626,.204),(.087,.245),(.087,.257),(-.157,.217)]
    prism("Regendach","YZ",shape,-.066,.066,"blech_weiss")
    for x in (-.066,.060):
        prism("Abkantung","YZ",[(-.1626,.195),(.087,.235),(.087,.250),(-.1626,.209)],x,x+.006,"blech_weiss")
    if lod < 2:
        for i in range((12,6)[lod]):
            a = tau*i/(12,6)[lod]
            offset = Vector((.039*cos(a),-.006*sin(a),.0385*sin(a)))
            cylinder("IR-Diode",CENTER+AXIS*.209+offset,.004,.002,"glas_dunkel",8,AXIS)
        for x in (-.072,.072):
            for z in (.024,.138):
                cylinder("Dosenschraube",(x,.127,z),.005,.004,"zink",8,(0,-1,0))
        cable("Anschlussschlaufe",[(0,.12,.17),(.024,.121,.113),(.028,.099,.085),(.022,.074,.073)],
              .004,"gummi",bend=.012,sides=6)


def build():
    levels("cctv_camera",(0,.156,.082),detail)


def preview(engine):
    studio("cctv_camera",engine,(-.85,-1,.27))
