from math import ceil, cos, floor, pi, sin, tau

from lib import cylinder, empty, lathe, mesh, tube
from lib.neu_hardware import BLACK, FRONT, block, levels


def print_strip(name, angle, z, width, height, mat, sides, tilt=0):
    # Druck folgt dem Dosenmantel auch bei flachem Blickwinkel.
    verts = []
    step = tau/sides
    start, end = angle-width/2, angle+width/2
    angles = [start]+[i*step for i in range(floor(start/step)+1, ceil(end/step))]+[end]
    for a in angles:
        t = (a-start)/width
        radius = .03262*cos(pi/sides)/cos((a%step)-pi/sides)
        for dz in (0, height):
            verts.append((radius*sin(a), -radius*cos(a), z+dz+tilt*t))
    mesh(name, verts, [(i, i+2, i+3, i+1) for i in range(0, len(verts)-2, 2)], mat)


def detail(lod):
    n = (40, 24, 8)[lod]
    outline = [(.026, 0), (.031, .0008), (.0327, .003), (.0325, .006), (.0319, .009),
             (.0319, .155), (.0315, .162), (.028, .170), (.020, .177), (.016, .179)]
    lathe("Gezogene Dose", (0, 0, 0), outline if lod < 2 else
          [(.030, 0), (.0327, .004), (.032, .155), (.020, .176), (.016, .179)], "alu", n)
    lathe("Bedruckte Banderole", (0, 0, 0), [(.03255, .011), (.03255, .155), (.032, .155),
          (.032, .011)], "papier", n, hollow=True)
    for z, h, mat in ((.012, .025, "lack_blau"), (.038, .004, "lack_orange"), (.144, .010, "lack_blau")):
        lathe("Farbbahn", (0, 0, z), [(.03264, 0), (.03264, h), (.03245, h), (.03245, 0)],
              mat, n, hollow=True)
    lathe("Ventilteller", (0, 0, .177), [(.017, 0), (.020, .002), (.020, .006),
          (.017, .007), (.014, .005), (.008, .006)], "edelstahl", n)
    verts, faces = [], []
    segments = (24, 16, 8)[lod]
    for width, length, y, z, slope in ((.012, .013, 0, .181, 0), (.016, .017, 0, .187, 0),
            (.017, .018, .001, .207, 0), (.014, .017, .002, .215, -.004), (.011, .013, .003, .216, -.004)):
        for i in range(segments):
            a = tau*i/segments
            verts.append((width*cos(a), y+length*sin(a), z+slope*sin(a)))
    for row in range(4):
        for i in range(segments):
            j = (i+1)%segments
            faces.append((row*segments+i, row*segments+j, (row+1)*segments+j, (row+1)*segments+i))
    faces.extend((tuple(reversed(range(segments))), tuple(range(4*segments, 5*segments))))
    mesh("Ventilbetätiger", verts, faces, "kunststoff_blau", smooth=True)
    if lod == 0:
        trigger = empty("trigger", (0, -.013, .200))
        block("Abzug", (0, -.007, -.007), (.019, .012, .026), "kunststoff_rot", .002).parent = trigger
    else:
        block("Hebel", (0, -.020, .193), (.019, .012, .026), "kunststoff_rot")
    cylinder("Ventildüse", (0, -.019, .211), .0056, .010, BLACK, (16, 10, 6)[lod], FRONT)
    tube("Kapillarröhrchen", [(0, -.024, .211), (0, -.066, .211), (0, -.132, .213)],
         .00125, "kunststoff_rot", (10, 6, 4)[lod])
    if lod < 2:
        print_strip("Schrägbalken", 0, .074, 2.4, .016, "lack_blau", n, .035)
        print_strip("Oranger Keil", -.18, .066, 2.1, .005, "lack_orange", n, .031)
        letters = ("010111110", "101010101", "111010110", "101010101", "101111101")
        for row, line in enumerate(letters):
            for col, pixel in enumerate(line):
                if pixel == "1":
                    print_strip("AIR", -.88+.085*col+.055*(col//3), .140-.0026*row, .086, .00265, BLACK, n)
        if lod == 0:
            for i in range(12):
                print_strip("Strichcode", 1.94+i*.038, .051, .014+(i%3)*.005, .023, BLACK, n)
            for i, w in enumerate((.82, 1.08, .96)):
                print_strip("Druckzeile", -.36, .062-i*.004, w, .0013, "lack_grau", n)
            for i in range(3):
                y = .001+i*.003
                block("Griffprofil", (0, y, .2169-.29*(y-.003)), (.018, .0012, .001), "kunststoff_blau")


def build():
    levels("air_can", (0, 0, 0), detail)
