"""The flame over the lamp's wick — the one thing in the application that loops.

It was built beside the lamp, in `lamp.py`, and stayed here when the lamp left:
since 7 September the lamp is a PixelLab asset committed as a PNG (decizii 49)
and the flame is not, because it is **three frames over a named point**. A
generated sprite cannot be three frames that keep one centre, and the centre is
the whole of what has to stay true between them — `Lamp.tsx` stands each frame
on the wick the lamp's own anchor records.

Three of the nineteen drawings' budget line is "flacăra în 2–3 cadre"; this is
that line, and it did not move when the lamp under it did.
"""
from . import Canvas, deliver, wear


# THE FLAME, REDRAWN AT THE LAMP'S SCALE and still three frames — the same
# animation, the same period, the same rule that it is the only thing in the
# application that loops. It was 9 grains across beside a lamp of 33; at 120 it
# would have been a spark. Seen from above a flame has no teardrop: it is a
# rounded body of light, and what moves is its edge.
#
# Built rather than typed, for the reason the feather is: three hand-typed grids
# of 19 rows are three things to keep in step, and the thing that has to stay
# true between the frames is the centre, not the outline.
FLAME_W = FLAME_H = 21
FLAME_CX = FLAME_CY = 10
FLAME_CORE = 5.6
FLAME_FRINGE = 8.4
FLAME_FRAMES = 3


def flame(frame):
    """One frame: a core of `flame`, the only place that tone is used, a `gold`
    fringe whose edge shifts frame to frame, and a few grains of `outline` on
    the shaded side — the soot, and what lets the audit's (e) hold for a flame."""
    c = Canvas(FLAME_W, FLAME_H)
    for y in range(FLAME_H):
        for x in range(FLAME_W):
            dx, dy = x - FLAME_CX, y - FLAME_CY
            r = (dx * dx + dy * dy) ** 0.5
            # The edge wobbles by a grain or two, differently in each frame and
            # smoothly around the circle: a hash per grain would boil.
            wobble = (wear(x // 3, y // 3, 30 + frame) - 0.5) * 2.2
            if r <= FLAME_CORE + wobble:
                c.put(x, y, 'flame')
            elif r <= FLAME_FRINGE + wobble:
                c.put(x, y, 'outline' if dx - dy < -6.5 else 'gold')
    return c

def build(anchors):
    ok = True
    for i in range(1, FLAME_FRAMES + 1):
        ok &= deliver(f'flame-{i}', flame(i), anchors,
                      points={'centre': {'x': FLAME_CX, 'y': FLAME_CY}})
    return ok
