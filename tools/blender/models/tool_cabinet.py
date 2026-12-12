"""Stahlschrank mit angeschlagenem Flügel und sichtbaren Werkzeugkassetten."""

from math import radians
from lib import cylinder, empty, handle, louvers
from lib.neu_gewerbe import lettering, levels, merge, panel, prism, studio


def detail(lod, stage):
    blue = "lack_blau"
    panel("Rückwand",(0,.215,.991),(.978,.020,1.779),"lack_grau")
    panel("Sockel",(0,.090,.052),(.968,.252,.104),"gusseisen")
    for x in (-.489,.489):
        panel("Kantprofil",(x,.084,.98),(.022,.280,1.80),"lack_grau")
    for z in (.108,.487,.911,1.338,1.886):
        panel("Einlegeboden",(0,.083,z),(.974,.263,.028),"zink")
    panel("Flügel links",(-.245,-.058,.984),(.477,.027,1.742),blue,.006 if lod==0 else 0)
    pivot=empty("Offener Türflügel",(.483,-.061,.989),stage)
    pivot.rotation_euler.z=radians(19)
    parts=[panel("Stahltür",(-.235,0,0),(.466,.026,1.754),blue,.006 if lod==0 else 0),
           panel("Rückkantung",(-.458,-.014,0),(.020,.025,1.743),"lack_grau")]
    if lod < 2:
        parts.append(handle("Türbügel",(-.396,-.013,.018),.076,.023,.006,"gummi"))
        handle("Türbügel",(-.068,-.071,1.007),.073,.028,.006,"gummi")
        # Lackierte Regensicken mit sichtbar dunkler Lüftungsöffnung.
        for x,y,z,parent_parts in ((-.235,-.015,.590,parts),(-.245,-.074,1.58,None)):
            inlet=panel("Lüftungsfeld",(x,y,z),(.232,.003,.102),"gusseisen")
            slats=louvers("Lüftungssicken",(x,y-.003,z),(.232,.010,.102),blue,count=6,coarse=lod==1)
            if parent_parts is not None:
                parent_parts.extend([inlet,slats])
        for z in (.22,.94,1.75):
            cylinder("Außenband",(-.48,-.062,z),.010,.084,"zink",10)
    merge(parts,"Türblech",(-.235,0,0),pivot)
    for row,z in enumerate((.123,.503,.926,1.353)):
        for i in range(2 if lod<2 else 1):
            x=.14+i*.205
            prism("Lagersichtbox","YZ",[(-.042,z),(.19,z),(.19,z+.16),(.025,z+.16),(-.042,z+.072)],
                  x-.088,x+.088,("kunststoff_blau","kunststoff_beige")[(row+i)%2])
            if lod==0:
                panel("Etikettenkarte",(x,-.043,z+.045),(.10,.003,.033),"papier")
    if lod==0:
        lettering("WERKZEUG",(-.245,-.073,1.29),.042,"blech_weiss")


def build():
    levels("tool_cabinet",(0,.084,.045),detail)


def preview(engine):
    studio("tool_cabinet",engine,(-.63,-1.60,.53))
