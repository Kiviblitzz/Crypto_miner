"""Schlosserbank mit Buchenplatte, Ablage, Lochwand und Parallelschraubstock."""

from math import pi
from lib import cylinder, lathe, ring
from lib.neu_gewerbe import beam, levels, panel, prism, rod, slots, studio


def detail(lod, stage):
    blue = "lack_blau"
    # Die einzelnen Macken ändern den Umriss an der vorderen Arbeitskante.
    outline = [(-1,-.350),(-.39,-.350),(-.372,-.343),(-.343,-.350),
               (.17,-.350),(.188,-.344),(.226,-.347),(.239,-.350),
               (.985,-.350),(1,-.335),(1,.350),(-1,.350)]
    prism("Buchenplatte","XY",outline,.825,.900,"holz_hell")
    for x in (-.88,.88):
        for y in (-.257,.257):
            panel("Stellfuß",(x,y,.018),(.115,.101,.036),"gummi")
            panel("Rechteckrohr",(x,y,.428),(.074,.064,.802),blue)
        panel("Seitenriegel",(x,0,.263),(.061,.528,.068),blue)
    for y in (-.259,.259):
        panel("Längszarge",(0,y,.766),(1.80,.046,.128),blue)
    panel("Ablageboden",(0,0,.305),(1.78,.52,.034),"holz_dunkel")
    for x in (-.903,.903):
        panel("Rückwandstütze",(x,.29,1.306),(.046,.060,.987),blue)
    panel("Oberer Falz",(0,.289,1.782),(1.85,.055,.036),blue)
    if lod < 2:
        slots("Werkzeuglochwand",(0,.287,1.360),(1.78,.009,.806),
              (19,9) if lod==0 else (9,4),(.016,.022),"lack_grau")
    else:
        panel("Werkzeugwand",(0,.287,1.36),(1.78,.012,.807),"lack_grau")
    n = (24,12,8)[lod]
    lathe("Drehsockel",(-.664,-.180,.900),[(.100,0),(.103,.018),(.078,.033),(.077,.046)],"gusseisen",n)
    prism("Schraubstockguss","YZ",[(-.258,.938),(-.258,1.055),(-.208,1.055),(-.178,1.005),
          (-.115,.997),(-.080,.970),(-.085,.942)],-.740,-.588,blue)
    panel("Gleitschiene",(-.664,-.244,.970),(.096,.127,.053),"stahl")
    for y in (-.295,-.228):
        panel("Backenstock",(-.664,y,1.013),(.176,.044,.083),blue,.008 if lod==0 else 0)
        panel("Wechselbacke",(-.664,y,1.058),(.180,.042,.022),"gusseisen")
    cylinder("Spindelkopf",(-.664,-.317,.977),.025,.030,"edelstahl",n,(0,-1,0))
    rod("Knebel",(-.736,-.325,.919),(-.573,-.325,1.051),.006,"edelstahl",8)
    if lod < 2:
        for i in (range(5) if lod==0 else (0,2,4)):
            x = -.69+i*.132
            z = 1.57-.015*i
            r = .024+.003*i
            rod("Steckhaken",(x,.281,z),(x,.228,z),.005,"zink",8)
            key = ring("Ringschlüsselkopf",(x,.240,z-.012),r,r*.61,.011,"edelstahl",n if lod==0 else 8)
            key.rotation_euler.x = pi/2
            beam("Schlüsselschaft",(x,.242,z-r),(x+.018,.242,z-.137-.019*i),.015,.009,"edelstahl")
            ring2 = ring("Zweiter Ring",(x+.018,.242,z-.150-.019*i),r*.84,r*.46,.010,"edelstahl",n if lod==0 else 8)
            ring2.rotation_euler.x = pi/2
        panel("Halterleiste",(.427,.249,1.343),(.54,.075,.025),blue)
        for i in range(4):
            x=.24+i*.116
            cylinder("Schraubendreherklinge",(x,.232,1.28),.004,.177,"edelstahl",8)
            lathe("Zweikomponentenheft",(x,.232,1.354),[(.018,0),(.015,.021),(.022,.044),(.023,.107),(.015,.122)],
                  "kunststoff_rot" if i%2 else "kunststoff_blau",12)
    if lod == 0:
        for x in (-.917,.917):
            for y in (-.256,.256):
                cylinder("Versenkter Bolzen",(x,y,.9003),.007,.0008,"zink",12)
        for i in range(4):
            prism("Kerbe","XY",[(.24+i*.048,-.26+i*.012),(.246+i*.048,-.26+i*.012),
                  (.31+i*.041,-.16+i*.011)],.9001,.9004,"holz_dunkel")


def build():
    levels("workbench",(0,0,.864),detail)


def preview(engine):
    studio("workbench",engine,(-.85,-1.7,.73))
