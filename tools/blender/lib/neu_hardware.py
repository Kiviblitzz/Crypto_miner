"""Geformte Bleche, bestückte Leiterplatten und lagerichtig montierte Lüfter."""

from math import cos, sin, tau

import bpy
from mathutils import Matrix, Vector

from .geometry import box, cylinder, empty, join, mesh, ring, slats, tube
from .form import lathe

UP = (0, 0, 1)
FRONT = (0, -1, 0)
BACK = (0, 1, 0)
BLACK = "kunststoff_schwarz"
GREY = "kunststoff_grau"
_fan_meshes = {}


def block(name, at, size, mat, edge=0):
    return box(name, at, size, mat, edge, 1)


def _origin(obj, at):
    """Geometrie erhalten, beim Verbinden den vorgegebenen Bezugspunkt setzen."""
    bpy.context.view_layer.update()
    obj.data.transform(Matrix.Translation(-Vector(at)) @ obj.matrix_local)
    obj.matrix_local = Matrix.Translation(Vector(at))
    return obj


def levels(name, origin, detail):
    """Drei Stufen um origin gruppieren. Glas, Leuchten und bewegliche Teile bleiben getrennt."""
    _fan_meshes.clear()
    for lod in range(3):
        before = set(bpy.context.scene.objects)
        suffix = f"_lod{lod}" if lod else ""
        stage = empty(name + suffix)
        detail(lod)
        roots = [o for o in bpy.context.scene.objects if o not in before
                 and o != stage and o.parent is None]
        parts = [o for o in roots if o.type == "MESH" and not o.name.startswith(("led_", "Glas links"))]
        others = [o for o in roots if o not in parts]
        shell = _origin(join(parts, "Gehäuse" + suffix), origin)
        shell.parent = stage
        for obj in others:
            obj.parent = stage
        if lod:
            for obj in stage.children_recursive:
                if obj.name.startswith(("spin_", "led_")):
                    obj.name = obj.name.split(".")[0] + suffix


def prism(name, at, outline, height, mat):
    """Polygon in XY gegen den Uhrzeigersinn, von z=0 bis height."""
    n = len(outline)
    verts = [(x, y, z) for z in (0, height) for x, y in outline]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2*n))]
    faces.extend((i, (i+1) % n, (i+1) % n+n, i+n) for i in range(n))
    return mesh(name, verts, faces, mat, at)


def cut_plate(name, at, size, cut, mat):
    x, y = size[0]/2, size[1]/2
    return prism(name, (at[0], at[1], at[2]-size[2]/2),
                 [(-x+cut, -y), (x-cut, -y), (x, -y+cut), (x, y-cut),
                  (x-cut, y), (-x+cut, y), (-x, y-cut), (-x, -y+cut)], size[2], mat)


def bezel(name, at, width, length, radius, depth, mat, sides):
    """Flansch mit rundem Durchlass und angefasten Außenecken."""
    verts = []
    for outer, z in ((True, -depth/2), (True, depth/2), (False, depth/2), (False, -depth/2)):
        for i in range(sides):
            x, y = cos(tau*i/sides), sin(tau*i/sides)
            if outer:
                f = max(abs(x), abs(y), (abs(x)+abs(y))/1.83)
                verts.append((width*x/(2*f), length*y/(2*f), z))
            else:
                verts.append((radius*x, radius*y, z))
    faces = []
    for row in range(4):
        a, b = sides*row, sides*((row+1) % 4)
        for i in range(sides):
            j = (i+1) % sides
            faces.append((a+i, a+j, b+j, b+i))
    return mesh(name, verts, faces, mat, at)


def _impeller(radius, depth, lod, blades, open_wheel):
    sides = (24, 12, 8)[lod]
    if lod == 2:
        hub = cylinder("Nabe", (0, 0, 0), radius*.35, depth*.65, GREY, sides)
        if open_wheel:
            verts, faces = [], []
            for i in range(5):
                a = tau*i/5
                verts.extend((radius*r*cos(a+da), radius*r*sin(a+da), 0)
                             for r, da in ((.25, 0), (.84, -.64), (.90, -.04), (.25, .56)))
                faces.append(tuple(range(4*i, 4*i+4)))
            join([hub, mesh("Fernschaufeln", verts, faces, GREY)])
        return hub
    hub = lathe("Rotorkern", (0, 0, 0), [(radius*.28, -depth*.34), (radius*.31, depth*.23),
                (radius*.27, depth*.36)], GREY, sides)
    parts = [hub]
    if lod == 0:
        parts.append(cylinder("Lagerdeckel", (0, 0, depth*.37), radius*.17, depth*.032, "zink", sides))
    count, steps = (blades, 4) if lod == 0 else (5, 2)
    for k in range(count):
        verts, faces = [], []
        for j in range(steps+1):
            t = j/steps
            for edge, thickness in ((0, -1), (1, -1), (1, 1), (0, 1)):
                r = radius*(.26+.60*t+.045*edge*t)
                a = tau*k/count - .72*t*t + edge*(.34+.20*t)
                verts.append((r*cos(a), r*sin(a), depth*((edge-.5)*(.62-.25*t)+thickness*.045)))
            if j:
                for i in range(4):
                    a, b = 4*(j-1)+i, 4*(j-1)+(i+1)%4
                    faces.append((a, b, b+4, a+4))
        faces += [(3, 2, 1, 0), tuple(range(4*steps, 4*steps+4))]
        parts.append(mesh("Sichelschaufel", verts, faces, GREY, smooth=True))
    return join(parts, "Rotor")


def fan(name, at, diameter, depth, axis, lod, *, guard=False, blades=7, bare_far=False, wire_sides=32):
    """Zwei getrennte Meshes je Bauform, beim zweiten Einbau dieselben Daten."""
    stand = empty("Halter_" + name, at)
    stand.rotation_mode = "QUATERNION"
    stand.rotation_quaternion = Vector(UP).rotation_difference(Vector(axis))
    spin = empty("spin_" + name, parent=stand)
    open_wheel = bare_far and axis == UP and lod == 2
    key = (diameter, depth, lod, blades, open_wheel)
    radius = diameter/2
    if key in _fan_meshes:
        rotor = bpy.data.objects.new("Nabe" if lod == 2 else "Rotor", _fan_meshes[key])
        bpy.context.collection.objects.link(rotor)
    else:
        rotor = _impeller(radius, depth, lod, blades, open_wheel)
        _fan_meshes[key] = rotor.data
    rotor.parent = spin
    if bare_far and lod == 2:
        return
    pivot = ((0, 0, depth/2+.00175) if guard else (-radius*.79, -radius*.79, 0)) if lod < 2 else (0, 0, 0)
    frame_key = ("Rahmen", diameter, depth, lod, guard, wire_sides)
    if frame_key in _fan_meshes:
        frame = bpy.data.objects.new("Lüfterrahmen", _fan_meshes[frame_key])
        bpy.context.collection.objects.link(frame)
        frame.location = pivot
    else:
        sides = (32, 16, 8)[lod]
        parts = [bezel("Zarge", (0, 0, 0), diameter, diameter, radius*.92, depth, BLACK, sides)]
        if lod < 2:
            if guard:
                z = depth/2+.00175
                for factor in ((.25, .42, .59, .76, .90) if lod == 0 else (.49, .84)):
                    parts.append(ring("Drahtring", (0, 0, z), radius*factor,
                                      radius*factor-.0013, .0015, "edelstahl", min(wire_sides, sides)))
                for sign in (-1, 1):
                    span = radius*.76
                    parts.append(tube("Kreuzdraht", [(-span, -sign*span, z-.001),
                                      (span, sign*span, z-.001)], .0013, "edelstahl", 5))
            if lod == 0:
                for x in (-1, 1):
                    for y in (-1, 1):
                        parts.append(cylinder("Bundschraube", (radius*.8*x, radius*.8*y, depth/2+.00065),
                                              radius*.065, .0013, "zink", 8))
        frame = _origin(join(parts, "Lüfterrahmen"), pivot)
        _fan_meshes[frame_key] = frame.data
    frame.parent = stand


def port(name, at, width, height, depth, lod, tongue=None):
    """Geschirmte frontseitige Buchse. Der Bezugspunkt ist die vordere Kante."""
    x, y, z = at
    t = min(height*.15, .0015)
    block(name, (x, y+depth*.55, z), (width, depth*.90, height), "edelstahl")
    block("Kontaktbett", (x, y+depth*.09, z), (width-2*t, depth*.04, height-2*t), BLACK)
    for side in (-1, 1):
        block("Schirmfalz", (x, y+depth*.05, z+side*(height-t)/2), (width, depth*.10, t), "edelstahl")
    if lod == 0 and tongue:
        block("Kontaktzunge", (x, y+depth*.045, z-height*.17), (width*.74, depth*.06, t), tongue)


def fins(name, at, size, count, axis, mat="alu"):
    dims = list(size)
    pitch = dims[axis]/count
    dims[axis] = pitch*.34
    slats(name, at, dims, mat, count, pitch, axis=axis)


def ribbon(name, path, width, mat, stripe=True):
    """Flachband quer zu X geführt, rote Ader markiert Pin eins."""
    def band(label, shift, w, thickness, material):
        verts = [(x, y+shift+v*w/2, z+h*thickness/2) for x, y, z in path
                 for v, h in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        faces = [(3, 2, 1, 0), tuple(range(len(verts)-4, len(verts)))]
        for row in range(len(path)-1):
            for i in range(4):
                a, b = 4*row+i, 4*row+(i+1)%4
                faces.append((a, b, b+4, a+4))
        return mesh(label, verts, faces, material)
    band(name, 0, width, .0012, mat)
    if stripe:
        band("Pin eins", width*.5+.00045, .0009, .0012, "lack_rot")


def id_plate(at, width, height, lod):
    """Eloxiertes Typenschild auf horizontaler Fläche mit Druck und Seriencode."""
    x, y, z = at
    cut_plate("Typenschild", at, (width, height, .0005), height*.06, "papier")
    if lod == 0:
        block("Kopfzeile", (x-width*.12, y+height*.24, z+.00028),
              (width*.62, height*.13, .00008), BLACK)
        for i, length in enumerate((.52, .62, .40)):
            block("Druckzeile", (x-width*(.43-length/2), y-height*(.02+i*.15), z+.00028),
                  (width*length, height*.041, .00008), GREY)
        for i in range(7):
            block("Seriencode", (x+width*(.23+.028*i), y-height*.12, z+.00028),
                  (width*(.009+.004*(i%3)), height*.42, .00008), BLACK)


def card_base(lod, length, *, fingers=32):
    """Leiterplatte mit Kontaktkante, gekanteter Doppel-Slotblende und Buchsen."""
    half = length/2
    if lod == 2:
        block("Leiterplatte", (0, 0, .005), (length-.005, .101, .010), "pcb_schwarz")
        block("Kontaktkante", (-.049, -.051, .006), (.085, .008, .003), "gold")
        block("Slotblech", (-half+.001, 0, .020), (.002, .110, .040), "zink")
        return
    cut_plate("Backplate", (0, .001, .002), (length-.008, .100, .004), .008, "blech_schwarz")
    cut_plate("Grafikplatine", (0, .003, .006), (length-.009, .100, .002), .004, "pcb_schwarz")
    block("PCIe-Zunge", (-.049, -.048, .006), (.086, .014, .002), "pcb_gruen")
    for x, w, n in ((-.081, .019, max(2, fingers//5)), (-.037, .063, fingers)):
        if lod == 0:
            slats("Kontaktfinger", (x, -.052, .0072), (w/n*.78, .006, .00032),
                  "gold", n, w/n)
        else:
            block("Kontaktfeld", (x, -.052, .0072), (w, .006, .00032), "gold")
    block("Slotblech", (-half+.002, 0, .020), (.002, .110, .040), "zink")
    block("Schraublasche", (-half+.005, .049, .039), (.010, .012, .002), "zink")
    for y in (-.032, -.004, .024):
        block("Schirmkragen", (-half+.001, y, .014), (.002, .021, .010), "edelstahl")
        block("Bildausgang", (-half+.00012, y, .014), (.00025, .017, .007), BLACK)
    slats("Auslassschlitze", (-half+.0009, 0, .030), (.0004, .007, .009), BLACK, 8, .012, axis=1)


def heatpack(lod, center, length, pipes):
    if lod == 2:
        block("Kühlpaket", (center, 0, .020), (length, .092, .020), "blech_schwarz")
        return
    cut_plate("Kühlerbasis", (center, 0, .0105), (length, .088, .007), .004, "alu")
    fins("Kühlfinnen", (center, 0, .020), (length, .085, .016), (30, 10)[lod], 0)
    for i in range(pipes if lod == 0 else 1):
        a, b = center-length/2, center+length/2
        y = -.041-i*.003
        z = .014+i*.002
        tube("U-Heatpipe", [(a+.008, -.020, z), (a+.014, y+.003, z), (a+.025, y, z),
             (b-.021, y, z), (b-.009, y+.009, z), (b-.008, -.014, z)], .0024, "kupfer", 8 if lod == 0 else 5)


def power_header(x, y, z, lod):
    block("Zusatzversorgung", (x, y, z), (.032, .014, .012), BLACK, .001 if lod == 0 else 0)
    if lod == 0:
        for dy in (-.0032, .0032):
            slats("Stromkontakt", (x, y+dy, z+.0061), (.0045, .004, .0003),
                  "kunststoff_beige", 4, .007)


def shroud_rail(xmin, xmax, side, lod, accent):
    """Facettierte Außenwange mit abgesetzter Schulter an den Enden."""
    w = xmax-xmin
    if lod == 2:
        block("Haubenfalz", ((xmin+xmax)/2, side*.048, .033), (w, .010, .012), BLACK)
        return
    shape = [(xmin, .038), (xmin+w*.12, .041), (xmin+w*.24, .046),
             (xmax-w*.20, .046), (xmax-w*.09, .039), (xmax, .037),
             (xmax, .047), (xmax-.013, .054), (xmin+.016, .054), (xmin, .046)]
    if side < 0:
        shape = [(x, -y) for x, y in reversed(shape)]
    prism("Haubenwange", (0, 0, .024), shape, .015, BLACK)
    lip = [(xmin+.012, .047), (xmin+.042, .048), (xmin+.075, .052), (xmin+.036, .052)]
    prism("Lackeinlage", (0, 0, .039), lip if side > 0 else
          [(x, -y) for x, y in reversed(lip)], .0008, accent)


def honeycomb(at, width, height, rows, columns, mat):
    """Versetzte, sechseckige Lüftungsöffnungen in der XZ-Front."""
    rx, rz = width/(1.5*columns+.5), height/(2*rows+1)
    verts, faces = [], []
    for col in range(columns):
        for row in range(rows):
            x = -width/2+rx*(1+1.5*col)
            z = -height/2+rz*(1+2*row+col%2)
            start = len(verts)
            for scale in (1, .77):
                for dx, dz in ((1, 0), (.5, 1), (-.5, 1), (-1, 0), (-.5, -1), (.5, -1)):
                    verts.append((x+rx*dx*scale, 0, z+rz*dz*scale))
            for i in range(6):
                j = (i+1)%6
                faces.append((start+i, start+j, start+6+j, start+6+i))
    return mesh("Wabengitter", verts, faces, mat, at)


def extrusion(at, length, axis, lod):
    if lod:
        dims = [.020, .020, .020]
        dims[axis] = length
        return block("Profilschiene", at, dims, "alu")
    section = []
    for side in range(4):
        for u, v in ((-.009, -.010), (-.003, -.010), (-.003, -.008), (-.005, -.008),
                    (-.005, -.006), (-.003, -.004), (.003, -.004), (.005, -.006),
                    (.005, -.008), (.003, -.008), (.003, -.010), (.009, -.010)):
            for _ in range(side):
                u, v = -v, u
            section.append((u, v))
    obj = prism("20er Nutprofil", (0, 0, 0), section, length, "alu")
    obj.rotation_mode = "QUATERNION"
    direction = Vector(tuple(float(i == axis) for i in range(3)))
    obj.rotation_quaternion = Vector(UP).rotation_difference(direction)
    obj.location = Vector(at)-direction*length/2
    return obj


def brace(name, start, end, width, depth, mat):
    a, b = Vector(start), Vector(end)
    obj = block(name, (a+b)/2, (width, depth, (b-a).length), mat)
    obj.rotation_mode = "QUATERNION"
    obj.rotation_quaternion = (b-a).to_track_quat("Z", "Y")
    return obj


def rig_slots(height, cards, board_x, psus):
    for i, x in enumerate(cards):
        empty(f"slot_gpu{i}", (x, -.162, height-.035))
    empty("slot_mobo", (board_x, .018, .070))
    for i, x in enumerate(psus):
        empty("slot_psu" if i == 0 else "slot_psu1", (x, .103, .057))


def rig_bay(lod, width, height, cards, board_x, psus):
    from .form import folded_sheet
    span = width/2-.022
    for x in (-span, span):
        for y in (-.208, .208):
            block("Gummischuh", (x, y, .009), (.044, .044, .018), "gummi", .003 if not lod else 0)
            extrusion((x, y, (height+.018)/2), height-.018, 2, lod)
        for z in (.039, height-.010):
            extrusion((x, 0, z), .396, 1, lod)
    for y, z in ((-.208, .039), (.208, .039), (-.162, height-.052), (.104, height-.075)):
        extrusion((0, y, z), 2*span-.020, 0, lod)
    for x in (-span, span):
        block("Schienenkonsole", (x, -.162, height-.034), (.020, .025, .048), "zink")
        block("Riserkonsole", (x, .104, height-.043), (.020, .025, .073), "zink")
    for y in (.022, .177):
        block("Bodentraverse", (0, y, .041), (2*span-.020, .019, .018), "alu")
    cut_plate("Platinenträger", (board_x, .018, .052), (.323, .255, .005), .009, "zink")
    for x in psus:
        folded_sheet("Netzteilwanne", (x, .103, .055), (.168, .196, .002), "zink", flange=.015, bead=0)
    if lod == 2:
        return
    for x in (board_x-.135, board_x+.135):
        for y in (-.085, .121):
            cylinder("Platinenabstand", (x, y, .062), .004, .016, "messing", 6)
    for x in (-span, span):
        sign = 1 if x < 0 else -1
        for y in (-.208, .208):
            bracket = prism("Montagewinkel", (x, y, .041),
                          [(0, 0), (.056, 0), (0, .055)], .004, "zink")
            bracket.rotation_euler = (1.5707963, 0, 0 if sign == 1 else 3.14159265)
            if lod == 0:
                for dx, dz in ((.009, .030), (.032, .009)):
                    cylinder("Nutensteinbolzen", (x+sign*dx, y-sign*.005, .041+dz),
                             .004, .004, "edelstahl", 8, FRONT)
    if lod == 0:
        block("Zugentlastung", (board_x, .009, .056), (.024*len(cards), .015, .007), BLACK)
    for i, x in enumerate(cards):
        cut_plate("Haltezunge", (x, -.162, height-.039), (.029, .032, .006), .003, "zink")
        block("Riserplatine", (x, .104, height-.062), (.030, .064, .003), "pcb_gruen")
        block("Risersockel", (x, .104, height-.056), (.009, .058, .009), BLACK)
        if lod == 0:
            cylinder("Rändelmutter", (x-.008, -.164, height-.034), .0036, .005, "stahl", 8)
            tube("Riserleitung", [(x+.010, .089, height-.061), (x+.014, .062, height-.070),
                 (x+.014, .055, height-.110), (x, .076, height-.161),
                 (x*.65+board_x*.35, .063, .070), (board_x+(i-len(cards)/2)*.021, .009, .057)],
                 .0028, BLACK, 6)


def socket_cup(lod, at, radius, axis=UP):
    """Schutzkontakttopf mit tieferem Kontaktboden, Federn und zwei Bohrungen."""
    r = radius
    sides = (24, 16, 8)[lod]
    if lod == 2:
        parts = [cylinder("Steckdosentopf", (0, 0, -.0005), r, .001, BLACK, sides)]
    else:
        parts = [lathe("Steckdosentopf", (0, 0, 0),
               [(r*.99, -r*.33), (r, 0), (r*.87, 0), (r*.83, -r*.30)], GREY, sides)]
        for sign in (-1, 1):
            parts.append(cylinder("Kontaktloch", (sign*r*.40, 0, -r*.292),
                                  r*.13, .0004, "gummi", 10))
            parts.append(block("Erdungsfeder", (0, sign*r*.84, -r*.09),
                               (r*.32, r*.08, r*.17), "edelstahl"))
    cup = join(parts)
    _origin(cup, (0, 0, 0))
    cup.location = at
    cup.rotation_mode = "QUATERNION"
    cup.rotation_quaternion = Vector(UP).rotation_difference(Vector(axis))
    return cup
