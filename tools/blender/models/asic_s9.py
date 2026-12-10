from lib.geometry import box, cylinder, slats
from lib.hardware import build_levels, fan


def _asic(lod):
    alu, plastic = "alu", "kunststoff_schwarz"
    bevel = .002 if lod == 0 else .001 if lod == 1 else 0
    segments = 2 if lod == 0 else 1

    def shell(name, at, size, mat=alu):
        return box(name, at, size, mat, bevel, segments)

    shell("Strangprofil", (0, 0, .073), (.116, .296, .112))
    if lod < 2:
        for x in (-.06375, .06375):
            slats("Kühlrippe seitlich", (x, 0, .073), (.0075, .296, .0024),
                  alu, (17, 8)[lod], (.0062, .013)[lod], axis=2)
        slats("Kühlrippe oben", (0, -.044, .132), (.0025, .208, .008),
              alu, (13, 6)[lod], (.008, .018)[lod])
        slats("Kühlrippe unten", (0, 0, .014), (.0025, .296, .008),
              alu, (13, 6)[lod], (.008, .018)[lod])
    else:
        shell("Profilkante links", (-.064, 0, .073), (.007, .296, .105))
        shell("Profilkante rechts", (.064, 0, .073), (.007, .296, .105))
    for x in (-.047, .047):
        shell("Standkufe", (x, 0, .007), (.021, .272, .014), "gummi")
        for y in (-.147, .147):
            shell("Montageprofil", (x, y, .072), (.033, .010, .126))
    intake = fan("in", (0, -.161, .073), .12, .023, (0, -1, 0), lod, grill=True)
    exhaust = fan("out", (0, .161, .073), .12, .023, (0, 1, 0), lod, grill=True)
    exhaust.children[0].data = intake.children[0].data
    intake_frame = next(obj for obj in intake.parent.children if obj.type == "MESH")
    exhaust_frame = next(obj for obj in exhaust.parent.children if obj.type == "MESH")
    exhaust_frame.data = intake_frame.data
    for side in (-1, 1):
        for z in (.014, .132):
            shell("Flanschleiste", (0, side * .151, z), (.127, .008, .007))

    # Steuerplatine im offenen U-Blech mit Buchse zur Ansaugseite.
    shell("Steuerwanne", (0, .054, .136), (.106, .155, .010), "blech_schwarz")
    shell("Steuerplatine", (0, .053, .142), (.096, .141, .004), "pcb_gruen")
    for x in (-.050, .050):
        shell("Steuerwannenfalz", (x, .054, .144), (.006, .155, .019))
    shell("Netzwerkbuchse", (-.032, -.016, .151), (.022, .024, .018), "stahl")
    box("RJ45 Öffnung", (-.032, -.028, .151), (.015, .001, .011), plastic, 0)
    for x, name, mat in ((.002, "ok", "led_gruen"), (.018, "err", "led_rot")):
        cylinder("led_" + name, (x, -.024, .152), .003, .006, mat,
                 (12, 8, 6)[lod], (0, -1, 0))
    if lod < 2:
        shell("Controller", (.013, .050, .147), (.027, .032, .007), plastic)
        shell("RAM", (-.022, .048, .146), (.013, .025, .005), plastic)
        for y in (.072, .091, .110):
            shell("Steuerstecker", (.025, y, .147), (.033, .009, .007), "kunststoff_weiss")
        for y in (-.073, 0, .073):
            shell("Hashboard-Stromstecker", (.064, y, .119), (.007, .026, .016), plastic)
            if lod == 0:
                for z in (.115, .122):
                    slats("Pinöffnung", (.0674, y, z), (.0002, .0035, .0035),
                          "kunststoff_grau", 3, .006, axis=1)
        if lod == 0:
            for x in (-.041, .040):
                for y in (.002, .111):
                    cylinder("Platinenbefestigung", (x, y, .145), .0024, .002,
                             "stahl", 8)


def build():
    build_levels("asic_s9", _asic)

