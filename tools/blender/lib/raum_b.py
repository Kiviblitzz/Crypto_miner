"""Gemeinsame Griffe, Achsen und Gehäuse der Alltagsmodelle."""

from functools import partial

import bpy
from mathutils import Vector

from .geometry import box, empty
from .preview import render_preview


def panels(lod):
    return partial(panel, lod)


def panel(lod, name, at, size, mat, edge=.003):
    return box(name, at, size, mat, edge * (1, .45, 0)[lod])


def pivot(stage, name, at, axis=(0, 0, 1)):
    """Der Drehpunkt liegt auf der Achse. Die Geometrie hängt in lokalen Metern daran."""
    obj = empty(name, at, stage)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(axis))
    return obj


def studio(name, engine, *, margin=1.18, direction=None):
    """Rahmt große Silhouetten ein. Die Änderungen gelten nur für das PNG."""
    def frame(scene):
        camera = scene.camera
        camera.data.ortho_scale *= margin
        if direction is not None:
            forward = camera.rotation_euler.to_matrix() @ Vector((0, 0, -1))
            distance = camera.data.ortho_scale * 4 / (1.52 * margin)
            center = camera.location + forward * distance
            camera.location = center + Vector(direction).normalized() * distance
            camera.rotation_euler = (center - camera.location).to_track_quat("-Z", "Y").to_euler()

    handlers = bpy.app.handlers.render_pre
    handlers.append(frame)
    try:
        render_preview(name, engine)
    finally:
        handlers.remove(frame)
