from pathlib import Path

import bpy
from mathutils import Vector

from .export import ROOT
from .geometry import box
from .finish import AO
from .materials import METALS, ROUGHNESS


def _show_ao(mat, shader):
    tree = mat.node_tree
    color = shader.inputs["Base Color"]
    mix = tree.nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1
    if color.is_linked:
        tree.links.new(color.links[0].from_socket, mix.inputs[1])
    else:
        mix.inputs[1].default_value = color.default_value
    attr = tree.nodes.new("ShaderNodeAttribute")
    attr.attribute_name = AO
    tree.links.new(attr.outputs["Fac"], mix.inputs[2])
    tree.links.new(mix.outputs[0], color)


def _workbench_colors(data):
    ao = data.attributes[AO]
    source = data.color_attributes.active_color
    layer = data.color_attributes.new(name="Studiovorschau", type="BYTE_COLOR", domain="CORNER")
    for face in data.polygons:
        mat = data.materials[face.material_index]
        for loop in face.loop_indices:
            i = data.loops[loop].vertex_index
            rgb = mat.diffuse_color if source is None else source.data[
                i if source.domain == "POINT" else loop].color
            layer.data[loop].color = (*[v * ao.data[i].value for v in rgb[:3]], 1)
    data.color_attributes.active_color = layer


def render_preview(name, engine="BLENDER_EEVEE"):
    """Rendert die Nahstufe nach dem Export, damit Studioobjekte lokal bleiben."""
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    points = []
    for obj in scene.objects:
        if obj.type != "MESH":
            continue
        ancestor = obj
        while ancestor and not ancestor.name.endswith(("_lod1", "_lod2")):
            ancestor = ancestor.parent
        obj.hide_render = ancestor is not None
        if not obj.hide_render:
            points.extend(obj.matrix_world @ Vector(corner) for corner in obj.bound_box)
    bounds = [(min(p[i] for p in points), max(p[i] for p in points)) for i in range(3)]
    center = Vector([(low + high) / 2 for low, high in bounds])
    scale = max(high - low for low, high in bounds)
    floor = box("Studioboden", (0, 0, -.006), (100, 100, .010), "kunststoff_grau", 0)
    floor.data.attributes.new(AO, "FLOAT", "POINT").data.foreach_set("value", [1.] * 8)

    camera = bpy.data.objects.new("Kamera", bpy.data.cameras.new("Kamera"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    direction = {
        "pc_tower": (-1.65, -1.85, .95),
        "gpu_dual": (-1.6, -1.8, 1.65),
        "asic_s9": (1.65, -1.8, 1.65),
    }.get(name, (-1.5, -1.8, 1.65))
    camera.location = center + Vector(direction).normalized() * scale * 4
    camera.rotation_euler = (center - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.type = "ORTHO"
    inverse = camera.rotation_euler.to_quaternion().inverted()
    projected = [inverse @ (point - center) for point in points]
    camera.data.ortho_scale = 2.16 * max(max(abs(p.x), abs(p.y)*4/3) for p in projected)
    camera.location = center + Vector(direction).normalized() * (camera.data.ortho_scale * 4 / 1.52)

    scene.render.engine = engine
    if engine == "BLENDER_EEVEE":
        world = scene.world or bpy.data.worlds.new("Studioumgebung")
        scene.world = world
        world.use_nodes = True
        world.node_tree.nodes["Background"].inputs["Color"].default_value = (.20, .22, .25, 1)
        for label, direction, energy, size in (
            ("Hauptlicht", (-2, -3, 5), 950, 2.5),
            ("Aufhellung", (-4, -1, 2), 380, 3.2),
            ("Kontur", (1, 4, 3), 730, 1.8),
        ):
            lamp = bpy.data.objects.new(label, bpy.data.lights.new(label, "AREA"))
            scene.collection.objects.link(lamp)
            lamp.location = center + Vector(direction) * scale
            lamp.rotation_euler = (center - lamp.location).to_track_quat("-Z", "Y").to_euler()
            lamp.data.energy = energy * scale ** 2
            lamp.data.shape = "DISK"
            lamp.data.size = size * scale
        for mat in bpy.data.materials:
            if not mat.node_tree:
                continue
            shader = mat.node_tree.nodes.get("Principled BSDF")
            if not shader:
                continue
            _show_ao(mat, shader)
            metal = mat.name in METALS
            shader.inputs["Metallic"].default_value = 1 if metal else 0
            shader.inputs["Roughness"].default_value = ROUGHNESS.get(mat.name, .40 if metal else .56)
            if mat.name in {"glas", "glas_dunkel", "folie"}:
                mat.surface_render_method = "BLENDED"
                shader.inputs["Alpha"].default_value = {"glas": .18, "glas_dunkel": .5, "folie": .3}[mat.name]
                shader.inputs["Roughness"].default_value = ROUGHNESS.get(mat.name, .22)
            if mat.name.startswith("led_"):
                shader.inputs["Emission Color"].default_value = mat.diffuse_color
                shader.inputs["Emission Strength"].default_value = 1.6
    else:
        scene.display.shading.color_type = "VERTEX"
        for data in {o.data for o in scene.objects if o.type == "MESH" and not o.hide_render}:
            _workbench_colors(data)
        for obj in scene.objects:
            if obj.type == "MESH" and obj.data.materials[0].name == "glas":
                obj.hide_render = True

    scene.render.resolution_x = 800
    scene.render.resolution_y = 600
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    directory = Path(scene.get("preview_dir", ROOT / "docs/img/umbau/modelle"))
    directory.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(directory / f"{name}.png")
    bpy.ops.render.render(write_still=True)

