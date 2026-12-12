"""Druckguss-Lüftungsplatte mit offenen Schlitzen und querliegenden Unterzügen."""
import bpy
from lib import build_levels, cylinder
from lib.neu_technik import panel


def detail(lod):
    if lod == 2:
        panel("Belüftungsplatte", (0, 0, .0175), (.6, .6, .035), "zink")
        return
    for s in (-1, 1):
        panel("Rahmensteg", (s*.288, 0, .0175), (.024, .552, .035), "zink")
        panel("Randauflager", (0, s*.288, .0175), (.60, .024, .035), "zink")
    if lod == 1:
        panel("Hinterlegung", (0, 0, .011), (.553, .553, .010), "blech_schwarz")
    count = (30, 10)[lod]
    for i in range(count):
        x = (i+.5-count/2)*.552/count
        # Der Obersteg ist breiter als der Fuß des T-Profils.
        panel("Laststeg", (x, 0, .029), (.008, .552, .012), "alu")
        if lod == 0:
            panel("Profilrippe", (x, 0, .016), (.006, .552, .015), "alu")
    for y in (-.219, -.109, .109, .219):
        panel("Querbinder", (0, y, .009), (.553, .014, .012), "zink")
    if lod == 0:
        for x in (-.259, .259):
            for y in (-.284, .284):
                cylinder("Senkkopf", (x, y, .034), .006, .002, "edelstahl", 12)


def build():
    build_levels("floor_vent_tile", detail)
    # Die Raumdekoration identifiziert den Rost am Namen seines Mesh-Datenblocks.
    bpy.data.objects["Gehäuse"].data.name = "Durchbrochene Lochplatte"
