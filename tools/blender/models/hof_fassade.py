"""Gründerzeithof mit verputztem Wohnflügel und später angebautem Treppenhaus."""

from math import cos, sin, tau

from lib.neu_kulisse import Baugruppe, preview_view, suffix

NAME = "hof_fassade"
ACHSEN = (-4.64, -2.35, -.05, 2.24)
SOHLEN = (1.45, 4.01, 6.60)
LICHT = {(0, 0): .62, (0, 1): .90, (0, 2): .72, (1, 2): .52}


def putz(b, left, right, low, high, color):
    x = (left+right)/2
    uv = [((px+6)/9.44, .45*(z-.905)/2.75) for px, z in
          ((left, low), (right, low), (right, high), (left, high))]
    b.pane(x, .575, low, right-left, high-low, color, uv if .905 <= low and high <= 3.655 else None)


def fenster(b, x, z, stock, i, lod):
    w, h = 1.15, 1.49
    face = [(x-w/2, z), (x+w/2, z), (x+w/2, z+h), (x-w/2, z+h)]
    # Außenputz und Holzstock begrenzen eine tatsächlich vertiefte Öffnung.
    for j in range(4):
        a, c = face[j], face[(j+1)%4]
        b.add([(a[0], .575, a[1]), (c[0], .575, c[1]), (c[0], .739, c[1]),
               (a[0], .739, a[1])], [(3, 2, 1, 0)], (0xA49883, 0xCDBFA9, 0xA89C89, 0xE2D6BF)[j])
    b.pane(x, .740, z, w, h, 0xD9D4BD)
    v = LICHT.get((stock, i))
    uv = [(.25+.5*v*k, .55) for k in (.42, .62, 1, .73)] if v else None
    b.pane(x, .733, z+.068, 1.02, 1.34,
           (0x4C6064, 0x526266, 0x786D5C, 0x647177)[(i+stock)%4], uv)
    b.pane(x-.092, .721, z+.061, .041, 1.37, 0xD2CAB8)
    if lod < 2:
        b.box((x, .536, z-.034), (1.32, .36, .068), 0xADAA9E)
        b.pane(x, .722, z+1.055, 1.05, .037, 0xC9C6B4)
        if (stock+i)%3 == 1:
            b.pane(x+.23, .727, z+.91, .42, .5, 0xA79E87)
        if lod == 0:
            b.pane(x, .350, z-.033, 1.32, .019, 0x898A83)
            b.pane(x+.25, .719, z+1.101, .51, .25, 0x8D9994)
    else:
        b.pane(x, .54, z-.052, 1.30, .055, 0xABA998)


def balkone(b, lod):
    for floor in (1, 2):
        x, z = 2.24, SOHLEN[floor]-.16
        b.box((x, .025, z), (1.85, 1.20, .14), 0xABA799)
        b.box((x, -.55, z+.96), (1.85, .054, .055), 0x4D615C)
        b.pane(x, -.528, z+.12, 1.77, .62, 0x778C81)
        for side in (-1, 1):
            if lod < 2:
                b.box((x+side*.895, .012, z+.96), (.048, 1.14, .053), 0x546962)
            else:
                y, end = -.545, .575
                b.add([(x+side*.895, py, h) for py,h in ((y,z+.93),(end,z+.93),
                       (end,z+.985),(y,z+.985))], [(0,1,2,3) if side > 0 else (3,2,1,0)], 0x546962)
        for j in range((9, 5, 3)[lod]):
            n = (8, 4, 2)[lod]
            b.box((x-.886+j*1.772/n, -.545, z+.475), (.029, .035, .82), 0x586B64)
        if lod == 0:
            for dx in (-.66, .66):
                b.pipe((x+dx,.565,z-.48), (x+dx,-.35,z-.062), .041,.041,6,0x777B70)
            b.box((x-.14, -.607, z+.77), (.89, .22, .17), 0xA46A51)
            for k in range(5):
                b.pipe((x-.48+k*.165, -.61, z+.85), (x-.52+k*.17, -.605, z+1+.045*cos(k)),
                       .082, .045, 7, (0x68805C, 0x587052)[k%2])


def ausstattung(b, lod):
    for x, color in ((3.77, 0x5D7663), (4.39, 0x677780), (5.01, 0x62625B)):
        rings = [[(x+u*w, -.16+v*d, z) for u, v in ((-1,-1), (1,-1), (1,1), (-1,1))]
                 for z, w, d in ((.14,.213,.205), (.91,.269,.254))]
        b.loft(rings, color, False)
        b.box((x, -.16, .927), (.563, .536, .065), 0x434B49)
        if lod < 2:
            for s in (-1, 1):
                b.pipe((x+s*.201, .006, .16), (x+s*.253, .006, .16), .086, .086, 8, 0x393D38)
            b.pane(x, -.418, .68, .156, .11, 0xCDC7AA)
    for a, end in (((3.17,.515,8.94),(3.17,.382,8.58)), ((3.17,.382,8.58),(3.17,.382,.83)),
                   ((3.17,.382,.83),(3.17,.274,.61)), ((3.17,.274,.61),(3.17,.274,.16))):
        b.pipe(a, end, .068, .068, (10, 7, 4)[lod], 0x808C89)
    if lod < 2:
        for z in (1.3, 3.5, 5.7, 7.95):
            b.pipe((3.17,.382,z),(3.17,.382,z+.046), .08, .08, 8, 0x586160)
    # Die Laternenscheibe nutzt den weißen Bereich der bestehenden Nachtmaske.
    b.box((-1.6,.46,2.77), (.26,.21,.38), 0x45473F)
    b.pane(-1.6,.35,2.594,.218,.326,0xC5AF81,[(.5,.9)]*4)
    b.box((-1.6,.432,2.946), (.33,.29,.048), 0x53544A)


def hof(lod):
    b = Baugruppe()
    b.box((0,0,.038), (12,2.6,.076), 0x8B8A7F)
    b.box((-1.28,1.05,4.51), (9.44,.5,8.98), 0xA99F90)
    b.box((4.72,.855,4.53), (2.56,.89,8.94), 0xBEAA96)
    for floor, (z, low, top) in enumerate(zip(SOHLEN, (.905,3.655,6.275), (3.655,6.275,8.92))):
        color = (0xC6B39C, 0xD1BEA5, 0xD8C6AF)[floor]
        putz(b,-6,3.44,low,z,color)
        putz(b,-6,3.44,z+1.49,top,color)
        left = -6
        for i, x in enumerate(ACHSEN):
            putz(b,left,x-.575,z,z+1.49,color)
            fenster(b,x,z,floor,i,lod)
            left = x+.575
        putz(b,left,3.44,z,z+1.49,color)
        b.pane(4.76,.403,z-.24,1.19,1.86,0x6C7976)
        b.pane(4.76,.40,z+.61,1.19,.065,0xBAB8AA)
        if lod < 2:
            b.box((-1.28,.552,top-.041), (9.44,.12,.082), 0xB9AA98)
            for dx in (-.39,0,.39):
                b.pane(4.76+dx,.396,z-.24,.034,1.85,0xC7BFB0)
    putz(b,-6,3.44,.076,.905,0xA79C8B)
    if lod < 2:
        for i in range(3):
            x = -3.74+3*i
            b.pane(x,.564,.25,.68,.32,0x6A6E63)
            for j in range(4):
                b.pane(x,.557,.273+j*.082,.64,.024,0xA59F8C)
    b.box((-1.28,.902,8.96), (9.44,.794,.08), 0x958F81)
    balkone(b,lod)
    ausstattung(b,lod)
    if lod < 2:
        # Spalier im schmalen Beet an der linken Brandwand.
        b.box((-5.38,-.13,.185), (.67,.49,.22), 0x9E8770)
        for s in (-1, 1):
            b.pipe((-5.38,-.13,.29),(-5.38+s*.19,-.12,2.03), .06,.019,7,0x7C7059)
        for j in range((13,6)[lod]):
            x, z = -5.38+.30*cos(j*2.39), 1.13+j*.088
            rings = [[(x+r*cos(a*tau/6),-.13+.56*r*sin(a*tau/6),z+h)
                      for a in range(6)] for h,r in ((-.23,.07),(.01,.30),(.24,.09))]
            b.loft(rings,(0x6C8059,0x77895C,0x516E52)[j%3])
    return b


def build():
    for lod in range(3):
        hof(lod).object(NAME+suffix(lod))


def preview(engine):
    preview_view(NAME, engine, (1.5,-19,6.3), (0,.25,4.45), 13.6, (960,720))
