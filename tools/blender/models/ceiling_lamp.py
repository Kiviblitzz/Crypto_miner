import bpy

from lib import cylinder, ring
from lib.hardware import build_levels
from lib.moebel_b import glass, profile
from lib.raum_b import studio


def detail(lod):
    sides = (40, 24, 12)[lod]
    cylinder("Montageteller", (0, 0, -.019), .101, .038, "blech_weiss", sides)
    profile("Sockelknauf", (0, 0, 0), [(.076, -.119), (.077, -.099), (.050, -.074),
                                      (.035, -.037), (.035, -.023)], "kunststoff_weiss", sides)
    ring("Glashalter", (0, 0, -.125), .112, .080, .019, "stahl", sides)
    outline = [(.052, -.250), (.108, -.243), (.151, -.224), (.172, -.197),
               (.175, -.178), (.172, -.164), (.154, -.144), (.111, -.126)]
    if lod == 2:
        outline = [outline[i] for i in (0, 2, 4, 6, 7)]
    glass(profile("Glasschirm", (0, 0, 0), outline, "glas", sides))
    profile("Opaler Innenkolben", (0, 0, 0), [(.057, -.235), (.089, -.222), (.092, -.196),
                                             (.073, -.163), (.051, -.141)], "kunststoff_weiss", sides)
    cylinder("led_bulb", (0, 0, -.227), .069, .014, "led_gelb", sides)
    if lod < 2:
        ring("Zierfalz", (0, 0, -.145), .155, .150, .005, "alu", sides)
    if lod == 0:
        for x in (-.091, .091):
            cylinder("Schirmklemme", (x, 0, -.138), .011, .018, "stahl", 12, (1, 0, 0))


def build():
    build_levels("ceiling_lamp", detail)


def preview(engine):
    # Beim Rendern hängt die Leuchte über dem Studioboden.
    for suffix in ("", "_lod1", "_lod2"):
        bpy.data.objects["ceiling_lamp" + suffix].location.z = .54
    studio("ceiling_lamp", engine, direction=(-1.30, -2, -.60))
