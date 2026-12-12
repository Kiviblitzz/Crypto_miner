"""Leselampe mit gefälteltem Stoffschirm, Zugschalter und Messinghals."""
from math import cos, sin, tau
from lib.neu_wohnen import levels, lined_sheet


def detail(stage):
    stage.turn("Beschwerter Standfuß", (0, 0, 0), [(.13, 0), (.15, .009), (.15, .021), (.142, .031), (.047, .048)], "lack_grau")
    stage.disc("Standrohr", (0, 0, .688), .013, 1.30, "messing")
    stage.turn("Fassung", (0, 0, 1.277), [(.018, 0), (.029, .012), (.030, .064), (.022, .076)], "kunststoff_beige")
    n = (72, 32, 12)[stage.lod]
    verts = []
    for z, r in ((1.307, .15), (1.60, .103)):
        for i in range(n):
            radius = r - (.0035 if i%2 else 0)
            verts.append((radius*cos(tau*i/n), radius*sin(tau*i/n), z))
    lined_sheet("Plisseeschirm", verts, [(i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n)], "stoff_beige", .0012)
    stage.keep(stage.turn("Lampe", (0, 0, 1.368), [(.015, -.026), (.027, -.008), (.031, .012), (.026, .031), (.009, .044)], "led_gelb"), "led_bulb")
    for i in range(3):
        a = tau*i/3
        stage.rod("Schirmstrebe", (0, 0, 1.319), (.144*cos(a), .144*sin(a), 1.31), .0025, "messing")
    if stage.lod < 2:
        stage.rod("Zugkette", (.023, 0, 1.319), (.023, 0, 1.185), .0015, "messing")
        stage.disc("Zuggewicht", (.023, 0, 1.18), .005, .014, "holz_dunkel")


def build():
    levels("floor_lamp", detail)
