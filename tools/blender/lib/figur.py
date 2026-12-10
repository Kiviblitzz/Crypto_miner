"""Armatur, glatte Gelenkgewichte und Actions für Figuren."""

from math import radians

import bpy
from mathutils import Euler, Vector


def armature(bones):
    data = bpy.data.armatures.new("Skelett")
    rig = bpy.data.objects.new("Skelett", data)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    with bpy.context.temp_override(object=rig, active_object=rig):
        bpy.ops.object.mode_set(mode="EDIT")
        for name, parent, start, end in bones:
            bone = data.edit_bones.new(name)
            bone.head, bone.tail = start, end
            if parent:
                bone.parent = data.edit_bones[parent]
        bpy.ops.object.mode_set(mode="OBJECT")
    return rig


def blend(a, b, weight):
    """Weicher Übergang von a nach b innerhalb eines Gelenks."""
    weight = weight * weight * (3 - 2 * weight)
    return {a: 1 - weight, b: weight}


def bind(obj, rig, weights):
    obj.parent = rig
    groups = {}
    for index, influences in enumerate(weights):
        if isinstance(influences, str):
            influences = {influences: 1}
        for bone, weight in influences.items():
            if weight <= 0:
                continue
            if bone not in groups:
                groups[bone] = obj.vertex_groups.new(name=bone)
            groups[bone].add([index], weight, "REPLACE")
    modifier = obj.modifiers.new("Skelett", "ARMATURE")
    modifier.object = rig


def attach(obj, rig, bone):
    bpy.context.view_layer.update()
    rest = obj.matrix_world.copy()
    obj.parent, obj.parent_type, obj.parent_bone = rig, "BONE", bone
    bpy.context.view_layer.update()
    obj.matrix_world = rest


def reset_pose(rig):
    for bone in rig.pose.bones:
        bone.location = (0, 0, 0)
        bone.rotation_quaternion = (1, 0, 0, 0)


def action(rig, name, frames, pose, soles=None):
    """Die Pose liefert Drehwinkel in Grad um die Achsen der Ruhepose."""
    animation = rig.animation_data_create()
    clip = bpy.data.actions.new(name)
    clip.use_fake_user = True
    animation.action = clip
    hips = rig.pose.bones["hips"]
    bases = {bone.name: bone.bone.matrix_local.to_quaternion() for bone in rig.pose.bones}
    hips_inverse = bases["hips"].inverted()
    for frame in frames:
        shift, rotations = pose(frame)
        hips.location = hips_inverse @ Vector(shift)
        for name, angles in rotations.items():
            bone = rig.pose.bones[name]
            basis = bases[name]
            rotation = Euler(tuple(map(radians, angles))).to_quaternion()
            bone.rotation_quaternion = basis.inverted() @ rotation @ basis
        if soles:
            bpy.context.view_layer.update()
            lowest = min((rig.pose.bones[name].matrix @ point).z
                         for name, points in soles.items() for point in points)
            hips.location += hips_inverse @ Vector((0, 0, -lowest))
        hips.keyframe_insert("location", frame=frame, group="hips")
        for name in rotations:
            bone = rig.pose.bones[name]
            bone.keyframe_insert("rotation_quaternion", frame=frame, group=name)
    animation.action = None
    reset_pose(rig)
    return clip
