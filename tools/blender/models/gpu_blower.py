from math import cos, sin, tau

from lib import box, build_levels, cylinder, empty, mesh, ring

from lib.nachtrag import card_base


def detail(lod):
    edge = card_base(lod, .27)
    plastic = "kunststoff_schwarz"
    box("Haube", (-.037, 0, .024), (.188, .105, .030), "blech_schwarz", edge)
    for y in (-.047, .047):
        box("Haubenwange", (.095, y, .024), (.080, .012, .030), plastic, edge)
    box("Haubenende", (.130, 0, .024), (.010, .102, .030), plastic, edge)
    sides = (24, 16, 8)[lod]
    ring("Einlaufring", (.090, 0, .035), .043, .034, .008, "alu", sides)
    rotor = empty("spin_f0", (.090, 0, .027))
    cylinder("Radiallüfternabe", (0, 0, 0), .017, .014, "kunststoff_grau", sides).parent = rotor
    if lod < 2:
        # Die engen Schaufeln werfen Luft seitlich in den geschlossenen Kanal.
        verts, faces = [], []
        for i in range((23, 12)[lod]):
            a = tau * i / (23, 12)[lod]
            start = len(verts)
            for z in (-.004, .004):
                for radius, angle in ((.016, a), (.032, a + .17), (.032, a + .22), (.016, a + .08)):
                    verts.append((radius * cos(angle), radius * sin(angle), z))
            faces.extend(tuple(start + v for v in face) for face in
                         ((3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
                          (2, 3, 7, 6), (3, 0, 4, 7)))
        mesh("Radialschaufeln", verts, faces, "kunststoff_grau").parent = rotor
        box("Abgesetzter Zierstreifen", (-.080, -.019, .039), (.076, .009, .002),
            "stahl", .001)


def build():
    build_levels("gpu_blower", detail)
