"""Metergeometrie für kleine Baugruppen und zusammenhängend bemalte Außenansichten."""

from functools import lru_cache
from math import cos, sin, tau
from pathlib import Path

import bpy
from mathutils import Vector

from lib.export import ROOT
from lib.geometry import uv_meters
from lib.materials import material
from lib.preview import _show_ao, _workbench_colors


@lru_cache(maxsize=512)
def linear(rgb):
    values = [(rgb >> shift & 255) / 255 for shift in (16, 8, 0)]
    return tuple(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in values)


def suffix(lod):
    return ("", "_lod1", "_lod2")[lod]


class Baugruppe:
    """Ein Mesh je Bauteil. Bemalung teilt sich auch an Materialgrenzen einen Zeichenaufruf."""

    def __init__(self):
        self.points, self.faces, self.surfaces, self.smooth = [], [], [], []
        self.paint, self.mask = [], {}

    def add(self, points, faces, surface, smooth=False):
        points, faces = list(points), list(faces)
        start = len(self.points)
        self.points.extend(points)
        self.faces.extend(tuple(start + i for i in f) for f in faces)
        painted = isinstance(surface, int)
        self.surfaces.extend(["blech_weiss" if painted else surface] * len(faces))
        if painted:
            self.paint.extend([linear(surface)] * len(points))
        self.smooth.extend([smooth] * len(faces))
        return start

    def box(self, at, size, surface):
        x, y, z = at
        w, d, h = (s / 2 for s in size)
        ring = [(x-w, y-d), (x+w, y-d), (x+w, y+d), (x-w, y+d)]
        self.add([(px, py, pz) for pz in (z-h, z+h) for px, py in ring],
                 [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                  (2, 3, 7, 6), (3, 0, 4, 7)], surface)

    def pane(self, x, y, bottom, w, h, color, mask=None):
        if mask is not None:
            self.mask[len(self.faces)] = mask
        self.add([(x-w/2, y, bottom), (x+w/2, y, bottom),
                  (x+w/2, y, bottom+h), (x-w/2, y, bottom+h)], [(0, 1, 2, 3)], color)

    def loft(self, rings, surface, smooth=True, caps=True):
        rings = [list(row) for row in rings]
        n, m = len(rings[0]), len(rings)
        faces = [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i)
                 for j in range(m-1) for i in range(n)]
        if caps:
            faces.extend((tuple(reversed(range(n))), tuple(range((m-1)*n, m*n))))
        return self.add([p for row in rings for p in row], faces, surface, smooth)

    def pipe(self, a, b, r, end_r, n, surface):
        a, b = Vector(a), Vector(b)
        axis = (b-a).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        circle = [u*cos(i*tau/n) + v*sin(i*tau/n) for i in range(n)]
        return self.loft(([p + radius*t for t in circle] for p, radius in ((a, r), (b, end_r))), surface)

    def object(self, name, origin=(0, 0, 0), parent=None):
        data = bpy.data.meshes.new(name)
        origin = Vector(origin)
        data.from_pydata([Vector(p)-origin for p in self.points], [], self.faces)
        data.update()
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        obj.parent, obj.location = parent, origin
        slots = {key: i for i, key in enumerate(dict.fromkeys(self.surfaces))}
        for key in slots:
            data.materials.append(material(key))
        data.polygons.foreach_set("material_index", [slots[k] for k in self.surfaces])
        data.polygons.foreach_set("use_smooth", self.smooth)
        uv_meters(obj)
        if self.paint:
            layer = data.color_attributes.new(name="Bemalung", type="BYTE_COLOR", domain="POINT")
            layer.data.foreach_set("color", [c for rgb in self.paint for c in (*rgb, 1)])
            tree = material("blech_weiss").node_tree
            shader = tree.nodes["Principled BSDF"]
            if not shader.inputs["Base Color"].is_linked:
                attr = tree.nodes.new("ShaderNodeVertexColor")
                attr.layer_name = layer.name
                tree.links.new(attr.outputs["Color"], shader.inputs["Base Color"])
                shader.inputs["Metallic"].default_value = 0
                shader.inputs["Roughness"].default_value = .86
        if self.mask:
            layer = data.uv_layers.new(name="Nachtmaske", do_init=False)
            for poly in data.polygons:
                uv = self.mask.get(poly.index)
                for corner, loop in enumerate(poly.loop_indices):
                    layer.uv[loop].vector = uv[corner] if uv else (.25, .55)
        return obj


def preview_view(name, engine, eye, target, width, resolution, *, hidden=(), lens=None):
    """Studiolicht bzw. Tageslicht mit demselben Ausschnitt für beide Vorschau-Engines."""
    scene = bpy.context.scene
    for obj in scene.objects:
        ancestor = obj
        while ancestor:
            if ancestor.name.endswith(("_lod1", "_lod2")) or ancestor.name in hidden:
                obj.hide_render = True
                break
            ancestor = ancestor.parent
    scene.render.engine = engine
    scene.display.shading.color_type = "VERTEX"
    if engine == "BLENDER_EEVEE":
        for mat in bpy.data.materials:
            if not mat.node_tree:
                continue
            shader = mat.node_tree.nodes.get("Principled BSDF")
            _show_ao(mat, shader)
        scene.world = bpy.data.worlds.new("Tageslicht")
        scene.world.use_nodes = True
        scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (.31, .40, .51, 1)
        for label, direction, energy, color in (("Sonne", (-4, -5, 6), 2.7, (1, .90, .78)),
                                                ("Streulicht", (3, -2, 2), 1.1, (.72, .85, 1))):
            lamp = bpy.data.lights.new(label, "SUN")
            lamp.energy, lamp.color, lamp.angle = energy, color, .30
            obj = bpy.data.objects.new(label, lamp)
            scene.collection.objects.link(obj)
            obj.rotation_euler = (-Vector(direction)).to_track_quat("-Z", "Y").to_euler()
    else:
        for data in {o.data for o in scene.objects if o.type == "MESH" and not o.hide_render}:
            _workbench_colors(data)
        for obj in scene.objects:
            if obj.name.startswith("Fensterglas"):
                obj.hide_render = True
    cam = bpy.data.objects.new("Ansicht", bpy.data.cameras.new("Ansicht"))
    scene.collection.objects.link(cam)
    cam.location = eye
    cam.rotation_euler = (Vector(target)-cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.clip_start, cam.data.clip_end = .01, 1600
    if lens:
        cam.data.lens = lens
    else:
        cam.data.type, cam.data.ortho_scale = "ORTHO", width
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = resolution
    scene.render.resolution_percentage = 100
    directory = Path(scene.get("preview_dir", ROOT / "docs/img/umbau/modelle"))
    directory.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(directory / (name + ".png"))
    bpy.ops.render.render(write_still=True)
