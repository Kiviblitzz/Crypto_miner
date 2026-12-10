"""Modelle per Blender-Python oder im Blender-Hintergrund bauen."""

import argparse
import importlib.util
import sys
from pathlib import Path
from uuid import uuid4

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import bpy

from lib import clear_scene, export_glb, triangles
from lib.budget import BUDGETS, limits
from lib.export import MODELS


def build_model(name, preview, engine):
    clear_scene()
    spec = importlib.util.spec_from_file_location(name, HERE / "models" / f"{name}.py")
    model = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(model)
    model.build()

    counts = [0, 0, 0]
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or not obj.visible_get():
            continue
        node, lod = obj, 0
        while node:
            if node.name.endswith(("_lod1", "_lod2")):
                lod = int(node.name[-1])
                break
            node = node.parent
        counts[lod] += triangles(obj)

    max_bytes, max_triangles = limits(name)
    MODELS.mkdir(parents=True, exist_ok=True)
    temp = MODELS / (".build-" + uuid4().hex)
    temp.mkdir()
    try:
        file = export_glb(name, temp, animated=getattr(model, "ANIMATED", False))
        size = file.stat().st_size
        print(f"{name}: {' / '.join(map(str, counts))} Dreiecke · {size:,} Bytes", flush=True)
        for lod, (count, limit) in enumerate(zip(counts, max_triangles)):
            if count > limit:
                raise ValueError(f"{name}: LOD{lod} mit {count} Dreiecken überschreitet {limit}")
        if size > max_bytes:
            raise ValueError(f"{name}: {size} Bytes überschreiten {max_bytes}")
        total = size + sum(p.stat().st_size for p in MODELS.glob("*.glb") if p.name != file.name)
        if total > BUDGETS["totalBytes"]:
            raise ValueError(f"GLBs zusammen: {total} Bytes überschreiten {BUDGETS['totalBytes']}")
        file.replace(MODELS / file.name)
    finally:
        (temp / f"{name}.glb").unlink(missing_ok=True)
        temp.rmdir()
    if preview:
        from lib.preview import render_preview
        if hasattr(model, "preview"):
            model.preview(engine)
        else:
            render_preview(name, engine)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    names = sorted(p.stem for p in (HERE / "models").glob("*.py") if not p.stem.startswith("_"))
    parser = argparse.ArgumentParser(description=__doc__)
    target = parser.add_mutually_exclusive_group(required=True)
    target.add_argument("name", nargs="?", choices=names)
    target.add_argument("--all", action="store_true", help="Alle Modellskripte bauen")
    parser.add_argument("--preview", action="store_true", help="Vorschau nach dem Export rendern")
    parser.add_argument("--workbench", action="store_true", help="Workbench für die Vorschau verwenden")
    args = parser.parse_args(argv)
    engine = "BLENDER_WORKBENCH" if args.workbench else "BLENDER_EEVEE"
    try:
        for name in names if args.all else [args.name]:
            build_model(name, args.preview, engine)
    except ValueError as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()

