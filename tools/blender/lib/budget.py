"""Budgets aus ART-DIRECTION 9. Die Tabelle gilt auch im Node-Manifest."""

BUDGETS = {
    "totalBytes": 25000000,
    "bytes": 400000,
    "triangles": [20000, 4000, 600],
    "classes": {"hand": [400000, 15000], "furniture": [400000, 8000], "figure": [1500000, 25000]},
    "models": {
        "gpu_dual": "hand", "gpu_triple": "hand", "gpu_blower": "hand", "mainboard_atx": "hand",
        "cpu_cooler": "hand", "psu_atx": "hand", "desk": "furniture", "chair_office": "furniture",
        "bed": "furniture", "wardrobe": "furniture", "shelf_cellar": "furniture", "sofa": "furniture",
        "workbench": "furniture", "kitchenette": "furniture", "shelf_heavy": "furniture",
        "bookshelf": "furniture", "parts_drawers": "furniture", "stool": "furniture",
        "tool_cabinet": "furniture", "drinks_crate": "furniture", "bicycle": "furniture",
        "drying_rack": "furniture", "plant": "furniture"
    },
    "near": {
        "boiler": 1499, "ac_mobile": 1499, "ac_split": 1144, "cooler_crac": 1499,
        "rack_19": 1499, "roller_door": 1499, "person": 6000, "forklift": 6000,
        "pallet_rack": 6000, "barrel_set": 6000, "floor_vent_tile": 6000, "pdu_cabinet": 6000,
        "exit_sign": 6000, "cctv_camera": 6000, "hof_fassade": 8000, "pipe_bundle": 6000,
        "safety_board": 6000, "gewerbe_panorama": 8000, "poster_set": 6000,
        "wall_shelf_books": 6000, "ceiling_fan": 6000, "whiteboard": 6000,
        "vending_machine": 6000, "light_well": 6000, "fjord_panorama": 8000
    }
}


def limits(name):
    category = BUDGETS["models"].get(name)
    size, near = (BUDGETS["classes"][category] if category
                  else (BUDGETS["bytes"], BUDGETS["triangles"][0]))
    return size, (min(near, BUDGETS["near"].get(name, near)), *BUDGETS["triangles"][1:])

