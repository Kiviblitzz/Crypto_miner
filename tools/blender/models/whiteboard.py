"""Whiteboard mit skizziertem Grundriss und Luftwegen."""

from functools import partial

import bpy
from mathutils import Vector

from lib import build_levels, cylinder, mesh
from lib.ausstattung_c import vorderansicht
from lib.moebel_a import panel


PLAN = (
    ((-.70, .83), (.15, .83), (.15, .26), (-.70, .26), (-.70, .83)),
    ((-.70, .56), (-.48, .56), (-.48, .83)), ((-.15, .26), (-.15, .44), (.15, .44)),
    ((-.61, .69), (-.56, .73), (-.56, .64)), ((-.60, .64), (-.52, .64)),
    ((-.35, .69), (-.31, .73), (-.27, .71), (-.27, .68), (-.36, .60), (-.26, .60)),
    ((-.39, .38), (-.35, .41), (-.30, .40), (-.34, .37), (-.30, .35), (-.32, .32), (-.38, .32)),
)
LUFT = (
    ((-.63, .42), (-.55, .42), (-.55, .57), (-.39, .57)),
    ((-.44, .605), (-.39, .57), (-.44, .535)),
    ((-.25, .53), (.04, .53)), ((-.012, .561), (.04, .53), (-.01, .496)),
    ((.43, .30), (.51, .47), (.59, .43), (.72, .66)), ((.65, .63), (.72, .66), (.73, .585)),
)
NOTIZ = (
    ((.37, .82), (.50, .81), (.61, .824), (.74, .82)),
    ((.38, .765), (.50, .767), (.57, .756)),
    ((.36, .25), (.36, .70)), ((.36, .25), (.76, .25)),
    ((.41, .34), (.54, .34), (.54, .385), (.65, .385)),
    ((-.07, .76), (.08, .76), (.08, .62), (-.07, .62), (-.07, .76)),
)


def striche(name, wege, farbe, dicke):
    punkte, flaechen = [], []
    for weg in wege:
        for a, b in zip(weg, weg[1:]):
            a, b = Vector(a), Vector(b)
            dx, dz = (b-a).normalized()
            quer = Vector((-dz, dx)) * dicke/2
            i = len(punkte)
            punkte.extend((x, -.054, z) for x, z in (a-quer, b-quer, b+quer, a+quer))
            flaechen.append((i, i+1, i+2, i+3))
    mesh(name, punkte, flaechen, farbe)


def detail(lod):
    b = partial(panel, lod)
    b("Schreibfläche", (0, -.040, .511), (1.768, .026, .964), "kunststoff_weiss", .003)
    for z in (.023, .989):
        b("Aluminiumprofil", (0, -.037, z), (1.8, .043, .022), "alu", .003)
    for x in (-.889, .889):
        b("Aluminiumprofil", (x, -.037, .506), (.022, .043, .944), "alu", .003)
        for z in (.023, .989) if lod == 0 else ():
            b("Eckkappe", (x, -.036, z), (.022, .047, .022), "kunststoff_grau", .002)
    for x in (-.64, .64):
        b("Wandhalter", (x, .028, .951), (.075, .057, .065), "stahl", .002)
        if lod < 2:
            b("Unterer Abstandhalter", (x, .018, .075), (.064, .052, .063), "stahl", .002)
    b("Stiftablage", (0, -.077, .008), (.56, .091, .016), "alu", .003)
    b("Ablagekante", (0, -.119, .019), (.56, .007, .019), "alu", .002)
    b("Wischer", (.211, -.074, .031), (.093, .043, .031), "kunststoff_grau", .005)
    if lod < 2:
        for x, y, farbe in ((-.17, -.079, "pcb_gruen"), (-.025, -.094, "bildschirm")):
            cylinder("Stift", (x, y, .025), .008, .116, "kunststoff_weiss", (12, 8)[lod], (1, 0, 0))
            cylinder("Stiftkappe", (x+.055, y, .025), .009, .032, farbe, (12, 8)[lod], (1, 0, 0))
    striche("Raumplan", PLAN if lod < 2 else PLAN[:3], "blech_schwarz", .008)
    striche("Luftwege", LUFT if lod < 2 else LUFT[:4], "bildschirm", .009)
    if lod < 2:
        striche("Randnotizen", NOTIZ if lod == 0 else NOTIZ[:3], "kunststoff_grau", .006)


def build():
    build_levels("whiteboard", detail)
    # Vorderkante -0,1225 m, hinterer Wandhalter +0,0565 m.
    for obj in bpy.context.scene.objects:
        if obj.parent is None:
            for teil in obj.children:
                teil.location.y += .033


def preview(engine):
    vorderansicht("whiteboard", engine, (-.19, -1, .14), .86)
