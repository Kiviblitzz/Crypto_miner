from math import cos, sin, tau

from lib import cylinder, empty, mesh, ring
from lib.neu_hardware import BLACK, bezel, block, card_base, cut_plate, levels, prism


def detail(lod):
    card_base(lod, .270, fingers=10)
    cut_plate("Druckkanal", (-.041, 0, .023), (.176, .098, .030), .011, "blech_schwarz")
    bezel("Einlaufhaube", (.090, 0, .024), .090, .105, .034, .027, BLACK, (20, 12, 8)[lod])
    ring("Einlauftrichter", (.090, 0, .037), .039, .033, .004, "zink", (20, 12, 8)[lod])
    spin = empty("spin_f0", (.090, 0, .027))
    cylinder("Radiallüfternabe", (0, 0, 0), .014, .016, "kunststoff_grau", (20, 12, 8)[lod]).parent = spin
    if lod < 2:
        verts, faces = [], []
        count = (19, 10)[lod]
        for i in range(count):
            a = tau*i/count
            start = len(verts)
            for z in (-.005, .006):
                for r, da in ((.015, 0), (.032, .24), (.032, .30), (.015, .10)):
                    verts.append((r*cos(a+da), r*sin(a+da), z))
            faces.extend(tuple(start+j for j in f) for f in
                         [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
        mesh("Radialschaufeln", verts, faces, "kunststoff_grau").parent = spin
        prism("Luftleitkeil", (0, 0, .038), [(-.122, -.042), (-.087, -.042), (.038, .024),
              (.035, .034), (.010, .030), (-.122, -.028)], .0018, "lack_rot")
        if lod == 0:
            for i in range(8):
                block("Kühlfinne", (-.109+i*.017, -.049, .020), (.002, .003, .014), "alu")
            for y in (-.034, .034):
                block("Vernickelte Heatpipe", (-.040, y*1.45, .013), (.157, .005, .004), "kupfer")


def build():
    levels("gpu_blower", (.002, 0, .003), detail)
