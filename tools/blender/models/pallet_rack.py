"""Palettenregal mit gelochten C-Stützen und eingehängten Kastentraversen."""

from lib import cylinder
from lib.neu_gewerbe import beam, levels, panel, slots, studio


def detail(lod,stage):
    blue,orange="lack_blau","lack_orange"
    for x in (-1.30,1.30):
        for y in (-.495,.495):
            panel("Ankerplatte",(x,y,.012),(.10,.110,.024),"zink")
            if lod==0:
                slots("Lochsteg",(x,y-.041,2.25),(.090,.005,4.50),(1,30),(.024,.048),blue)
                for side in (-1,1):
                    panel("Profilschenkel",(x+side*.043,y,2.25),(.005,.086,4.50),blue)
            else:
                panel("Ständer",(x,y,2.25),(.090,.086,4.50),blue)
        for i in range(4 if lod<2 else 2):
            steps=4 if lod<2 else 2
            a,b=(.46,-.46) if i%2 else (-.46,.46)
            beam("Fachwerkdiagonale",(x,a,.17+4.18*i/steps),(x,b,.17+4.18*(i+1)/steps),.035,.035,"zink")
        if lod<2:
            for z in (.17,2.26,4.35):
                panel("Rahmenriegel",(x,0,z),(.040,.988,.047),"zink")
        panel("Rammschutzschild",(x,-.537,.222),(.100,.026,.434),"lack_gelb")
        if lod==0:
            panel("Schutzstreifen",(x,-.550,.310),(.098,.001,.051),"gummi")
    for row,z in enumerate((.39,1.74,3.04)):
        for y in (-.474,.474):
            panel("Kastentraverse",(0,y,z),(2.55,.085,.136),orange)
            if lod<2:
                for x in (-1.259,1.259):
                    panel("Einhandhaken",(x,y,z),(.087,.096,.212),orange)
                    if lod==0:
                        cylinder("Aushängesicherung",(x,y-.050,z+.072),.014,.011,"zink",8,(0,-1,0))
        for side in (-1,1):
            x=side*.621
            base=z+.068
            h=(.755,.913,.821)[row] + side*.05
            if lod<2:
                for dx in (-.41,0,.41):
                    panel("Palettenkufe",(x+dx,0,base+.051),(.122,1.005,.102),"holz_dunkel")
            panel("Ladungsträger",(x,0,base+.118 if lod<2 else base+.067),
                  (1.11,1.02,.032 if lod<2 else .134),"holz_hell")
            for j in range(2 if lod<2 else 1):
                cx=x+(.266*(2*j-1) if lod<2 else 0)
                panel("Versandgebinde",(cx,0,base+.134+h/2),(.521 if lod<2 else 1.058,.823,h),
                      "karton" if (row+side)%3 else "kunststoff_beige")
            if lod<2:
                for dx in (-.35,.35):
                    panel("Umreifung",(x+dx,-.413,base+.134+h/2),(.025,.003,h),"lack_gruen")
                    panel("Umreifung oben",(x+dx,0,base+.135+h),(.025,.828,.003),"lack_gruen")
                panel("Begleitschein",(x-.137,-.414,base+.134+h*.66),(.185,.004,.127),"papier")
                if lod==0:
                    for j in range(7):
                        panel("Strichcode",(x-.195+j*.015,-.417,base+.134+h*.66),
                              (.005+.002*(j%3),.002,.058),"gusseisen")


def build():
    levels("pallet_rack",(-1.3,-.495,2.25),detail)


def preview(engine):
    studio("pallet_rack",engine,(-.87,-1.8,.66))
