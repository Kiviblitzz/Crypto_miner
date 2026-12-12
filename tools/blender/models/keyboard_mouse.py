from math import cos, sin, tau

from lib import cable, cylinder, mesh
from lib.neu_hardware import BLACK, block, cut_plate, levels


# Einstrich-Legenden in einem Raster von drei mal fünf Punkten.
GLYPHS = dict(zip("QWERTYUIOPASDFGHJKLZXCVBNM1234567890", [
    "135bd931 7e", "0c7e2", "20ce 68", "c01576 7e", "02 1d", "07 27d", "09db2", "02 1d ce",
    "135bd931", "c01576", "c315e 68", "2136badc", "c015bdc", "c02 68", "2139deb7",
    "0c 2e 68", "2bd9", "0c 26e", "0ce", "02ce", "0e 2c", "2139de", "0d2",
    "c015768bdc", "c0e2", "c072e", "31d ce", "0158ce", "025785edc", "068 2e", "2068bdc",
    "2169db876", "02d", "135768bd97631", "eb51368", "135bd931",
]))


def key(x, y, z, w, mat, symbol):
    bottom = [(-w/2, -.008), (w/2, -.008), (w/2, .008), (-w/2, .008)]
    verts = [(a, b, 0) for a, b in bottom]+[(a*.81, b*.75+.0008, .009) for a, b in bottom]
    mesh("Tastenkappe", verts, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], mat, (x, y, z))
    for stroke in GLYPHS.get(symbol, "").split():
        for a, b in zip(stroke, stroke[1:]):
            a, b = int(a, 16), int(b, 16)
            x1, y1, x2, y2 = a%3*.0013, -(a//3)*.0009, b%3*.0013, -(b//3)*.0009
            dx, dy = x2-x1, y2-y1
            length = (dx*dx+dy*dy)**.5
            if length:
                u, v = -dy*.00026/length, dx*.00026/length
                mesh("Tampondruck", [(x1-u, y1-v, 0), (x2-u, y2-v, 0), (x2+u, y2+v, 0), (x1+u, y1+v, 0)],
                     [(0, 1, 2, 3)], "papier", (x-w*.25, y+.003, z+.00908))


def detail(lod):
    cut_plate("Tastaturwanne", (-.103, 0, .011), (.440, .146, .022), .009, "kunststoff_grau")
    cut_plate("Schalterplatte", (-.103, .001, .022), (.429, .133, .003), .005, BLACK)
    rows = (("            ", [1]*12), ("1234567890   ", [1]*12+[2]),
            (" QWERTYUIOP  ", [1.4]+[1]*11+[1.6]), (" ASDFGHJKL  ", [1.65]+[1]*10+[2.35]),
            (" ZXCVBNM    ", [2]+[1]*10+[2]), ("      ", [1.5, 1.3, 1.3, 6.4, 1.7, 1.8]))
    for r, (letters, widths) in enumerate(rows):
        y = .055-r*.021
        z = .0235
        x = -.313
        if lod < 2:
            for i, (symbol, w) in enumerate(zip(letters, widths)):
                pitch = w*.019
                key(x+pitch/2, y, z, pitch-.0023, "kunststoff_grau" if r == 0 or w > 1.3 else BLACK, symbol if lod == 0 else '')
                x += pitch+(.013 if r == 0 and i in (0, 4, 8) else 0)
            for i in range(4):
                key(.039+i*.018, y, z, .0156, BLACK, str((i+1+3*r)%10) if lod == 0 and r in (2, 3, 4) else "")
            if r in (1, 2, 5):
                for i in range(3):
                    key(-.023+i*.017, y, z, .0148, "kunststoff_grau", "")
        else:
            for cx, width in ((-.183, .262), (-.007, .043), (.065, .067)):
                block("Tastenfeld", (cx, y, z+.0045), (width, .015, .009), BLACK)
    cut_plate("Mausmatte", (.224, 0, .002), (.198, .166, .004), .008, "stoff_blau")
    verts, faces = [], []
    n = (24, 16, 8)[lod]
    for width, length, shift, z in ((.026, .047, 0, .004), (.033, .055, 0, .014),
                                 (.032, .052, -.001, .028), (.024, .037, -.008, .042), (.009, .015, -.012, .0515)):
        for i in range(n):
            a = tau*i/n
            verts.append((.223+width*cos(a)*(1-.13*sin(a)), shift+length*sin(a), z))
    for j in range(4):
        for i in range(n):
            k = (i+1)%n
            faces.append((j*n+i, j*n+k, (j+1)*n+k, (j+1)*n+i))
    faces.extend((tuple(reversed(range(n))), tuple(range(4*n, 5*n))))
    mesh("Mausschale", verts, faces, BLACK, smooth=True)
    cylinder("Mausrad", (.223, .018, .048), .008, .008, "gummi", (18, 12, 8)[lod], (1, 0, 0))
    if lod < 2:
        cable("Tastentrennfuge", [(.223, .048, .025), (.223, .039, .034), (.223, .023, .041)],
              .00075, "kunststoff_grau", bend=.001, sides=5)
        cable("Mausleitung", [(.223, .052, .016), (.223, .072, .006), (.211, .089, .003),
              (.184, .089, .003), (.145, .076, .003), (.121, .079, .003)], .00125, "gummi", bend=.007, sides=6)


def build():
    levels("keyboard_mouse", (-.103, 0, .011), detail)
