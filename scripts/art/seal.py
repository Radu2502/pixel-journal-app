"""The wax seal: the mark of a day she wrote on.

One static drawing, 11×11 grains, seen from above like everything on the
desk. A blob of wax pressed flat — the edge irregular, since wax does not
pour round — with the impression in it: a ring and a heart of it pressed
deeper, read as `wax-shade`. Lit from the top-right like the rest, so the
`wax-shade` crescent is bottom-left and the one highlight top-right. Its
reds sit under the page's value, as the budget asks of the one saturated
thing in the decor.
"""
from . import Canvas, deliver, grid

ROWS = [
    '....OOOO...',
    '..OOwwwwO..',
    '.OwwwddwhO.',
    '.OwwdwwdwwO',
    'OwwdwwwwdwO',
    'OwsdwwwwdwO',
    'OwsdwwwwdwO',
    '.OswdwwdwO.',
    '.OsswddwsO.',
    '..OOsssOO..',
    '....OOO....',
]
# The impression is the ring of `d`, the same tone as the shade: what a press
# leaves is a deeper line, and depth on the desk is always one tone down.
LEGEND = {'O': 'outline', 'w': 'wax', 's': 'wax-shade', 'd': 'wax-shade', 'h': 'parchment-deep'}


def seal():
    return grid(ROWS, LEGEND)


def build(anchors):
    return deliver('seal', seal(), anchors, expect=(11, 11))
