"""The desk: the floor the wood tiles were laid into, and now the whole of it.

`buget-vizual` asked for three tiles of 64x64px — 16x16 grains — horizontal
fibre as one-cell lines, a knot about every two screens, bleeding off every
edge. The desk is drawn for 2560x1440, and on a smaller screen only wood is
lost.

THE FIBRE IS THE FLOOR'S, NOT THE TILE'S, and that is the correction of 2
September. It was drawn once per tile and laid down 40 times across and 23
down: at 64 pixels the eye reads the repeat long before it reads the wood, and
what stood on the desk was a pattern of blotches rather than a plank. The runs
are computed over the whole floor now, so no two places on the desk are the
same.

THE THREE TILES ARE GONE, deleted on 6 September. Once the fibre moved to the
floor they were crops of it, delivered as files and imported by nothing: the
application has only ever loaded `floor` and `floor-dark`. They were counted as
three of the nineteen, so the budget is two drawings lighter than its list —
the written reversal that owes is owed at the next decision, not here.

LIGHT COMES FROM THE TOP RIGHT, so a plank has a relief and not only a colour:
the upper face of each plank — the one that faces the lamp — is one step lighter
than its body, the seam beneath it one step darker, and where a plank ends the
face to the right of the joint is lit and the one to its left is shaded. Steps
in the seventeen, never an interpolation: decizii 47.

What ships is one drawing, `floor`, at 640x360 grains, with the lamp's disc
stepped into it by a tone map. The tone map is not a fourth drawing — it is the
same floor lying inside and outside the light. Three rings, hard-edged, because
the budget allows one light and forbids every gradient: `wood-light` under the
candle, `wood` where the book lies, `wood-shade` beyond it. The disc is centred
on the lamp, position B of contract §5 — the right band, level with the top of
the book — and that point is written into `anchors.json` so the lamp stands
where the light says it does.
"""
from . import Canvas, L, wear, deliver, rgba

TILE = 16
FLOOR_W, FLOOR_H = 640, 360  # 2560x1440 at the grain, buget-vizual
PLANK_H = TILE               # a plank is one course of tiles tall
PLANK_LEN = 13               # tiles, before it ends and the next begins
STAGGER = 5                  # tiles each course shifts its joints by

# The lamp, in grains from the floor's top-left. The floor is centred on the
# viewport and so is the book, so the book's right edge sits at FLOOR_W/2 +
# BOOK_W/2 and its top at FLOOR_H/2 - BOOK_H/2. The lamp stands 24 grains
# into the right band — visible from 1366 wide, where the band is 21 grains
# and the lamp is cut by the edge, which is one of the five techniques.
LAMP_X = FLOOR_W // 2 + L['BOOK_W'] // 2 + 24
LAMP_Y = FLOOR_H // 2 - L['BOOK_H'] // 2 + 30

# Radii of the three rings, in grains. The first is the disc the lamp throws;
# the second holds the whole book and the heading above it, so neither the page
# nor her date lies half in shadow — at 330 the date's first word did.
LIT_R = 72
MID_R = 370

# The night over the room, and how far the lamp pushes it back. The reference is
# the mock: a pool of light about 180 across the desk with the lamp burning and
# about 140 without it. Those are the mock's pixels over a 640-wide picture of a
# whole screen; here a grain is a quarter of a screen pixel, so the same
# fraction of a 1920 window is 260 and 200 — measured on the capture rather than
# copied, because at 180 the book itself sat outside the pool and the two states
# differed only in the far left band. The room is never pitch dark either way: a
# journal she cannot find on the desk is not atmosphere, it is a fault.
#
# The darkness is dithered rather than faded: two bands, each one step down the
# wood ramp, with the grains of the step scattered by distance so the edge of
# the pool is a texture and not a ring drawn round the lamp (decizii 47).
NIGHT_R = {'aprinsa': 260, 'stinsa': 200}
NIGHT_FADE = 34      # grains a band takes to go from none of the step to all of it

# One step down the ramp. `outline` is the floor, and nothing goes below it.
DARKER = {
    'wood-light': 'wood',
    'wood': 'wood-shade',
    'wood-shade': 'outline',
    'outline': 'outline',
}

# The roles a surface is drawn in, and the tones each ring paints them with.
# `lip` is the plank's lit upper face; under the lamp it cannot go lighter
# than the body, and it does not need to — nothing is edge-lit directly beneath
# the flame.
ROLES = {
    'lit': {'lip': 'wood-light', 'base': 'wood-light', 'grain': 'wood', 'seam': 'wood-shade'},
    'mid': {'lip': 'wood-light', 'base': 'wood', 'grain': 'wood-shade', 'seam': 'outline'},
    'far': {'lip': 'wood', 'base': 'wood-shade', 'grain': 'outline', 'seam': 'outline'},
}
# The floor is authored in the 'mid' roles; the other rings are remaps of it.
AUTHORED = ROLES['mid']

# The knot: rings of grain around a dark eye, lying in one plank.
KNOT = [
    '................',
    '................',
    '.....GGGGGG.....',
    '....G......G....',
    '...G..SSSS..G...',
    '...G.S....S.G...',
    '...G.S.GG.S.G...',
    '...G.S....S.G...',
    '...G..SSSS..G...',
    '....G......G....',
    '.....GGGGGG.....',
    '................',
    '................',
    '................',
    '................',
    '................',
]
# Where it lies, in tiles: the left band, which a 1920 screen shows and a 1366
# one does not.
KNOT_AT = (FLOOR_W // 2 // TILE - 12, FLOOR_H // 2 // TILE + 3)


def joint_columns(row):
    """The grain columns where a plank ends, in this course."""
    return {(col * TILE) for col in range(-(-FLOOR_W // TILE))
            if (col + row * STAGGER) % PLANK_LEN == 0}


def fibre(base):
    """Horizontal runs, 6..14 grains, all lying the same way, over the whole
    floor. Never across a joint and never on the plank's lit lip or its seam:
    fibre drawn over the relief takes the relief away."""
    for y in range(FLOOR_H):
        within = y % PLANK_H
        if within in (0, PLANK_H - 1):
            continue
        joints = joint_columns(y // PLANK_H)
        x = 0
        while x < FLOOR_W:
            if wear(x, y, 1) < 0.055:
                length = 6 + int(wear(x, y, 2) * 9)
                end = x + length
                # A run stops at the joint rather than crossing it, which is
                # what makes the joint read as two planks and not as a line
                # drawn over one.
                for j in joints:
                    if x < j <= end:
                        end = j - 1
                if end > x:
                    base.hline(x, end - 1, y, AUTHORED['grain'])
                x = end + 3
            else:
                x += 1


def relief(base):
    """The light on the planks: the upper face lit, the seam under it dark, and
    at a joint the face to the right of it lit, the one to its left shaded."""
    for y in range(FLOOR_H):
        within = y % PLANK_H
        if within == 0:
            base.hline(0, FLOOR_W - 1, y, AUTHORED['lip'])
        elif within == PLANK_H - 1:
            base.hline(0, FLOOR_W - 1, y, AUTHORED['seam'])
    for row in range(-(-FLOOR_H // PLANK_H)):
        for j in joint_columns(row):
            for y in range(row * PLANK_H, min((row + 1) * PLANK_H, FLOOR_H)):
                base.put(j, y, AUTHORED['seam'])
                if j - 1 >= 0:
                    base.put(j - 1, y, AUTHORED['grain'])
                if j + 1 < FLOOR_W and y % PLANK_H not in (0, PLANK_H - 1):
                    base.put(j + 1, y, AUTHORED['lip'])


def knot(base):
    x0, y0 = KNOT_AT[0] * TILE, KNOT_AT[1] * TILE
    for y, row in enumerate(KNOT):
        for x, ch in enumerate(row):
            if ch == 'G':
                base.put(x0 + x, y0 + y, AUTHORED['grain'])
            elif ch == 'S':
                base.put(x0 + x, y0 + y, AUTHORED['seam'])


def authored_floor():
    base = Canvas(FLOOR_W, FLOOR_H)
    base.rect(0, 0, FLOOR_W, FLOOR_H, AUTHORED['base'])
    fibre(base)
    relief(base)
    knot(base)
    return base


def ring_of(x, y):
    dx, dy = x - LAMP_X, y - LAMP_Y
    d2 = dx * dx + dy * dy
    if d2 < LIT_R * LIT_R:
        return 'lit'
    if d2 < MID_R * MID_R:
        return 'mid'
    return 'far'


def night(x, y, radius):
    """How many steps darker this grain is: 0 inside the pool, 1 in the room,
    2 in the corners, with a dithered band at each edge."""
    dx, dy = x - LAMP_X, y - LAMP_Y
    d = (dx * dx + dy * dy) ** 0.5
    steps = 0
    for band in (0, 1):
        edge = radius + band * NIGHT_FADE * 2
        if d <= edge:
            break
        over = min((d - edge) / NIGHT_FADE, 1.0)
        # The hash decides per grain; `over` decides how many grains it decides
        # for. At the far end of a band every grain has taken the step.
        if wear(x, y, 21 + band) < over:
            steps += 1
        else:
            break
    return steps


def darken(px_by_tone, tone, steps):
    for _ in range(steps):
        tone = DARKER[tone]
    return tone


def compose():
    base = authored_floor()

    # Every ring, and then every ring one and two steps darker: the tone map is
    # not a new drawing, it is the same floor lying further from the light.
    by_hex = {}
    for ring, roles in ROLES.items():
        for steps in (0, 1, 2):
            by_hex[(ring, steps)] = {rgba(AUTHORED[k]): rgba(darken(None, roles[k], steps))
                                     for k in AUTHORED}
    floors = {}
    counts = {'lit': 0, 'mid': 0, 'far': 0}
    for state, radius in NIGHT_R.items():
        floor = Canvas(FLOOR_W, FLOOR_H)
        for y in range(FLOOR_H):
            for x in range(FLOOR_W):
                ring = ring_of(x, y)
                if state == 'aprinsa':
                    counts[ring] += 1
                p = base.px[x, y]
                floor.px[x, y] = by_hex[(ring, night(x, y, radius))].get(p, p)
        floors[state] = floor
    return floors, counts


def build(anchors):
    floors, counts = compose()
    ok = True
    ok &= deliver('floor', floors['aprinsa'], anchors, points={'lamp': {'x': LAMP_X, 'y': LAMP_Y}})
    ok &= deliver('floor-dark', floors['stinsa'], anchors, points={'lamp': {'x': LAMP_X, 'y': LAMP_Y}})
    total = sum(counts.values())
    print('      disc: ' + ', '.join(f'{k} {v * 100 / total:.1f}%' for k, v in counts.items())
          + f'; lampa la ({LAMP_X},{LAMP_Y}), nodul la dala {KNOT_AT}')
    return ok
