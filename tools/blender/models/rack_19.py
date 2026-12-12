"""19-Zoll-Netzwerkschrank mit offener Fronttür und EIA-Lochleisten."""
from math import radians
from lib import build_levels, cylinder, empty, mesh
from lib.neu_technik import panel

BEVEL = 0


def expanded(at, width, height, lod):
    verts, faces = [], []
    pitch = (.093, .175, .365)[lod]
    for sign in (-1, 1):
        for i in range(-4, int(height/pitch)+5):
            z = -height/2+i*pitch
            left = max(-width/2, (-height/2-z)/.64)
            right = min(width/2, (height/2-z)/.64)
            if right <= left:
                continue
            k = len(verts)
            for x, offset in ((left, 0), (right, 0), (right, .009), (left, .009)):
                verts.append((sign*x, -sign*.001, min(height/2, z+.64*x+offset)))
            face = (k, k+1, k+2, k+3)
            faces.append(face if sign == 1 else face[::-1])
            faces.append(face[::-1] if sign == 1 else face)
    return mesh("Türgitter", verts, faces, "blech_schwarz", at)


def mounting_rail(x):
    width, hole, height = .029, .0095, 1.91
    verts, faces = [], []

    def strip(left, right, bottom, top):
        k = len(verts)
        verts.extend(((left, 0, bottom), (right, 0, bottom), (right, 0, top), (left, 0, top)))
        faces.append((k, k+1, k+2, k+3))

    strip(-width/2, -hole/2, 0, height)
    strip(hole/2, width/2, 0, height)
    bottom = 0
    for unit in range(42):
        for offset in (.00635, .022225, .03810):
            center = .022+unit*.04445+offset
            strip(-hole/2, hole/2, bottom, center-hole/2)
            bottom = center+hole/2
    strip(-hole/2, hole/2, bottom, height)
    return mesh("Käfigmutterleiste", verts, faces, "zink", (x, -.414, .120))


def detail(lod):
    for z in (.068, 2.067):
        panel("Rahmenwanne", (0, .114, z), (.600, 1.240, .066), "blech_schwarz")
    for s in (-1, 1):
        for y in (-.453, .657):
            cylinder("Nivellierfuß", (s*.265, y, .020), .031, .040, "gummi", (8, 6, 6)[lod])
        panel("Seitenhaut", (s*.289, .115, 1.072), (.014, 1.162, 1.945), "lack_grau")
        for y in ((-.30, .115, .53) if lod == 0 else (.115,)):
            panel("Geprägte Sicke", (s*.296, y, 1.071), (.008, .047, 1.79), "lack_grau")
        for y in (-.414, .621):
            panel("Profilwange", (s*.249, y+.014, 1.072), (.010, .045, 1.94), "zink")
        if lod == 0:
            mounting_rail(s*.238)
        else:
            panel("Montageflansch", (s*.238, -.414, 1.073), (.026, .010, 1.846), "zink")
    panel("Rücktür", (0, .721, 1.067), (.548, .018, 1.940), "blech_schwarz")
    panel("Rückenfalz", (0, .731, 1.066), (.032, .006, 1.915), "lack_grau")
    panel("Steckdosenleiste", (.168, .679, 1.01), (.057, .062, 1.68), "kunststoff_schwarz")
    cylinder("led_pdu", (.168, .710, 1.803), .006, .004, "led_gruen", 8, (0, 1, 0))
    panel("Switch", (0, -.254, 1.958), (.482, .289, .049), "blech_schwarz")
    for i in range(4):
        panel("led_sw"+str(i), (-.169+i*.019, -.402, 1.975), (.006, .003, .003),
              "led_gruen" if i < 3 else "led_gelb")
    if lod == 0:
        for i in range(8):
            panel("RJ45-Fassung", (-.157+i*.044, -.399, 1.954), (.022, .005, .014), "zink")
        for i in range(6):
            panel("Kabelfinger", (-.252, .28+i*.047, 1.857), (.068, .010, .027), "kunststoff_blau")
    door = empty("Türscharnier", (.276, -.498, 0))
    door.rotation_euler.z = radians(23)
    for x in (-.539, -.012):
        panel("Türholm", (x, 0, 1.067), (.026, .028, 1.98), "blech_schwarz").parent = door
    for z in (.091, 2.043):
        panel("Türabschluss", (-.274, 0, z), (.547, .028, .032), "blech_schwarz").parent = door
    expanded((-.275, 0, 1.066), .504, 1.92, lod).parent = door
    panel("Schließgriff", (-.505, -.025, 1.059), (.025, .023, .168), "kunststoff_schwarz").parent = door


def build():
    build_levels("rack_19", detail)
    for i in range(12):
        empty("slot_"+str(i), (0, .102, .166+i*.145))
