"""Werkstatthocker mit Spindel, Fußring und rotem Vinylsitz."""
from math import asin, cos, sin, tau
from lib.geometry import empty
from lib.neu_wohnen import levels


def detail(stage):
    for i in range(4):
        x, y = cos(i*tau/4), sin(i*tau/4)
        stage.pipe("Gebogenes Bein", [(x*.154, y*.154, .023), (x*.112, y*.112, .18), (x*.041, y*.041, .335), (x*.022, y*.022, .343)], .013, "chrom")
        stage.disc("Bodenschoner", (x*.155, y*.155, .012), .020, .024, "gummi", sides=(16, 8, 4)[stage.lod])
    stage.hoop("Fußring", (0, 0, .171), .137, .122, .014, "chrom")
    stage.turn("Spindelaufnahme", (0, 0, .301), [(.027, 0), (.043, .023), (.037, .069), (.024, .081)], "gusseisen")
    stage.disc("Sitzspindel", (0, 0, .457), .017, .186, "zink")
    if stage.lod < 2:
        n = (64, 24)[stage.lod]
        stage.pipe("Trapezgewinde", [(.018*cos(i*8*tau/n), .018*sin(i*8*tau/n), .39+i*.128/n) for i in range(n+1)], .0024, "zink")
    seat = empty("spin_seat"+stage.suffix, (0, 0, .571), stage.root)
    stage.disc("Sitzteller", (0, 0, -.021), .145, .021, "holz_hell").parent = seat
    stage.turn("Runder Polstersitz", (0, 0, 0), [(.139, -.016), (.163, -.014), (.17, -.003), (.169, .012), (.155, .024), (.104, .029)], "stoff_rot").parent = seat
    if stage.lod < 2:
        stage.hoop("Umlaufender Keder", (0, 0, -.001), .171, .166, .003, "leder_schwarz").parent = seat


def build():
    levels("stool", detail, (.0925, 0, .1935), (0, -2*asin(.1593283117), 0))
