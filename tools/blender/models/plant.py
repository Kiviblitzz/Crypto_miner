from math import cos, radians, sin

from lib.geometry import cylinder, mesh, tube
from lib.moebel_b import levels, profile


def _detail(lod, stage):
    sides = (32, 18, 12)[lod]
    profile("Übertopf", (0, 0, 0),
            [(.080, 0), (.085, .006), (.109, .210), (.111, .224), (.109, .231),
             (.100, .231), (.097, .219), (.075, .030)],
            "karton", sides, hollow=True)
    profile("Untersetzer", (0, 0, 0), [(.095, 0), (.101, .006), (.105, .018), (.098, .019)],
            "karton", sides)
    cylinder("Pflanzerde", (0, 0, .205), .099, .014, "gummi", sides)

    layout = [
        (0, .175, .425, .310), (90, .175, .515, .370),
        (180, .175, .583, .408), (270, .175, .469, .340),
        (41, .167, .635, .490), (136, .162, .666, .501),
        (218, .163, .520, .399), (317, .172, .600, .450),
        (73, .143, .728, .565), (165, .143, .755, .588),
        (252, .154, .730, .536), (343, .125, .789, .603),
        (31, .092, .835, .634), (191, .096, .820, .659),
        (287, .056, .900, .696),
    ]
    visible = (range(15), (0, 1, 2, 3, 5, 8, 10, 11, 14), (0, 1, 2, 3, 8, 11, 14))[lod]
    steps = (8, 5, 3)[lod]
    for i in visible:
        angle, radius, tip, start = layout[i]
        a = radians(angle)
        dx, dy = cos(a), sin(a)
        start_radius = .023 + .006 * (i % 3)
        base = (dx * start_radius, dy * start_radius, start)
        tube("Blattstiel", [(dx * .009, dy * .009, .210),
                           (dx * start_radius * .43, dy * start_radius * .43, (start + .21) / 2),
                           base], .0024, "blatt", (8, 5, 4)[lod])
        verts = []
        width = .031 + (i % 4) * .004
        for j in range(steps + 1):
            t = j / steps
            span = max(.001, sin(t ** .84 * 3.14159265359)) * width
            r = start_radius + t * (radius - start_radius)
            z = start + t * (tip - start) + .032 * sin(t * 3.14159265359)
            for side in (-1, 0, 1):
                offset = side * span
                verts.append((dx * r - dy * offset, dy * r + dx * offset,
                              z - .36 * abs(offset) + offset * sin(a + 1.6 * t) * .55))
        faces = [(3 * j + k, 3 * j + k + 1, 3 * j + k + 4, 3 * j + k + 3)
                 for j in range(steps) for k in range(2)]
        leaf = mesh("Blatt", verts, faces, "blatt", smooth=True)
        mat = leaf.data.materials[0]
        mat.use_backface_culling = False
        shader = mat.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Metallic"].default_value = 0
        shader.inputs["Roughness"].default_value = .62
        if lod == 0:
            tube("Mittelrippe", [(x, y, z + .001) for x, y, z in verts[1::3]],
                 .00085, "pcb_gruen", 4)


def build():
    levels("plant", _detail)
