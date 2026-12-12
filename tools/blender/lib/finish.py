"""Kantenfinish und lokale Umgebungsverdeckung in Modellkoordinaten."""

import math
from collections import defaultdict

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

from .geometry import _apply, shade

AO = "_ao"


def mesh_groups():
    """Je LOD und beweglichem Ast eine getrennte Verdeckungsgruppe."""
    groups = defaultdict(list)
    bpy.context.view_layer.update()
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or not obj.visible_get():
            continue
        lod, moving = 0, None
        node = obj
        while node:
            if node.name.endswith(("_lod1", "_lod2")):
                lod = int(node.name[-1])
            if moving is None and (node.name.startswith(("spin_", "blades"))
                                   or node.name.split("_lod")[0] in {"arm", "bot"}):
                moving = node
            node = node.parent
        groups[lod, moving].append(obj)
    return groups


def model_bounds(groups):
    points = [obj.matrix_world @ v.co for (lod, _), objects in groups.items()
              if lod == 0 for obj in objects for v in obj.data.vertices]
    return tuple(Vector(fn(p[i] for p in points) for i in range(3)) for fn in (min, max))


def _bevel(obj, width, segments, min_length):
    # Bereits gerundete Kanten, offene Aufkleber und feinste Gitter aussparen.
    bm = bmesh.new()
    try:
        bm.from_mesh(obj.data)
        bm.normal_update()
        weights = bm.edges.layers.float.new("Kantenbreite")
        selected = False
        for edge in bm.edges:
            if (not edge.is_manifold or not edge.is_convex
                    or edge.calc_length() < min_length
                    or edge.calc_face_angle() < math.radians(65)):
                continue
            # Die Höhe der Nachbarflächen begrenzt die Fase bei dünnem Blech.
            clearance = min(face.calc_area() / edge.calc_length() for face in edge.link_faces)
            edge[weights] = min(1.0, .22 * clearance / width)
            selected = True
        if not selected:
            return
        bm.to_mesh(obj.data)
    finally:
        bm.free()
    mod = obj.modifiers.new("Lichtkante", "BEVEL")
    mod.limit_method = "WEIGHT"
    mod.edge_weight = "Kantenbreite"
    mod.width = width
    mod.segments = segments
    mod.use_clamp_overlap = True
    _apply(obj, mod)
    obj.data.attributes.remove(obj.data.attributes["Kantenbreite"])


def finish_mesh(obj, lod, extent, width, quality):
    # Anatomie und Gesichtsdetails haben vom Autor geglättete Normalen.
    if obj.find_armature() or obj.parent_type == "BONE":
        return
    # Gemalte Motive samt Fenstermasken nutzen die vom Modell vorgegebenen
    # Eckwerte. Blender interpoliert ihre UVs beim Fasen nicht reproduzierbar.
    if lod == 0 and width and quality and not obj.data.color_attributes:
        _bevel(obj, width, quality, max(width * 3, extent * (.055 if quality == 2 else .14)))
    shade(obj, angle=math.radians(58))
    normal = obj.modifiers.new("Flächennormalen", "WEIGHTED_NORMAL")
    normal.mode = "FACE_AREA_WITH_ANGLE"
    normal.weight = 30
    normal.keep_sharp = True
    _apply(obj, normal)


# Gleichmäßig über die Kosinus-Halbkugel, ohne Zufallszustand.
def _directions(count):
    for i in range(count):
        r = math.sqrt((i + .5) / count)
        a = i * math.pi * (3 - math.sqrt(5))
        yield r * math.cos(a), r * math.sin(a), math.sqrt(1 - r*r)


RAYS = tuple(_directions(16))


def bake(groups, extent):
    reach = min(.55, max(.012, extent * .20))
    bias = max(.000025, reach * .0005)
    samples = {}
    for (_, moving), objects in groups.items():
        coords, faces, parts = [], [], []
        for obj in objects:
            # Ein Rotor behält seine AO auch bei anderer Einbaurichtung.
            matrix = obj.matrix_world
            if moving:
                matrix = moving.matrix_world.inverted_safe() @ matrix
            start = len(coords)
            points = [matrix @ vert.co for vert in obj.data.vertices]
            coords.extend(points)
            parts.append((obj, points, matrix.to_3x3().inverted_safe().transposed()))
            transparent = {i for i, mat in enumerate(obj.data.materials) if mat and
                           mat.name in {"glas", "glas_dunkel", "folie", "pvc_lamelle"}}
            faces.extend(tuple(start + v for v in face.vertices) for face in obj.data.polygons
                         if face.material_index not in transparent)
        tree = BVHTree.FromPolygons(coords, faces)
        for obj, points, normal_matrix in parts:
            values = []
            for vert, point in zip(obj.data.vertices, points):
                normal = (normal_matrix @ vert.normal).normalized()
                tangent = normal.orthogonal().normalized()
                bitangent = normal.cross(tangent)
                origin = point + normal * bias
                blocked = 0.
                for x, y, z in RAYS:
                    ray = tangent*x + bitangent*y + normal*z
                    distance = tree.ray_cast(origin, ray, reach)[3]
                    if moving is None and origin.z >= -bias and ray.z < -.0001:
                        ground = max(0., origin.z) / -ray.z
                        distance = min(ground, distance if distance is not None else reach)
                    if distance is not None:
                        blocked += max(0., 1 - distance / reach)
                values.append(1 - .65 * blocked / len(RAYS))
            # Baugleiche Module teilen ihr Mesh. Alle Einbauorte tragen zur AO bei.
            if obj.data not in samples:
                samples[obj.data] = []
            samples[obj.data].append(values)
    for data, placements in samples.items():
        attr = data.attributes.get(AO) or data.attributes.new(AO, "FLOAT", "POINT")
        attr.data.foreach_set("value", np.mean(placements, axis=0).astype(np.float32))
