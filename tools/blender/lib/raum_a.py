"""Gemeinsame Details für die Industrieausstattung."""
import bpy
from mathutils import Matrix, Vector

from .geometry import cylinder, empty, join
from .materials import material
from .preview import render_preview


def fuellen(parent, teile, name):
    """Fasst Meshes zusammen, deren Koordinaten relativ zum Knoten sind."""
    join(teile, name).parent = parent


def schraube(name, at, radius=.005, axis=(0, -1, 0)):
    return cylinder(name, at, radius, .003, "stahl", 6, axis)


def radachse(name, at):
    """Der Spin-Knoten sitzt auf der Radachse. Lokales Z zeigt nach außen."""
    achse = empty("spin_" + name, at)
    achse.rotation_mode = "QUATERNION"
    achse.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(
        Vector((-1 if at[0] < 0 else 1, 0, 0)))
    return achse


def lack(name, farbe):
    """Tönt ein vorhandenes Figurenmaterial, das die Engine aus dem GLB übernimmt."""
    mat = material(name)
    rgb = [(farbe >> shift & 255) / 255 for shift in (16, 8, 0)]
    linear = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in rgb]
    mat.diffuse_color = (*linear, 1)
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Metallic"].default_value = 0
    shader.inputs["Roughness"].default_value = .46


def deckenvorschau(name, engine, unterkante, kippen=False):
    """Hebt Deckenteile für die Studioaufnahme über den Boden."""
    bpy.context.view_layer.update()
    rotation = Matrix.Rotation(-1.75 if kippen else 0, 4, "X")
    hub = Matrix.Translation(Vector((0, 0, -unterkante + .1)))
    for obj in bpy.context.scene.objects:
        if obj.parent is None:
            obj.matrix_world = hub @ rotation @ obj.matrix_world
    render_preview(name, engine)


def studiovorschau(name, engine, massstab):
    """Gibt breiten Silhouetten mehr Abstand zum Bildrand."""
    def rahmen(scene):
        scene.camera.data.ortho_scale *= massstab

    handlers = bpy.app.handlers.render_init
    handlers.append(rahmen)
    try:
        render_preview(name, engine)
    finally:
        handlers.remove(rahmen)
