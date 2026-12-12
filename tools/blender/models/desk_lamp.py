"""Federzugleuchte mit lackierter Glocke und paarigen Gelenkschienen."""
from math import cos, sin, tau
from mathutils import Vector
from lib.form import lathe
from lib.materials import material
from lib.neu_wohnen import levels, plank

GELENKE = ((0, .009, .041), (0, .105, .280), (0, -.107, .414))


def detail(stage):
    stage.turn("Gussfuß", (0, 0, 0), [(.126, 0), (.137, .006), (.137, .015), (.129, .025), (.049, .036)], "lack_rot")
    for start, end in zip(GELENKE, GELENKE[1:]):
        for x in (-.014, .014):
            plank(stage, "Gelenkschiene", (x, *start[1:]), (x, *end[1:]), .011, .012, "lack_rot")
    for pt in GELENKE:
        stage.disc("Gelenkscheibe", pt, .021, .044, "edelstahl", (1, 0, 0))
    head = stage.turn("Emailleschirm", GELENKE[-1], [(.018, 0), (.033, .014), (.044, .045), (.073, .104), (.075, .111),
                  (.071, .113), (.067, .106), (.039, .046), (.026, .018)], "lack_rot", hollow=True)
    head.rotation_euler = Vector((0, -.71, -.704)).to_track_quat("Z", "Y").to_euler()
    head.data.materials.append(material("blech_weiss"))
    for face in head.data.polygons[5*stage.sides:]:
        face.material_index = 1
    if stage.lod < 2:
        for x in (-.025, .025):
            pts = [(x+.003*cos(i*tau/8), .032+.054*i/56+.003*sin(i*tau/8), .104+.128*i/56)
                   for i in range(57)] if not stage.lod else [(x, .032, .104), (x, .086, .232)]
            stage.pipe("Zugfeder", pts, .0017, "stahl")
        stage.box("Wippschalter", (.069, -.052, .024), (.025, .034, .014), "kunststoff_schwarz", .003)


def build():
    levels("desk_lamp", detail, (0, 0, .012))
    lathe("led_bulb", (0, -.167, .365), [(.014, -.023), (.026, -.008), (.027, .008), (.014, .023)], "led_gelb", 16)
