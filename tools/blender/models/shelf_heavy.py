from lib import box, build_levels, empty, slats
from lib.technik_b import lochblech, panels


HEIGHTS = (.13, .70, 1.27, 1.84)


def detail(lod):
    steel = panels(lod, "stahl", .005)
    for x in (-.465, .465):
        for y in (-.215, .215):
            steel("Fußkappe", (x, y, .013), (.04, .040, .026), "gummi")
            steel("Pfostenfalz", (x, y, 1.012), (.012, .034, 1.976))
            if lod < 2:
                lip_x = x - (.010 if x > 0 else -.010)
                lip_y = y + (.016 if y > 0 else -.016)
                lochblech("Lochprofil", (lip_x, lip_y, 1.012), (.026, 1.964),
                          1, (44, 21)[lod], "stahl", (.35, .57))
            else:
                steel("Pfostenschenkel", (x, y, 1.012), (.036, .012, 1.976))
        for z in HEIGHTS:
            steel("Seitentraverse", (x, 0, z - .026), (.025, .405, .049))

    for z in HEIGHTS:
        steel("Einlegeboden", (0, 0, z - .009), (.926, .407, .018), "blech_weiss")
        for y in (-.205, .205):
            steel("Längsträger", (0, y, z - .028), (.916, .024, .053), "blech_schwarz")
        if lod < 2:
            slats("Unterzug", (0, 0, z - .023), (.023, .380, .010),
                  "stahl", (4, 2)[lod], .16)
        if lod == 0:
            for x in (-.437, .437):
                for y in (-.215, .215):
                    box("Einhängehaken", (x, y, z - .033), (.021, .010, .041), "alu", .001)
    for angle in (-.47, .47):
        brace = box("Rückwandkreuz", (0, .218, 1.00), (.018, .009, 1.976), "stahl", 0)
        brace.rotation_euler.y = angle


def build():
    build_levels("shelf_heavy", detail)
    for row, z in enumerate(HEIGHTS):
        for column, x in enumerate((-.232, .232)):
            empty(f"slot_{row * 2 + column}", (x, 0, z))
