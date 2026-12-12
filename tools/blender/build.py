"""Modelle per Blender-Python oder im Blender-Hintergrund bauen."""

import argparse
import importlib.util
import math
import sys
from pathlib import Path
from time import perf_counter, sleep
from uuid import uuid4

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import bpy

from lib import clear_scene, export_glb, triangles
from lib.budget import BUDGETS, limits
from lib.export import MODELS
from lib.finish import bake, finish_mesh, mesh_groups, model_bounds


def build_model(name, preview, engine, *, bevel=None, preview_dir=None):
    clear_scene()
    spec = importlib.util.spec_from_file_location(name, HERE / "models" / f"{name}.py")
    model = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(model)
    model.build()

    groups = mesh_groups()

    def count_levels():
        counts = [0, 0, 0]
        for (lod, _), objects in groups.items():
            counts[lod] += sum(triangles(obj) for obj in objects)
        return counts

    low, high = model_bounds(groups)
    extent = max(high - low)
    width = getattr(model, "BEVEL", None) if bevel is None else bevel
    if width is None:
        width = min(.008, max(.001, extent * .004))
    if not math.isfinite(width) or width < 0:
        raise ValueError("Die Fasenbreite muss endlich und mindestens null sein")
    base = count_levels()
    max_bytes, max_triangles = limits(name)
    # Auch in dicht bestückten Szenen bleibt der Nahstufenzuwachs begrenzt.
    near_limit = min(max_triangles[0], base[0] + max(96, base[0] // 4))
    # Einzelne baugleiche Rotoren teilen eine Vorlage. Gruppen mit mehreren
    # beweglichen Bauteilen brauchen ihre eigene gegenseitige Verschattung.
    originals = {}
    for (lod, moving), objects in groups.items():
        group = moving if moving and len(objects) > 1 else bool(moving)
        for obj in objects:
            originals[obj] = (lod, obj.data, group)
    MODELS.mkdir(parents=True, exist_ok=True)
    temp = MODELS / (".build-" + uuid4().hex)
    temp.mkdir()
    try:
        for quality in ((2, 1, 0) if width else (0,)):
            copies = {}
            for obj, key in originals.items():
                if key not in copies:
                    lod, original, _ = key
                    obj.data = original.copy()
                    obj.data["Modellmesh"] = original.name
                    finish_mesh(obj, lod, extent, width, quality)
                    copies[key] = obj
            for obj, key in originals.items():
                obj.data = copies[key].data
            counts = count_levels()
            trial_low, trial_high = model_bounds(groups)
            deviation = max(abs(v) for delta in (trial_low-low, trial_high-high) for v in delta)
            if quality and deviation > .002:
                reason = f"Außenmaß um {deviation*1000:.2f} mm verschoben"
            elif quality and counts[0] > near_limit:
                reason = f"{counts[0]} > {near_limit} Dreiecke"
            else:
                bake(groups, extent)
                file = export_glb(name, temp, animated=getattr(model, "ANIMATED", False))
                size = file.stat().st_size
                if size <= max_bytes or quality == 0:
                    break
                reason = f"{size} > {max_bytes} Bytes"
            print(f"{name}: Fase reduziert ({quality} Segmente, {reason})", flush=True)
            trial_meshes = {obj.data for obj in copies.values()}
            for obj, key in originals.items():
                obj.data = key[1]
            for trial in trial_meshes:
                bpy.data.meshes.remove(trial)
        print(f"{name}: {' / '.join(map(str, counts))} Dreiecke · {size:,} Bytes", flush=True)
        for lod, (count, limit) in enumerate(zip(counts, max_triangles)):
            if count > limit:
                raise ValueError(f"{name}: LOD{lod} mit {count} Dreiecken überschreitet {limit}")
        if size > max_bytes:
            raise ValueError(f"{name}: {size} Bytes überschreiten {max_bytes}")
        total = size + sum(p.stat().st_size for p in MODELS.glob("*.glb") if p.name != file.name)
        if total > BUDGETS["totalBytes"]:
            raise ValueError(f"GLBs zusammen: {total} Bytes überschreiten {BUDGETS['totalBytes']}")
        # Unter Windows kann ein gleichzeitig lesender Prüfer das Ziel kurz sperren.
        for attempt in range(6):
            try:
                file.replace(MODELS / file.name)
                break
            except PermissionError as error:
                if getattr(error, "winerror", None) not in (5, 32, 33) or attempt == 5:
                    raise
                sleep(.05 * 2**attempt)
    finally:
        (temp / f"{name}.glb").unlink(missing_ok=True)
        temp.rmdir()
    if preview:
        from lib.preview import render_preview
        if preview_dir:
            bpy.context.scene["preview_dir"] = str(Path(preview_dir).resolve())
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
    parser.add_argument("--bevel", type=float, help="Fasenbreite in Metern (0 schaltet die Bau-Fase aus)")
    parser.add_argument("--preview-dir", type=Path, help="Zielordner für die Vorschauen")
    args = parser.parse_args(argv)
    engine = "BLENDER_WORKBENCH" if args.workbench else "BLENDER_EEVEE"
    try:
        start = perf_counter()
        for name in names if args.all else [args.name]:
            build_model(name, args.preview, engine, bevel=args.bevel, preview_dir=args.preview_dir)
        print(f"Bauzeit: {perf_counter() - start:.1f} s")
    except ValueError as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()

