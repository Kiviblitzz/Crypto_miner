"""Mobiler Kettenständer mit gusseisernem Ballast und Steckrohr."""

from math import pi
from lib import cylinder, ring
from lib.neu_gewerbe import band, levels, panel


def detail(lod, stage):
    n = (28,16,8)[lod]
    panel("Gewichtsplatte", (0,0,.032), (.35,.35,.064), "gummi", (.025,.01,0)[lod])
    yellow, black = "lack_gelb", "blech_schwarz"
    contour = [(.105,.063),(.105,.078),(.067,.115),(.055,.122),(.050,.133),
               (.050,.32),(.050,.47),(.050,.64),(.050,.79),(.050,.92),(.060,.93),(.060,.949),(.046,.958)]
    band("Steckrohr mit Warnbinden", (0,0,0), contour,
         [black,black,black,black,yellow,black,yellow,black,yellow,yellow,yellow,yellow], n)
    eye = ring("Geschweißtes Kettenauge", (0,0,.965),.035,.021,.015,"zink",n)
    eye.rotation_euler.x = pi/2
    if lod < 2:
        for x in (-.106,.106):
            for y in (-.106,.106):
                cylinder("Sechskantanker", (x,y,.069), .012,.010,"zink",6)
        for x in (-.13,.13):
            panel("Tragemulde", (x,0,.0645), (.023,.12,.002),"gusseisen",.001)
    if lod == 0:
        cylinder("Stecksicherung", (0,-.062,.106), .011,.032,"edelstahl",12,(0,-1,0))


def build():
    levels("barrier_post", (0,0,.032), detail)
