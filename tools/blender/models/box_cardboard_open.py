from functools import partial

from lib.hardware import build_levels
from lib.moebel_a import carton


def build():
    build_levels("box_cardboard_open", partial(carton, opened=True))
