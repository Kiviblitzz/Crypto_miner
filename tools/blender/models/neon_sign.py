"""Freistehendes Neonzeichen mit blauem Impuls und gelber Raute."""
from lib.neu_wohnen import collect, levels, studio


def detail(stage):
    stage.box("Ballastfuß", (0, 0, .021), (.625, .298, .042), "blech_schwarz", .013)
    for x in (-.246, .246):
        stage.box("Profilstütze", (x, .035, .512), (.025, .037, .961), "lack_grau")
    stage.box("Schildkassette", (0, .007, 1.121), (.956, .042, .434), "blech_schwarz", .014)
    stage.box("Einlage", (0, -.017, 1.12), (.924, .009, .399), "kunststoff_schwarz", .008)
    parts = []
    for sign in (-1, 1):
        pts = [(x*sign, -.044, z) for x, z in ((.403, 1.114), (.352, 1.114), (.317, 1.158), (.288, 1.061), (.257, 1.141), (.224, 1.114), (.177, 1.114))]
        parts.append(stage.pipe("Pulskurve", pts, .006, "led_blau"))
    stage.keep(collect(parts, "Röhren"), "led_blau")
    parts = []
    for z in (1.084, 1.156):
        parts.append(stage.rod("Querstrich", (-.124, -.051, z), (.124, -.051, z), .008, "led_gelb"))
    for x in (-.055, .046):
        parts.append(stage.rod("Längsstrich", (x-.031, -.032, 1.001), (x+.031, -.032, 1.244), .008, "led_gelb"))
    stage.keep(collect(parts, "Raute"), "led_gelb")
    if stage.lod < 2:
        for x in (-.402, -.22, .22, .402):
            stage.rod("Glashalter", (x, -.021, 1.114), (x, -.044, 1.114), .009, "keramik")
        stage.pipe("Zuleitung", [(.378, .025, .917), (.342, .016, .844), (.259, .033, .81), (.258, .038, .043)], .005, "gummi")


def build():
    levels("neon_sign", detail, (0, 0, .02))


def preview(engine):
    studio("neon_sign", engine, (-.37, -1, .28))
