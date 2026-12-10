"""Budgets aus ART-DIRECTION 9. Die Tabelle gilt auch im Node-Manifest."""

BUDGETS = {
    "totalBytes": 25000000,
    "bytes": 400000,
    "triangles": [20000, 4000, 600],
    "classes": {"hand": [400000, 15000], "furniture": [400000, 8000], "figure": [1500000, 25000]},
    "models": {"gpu_dual": "hand"}
}


def limits(name):
    category = BUDGETS["models"].get(name)
    size, near = (BUDGETS["classes"][category] if category
                  else (BUDGETS["bytes"], BUDGETS["triangles"][0]))
    return size, (near, *BUDGETS["triangles"][1:])

