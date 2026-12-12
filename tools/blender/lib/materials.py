import bpy

# sRGB-Farben für die Vorschau. Die Engine setzt die PBR-Werte.
PALETTE = {
    "blech_schwarz": 0x34383E, "blech_weiss": 0xD5D4CD, "alu": 0xA6ADB3,
    "stahl": 0x78818B, "kunststoff_schwarz": 0x24272B,
    "kunststoff_grau": 0x5D646D, "kunststoff_weiss": 0xDDDCD3,
    "gummi": 0x1E2022, "glas": 0xA1B3B7, "pcb_gruen": 0x325F48,
    "pcb_schwarz": 0x35383A, "kupfer": 0xB97550, "gold": 0xCB9D48,
    "holz": 0x8A5A33, "stoff": 0x777168, "karton": 0xAA8A61,
    "led_gruen": 0x3DDC84, "led_rot": 0xFF4D4F, "led_gelb": 0xFFC53D,
    "led_blau": 0x518CFF, "bildschirm": 0x566C80,
}
EXTRA_MATERIALS = {
    "lack_rot": 0xC23B2E, "lack_blau": 0x2F5F9E, "lack_gelb": 0xE0B23A,
    "lack_gruen": 0x3F7A4E, "lack_orange": 0xD9772B, "lack_grau": 0x8C9399,
    "edelstahl": 0xB4B9BD, "chrom": 0xD8DCDF, "messing": 0xB99A52,
    "gusseisen": 0x3A3C3F, "zink": 0x9FA6AA, "holz_hell": 0xC9A674,
    "holz_dunkel": 0x5A3D28, "spanplatte": 0xC8B48C, "kunststoff_rot": 0xB8403A,
    "kunststoff_blau": 0x3B62A8, "kunststoff_gelb": 0xD8B13C, "kunststoff_beige": 0xCFC6B0,
    "stoff_blau": 0x4A5E7A, "stoff_rot": 0x8E4A42, "stoff_beige": 0xB9AE98,
    "leder_schwarz": 0x26231F, "papier": 0xE8E4D8, "keramik": 0xE9E7E0,
    "beton": 0x9A9A94, "schaumstoff": 0x3B3D40, "glas_dunkel": 0x2A3338, "folie": 0xCFD8DA,
    "blatt": 0x4B6742,
    "figur_haut": 0xC69A7F, "figur_haar": 0x352C28,
    "figur_oberteil": 0x49555C, "figur_hose": 0x39464E,
    "figur_schuh": 0x252A2C, "figur_weste": 0xCA792E,
    "figur_helm": 0xD6B05C, "figur_streifen": 0xD9DAD2,
}

ROUGHNESS = dict(lack_rot=.38, lack_blau=.38, lack_gelb=.38, lack_gruen=.38, lack_orange=.38,
                 lack_grau=.40, edelstahl=.28, chrom=.08, messing=.30, gusseisen=.70, zink=.50,
                 holz_hell=.60, holz_dunkel=.60, spanplatte=.80, kunststoff_rot=.50,
                 kunststoff_blau=.50, kunststoff_gelb=.50, kunststoff_beige=.52, stoff_blau=.90,
                 stoff_rot=.90, stoff_beige=.90, leder_schwarz=.55, papier=.85, keramik=.20,
                 beton=.85, schaumstoff=.95, glas_dunkel=.15, folie=.15)
METALS = {"edelstahl", "chrom", "messing", "gusseisen", "zink", "stahl", "alu", "kupfer", "gold"}


def material(name):
    rgb = (PALETTE | EXTRA_MATERIALS)[name]
    existing = bpy.data.materials.get(name)
    if existing is not None:
        return existing
    mat = bpy.data.materials.new(name)
    srgb = [(rgb >> shift & 255) / 255 for shift in (16, 8, 0)]
    color = [v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in srgb]
    mat.diffuse_color = (*color, 1)
    mat.use_backface_culling = True
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    # Mit glTF-Standardwerten bleibt im GLB nur die Grundfarbe.
    shader.inputs["Metallic"].default_value = 1
    shader.inputs["Roughness"].default_value = 1
    return mat

