"""Kompakter Elektro-Gegengewichtsstapler mit Duplexmast und Vollgummirädern."""

from math import cos, sin, tau
from lib import cable, cushion, cylinder, mesh, ring
from lib.neu_gewerbe import beam, levels, panel, prism, rod, studio


def counterweight(lod):
    # Der Guss läuft über dem hinteren Lenkradpaar nach innen ein.
    sections=[(.21,.36,.56,1.08),(.30,.47,.47,1.18),(.55,.493,.43,1.20),(.759,.450,.48,1.136)]
    verts=[]
    for z,w,front,back in sections:
        verts.extend([(x,y,z) for x,y in [(-w+.07,front),(w-.07,front),(w,front+.10),
            (w,back-.16),(w-.034,back-.053),(w-.145,back),(-w+.145,back),
            (-w+.034,back-.053),(-w,back-.16),(-w,front+.10)]])
    faces=[tuple(reversed(range(10))),tuple(range(30,40))]
    faces.extend((j+i,j+(i+1)%10,j+(i+1)%10+10,j+i+10) for j in (0,10,20) for i in range(10))
    mesh("Gegengewicht",verts,faces,"lack_orange")


def wheel(sign,y,r,width,lod):
    x=sign*(.55-width/2)
    if lod==0:
        n=32
        verts=[]
        for row,(dx,rel) in enumerate(((-.50,.57),(-.50,.89),(-.34,.99),(0,1),(.34,.99),(.50,.89),(.50,.57))):
            for i in range(n):
                a=tau*(i+(.42 if row==3 else 0))/n
                radius=r*(rel-(.062 if i%2 and 1<row<5 else 0))
                verts.append((x+width*dx,y+radius*cos(a),r+radius*sin(a)))
        faces=[]
        faces.extend((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i) for j in range(6) for i in range(n))
        mesh("Pfeilprofil-Vollreifen",verts,faces,"gummi")
    else:
        cylinder("Vollgummirad",(x,y,r),r,width-.012 if lod==1 else width,"gummi",(12,8)[lod-1],(1,0,0))
    if lod<2:
        for name,frac,depth,outer,mat in (("Tellerfelge",.61,.013,.544,"lack_grau"),
                                         ("Radkappe",.29,.012,.550,"gusseisen")):
            cylinder(name,(sign*(outer-depth/2),y,r),frac*r,depth,mat,(20,12)[lod],(1,0,0))
    if lod==0:
        for i in range(6):
            a=i*tau/6
            cylinder("Radmutter",(sign*.545,y+.43*r*cos(a),r+.43*r*sin(a)),.009,.004,"zink",6,(1,0,0))


def detail(lod,stage):
    dark="gusseisen"
    panel("Fahrgestell",(0,.255,.262),(.816,1.45,.205),dark)
    counterweight(lod)
    panel("Batteriedeckel",(0,.610,.783),(.84,.72,.055),"lack_orange",.022 if lod==0 else 0)
    panel("Fußraum",(0,-.015,.423),(.89,.51,.034),"gummi")
    prism("Armaturenkonsole","YZ",[(-.276,.407),(-.159,.407),(-.077,.885),(-.157,.943),(-.28,.884)],
          -.408,.408,"lack_orange")
    if lod<2:
        cushion("Sitzmulde",(0,.406,.879),(.443,.417,.108),lod,"leder_schwarz",sag=.019)
        back=cushion("Rückenpolster",(0,.591,1.051),(.434,.32,.099),lod,"leder_schwarz")
        back.rotation_euler.x=1.36
    else:
        panel("Sitz",(0,.407,.880),(.44,.414,.104),"leder_schwarz")
        panel("Lehne",(0,.588,1.063),(.433,.103,.31),"leder_schwarz")
    for sign in (-1,1):
        wheel(sign,-.194,.247,.177,lod)
        wheel(sign,.859,.180,.153,lod)
        for y0,y1,z0 in ((-.202,-.160,.848),(.835,.665,.672)):
            beam("Schutzdachstrebe",(sign*.412,y0,z0),(sign*.445,y1,2.030),.052,.069,dark)
        panel("Dachrahmen",(sign*.45,.265,2.053),(.063,1.031,.094),dark)
        panel("Mastprofil",(sign*.272,-.374,1.035),(.078,.135,1.821),dark)
        if lod<2:
            panel("Gleitbahn",(sign*.220,-.409,1.13),(.044,.094,1.49),"zink")
            panel("Einstieg",(sign*.454,.099,.321),(.160,.298,.038),"zink")
            panel("Flyerkette",(sign*.122,-.430,1.145),(.025,.022,1.418),dark)
        if lod==0:
            for i in range(16):
                panel("Kettenlasche",(sign*.122,-.443,.480+.084*i),(.034,.009,.040),"zink")
            for j in range(5):
                panel("Trittsicke",(sign*.464,-.007+j*.048,.342),(.114,.012,.005),dark)
        cx=sign*.222
        prism("Geschmiedete Gabel","YZ",[(-1.20,.060),(-.775,.033),(-.431,.032),(-.416,.062),
              (-.416,.379),(-.475,.379),(-.481,.091),(-.517,.080),(-1.20,.075)],cx-.054,cx+.054,"stahl")
    for y in (-.208,.744):
        panel("Dachtraverse",(0,y,2.060),(.861,.069,.075),dark)
    for x in (-.276,-.092,.092,.276) if lod<2 else (-.18,.18):
        panel("Dachstab",(x,.264,2.062),(.048,.927,.048),dark)
    panel("Mastjoch",(0,-.374,1.912),(.548,.13,.087),dark)
    panel("Gabelträger",(0,-.444,.310),(.693,.067,.145),dark)
    if lod<2:
        cylinder("Hubzylinder",(0,-.352,.611),.047,.848,dark,16)
        cylinder("Kolbenstange",(0,-.352,1.334),.028,.596,"chrom",16)
        cable("Hydraulikschlauch",[(.092,-.302,.481),(.107,-.293,1.506),(.111,-.364,1.763),
              (.109,-.434,1.758),(.111,-.447,.461)],.010,"gummi",bend=.052,sides=6)
        rod("Lenksäule",(-.145,-.143,.824),(-.145,-.039,1.108),.026,dark,12)
        steering=ring("Lenkrad",(-.145,-.039,1.108),.149,.128,.021,"gummi",20)
        steering.rotation_euler.x=-.35
        panel("Lenkradspeiche",(-.145,-.039,1.108),(.263,.028,.018),dark)
        for x in (.202,.268):
            rod("Hydraulikhebel",(x,-.128,.855),(x,-.043,1.061),.009,"zink",8)
            cylinder("Griffknauf",(x,-.043,1.062),.020,.038,"gummi",10)
    if lod==0:
        for sign in (-1,1):
            panel("Arbeitsscheinwerfer",(sign*.378,-.216,1.977),(.117,.102,.069),dark,.009)
            panel("Streuscheibe",(sign*.378,-.268,1.977),(.092,.007,.048),"keramik")
            panel("Rückstrahler",(sign*.288,1.169,.617),(.127,.009,.047),"kunststoff_rot")
        for i in range(5):
            panel("Kühlschlitz",(0,1.194,.485+i*.016),(.345,.005,.006),dark)


def build():
    levels("forklift",(0,.330,.240),detail)


def preview(engine):
    studio("forklift",engine,(-1.5,-1.34,.83))
