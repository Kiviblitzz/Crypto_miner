"""Drei eigene Siebdruckmotive: Abendzug, Mondphasen und Plattenteller."""
from math import cos, sin, tau
from lib.geometry import mesh
from lib.neu_wohnen import levels, studio


class Print:
    def __init__(self):
        self.verts, self.faces, self.inks = [], [], []

    def shape(self, y, points, ink):
        area = sum(x*w-u*z for (x, z), (u, w) in zip(points, points[1:]+points[:1]))
        start = len(self.verts)
        self.verts.extend((x, y, z) for x, z in points)
        order = tuple(range(start, len(self.verts)))
        self.faces.append(order if area > 0 else order[::-1])
        self.inks.append(ink)

    def rect(self, y, x, z, w, h, ink):
        self.shape(y, [(x, z), (x+w, z), (x+w, z+h), (x, z+h)], ink)

    def disc(self, y, x, z, r, n, ink):
        self.shape(y, [(x+r*cos(tau*i/n), z+r*sin(tau*i/n)) for i in range(n)], ink)


def detail(stage):
    ink, cream, rust, teal = 0x26373C, 0xEEE2C8, 0xC56C4E, 0x557F85
    for k in range(3):
        p = Print()
        n = (36, 20, 10)[stage.lod]
        p.rect(.014, -.25, 0, .5, .7, ink)
        for x, z, w, h in ((-.25, 0, .5, .018), (-.25, .682, .5, .018), (-.25, .018, .018, .664), (.232, .018, .018, .664)):
            p.rect(-.014, x, z, w, h, 0x544336)
            if w > h:
                for yy, zz in ((.014, z), (-.014, z+h)):
                    points = [(x, yy, zz), (x+w, yy, zz), (x+w, -yy, zz), (x, -yy, zz)]
                    p.faces.append(tuple(range(len(p.verts), len(p.verts)+4)))
                    p.verts.extend(points)
                    p.inks.append(0x725947)
            else:
                edge = x if x<0 else x+w
                p.faces.append(tuple(range(len(p.verts), len(p.verts)+4)))
                p.verts.extend([(edge, .014, z), (edge, -.014, z), (edge, -.014, z+h), (edge, .014, z+h)])
                p.inks.append(0x725947)
        p.rect(-.006, -.233, .017, .466, .666, cream)
        p.rect(-.007, -.191, .094, .382, .51, (teal, ink, rust)[k])
        if k == 0:
            p.disc(-.0075, .082, .496, .065, n, 0xEAC181)
            p.shape(-.008, [(-.191, .253), (-.191, .372), (-.102, .473), (-.045, .401), (.021, .455), (.191, .322), (.191, .253)], 0x809291)
            p.shape(-.0085, [(-.191, .094), (-.191, .301), (-.07, .364), (.026, .319), (.122, .394), (.191, .356), (.191, .094)], ink)
            p.shape(-.009, [(-.191, .172), (.191, .322), (.191, .335), (-.191, .193)], cream)
            for i in range((5, 4, 3)[stage.lod]):
                x = -.177+i*.069
                p.rect(-.0094, x, .218+i*.027, .060, .024, rust)
                p.rect(-.0098, x+.004, .228+i*.027, .050, .009, cream)
        elif k == 1:
            for i in range(8):
                x = (i%2-.5)*.167
                z = .164+(i//2)*.116
                p.disc(-.008, x, z, .044, n, cream)
                scale = cos((i+.5)*tau/8)
                pts = [(x+.043*cos(tau*j/n), z+.043*sin(tau*j/n)) for j in range(n//2+1)]
                pts += [(x+.043*cos(tau*j/n), z+.043*scale*sin(tau*j/n)) for j in reversed(range(n//2+1))]
                p.shape(-.0086, pts, teal)
        else:
            p.rect(-.0076, -.157, .19, .314, .294, cream)
            p.disc(-.008, -.019, .341, .118, n, ink)
            for r, color in ((.089, 0x526160), (.083, ink), (.045, rust), (.009, cream)):
                p.disc(-.009-(.10-r)*.008, -.019, .341, r, n, color)
            p.shape(-.011, [(.110, .442), (.12, .439), (.098, .307), (.054, .266), (.049, .274), (.088, .315)], teal)
        for j in range((5, 3, 1)[stage.lod]):
            p.rect(-.009, -.19+.019*j, .055, .013, .011, (rust, teal, ink)[j%3])
        obj = mesh("poster_"+"abc"[k]+stage.suffix, p.verts, p.faces, "papier", ((k-1)*.59, 0, 0))
        color = obj.data.color_attributes.new(name="Druckfarbe", type="BYTE_COLOR", domain="CORNER")
        for face, tint in zip(obj.data.polygons, p.inks):
            rgba = tuple(((tint>>shift)&255)/255 for shift in (16, 8, 0))+(1,)
            for idx in face.loop_indices:
                color.data[idx].color_srgb = rgba
        obj.data.color_attributes.active_color = color
        stage.keep(obj)


def build():
    levels("poster_set", detail)


def preview(engine):
    from lib.materials import material
    tree = material("papier").node_tree
    ink = tree.nodes.new("ShaderNodeVertexColor")
    ink.layer_name = "Druckfarbe"
    tree.links.new(ink.outputs["Color"], tree.nodes["Principled BSDF"].inputs["Base Color"])
    studio("poster_set", engine, (-.13, -1, .12))
