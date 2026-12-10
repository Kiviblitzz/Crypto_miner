from math import radians

from lib import cylinder, empty, join, ring
from lib.moebel_a import rod
from lib.moebel_b import levels
from lib.raum_b import panels


def detail(lod, stage):
    p = panels(lod)
    dark, grey, light = "blech_schwarz", "stahl", "blech_weiss"
    p("Sockelblende", (0, .084, .045), (.950, .262, .090), dark, .006)
    p("Rückwand", (0, .216, .991), (.964, .018, 1.780), dark)
    for x in (-.487, .487):
        p("Seitenwand", (x, .087, .990), (.026, .276, 1.800), grey, .006)
    for z in (.093, .486, .910, 1.347, 1.884):
        p("Fachboden", (0, .096, z), (.954, .254, .032), grey, .004)
    p("Mittelsteg", (0, .077, .987), (.023, .240, 1.748), dark)

    p("Geschlossener Türflügel", (-.246, -.054, .988), (.477, .024, 1.768), grey, .006)
    p("Griffmulde", (-.059, -.071, .991), (.055, .010, .153), dark, .004)
    if lod < 2:
        p("Papierhalter", (-.265, -.067, 1.582), (.221, .008, .089), light)
        p("Griffsteg", (-.059, -.084, .991), (.026, .015, .104), grey)
        for z in (.315, 1.663):
            cylinder("Scharnierrolle", (-.481, -.067, z), .012, .072, dark, 8)
    # Der rechte Flügel steht im Raum, sein Scharnier bleibt am Pfosten.
    door = empty("Offener Türflügel", (.483, -.061, .989), stage)
    door.rotation_euler.z = radians(19)
    parts = [p("Türfüllung", (-.235, 0, 0), (.466, .021, 1.765), grey, .007),
             p("Abgekantete Kante", (-.460, -.014, 0), (.020, .025, 1.743), dark)]
    if lod < 2:
        parts.append(p("Türinnengriff", (-.420, .016, .021), (.026, .022, .133), dark, .004))
        for z in (-.670, .670):
            parts.append(cylinder("Scharnierrolle", (0, -.006, z), .012, .076, dark, 8))
    for part in parts:
        part.parent = door
    join(parts, "Türblech")

    for shelf, z in enumerate((.510, .934, 1.371)):
        for col in range(3 if lod < 2 else 2):
            x = .083 + col * (.125 if lod < 2 else .162)
            mat = ("kunststoff_grau", "pcb_gruen", "kunststoff_grau")[(col + shelf) % 3]
            p("Sortierkasten", (x, .098, z + .063), (.104, .193, .126), mat, .004)
            p("Schräge Entnahmeöffnung", (x, -.000, z + .084), (.080, .005, .050), dark, .003)
            if lod == 0:
                p("Etikettenfeld", (x, -.003, z + .040), (.054, .004, .022), light, .001)
    p("Werkzeugkoffer", (.207, .093, .198), (.329, .201, .168), dark, .008)
    p("Koffergriff", (.207, .101, .292), (.121, .045, .031), "gummi", .005)
    if lod < 2:
        p("Werkzeugleiste", (.250, .094, 1.748), (.354, .043, .041), dark)
        for i in range(3):
            x = .145 + i * .101
            rod("Schlüsselstiel", (x, .060, 1.744), (x + .016, .060, 1.578), .010, "alu", 6)
            key = ring("Ringschlüsselkopf", (x + .016, .060, 1.573), .025, .014, .012, "alu", 12)
            key.rotation_euler.x = radians(90)


def build():
    levels("tool_cabinet", detail)
