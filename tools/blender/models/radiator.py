from functools import partial
from math import cos, sin, tau

from lib.geometry import cylinder, slats, tube
from lib.hardware import build_levels
from lib.moebel_a import panel, rod


def _radiator(lod):
    p = partial(panel, lod)
    enamel = "blech_weiss"
    sides = (18, 12, 8)[lod]
    for z in (.145, .551):
        rod("Sammelrohr", (-.447, 0, z), (.394, 0, z), .045, enamel, sides)
    count = (22, 16, 11)[lod]
    slats("Heizrippe", (-.032, 0, .348), (.030 if lod < 2 else .047, .117, .475),
          enamel, count, .803 / (count - 1), bevel=.006 if lod == 0 else 0)
    if lod < 2:
        for x in (-.351, .289):
            p("Wandlasche", (x, .050, .296), (.050, .020, .210), "stahl")
    tube("Vorlauf", [(.389, 0, .551), (.428, 0, .551), (.428, .004, .527),
                     (.428, .044, .524)], .013, "stahl", sides)
    tube("Rücklauf", [(-.421, 0, .145), (-.465, 0, .145), (-.487, 0, .120),
                      (-.487, 0, 0)], .013, "stahl", sides)
    cylinder("Überwurfmutter", (.407, 0, .551), .024, .031, "stahl", 6, (1, 0, 0))
    cylinder("Thermostat", (.461, -.010, .552), .032, .077, "kunststoff_weiss", sides, (1, 0, 0))
    cylinder("Thermostatskala", (.432, -.010, .552), .0325, .009, "kunststoff_grau",
             sides, (1, 0, 0))
    if lod < 2:
        for i in range(12):
            angle = tau * i / 12
            y, z = -.010 + .031 * cos(angle), .552 + .031 * sin(angle)
            rib = p("Thermostatriffelung", (.468, y, z), (.051, .005, .006),
                    "kunststoff_weiss", .001)
            rib.rotation_euler.x = angle


def build():
    build_levels("radiator", _radiator)
