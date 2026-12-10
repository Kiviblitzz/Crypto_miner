from lib.geometry import box, cylinder, slats, tube
from lib.hardware import build_levels, fan


def _gpu(lod):
    black, plastic = "blech_schwarz", "kunststoff_schwarz"
    bevel = .002 if lod == 0 else .001 if lod == 1 else 0
    segments = 2 if lod == 0 else 1

    def plate(name, at, size, mat=black):
        return box(name, at, size, mat, bevel, segments)

    plate("Backplate", (.004, .001, .003), (.254, .100, .006))
    plate("Leiterplatte", (.003, .006, .008), (.256, .098, .003), "pcb_schwarz")
    plate("PCIe-Zunge", (-.057, -.049, .008), (.086, .010, .003), "pcb_gruen")
    if lod < 2:
        slats("Goldkontakte", (-.073, -.050, .008), (.0014, .0055, .0034),
              "gold", (25, 12)[lod], (.002, .0043)[lod])
        slats("Goldkontakte kurz", (-.022, -.050, .008), (.0014, .0055, .0034),
              "gold", (8, 4)[lod], (.002, .0043)[lod])
    else:
        plate("Goldkontakte", (-.059, -.051, .009), (.076, .006, .002), "gold")

    plate("Kühlerbasis", (.006, .002, .014), (.247, .088, .008), "alu")
    if lod < 2:
        slats("Alulamelle", (.009, .002, .020), (.0013, .092, .021), "alu",
              (42, 18)[lod], (.0056, .0132)[lod])
        for offset in ((-.008, 0, .008) if lod == 0 else (0,)):
            path = [(-.109, -.027, .018 + offset / 4),
                    (-.096, -.041, .018 + offset / 4),
                    (-.069, -.044 + offset, .018),
                    (.097, -.044 + offset, .018),
                    (.115, -.033 + offset, .018), (.119, -.012 + offset, .018)]
            tube("Heatpipe", path, .0026, "kupfer", 8 if lod == 0 else 5)

    # Abdeckung mit offenem Lüfterkanal und abgeschrägten Außenkanten.
    for y in (-.047, .047):
        plate("Längsschiene", (.009, y, .033), (.252, .012, .014), plastic)
        if lod == 0:
            plate("Abdeckungsfalz", (.008, y, .037), (.228, .004, .005), "kunststoff_grau")
    for x in (-.106, .009, .123):
        plate("Lüfterbrücke", (x, 0, .033), (.024, .100, .014), plastic)
    for i, x in enumerate((-.051, .067)):
        fan(f"fan{i}", (x, 0, .033), .091, .011, (0, 0, 1), lod, frame=lod < 2)

    # Doppelslot-Blende mit versenkten, gestapelten Portöffnungen.
    if lod == 0:
        def bracket_bar(y0, y1, z0, z1):
            box("Slotblech", (-.1338, (y0 + y1) / 2, (z0 + z1) / 2),
                (.0024, y1 - y0, z1 - z0), "stahl", .0004)

        for z0, z1 in ((0, .011), (.022, .026), (.035, .040)):
            bracket_bar(-.055, .055, z0, z1)
        ports = (-.032, -.009, .014, .037)
        gaps = [(-.055, ports[0] - .008), (ports[-1] + .008, .055)]
        gaps += [(a + .008, b - .008) for a, b in zip(ports, ports[1:])]
        for y0, y1 in gaps:
            bracket_bar(y0, y1, .011, .022)
        bracket_bar(-.055, -.044, .026, .035)
        bracket_bar(.044, .055, .026, .035)
        for i in range(-5, 6):
            bracket_bar(i * .008 - .0015, i * .008 + .0015, .026, .035)
        for y in ports:
            box("Buchsenkörper", (-.129, y, .0165), (.006, .015, .010), plastic, .001)
            box("Kontaktzunge", (-.1325, y, .016), (.003, .011, .002), "pcb_schwarz", 0)
    else:
        plate("Slotblech", (-.132, 0, .020), (.006, .110, .040), "stahl")
    plate("Stromstecker", (.082, .043, .023), (.032, .022, .015), plastic)
    if lod == 0:
        for z in (.020, .025):
            slats("Buchsenkammern", (.082, .054, z), (.004, .002, .003),
                  "kunststoff_grau", 4, .006)
        for x in (-.104, .115):
            for y in (-.037, .037):
                cylinder("Backplate-Schraube", (x, y, .001), .0025, .002, "stahl", 8)


def build():
    build_levels("gpu_dual", _gpu)

