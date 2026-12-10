from lib.geometry import box, cylinder, empty, join
from lib.moebel_b import face, glass, levels

WHITE = "blech_weiss"
GREY = "kunststoff_grau"
DARK = "kunststoff_schwarz"


def _detail(lod, stage):
    edge = (.003, .001, 0)[lod]
    box("Rückwand", (0, -.006, .35), (.50, .012, .70), WHITE, edge)
    for x in (-.244, .244):
        box("Seitenfalz", (x, -.066, .35), (.012, .126, .70), WHITE, edge)
    for z in (.008, .692):
        box("Abschlussblech", (0, -.068, z), (.48, .124, .016), WHITE, edge)

    door = empty("door" if lod == 0 else f"Tür_{lod}", (-.232, -.124, .35), stage)
    panels = []
    for z, height in ((-.202, .252), (.195, .266)):
        panels.append(box("Türblech", (.232, -.004, z), (.474, .010, height), WHITE, edge))
    panels += [box("Fenstersteg", (x, -.004, -.007), (.026, .010, .146), WHITE, edge)
               for x in (.008, .456)]
    panels.append(box("Vierteldrehverschluss", (.412, -.013, -.146), (.035, .006, .026),
                      DARK, edge))
    if lod < 2:
        panels.append(box("Einsteckkarte", (.232, -.010, .230), (.124, .002, .033),
                          "kunststoff_weiss", edge))
        for z in (-.222, .222):
            panels.append(cylinder("Scharnier", (-.004, 0, z), .008, .050, "stahl",
                                   (12, 8)[lod]))
    join(panels, "Türfüllung").parent = door
    glass(box("Sichtfenster", (.232, -.004, -.007), (.424, .004, .145), "glas", 0)).parent = door

    for z in (.355, .520) if lod == 0 else (.355,):
        box("Hutschiene", (0, -.021, z), (.43, .014, .035), "stahl", edge)
        if lod == 0:
            for lip in (-.019, .019):
                box("Schienenfalz", (0, -.028, z + lip), (.43, .013, .004), "alu", 0)
    if lod > 0:
        box("Schalterreihe", (0, -.056, .355), (.393, .064, .091), "kunststoff_weiss", edge)
        for i in range(12):
            box("Schaltergriff", ((i - 5.5) * .034, -.095, .367), (.022, .016, .020), DARK, 0)
        return

    main = empty("main", (-.148, -.055, .520), stage)
    box("Hauptschaltergehäuse", (0, 0, 0), (.098, .066, .097), GREY, edge).parent = main
    box("Hauptschaltergriff", (0, -.044, .014), (.065, .024, .026), DARK, edge).parent = main
    for i in range(12):
        x = (i - 5.5) * .034
        breaker = empty(f"breaker_{i}", (x, -.055, .355), stage)
        casing = [box("Automat", (0, 0, 0), (.032, .065, .092), "kunststoff_weiss", .002),
                  box("Hebelmulde", (0, -.034, .005), (.023, .004, .036), GREY, .001)]
        for z in (-.035, .035):
            casing.append(cylinder("Kontaktschraube", (0, -.033, z), .0038, .002,
                                   "stahl", 8, (0, -1, 0)))
        join(casing, "Schaltergehäuse").parent = breaker
        lever = empty(f"lever_{i}", (0, -.038, .002), breaker)
        box("Kipphebel", (0, -.006, .009), (.021, .014, .017), DARK, .002).parent = lever
        face(f"label_{i}", (0, -.039, -.059), (.029, .014), "kunststoff_weiss", breaker)
        cylinder(f"led_{i}", (0, -.036, -.021), .0032, .0028, "led_gruen", 8,
                 (0, -1, 0)).parent = breaker
    box("Beschriftungsträger", (0, -.091, .296), (.413, .003, .020), GREY, .001)


def build():
    levels("breaker_box", _detail)
