"""Regelbare Lötstation mit Federköcher, Schwammmulde und Gelenklupe."""

from math import cos, sin, tau
from mathutils import Vector
from lib import cable, cylinder, ring, tube
from lib.neu_gewerbe import lettering, levels, panel, prism, rod, studio, suffix, transparent


def detail(lod,stage):
    n=(20,12,6)[lod]
    prism("Geräteschale","YZ",[(-.086,.014),(.149,.014),(.149,.124),(.125,.138),(-.066,.138),(-.086,.095)],
          -.225,-.018,"lack_blau")
    for x in (-.202,-.041):
        for y in (-.061,.124):
            panel("Gerätefuß",(x,y,.007),(.034,.033,.014),"gummi")
    panel("Anzeigefenster",(-.157,-.087,.077),(.102,.004,.040),"bildschirm")
    cylinder("Sollwertsteller",(-.058,-.088,.062),.025,.023,"gummi",n,(0,-1,0))
    cylinder("led_on"+suffix(lod),(-.193,-.087,.036),.005,.004,"led_gruen",n,(0,-1,0)).parent=stage
    panel("Ständerwanne",(.099,-.003,.014),(.222,.198,.028),"gusseisen",.007 if lod==0 else 0)
    panel("Schwammrahmen",(.107,-.057,.032),(.123,.069,.014),"zink")
    panel("Reinigungsschwamm",(.107,-.057,.040),(.113,.059,.009),"kunststoff_gelb",.003 if lod==0 else 0)
    a,b=Vector((.040,.049,.051)),Vector((.164,-.021,.151))
    axis=(b-a).normalized()
    rod("Metallständer",(.091,.030,.023),(.091,.030,.089),.008,"zink",n)
    rod("Spitze",a-axis*.024,a+axis*.028,.004,"kupfer",n)
    rod("Heizrohr",a+axis*.025,b,.008,"edelstahl",n)
    rod("Isoliergriff",a.lerp(b,.68),b+axis*.016,.015,"kunststoff_blau",n)
    if lod<2:
        u=axis.orthogonal().normalized()
        v=axis.cross(u)
        turns=4
        points=[a.lerp(b,.10+.59*i/48)+.018*(u*cos(tau*turns*i/48)+v*sin(tau*turns*i/48)) for i in range(49)]
        tube("Federköcher",points,.003,"edelstahl",6)
    else:
        rod("Köcher",a.lerp(b,.18),a.lerp(b,.62),.017,"edelstahl",6)
    cable("Kolbenleitung",[b+axis*.014,(.209,-.065,.124),(.210,-.122,.023),(.117,-.150,.009),
          (-.052,-.140,.009),(-.078,-.087,.029)],.004,"gummi",bend=.020,sides=(8,6,4)[lod])
    cylinder("Lupensockel",(.188,.105,.017),.037,.034,"gusseisen",(24,12,8)[lod])
    arm=[(.188,.105,.034),(.188,.105,.136),(.159,.066,.213),(.137,.027,.287)]
    for p,q in zip(arm,arm[1:]):
        rod("Gelenkstrebe",p,q,.007,"zink",n)
    ring("Lupenfassung",(.129,-.031,.289),.064,.052,.022,"kunststoff_beige",(32,16,8)[lod])
    lens=cylinder("Lupenglas",(.129,-.031,.289),.0525,.003,"glas",n)
    lens.parent=stage
    if lod < 2:
        cylinder("Anschlussmutter",(-.078,-.087,.029),.012,.011,"zink",6,(0,-1,0))
        rod("Zugentlastung",(-.078,-.092,.029),(-.074,-.102,.025),.008,"gummi",10)
        for p in arm[1:-1]:
            cylinder("Feststellschraube",p,.014,.026,"gummi",12,(1,0,0))
        lettering("350",(-.157,-.0893,.068),.027,"kunststoff_beige")
        for i in range(6):
            panel("Kühlschlitz",(-.19+i*.021,.091,.1383),(.008,.066,.001),"gusseisen")
    if lod == 0:
        cylinder("Zeigermarke",(-.067,-.100,.075),.003,.002,"papier",8,(0,-1,0))
        for x in (.077,.107,.137):
            panel("Schwammschlitz",(x,-.057,.045),(.003,.032,.001),"holz_dunkel")


def build():
    transparent()
    levels("solder_station",(-.122,.036,.064),detail)


def preview(engine):
    studio("solder_station",engine,(-.63,-1.30,.88))
