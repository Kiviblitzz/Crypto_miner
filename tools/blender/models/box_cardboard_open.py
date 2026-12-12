"""Offene Wellpappschachtel mit geknickten Klappen, Packpapier und Bandrest."""
from lib.geometry import mesh
from lib.neu_wohnen import carton, levels


def flap(label, base, across, up, width):
    # Die abgeschnittenen Klappenecken lassen sich gegeneinander einschlagen.
    from mathutils import Vector
    a, u, v = Vector(base), Vector(across), Vector(up)
    normal = u.cross(v).normalized()*.002
    border = [(-width/2, 0), (width/2, 0), (width/2, .88), (width/2-.012, 1), (-width/2+.011, 1), (-width/2, .92)]
    verts = [a+u*x+v*t+normal*side for side in (-1, 1) for x, t in border]
    n = len(border)
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    faces.extend((i, (i+1)%n, n+(i+1)%n, n+i) for i in range(n))
    return mesh(label, verts, faces, "karton")


def detail(stage):
    carton(stage, .296)
    for sign, reach, rise in ((-1, .053, .130), (1, .020, .146)):
        flap("Längsklappe", (0, sign*.147, .2955), (1, 0, 0), (0, sign*reach, rise), .388)
    for sign, reach, rise in ((-1, .018, .128), (1, .023, .121)):
        flap("Stirnklappe", (sign*.195, 0, .296), (0, 1, 0), (sign*reach, 0, rise), .285)
    stage.box("Bandrest", (-.198, .011, .259), (.004, .045, .065), "holz", .0005)
    if stage.lod<2:
        for x, y, z, angle in ((-.077, .032, .052, .28), (.065, -.028, .045, -.54)):
            obj = stage.pad("Packpapier", (x, y, z), (.177, .133, .082), "papier", .64)
            obj.rotation_euler.z = angle
        for sign in (-1, 1):
            stage.box("Rillfalz", (0, sign*.148, .295), (.374, .004, .004), "holz_dunkel", .0005)


def build():
    levels("box_cardboard_open", detail, (-.197, 0, .148))
