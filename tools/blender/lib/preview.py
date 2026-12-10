import bpy
from mathutils import Vector

from .export import ROOT
from .geometry import box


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
    box("Studioboden", (0, 0, -.006), (100, 100, .010), "kunststoff_grau", 0)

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
    camera.data.ortho_scale = scale * (1.85 if name == "pc_tower" else 1.52)

    scene.render.engine = engine
    if engine == "BLENDER_EEVEE":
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
            shader = mat.node_tree.nodes.get("Principled BSDF")
            metal = mat.name in {"stahl", "alu", "kupfer", "gold"}
            shader.inputs["Metallic"].default_value = .35 if metal else 0
            shader.inputs["Roughness"].default_value = .40 if metal else .56
            if mat.name == "glas":
                mat.surface_render_method = "BLENDED"
                shader.inputs["Alpha"].default_value = .18
                shader.inputs["Roughness"].default_value = .22
            if mat.name.startswith("led_"):
                shader.inputs["Emission Color"].default_value = mat.diffuse_color
                shader.inputs["Emission Strength"].default_value = 1.6
    else:
        scene.display.shading.color_type = "MATERIAL"
        scene.display.shading.show_cavity = True
        scene.display.shading.cavity_type = "BOTH"
        for obj in scene.objects:
            if obj.type == "MESH" and obj.data.materials[0].name == "glas":
                obj.hide_render = True

    scene.render.resolution_x = 800
    scene.render.resolution_y = 600
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    directory = ROOT / "docs/img/umbau/modelle"
    directory.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(directory / f"{name}.png")
    bpy.ops.render.render(write_still=True)

