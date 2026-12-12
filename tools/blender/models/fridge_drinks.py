"""Kompakter Getränkekühler mit Glastür, Gitterböden und Dosenreihen."""
from lib.geometry import ring
from lib.neu_wohnen import levels, studio


def detail(stage):
    for x in (-.186, .186):
        for y in (-.157, .157):
            stage.disc("Gerätefuß", (x, y, .014), .027, .028, "gummi", sides=(12, 8, 4)[stage.lod])
    for x in (-.233, .233):
        stage.box("Seitenwand", (x, .015, .436), (.034, .47, .806), "blech_weiss", .008)
    for z, h in ((.083, .115), (.823, .054)):
        stage.box("Kältesatz", (0, .001, z), (.5, .498, h), "blech_weiss", .005)
    stage.box("Innenrückwand", (0, .226, .459), (.434, .045, .66), "kunststoff_weiss")
    for x in (-.228, .228):
        stage.box("Türholm", (x, -.215, .457), (.038, .041, .688), "lack_rot", .005)
    for z in (.135, .78):
        stage.box("Türquerstück", (0, -.214, z), (.427, .044, .043), "lack_rot", .005)
    stage.keep(stage.box("Türglas", (0, -.217, .455), (.425, .004, .607), "glas", 0))
    stage.keep(stage.box("Innenleuchte", (0, -.167, .785), (.337, .023, .013), "led_gelb"), "led_light")
    stage.box("Türgriff", (-.226, -.242, .49), (.022, .016, .196), "kunststoff_schwarz", .005)
    for row in range(3):
        z = .154+.198*row
        stage.box("Bodenvorderkante", (0, -.166, z), (.425, .017, .013), "edelstahl")
        for x in (-.176, -.089, 0, .089, .176):
            stage.rod("Drahtrost", (x, -.163, z), (x, .19, z), .0035, "edelstahl", 4)
        for j in range(4 if stage.lod < 2 else 3):
            x = -.146+.091*j
            col = ("lack_rot", "lack_gelb", "lack_blau")[(row+j//2)%3]
            stage.turn("Getränkedose", (x, -.117+.012*(j%2), z+.006),
                   [(.028, 0), (.033, .007), (.033, .109), (.028, .12)] if stage.lod<2 else [(.031, 0), (.031, .12)], col, (16, 10, 5)[stage.lod])
            if stage.lod<2:
                stage.disc("Dosendeckel", (x, -.117+.012*(j%2), z+.127), .029, .003, "alu", sides=(14, 8)[stage.lod])
                y = -.117+.012*(j%2)
                stage.disc("Etikettenband", (x, y, z+.055), .0335, .015, "papier", sides=(16, 10)[stage.lod])
                if not stage.lod:
                    tab = ring("Aufreißlasche", (x, y+.003, z+.129), .007, .004, .001, "alu", 10)
                    tab.scale.y = 1.48
                    stage.disc("Trinköffnung", (x, y-.009, z+.1288), .006, .0006, "gusseisen", sides=10)
    if not stage.lod:
        for i in range(8):
            stage.box("Lüftungsschlitz", (-.152+i*.043, -.249, .070), (.023, .002, .023), "gummi", .003)


def build():
    levels("fridge_drinks", detail, (-.185, -.155, .012))


def preview(engine):
    studio("fridge_drinks", engine, (-.52, -1, .24))
