"""Geometrie für Wohnung und Hausrat. Maße in Metern, Front in Richtung -Y."""

from math import cos, pi, sin

import bpy
from mathutils import Euler, Matrix, Vector

from .form import cushion, lathe
from .geometry import box, cylinder, empty, join, mesh, ring, tube, uv_meters


def collect(parts, name, at=(0, 0, 0), rotation=(0, 0, 0)):
    """Fasst Bauteile im angegebenen lokalen Bezugssystem zusammen."""
    bpy.context.view_layer.update()
    obj = join(parts, name)
    basis = Matrix.Translation(Vector(at)) @ Euler(rotation).to_matrix().to_4x4()
    obj.data.transform(basis.inverted() @ obj.matrix_world)
    obj.matrix_world = basis
    return obj


class Level:
    def __init__(self, lod, root):
        self.lod = lod
        self.root = root
        self.suffix = ("", "_lod1", "_lod2")[lod]
        self.sides = (28, 16, 8)[lod]

    def box(self, name, at, size, mat, radius=.002):
        return box(name, at, size, mat, min(radius, min(size)*.48) if self.lod == 0 else 0,
                   2 if radius >= .009 else 1)

    def disc(self, name, at, radius, depth, mat, axis=(0, 0, 1), sides=None):
        return cylinder(name, at, radius, depth, mat, sides or self.sides, axis)

    def turn(self, name, at, outline, mat, sides=None, hollow=False):
        return lathe(name, at, outline, mat, sides or self.sides, hollow=hollow)

    def rod(self, name, start, end, radius, mat, sides=None):
        a, b = Vector(start), Vector(end)
        return cylinder(name, (a+b)/2, radius, (b-a).length, mat,
                        sides or (10, 6, 4)[self.lod], (b-a).normalized())

    def pipe(self, name, points, radius, mat):
        return tube(name, points, radius, mat, (8, 6, 4)[self.lod])

    def pad(self, name, at, size, mat, power=.46, sag=0):
        return cushion(name, at, size, self.lod, mat, power, sag)

    def hoop(self, name, at, outer, inner, depth, mat, front=False):
        obj = ring(name, at, outer, inner, depth, mat, self.sides)
        if front:
            obj.rotation_euler.x = pi/2
        return obj

    def keep(self, obj, name=None):
        if name:
            obj.name = name + self.suffix
        obj.parent = self.root
        return obj


def levels(name, detail, origin=(0, 0, 0), rotation=(0, 0, 0)):
    for lod in range(3):
        stage = Level(lod, empty(name + ("", "_lod1", "_lod2")[lod]))
        before = set(bpy.context.scene.objects)
        detail(stage)
        static = [o for o in bpy.context.scene.objects if o not in before
                  and o.type == "MESH" and o.parent is None]
        if static:
            stage.keep(collect(static, "Gehäuse" + stage.suffix, origin, rotation))
    for key, alpha in (("glas", .18), ("glas_dunkel", .5), ("folie", .3)):
        mat = bpy.data.materials.get(key)
        if mat:
            mat.surface_render_method = "BLENDED"
            mat.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = alpha


def plank(stage, name, start, end, width, depth, mat):
    a, b = Vector(start), Vector(end)
    part = stage.box(name, (a+b)/2, (width, depth, (b-a).length), mat)
    part.rotation_euler = (b-a).to_track_quat("Z", "Y").to_euler()
    return part


def book(stage, x, y, z, width, depth, height, cover, tilt=0):
    parts = [stage.box("Leinenrücken", (x, y, z+height/2), (width, depth, height), cover)]
    if stage.lod < 2:
        parts.append(stage.box("Buchschnitt", (x, y+.003, z+height-.002),
                               (width-.005, depth-.009, .005), "papier", .0004))
        for factor in (.22, .79) if not stage.lod else (.79,):
            parts.append(stage.box("Rückenprägung", (x, y-depth/2-.0006, z+height*factor),
                                   (width*.68, .0014, .005), "papier", 0))
    if tilt:
        part = collect(parts, "Angelehntes Buch", (x-width/2, y, z))
        part.rotation_euler.y = tilt


def relief(name, points, mat):
    """Ebene Fläche, deren Ecken von der Sichtseite aus gegen den Uhrzeiger laufen."""
    return mesh(name, points, [tuple(range(len(points)))], mat)


def lined_sheet(name, verts, faces, mat, thickness, smooth=False):
    """Rückseite für dünne Flächen, weil das Spiel einseitige PBR-Materialien einsetzt."""
    obj = mesh(name, verts, faces, mat, smooth=smooth)
    modifier = obj.modifiers.new("Materialstärke", "SOLIDIFY")
    modifier.thickness = thickness
    modifier.use_rim = False
    with bpy.context.temp_override(object=obj, active_object=obj):
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    uv_meters(obj)
    return obj


def carton(stage, height):
    """Vier Wellpappwände, Boden und bedruckter Paketzettel."""
    for x in (-.197, .197):
        stage.box("Stirnwand", (x, 0, height/2), (.006, .30, height), "karton", .001)
    for y in (-.147, .147):
        stage.box("Seitenwand", (0, y, height/2), (.388, .006, height), "karton", .001)
    stage.box("Boden", (0, 0, .005), (.39, .29, .010), "karton")
    stage.box("Packzettel", (-.072, -.151, .168), (.156, .002, .083), "papier", .0005)
    if stage.lod < 2:
        for i, width in enumerate((.051, .075, .062)):
            stage.box("Zeile", (-.133+width/2, -.1525, .193-i*.008), (width, .001, .002), "holz_dunkel", 0)
        for j in range(13 if not stage.lod else 6):
            stage.box("Strichcode", (-.133+j*.004, -.1525, .145), (.001+j%3*.0006, .001, .015), "holz_dunkel", 0)
    if not stage.lod:
        for x in (.094, .134):
            relief("Transportpfeil", [(x-.012, -.1513, .209), (x+.012, -.1513, .209), (x, -.1513, .226)], "holz_dunkel")
            stage.box("Schaft", (x, -.151, .195), (.008, .002, .034), "holz_dunkel", 0)


def leaf(name, base, angle, reach, rise, width, droop, steps, mat="blatt"):
    verts, faces = [], []
    for i in range(steps+1):
        t = i/steps
        span = width * (.025 + .975*sin(pi*t)**.75)
        x = base[0]+reach*t*cos(angle)
        y = base[1]+reach*t*sin(angle)
        z = base[2]+rise*t+droop*sin(pi*t)
        verts.extend(((x-span*sin(angle), y+span*cos(angle), z-span*.37),
                      (x, y, z), (x+span*sin(angle), y-span*cos(angle), z-span*.62),
                      (x, y, z-.0006-span*.17)))
        if i:
            a = (i-1)*4
            faces.extend(((a, a+1, a+5, a+4), (a+1, a+2, a+6, a+5),
                          (a+2, a+3, a+7, a+6), (a+3, a, a+4, a+7)))
    faces.extend(((3, 2, 1, 0), tuple(range(steps*4, steps*4+4))))
    return mesh(name, verts, faces, mat, smooth=True)


def studio(name, engine, direction, floor=True):
    """Rahmt die sichtbare Geometrie aus der gewählten Blickrichtung ein."""
    from .preview import render_preview

    def frame(scene):
        scene.objects["Studioboden"].hide_render = not floor
        orientation = (-Vector(direction)).to_track_quat("-Z", "Y")
        inverse = orientation.inverted()
        points = [inverse @ (obj.matrix_world @ v.co) for obj in scene.objects
                  if obj.type == "MESH" and not obj.hide_render and obj.name != "Studioboden"
                  for v in obj.data.vertices]
        low = Vector([min(p[i] for p in points) for i in range(3)])
        high = Vector([max(p[i] for p in points) for i in range(3)])
        camera = scene.camera
        camera.data.ortho_scale = max(high.x-low.x, (high.y-low.y)*4/3)*1.12
        camera.rotation_euler = orientation.to_euler()
        camera.location = orientation @ ((high+low)/2 + Vector((0, 0, camera.data.ortho_scale*4)))

    bpy.app.handlers.render_pre.append(frame)
    try:
        render_preview(name, engine)
    finally:
        bpy.app.handlers.render_pre.remove(frame)
