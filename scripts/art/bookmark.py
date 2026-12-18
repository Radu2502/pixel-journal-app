"""The bookmark: the ribbon that keeps the page open.

One static drawing, and the one object that is *on* the book rather than beside
it. It comes out of the SPINE — x[144..155], where a ribbon is actually sewn
into a book — from under the head, crosses the gutter on the slant, and falls
straight down the writing leaf's inner margin to a forked tail on the desk past
the foot. It was down the outer margin of the drawing leaf before, which is a
place nothing holds a ribbon: a bookmark hanging off the fore-edge is a ribbon
lying on a page, not one sewn into a book.

It never touches a flat zone. The fall is in the six grains of inner margin
between the gutter and where she writes, and the slant at the top is over the
spine, which carries nothing but ornament.

Lit from the top right like everything else: the lit side of the ribbon is the
right one, the shaded side the left, and a crease every seventh row catches the
light in `leather-light`.
"""
from . import Canvas, deliver
from . import book_layout

L = book_layout()
RIBBON_W = 3
BELOW = 12                             # grains past the foot: the fork clears the window at 1920x950, and is cut at the minimum, which is wanted
HEAD = L['BOOK_EDGE'] + 2              # first row: just clear of the head band
SLANT = 11                             # rows the ribbon takes to cross the gutter
DRIFT = 10                             # grains it travels right while it does
W = RIBBON_W + DRIFT + 2               # room for the slant and an outline both sides
H = L['BOOK_H'] - HEAD + BELOW
TAIL = 5                               # the fork, in rows

# Where the ribbon leaves the spine, in the drawing's own columns. Column 1 is
# the spine end; the fall lands at 1 + DRIFT, which the placement puts in the
# writing leaf's inner margin.
FROM_X = 1


def _run(c, x0, y, lit_crease):
    for k in range(RIBBON_W):
        tone = 'wax'
        if k == 0:
            tone = 'wax-shade'          # the far side from the candle
        if k == RIBBON_W - 1 and lit_crease:
            tone = 'leather-light'      # a crease catching the light
        c.put(x0 + k, y, tone)


def ribbon():
    c = Canvas(W, H)
    foot = L['BOOK_H'] - HEAD
    for y in range(H - TAIL):
        if y < SLANT:
            # Out of the gutter on the slant. It leaves flat for two rows —
            # cloth coming out from between pages does not turn at once — then
            # travels a grain a row, which at 4px reads as a drape rather than
            # as a staircase.
            x0 = FROM_X + max(0, y - 2)
        else:
            x0 = FROM_X + DRIFT
        # Below the book it lies on the desk and drifts a grain to the left.
        if y >= foot + 2:
            x0 -= 1
        _run(c, x0, y, y % 7 == 0)
    # The forked tail: the two points left after the middle is cut away.
    x0 = FROM_X + DRIFT - 1
    for i in range(TAIL):
        y = H - TAIL + i
        if i < 2:
            c.put(x0, y, 'wax-shade'); c.put(x0 + 1, y, 'wax'); c.put(x0 + 2, y, 'wax')
        else:
            c.put(x0, y, 'wax-shade'); c.put(x0 + 2, y, 'wax')
    c.outline_around()
    return c


def build(anchors):
    return deliver('bookmark', ribbon(), anchors, expect=(W, H))
