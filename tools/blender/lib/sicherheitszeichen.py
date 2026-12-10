"""Flache Piktogramme aus Geometrie, Vorderseite nach -Y."""

from .geometry import mesh


def zeichen(name, x, y, z, mass, flaechen, mat="kunststoff_weiss"):
    punkte, kanten = [], []
    for flaeche in flaechen:
        start = len(punkte)
        punkte.extend((px*mass, 0, pz*mass) for px, pz in flaeche)
        kontur = tuple(range(start, len(punkte)))
        orientierung = sum(ax*bz-bx*az for (ax, az), (bx, bz)
                           in zip(flaeche, flaeche[1:] + flaeche[:1]))
        kanten.append(kontur if orientierung > 0 else kontur[::-1])
    return mesh(name, punkte, kanten, mat, (x, y, z))


def warnspannung(x, y, z, mass, lod):
    zeichen("Warnschild", x, y, z, mass,
            [((-.50, -.36), (.50, -.36), (0, .51))], "figur_helm")
    if lod < 2:
        zeichen("Dreiecksrand", x, y-.001, z, mass, [
            ((-.45, -.333), (.45, -.333), (.404, -.305), (-.404, -.305)),
            ((-.45, -.333), (-.404, -.305), (0, .394), (0, .451)),
            ((.45, -.333), (.404, -.305), (0, .394), (0, .451)),
        ], "blech_schwarz")
    zeichen("Blitz", x, y-.002, z, mass, [
        ((-.02, .23), (.15, .23), (.018, .035), (.138, .035),
         (-.10, -.247), (-.046, -.052), (-.136, -.052)),
    ], "blech_schwarz")
