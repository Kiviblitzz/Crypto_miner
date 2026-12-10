"""Deckenventilator. Im GLB dreht sich blades um seine lokale Y-Achse."""

from functools import partial
from math import cos, sin, tau

from lib import join, material, mesh
from lib.moebel_a import panel
from lib.moebel_b import levels, profile
from lib.raum_a import deckenvorschau


def detail(lod, stage):
    b = partial(panel, lod)
    n = (32, 18, 8)[lod]
    profile("Deckenrosette", (0, 0, .292), [(.033, 0), (.073, .027), (.077, .035),
                                           (.077, .057), (.073, .062)], "blech_schwarz", n)
    profile("Abhängung", (0, 0, .183), [(.026, 0), (.013, .019), (.013, .111)], "stahl", n)
    profile("Motorgehäuse", (0, 0, .073), [(.099, 0), (.131, .019), (.150, .043),
                                            (.150, .090), (.137, .111), (.070, .123)], "blech_schwarz", n)
    profile("Opalglas", (0, 0, 0), [(.049, 0), (.093, .015), (.106, .039),
                                    (.106, .066), (.102, .077)], "figur_streifen", n)
    if lod < 2:
        profile("Einfassung", (0, 0, .064), [(.107, 0), (.111, .004), (.111, .014),
                                             (.100, .018)], "stahl", n)
        b("Schalter", (.110, 0, .082), (.014, .014, .018), "kunststoff_grau", .002)

    outline = [(.119, -.027), (.201, -.070), (.483, -.083), (.572, -.070),
               (.600, -.045), (.594, .026), (.556, .054), (.294, .064), (.119, .034)]
    if lod == 2:
        outline = [outline[i] for i in (0, 2, 4, 6, 8)]
    verts, faces = [], []
    for arm in range(4):
        a = arm * tau/4
        start, count = len(verts), len(outline)
        for oben in (0, 1):
            for r, t in outline:
                # Der leichte Anstellwinkel bleibt in allen Stufen erhalten.
                verts.append((r*cos(a) - t*sin(a), r*sin(a) + t*cos(a), t*.15 + oben*.012))
        faces.extend([tuple(start+i for i in reversed(range(count))),
                      tuple(start+count+i for i in range(count))])
        for i in range(count):
            j = (i+1) % count
            faces.append((start+i, start+j, start+j+count, start+i+count))
    suffix = f"_lod{lod}" if lod else ""
    rotor = mesh("blades" + suffix, verts, faces, "holz", (0, 0, .131))
    if lod == 0:
        arme = []
        for arm in range(4):
            winkel = arm*tau/4
            obj = b("Flügelarm", (.15*cos(winkel), .15*sin(winkel), .148),
                    (.099, .038, .017), "stahl", .004)
            obj.rotation_euler.z = winkel
            arme.append(obj)
        join([rotor, *arme])
    rotor.parent = stage


def build():
    mat = material("figur_streifen")
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Metallic"].default_value = 0
    shader.inputs["Emission Color"].default_value = (1, .77, .52, 1)
    shader.inputs["Emission Strength"].default_value = .7
    levels("ceiling_fan", detail)


def preview(engine):
    deckenvorschau("ceiling_fan", engine, -.63, kippen=True)
