"""Birkenbett mit lose zurückgeschlagener Steppdecke."""
from math import cos, exp, sin
from lib.geometry import mesh
from lib.materials import material
from lib.neu_wohnen import levels


def detail(stage):
    for x in (-.94, .94):
        for y in (-.414, .414):
            stage.box("Birkenstollen", (x, y, .13), (.076, .078, .26), "holz_hell", .006)
    for y in (-.454, .454):
        stage.box("Bettseite", (0, y, .226), (1.93, .042, .154), "holz_hell", .005)
    stage.box("Kopfhaupt", (-.975, 0, .331), (.05, .95, .338), "holz_hell", .012)
    stage.box("Fußhaupt", (.98, 0, .213), (.04, .95, .18), "holz_hell", .009)
    stage.pad("Federkern", (.012, 0, .336), (1.895, .899, .171), "stoff", .21)
    stage.pad("Kopfkissen", (-.706, .018, .449), (.442, .648, .095), "stoff_beige", .45, .012).rotation_euler.z = -.065
    nx, ny = ((22, 16), (12, 8), (5, 4))[stage.lod]
    verts, faces = [], []
    for j in range(ny+1):
        v = j/ny
        for i in range(nx+1):
            u = i/nx
            x = -.48 + 1.425*u + .081*cos(5*v+.4)*(1-u) - .016*u**7*sin(6*v)
            # Stützreihen außerhalb der Matratze bilden den herunterhängenden Saum.
            span = max(0, min(1, (j-1)/(ny-2)))
            y = -.451+.902*span
            if j in (0, ny):
                y = (-1 if j == 0 else 1)*(.465+.006*cos(14*u))
            ridge = .032*exp(-((u-.11-.04*sin(5*v))/.073)**2)
            z = .448+ridge+.012*sin(23*v+4*sin(7*u))+.009*cos(16*u+9*v)
            if j in (0, ny):
                z -= .095+.022*sin(u*13+2*v)+.012*cos(u*21)
            verts.append((x, y, z))
            if i and j:
                a = len(verts)-nx-3
                faces.append((a, a+1, a+nx+2, a+nx+1))
    # Geschlossene Saumnaht ringsum; auch vom Fußende ist der Bezug gefüllt.
    border = list(range(nx+1)) + [j*(nx+1)+nx for j in range(1, ny+1)]
    border += [ny*(nx+1)+i for i in reversed(range(nx))] + [j*(nx+1) for j in range(ny-1, 0, -1)]
    start = len(verts)
    for i in border:
        x, y, z = verts[i]
        verts.append((x*.999, y*.998, z-.008))
    for j, i in enumerate(border):
        k = (j+1)%len(border)
        faces.append((border[k], i, start+j, start+k))
    quilt = mesh("Steppdecke", verts, faces, "stoff_blau", smooth=True)
    quilt.data.materials.append(material("stoff_beige"))
    for f in quilt.data.polygons:
        f.material_index = int(f.index < nx*ny and f.index%nx == max(0, nx//7-1))
    if not stage.lod:
        for x in (-.89, .90):
            for y in (-.475, .475):
                stage.disc("Exzenter", (x, y, .225), .007, .0008, "zink", (0, 1, 0), 12)


def build():
    levels("bed", detail, (-.941, -.42, .129))
