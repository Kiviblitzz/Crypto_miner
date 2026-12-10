"""Vorderansichten und Vertexfarben für die neue Ausstattung."""

import bpy
from mathutils import Vector

from .materials import material
from .preview import render_preview


def hof_farbmaterial():
    mat = material("blech_weiss")
    nodes = mat.node_tree
    farben = nodes.nodes.new("ShaderNodeVertexColor")
    farben.layer_name = "Hoffarben"
    shader = nodes.nodes.get("Principled BSDF")
    shader.inputs["Metallic"].default_value = 0
    shader.inputs["Roughness"].default_value = .85
    nodes.links.new(farben.outputs["Color"], shader.inputs["Base Color"])


def vorderansicht(name, engine, richtung, rahmen, *, vertexfarben=False):
    """Behält die Studiobeleuchtung bei und richtet die Kamera flacher aus."""
    def kamera(scene):
        cam = scene.camera
        alt = cam.rotation_euler.to_quaternion() @ Vector((0, 0, 1))
        # Die Studiokamera steht bei vier Modellbreiten und einem Bildfeld von 1,52 Breiten.
        abstand = cam.data.ortho_scale * 4 / 1.52
        mitte = cam.location - alt * abstand
        cam.location = mitte + Vector(richtung).normalized() * abstand
        cam.rotation_euler = (mitte - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.ortho_scale *= rahmen
        if vertexfarben and engine == "BLENDER_WORKBENCH":
            scene.display.shading.color_type = "VERTEX"

    handlers = bpy.app.handlers.render_init
    handlers.append(kamera)
    try:
        render_preview(name, engine)
    finally:
        handlers.remove(kamera)
