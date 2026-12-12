"""Gestell mit gelochter Hakenschiene und einzeln eingehängten PVC-Bahnen."""
from math import cos, sin
import bpy
from lib import build_levels, cylinder, material, mesh
from lib.neu_technik import FRONT, panel


def detail(lod):
    stage = bpy.data.objects["aisle_curtain"+(f"_lod{lod}" if lod else "")]
    for x in (-.473, .473):
        panel("Ankerplatte", (x, 0, .008), (.054, .100, .016), "zink")
        panel("Vierkantrohr", (x, .012, 1.095), (.031, .036, 2.160), "lack_grau")
        if lod == 0:
            for y in (-.030, .032):
                cylinder("Bodenanker", (x, y, .020), .008, .008, "zink", 6)
    panel("Tragschiene", (0, .005, 2.179), (1, .067, .042), "zink")
    profile = ((-.50, -.476, -.447, -.30, 0, .30, .447, .476, .50),
               (-.50, -.30, 0, .30, .50), (-.50, 0, .50))[lod]
    cols, rows = len(profile)-1, (8, 4, 2)[lod]
    for i in range(8):
        x = (i-3.5)*.115
        verts, faces = [], []
        for j in range(rows+1):
            t = j/rows
            for u in profile:
                curl = (1-t)**2
                verts.append((x+.145*u+.005*curl*sin(i+.3),
                       -.012+.014*(i%2)+.013*curl*cos(4*u+i)+.007*sin(6*u)*(1-.68*t)
                       -.003*(abs(u) == .476),
                       .023+2.139*t+.012*curl*(u*u*4+.35*sin(i))))
        for j in range(rows):
            for k in range(cols):
                a = j*(cols+1)+k
                faces.append((a, a+1, a+cols+2, a+cols+1))
        if lod < 2:
            # Sichtmarke folgt auch auf der Rückseite dem gewölbten Streifen.
            mark, quads = [], []
            for side, offset in ((-1, -.0006), (1, .0031)):
                start = len(mark)
                for k, u in enumerate(profile):
                    if abs(u) <= .30:
                        vx, vy, vz = verts[(rows//2)*(cols+1)+k]
                        mark.extend(((vx, vy+offset, vz), (vx, vy+offset, vz+.012)))
                for a in range(start, len(mark)-2, 2):
                    quad = (a, a+2, a+3, a+1)
                    quads.append(quad if side < 0 else quad[::-1])
            mesh("Sichtmarkierung", mark, quads, "kunststoff_gelb")
        # Die Engine beleuchtet Vorderseiten. Beide PVC-Oberflächen haben eigene Normalen.
        layer = len(verts)
        verts.extend((x, y+.0025, z) for x, y, z in verts[:layer])
        faces.extend(tuple(k+layer for k in reversed(face)) for face in faces[:])
        boundary = list(range(cols+1))
        boundary += [j*(cols+1)+cols for j in range(1, rows+1)]
        boundary += [rows*(cols+1)+k for k in reversed(range(cols))]
        boundary += [j*(cols+1) for j in reversed(range(1, rows))]
        for a, b in zip(boundary, boundary[1:]+boundary[:1]):
            faces.append((b, a, a+layer, b+layer))
        obj = mesh(f"Streifen_{i}", verts, faces, "folie", smooth=True)
        obj.data.materials[0] = bpy.data.materials["pvc_lamelle"]
        obj.parent = stage
        panel("Klemmbacke", (x, -.017+.014*(i%2), 2.145), (.111, .027, .049), "edelstahl")
        if lod < 2:
            for dx in (-.038, .038):
                cylinder("Hohlniete", (x+dx, -.033+.014*(i%2), 2.15), .005, .006, "zink", 8, FRONT)


def build():
    pvc = material("folie").copy()
    pvc.name = "pvc_lamelle"
    pvc.diffuse_color = (.80, .69, .36, .55)
    pvc.use_backface_culling = True
    pvc.surface_render_method = "BLENDED"
    shader = pvc.node_tree.nodes["Principled BSDF"]
    shader.inputs["Base Color"].default_value = pvc.diffuse_color
    shader.inputs["Alpha"].default_value = .55
    build_levels("aisle_curtain", detail)
