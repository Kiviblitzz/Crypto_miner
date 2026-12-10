from math import cos, sin, tau

import bpy

from lib.geometry import box, cylinder, mesh
from lib.moebel_b import levels


def _pvc():
    mat = bpy.data.materials.new("pvc_lamelle")
    mat.diffuse_color = (.80, .69, .36, .55)
    mat.use_nodes = True
    mat.use_backface_culling = True
    mat.surface_render_method = "BLENDED"
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Alpha"].default_value = .55
    shader.inputs["Roughness"].default_value = .52
    return mat


def _detail(lod, stage):
    edge = (.005, .002, 0)[lod]
    for x in (-.475, .475):
        box("Standfuß", (x, 0, .010), (.050, .100, .020), "stahl", edge)
        box("Pfosten", (x, .017, 1.095), (.034, .032, 2.15), "stahl", edge)
        if lod < 2:
            for y in (-.030, .034):
                cylinder("Bodenanker", (x, y, .021), .006, .004, "alu", 6)
    box("Kopfschiene", (0, .010, 2.177), (1, .069, .046), "blech_schwarz", edge)
    if lod < 2:
        box("Klemmschiene", (0, -.024, 2.169), (.922, .014, .022), "alu", edge)

    cols, rows = (6, 3, 2)[lod], (12, 6, 3)[lod]
    for i in range(8):
        center = (i - 3.5) * .119
        verts = []
        for side in (-1, 1):
            for row in range(rows + 1):
                t = row / rows
                for col in range(cols + 1):
                    u = col / cols
                    x = center + (u - .5) * .142 + (1 - t) * .001 * sin(i * 1.7)
                    y = -.014 + side * .0015 + .018 * (i % 2)
                    y += (1 - t) * .006 * sin(tau * (u * .55 + t * .23) + i * .65)
                    z = .042 + t * 2.124 + (1 - t) * .010 * cos(u * 3 + i)
                    verts.append((x, y, z))
        stride = cols + 1
        layer = stride * (rows + 1)
        faces = []
        for row in range(rows):
            for col in range(cols):
                a = row * stride + col
                quad = (a, a + 1, a + stride + 1, a + stride)
                faces.append(quad)
                faces.append(tuple(index + layer for index in reversed(quad)))
        # Die beiden PVC-Seiten sind an den vier Kanten verbunden.
        perimeter = (list(range(stride)) + [r * stride + cols for r in range(1, rows + 1)]
                     + [rows * stride + c for c in range(cols - 1, -1, -1)]
                     + [r * stride for r in range(rows - 1, 0, -1)])
        for a, b in zip(perimeter, perimeter[1:] + perimeter[:1]):
            faces.append((b, a, a + layer, b + layer))
        obj = mesh(f"Streifen_{i}", verts, faces, "kunststoff_weiss", smooth=True)
        obj.data.materials[0] = bpy.data.materials["pvc_lamelle"]
        obj.parent = stage
        if lod == 0:
            cylinder("Klemmniete", (center, -.033, 2.170), .004, .004,
                     "stahl", 8, (0, -1, 0))


def build():
    _pvc()
    levels("aisle_curtain", _detail)
