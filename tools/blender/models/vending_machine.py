"""Snackautomat mit Spiralfächern, Zahlungssäule und eingezogener Ausgabeklappe."""

from math import sin, cos, tau
from lib import tube
from lib.neu_gewerbe import lamp_material, lettering, levels, panel, prism, studio, suffix, transparent


def detail(lod,stage):
    blue="lack_blau"
    panel("Rückwand",(0,.38,.952),(.900,.040,1.754),"lack_grau")
    panel("Sockel",(0,.003,.038),(.82,.704,.076),"gummi")
    panel("Unterbau",(0,.007,.277),(.899,.78,.423),blue,.012 if lod==0 else 0)
    for x in (-.430,.430):
        panel("Seitenwange",(x,.001,1.137),(.04,.79,1.36),blue)
    panel("Dach",(0,0,1.820),(.90,.80,.060),blue,.010 if lod==0 else 0)
    panel("Kopfblende",(0,-.370,1.701),(.87,.053,.216),blue)
    panel("Zahlungssäule",(.320,-.345,1.057),(.217,.095,1.167),"edelstahl")
    for x in (-.422,.212):
        panel("Fensterdichtung",(x,-.377,1.022),(.024,.041,1.117),"gummi")
    for z in (.478,1.569):
        panel("Querrahmen",(-.103,-.376,z),(.653,.041,.045),"gummi")
    panel("led_warenauslage"+suffix(lod),(-.105,-.328,1.543),(.585,.021,.014),"led_gelb").parent=stage
    panel("Sicherheitsglas",(-.105,-.380,1.024),(.615,.004,1.066),"glas").parent=stage
    shades=("kunststoff_rot","kunststoff_beige","lack_gruen","lack_orange","kunststoff_blau")
    for row in range(4):
        z=.54+row*.242
        panel("Förderboden",(-.105,-.130,z),(.607,.452,.026),"zink")
        panel("Preisschiene",(-.105,-.353,z),(.605,.012,.030),"gusseisen")
        for col in range(4 if lod<2 else 3):
            x=-.330+col*(.148 if lod<2 else .208)
            color=shades[(row*2+col)%5]
            if lod==2:
                panel("Ware",(x,-.242,z+.089),(.093,.083,.15),color)
                continue
            # Seitenfalz und gefaltete Schultern geben Tüten ihre unregelmäßige Silhouette.
            h=.139+.017*((col+row)%3)
            shape=[(x-.047,z+.013),(x+.050,z+.013),(x+.041,z+.030),(x+.049,z+h*.66),
                   (x+.039,z+h-.012),(x+.046,z+h),(x-.045,z+h),(x-.038,z+h-.014),(x-.052,z+.065)]
            prism("Snackpackung","XZ",shape,-.297,-.244,color)
            panel("Banderole",(x,-.298,z+.084),(.079,.0016,.030),"papier")
            panel("Preisfeld",(x,-.360,z),(.061,.002,.018),"papier")
            if lod==0:
                points=[(x+.051*cos(tau*i/10),-.339+i*.0043,z+.071+.051*sin(tau*i/10)) for i in range(16)]
                tube("Ausgabespirale",points,.003,"edelstahl",4)
    panel("Kartenleser",(.317,-.395,1.36),(.142,.011,.133),"gummi")
    panel("Display",(.317,-.401,1.385),(.105,.001,.046),"bildschirm")
    panel("Ausgabeschacht",(-.079,-.391,.295),(.603,.017,.209),"gummi")
    prism("Pendelklappe","YZ",[(-.399,.366),(-.389,.366),(-.380,.234),(-.389,.234)],
          -.354,.194,"lack_grau")
    if lod<2:
        for i in range(12):
            x=.315+(i%3-1)*.040
            z=1.171-(i//3)*.039
            panel("Wahltaste",(x,-.396,z),(.032,.009,.028),"gusseisen")
            if lod==0:
                lettering("123456789*0#"[i],(x,-.4009,z-.008),.021,"papier")
        panel("Münzeinwurf",(.314,-.397,.913),(.085,.006,.040),"gusseisen")
        panel("Münzschlitz",(.314,-.4003,.913),(.040,.0007,.008),"gummi")
        lettering("SNACK",(-.106,-.3973,1.662),.122,"blech_weiss")


def build():
    transparent()
    lamp_material("led_gelb")
    levels("vending_machine",(0,.375,.946),detail)


def preview(engine):
    studio("vending_machine",engine,(-.46,-1.5,.38))
