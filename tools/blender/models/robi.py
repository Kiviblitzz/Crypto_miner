from mathutils import Vector

from lib.geometry import box, cylinder, empty, join, tube
from lib.nachtrag import branch


def bot(lod):
    edge = (.012, .006, 0)[lod]
    sides = (20, 12, 6)[lod]
    white, dark = "blech_weiss", "kunststoff_schwarz"
    box("Stoßfänger", (0, 0, .081), (.245, .296, .049), "gummi", edge)
    box("Fahrgestell", (0, .010, .123), (.244, .285, .078), white, edge)
    box("Akkufach", (0, .049, .167), (.184, .155, .046), "kunststoff_grau", edge)
    box("Frontzierleiste", (0, -.133, .127), (.161, .010, .018), "gold", .003 if lod < 2 else 0)
    for sign, side in ((-1, "l"), (1, "r")):
        wheel = empty("spin_wheel_" + side, (sign * .134, -.038, .064))
        wheel.rotation_mode = "QUATERNION"
        wheel.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(Vector((sign, 0, 0)))
        cylinder("Reifen", (0, 0, 0), .064, .045, "gummi", sides).parent = wheel
        cylinder("Radnabe", (0, 0, .023), .038, .008, "alu", sides).parent = wheel
        if lod < 2:
            for dx, dy in ((-.019, 0), (.019, 0), (0, -.019), (0, .019)):
                cylinder("Nabenschraube", (dx, dy, .028), .0045, .0035, dark, 6).parent = wheel
    cylinder("Stützrolle", (0, .109, .025), .025, .030, dark, sides, (1, 0, 0))

    cylinder("Sensormast", (-.016, .017, .215), .029, .104, "stahl", sides)
    box("Sensorkopf", (-.016, -.010, .285), (.175, .121, .098), white, edge)
    box("Visier", (-.016, -.074, .289), (.149, .017, .054), dark, edge / 2)
    eyes = [box("Sensorfenster", (x, -.083, .291), (.029, .007, .019),
                "led_blau", .003 if lod < 2 else 0) for x in (-.053, .021)]
    join(eyes, "led_eye")
    if lod < 2:
        box("Sensorschlitz", (-.016, -.083, .273), (.028, .004, .004), "kunststoff_grau", 0)

    suffix = f"_lod{lod}" if lod else ""
    arm = empty("arm" + suffix, (.098, .032, .156))
    cylinder("Armgelenk", (0, 0, 0), .031, .027, "stahl", sides, (1, 0, 0)).parent = arm
    upper = box("Armstrebe", (.025, -.023, .039), (.028, .045, .088), "gold", edge / 3)
    upper.rotation_euler.x = -.52
    upper.parent = arm
    cylinder("Ellenbogen", (.025, -.044, .079), .022, .035, dark, sides, (1, 0, 0)).parent = arm
    box("Unterarm", (.025, -.080, .082), (.036, .081, .027), white, edge / 3).parent = arm
    for x in (.010, .041):
        box("Greiferfinger", (x, -.129, .082), (.011, .035, .023), dark, edge / 3).parent = arm


def dock(lod):
    edge = (.012, .006, 0)[lod]
    box("Ladestation", (-.241, .019, .115), (.451, .356, .230), "blech_schwarz", edge)
    box("Deckel", (-.241, .019, .231), (.443, .346, .028), "blech_weiss", edge)
    box("Ladeplatte", (.203, .010, .005), (.224, .340, .010), "gummi", edge / 3)
    box("Kabelkanal", (-.016, .119, .017), (.223, .056, .034), "kunststoff_grau", edge)
    box("Anzeigefeld", (-.241, -.164, .174), (.155, .020, .054), "kunststoff_schwarz", edge / 2)
    box("led_dock", (-.241, -.175, .174), (.108, .008, .016), "led_gruen", edge / 4)
    for x in (.184, .214, .244):
        box("Ladekontakt", (x, .051, .012), (.012, .067, .004), "gold", 0)
    if lod < 2:
        for x in (-.407, -.075):
            box("Schutzbügel", (x, -.156, .126), (.025, .030, .135), "stahl", edge)
        tube("Ladeleitung", [(-.050, .163, .061), (-.032, .173, .037),
                            (.019, .185, .031), (.111, .162, .025)], .009, "gummi", 6)


def build():
    branch("bot", bot, (.24, 0, 0))
    branch("dock", dock)
