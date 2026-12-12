"""Abgependelte Rettungszeichenleuchte mit beidseitigem Laufsymbol."""

from lib import cylinder
from lib.neu_gewerbe import lamp_material, levels, panel, prism, rod, studio


def pictogram(side, lod):
    y = side*.0276
    white = "kunststoff_weiss"
    def sign(name, points):
        prism(name, "XZ", [(-side*x,z) for x,z in points], y-.0003,y+.0003,white)
    sign("Pfeil", [(.040,.068),(.109,.068),(.109,.049),(.145,.076),(.109,.103),(.109,.083),(.040,.083)])
    sign("Türrahmen", [(-.140,.017),(-.140,.130),(-.083,.130),(-.083,.122),(-.132,.122),(-.132,.017)])
    sign("Laufende Person", [(-.117,.044),(-.093,.060),(-.082,.078),(-.074,.095),(-.090,.090),
          (-.099,.080),(-.108,.087),(-.095,.103),(-.071,.111),(-.056,.105),(-.046,.095),
          (-.030,.100),(-.026,.092),(-.049,.083),(-.061,.092),(-.071,.073),(-.053,.062),
          (-.040,.038),(-.051,.032),(-.065,.054),(-.083,.062),(-.093,.049),(-.111,.035)])
    cylinder("Kopf", (side*.057,y,.119), .010,.0008,white,(20,12,8)[lod],(0,1,0))


def detail(lod, stage):
    panel("Strangpressrahmen",(0,0,.073),(.37,.054,.146),"alu",(.005,.002,0)[lod])
    for side in (-1,1):
        panel("Leuchtplatte",(0,side*.027,.073),(.350,.0008,.128),"lack_gruen")
        pictogram(side,lod)
    for x in (-.133,.133):
        rod("Drahtseil",(x,0,.144),(x,0,.246),.0025,"edelstahl",(10,8,4)[lod])
        cylinder("Deckenanker",(x,0,.244),.017,.012,"alu",(16,10,6)[lod])
        if lod < 2:
            cylinder("Seilklemme",(x,0,.149),.006,.013,"zink",8)
    cylinder("Ladekontrolle",(.164,-.0272,.011),.0025,.001,"led_gruen",8,(0,-1,0))
    if lod == 0:
        for x in (-.179,.179):
            panel("Endkappe",(x,0,.073),(.011,.055,.142),"kunststoff_grau",.003)


def build():
    lamp_material("led_gruen")
    levels("exit_sign",(0,0,.073),detail)


def preview(engine):
    studio("exit_sign",engine,(-.45,-1,.27))
