"""Fahrbarer Werkstattwagen, fünf Vollauszüge in einem rot lackierten Korpus."""

from lib import cable, cylinder, lathe
from lib.neu_gewerbe import axle, levels, panel, prism, studio


def detail(lod, stage):
    red = "lack_rot"
    n = (20,12,8)[lod]
    panel("Blechwanne",(-.031,.003,.470),(.593,.408,.672),red,(.014,.005,0)[lod])
    panel("Sockelstoßleiste",(-.031,.003,.150),(.617,.426,.054),"gummi",(.012,.004,0)[lod])
    panel("Schubladenschacht",(-.031,-.202,.476),(.555,.012,.607),"gusseisen")
    lower = .181
    for i,height in enumerate((.174,.143,.112,.087,.068)):
        top = lower+height
        panel("Auszugsblende",(-.031,-.209,(lower+top)/2),(.536,.014,height-.007),red)
        prism("Gezogene Griffleiste","YZ",[(-.215,top-.037),(-.230,top-.022),(-.230,top-.008),
              (-.215,top-.008)],-.281,.219,"alu")
        if lod==0:
            panel("Griffeinleger",(-.031,-.2301,top-.016),(.43,.0006,.008),"gummi")
        lower = top
    panel("Ölbeständige Ablage",(-.03,0,.812),(.62,.44,.038),"gummi",(.009,.004,0)[lod])
    for x in (-.332,.272):
        prism("Seitenwange","YZ",[(-.225,.82),(.225,.82),(.225,.950),(.148,.950),
              (.097,.897),(-.167,.897),(-.225,.873)],x-.008,x+.008,red)
    panel("Rückwandfalz",(-.03,.216,.88),(.599,.018,.119),red)
    panel("Vordere Ablagekante",(-.03,-.214,.846),(.599,.021,.043),red)
    cable("Fahrbügel",[(.265,-.148,.785),(.350,-.148,.810),(.352,-.122,.814),(.352,.14,.814),
          (.265,.15,.785)],.013,"gummi",bend=.017,sides=(12,8,4)[lod])
    for sign,x,side in ((-1,-.258,"l"),(1,.200,"r")):
        for y,end in ((-.151,"front"),(.151,"rear")):
            pivot=axle(end+"_"+side,(x,y,.052),sign,stage,lod)
            tire=lathe("Laufrolle",(0,0,0),[(.045,-.022),(.052,-.015),(.052,.015),(.045,.022)]
                       if lod<2 else [(.052,-.02),(.052,.02)],"gummi",n)
            tire.parent=pivot
            if lod < 2:
                cylinder("Rollenachse",(0,0,0),.022,.052,"zink",n).parent=pivot
            panel("Rollengabel",(x,y+.012,.108),(.070,.057,.032),"zink")
            if lod<2:
                for dx in (-.031,.031):
                    prism("Gabelwange","YZ",[(y-.014,.045),(y+.017,.045),(y+.037,.114),(y-.001,.114)],
                          x+dx-.003,x+dx+.003,"zink")
    if lod < 2:
        cylinder("Zentralschloss",(.212,-.207,.783),.014,.014,"chrom",n,(0,-1,0))
        for i in range(6):
            cylinder("Steckschlüsseleinsatz",(-.208+i*.046,.075,.850),.014+i*.001,.040,"edelstahl",12)
            cylinder("Sechskantöffnung",(-.208+i*.046,.075,.870),.009+i*.001,.001,"gusseisen",6)


def build():
    levels("tool_trolley",(-.03,.014,.473),detail)


def preview(engine):
    studio("tool_trolley",engine,(.8,-1.45,.64))
