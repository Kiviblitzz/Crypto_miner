"""Verfilzte Staubflocken mit ineinander verhakten Wollbüscheln und Haaren."""
from math import cos, hypot, sin, tau
from random import Random
from lib.geometry import mesh
from lib.neu_wohnen import levels, studio


def flock(stage, at, radius, height, phase):
    sides = (9, 7, 5)[stage.lod]
    verts = []
    for row, (spread, z) in enumerate(((.70, 0), (1, .22), (.64, .70), (.21, 1))):
        for j in range(sides):
            a = tau*j/sides
            r = radius*spread*(1+.23*sin(3*a+phase)+.17*cos(5*a+row))
            verts.append((r*cos(a), r*.78*sin(a), height*z*(1+.14*cos(3*a+phase))))
    faces = [(row*sides+j, row*sides+(j+1)%sides, (row+1)*sides+(j+1)%sides, (row+1)*sides+j)
           for row in range(3) for j in range(sides)]
    faces.append(tuple(range(3*sides, 4*sides)))
    mesh("Wollbüschel", verts, faces, "stoff", at, smooth=True)


def fibre(name, points, width, finish):
    """Einzelne, an den Enden auslaufende Fasern im bodennahen Flor."""
    verts, faces = [], []
    for i, (x, y, z) in enumerate(points):
        ahead = points[min(i+1, len(points)-1)]
        behind = points[max(0, i-1)]
        dx, dy = ahead[0]-behind[0], ahead[1]-behind[1]
        half = width*(.22+.78*sin(i*tau/(2*(len(points)-1)))) / hypot(dx, dy)
        verts.extend(((x-dy*half, y+dx*half, z), (x+dy*half, y-dx*half, z+.0002)))
        if i:
            k = 2*i
            faces.append((k-2, k-1, k+1, k))
    mesh(name, verts, faces, finish, smooth=True)


def detail(stage):
    for k, (x, y, rx, ry) in enumerate(((-.157, -.083, .076, .059), (.108, .065, .079, .049), (.067, -.084, .055, .048))):
        rng = Random(513+k)
        count = (7, 5, 2)[stage.lod]
        for j in range(count):
            angle = j*2.400+k
            dist = (j/count)**.60
            flock(stage, (x+rx*.80*dist*cos(angle), y+ry*.80*dist*sin(angle), 0),
                  rx*(.30-.12*dist), .014*(1-.63*dist), angle)
        for i in range((38, 17, 4)[stage.lod]):
            a = rng.uniform(0, tau)
            dist = rng.random()**.65
            cx, cy = x+rx*.77*dist*cos(a), y+ry*.75*dist*sin(a)
            phi = rng.uniform(0, tau)
            pts = []
            for j in range((7, 5, 3)[stage.lod]):
                t = j/((7, 5, 3)[stage.lod]-1)
                u = .018*cos(phi+5.4*t)+.019*(t-.5)
                v = .012*sin(phi+5.4*t)
                z = .002+(.017-.008*dist)*sin(t*tau/2)+.003*(1+sin(a+t*7))
                pts.append((cx+u*cos(a)-v*sin(a), cy+u*sin(a)+v*cos(a), z))
            fibre("Filzschlinge", pts, .0010 if stage.lod < 2 else .0022, "stoff")
        for i in range((18, 10, 3)[stage.lod]):
            a = rng.uniform(0, tau)
            dx, dy = cos(a), sin(a)
            scale = rng.uniform(.28, 1)
            pts = []
            for j in range((6, 4, 3)[stage.lod]):
                t = j/((6, 4, 3)[stage.lod]-1)
                r = scale*.36+.83*t
                bend = .008*sin(8*t+i)
                z = .0014+.016*(1-t)+.003*sin(4*t+i)*(1-t)
                pts.append((x+rx*r*dx-dy*bend, y+ry*r*dy+dx*bend, z))
            fibre("Gekräuselte Faser", pts, .0006 if i%4 else .0010, "stoff_beige" if i%5 == 0 else "stoff")


def build():
    levels("dust_bunny", detail, (-.143, -.073, 0))


def preview(engine):
    studio("dust_bunny", engine, (-.72, -1, .86))
