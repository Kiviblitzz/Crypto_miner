"""Bauteile mit lokalen Ursprüngen für bewegliche Teile."""

import math

import bpy
from mathutils import Vector

from .geometry import box, cylinder, empty, join, mesh, ring, tube


def fan(name, at, diameter, depth, axis, lod, *, blades=9, grill=False, frame=True):
    """Lüfter mit Nabe am Ursprung. axis zeigt zur Ansaugseite des Bauteils."""
    sides = (20, 12, 8)[lod]
    radius = diameter / 2
    rotation = Vector((0, 0, 1)).rotation_difference(Vector(axis))
    stand = empty(f"Halter_{name}", at)
    stand.rotation_mode = "QUATERNION"
    stand.rotation_quaternion = rotation
    if frame:
        rim = ring(f"Rahmen_{name}", (0, 0, 0), radius, radius * .89, depth,
                   "kunststoff_schwarz", sides)
        rim.parent = stand
        if lod < 2:
            for x in (-1, 1):
                for y in (-1, 1):
                    corner = (x * radius * .79, y * radius * .79)
                    box("Montageecke", (*corner, 0),
                        (radius * .40, radius * .40, depth), "kunststoff_schwarz",
                        .001 if lod == 0 else 0).parent = stand
                    if lod == 0:
                        cylinder("Schraubenkopf", (*corner, depth / 2 + .0007),
                                 radius * .06, .0014, "stahl", 8).parent = stand

    rotor = empty(f"spin_{name}", parent=stand)
    hub = cylinder("Nabe", (0, 0, 0), radius * .29, depth * .78, "kunststoff_grau", sides)
    hub.parent = rotor
    parts = [hub]
    if lod < 2:
        steps = (4, 1)[lod]
        for blade in range(blades if lod == 0 else min(5, blades)):
            phase = math.tau * blade / (blades if lod == 0 else min(5, blades))
            verts = []
            for thickness in (-1, 1):
                for i in range(steps + 1):
                    t = i / steps
                    r = radius * (.26 + .60 * t)
                    for edge in (0, 1):
                        angle = phase + .61 * t - .16 * t * t + edge * (.40 + .12 * t)
                        z = depth * (.02 - .10 * t + (edge - .5) * .63 + thickness * .10)
                        verts.append((r * math.cos(angle), r * math.sin(angle), z))
            n = 2 * (steps + 1)
            faces = [(0, n, n + 1, 1),
                     (n - 2, n - 1, 2 * n - 1, 2 * n - 2)]
            for i in range(0, n - 2, 2):
                faces += [(i, i + 1, i + 3, i + 2),
                          (n + i, n + i + 2, n + i + 3, n + i + 1),
                          (i, i + 2, n + i + 2, n + i),
                          (i + 1, n + i + 1, n + i + 3, i + 3)]
            part = mesh("Flügel", verts, faces, "kunststoff_grau", smooth=True)
            part.parent = rotor
            parts.append(part)
        join(parts, "Rotor")
    if grill:
        guard_z = depth / 2 + .0013
        guard = []
        for factor in ([.26, .46, .66, .86] if lod == 0 else [.64, .86] if lod == 1 else []):
            radius_at = radius * factor
            guard.append(ring("Schutzring", (0, 0, depth / 2 + .00175), radius_at,
                              radius_at - .0015, .0015, "stahl", sides))
        for diagonal in (1, -1) if lod < 2 else (1,):
            span = radius * .67
            guard.append(tube("Schutzstrebe", [(-span, -diagonal * span, guard_z),
                                               (span, diagonal * span, guard_z)],
                              .0012, "stahl", 4))
        for part in guard:
            part.parent = stand
        join(guard, "Lüftergitter")
    # Den festen Rahmen zu einem Mesh zusammenfassen. Die Nabe bleibt unabhängig.
    fixed = [child for child in stand.children if child.type == "MESH"]
    if fixed:
        join(fixed, "Lüfterrahmen")
    return rotor


def build_levels(name, builder):
    """Ruft builder(lod) dreimal auf und gruppiert die jeweils gebauten Teile."""
    for lod in range(3):
        before = set(bpy.context.scene.objects)
        suffix = f"_lod{lod}" if lod else ""
        stage = empty(name + suffix)
        builder(lod)
        parts = [obj for obj in bpy.context.scene.objects if obj not in before and obj != stage]
        static = [obj for obj in parts if obj.type == "MESH" and obj.parent is None
                  and obj.data.materials.get("glas") is None
                  and not obj.name.startswith(("led_", "spin_", "slot_"))]
        merged = set(static[1:])
        remaining = [obj for obj in parts if obj not in merged]
        if static:
            join(static, "Gehäuse" + suffix).parent = stage
        for obj in remaining:
            if obj.parent is None:
                obj.parent = stage
            if lod and obj.name.startswith(("led_", "spin_", "slot_")):
                obj.name = obj.name.split(".")[0] + suffix

