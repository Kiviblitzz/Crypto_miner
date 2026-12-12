"""Wandverteiler mit FI, Reihenklemmen und zwölf einzeln schaltbaren Automaten."""
import bpy
from lib import build_levels, cylinder, empty, join, rounded_box
from lib.neu_technik import FRONT, digits, display, panel


def detail(lod):
    stage = bpy.data.objects["breaker_box"+(f"_lod{lod}" if lod else "")]
    panel("Montageboden", (0, -.009, .350), (.5, .018, .70), "lack_grau")
    for x in (-.242, .242):
        panel("Wandfalz", (x, -.066, .350), (.016, .131, .70), "blech_weiss")
    for z in (.010, .690):
        panel("Stirnfalz", (0, -.068, z), (.476, .132, .020), "blech_weiss")
    door = empty("door" if lod == 0 else f"Tür_{lod}", (-.232, -.124, .35), stage)
    parts = []
    for z, h in ((-.233, .178), (.281, .100)):
        parts.append(panel("Türfeld", (.232, -.004, z), (.469, .012, h), "blech_weiss"))
    for x in (.018, .446):
        parts.append(panel("Türsteg", (x, -.004, .0435), (.043, .012, .375), "blech_weiss"))
    parts.append(panel("Schwenkriegel", (.435, -.012, -.071), (.031, .008, .075), "gusseisen"))
    join(parts, "Türfüllung").parent = door
    panel("Sichtfenster", (.232, -.004, -.007), (.395, .004, .486), "glas").parent = door
    for z in (.355, .520):
        panel("Hutschiene", (0, -.030, z), (.437, .026, .034), "zink")
    if lod:
        panel("Automatenreihe", (0, -.056, .355), (.401, .067, .095), "kunststoff_beige")
        for i in range(12 if lod == 1 else 6):
            x = ((i+.5)/(12 if lod == 1 else 6)-.5)*.402
            panel("Kipphebel", (x, -.094, .364), (.023, .016, .020), "kunststoff_grau")
        panel("FI-Schutzschalter", (-.148, -.055, .520), (.101, .069, .106), "kunststoff_beige")
        panel("FI-Koppelhebel", (-.148, -.099, .534), (.066, .018, .025), "kunststoff_rot")
        return
    main = empty("main", (-.148, -.055, .520), stage)
    rounded_box("Hauptschaltergehäuse", (0, 0, 0), (.102, .068, .107), "kunststoff_beige",
                radius=.004, segments=1).parent = main
    panel("Hauptschaltergriff", (0, -.044, .014), (.066, .024, .025), "kunststoff_rot").parent = main
    panel("Prüftaste", (.025, -.036, -.024), (.013, .007, .013), "kunststoff_gelb").parent = main
    for i in range(12):
        breaker = empty("breaker_"+str(i), ((i-5.5)*.034, -.055, .355), stage)
        parts = [rounded_box("Automat", (0, 0, 0), (.032, .067, .10), "kunststoff_beige",
                             radius=.002, segments=1),
                 panel("Schaltkulisse", (0, -.035, .004), (.024, .005, .038), "kunststoff_grau")]
        for z in (-.037, .038):
            parts.append(cylinder("Klemmschraube", (0, -.035, z), .004, .003, "zink", 8, FRONT))
        join(parts, "Schaltergehäuse").parent = breaker
        pivot = empty("lever_"+str(i), (0, -.038, .002), breaker)
        panel("Kipphebel", (0, -.007, .010), (.023, .016, .017), "kunststoff_schwarz").parent = pivot
        display("label_"+str(i), (0, -.039, -.059), (.029, .014), "kunststoff_weiss").parent = breaker
        digits("Stromkreis", ((i-5.5)*.034, -.095, .296), f"{i+1:02}", .010, "blech_schwarz")
        cylinder("led_"+str(i), (0, -.036, -.021), .0032, .0028, "led_gruen", 8, FRONT).parent = breaker
    panel("Bezeichnungsleiste", (0, -.090, .296), (.416, .004, .021), "lack_grau")
    for j in range(5):
        x = .008+j*.039
        panel("Reihenklemme", (x, -.051, .52), (.034, .046, .073), "kunststoff_blau")
        cylinder("Klemmenkopf", (x, -.075, .537), .005, .004, "zink", 8, FRONT)


def build():
    build_levels("breaker_box", detail)
