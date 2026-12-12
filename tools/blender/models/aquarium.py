"""Wohnzimmerbecken mit Innenfilter, Wurzelholz und bepflanztem Kiesbett."""
from random import Random
from lib.neu_wohnen import leaf, levels, studio


def detail(stage):
    for x in (-.417, .417):
        for y in (-.128, .128):
            stage.disc("Stellfuß", (x, y, .021), .038, .042, "gummi", sides=(12, 8, 4)[stage.lod])
    stage.box("Unterbau", (0, .007, .330), (.974, .373, .578), "holz_dunkel", .006)
    for x in (-.243, .243):
        stage.box("Front", (x, -.179, .332), (.477, .016, .553), "holz_hell", .004)
        stage.box("Griffnut", (x, -.188, .538), (.138, .006, .014), "holz_dunkel")
    for z in (.639, 1.076):
        stage.box("Beckenrahmen", (0, 0, z), (1, .40, .048), "kunststoff_schwarz", .008)
    for y in (-.193, .193):
        stage.keep(stage.box("Längsscheibe", (0, y, .857), (.969, .005, .396), "glas", 0))
    for x in (-.488, .488):
        stage.keep(stage.box("Seitenscheibe", (x, 0, .857), (.005, .39, .396), "glas", 0))
    stage.keep(stage.box("Wasserspiegel", (0, 0, 1.019), (.964, .376, .001), "glas", 0))
    stage.keep(stage.box("Lichtleiste", (0, .021, 1.042), (.76, .029, .017), "led_blau"), "led_light")
    stage.box("Kiesbett", (0, 0, .682), (.965, .379, .042), "karton", .006)
    stage.box("Pumpengehäuse", (.400, .141, .886), (.103, .078, .199), "kunststoff_schwarz", .009)
    stage.pipe("Ausströmer", [(.401, .144, .984), (.401, .141, 1.008), (.368, .128, 1.01), (.326, .116, 1.001)], .009, "kunststoff_schwarz")
    for x, y, h in ((-.32, .091, .26), (.21, .105, .23), (.31, -.043, .118), (-.10, -.083, .095)):
        for i in range((9, 6, 3)[stage.lod]):
            leaf("Wasserblatt", (x, y, .699), i*2.39, .025+.007*i, h*(1-.055*i), .014, .033, (5, 3, 2)[stage.lod])
    stage.pipe("Moorkienholz", [(-.201, .041, .714), (-.113, .044, .752), (.034, .012, .734), (.137, -.028, .718)], .018, "holz_dunkel")
    if stage.lod < 2:
        stage.pipe("Wurzelast", [(-.117, .044, .747), (-.088, .074, .812), (-.041, .103, .839)], .010, "holz_dunkel")
        rng = Random(516)
        for i in range((68, 22)[stage.lod]):
            r = rng.uniform(.009, .025)
            pebble = stage.turn("Flusskiesel", (rng.uniform(-.45, .45), rng.uniform(-.159, .159), .701),
                          [(r*.64, 0), (r, .004), (r*.59, r*.59)], ("stoff_beige", "beton", "holz")[i%3], 6)
            pebble.scale.y = .68
        for z in (.84, .86, .88, .90):
            stage.box("Ansaugschlitz", (.401, .101, z), (.066, .003, .006), "lack_grau", 0)


def build():
    levels("aquarium", detail, (-.419, -.127, .02))


def preview(engine):
    studio("aquarium", engine, (-.67, -1, .27))
