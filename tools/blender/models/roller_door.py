"""Verzinktes Rolltor mit beweglichem Panzer und umlaufender Handkette."""

from math import cos, sin, tau
from lib import cylinder, empty, mesh, tube
from lib.neu_gewerbe import levels, panel, prism, studio


def handchain(lod):
    if lod:
        tube("Hängende Handkette",[(1.413,-.152,2.919),(1.413,-.152,1.601),
             (1.438,-.152,1.582),(1.465,-.152,1.603),(1.465,-.152,2.919)],.005,"zink",4)
        return
    verts,faces=[],[]
    # Die abwechselnd schmal und breit sichtbaren Glieder hängen auf einem Kettenrad.
    for x in (1.413,1.465):
        for j in range(32):
            z=2.906-j*.041
            start=len(verts)
            for radius in (1,.56):
                for i in range(6):
                    a=tau*i/6
                    verts.append((x+(.010 if j%2 else .005)*radius*cos(a),-.154+.003*cos(a),
                                  z+.026*radius*sin(a)))
            faces.extend((start+i,start+(i+1)%6,start+(i+1)%6+6,start+i+6) for i in range(6))
    mesh("Handkettenglieder",verts,faces,"zink")
    tube("Kettenbogen",[(1.413,-.154,1.633),(1.421,-.154,1.605),(1.451,-.154,1.605),
          (1.465,-.154,1.633)],.005,"zink",6)


def fixed(lod,stage):
    for x in (-1.382,1.382):
        panel("Wandlasche",(x,-.011,1.460),(.128,.022,2.92),"zink")
        panel("Führungsschiene",(x,-.056,1.460),(.118,.092,2.92),"lack_blau")
        if lod<2:
            panel("Gleitdichtung",(x+(.047 if x<0 else -.047),-.090,1.457),(.019,.032,2.914),"gummi")
    prism("Rollkasten","YZ",[(-.2505,2.994),(-.176,2.878),(0,2.878),(0,3.200),
          (-.183,3.200),(-.2505,3.135)],-1.50,1.50,"lack_blau")
    if lod<2:
        panel("Revisionsfalz",(0,-.249,3.095),(2.903,.003,.008),"zink")
    panel("Bedientaster",(1.381,-.113,1.202),(.080,.041,.161),"kunststoff_grau")
    if lod<2:
        for z,mat in ((1.24,"kunststoff_beige"),(1.17,"kunststoff_rot")):
            cylinder("Drucktaster",(1.381,-.137,z),.018,.011,mat,8,(0,-1,0))
    handchain(lod)


def curtain(lod,stage):
    # Durchgehendes Faltprofil vermeidet doppelte Deckflächen zwischen den Lamellen.
    n=(27,18,8)[lod]
    bottom,top=-2.858,-.002
    outline=[(-.008,bottom)]
    for i in range(n):
        z=bottom+(top-bottom)*i/n
        h=(top-bottom)/n
        outline.extend([(-.023,z+.09*h),(-.025,z+.79*h),(-.008,z+h)])
    verts=[(x,y,z) for y,z in outline for x in (-1.345,1.345)]
    faces=[(i,i+1,i+3,i+2) for i in range(0,len(verts)-2,2)]
    mesh("Lamellenpanzer",verts,faces,"zink")
    panel("Innenseite",(0,.007,(bottom+top)/2),(2.69,.019,top-bottom),"zink")
    panel("Schlussstab",(0,-.002,-2.863),(2.688,.063,.071),"lack_blau")
    panel("Bodendichtung",(0,-.001,-2.901),(2.685,.050,.018),"gummi")


def build():
    levels("roller_door",(-1.396,-.063,1.49),fixed)
    levels("door_basis",(0,0,0),curtain,parent=empty("door",(0,-.065,2.91)))


def preview(engine):
    studio("roller_door",engine,(-.61,-1.7,.45))
