"""Magnettafel mit einer handgezeichneten Skizze des Warmluftgangs."""

from math import hypot
from lib import cylinder, mesh
from lib.neu_gewerbe import lettering, levels, panel, studio


def detail(lod, stage):
    panel("Emaillierte Tafel",(0,-.001,.51),(1.764,.030,.943),"keramik",.004 if lod==0 else 0)
    for z in (.032,.988):
        panel("Rahmenprofil",(0,-.003,z),(1.8,.047,.024),"alu")
    for x in (-.888,.888):
        panel("Randprofil",(x,-.003,.51),(.024,.047,.947),"alu")
        for z in (.033,.985):
            panel("Eckverbinder",(x,-.006,z),(.024,.048,.027),"kunststoff_grau")
    for x in (-.68,.68):
        panel("Wandlasche",(x,.047,.91),(.071,.085,.081),"zink")
    panel("Stiftrinne",(0,-.041,.008),(.65,.097,.016),"alu")
    panel("Vordere Bördelkante",(0,-.084,.018),(.65,.011,.028),"alu")
    def stroke(points, mat):
        for (x,z),(u,v) in zip(points,points[1:]):
            width = .0045/hypot(u-x,v-z)
            a,b = (z-v)*width,(u-x)*width
            mesh("Markerstrich",[(x-a,-.017,z-b),(u-a,-.017,v-b),
                 (u+a,-.017,v+b),(x+a,-.017,z+b)],[(0,1,2,3)],mat)
    for i in range(3):
        x = -.69+i*.20
        stroke([(x,.70),(x+.123,.698),(x+.120,.34),(x-.002,.345),(x,.70)],"lack_blau")
        if lod < 2:
            for j in range(3):
                stroke([(x+.014,.42+.078*j),(x+.107,.418+.078*j)],"lack_blau")
    stroke([(-.73,.258),(-.016,.261),(-.018,.737)],"lack_rot")
    stroke([(-.062,.689),(-.018,.737),(.022,.685)],"lack_rot")
    sheet = panel("Magnetischer Aushang",(.50,-.017,.54),(.39,.002,.44),"papier")
    sheet.rotation_euler.y = -.055
    for x,z,mat in ((.33,.73,"lack_rot"),(.659,.752,"lack_blau")):
        cylinder("Topfmagnet",(x,-.022,z),.019,.010,mat,(20,12,6)[lod],(0,-1,0))
    if lod < 2:
        lettering("ABLUFT",(-.362,-.018,.784),.067,"lack_blau")
        lettering("01    02    03",(-.425,-.018,.292),.043,"lack_blau")
        for i,w in enumerate((.21,.26,.17,.22,.14)):
            panel("Druckzeile",(.465,-.019,.61-i*.045),(w,.001,.006),"lack_grau")
        for x,mat in ((-.16,"lack_rot"),(.047,"lack_blau")):
            cylinder("Stiftkörper",(x,-.057,.025),.009,.143,"kunststoff_weiss",12,(1,0,0))
            cylinder("Markerkappe",(x+.062,-.057,.025),.010,.041,mat,12,(1,0,0))
        panel("Filzwischer",(.22,-.052,.034),(.123,.045,.036),"schaumstoff",.007 if lod==0 else 0)


def build():
    levels("whiteboard",(0,-.007,.511),detail)


def preview(engine):
    studio("whiteboard",engine,(-.25,-1,.20))
