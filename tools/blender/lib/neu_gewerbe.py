"""Gemeinsame Profile, Montagepunkte und Vorschau für die Gewerbemodelle."""

from math import pi

import bpy
from mathutils import Matrix, Vector

from . import box, cylinder, empty, join, lathe, material, mesh, rounded_box


def panel(name, at, size, mat, radius=0):
    if radius:
        return rounded_box(name, at, size, mat, radius, 2)
    return box(name, at, size, mat, 0)


def beam(name, start, end, width, depth, mat):
    start, end = Vector(start), Vector(end)
    part = panel(name, (start + end) / 2, (width, depth, (end - start).length), mat)
    part.rotation_euler = (end - start).to_track_quat("Z", "Y").to_euler()
    return part


def rod(name, start, end, radius, mat, sides=10):
    start, end = Vector(start), Vector(end)
    return cylinder(name, (start + end) / 2, radius, (end - start).length, mat, sides, end-start)


def prism(name, plane, outline, start, end, mat):
    """Geschlossenes Blech mit beliebigem ebenem Umriss und konstanter Stärke."""
    area = sum(x*v-u*y for (x,y),(u,v) in zip(outline, outline[1:] + outline[:1]))
    if (area < 0) != (plane == "XZ"):
        outline = outline[::-1]
    def point(a, b, t):
        if plane == "XZ":
            return (a,t,b)
        if plane == "YZ":
            return (t,a,b)
        return (a,b,t)
    n = len(outline)
    verts = [point(a,b,t) for t in (start,end) for a,b in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    return mesh(name, verts, faces, mat)


def merge(parts, name, at, parent, rotation=None):
    """Erhält die gebaute Form, auch bei einem schrägen historischen Drehpunkt."""
    bpy.context.view_layer.update()
    part = join(parts)
    before = part.matrix_local.copy()
    frame = Matrix.Translation(Vector(at))
    if rotation is not None:
        frame = frame @ rotation.to_matrix().to_4x4()
    part.data.transform(frame.inverted() @ before)
    part.matrix_world = frame
    part.name = name
    part.parent = parent
    return part


def levels(name, origin, detail, *, parent=None, rotation=None, far_origin=None):
    """detail(lod, stage) baut statische Teile und ordnet bewegliche selbst zu."""
    for lod, suffix in enumerate(("", "_lod1", "_lod2")):
        stage = empty(name + suffix, parent=parent)
        before = set(bpy.context.scene.objects)
        detail(lod, stage)
        parts = [obj for obj in bpy.context.scene.objects if obj not in before
                 and obj.type == "MESH" and obj.parent is None]
        merge(parts, "Gehäuse" + suffix, far_origin if lod == 2 and far_origin else origin,
              stage, rotation)


def suffix(lod):
    return ("", "_lod1", "_lod2")[lod]


def axle(name, at, sign, stage, lod):
    pivot = empty("spin_" + name + suffix(lod), at, stage)
    pivot.rotation_euler.y = sign * pi / 2
    return pivot


def transparent(name="glas", alpha=.18):
    mat = material(name)
    mat.surface_render_method = "BLENDED"
    mat.node_tree.nodes.get("Principled BSDF").inputs["Alpha"].default_value = alpha


def lamp_material(name):
    mat = material(name)
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Emission Color"].default_value = mat.diffuse_color
    shader.inputs["Emission Strength"].default_value = 1.2


def band(name, at, outline, materials, sides):
    """Ein nahtloser Drehkörper. Jeder Profilabschnitt erhält sein Material."""
    part = lathe(name, at, outline, materials[0], sides)
    for mat in dict.fromkeys(materials[1:]):
        if part.data.materials.find(mat) < 0:
            part.data.materials.append(material(mat))
    for face in part.data.polygons:
        if len(face.vertices) == 4:
            row = min(face.vertices) // sides
            face.material_index = part.data.materials.find(materials[min(row, len(materials)-1)])
    return part


def pallet(center, width, depth, height, lod):
    """Drei Kufen, neun Klötze und quer vernagelte Deckbretter."""
    x,y,z = center
    for i in (-1,0,1):
        cy = y+i*depth*.427
        panel("Bodenkufe",(x,cy,z+height*.075),(width,depth*.146,height*.15),"holz_hell")
        if lod < 2:
            for j in (-1,0,1):
                panel("Pressklotz",(x+j*width*.440,cy,z+height*.45),
                      (width*.120,depth*.146,height*.60),"spanplatte")
        else:
            panel("Kufenklötze",(x,cy,z+height*.45),(width*.94,depth*.128,height*.60),"spanplatte")
    if lod < 2:
        for i in (-1,0,1):
            panel("Querbrett",(x+i*width*.44,y,z+height*.805),(width*.12,depth,height*.11),"holz_hell")
    for i in range(5 if lod<2 else 1):
        cy = y+(i-2)*depth*.21 if lod<2 else y
        panel("Deckbrett",(x,cy,z+height*.93),(width,depth*(.16 if lod<2 else 1),height*.14),"holz_hell")


def slots(name, center, size, grid, opening, mat):
    """Gestanztes Blech in XZ mit rechteckigen Durchbrüchen und umlaufendem Falz."""
    w,t,h = size
    cols,rows = grid
    verts,faces = [],[]
    def loop(x,z,a,b,y):
        start = len(verts)
        verts.extend([(x-a,y,z-b),(x+a,y,z-b),(x+a,y,z+b),(x-a,y,z+b)])
        return [start+i for i in range(4)]
    for col in range(cols):
        for row in range(rows):
            x = ((col+.5)/cols-.5)*w
            z = ((row+.5)/rows-.5)*h
            outer = loop(x,z,w/(2*cols),h/(2*rows),-t/2)
            hole = loop(x,z,opening[0]/2,opening[1]/2,-t/2)
            back = loop(x,z,opening[0]/2,opening[1]/2,t/2)
            rear = loop(x,z,w/(2*cols),h/(2*rows),t/2)
            for i in range(4):
                j=(i+1)%4
                faces.extend([(outer[i],outer[j],hole[j],hole[i]),
                              (hole[i],hole[j],back[j],back[i]),
                              (rear[j],rear[i],back[i],back[j])])
    rim = loop(0,0,w/2,h/2,-t/2)
    rear = loop(0,0,w/2,h/2,t/2)
    for i in range(4):
        j = (i+1)%4
        faces.append((rim[j],rim[i],rear[i],rear[j]))
    return mesh(name,verts,faces,mat,center)


def lettering(text, at, height, mat):
    """Eingelassener Siebdruck als ebene Geometrie, in der XZ-Front."""
    from .geometry import uv_meters
    font = bpy.data.curves.new("Siebdruck", "FONT")
    font.body, font.size, font.resolution_u = text, height, 2
    font.align_x = "CENTER"
    obj = bpy.data.objects.new("Schrift " + text, font)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.update()
    data = bpy.data.meshes.new_from_object(obj.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(font)
    obj = bpy.data.objects.new("Aufdruck " + text, data)
    bpy.context.collection.objects.link(obj)
    data.materials.append(material(mat))
    uv_meters(obj)
    obj.rotation_euler.x = pi / 2
    obj.location = at
    return obj


def studio(name, engine, direction):
    """Richtet die Studiokamera an den tatsächlichen Nahstufen-Vertices aus."""
    from .preview import render_preview
    def frame(scene, *_):
        floor = bpy.data.objects["Studioboden"]
        points = [obj.matrix_world @ v.co for obj in scene.objects
                  if obj.type == "MESH" and obj != floor and not obj.hide_render
                  for v in obj.data.vertices]
        low, high = (Vector([f(p[i] for p in points) for i in range(3)]) for f in (min,max))
        floor.hide_render = direction[2] < 0
        floor.location.z = low.z - .006
        cam = scene.camera
        center = (low + high) / 2
        orientation = (-Vector(direction)).to_track_quat("-Z", "Y")
        cam.rotation_euler = orientation.to_euler()
        local = [orientation.inverted() @ (p-center) for p in points]
        u,v = [(min(p[i] for p in local), max(p[i] for p in local)) for i in (0,1)]
        center += orientation @ Vector((sum(u)/2, sum(v)/2, 0))
        cam.data.ortho_scale = 1.13 * max(u[1]-u[0], (v[1]-v[0])*4/3)
        cam.location = center + Vector(direction).normalized() * max(.8, (high-low).length*3)
        if engine == "BLENDER_EEVEE":
            scene.eevee.taa_render_samples = 12
    bpy.app.handlers.render_init.append(frame)
    try:
        render_preview(name, engine)
    finally:
        bpy.app.handlers.render_init.remove(frame)
