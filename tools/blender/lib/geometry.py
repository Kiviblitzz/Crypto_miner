import math

import bpy
from mathutils import Quaternion, Vector

from .materials import material


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"


def empty(name, at=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = at
    return obj


def mesh(name, verts, faces, mat, at=(0, 0, 0), smooth=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = at
    data.materials.append(material(mat))
    shade(obj, smooth)
    uv_meters(obj)
    return obj


def shade(obj, smooth=True, angle=math.radians(42)):
    """Glatt mit scharfen Kanten oberhalb des Winkels in Radiant."""
    for face in obj.data.polygons:
        face.use_smooth = smooth
    obj.data.set_sharp_from_angle(angle=angle if smooth else math.pi)


def uv_meters(obj):
    """Planare Box-Projektion pro Fläche. Lokale Maße sind in Metern."""
    data = obj.data
    layer = data.uv_layers.active or data.uv_layers.new(name="Meter")
    for face in data.polygons:
        normal = face.normal
        axis = max(range(3), key=lambda i: abs(normal[i]))
        u, v = ((1, 2), (2, 0), (0, 1))[axis]
        sign = 1 if normal[axis] >= 0 else -1
        for index in face.loop_indices:
            co = data.vertices[data.loops[index].vertex_index].co
            layer.uv[index].vector = (co[u] * sign, co[v])


def _apply(obj, modifier):
    with bpy.context.temp_override(object=obj, active_object=obj):
        bpy.ops.object.modifier_apply(modifier=modifier.name)


def box(name, at, size, mat, bevel=.001, segments=1):
    """Quader mit Mittelpunkt at und Kantenlängen size."""
    x, y, z = (value / 2 for value in size)
    verts = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z),
             (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    faces = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4),
             (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    obj = mesh(name, verts, faces, mat, at)
    if bevel:
        mod = obj.modifiers.new("Fase", "BEVEL")
        mod.width, mod.segments = bevel, segments
        _apply(obj, mod)
        uv_meters(obj)
    return obj


def _circle(radius, z, sides):
    return [(radius * math.cos(a), radius * math.sin(a), z)
            for a in (math.tau * i / sides for i in range(sides))]


def cylinder(name, at, radius, depth, mat, sides=24, axis=(0, 0, 1)):
    """Zylinder mit lokaler Z-Achse, ausgerichtet nach axis."""
    verts = _circle(radius, -depth / 2, sides) + _circle(radius, depth / 2, sides)
    faces = [tuple(reversed(range(sides))), tuple(range(sides, 2 * sides))]
    for i in range(sides):
        j = (i + 1) % sides
        faces.append((i, j, j + sides, i + sides))
    obj = mesh(name, verts, faces, mat, at, smooth=True)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector(axis))
    return obj


def ring(name, at, outer, inner, depth, mat, sides=24):
    """Geschlossener Ring in der XY-Ebene."""
    verts = (_circle(outer, -depth / 2, sides) + _circle(outer, depth / 2, sides)
             + _circle(inner, depth / 2, sides) + _circle(inner, -depth / 2, sides))
    faces = []
    for row in range(4):
        for i in range(sides):
            j = (i + 1) % sides
            a, b = row * sides, ((row + 1) % 4) * sides
            faces.append((a + i, a + j, b + j, b + i))
    return mesh(name, verts, faces, mat, at, smooth=True)


def tube(name, points, radius, mat, sides=8):
    """Geschlossenes Rohr durch die Stützpunkte, mit weichen Knicken."""
    points = [Vector(point) for point in points]
    tangent = (points[1] - points[0]).normalized()
    normal = tangent.orthogonal().normalized()
    verts, faces = [], [tuple(reversed(range(sides)))]
    for i, point in enumerate(points):
        direction = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        normal = tangent.rotation_difference(direction) @ normal
        tangent = direction
        for j in range(sides):
            verts.append(point + (Quaternion(tangent, math.tau * j / sides) @ normal) * radius)
        if i:
            a, b = (i - 1) * sides, i * sides
            for j in range(sides):
                k = (j + 1) % sides
                faces.append((a + j, a + k, b + k, b + j))
    faces.append(tuple(range(len(verts) - sides, len(verts))))
    return mesh(name, verts, faces, mat, smooth=True)


def slats(name, at, size, mat, count, pitch, axis=0, bevel=0):
    """Parallele Lamellen mit Dicke aus size und Abstand pitch (Mitte zu Mitte)."""
    parts = []
    for i in range(count):
        center = list(at)
        center[axis] += (i - (count - 1) / 2) * pitch
        parts.append(box(name, center, size, mat, bevel))
    return parts


def join(objects, name=None):
    """Verbindet Meshes, erhält Materialien und UVs. Gibt das erste Objekt zurück."""
    target = objects[0]
    if len(objects) > 1:
        with bpy.context.temp_override(object=target, active_object=target,
                                       selected_editable_objects=objects):
            bpy.ops.object.join()
    if name:
        target.name = name
    return target


def make_lods(obj, ratios=(0.25, 0.04)):
    """Zwei Decimate-Kopien als Geschwister. Die Nahstufe bleibt erhalten."""
    lods = []
    for level, ratio in enumerate(ratios, 1):
        copy = obj.copy()
        copy.data = obj.data.copy()
        obj.users_collection[0].objects.link(copy)
        copy.name = f"{obj.name}_lod{level}"
        mod = copy.modifiers.new("LOD", "DECIMATE")
        mod.ratio = ratio
        _apply(copy, mod)
        uv_meters(copy)
        lods.append(copy)
    return tuple(lods)


def triangles(obj):
    if obj.type != "MESH":
        return 0
    data = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    data.calc_loop_triangles()
    return len(data.loop_triangles)

