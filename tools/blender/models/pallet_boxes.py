from functools import partial

from lib import mesh
from lib.moebel_a import panel
from lib.moebel_b import glass
from lib.nachtrag import branch
from lib.raum_a import studiovorschau


def folie(lod):
    # Leicht ungleiche Wicklungen zeichnen die überlappenden Bahnen nach.
    ecken = [(-.535, -.333), (-.505, -.363), (.505, -.363), (.535, -.333),
             (.535, .333), (.505, .363), (-.505, .363), (-.535, .333)]
    for i, z in enumerate((.20, .425, .65, .875) if lod == 0 else (.22, .62)):
        hoehe = .218 if lod == 0 else .36
        verts = [(x, y, z + dz + (.012 * (j % 3 - 1)))
                 for dz in (0, hoehe) for j, (x, y) in enumerate(ecken)]
        faces = [(j, (j + 1) % 8, (j + 1) % 8 + 8, j + 8) for j in range(8)]
        mat = glass(mesh("Wickelfolie", verts, faces, "glas"))
        mat.data.materials[0].node_tree.nodes.get("Principled BSDF").inputs["Roughness"].default_value = .31


def palette(lod):
    b = partial(panel, lod)
    for y in (-.345, 0, .345):
        b("Bodenkufe", (0, y, .011), (1.2, .110, .022), "holz")
    for x in (-.545, 0, .545):
        for y in (-.345, 0, .345):
            b("Klotz", (x, y, .066), (.110, .110, .088), "holz")
        b("Querbrett", (x, 0, .119), (.110, .8, .018), "holz")
    for y in (-.346, -.176, 0, .176, .346):
        b("Deckbrett", (0, y, .139), (1.2, .108, .022), "holz")


def ladung(lod):
    b = partial(panel, lod)
    for z, spalten in ((.307, 2), (.625, 3), (.942, 2)):
        for y in (-.177, .177):
            for i in range(spalten):
                w = 1.052 / spalten
                x = (i - (spalten - 1) / 2) * w
                b("Versandkarton", (x, y, z), (w - .007, .345, .315), "karton")
                if lod == 0:
                    b("Packband", (x, y, z + .157), (.041, .343, .002), "holz", 0)
                    b("Packband", (x, y - .173, z + .126), (.041, .002, .062), "holz", 0)
    if lod < 2:
        folie(lod)


def build():
    branch("pallet", palette)
    branch("load", ladung)


def preview(engine):
    studiovorschau("pallet_boxes", engine, 1.24)
