from lib import box, build_levels, cylinder, fan, tube
from lib.technik_b import duese, panels, schutzkorb


def detail(lod):
    steel = panels(lod, "stahl", .006)
    for x in (-.400, .400):
        steel("Fundamentschiene", (x, 0, .029), (.145, .470, .058), "blech_schwarz")
        steel("Montagewinkel", (x, .058, .092), (.093, .230, .090))
    for x in (-.456, .456):
        steel("Rahmenholm", (x, -.043, .577), (.058, .296, .968))
    for z in (.111, 1.069):
        steel("Rahmenquerblech", (0, -.043, z), (.970, .296, .062))
    for x in (-.412, .412):
        for z in (.168, 1.008):
            steel("Eckzwickel", (x, -.078, z), (.131, .211, .124), "blech_schwarz")
    duese("Tiefer Lüfterkanal", (0, -.041, .588), .465, .429, .261, "blech_schwarz", (40, 20, 10)[lod])
    if lod < 2:
        duese("Einlauflippe", (0, -.174, .588), .455, .423, .022, "alu", (40, 20)[lod])
        schutzkorb("Schutzgitter", (0, -.179, .588), .428, lod, depth=.013)
    fan("blades", (0, -.057, .588), .8 / .86, .067, (0, -1, 0), lod, blades=6, frame=False)

    steel("Motorträger", (0, .125, .882), (.750, .089, .052))
    steel("Lagerstrebe", (0, .112, .588), (.71, .054, .044))
    for z, radius in ((.588, .091), (.875, .055)):
        cylinder("Riemenscheibe", (0, .182, z), radius, .022, "kunststoff_schwarz",
                 (24, 12, 8)[lod], (0, 1, 0))
    cylinder("Antriebsmotor", (0, .111, .875), .080, .136, "blech_schwarz",
             (24, 12, 8)[lod], (0, 1, 0))
    if lod < 2:
        tube("Antriebsriemen", [(-.09, .187, .586), (-.053, .187, .878),
                               (-.035, .187, .918), (.035, .187, .918),
                               (.053, .187, .878), (.09, .187, .586),
                               (.059, .187, .517), (-.059, .187, .517),
                               (-.09, .187, .586)], .008, "gummi", 6)
    if lod == 0:
        for z in (.848, .872, .896):
            box("Motorkühlrippe", (0, .111, z), (.169, .099, .006), "alu", .001)
        for x in (-.452, .452):
            for z in (.132, 1.050):
                cylinder("Rahmenschraube", (x, -.195, z), .009, .008, "alu", 8, (0, -1, 0))


def build():
    build_levels("fan_industrial", detail)
