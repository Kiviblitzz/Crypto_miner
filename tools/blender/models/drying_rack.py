"""Flügelständer mit Gelenken, parallel gespannten Leinen und zwei Frottiertüchern."""
from math import asin, sin
from lib.materials import material
from lib.neu_wohnen import levels, lined_sheet, studio


def towel(stage, x, y, width, length, mat):
    cols = (16, 8, 4)[stage.lod]
    verts, faces = [], []
    for i in range(cols+1):
        t = i/cols
        wave = .006*sin(23*t)
        for dy, dz in ((-.019, -length), (-.016, -length+.024), (-.009, -.071), (-.006, -.007),
                      (0, 0), (.007, -.009), (.017, -length*.69)):
            verts.append((x+(t-.5)*width, y+dy+wave*min(1, -dz*9), .825+dz+.004*sin(12*t)*min(1, -dz*8)))
        if i:
            k = (i-1)*7
            faces.extend((k+j, k+j+7, k+j+8, k+j+1) for j in range(6))
    cloth = lined_sheet("Frotteetuch", verts, faces, mat, .0015, smooth=True)
    cloth.data.materials.append(material("stoff_beige"))
    for f in cloth.data.polygons:
        f.material_index = int(f.index%6 == 0)


def detail(stage):
    for y in (-.266, .266):
        stage.pipe("Flügelrahmen", [(-.892, y, .942), (-.44, y, .819), (.44, y, .819), (.892, y, .942)], .009, "alu")
        for sign in (-1, 1):
            stage.rod("Scherenbein", (sign*.58, y*.85, .023), (-sign*.416, y*.85, .814), .011, "blech_weiss")
            stage.box("Kufenfuß", (sign*.58, y*.85, .014), (.056, .035, .028), "kunststoff_blau", .005)
        stage.disc("Gelenkniet", (0, y*.85, .483), .018, .034, "zink", (0, 1, 0), sides=(16, 8, 4)[stage.lod])
    for sign in (-1, 1):
        n = (8, 5, 3)[stage.lod]
        for j in range(n):
            t = j/(n-1)
            x = sign*(.441+.452*t)
            z = .819+.123*t
            stage.rod("Flügelsprosse", (x, -.266, z), (x, .266, z), .007 if j == n-1 else .003, "alu", sides=(8, 6, 4)[stage.lod])
        stage.rod("Fußquerrohr", (sign*.58, -.226, .022), (sign*.58, .226, .022), .010, "blech_weiss")
    for i in range(7 if stage.lod<2 else 4):
        y = -.189+.063*i if stage.lod<2 else (-.189, -.063, .063, .189)[i]
        stage.rod("Trockenleine", (-.444, y, .819), (.444, y, .819), .003, "kunststoff_weiss", sides=4)
    towel(stage, -.214, -.063, .348, .372, "stoff_blau")
    towel(stage, .245, .063, .244, .247, "stoff_rot")
    if stage.lod<2:
        for x, y in ((-.341, -.063), (-.081, -.063), (.164, .063), (.323, .063)):
            stage.box("Holzklammer", (x, y, .828), (.011, .028, .034), "holz_hell", .002)


def build():
    levels("drying_rack", detail, (-.6655, -.266, .8815), (0, 2*asin(.791856408), 0))


def preview(engine):
    studio("drying_rack", engine, (-1, -1.8, .72))
