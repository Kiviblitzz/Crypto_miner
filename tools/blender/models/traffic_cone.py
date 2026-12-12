"""Verkehrsleitkegel mit zwei aufgeschweißten Reflexmanschetten."""

from lib import cylinder
from lib.neu_gewerbe import band, levels, panel


def detail(lod, stage):
    sides = (32, 20, 12)[lod]
    panel("Ballastfuß", (0,0,.016), (.30,.30,.032), "gummi", (.012,.005,0)[lod])
    profile = [(.128,.032), (.128,.040), (.115,.054), (.091,.170), (.078,.234),
               (.062,.311), (.049,.375), (.027,.482), (.026,.496), (.023,.500),
               (.017,.500), (.017,.482), (.027,.428)]
    orange, white = "lack_orange", "blech_weiss"
    band("Konus und Reflexfolie", (0,0,0), profile,
         [orange,orange,orange,white,orange,white,orange,orange,orange,orange,orange,"gummi"], sides)
    if lod < 2:
        for x in (-.123,.123):
            for y in (-.123,.123):
                cylinder("Formabdruck", (x,y,.0324), .009,.0008,"kunststoff_grau",12)


def build():
    levels("traffic_cone", (0,0,.016), detail)
