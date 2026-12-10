from math import cos, sin

from lib import mesh
from lib.hardware import build_levels
from lib.moebel_a import rod
from lib.raum_b import panels, studio


def towel(name, x, width, length, y, z, mat, lod):
    count = (12, 6, 3)[lod]
    verts = []
    for j in range(count + 1):
        t = j / count
        dx = x - width / 2 + t * width
        ripple = cos(j * 2.7) * .007
        verts.extend([
            (dx + .005 * sin(j), y - .018 + ripple, z - length + ripple),
            (dx, y - .012, z - .023),
            (dx, y, z),
            (dx, y + .012, z - .023),
            (dx - .004 * sin(j), y + .022 - ripple, z - length * .82 + ripple),
        ])
    faces = [(a, a + 1, a + 6, a + 5) for i in range(count) for j in range(4) for a in (i * 5 + j,)]
    n = len(verts)
    verts += [(x, y, z - .0015) for x, y, z in verts]
    lining = [tuple(n + index for index in reversed(face)) for face in faces]
    mesh(name, verts, faces + lining, mat)


def shirt(lod):
    # Vorder- und Rückenteil hängen leicht versetzt über derselben Stange.
    contour = [(-.138, -.226), (-.131, -.072), (-.171, -.110), (-.221, -.054),
               (-.180, .021), (-.079, .044), (-.055, .011), (0, .002),
               (.055, .011), (.079, .043), (.173, .021), (.218, -.052),
               (.170, -.104), (.131, -.071), (.138, -.226)]
    vertices = [(x + .072, -.169 + .006 * sin(i * 2), .827 + z) for i, (x, z) in enumerate(contour)]
    if lod == 0:
        vertices[0] = (-.066, -.173, .601)
        vertices.insert(1, (-.028, -.166, .604))
        vertices.append((.123, -.166, .599))
    n = len(vertices)
    vertices += [(x, y + .029, z + .009) for x, y, z in vertices]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    faces += [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)]
    mesh("T-Shirt", vertices, faces, "pcb_gruen")


def detail(lod):
    p = panels(lod)
    sides = (10, 6, 4)[lod]
    for y in (-.266, .266):
        for x in (-1, 1):
            rod("Flügelholm", (x * .892, y, .941), (x * .439, y, .822), .009, "alu", sides)
        rod("Mittlerer Rahmen", (-.449, y, .822), (.449, y, .822), .009, "alu", sides)
        for x in (-1, 1):
            rod("Klappbein", (x * .564, y * .88, .019), (-x * .405, y * .88, .810), .013,
                "blech_weiss", sides)
            p("Fußkappe", (x * .567, y * .88, .017), (.068, .034, .034), "gummi", .005)
        p("Kreuzgelenk", (.044, y * .88, .445), (.049, .046, .044), "kunststoff_grau", .005)
    span = (.266 if lod < 2 else .275)
    for sign in (-1, 1):
        for i in range((7, 5, 3)[lod]):
            t = i / ((7, 5, 3)[lod] - 1)
            x = sign * (.445 + t * .448)
            rod("Flügelleine", (x, -span, .823 + t * .118), (x, span, .823 + t * .118),
                .007 if t == 1 else .0035, "alu", sides)
        rod("Fußquerstrebe", (sign * .557, -.230, .030), (sign * .557, .230, .030),
            .012, "blech_weiss", sides)
    for i in range((8, 5, 3)[lod]):
        y = -.174 + i * .348 / ((8, 5, 3)[lod] - 1)
        rod("Mittelleine", (-.444, y, .823), (.444, y, .823), .0035, "alu", sides)
    towel("Großes Badetuch", -.244, .352, .359, .071, .827, "stoff", lod)
    towel("Kleines Handtuch", .314, .204, .236, .173, .827, "karton", lod)
    shirt(lod)
    if lod == 0:
        for x in (-.373, -.096):
            p("Wäscheklammer", (x, .070, .834), (.012, .038, .013), "holz", .002)


def build():
    build_levels("drying_rack", detail)


def preview(engine):
    studio("drying_rack", engine, margin=1.02, direction=(-.95, -2, .88))
