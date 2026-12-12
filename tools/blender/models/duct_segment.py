"""Wickelfalzkanal mit offenem Querschnitt und sattelförmigem Lamellenauslass."""
from math import cos, sin, tau

from lib import build_levels, cylinder, tube
from lib.neu_technik import X, ceiling_preview, collar, panel, vanes


def detail(lod):
    n = (48, 24, 8)[lod]
    collar("Rohrwand", (0, 0, -.25), .235, .231, 1.998, "zink", n, X)
    if lod < 2:
        steps = (196, 96)[lod]
        turns = (6, 4)[lod]
        tube("Schraubenfalz", [(1.972*(i/steps-.5), .236*cos(tau*turns*i/steps),
             -.25+.236*sin(tau*turns*i/steps)) for i in range(steps+1)],
             .004, "edelstahl", (6, 4)[lod])
    for x in (-.68, .67):
        collar("Schellenband", (x, 0, -.25), .250, .232, .033, "edelstahl", n, X)
        panel("Ankerlasche", (x, 0, -.019), (.062, .111, .038), "zink")
        if lod < 2:
            for y in (-.228, .228):
                panel("Spannlaschen", (x, y, -.229), (.045, .037, .015), "edelstahl")
                cylinder("Spannschraube", (x, y, -.217), .008, .015, "stahl", 6)
    if lod < 2:
        for x in (-.953, .953):
            collar("Steckmuffe", (x, 0, -.25), .241, .232, .045, "alu", n, X)
    panel("Sattelauslass", (.119, -.204, -.25), (.604, .093, .162), "zink")
    panel("Dunkelraum", (.119, -.250, -.25), (.562, .003, .121), "blech_schwarz")
    vanes("Lenklamellen", (.119, -.253, -.25), .547, .119, (9, 5, 3)[lod], .008, "alu")


def build():
    build_levels("duct_segment", detail)


def preview(engine):
    ceiling_preview("duct_segment", engine, .55)
