"""Verdunstungsgerät mit benetzter Zellulosepackung und Wasserwanne."""
from lib import build_levels, cylinder, mesh
from lib.neu_technik import FRONT, casing, collar, guard, panel, rotor, shroud
from math import cos, sin, tau


def pad(at, width, height, lod):
    cols, rows = (9, 18) if lod == 0 else (4, 8)
    verts, faces = [], []
    for j in range(rows):
        for i in range(cols):
            k = len(verts)
            u = (i+.5+.22*(j%2)-cols/2)*width/(cols+.25)
            v = (j+.5-rows/2)*height/rows
            for scale, depth in ((1.02, 0), (.66, .011)):
                for q in range(6):
                    a = tau*q/6
                    verts.append((depth, u+.52*width/cols*scale*cos(a),
                                  v+.57*height/rows*scale*sin(a)))
            for q in range(6):
                t = (q+1)%6
                faces.append((k+q, k+q+6, k+t+6, k+t))
    return mesh("Zellulosewaben", verts, faces, "karton", at)


def detail(lod):
    for x in (-.533, .533):
        panel("Kufe", (x, 0, .045), (.191, .857, .090), "gusseisen")
    casing("Sumpfwanne", (0, 0, 0), [(.08, 1.31, .84, .06), (.260, 1.46, .95, .07),
           (.379, 1.47, .97, .07)], "lack_blau", (3, 2, 1)[lod])
    casing("Verteilhaube", (0, 0, 0), [(1.712, 1.47, .97, .060), (1.864, 1.47, .97, .060),
           (1.900, 1.402, .903, .055)], "blech_weiss", (3, 2, 1)[lod])
    for s in (-1, 1):
        for y in (-.43, .43):
            panel("Eckholm", (s*.684, y, 1.046), (.091, .078, 1.34), "lack_grau")
        panel("Filtermedium", (s*.676, 0, 1.043), (.074, .813, 1.351), "holz_dunkel")
        if lod < 2:
            plate = pad((s*.715, 0, 1.043), .77, 1.303, lod)
            if s > 0:
                plate.rotation_euler.z = 3.141593
            for z in (.49, 1.59):
                panel("Sicherungsband", (s*.722, 0, z), (.009, .790, .026), "zink")
    panel("Hintere Matte", (0, .428, 1.045), (1.30, .078, 1.34), "holz_dunkel")
    for x in (-.621, .621):
        panel("Ausblaswange", (x, -.418, 1.046), (.224, .090, 1.34), "blech_weiss")
    for z in (.450, 1.646):
        panel("Querblende", (0, -.418, z), (1.18, .090, .165), "blech_weiss")
    collar("Ausblasring", (0, -.413, 1.056), .550, .469, .106, "lack_grau", (40, 20, 10)[lod], FRONT)
    shroud("Düsenblech", (0, -.441, 1.056), 1.14, 1.18, .508, (32, 16, 8)[lod], "lack_grau", FRONT)
    rotor("blades", (0, -.397, 1.056), FRONT, .461, 7, lod, "kunststoff_schwarz")
    if lod < 2:
        guard("Luftschutz", (0, -.455, 1.056), FRONT, .467, lod, rings=5)
        for z in (.199, .247, .294):
            panel("Füllstandsmarke", (.53, -.466, z), (.064, .008, .008), "kunststoff_weiss")
        cylinder("Entleerstopfen", (-.52, -.469, .278), .026, .028, "messing", 12, FRONT)


def build():
    build_levels("cooler_evap", detail)
