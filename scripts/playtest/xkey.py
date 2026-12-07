# Echte Tastendrücke über X (XTEST) statt über Playwright/CDP – nur für PLAYTEST_ECHT=1 (lib.mjs, humanKeys).
# Warum: Tasten, die Playwright schickt, gehen an Chromes eigener Esc-Behandlung vorbei (Mausfang lösen). Gemessen in Runde 6b:
# per CDP gibt weder ein Esc beim Loslassen noch ein wiederholtes Esc die gefangene Maus frei – mit einer echten Tastatur schon.
#   python3 xkey.py hold <ms> [x y]   Esc drücken, ms halten, loslassen (Maus vorher auf x,y, damit das Chrome-Fenster die Taste bekommt)
#   python3 xkey.py down|up [x y]     nur drücken bzw. nur loslassen
#   python3 xkey.py move x y          nur die Maus setzen
import ctypes, sys, time

x11 = ctypes.cdll.LoadLibrary('libX11.so.6')
xt = ctypes.cdll.LoadLibrary('libXtst.so.6')
x11.XOpenDisplay.restype = ctypes.c_void_p
x11.XOpenDisplay.argtypes = [ctypes.c_char_p]
x11.XKeysymToKeycode.argtypes = [ctypes.c_void_p, ctypes.c_ulong]
x11.XFlush.argtypes = [ctypes.c_void_p]
x11.XCloseDisplay.argtypes = [ctypes.c_void_p]
xt.XTestFakeKeyEvent.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_int, ctypes.c_ulong]
xt.XTestFakeMotionEvent.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_ulong]

dpy = x11.XOpenDisplay(None)
if not dpy:
    sys.exit('xkey: kein X-Display (DISPLAY fehlt?)')
kc = x11.XKeysymToKeycode(dpy, 0xff1b)  # XK_Escape


def move(x, y):
    xt.XTestFakeMotionEvent(dpy, -1, int(x), int(y), 0)
    x11.XFlush(dpy)


def key(down):
    xt.XTestFakeKeyEvent(dpy, kc, 1 if down else 0, 0)
    x11.XFlush(dpy)


cmd, a = sys.argv[1], sys.argv[2:]
if cmd == 'move':
    move(a[0], a[1])
elif cmd == 'hold':
    if len(a) >= 3:
        move(a[1], a[2]); time.sleep(0.03)
    key(True); time.sleep(int(a[0]) / 1000); key(False)
elif cmd in ('down', 'up'):
    if len(a) >= 2:
        move(a[0], a[1]); time.sleep(0.03)
    key(cmd == 'down')
else:
    sys.exit(f'xkey: unbekannt {cmd}')
x11.XCloseDisplay(dpy)
