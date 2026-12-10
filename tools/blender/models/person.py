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
ROUGHNESS = dict(haut=.60, haar=.82, oberteil=.84, hose=.87,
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

    def mesh(self, name, recalc_normals=True):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.verts, [], self.faces)
        parts = list(dict.fromkeys(self.parts))
        for part in parts:
            data.materials.append(material("figur_" + part))
        for face, part in zip(data.polygons, self.parts):
            face.material_index = parts.index(part)
        if recalc_normals:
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
FACE_HEAD = (
    (1.502, .048, .046, .011), (1.523, .053, .061, .003),
    (1.539, .064, .071, .000), (1.554, .076, .077, -.002),
    (1.575, .081, .085, -.003), (1.594, .085, .087, -.001),
    (1.606, .087, .088, .000), (1.617, .088, .090, .001),
    (1.631, .088, .091, .002), (1.646, .088, .090, .002),
    (1.659, .087, .090, .003), (1.673, .086, .091, .004),
    *HEAD[7:],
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
        nose = .040 * exp(-((z - 1.627) / .025) ** 2) * front ** 34
        socket = .005 * exp(-((z - 1.651) / .013) ** 2 - ((abs(x) - .035) / .014) ** 2)
        ear = .011 * exp(-((z - 1.612) / .032) ** 2) * abs(cos(a)) ** 22
        x += cos(a) * ear
        y += front * socket - nose
    return (x, y + depth * sin(a), z)


def head_point(z, width, depth, y, a):
    x, y, z = section(z, width, depth, y, a)
    front = max(0, -sin(a))
    nose = (.031 * exp(-((z - 1.617) / .014) ** 2)
            + .014 * exp(-((z - 1.634) / .025) ** 2)) * front ** 38
    socket = .009 * exp(-((z - 1.646) / .013) ** 2 - ((abs(x) - .035) / .019) ** 2)
    cheek = .005 * exp(-((z - 1.612) / .024) ** 2 - ((abs(x) - .052) / .025) ** 2)
    chin = .008 * exp(-((z - 1.549) / .014) ** 2) * front ** 9
    return (x, y + front * (socket - cheek) - nose - chin, z)


def face_depth(x, z):
    """Tiefe auf den vorderen Profilringen, an denen die Lider anliegen."""
    for lower, upper in zip(FACE_HEAD, FACE_HEAD[1:]):
        if z <= upper[0]:
            break
    t = (z - lower[0]) / (upper[0] - lower[0])
    ring = [Vector(head_point(*lower, a)).lerp(Vector(head_point(*upper, a)), t)
            for a in angles(24)[:7]]
    for a, b in zip(ring, ring[1:]):
        if abs(x) <= b.x:
            return a.y + (b.y - a.y) * (abs(x) - a.x) / (b.x - a.x)
    return ring[-1].y


def face_line(surface, points, part):
    for i, (x, z, width, lift) in enumerate(points):
        row = surface.row(((x, face_depth(x, z + dz) - lift * depth, z + dz)
                           for dz, depth in ((-width, .5), (0, 1), (width, .5))), "head")
        if i:
            for j in range(2):
                surface.face((previous[j], row[j], row[j + 1], previous[j + 1]), part)
        previous = row


def facial_features(surface):
    def eye_oval(point, scales, part):
        for i, scale in enumerate(scales):
            row = surface.row((point(a, scale) for a in angles(12)), "head")
            if i:
                surface.bridge(previous, row, part)
            previous = row
        surface.face(previous, part)

    for sign in (-1, 1):
        cx, cz = sign * .035, 1.647

        def eye(a, scale):
            dx = .020 * cos(a) * scale
            x = cx + dx
            z = cz + .09 * sign * dx + (.008 if sin(a) > 0 else .006) * sin(a) * scale
            return (x, face_depth(x, z) - .0065 * (1 - scale ** 2) + .0013 * scale, z)

        eye_oval(eye, (1, .77, .39), "streifen")

        def iris(a, scale):
            dx, dz = .007 * cos(a) * scale, .007 * sin(a) * scale
            x, z = cx + dx, cz + .0007 + dz + .09 * sign * dx
            # Die Iris sitzt auf der gewölbten Augenvorderseite.
            r2 = (dx / .020) ** 2 + ((dz + .0007) / (.008 if dz >= -.0007 else .006)) ** 2
            return (x, face_depth(x, z) - .0076 + .0064 * r2, z)

        rim = surface.row((iris(a, 1) for a in angles(12)), "head")
        pupil = surface.row((iris(a, .50) for a in angles(12)), "head")
        surface.bridge(rim, pupil, "haar")
        surface.face(pupil, SHOES)
        lid = []
        for dx in (-.020, -.015, -.008, 0, .008, .015, .020):
            z = cz + .09 * sign * dx + .008 * (1 - (dx / .020) ** 2) ** .5
            lid.append((cx + dx, z, .0011, .0019))
        face_line(surface, lid, "haar")

        brow = sorted((sign * x, z, w, lift) for x, z, w, lift in (
            (.016, 1.667, .0008, .0014), (.024, 1.671, .0020, .0022),
            (.037, 1.672, .0020, .0024), (.050, 1.671, .0017, .0020),
            (.060, 1.667, .0005, .0011)))
        face_line(surface, brow, "haar")

        # Der Rand steht vor der Ohrmuschel.
        for i, (scale, x) in enumerate(((1, .081), (.86, .096), (.58, .098), (.30, .091))):
            row = surface.row(((sign * (x - .003 * sin(a)), -.002 + scale *
                                (.015 * cos(a) + .007 * sin(a)), 1.615 + .025 * scale * sin(a))
                               for a in angles(10)), "head")
            if i:
                surface.bridge(previous, row, SKIN)
            previous = row
        surface.face(previous, SKIN)

    # Zwei schmale Lippen mit leicht angehobenen Mundwinkeln.
    face_line(surface, (
        (-.027, 1.575, .0004, .0009), (-.020, 1.571, .0012, .0022),
        (-.008, 1.570, .0014, .0031), (0, 1.570, .0011, .0032),
        (.008, 1.570, .0014, .0031), (.020, 1.571, .0012, .0022),
        (.027, 1.575, .0004, .0009),
    ), SKIN)
    face_line(surface, (
        (-.021, 1.5698, .0006, .0015), (-.011, 1.5673, .0016, .0026),
        (0, 1.567, .0018, .0030), (.011, 1.5673, .0016, .0026),
        (.021, 1.5698, .0006, .0015),
    ), SKIN)


def age_lines(rig):
    surface = Surface()
    for z, width in ((1.681, .043), (1.690, .037)):
        face_line(surface, tuple((width * t, z + .003 * (1 - t * t), .0011 - .0006 * abs(t), .0016)
                                 for t in (-1, -.5, 0, .5, 1)), SKIN)
    for sign in (-1, 1):
        for z, fall in ((1.643, .004), (1.637, .006)):
            face_line(surface, sorted((sign * (.055 + .016 * t), z - fall * t,
                                       .0008 - .0004 * t, .0016) for t in (0, .5, 1)), SKIN)
    obj = surface.mesh("hautfalten", recalc_normals=False)
    attach(obj, rig, "head")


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
    belt = (
        (.974, .166, .113, .006),
        (.992, .162, .111, .005),
        (.997, .157, .108, .005),
    )
    torso = {}
    for index in torso_rows:
        z, width, depth, y = TORSO[index]
        if lod == 0:
            if index == 3:
                for height, w, d, offset in belt:
                    row = surface.row((section(height, w, d, offset, a) for a in angles(count)),
                                      torso_weight(height))
                    surface.bridge(previous, row, SHOES)
                    previous = row
            if index == 10:
                z, width, depth = 1.470, .065, .061
        weight = torso_weight(z) if index < 10 else blend("chest", "neck", .4 if index == 10 else .8)
        row = surface.row((section(z, width, depth, y, a) for a in angles(count)), weight)
        if torso:
            part = PANTS if index <= 3 else SHIRT if index <= 10 else SKIN
            surface.bridge(previous, row, part, removed if index == 8 else ())
        if lod == 0 and index == 9:
            # Schmaler Stehkragen mit umgelegter Oberkante.
            collar = surface.row((section(1.462, .070, .064, .009, a) for a in angles(count)),
                                 blend("chest", "neck", .32))
            surface.bridge(row, collar, PANTS)
            row = collar
        torso[index] = previous = row

    if lod == 0:
        shirt_seams(surface)

    head_profile = FACE_HEAD if lod == 0 else HEAD
    head_rows = (range(len(FACE_HEAD)), (0, 2, 4, 5, 7, 8, 10), (0, 2, 5, 10))[lod]
    for index in head_rows:
        z, width, depth, y = head_profile[index]
        weight = blend("neck", "head", .4 if index == 0 else .8) if index < 2 else "head"
        points = (head_point(z, width, depth, y, a) if lod == 0
                  else section(z, width, depth, y, a, True) for a in angles(count))
        row = surface.row(points, weight)
        surface.bridge(previous, row, SKIN)
        previous = row
    surface.face(previous, SKIN)
    if lod == 0:
        facial_features(surface)
        # Flache Gürtelschnalle, direkt auf Höhe des Bundes.
        for half, y, height in ((.018, -.107, .010), (.016, -.1115, .008)):
            row = surface.row(((x, y, z) for x, z in (
                (-half, .983 - height), (half, .983 - height),
                (half, .983 + height), (-half, .983 + height))), torso_weight(.983))
            if half == .016:
                surface.bridge(buckle, row, PANTS)
            buckle = row
        surface.face(buckle, SHIRT)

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


def shirt_seams(surface):
    for sign in (-1, 1):
        for i, (z, a) in enumerate(((1.468, -.80), (1.431, -.66),
                                   (1.395, -.51), (1.363, -.44), (1.314, -.40))):
            width, depth, y = profile_at(TORSO, z)
            row = surface.row(((sign * x, y, z) for x, y, z in (
                section(z, width + .0007, depth + .0035, y, a + .010),
                section(z, width + .0013, depth + .0050, y, a),
                section(z, width + .0007, depth + .0035, y, a - .010))), torso_weight(z))
            if i:
                for j in range(2):
                    surface.face((previous[j], previous[j + 1], row[j + 1], row[j]), PANTS)
            previous = row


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
    levels = (range(11), (0, 1, 3, 4, 6, 7, 9, 10, 11, 13, 14),
              (0, 4, 6, 9, 14))
    previous = opening
    for index in levels[lod]:
        point, width, depth, weight, part, thumb = rows[index]
        if lod == 0:
            thumb = 0
            if index == 3:
                part = PANTS
        row = surface.row((point + across * (width * cos(a))
                           + front * (depth * -sin(a) + thumb * max(0, -sin(a)) ** 12)
                           for a in angles(len(opening))), weight)
        surface.bridge(previous, surface.align(opening, row) if index == 0 else row, part)
        previous = row
    if lod == 0:
        hand_surface(surface, previous, wrist, palm, across, front, sign, hand)
    else:
        surface.face(previous, SKIN)


def hand_surface(surface, previous, wrist, palm, across, front, sign, bone):
    for t, width, depth in ((.22, .030, .022), (.43, .031, .019), (.57, .028, .013)):
        center = wrist.lerp(palm, t) + across * (sign * .0095 * t)
        row = surface.row((center + across * (width * cos(a)) - front * (depth * sin(a))
                           for a in angles(len(previous))), bone)
        surface.bridge(previous, row, SKIN)
        previous = row
    surface.face(previous, SKIN)

    # Vier gekrümmte Finger mit je einer Rille am mittleren Gelenk.
    for offset, length, radius in ((-.020, .50, .0082), (-.006, .58, .0085),
                                   (.009, .52, .0078), (.022, .39, .0067)):
        for i, (t, curl, taper) in enumerate(((0, .001, .73), (.37, .007, .83),
                                               (.72, .015, .91), (1, .023, .39))):
            center = wrist.lerp(palm, .40 + (length + .10) * t) + front * curl
            center += across * (sign * (.006 + offset * (.83 + .31 * t)))
            row = surface.row((center + radius * taper * (across * cos(a) - front * sin(a))
                               for a in angles(7)), bone)
            if i:
                surface.bridge(previous, row, SKIN)
            else:
                surface.face(row, SKIN)
            previous = row
        surface.face(previous, SKIN)

    inward = across * -sign
    for i, (t, offset, curl, radius) in enumerate((
            (.18, .017, .010, .014), (.32, .033, .019, .013),
            (.48, .043, .026, .010), (.63, .044, .032, .008),
            (.72, .038, .034, .004))):
        center = wrist.lerp(palm, t) + inward * offset + front * curl
        row = surface.row((center + across * (radius * cos(a)) - front * (.83 * radius * sin(a))
                           for a in angles(10)), bone)
        if i:
            surface.bridge(previous, row, SKIN)
        else:
            surface.face(row, SKIN)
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
    levels = ((0, 1, 2, 3, 4, 6, 7, 9, 10, 11, 12, 13, 14), (0, 1, 2, 3, 4, 6, 8, 9, 10, 11, 12, 14),
              (0, 3, 8, 11, 14))
    previous = hem
    for index in levels[lod]:
        point, width, depth, weight, part = rows[index]
        row = surface.row((point + Vector((width * cos(a), depth * sin(a), 0))
                           for a in angles(len(hem))), weight)
        if lod == 0 and index == 12:
            part = PANTS
        surface.bridge(previous, surface.align(hem, row) if index == 0 else row, part)
        previous = row
    surface.face(previous, SHOES)


def hair(rig, lod, suffix):
    surface = Surface()
    rows = ((0, .09, .36, .65, .86, 1), (0, .42, .77, 1), (0, 1))[lod]
    for i, t in enumerate(rows):
        points = []
        for a in angles((20, 10, 6)[lod]):
            front = max(0, -sin(a))
            if lod == 0:
                # Länger am Nacken, über dem Ohr frei und davor kurze Koteletten.
                side = abs(cos(a))
                temple = exp(-((front - .36) / .16) ** 2) * side
                edge = 1.557 + .139 * front ** .85 + .086 * side ** 12 - .054 * temple
                edge += .011 * front ** 3 * sin(2 * a + .6)
            else:
                edge = 1.576 + .118 * front ** 2 + .038 * abs(cos(a)) ** 8
                edge += .012 * front * sin(2 * a + .6)
            z = edge + (1.755 - edge) * t
            if lod == 0 and i >= 2:
                z = (1.709, 1.728, 1.744, 1.755)[i - 2]
            width, depth, y = profile_at(FACE_HEAD if lod == 0 else HEAD, z)
            inset = -.004 if i == 0 else .006 + .004 * cos(3 * a + t * 3)
            if lod == 0:
                inset = -.0015 if i == 0 else .013 + .003 * cos(5 * a + 3 * t)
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
    if lod == 0:
        # Flacher Schirm mit umgelegtem Rand und kürzerer Krempe im Nacken.
        profile = (
            (1.653, .099, .109, .006, .010), (1.650, .110, .119, .004, .037),
            (1.653, .115, .121, .004, .041), (1.658, .114, .121, .004, .041),
            *profile[4:],
        )
    rows = (range(len(profile)), (0, 2, 4, 6, 8, 9), (0, 2, 6, 9))[lod]
    for i, index in enumerate(rows):
        z, width, depth, y, brim = profile[index]
        row = surface.row((section(z + .007 * abs(sin(a)) ** 20 * (0 < brim or index > 5),
                                   width, depth, y - brim * max(0, -sin(a)) ** 5, a)
                           for a in angles((18, 12, 6)[lod])), "head")
        if i:
            surface.bridge(previous, row, "helm")
        previous = row
    surface.face(previous, "helm")
    attach(surface.mesh("helm" + suffix), rig, "head")


def vest(rig, lod, suffix):
    surface = Surface()
    segments = (24, 16, 8)[lod]
    profile = [(1.011, 0, "weste"), (1.064, 0, "weste"), (1.088, 0, "streifen"),
               (1.163, 0, "weste"), (1.187, 0, "streifen"), (1.224, 0, "weste")]
    if lod == 0:
        profile = [(1.011, 0, "weste"), (1.060, 0, "weste"), (1.083, 0, "streifen"),
                   (1.142, 0, "weste"), (1.165, 0, "streifen"), (1.190, 0, "weste")]
    shoulders = ((.17, .34, .51, .68, .80, .90, 1), (.38, .72, 1), (1,))[lod]
    profile.extend((profile[-1][0], t, "weste") for t in shoulders)
    # Der V-Ausschnitt wächst zur Schulter. Seitlich fällt die Oberkante zum Armloch ab.
    for i, (height, top, part) in enumerate(profile):
        row = []
        for j in range(segments + 1):
            gap = (0 if lod == 0 else .045) + top * .49
            a = -pi / 2 + gap + (tau - 2 * gap) * j / segments
            side = abs(cos(a))
            strap = .056 * exp(-((side - .52) / .12) ** 2)
            edge = 1.468 + strap - .351 * side ** 2.4 - .021 * max(0, -sin(a)) ** 4
            band_height = 1.011 + (height - 1.011) * min(1, (edge - 1.011) / .243)
            if lod == 0:
                edge = 1.468 + strap - .263 * side ** 2.8 - .021 * max(0, -sin(a)) ** 4
                band_height = height
            z = band_height + top * (edge - band_height)
            width, depth, y = profile_at(TORSO, z)
            offset_x = .010 + .023 * abs(sin(a)) * top
            offset_y = .021 + .014 * top
            row += surface.row([section(z, width + offset_x, depth + offset_y, y, a)], torso_weight(z))
        if i:
            surface.bridge(previous, row, part, (segments,))
        previous = row
    if lod == 0:
        # Reißverschlussband folgt dem Stoff, der Schieber sitzt am V-Ausschnitt.
        for i, z in enumerate((1.012, 1.022, 1.060, 1.083, 1.142, 1.165, 1.190, 1.207, 1.221)):
            _, depth, y = profile_at(TORSO, z)
            top = max(0, (z - 1.190) / (1.447 - 1.190))
            y -= depth + .021 + .014 * top
            width = .005 if z <= 1.190 else .008
            row = surface.row(((x, y + offset, z) for x, offset in (
                (-width, -.0015), (-.0018, -.0035), (.0018, -.0035), (width, -.0015))),
                torso_weight(z))
            if i:
                for j, part in enumerate((SHOES, PANTS, SHOES)):
                    surface.face((previous[j], previous[j + 1], row[j + 1], row[j]), part)
            previous = row
    # Die Weste ist offen. Die Leiste braucht ihre vorgegebene Flächenrichtung.
    bind(surface.mesh("weste" + suffix, recalc_normals=lod != 0), rig, surface.weights)


def standing():
    return {name: angles for side, sign in SIDES for name, angles in (
        (f"upper_arm_{side}", (-5, sign * 17, 0)),
        (f"lower_arm_{side}", (-7, sign * 12, 0)),
    )}


def idle(frame):
    phase = tau * (frame % 120) / 120
    lean = sin(phase)
    breath = (1 - cos(2 * phase)) / 2
    pose = standing() | {
        "hips": (0, 1.1 * lean, 0), "spine": (-.8 * breath, -1.7 * lean, 0),
        "chest": (2.1 * breath, .4 * lean, -1.2 * lean),
        "head": (1.5 * lean, .8 * lean, 5 * sin(phase / 2) ** 4),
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
        "upper_arm_r": (-5 - 14 * lift, -17 + 109 * lift, 0),
        "lower_arm_r": (-7 - 2 * lift, 35 * elbow - 12 * (1 - lift), 0),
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
    age_lines(rig)
    action(rig, "idle", range(0, 121, 10), idle)
    action(rig, "walk", range(31), walk, soles=soles)
    action(rig, "work", range(0, 61, 2), work)
    action(rig, "wave", (0, 5, 12, 17, 23, 29, 35, 41, 49, 56, 60), wave)


def preview(engine):
    scene = bpy.context.scene
    rig = bpy.data.objects["Skelett"]
    creases = bpy.data.objects["hautfalten"]
    rig.animation_data.action = bpy.data.actions["idle"]
    scene.frame_set(0)
    render_preview("person", engine)
    creases.hide_render = True
    if engine == "BLENDER_EEVEE":
        fill = bpy.data.objects["Aufhellung"]
        fill.location.x *= -.74
        fill.location.y *= 2.8
        target = Vector((0, 0, 1.32))
        fill.rotation_euler = (target - fill.location).to_track_quat("-Z", "Y").to_euler()
        fill.data.energy *= 1.7
        for part, roughness in ROUGHNESS.items():
            shader = material("figur_" + part).node_tree.nodes.get("Principled BSDF")
            shader.inputs["Roughness"].default_value = roughness
    directory = Path(scene.render.filepath).parent
    center = Vector((0, 0, .94))
    scene.camera.data.ortho_scale = 2.18
    scene.render.resolution_x = 650
    scene.render.resolution_y = 800
    for name, frame, direction in (
            ("idle", 0, (0, -6, .18)), ("walk", 15, (-2.8, -5, .65)), ("wave", 30, (-1.6, -6, .45))):
        scene.camera.location = center + Vector(direction)
        scene.camera.rotation_euler = (center - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
        bpy.data.objects["haare"].hide_render = name == "walk"
        bpy.data.objects["helm"].hide_render = name != "walk"
        reset_pose(rig)
        rig.animation_data.action = bpy.data.actions[name]
        scene.frame_set(frame)
        suffix = "" if name == "idle" else "_" + name
        scene.render.filepath = str(directory / f"person{suffix}.png")
        bpy.ops.render.render(write_still=True)
    reset_pose(rig)
    rig.animation_data.action = bpy.data.actions["idle"]
    scene.frame_set(0)
    creases.data.materials[0] = material("figur_haut").copy()
    for mat, color in ((material("figur_haut"), (.584, .309, .171, 1)),
                       (creases.data.materials[0], (.342, .181, .112, 1))):
        mat.diffuse_color = color
        mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = color
    frisur = bpy.data.objects["haare"]
    frisur.data.materials[0] = material("figur_haar").copy()
    frisur.data.materials[0].diffuse_color = (.52, .52, .52, 1)
    frisur.data.materials[0].node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (.52, .52, .52, 1)
    creases.hide_render = False
    center = Vector((0, -.015, 1.605))
    scene.camera.location = center + Vector((-.46, -3, .04))
    scene.camera.rotation_euler = (center - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera.data.ortho_scale = .380
    scene.render.resolution_x = 760
    scene.render.resolution_y = 760
    scene.render.filepath = str(directory / "person_gesicht.png")
    bpy.ops.render.render(write_still=True)
    hand = rig.pose.bones["hand_r"]
    center = rig.matrix_world @ hand.head.lerp(hand.tail, .56)
    scene.camera.location = center + Vector((-.58, -2, .08))
    scene.camera.rotation_euler = (center - scene.camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera.data.ortho_scale = .220
    scene.render.filepath = str(directory / "person_hand.png")
    bpy.ops.render.render(write_still=True)
