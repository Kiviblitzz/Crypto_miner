"""Fjordkulisse in Metern. +Y führt von der Glasfront weg, Z ist die Höhe."""

from bisect import bisect_right
from math import cos, exp, pi, sin
from random import Random

import bpy
from mathutils import Vector

from lib import material
from lib.export import ROOT


NAME = "fjord_panorama"
WATER = -1.6
# Tiefe, linkes Ufer, rechtes Ufer. Hinten verschwindet die Rinne hinter dem linken Hang.
COAST = ((20, -42, 69), (58, -43, 61), (102, -50, 46), (150, -62, 42),
         (200, -76, 35), (250, -97, 13), (315, -137, -36), (425, -210, -139),
         (510, -264, -202))
HUTS = ((-49, 59, 5.2, 4), (-52.5, 72, 4.3, 3.5),
        (-52, 86, 5.8, 4.4), (-58, 101, 4.7, 3.8))


def mix(a, b, t):
    return a + (b - a) * t


def linear(rgb):
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
                 for v in ((rgb >> shift & 255) / 255 for shift in (16, 8, 0)))


def blend(a, b, t):
    return tuple(mix(x, y, t) for x, y in zip(a, b))


def smoothstep(start, end, value):
    t = min(1, max(0, (value-start)/(end-start)))
    return t*t*(3-2*t)


HAZE = linear(0x9FB5CC)
SHORE, GRASS, ROCK, SNOW = map(linear, (0xA29F8E, 0x647557, 0x677079, 0xE8EDF0))


def air(color, depth):
    return blend(color, HAZE, .72*smoothstep(75, 490, depth))


class Batch:
    def __init__(self):
        self.vertices, self.faces, self.colors, self.smooth = [], [], [], []

    def add(self, points, faces, rgb, smooth=False):
        start = len(self.vertices)
        self.vertices.extend(points)
        self.faces.extend(tuple(start + i for i in face) for face in faces)
        self.smooth.extend([smooth] * len(faces))
        color = linear(rgb)
        self.colors.extend(air(color, y) for _, y, _ in points)

    def box(self, x, y, z, w, d, h, color):
        self.add([(x + i*w/2, y + j*d/2, z + k*h)
                  for k in (0, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))],
                 [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                  (2, 3, 7, 6), (3, 0, 4, 7)], color)

    def tube(self, a, b, r, sides, color, taper=1):
        forward = (Vector(b) - Vector(a)).normalized()
        right = forward.cross(Vector((0, 1, 0))).normalized()
        up = forward.cross(right)
        radial = [cos(2*pi*i/sides)*right + sin(2*pi*i/sides)*up for i in range(sides)]
        points = [tuple(Vector(a) + r*v) for v in radial]
        if taper == 0:
            points.append(b)
            faces = [(i, (i+1) % sides, sides) for i in range(sides)]
        else:
            points.extend(tuple(Vector(b) + r*taper*v) for v in radial)
            faces = [(i, (i+1) % sides, (i+1) % sides + sides, i + sides) for i in range(sides)]
        self.add(points, faces, color, smooth=taper != 0)

    def mesh(self, name, mat_name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        mesh.update()
        if mat_name == "blech_weiss":
            colors = mesh.color_attributes.new(name="Fjordfarben", type="BYTE_COLOR", domain="POINT")
            colors.data.foreach_set("color", [v for color in self.colors for v in (*color, 1)])
        uv = mesh.uv_layers.new(name="UVMap")
        uv.uv.foreach_set("vector", [v for loop in mesh.loops for v in self.vertices[loop.vertex_index][:2]])
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(material(mat_name))
        return obj


def shore(side, depth):
    column = 1 if side < 0 else 2
    for a, b in zip(COAST, COAST[1:]):
        if depth <= b[0]:
            t = (depth - a[0]) / (b[0] - a[0])
            return mix(a[column], b[column], t) + 1.8*sin(depth*.044 + side)
    return COAST[-1][column]


def elevation(side, depth, offset):
    if offset <= 0:
        return WATER + offset * .32
    ridge = (70 + depth*.17 + 27*sin(depth*.028 + side*2)
             + 10*sin(depth*.056 - side) + 3*cos(depth*.095 + side))
    rib = 1 + .14*sin(depth*.049 + offset*.055) + .046*cos(depth*.085 - offset*.089)
    valley = .76*exp(-((depth - 137) / 34)**2) if side > 0 else .5*exp(-((depth - 75) / 34)**2)
    slope = smoothstep(5, 76, offset)
    shoulder = exp(-((offset - 91 - 15*sin(depth*.038)) / 74)**2)
    return WATER + min(4.5, offset*.38) + ridge*slope*shoulder*rib*(1-valley)


def land_color(depth, offset, z):
    snowline = 83 + 13*sin(depth*.031 + offset*.046) + 6*cos(depth*.063 - offset*.08)
    berg = blend(GRASS, ROCK, smoothstep(14, 43, z))
    farbe = blend(berg, SNOW, smoothstep(snowline-9, snowline+9, z))
    farbe = blend(SHORE, farbe, smoothstep(0, 9, offset))
    schichtung = .94 + .06*sin(depth*.074 + offset*.093) + .05*cos(z*.11 - depth*.032)
    return tuple(c*schichtung for c in farbe)


def terrain(batch, lod):
    rows = (41, 24, 11)[lod]
    offsets = (
        (-5, 0, 3, 8, 14, 22, 32, 44, 58, 72, 87, 108, 142, 182),
        (-5, 0, 5, 16, 32, 54, 80, 107, 141, 182),
        (-5, 0, 9, 37, 89, 143, 182),
    )[lod]
    cols = len(offsets)
    depths = [mix(COAST[0][0], COAST[-1][0], (i / (rows - 1))**1.25) for i in range(rows)]
    strips = {}
    for side in (-1, 1):
        points, colors, faces = [], [], []
        for depth in depths:
            for offset in offsets:
                z = elevation(side, depth, offset)
                points.append((shore(side, depth) + side*offset, depth, z))
                colors.append(air(land_color(depth, offset, z), depth))
        for row in range(rows - 1):
            for col in range(cols - 1):
                a = row*cols + col
                b, c, d = a + 1, a + cols, a + cols + 1
                for face in ((a, b, c), (b, d, c)) if (row + col) % 2 else ((a, b, d), (a, d, c)):
                    faces.append(face if side > 0 else face[::-1])
        batch.add(points, faces, 0xFFFFFF, smooth=True)
        batch.colors[-len(points):] = colors
        strips[side] = points, faces
    return depths, cols, strips


def ground_at(terrain_grid, side, x, y):
    depths, cols, strips = terrain_grid
    points, faces = strips[side]
    row_points = 2 * (cols - 1)
    start = (bisect_right(depths, y) - 1) * row_points
    for face in faces[start:start + row_points]:
        (ax, ay, az), (bx, by, bz), (cx, cy, cz) = (points[i] for i in face)
        denom = (by-cy)*(ax-cx) + (cx-bx)*(ay-cy)
        a = ((by-cy)*(x-cx) + (cx-bx)*(y-cy)) / denom
        b = ((cy-ay)*(x-cx) + (ax-cx)*(y-cy)) / denom
        c = 1 - a - b
        if min(a, b, c) >= -1e-6:
            return a*az + b*bz + c*cz
    return WATER


def fir(batch, x, y, z, h, sides, angle):
    profil = ((.13, .13), (.23, .32), (.36, .12), (.45, .26), (.56, .09), (.64, .18))
    points = []
    for ring, (height, radius) in enumerate(profil):
        for i in range(sides):
            a = angle + 2*pi*(i+.22*(ring//2))/sides
            r = h*radius*(1+.14*sin(i*2.7+angle))
            points.append((x+r*cos(a), y+r*sin(a), z+h*(height+.032*cos(i*3+angle))))
    points.append((x+h*.035*cos(angle), y, z+h))
    faces = []
    for ring in range(len(profil)-1):
        for i in range(sides):
            a, b = ring*sides+i, ring*sides+(i+1) % sides
            faces.append((a, b, b+sides, a+sides))
    top = (len(profil)-1)*sides
    faces.extend((top+i, top+(i+1) % sides, len(points)-1) for i in range(sides))
    batch.add(points, faces, 0x456349, smooth=True)
    for ring, color in enumerate((0x304A39, 0x557252, 0x344D3A, 0x5C7857, 0x395441, 0x698461)):
        base = len(batch.colors)-len(points)+ring*sides
        batch.colors[base:base+sides] = [air(linear(color), p[1]) for p in points[ring*sides:(ring+1)*sides]]


def forest(batch, lod, rng, terrain_grid):
    for side in (-1, 1):
        trees = 0
        while trees < (23, 9, 1)[lod]:
            y = rng.uniform(39, 325)
            u = rng.uniform(4, 36)
            x = shore(side, y) + side*u
            z = ground_at(terrain_grid, side, x, y)
            if not -.9 < z < 37 or (side < 0 and 50 < y < 108 and u < 13) or (side > 0 and y < 167 and x < 75):
                continue
            trees += 1
            h = rng.uniform(3.5, 8.5)
            if lod == 0 and y < 130:
                batch.tube((x, y, z-.3), (x, y, z+h*.34), h*.041, 4, 0x594737)
            fir(batch, x, y, z, h, 4 if lod == 0 else 3, rng.uniform(0, 2*pi))


def gable(batch, x, y, z, w, d, rise, wall, roof):
    a, b, c = (x-w/2, y-d/2, z), (x+w/2, y-d/2, z), (x, y-d/2, z+rise)
    e, f, g = (x-w/2, y+d/2, z), (x+w/2, y+d/2, z), (x, y+d/2, z+rise)
    batch.add([a, b, c, e, f, g], [(0, 1, 2), (5, 4, 3)], wall)
    batch.add([(p[0] + dx, p[1] + dy, p[2] + dz)
               for p, dx, dy, dz in ((a, -.27, -.3, -.09), (c, 0, -.3, .15), (b, .27, -.3, -.09),
                                     (e, -.27, .3, -.09), (g, 0, .3, .15), (f, .27, .3, -.09))],
              [(0, 1, 4, 3), (1, 2, 5, 4)], roof)


def village(batch, lod):
    for i, (x, y, w, d) in enumerate(HUTS):
        red = (0x934739, 0xA25444, 0x854039, 0xA65043)[i]
        batch.box(x, y, -.95, w, d, 4.05, red)
        gable(batch, x, y, 3.10, w, d, 1.45, red, 0x3B4447)
        # Weißer Rahmen mit tieferliegender warmer Scheibe auf der Giebelseite.
        batch.add([(x+a, y-d/2-.012, z) for a, z in
                   ((-.72, 1.05), (.72, 1.05), (.72, 2.29), (-.72, 2.29))],
                  [(0, 1, 2, 3)], 0xEBE8DC)
        if lod < 2:
            batch.box(x+w/2-.5, y+.6, 3, .42, .5, 1.6, 0x595A56)
            for dx in (-1, 1):
                batch.box(x+dx*(w/2-.09), y-d/2, .15, .12, .13, 2.95, 0xD6D5CD)
        if lod == 0:
            for dx in (-1.6, -1.2, 1.2, 1.6):
                if abs(dx) < w/2-.25:
                    batch.box(x+dx, y-d/2, .35, .038, .034, 2.64, 0x763B32)
    batch.box(-40, 78, -.48, 14, 2.4, .38, 0x83684D)
    if lod < 2:
        for x in (-45, -41, -37, -34):
            for y in (77, 79):
                batch.box(x, y, -2.2, .28, .28, 2.7, 0x594E42)
    boat = [(-33.7, 74.4, -.92), (-32, 74.1, -.92), (-31.8, 77.3, -.92),
            (-32.8, 78.9, -.66), (-33.9, 77.3, -.92)]
    batch.add(boat + [(-32.8, 76.4, -1.72)], [(i, 5, (i+1) % 5) for i in range(5)], 0xEEE8DE)
    batch.add(boat + [(-32.8, 76.4, -1.20)], [(i, (i+1) % 5, 5) for i in range(5)], 0x604B3F)
    if lod < 2:
        batch.box(-32.8, 75.7, -.94, 1.70, .35, .13, 0xAD9476)


def dam_depth(x):
    return 139 - 6*(1-((x - 57) / 17)**2)


def hydro(batch, lod):
    # Bogenkrone und Widerlager, Druckrohre durch die Stirnwand des Krafthauses.
    steps = (18, 12, 3)[lod]
    for i in range(steps + 1):
        x = mix(40, 74, i / steps)
        y = dam_depth(x)
        if i:
            faces = [(0, 4, 7, 3), (1, 2, 6, 5), (3, 7, 6, 2)]
            if i == 1:
                faces.append((0, 3, 2, 1))
            if i == steps:
                faces.append((4, 5, 6, 7))
            batch.add([(a, b+dy, z) for a, b in ((px, py), (x, y))
                       for dy, z in ((-2.8, -2), (2.8, -2), (1.6, 33), (-1.6, 33))],
                      faces, 0x9DA1A1 if i % 4 else 0x90999C)
        px, py = x, y
    for x in (41, 73):
        y = dam_depth(x)
        batch.add([(x-7, y-10, WATER-1), (x+7, y-9, WATER-1), (x+8, y+13, WATER-1),
                   (x-7, y+11, WATER-1), (x-1, y+1, 35)],
                  [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], 0x69716D)
    batch.box(64, 25, -2, 14, 10, 9.25, 0x8B9696)
    batch.box(64, 25.3, 7.25, 15, 10.6, .48, 0x384950)
    batch.add([(59, 19.985, .05), (69, 19.985, .05), (69, 19.985, 4), (59, 19.985, 4)],
              [(0, 1, 2, 3)], 0x56646B)
    for x in (61.8, 66.2):
        top = x - 5
        run = [(x, 29, 2.0), (x, 50, 4.8), (top+2, 108, 20), (top, dam_depth(top)+.2, 25)]
        for i, (a, b) in enumerate(zip(run, run[1:])):
            overlap = (Vector(b) - Vector(a)).normalized() * .6
            batch.tube(a, tuple(Vector(b) + overlap), 1.28, 8 if lod < 2 else 5, 0x61747D)
            if lod < 2 and i:
                batch.box(a[0], a[1], -.8, 3.5, 2.5, a[2]+.3, 0x7E898D)
    for x in (49, 65):
        batch.box(x, dam_depth(x)-1.4, 33, .29, .29, 2.75, 0x444E54)
    if lod == 0:
        for x in (58, 61, 64, 67, 70):
            batch.box(x, 19.97, 5.05, 1.95, .04, 1.15, 0x536E79)


def build():
    nodes = material("blech_weiss").node_tree
    colors = nodes.nodes.new("ShaderNodeVertexColor")
    colors.layer_name = "Fjordfarben"
    shader = nodes.nodes.get("Principled BSDF")
    shader.inputs["Metallic"].default_value = 0
    shader.inputs["Roughness"].default_value = .88
    nodes.links.new(colors.outputs["Color"], shader.inputs["Base Color"])
    for lod, suffix in enumerate(("", "_lod1", "_lod2")):
        batch = Batch()
        terrain_grid = terrain(batch, lod)
        forest(batch, lod, Random(3318), terrain_grid)
        village(batch, lod)
        hydro(batch, lod)
        batch.mesh(NAME + suffix, "blech_weiss")
    lights = Batch()
    for x, y, _, d in HUTS:
        y -= d/2 + .024
        for dx in (-.34, .34):
            lights.add([(x+dx+a, y, z) for a, z in
                        ((-.27, 1.19), (.27, 1.19), (.27, 2.15), (-.27, 2.15))],
                       [(0, 1, 2, 3)], 0xFFFFFF)
    for x in (49, 65):
        lights.box(x, dam_depth(x)-1.58, 35.36, .86, .46, .39, 0xFFFFFF)
    lights.mesh("led_fjord", "led_gelb")


def preview(engine):
    scene = bpy.context.scene
    for obj in scene.objects:
        if obj.name.endswith(("_lod1", "_lod2")):
            obj.hide_render = True
    water = Batch()
    water.add([(-550, -55, WATER), (550, -55, WATER), (550, 530, WATER), (-550, 530, WATER)],
              [(0, 1, 2, 3)], 0x305B74)
    water.mesh("Vorschauwasser", "blech_weiss")
    for label, energy, rotation in (("Sonne", 2.3, (.58, .48, .1)), ("Himmelslicht", .72, (.32, -.6, 0))):
        lamp = bpy.data.lights.new(label, "SUN")
        lamp.energy = energy
        lamp.angle = .12
        sun = bpy.data.objects.new(label, lamp)
        sun.rotation_euler = rotation
        scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new("Fjordhimmel")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs["Color"].default_value = (.31, .49, .73, 1)
    camera = bpy.data.objects.new("Kamera", bpy.data.cameras.new("Kamera"))
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera.location = (6, -72, 26)
    camera.rotation_euler = (Vector((-7, 200, 57)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    camera.data.lens = 22
    camera.data.clip_end = 950
    scene.render.engine = engine
    scene.display.shading.color_type = "VERTEX"
    scene.display.shading.show_cavity = True
    scene.render.resolution_x = 1100
    scene.render.resolution_y = 660
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = str(ROOT / "docs/img/umbau/modelle" / (NAME + ".png"))
    bpy.ops.render.render(write_still=True)
