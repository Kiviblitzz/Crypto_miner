"""Studentenküche mit eingelassener Rundspüle, zwei Herdplatten und Hängeschrank."""
from math import cos, sin, tau
from lib.geometry import mesh
from lib.neu_wohnen import levels, studio


def detail(stage):
    stage.box("Sockel", (0, .025, .048), (1.144, .493, .096), "holz_dunkel")
    stage.box("Unterbau", (0, .033, .464), (1.177, .533, .741), "holz_hell", .005)
    for x in (-.297, .297):
        for z, h in ((.418, .636), (.778, .071)):
            stage.box("Unterfront", (x, -.245, z), (.58, .022, h), "kunststoff_beige", .004)
    stage.box("Hängeschrank", (0, .136, 1.754), (1.182, .327, .492), "holz_hell", .004)
    for x in (-.295, .295):
        stage.box("Oberfront", (x, -.033, 1.752), (.579, .024, .464), "kunststoff_beige", .005)
        for y, z in ((-.258, .689), (-.045, 1.567)):
            stage.pipe("Bügelgriff", [(x-.065, y, z), (x-.065, y-.024, z), (x+.065, y-.024, z), (x+.065, y, z)], .005, "edelstahl")
    # Rechteckige Einfassung geht ohne verdeckte Platte in die runde Spüle über.
    n = (32, 20, 8)[stage.lod]
    verts = []
    for ring in range(5):
        for i in range(n):
            a = tau*i/n
            u, v = cos(a), sin(a)
            if ring == 0:
                factor = max(abs(u), abs(v))
                verts.append((-.3+.30*u/factor, .30*v/factor, .878))
            else:
                r, z = ((.229, .878), (.226, .882), (.203, .878), (.153, .765))[ring-1]
                verts.append((-.30+r*u, -.019+r*v, z))
    faces = [(j*n+i, j*n+(i+1)%n, (j+1)*n+(i+1)%n, (j+1)*n+i) for j in range(4) for i in range(n)]
    basin = mesh("Spülenausschnitt", verts, faces+[tuple(range(4*n, 5*n))], "edelstahl")
    from lib.materials import material
    basin.data.materials.append(material("holz_hell"))
    for f in basin.data.polygons[:n]:
        f.material_index = 1
    stage.box("Arbeitsplatte", (.30, 0, .858), (.60, .60, .04), "holz_hell")
    for x, y, w, d in ((-.30, -.296, .60, .008), (-.30, .296, .60, .008), (-.596, 0, .008, .59)):
        stage.box("Anleimer", (x, y, .858), (w, d, .04), "holz_hell", 0)
    stage.disc("Sieb", (-.30, -.019, .767), .026, .004, "gusseisen")
    stage.pipe("Schwanenhals", [(-.364, .216, .879), (-.364, .216, 1.064), (-.364, .201, 1.103), (-.364, .162, 1.118),
                          (-.364, .106, 1.105), (-.364, .086, 1.067)], .010, "edelstahl")
    stage.box("Kochmulde", (.295, -.023, .886), (.486, .456, .016), "edelstahl", .007)
    for x, y, r in ((.212, .059, .103), (.378, -.099, .080)):
        stage.disc("Massekochplatte", (x, y, .906), r, .022, "gusseisen")
        if stage.lod<2:
            stage.hoop("Plattenrand", (x, y, .897), r+.005, r-.002, .008, "edelstahl")
    if stage.lod<2:
        for x in (.141, .21):
            stage.disc("Drehknebel", (x, -.198, .91), .018, .028, "kunststoff_schwarz")
            stage.box("Index", (x, -.202, .925), (.004, .016, .002), "papier", 0)
        stage.box("Hahnhebel", (-.33, .217, .913), (.066, .016, .014), "edelstahl")


def build():
    levels("kitchenette", detail, (0, .04, .047))


def preview(engine):
    studio("kitchenette", engine, (-.79, -1.7, .85))
