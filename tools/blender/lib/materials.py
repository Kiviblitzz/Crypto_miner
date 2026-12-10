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
    "blatt": 0x4B6742,
    "figur_haut": 0xC69A7F, "figur_haar": 0x352C28,
    "figur_oberteil": 0x49555C, "figur_hose": 0x39464E,
    "figur_schuh": 0x252A2C, "figur_weste": 0xCA792E,
    "figur_helm": 0xD6B05C, "figur_streifen": 0xD9DAD2,
}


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

