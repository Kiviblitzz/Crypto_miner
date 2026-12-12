from lib import cable, cylinder
from lib.neu_hardware import BLACK, bezel, block, cut_plate, levels, socket_cup


def detail(lod):
    cut_plate("Unterschale", (0, 0, .013), (.400, .064, .026), .009, "kunststoff_beige")
    for x in (-.175, .166):
        block("Antirutschfuß", (x, 0, .0015), (.029, .044, .003), "gummi")
    for i in range(6):
        x = -.166+i*.053
        if lod < 2:
            bezel("Einsatzrahmen", (x, 0, .0325), .053, .061, .022, .013,
                  "kunststoff_beige", (24, 16)[lod])
        else:
            block("Einsatz", (x, 0, .0325), (.053, .060, .013), "kunststoff_beige")
        socket_cup(lod, (x, 0, .0398), .0226)
    cut_plate("Bedienfeld", (.162, 0, .031), (.073, .064, .014), .005, "kunststoff_beige")
    block("Wippenfassung", (.166, 0, .038), (.031, .029, .003), BLACK, .001 if lod == 0 else 0)
    block("led_on", (.166, 0, .039), (.024, .022, .002), "led_rot", .0006 if lod == 0 else 0)
    cylinder("Knickschutz", (-.203, 0, .015), .006, .018, "gummi", 10, (-1, 0, 0))
    path = [(-.210, 0, .015), (-.236, -.007, .005), (-.296, -.0409, .004), (-.346, -.0409, .004),
          (-.414, .020, .004), (-.428, .109, .004), (-.490, .139, .004), (-.541, .139, .004),
          (-.595, .088, .004), (-.584, .024, .004), (-.532, .003, .004), (-.484, .034, .004),
          (-.475, .081, .013), (-.508, .110, .006), (-.598, .096, .004), (-.671, .039, .004),
          (-.723, .054, .004), (-.723, .090, .004), (-.679, .115, .004), (-.634, .103, .011)]
    if lod == 2:
        path = [p for i, p in enumerate(path) if i not in (2, 6, 10, 14)]
    cable("Netzleitung", path, .0037, "gummi", bend=(.029, .026, 0)[lod], sides=(8, 6, 4)[lod])
    cut_plate("Winkelstecker", (-.621, .101, .017), (.036, .030, .026), .006, BLACK)
    for y in (.092, .110):
        cylinder("Steckerstift", (-.596, y, .019), .0023, .016, "messing", 8, (1, 0, 0))
    if lod == 0:
        for i in range(4):
            cylinder("Biegeschutzrippe", (-.202-i*.0025, 0, .015), .0068, .0012, "gummi", 12, (-1, 0, 0))


def build():
    levels("power_strip", (0, 0, .009), detail)
