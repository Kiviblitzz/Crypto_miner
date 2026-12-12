"""Freistehender Lastwächter mit separatem Bedienfeld und Kabelabgängen."""

from lib import cable, cylinder, louvers, mesh
from lib.neu_gewerbe import lettering, levels, panel, studio, suffix


def detail(lod,stage):
    panel("Fußplatte",(0,0,.016),(.50,.50,.032),"gusseisen",.009 if lod==0 else 0)
    panel("Tragprofil",(0,.073,.215),(.142,.146,.379),"lack_blau")
    panel("Schaltschrank",(0,.012,.728),(.414,.289,.738),"lack_grau",(.012,.004,0)[lod])
    panel("Türdichtung",(0,-.140,.731),(.395,.025,.702),"gummi")
    panel("Schaltschranktür",(0,-.152,.729),(.40,.025,.690),"blech_weiss")
    panel("Regenkante",(0,.007,1.088),(.426,.321,.024),"lack_blau")
    panel("Bedientableau",(0,-.173,.890),(.312,.020,.236),"lack_blau")
    panel("Displaydichtung",(0,-.185,.941),(.213,.011,.094),"gummi")
    x,z=.095,.039
    screen=mesh("screen" if lod==0 else "Displayfläche",[(-x,0,-z),(x,0,-z),(x,0,z),(-x,0,z)],
                [(0,1,2,3)],"bildschirm",(0,-.191,.941))
    for corner,uv in zip(screen.data.uv_layers.active.uv,[(0,0),(1,0),(1,1),(0,1)]):
        corner.vector=uv
    if lod==0:
        screen.parent=stage
    for x,name,color in ((-.071,"ok","gruen"),(0,"warn","gelb"),(.071,"err","rot")):
        cylinder("Signalsockel",(x,-.187,.838),.017,.010,"gummi",(18,10,6)[lod],(0,-1,0))
        cylinder("led_"+name+suffix(lod),(x,-.195,.838),.012,.008,"led_"+color,
                 (20,12,6)[lod],(0,-1,0)).parent=stage
    panel("Filtereinsatz",(-.053,-.167,.546),(.198,.008,.136),"gusseisen")
    if lod<2:
        louvers("Lüfterhaube",(-.053,-.175,.545),(.199,.016,.133),"lack_grau",count=9,coarse=lod==1)
        for x in (-.112,0,.112):
            cylinder("Kabelverschraubung",(x,-.042,.351),.022,.032,"gummi",8)
            cable("Abgang",[(x,-.042,.338),(x,-.042,.272),(x*.4,.043,.201)],
                  .010,"gummi",bend=.038,sides=6)
        for x in (-.205,.205):
            for y in (-.2,.2):
                cylinder("Bodenanker",(x,y,.037),.013,.010,"zink",6)
    cylinder("Vierkantverschluss",(.156,-.170,.665),.019,.011,"chrom",(16,10,6)[lod],(0,-1,0))
    if lod==0:
        lettering("LASTWÄCHTER",(0,-.166,1.032),.033,"gusseisen")
        lettering("I      !      0",(0,-.184,.791),.022,"papier")
        for z in (.478,.992):
            cylinder("Türscharnier",(-.192,-.150,z),.012,.072,"zink",12)


def build():
    levels("load_guard",(0,0,.016),detail)


def preview(engine):
    studio("load_guard",engine,(-.70,-1.5,.51))
