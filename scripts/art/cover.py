"""The closed cover: leather, gilt edge, corner caps, clasp — "singura
suprafață pe măsura ornamentului".

Seen from above like the open book, so it is the front board and the spine
beside it, nothing of the page block: one leaf's width plus the spine plus
the edge band on both sides, the full height of the book. The board reuses
the open book's grammar — outline, two grains of gilt, the leather rim, the
same corner caps from the same die — and adds what only a closed book has: a
spine with five raised bands, a clasp on the fore-edge, and in the middle of
the board a tooled frame around the lozenge that the spine repeats small.

It is seen at opening and at exit. Until that ceremony exists it stands on
the one screen where the journal is shut: the window too small to open it.
"""
from . import Canvas, L, grid, wear
from .book import CORNER, CORNER_LIT, CORNER_ROWS, CORNER_UNLIT, EDGE_RIB, GLYPH, MOTIF

SPINE_W = L['SPINE'] + 4     # the spine is rounder shut than open
W = L['BOOK_EDGE'] * 2 + L['PAGE_W'] + SPINE_W
H = L['BOOK_H']
BANDS = 5                    # raised bands across the spine
FRAME_INSET = 26             # the tooled frame, in from the board's edge
CLASP_W, CLASP_H = 9, 16

LOZENGE_R = 18               # the big lozenge, tooled: |dx|+|dy| = R, two grains thick


def compose():
    c = Canvas(W, H)
    edge = L['BOOK_EDGE']
    board_x0 = SPINE_W

    # 1. The spine: dark leather, rounded by a lit strip on its right, five
    #    raised bands each a gilt-shade line with a shadow under it.
    c.rect(0, 0, SPINE_W, H, 'leather-shade')
    c.vline(SPINE_W - 2, 1, H - 2, 'leather')
    c.vline(0, 0, H - 1, 'outline')
    c.hline(0, SPINE_W - 1, 0, 'outline')
    c.hline(0, SPINE_W - 1, H - 1, 'outline')
    # the spine's outer corners are round: one grain off each, and the
    # outline steps in to close the shape
    for y in (0, H - 1):
        c.put(0, y, None)
        c.put(1, y, 'outline')
        c.put(0, 1 if y == 0 else H - 2, 'outline')
    for i in range(BANDS):
        y = CORNER + 4 + (H - 2 * (CORNER + 4)) * i // (BANDS - 1)
        c.hline(1, SPINE_W - 2, y - 1, 'gold-shade')
        c.hline(1, SPINE_W - 2, y, 'leather')
        c.hline(1, SPINE_W - 2, y + 1, 'outline')

    # 2. The board: the open book's edge — outline, two grains of gilt with
    #    ribs, a leather rim — then leather grained in long runs.
    for y in range(H):
        for x in range(board_x0, W):
            d_top, d_bottom, d_left, d_right = y, H - 1 - y, x - board_x0, W - 1 - x
            depth = min(d_top, d_bottom, d_left, d_right)
            if depth == 0:
                c.put(x, y, 'outline')
            elif depth == edge - 1:
                c.put(x, y, 'leather')
            elif depth < edge:
                vertical = min(d_top, d_bottom) <= min(d_left, d_right)
                lit = (d_top < d_bottom) if vertical else (d_right < d_left)
                along = ((x - board_x0) if vertical else y) - CORNER
                on_rib = along % EDGE_RIB in (0, 1)
                c.put(x, y, ('gold-mid' if on_rib else 'gold') if lit else ('gold-shade' if on_rib else 'gold-mid'))
            else:
                c.put(x, y, 'leather')
    # The board's grain: short horizontal runs, lying the same way as the desk's
    # and the spine's. It was vertical mottle — blotches wherever a hash fell
    # low — which at 4px reads as damp rather than as leather; corrected on
    # 2 September, with the light doing the shaping instead (decizii 47).
    for y in range(edge, H - edge):
        x = board_x0 + edge
        while x < W - edge:
            if wear(x, y, 4) < 0.07:
                end = min(x + 3 + int(wear(x, y, 9) * 5), W - edge)
                c.hline(x, end - 1, y, 'leather-shade')
                x = end + 3
            else:
                x += 1
    # the lit edge of the board, top-right, one grain inside the gilt
    c.hline(board_x0 + edge, W - edge - 1, edge, 'leather-light')
    c.vline(W - edge - 1, edge, H - edge - 1, 'leather-light')

    # 3. The tooled frame: a gilt-shade line, lit on the top and right sides.
    fx0, fy0, fx1, fy1 = board_x0 + FRAME_INSET, FRAME_INSET, W - 1 - FRAME_INSET, H - 1 - FRAME_INSET
    c.hline(fx0, fx1, fy0, 'gold-mid')
    c.vline(fx1, fy0, fy1, 'gold-mid')
    c.hline(fx0, fx1, fy1, 'gold-shade')
    c.vline(fx0, fy0, fy1, 'gold-shade')
    for x, y in ((fx0, fy0), (fx1, fy0), (fx0, fy1), (fx1, fy1)):
        c.rect(x - 1, y - 1, 3, 3, 'gold-mid')
        c.put(x, y, 'gold')

    # 4. The lozenge, large in the centre and the small one inside it.
    cx, cy = (fx0 + fx1) // 2, (fy0 + fy1) // 2
    for y in range(cy - LOZENGE_R - 1, cy + LOZENGE_R + 2):
        for x in range(cx - LOZENGE_R - 1, cx + LOZENGE_R + 2):
            d = abs(x - cx) + abs(y - cy)
            if d in (LOZENGE_R, LOZENGE_R - 1):
                # lit on the top-right sides, shaded on the bottom-left
                c.put(x, y, 'gold' if (x - cx) - (y - cy) > 0 else 'gold-shade')
            elif d == LOZENGE_R - 2 or d == LOZENGE_R + 1:
                c.put(x, y, 'leather-shade')     # the tooling's groove
    c.blit(grid(MOTIF, GLYPH), cx - 1, cy - 1)

    # 5. The corner caps, from the open book's die, and the clasp: a strap
    #    of gilt over the fore-edge, its catch a rivet in the middle.
    caps = ((board_x0, 0, False, False, CORNER_UNLIT), (W - CORNER, 0, True, False, CORNER_LIT),
            (board_x0, H - CORNER, False, True, CORNER_UNLIT), (W - CORNER, H - CORNER, True, True, CORNER_LIT))
    for x0, y0, flip_x, flip_y, legend in caps:
        rows = [r[::-1] for r in CORNER_ROWS] if flip_x else list(CORNER_ROWS)
        if flip_y:
            rows = rows[::-1]
        c.blit(grid(rows, legend), x0, y0)
    clasp = Canvas(CLASP_W, CLASP_H)
    for y in range(1, CLASP_H - 1):
        for x in range(1, CLASP_W - 1):
            clasp.put(x, y, 'gold' if x - y > -3 else 'gold-mid')
    clasp.put(CLASP_W // 2, CLASP_H // 2, 'outline')
    clasp.put(CLASP_W // 2 + 1, CLASP_H // 2 - 1, 'parchment-mid')
    clasp.outline_around()
    c.blit(clasp, W - CLASP_W, H // 2 - CLASP_H // 2)
    return c


def build(anchors):
    from . import deliver
    return deliver('cover', compose(), anchors, expect=(W, H))
