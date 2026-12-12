"""Drachenbaum mit verzweigten Stämmen, Blattspreiten und glasiertem Übertopf."""
from math import cos, sin, tau
from lib.neu_wohnen import leaf, levels


def detail(stage):
    stage.turn("Übertopf", (0, 0, 0), [(.115, 0), (.121, .009), (.135, .183), (.144, .202), (.144, .221), (.135, .225), (.129, .219), (.126, .196)], "keramik")
    stage.disc("Blumenerde", (0, 0, .203), .127, .014, "holz_dunkel")
    for k, (x, y, h) in enumerate(((0, 0, .777), (.044, .022, .604), (-.049, -.018, .498))):
        stage.pipe("Geringelter Stamm", [(x*.31, y*.32, .202), (x*.59+.009, y*.7, h*.72), (x, y, h)], .014-k*.002, "holz")
        for j in range((15, 9, 4)[stage.lod]):
            a = tau*j/(15, 9, 4)[stage.lod] + k*1.07
            reach = (.168 if not k else .112)*(1-.14*(j%3))
            leaf("Lanzettblatt", (x, y, h-.051+.006*(j%7)), a, reach, -.029+.019*(j%5), .016+.002*(j%3),
                 .067+.010*(j%3), (6, 3, 2)[stage.lod])
        if not stage.lod:
            for i in range(6):
                f = .55+.079*i
                stage.disc("Blattnarbe", (x*(.31+.69*f)+.004*(1-f), y*f, .20+(h-.20)*f),
                       .0148-k*.002, .002, "holz_dunkel", sides=10)
    for i in range(4):
        leaf("Äußerer Blattschopf", (0, 0, .731), i*tau/4, .175, .038, .015, .037, (5, 3, 2)[stage.lod])
    leaf("Herzblatt", (0, 0, .752), 1.4, .039, .149, .013, 0, (6, 3, 2)[stage.lod])
    if not stage.lod:
        for i in range(19):
            a, r = i*2.4, .114*((i+1)/20)**.5
            stage.turn("Rindenstück", (r*cos(a), r*sin(a), .209), [(.006, 0), (.008, .002), (.004, .005)], "holz", 5)


def build():
    levels("plant", detail)
