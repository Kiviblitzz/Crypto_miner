from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[3]
MODELS = ROOT / "src/assets/models"


def export_glb(name, directory=MODELS, *, animated=False):
    """Exportiert die sichtbare Szene mit Namen, Materialien und UVs."""
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    file = directory / f"{name}.glb"
    props = bpy.ops.export_scene.gltf.get_rna_type().properties
    compression = {}
    if "export_meshopt_compression_enable" in props:
        compression = dict(export_meshopt_compression_enable=True,
                           export_meshopt_extension="EXT_meshopt_compression")
    # Geskinnte Meshes behalten den Armatur-Modifier für den Export.
    result = bpy.ops.export_scene.gltf(
        filepath=str(file), export_format="GLB", check_existing=False,
        use_visible=True, export_apply=not animated, export_yup=True, export_cameras=False,
        export_lights=False, export_extras=False, export_animations=animated,
        export_image_format="NONE", export_draco_mesh_compression_enable=False,
        **compression,
    )
    if result != {"FINISHED"} or not file.is_file():
        raise RuntimeError(f"GLB-Export fehlgeschlagen: {file}")
    return file

