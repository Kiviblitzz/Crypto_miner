from math import cos, radians, sin, tau

from lib import cylinder, ring, tube
from lib.moebel_a import rod
from lib.moebel_b import glass, levels
from lib.raum_b import panels


def detail(lod, stage):
    p = panels(lod)
    sides = (24, 16, 8)[lod]
    dark, grey = "kunststoff_schwarz", "kunststoff_grau"
    p("Steuergerät", (-.122, .036, .064), (.206, .220, .128), "blech_schwarz", .008)
    p("Bedienfeld", (-.122, -.078, .060), (.190, .014, .100), grey, .005)
    p("Anzeige", (-.152, -.087, .077), (.080, .006, .036), "pcb_schwarz")
    cylinder("Temperaturwahl", (-.069, -.091, .065), .023, .016, dark, sides, (0, -1, 0))
    cylinder("led_on", (-.193, -.087, .036), .0045, .006, "led_gruen", 8, (0, -1, 0))
    if lod < 2:
        for i in range(7):
            p("Kühlschlitz", (-.191 + i * .011, .080, .129), (.005, .051, .002), grey, .001)
    p("Lötständerfuß", (.076, .003, .010), (.217, .181, .020), "stahl", .005)
    p("Schwammablage", (.103, -.058, .026), (.119, .062, .013), dark)
    p("Feuchter Schwamm", (.103, -.058, .034), (.110, .053, .012), "karton", .003)
    rod("Ständerbügel", (.114, .016, .016), (.114, .023, .087), .013, "stahl", sides)
    rest = ring("Kolbenaufnahme", (.097, .019, .096), .027, .015, .035, "stahl", sides)
    rest.rotation_mode = "QUATERNION"
    a, b = (.165, -.018, .148), (.029, .056, .054)
    shank = rod("Kolbenschaft", a, b, .009, "stahl", sides)
    rest.rotation_quaternion = shank.rotation_quaternion
    rod("Kolbengriff", (.176, -.024, .155), (.114, .010, .112), .016, grey, sides)
    rod("Lötspitze", (.032, .054, .056), (.011, .066, .042), .004, "kupfer", sides)

    cylinder("Lupenfuß", (.184, .108, .010), .041, .020, "gummi", sides)
    tube("Gelenkarm", [(.184, .108, .018), (.184, .108, .132), (.174, .106, .164),
                       (.159, .065, .213), (.145, .025, .263), (.134, -.017, .280)],
         .008, "stahl", (10, 6, 4)[lod])
    profile_ring = ring("Lupenfassung", (.129, -.031, .290), .066, .050, .020,
                        "kunststoff_weiss", sides)
    profile_ring.rotation_euler.z = radians(15)
    glass(cylinder("Lupenglas", (.129, -.031, .289), .052, .006, "glas", sides))
    if lod < 2:
        ring("Lichtring unter der Lupe", (.129, -.031, .279), .060, .052, .004,
             "kunststoff_weiss", sides)
        cylinder("Zinnrolle", (-.028, -.115, .022), .031, .038, "alu", sides)
        for z in (.007, .040):
            ring("Spulenscheibe", (-.028, -.115, z), .039, .011, .008, grey, sides)
        tube("Kolbenleitung", [a, (.202, -.046, .124), (.212, -.048, .073), (.206, .090, .033),
                              (.151, .136, .026), (-.043, .136, .040)], .004, dark, 6)
    else:
        cylinder("Zinnrolle", (-.028, -.115, .023), .039, .039, "alu", sides)
    p("Kleine Platine", (-.116, -.124, .006), (.085, .047, .012), "pcb_gruen")
    if lod == 0:
        p("Integrierter Schaltkreis", (-.120, -.124, .016), (.034, .020, .009),
          "pcb_schwarz", .001)
        for i in range(12):
            x, y = -.116 + .032 * cos(tau * i / 12), -.124 + .019 * sin(tau * i / 12)
            cylinder("Lötauge", (x, y, .013), .0023, .002, "gold", 6)


def build():
    levels("solder_station", detail)
