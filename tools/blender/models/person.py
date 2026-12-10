"""Arbeitsfigur mit verbundenem Körpermesh und gemeinsamem Skelett."""

from math import cos, exp, pi, sin, tau
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

from lib.figur import action, armature, attach, bind, blend, reset_pose
from lib.geometry import empty
from lib.materials import material
from lib.preview import render_preview

ANIMATED = True
SIDES = (("l", 1), ("r", -1))
SKIN, SHIRT, PANTS, SHOES = "haut", "oberteil", "hose", "schuh"
ROUGHNESS = dict(haut=.66, haar=.82, oberteil=.84, hose=.87,
                 schuh=.69, weste=.78, helm=.49, streifen=.54)


def joints(sign):
    shoulder = Vector((sign * .202, 0, 1.397))
    elbow = Vector((sign * .360, .002, 1.166))
    wrist = Vector((sign * .475, -.012, .955))
    palm = Vector((sign * .523, -.020, .859))
    hip = Vector((sign * .090, .007, .897))
    knee = Vector((sign * .096, -.017, .489))
    ankle = Vector((sign * .103, .016, .091))
    toe = Vector((sign * .103, -.139, .040))
    return shoulder, elbow, wrist, palm, hip, knee, ankle, toe


def skeleton():
    bones = []

    def chain(parent, names, points):
        for name, start, end in zip(names, points, points[1:]):
            bones.append((name, parent, start, end))
            parent = name

    chain(None, ("hips", "spine", "chest", "neck", "head"),
          [(0, 0, z) for z in (.897, 1.052, 1.248, 1.435, 1.526, 1.750)])
    for side, sign in SIDES:
        arm = [part + "_" + side for part in ("upper_arm", "lower_arm", "hand")]
        leg = [part + "_" + side for part in ("upper_leg", "lower_leg", "foot")]
        points = joints(sign)
        chain("chest", arm, points[:4])
        chain("hips", leg, points[4:])
    return armature(bones)


class Surface:
    def __init__(self):
        self.verts, self.weights, self.faces, self.parts = [], [], [], []

    def row(self, points, weight):
        start = len(self.verts)
        self.verts.extend(Vector(p) for p in points)
        self.weights.extend([weight] * (len(self.verts) - start))
        return list(range(start, len(self.verts)))

    def face(self, indices, part):
        self.faces.append(indices)
        self.parts.append(part)

    def bridge(self, a, b, part, omit=()):
        for i in range(len(a)):
            if i not in omit:
                j = (i + 1) % len(a)
                self.face((a[i], a[j], b[j], b[i]), part)

    def align(self, boundary, row):
        """Ordnet den ersten Gliedmaßenring entlang der Körperöffnung an."""
        count = len(row)
        candidates = [order[i:] + order[:i] for order in (row, row[::-1]) for i in range(count)]
        return min(candidates, key=lambda order: sum(
            (self.verts[a] - self.verts[b]).length_squared for a, b in zip(boundary, order)))

    def mesh(self, name):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.verts, [], self.faces)
        parts = list(dict.fromkeys(self.parts))
        for part in parts:
            data.materials.append(material("figur_" + part))
        for face, part in zip(data.polygons, self.parts):
            face.material_index = parts.index(part)
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(data)
        bm.free()
        uv = data.uv_layers.new(name="Meter")
        for face in data.polygons:
            face.use_smooth = True
            for index in face.loop_indices:
                vert = data.vertices[data.loops[index].vertex_index].co
                uv.uv[index].vector = (vert.x + .35 * vert.y, vert.z)
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        return obj


def angles(count):
    return [tau * i / count - pi / 2 for i in range(count)]


# Höhe, halbe Breite, halbe Tiefe, Mittenversatz nach hinten.
TORSO = (
    (.849, .152, .101, .006), (.903, .171, .113, .010),
    (.966, .163, .110, .006), (1.010, .153, .105, .004),
    (1.022, .158, .106, .003), (1.099, .155, .101, .004),
    (1.192, .173, .111, .003), (1.282, .184, .118, .000),
    (1.424, .179, .093, .007), (1.453, .116, .072, .008),
    (1.465, .060, .055, .009), (1.477, .055, .050, .010),
)
HEAD = (
    (1.502, .048, .046, .011), (1.532, .061, .061, .002),
    (1.552, .075, .076, -.002), (1.580, .081, .085, -.003),
    (1.610, .087, .091, -.002), (1.638, .088, .090, .001),
    (1.664, .087, .090, .003), (1.690, .083, .089, .006),
    (1.718, .073, .076, .008), (1.739, .052, .058, .009),
    (1.750, .018, .020, .010),
)


def profile_at(profile, z):
    for a, b in zip(profile, profile[1:]):
        if z <= b[0]:
            t = max(0, (z - a[0]) / (b[0] - a[0]))
            return tuple(x + (y - x) * t for x, y in zip(a[1:], b[1:]))
    return profile[-1][1:]


def section(z, width, depth, y, a, face=False):
    x = width * cos(a)
    if face:
        front = max(0, -sin(a))
        # Nasenrücken, flache Augenhöhlen und Ohrmuscheln bleiben Teil des Meshes.
        nose = .029 * exp(-((z - 1.627) / .025) ** 2) * front ** 34
        socket = .005 * exp(-((z - 1.651) / .013) ** 2 - ((abs(x) - .035) / .014) ** 2)
        ear = .011 * exp(-((z - 1.612) / .032) ** 2) * abs(cos(a)) ** 22
        x += cos(a) * ear
        y += front * socket - nose
    return (x, y + depth * sin(a), z)


def torso_weight(z):
    if z < 1.07:
        return blend("hips", "spine", min(1, max(0, (z - .945) / .125)))
    if z < 1.33:
        return blend("spine", "chest", min(1, max(0, (z - 1.136) / .194)))
    return "chest"


def body(rig, lod):
    surface = Surface()
    count = (24, 12, 8)[lod]
    half_opening = (3, 2, 1)[lod]
    side_centers = (count // 4, 3 * count // 4)
    removed = {i for center in side_centers for i in range(center - half_opening, center + half_opening)}
    torso_rows = (range(len(TORSO)), (0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11),
                  (0, 1, 3, 7, 8, 10))[lod]
    torso = {}
    for index in torso_rows:
        z, width, depth, y = TORSO[index]
        weight = torso_weight(z) if index < 10 else blend("chest", "neck", .4 if index == 10 else .8)
        row = surface.row((section(z, width, depth, y, a) for a in angles(count)), weight)
        if torso:
            part = PANTS if index <= 3 else SHIRT if index <= 10 else SKIN
            surface.bridge(previous, row, part, removed if index == 8 else ())
        torso[index] = previous = row

    head_rows = (range(len(HEAD)), (0, 2, 4, 5, 7, 8, 10), (0, 2, 5, 10))[lod]
    for index in head_rows:
        z, width, depth, y = HEAD[index]
        weight = blend("neck", "head", .4 if index == 0 else .8) if index < 2 else "head"
        row = surface.row((section(z, width, depth, y, a, True) for a in angles(count)), weight)
        surface.bridge(previous, row, SKIN)
        previous = row
    surface.face(previous, SKIN)

    # Beide Hosenbeine teilen sich dieselbe Kante im Schritt.
    half = count // 2
    crotch = surface.row(((0, .107 - .202 * i / half, .800 + .049 * abs(1 - 2 * i / half))
                          for i in range(1, half)), "hips")
    hems = (torso[0][:half + 1] + crotch, torso[0][half:] + torso[0][:1] + crotch[::-1])
    for (side, sign), center, hem in zip(SIDES, side_centers, hems):
        start, end = center - half_opening, center + half_opening + 1
        opening = torso[7][start:end] + torso[8][start:end][::-1]
        arm_surface(surface, opening, side, sign, lod)
        leg_surface(surface, hem, side, sign, lod)

    name = "koerper" if lod == 0 else f"koerper_lod{lod}"
    obj = surface.mesh(name)
    bind(obj, rig, surface.weights)
    if lod == 0:
        soles = {}
        for side, _ in SIDES:
            name = "foot_" + side
            inverse = rig.data.bones[name].matrix_local.inverted()
            soles[name] = [inverse @ v for v, weight in zip(surface.verts, surface.weights)
                           if weight == name and v.z < .048]
        return soles


def arm_surface(surface, opening, side, sign, lod):
    shoulder, elbow, wrist, palm = joints(sign)[:4]
    axis = (wrist - shoulder).normalized()
    front = Vector((0, -1, 0))
    across = front.cross(axis).normalized()
    upper, lower, hand = (part + "_" + side for part in ("upper_arm", "lower_arm", "hand"))
    # Der Ärmel endet oberhalb des Ellbogens. In den Gelenken liegen je zwei Stützringe.
    rows = (
        (shoulder.lerp(elbow, .23), .061, .064, blend("chest", upper, .67), SHIRT, 0),
        (shoulder.lerp(elbow, .50), .055, .055, upper, SHIRT, 0),
        (shoulder.lerp(elbow, .67), .054, .052, upper, SHIRT, 0),
        (shoulder.lerp(elbow, .72), .055, .053, upper, SHIRT, 0),
        (shoulder.lerp(elbow, .75), .048, .046, upper, SHIRT, 0),
        (elbow.lerp(shoulder, .13), .044, .044, blend(upper, lower, .17), SKIN, 0),
        (elbow, .043, .042, blend(upper, lower, .5), SKIN, 0),
        (elbow.lerp(wrist, .18), .045, .041, blend(upper, lower, .92), SKIN, 0),
        (elbow.lerp(wrist, .56), .040, .035, lower, SKIN, 0),
        (elbow.lerp(wrist, .88), .032, .027, blend(lower, hand, .18), SKIN, 0),
        (wrist, .030, .025, blend(lower, hand, .65), SKIN, .003),
        (wrist.lerp(palm, .25), .035, .027, hand, SKIN, .028),
        (wrist.lerp(palm, .53), .037, .025, hand, SKIN, .013),
        (wrist.lerp(palm, .84), .032, .020, hand, SKIN, 0),
        (palm, .019, .011, hand, SKIN, 0),
    )
    levels = (range(len(rows)), (0, 1, 3, 4, 6, 7, 9, 10, 11, 13, 14),
              (0, 4, 6, 9, 14))
    previous = opening
    for index in levels[lod]:
        point, width, depth, weight, part, thumb = rows[index]
        row = surface.row((point + across * (width * cos(a))
                           + front * (depth * -sin(a) + thumb * max(0, -sin(a)) ** 12)
                           for a in angles(len(opening))), weight)
        surface.bridge(previous, surface.align(opening, row) if index == 0 else row, part)
        previous = row
    surface.face(previous, SKIN)


def leg_surface(surface, hem, side, sign, lod):
    hip, knee, ankle, _ = joints(sign)[4:]
    upper, lower, foot = (part + "_" + side for part in ("upper_leg", "lower_leg", "foot"))
    rows = (
        (hip.lerp(knee, .32), .075, .089, blend("hips", upper, .8), PANTS),
        (hip.lerp(knee, .49), .071, .083, upper, PANTS),
        (knee.lerp(hip, .13), .060, .068, blend(upper, lower, .12), PANTS),
        (knee, .057, .065, blend(upper, lower, .5), PANTS),
        (knee.lerp(ankle, .16), .060, .065, blend(upper, lower, .92), PANTS),
        (knee.lerp(ankle, .44), .059, .062, lower, PANTS),
        (knee.lerp(ankle, .82), .051, .059, lower, PANTS),
        (Vector((ankle.x, .006, .119)), .052, .062, blend(lower, foot, .4), PANTS),
        (Vector((ankle.x, .004, .101)), .052, .062, blend(lower, foot, .77), PANTS),
        (Vector((ankle.x, .005, .094)), .046, .055, blend(lower, foot, .86), PANTS),
        (Vector((ankle.x, -.017, .079)), .052, .093, foot, SHOES),
        (Vector((ankle.x, -.045, .047)), .057, .133, foot, SHOES),
        (Vector((ankle.x, -.047, .020)), .058, .137, foot, SHOES),
        (Vector((ankle.x, -.046, .006)), .056, .135, foot, SHOES),
        (Vector((ankle.x, -.045, .000)), .049, .128, foot, SHOES),
    )
    levels = (range(len(rows)), (0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 14),
              (0, 3, 8, 11, 14))
    previous = hem
    for index in levels[lod]:
        point, width, depth, weight, part = rows[index]
        row = surface.row((point + Vector((width * cos(a), depth * sin(a), 0))
                           for a in angles(len(hem))), weight)
        surface.bridge(previous, surface.align(hem, row) if index == 0 else row, part)
        previous = row
    surface.face(previous, SHOES)


def hair(rig, lod, suffix):
    surface = Surface()
    rows = ((0, .09, .36, .65, .86, 1), (0, .42, .77, 1), (0, 1))[lod]
    for i, t in enumerate(rows):
        points = []
        for a in angles((24, 10, 6)[lod]):
            front = max(0, -sin(a))
            edge = 1.576 + .118 * front ** 2 + .038 * abs(cos(a)) ** 8
            edge += .012 * front * sin(2 * a + .6)
            z = edge + (1.755 - edge) * t
            width, depth, y = profile_at(HEAD, z)
            inset = -.004 if i == 0 else .006 + .004 * cos(3 * a + t * 3)
            points.append(section(z, width + inset, depth + inset, y, a))
        row = surface.row(points, "head")
        if i:
            surface.bridge(previous, row, "haar")
        previous = row
    surface.face(previous, "haar")
    attach(surface.mesh("haare" + suffix), rig, "head")


def helmet(rig, lod, suffix):
    surface = Surface()
    profile = (
        (1.653, .099, .109, .006, .010), (1.650, .110, .119, .004, .037),
        (1.656, .115, .121, .004, .041), (1.664, .114, .121, .004, .039),
        (1.669, .107, .116, .007, .018), (1.682, .107, .111, .009, .000),
        (1.717, .101, .103, .012, .000), (1.746, .084, .087, .013, .000),
        (1.767, .051, .058, .014, .000), (1.775, .019, .022, .014, .000),
    )
    rows = (range(len(profile)), (0, 2, 4, 6, 8, 9), (0, 2, 6, 9))[lod]
    for i, index in enumerate(rows):
        z, width, depth, y, brim = profile[index]
        row = surface.row((section(z + .007 * abs(sin(a)) ** 20 * (0 < brim or index > 5),
                                   width, depth, y - brim * max(0, -sin(a)) ** 5, a)
                           for a in angles((24, 12, 6)[lod])), "head")
        if i:
            surface.bridge(previous, row, "helm")
        previous = row
    surface.face(previous, "helm")
    attach(surface.mesh("helm" + suffix), rig, "head")


def vest(rig, lod, suffix):
    surface = Surface()
    segments = (32, 16, 8)[lod]
    profile = [(1.011, 0, "weste"), (1.064, 0, "weste"), (1.088, 0, "streifen"),
               (1.163, 0, "weste"), (1.187, 0, "streifen"), (1.224, 0, "weste")]
    shoulders = ((.17, .34, .51, .68, .80, .90, 1), (.38, .72, 1), (1,))[lod]
    profile.extend((1.224, t, "weste") for t in shoulders)
    # Der V-Ausschnitt wächst zur Schulter. Seitlich fällt die Oberkante zum Armloch ab.
    for i, (height, top, part) in enumerate(profile):
        row = []
        for j in range(segments + 1):
            gap = .045 + top * .49
            a = -pi / 2 + gap + (tau - 2 * gap) * j / segments
            side = abs(cos(a))
            strap = .056 * exp(-((side - .52) / .12) ** 2)
            edge = 1.468 + strap - .351 * side ** 2.4 - .021 * max(0, -sin(a)) ** 4
            band_height = 1.011 + (height - 1.011) * min(1, (edge - 1.011) / .243)
            z = band_height + top * (edge - band_height)
            width, depth, y = profile_at(TORSO, z)
            offset_x = .010 + .023 * abs(sin(a)) * top
            offset_y = .021 + .014 * top
            row += surface.row([section(z, width + offset_x, depth + offset_y, y, a)], torso_weight(z))
        if i:
            surface.bridge(previous, row, part, (segments,))
        previous = row
    bind(surface.mesh("weste" + suffix), rig, surface.weights)


def standing():
    return {name: angles for side, sign in SIDES for name, angles in (
        (f"upper_arm_{side}", (-4, sign * 8, 0)),
        (f"lower_arm_{side}", (0, sign * 12, 0)),
    )}


def idle(frame):
    phase = tau * (frame % 120) / 120
    lean = sin(phase)
    breath = (1 - cos(2 * phase)) / 2
    pose = standing() | {
        "hips": (0, 1.1 * lean, 0), "spine": (-.8 * breath, -1.7 * lean, 0),
        "chest": (2.1 * breath, .4 * lean, 0), "head": (1.5 * lean, 0, 8 * sin(phase / 2) ** 4),
    }
    return (.010 * lean, 0, .004 * breath), pose


def walk(frame):
    phase = tau * (frame % 30) / 30
    pose = {
        "hips": (0, 2 * sin(phase), 4 * cos(phase)),
        "spine": (-2, -1.5 * sin(phase), -2 * cos(phase)),
        "chest": (1, -.5 * sin(phase), -5 * cos(phase)),
        "head": (-1, 0, 2 * cos(phase)),
    }
    for side, sign in SIDES:
        p = phase + (pi if sign < 0 else 0)
        swing, stride = sin(p), cos(p)
        knee = 5 + 46 * max(0, -swing) ** 1.7 + 7 * max(0, swing)
        thigh = -29 * stride - 13 * max(0, -swing)
        pose.update({
            f"upper_leg_{side}": (thigh, 0, 0), f"lower_leg_{side}": (knee, 0, 0),
            f"foot_{side}": (max(-22, min(25, -thigh - knee + 18 * swing)), 0, 0),
            f"upper_arm_{side}": (21 * stride, sign * 6, 0),
            f"lower_arm_{side}": (-12 - 11 * max(0, stride), sign * 9, 0),
        })
    return (.008 * sin(phase), 0, 0), pose


def work(frame):
    phase = tau * (frame % 60) / 60
    pose = {"spine": (3, 0, 0), "chest": (4, 0, 0), "head": (12, 0, 3 * sin(phase))}
    for side, sign in SIDES:
        pulse = sign * sin(4 * phase)
        pose.update({
            f"upper_arm_{side}": (-28, sign * 3, 0),
            f"lower_arm_{side}": (-58 + 4 * pulse, sign * (22 + 3 * cos(2 * phase)), 0),
            f"hand_{side}": (7 * pulse, sign * 10 * cos(4 * phase), sign * 8 * pulse),
        })
    return (0, 0, -.004), pose


def wave(frame):
    # Zwei Winker. An den Clipgrenzen steht der Arm wieder locker.
    lift, elbow, wrist = {
        0: (0, 0, 0), 5: (.25, .25, 0), 12: (1, 1, 0),
        17: (1, .80, -15), 23: (1, 1.24, 15), 29: (1, .80, -15),
        35: (1, 1.24, 15), 41: (1, 1, 0), 49: (.46, .42, 0),
        56: (0, 0, 0), 60: (0, 0, 0),
    }[frame]
    pose = standing() | {
        "chest": (0, 4 * lift, 3 * lift), "head": (0, -6 * lift, -6 * lift),
        "upper_arm_r": (-4 - 15 * lift, -8 + 100 * lift, 0),
        "lower_arm_r": (-9 * lift, 35 * elbow - 12 * (1 - lift), 0),
        "hand_r": (5 * lift, wrist, 0),
    }
    return (.013 * lift, 0, .006 * lift), pose


def build():
    scene = bpy.context.scene
    scene.render.fps = 30
    rig = skeleton()
    soles = body(rig, 0)
    for lod in (1, 2):
        body(rig, lod)
    for lod, suffix in enumerate(("", "_lod1", "_lod2")):
        hair(rig, lod, suffix)
        helmet(rig, lod, suffix)
        vest(rig, lod, suffix)
    attach(empty("slot_hand_r", joints(-1)[2].lerp(joints(-1)[3], .48)), rig, "hand_r")
    for part, roughness in ROUGHNESS.items():
        shader = material("figur_" + part).node_tree.nodes.get("Principled BSDF")
        shader.inputs["Metallic"].default_value = 0
        shader.inputs["Roughness"].default_value = roughness
    action(rig, "idle", range(0, 121, 10), idle)
    action(rig, "walk", range(31), walk, soles=soles)
    action(rig, "work", range(0, 61, 2), work)
    action(rig, "wave", (0, 5, 12, 17, 23, 29, 35, 41, 49, 56, 60), wave)


def preview(engine):
    scene = bpy.context.scene
    rig = bpy.data.objects["Skelett"]
    rig.animation_data.action = bpy.data.actions["idle"]
    scene.frame_set(60)
    render_preview("person", engine)
    directory = Path(scene.render.filepath).parent
    center = Vector((0, 0, .94))
    scene.camera.location = center + Vector((-1.8, -3.2, .67)).normalized() * 6
    scene.camera.rotation_euler = (center - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera.data.ortho_scale = 2.18
    scene.render.resolution_x = 650
    scene.render.resolution_y = 800
    bpy.data.objects["haare"].hide_render = True
    for name, frame, suffix in (("idle", 60, ""), ("walk", 15, "_walk"), ("wave", 30, "_wave")):
        reset_pose(rig)
        rig.animation_data.action = bpy.data.actions[name]
        scene.frame_set(frame)
        scene.render.filepath = str(directory / f"person{suffix}.png")
        bpy.ops.render.render(write_still=True)
