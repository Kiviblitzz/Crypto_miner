from lib.geometry import box, cylinder, slats
from lib.hardware import build_levels, fan
from lib.technik_a import panel, socket


def _psu(lod):
    def shell(name, at, size, material="blech_schwarz"):
        panel(lod, name, at, size, material, .0015)

    shell("Boden", (0, 0, .003), (.15, .16, .006))
    for sign in (-1, 1):
        shell("Seitenfalz", (sign * .072, 0, .045), (.004, .153, .080))
        shell("Deckelkante", (sign * .0667, 0, .0835), (.0166, .160, .005))
    for y in (-.069, .069):
        shell("Deckelstreifen", (0, y, .0835), (.132, .022, .005))
    shell("Frontblende", (0, -.073, .042), (.146, .008, .076), "stahl")
    shell("Rückwand-Unterkante", (0, .075, .010), (.146, .010, .010))
    for x in (-.071, .071):
        shell("Rückwandfalz", (x, .076, .043), (.008, .008, .069))
    shell("Netzanschlussfeld", (.046, .075, .048), (.050, .010, .068))
    socket(lod, "Kaltgerätebuchse", (.047, .076, .057), (.031, .007, .022), "stahl", side=1)
    shell("Wippschalter", (.045, .0765, .030), (.019, .006, .013), "kunststoff_grau")
    slats("Abluftgitter", (-.025, .076, .043), (.083, .007, .0025), "stahl",
          (16, 8, 3)[lod], (.0042, .009, .020)[lod], axis=2)
    fan("fan", (0, 0, .074), .12, .016, (0, 0, 1), lod, grill=True)

    shell("Typenschild", (-.0738, .008, .044), (.0018, .100, .043), "blech_weiss")
    if lod < 2:
        for y, h, length in ((-.008, .056, .054), (.007, .042, .080), (.002, .034, .071)):
            box("Schriftfeld", (-.0749, y, h), (.0002, length, .002), "kunststoff_grau", 0)
        for z, positions, w in ((.058, (-.046, -.017, .014, .045), .022),
                               (.033, (-.039, .000, .041), .031)):
            for x in positions:
                # Die dunkle Zunge liegt innerhalb der stirnseitigen Außenkante.
                socket(lod, "Modularbuchse", (x, -.077, z), (w, .005, .014),
                       "kunststoff_grau")
                if lod == 0:
                    slats("Kontakttrenner", (x, -.0795, z), (.001, .001, .008),
                          "kunststoff_grau", 3, w / 6)
        if lod == 0:
            for x in (-.063, .063):
                for z in (.014, .072):
                    cylinder("Schraube", (x, .078, z), .003, .003, "alu", 8, (0, 1, 0))


def build():
    build_levels("psu_atx", _psu)
