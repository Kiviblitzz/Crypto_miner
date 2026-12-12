"""Drei Spundfässer mit doppeltem Rollreifen und zurückgesetztem Deckel."""

from math import cos, sin
from lib import cylinder, lathe, mesh
from lib.neu_gewerbe import levels, pallet, studio


def drum(x,y,z,paint,angle,lod):
    n=(32,16,8)[lod]
    contour=[(.265,0),(.287,.008),(.292,.020),(.278,.033),(.279,.233),(.288,.246),
             (.294,.260),(.293,.275),(.279,.292),(.279,.566),(.293,.582),(.294,.598),
             (.279,.616),(.279,.845),(.294,.853),(.294,.874),(.282,.880),(.271,.858)]
    if lod==1:
        contour=[contour[i] for i in (0,2,4,6,8,9,11,12,13,15,16,17)]
    elif lod==2:
        contour=[contour[i] for i in (0,6,12,15,17)]
    lathe("Kaltgewalzter Mantel",(x,y,z),contour,paint,n)
    if lod<2:
        for sign,r in ((-1,.035),(1,.020)):
            ux,uy=x+sign*.180*cos(angle),y+sign*.180*sin(angle)
            cylinder("Spundflansch",(ux,uy,z+.863),r*1.27,.012,"zink",n)
            cylinder("Sechskantstopfen",(ux,uy,z+.873),r,.008,"zink",6)
        angles=[angle-.46+i*.115 for i in range(9)]
        verts=[(x+.280*cos(a),y+.280*sin(a),z+h) for h in (.358,.495) for a in angles]
        mesh("Chargenetikett",verts,[(i,i+1,i+10,i+9) for i in range(8)],"papier")
        if lod==0:
            for h in (.385,.410,.450):
                pts=[(x+.2806*cos(a),y+.2806*sin(a),z+h+k)
                     for k in (0,.006) for a in angles[2:-2]]
                mesh("Chargenaufdruck",pts,[(i,i+1,i+6,i+5) for i in range(4)],"gusseisen")


def detail(lod,stage):
    pallet((-.42,-.175,0),.80,1.0,.14,lod)
    for x,y,z,paint,a in ((-.42,-.19,.14,"lack_blau",-1.56),(.526,-.27,0,"lack_rot",-2.1),
                           (.48,.381,0,"lack_grau",-1.82)):
        drum(x,y,z,paint,a,lod)


def build():
    levels("barrel_set",(-.741,-.175,.015),detail,far_origin=(-.42,-.175,.070))


def preview(engine):
    studio("barrel_set",engine,(-.85,-1.6,1.03))
