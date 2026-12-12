from pathlib import Path

import bpy
import numpy as np

from .finish import AO, bake, mesh_groups, model_bounds

ROOT = Path(__file__).resolve().parents[3]
MODELS = ROOT / "src/assets/models"


class glTF2ExportUserExtension:
    """Blender-Exporthook: lineares RGB8 mit vier Byte Zeilenabstand für Meshopt."""
    is_critical = True

    def gather_mesh_hook(self, mesh, blender_mesh, obj, groups, modifiers, materials, settings):
        from io_scene_gltf2.blender.exp.accessors import array_to_accessor
        # Three.js benennt die Teilmeshes mehrerer Materialien nach dem Datenblock.
        mesh.name = blender_mesh.get("Modellmesh", mesh.name)
        for prim in mesh.primitives:
            attrs = prim.attributes
            source = attrs.pop(AO.upper())
            linear = np.frombuffer(source.buffer_view.data, dtype=np.float32)
            rgb = np.zeros((source.count, 4), dtype=np.uint8)
            rgb[:, :3] = np.rint(255 * linear[:, None])
            if "COLOR_0" in attrs and "COLOR_1" not in attrs:
                attrs["COLOR_1"] = attrs["COLOR_0"]
            attrs["COLOR_0"] = array_to_accessor("COLOR_0", rgb, settings, 5121, "VEC3",
                                                 normalized=True)
            # Meter-UVs bleiben FLOAT. Der Exponentialfilter spart die Mantissen-Enden.
            # Weitere UV-Kanäle enthalten auch exakte Steuermasken.
            if "TEXCOORD_0" in attrs:
                name = "TEXCOORD_0"
                uv = np.frombuffer(attrs[name].buffer_view.data, np.float32).reshape(-1, 2)
                filtered = np.empty_like(uv, dtype=np.int32)
                settings["meshopt_encoder"].encodeFilterExp(filtered.ctypes.data, len(uv), 8,
                                                            18, uv.ctypes.data, 1)
                uv_view = array_to_accessor(name, filtered, settings, 5126, "VEC2")
                uv_view.buffer_view.extensions[settings["gltf_meshopt_extension"]]["filter"] = "EXPONENTIAL"
                attrs[name] = uv_view

    def gather_gltf_extensions_hook(self, gltf, settings):
        for mesh in gltf.meshes:
            for primitive in mesh.primitives:
                accessor = gltf.accessors[primitive.attributes["COLOR_0"]]
                gltf.buffer_views[accessor.buffer_view].byte_stride = 4


def export_glb(name, directory=MODELS, *, animated=False):
    """Exportiert die sichtbare Szene mit Namen, Materialien und UVs."""
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    file = directory / f"{name}.glb"
    if any(obj.type == "MESH" and obj.visible_get() and AO not in obj.data.attributes
           for obj in bpy.context.scene.objects):
        groups = mesh_groups()
        low, high = model_bounds(groups)
        bake(groups, max(high - low))
    # Geskinnte Meshes behalten den Armatur-Modifier für den Export.
    addons = bpy.context.preferences.addons
    hook = addons.new()
    hook.module = __name__
    try:
        result = bpy.ops.export_scene.gltf(
            filepath=str(file), export_format="GLB", check_existing=False,
            use_visible=True, export_apply=not animated, export_yup=True, export_cameras=False,
            export_lights=False, export_extras=False, export_animations=animated,
            export_image_format="NONE", export_attributes=True,
            export_meshopt_compression_enable=True, export_meshopt_extension="EXT_meshopt_compression",
        )
    finally:
        addons.remove(hook)
    if result != {"FINISHED"} or not file.is_file():
        raise RuntimeError(f"GLB-Export fehlgeschlagen: {file}")
    return file

