"""Geometrie für Möbel und Betriebsgegenstände."""

from math import cos, sin, tau

import bpy

from .geometry import mesh
from .hardware import build_levels


def levels(name, detail):
    """Gibt dem Modell Zugriff auf die Stufe für unveränderte Knotennamen."""
    def build(lod):
        stage = name + (f"_lod{lod}" if lod else "")
        detail(lod, bpy.data.objects[stage])

    build_levels(name, build)


def face(name, at, size, mat, parent):
    """Vorderfläche mit bildfüllenden UVs und Normalen nach vorne."""
    x, z = (side / 2 for side in size)
    obj = mesh(name, [(-x, 0, -z), (x, 0, -z), (x, 0, z), (-x, 0, z)],
               [(0, 1, 2, 3)], mat, at)
    for uv, coordinates in zip(obj.data.uv_layers.active.uv, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        uv.vector = coordinates
    obj.parent = parent
    return obj


def profile(name, at, outline, mat, sides, *, hollow=False, stretch=1):
    """Drehkörper aus (Radius, Höhe). Hohlprofile schließen am ersten Ring."""
    angles = [tau * i / sides for i in range(sides)]
    verts = [(r * cos(a), r * sin(a) * stretch, z) for r, z in outline for a in angles]
    rows = len(outline)
    faces = []
    for row in range(rows if hollow else rows - 1):
        a, b = row * sides, (row + 1) % rows * sides
        for i in range(sides):
            j = (i + 1) % sides
            faces.append((a + i, a + j, b + j, b + i))
    if not hollow:
        faces.extend([tuple(reversed(range(sides))), tuple(range((rows - 1) * sides, rows * sides))])
    return mesh(name, verts, faces, mat, at, smooth=True)


def glass(obj):
    """Glas bleibt auch beim direkten Öffnen des GLB durchsichtig."""
    mat = obj.data.materials[0]
    shader = mat.node_tree.nodes.get("Principled BSDF")
    mat.surface_render_method = "BLENDED"
    shader.inputs["Alpha"].default_value = .22
    shader.inputs["Metallic"].default_value = 0
    shader.inputs["Roughness"].default_value = .23
    return obj
