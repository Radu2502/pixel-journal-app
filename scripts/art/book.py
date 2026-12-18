"""The open book — graphics stage 4, and the one drawing everything else sits on.

Every dimension is a derivation from `bookLayout.ts` and `pixelGrid.ts`; the
only numbers chosen here are the ornament's, and each says why.

LIGHT COMES FROM THE TOP RIGHT, because the candle does — contract §9.1. That
places every tone: the top and right edges are lit, the bottom and left are
not, the writing leaf is `parchment` and the drawing leaf `parchment-shade`.

THE TWO LEAVES ARE ONE TONE — decizii 46, 2 September. They were `parchment`
and `parchment-shade`, a step apart so the canvas could sit at 1,85:1 against
the drawing leaf. That contrast did exactly what it was asked and the wrong
thing: a step big enough to measure is a step big enough to part the page into
two sheets, and it parted them harder than her drawing does. The requirement is
gone; both leaves are `parchment`, and so is the canvas.

WHAT MARKS THE CANVAS IS A DITHERED BAND, four grains wide, not a difference in
brightness. It is made of the two tones that meet there — `parchment` and
`parchment-mid` — so it adds nothing to the palette and no shape to the page: it
reads as paper changing texture, which is what it is.

THE FLAT ZONES ARE FLAT. The 128x160 grains under her drawing and under her
writing are one tone each and carry no fibre: a fibre under a textarea is a
smudge under her sentence. Fibre lives on the margins, where there is paper to
see — short horizontal runs lying the same way, never single pixels (§17).
"""

from . import Canvas, L, grid, wear

EDGE_RIB = 6      # rib period on the edge, between the corner pieces
CORNER = 12       # the corner piece: 12 along each edge, which makes both rib runs whole
# Contract §8, chosen 30 August. It said "27 repeats over 190, one grain of
# rest", which was true of a leaf 190 grains tall and stopped being true on 13
# September, when `PAGE_PADDING_Y` came down to 11 to bring `MIN_WINDOW_H` to her
# screen. The period is kept and the sentence is corrected, because 7 answers the
# new leaf at least as well: 182 is 26 sevens exactly, so the motif grid now
# divides the leaf with NO remainder at all. What is left bare is the tail the
# `break` leaves — the last motif ends at row 182 and the edge begins at 186,
# so three grains of leather, against four before.
SPINE_PERIOD = 7
MOTIF_W = 4
STACK = 4         # grains of page-block edge in the leaf's outer margin
GUTTER = 6        # the fold, over the leaf's inner margin

# The page block seen edge on: a few sheets, alternating up the parchment ramp.
SHEETS = ['parchment-shade', 'parchment', 'parchment-mid', 'parchment']

# Motif A, the lozenge, lit from the upper right.
MOTIF = ['.GG.', 'SGGG', 'SSGG', '.SS.']
GLYPH = {'G': 'gold', 'S': 'gold-shade', '.': 'leather'}

# The corner piece, top-left orientation: a metal cap over the corner of the
# pages, cut on the diagonal, with a rivet. Twelve grains on each edge so the
# rib runs between two caps — 276 across, 174 down — divide by the period.
CORNER_ROWS = [
    'OOOOOOOOOOOO',
    'OGGGGGGGGGGO',
    'OGGGGGGGGGmO',
    'OGGrGGGGmmSO',
    'OGrsGGGmmSO.',
    'OGGGGGmmSO..',
    'OGGGGmmSO...',
    'OGGGmmSO....',
    'OGGmmSO.....',
    'OGmmSO......',
    'OmmSO.......',
    'OSSO........',
]
CORNER_LIT = {'O': 'outline', 'G': 'gold', 'm': 'gold-mid', 'S': 'gold-shade', 'r': 'parchment-mid', 's': 'gold-shade'}
CORNER_UNLIT = {'O': 'outline', 'G': 'gold-mid', 'm': 'gold-shade', 'S': 'gold-shade', 'r': 'gold', 's': 'gold-shade'}


def fibre(c, x0, x1, y0, y1, finer, salt):
    """Paper fibre over a margin: runs of 5..12, lying flat, sparse.

    Sparser and longer than the first cut — at 5% of starts and 3..7 long the
    margins read as bands of static; at 2% and 5..12 they read as fibre.
    """
    for y in range(y0, y1):
        for x in range(x0, x1):
            if wear(x, y, salt) < 0.02:
                for k in range(5 + int(wear(x, y, salt + 5) * 8)):
                    if x + k < x1:
                        c.put(x + k, y, finer)


BAND = 4  # grains of dither around a flat zone


def edge_band(c, zx, zy, zw, zh):
    """The transition from leaf to canvas: `parchment-mid` scattered over
    `parchment`, dense against the zone and thinning to nothing four grains out.

    Ordered by distance rather than by hash alone, so the band has a direction —
    a scatter of even density is noise, and noise reads as dirt on the page.
    """
    for d in range(1, BAND + 1):
        keep = (BAND + 1 - d) / (BAND + 1.5)
        for x in range(zx - d, zx + zw + d):
            for y in (zy - d, zy + zh + d - 1):
                if zx - d <= x < zx + zw + d and wear(x, y, 11 + d) < keep:
                    c.put(x, y, 'parchment-mid')
        for y in range(zy - d, zy + zh + d):
            for x in (zx - d, zx + zw + d - 1):
                if wear(x, y, 11 + d) < keep:
                    c.put(x, y, 'parchment-mid')


def flat_zones():
    """Where her drawing and her writing sit, in the book's own grains."""
    e, px_, py = L['BOOK_EDGE'], L['PAGE_PADDING_X'], L['PAGE_PADDING_Y']
    left = (e + px_, e + py, L['GRID_W'], L['GRID_H'])
    right = (e + L['PAGE_W'] + L['SPINE'] + px_, e + py, L['GRID_W'], L['GRID_H'])
    return left, right


def compose():
    w, h = L['BOOK_W'], L['BOOK_H']
    edge, page, spine = L['BOOK_EDGE'], L['PAGE_W'], L['SPINE']
    c = Canvas(w, h)
    bands = []

    left_leaf = (edge, edge + page)
    spine_x = (left_leaf[1], left_leaf[1] + spine)
    right_leaf = (spine_x[1], spine_x[1] + page)
    inner_y = (edge, edge + L['PAGE_H'])

    # 1. The leaves, flat, and both the same tone — decizii 46.
    for x0, x1, tone in ((left_leaf[0], left_leaf[1], 'parchment'),
                         (right_leaf[0], right_leaf[1], 'parchment')):
        c.rect(x0, inner_y[0], x1 - x0, inner_y[1] - inner_y[0], tone)
    bands.append(('fila desen', f'x {left_leaf[0]}..{left_leaf[1] - 1}', 'parchment'))
    bands.append(('fila scris', f'x {right_leaf[0]}..{right_leaf[1] - 1}', 'parchment'))

    # 1b. Fibre on the margins only. The flat zones are painted over afterwards
    #     so that nothing — not one run — can end up under her drawing.
    for x0, x1 in (left_leaf, right_leaf):
        fibre(c, x0, x1, inner_y[0], inner_y[1], 'parchment-mid', 3)
    zl, zr = flat_zones()
    c.rect(*zl, 'parchment')
    c.rect(*zr, 'parchment')
    # The band that says where the canvas begins: four grains of dither around
    # the DRAWING zone, thinning outwards. Nothing is drawn inside it — what
    # covers it is her drawing.
    #
    # The writing leaf has none, and that is the correction of the evening of 2
    # September. On the drawing leaf the band is information: the canvas really
    # does begin there, and it is a different surface from the margin round it.
    # On the writing leaf nothing begins — it is the same paper with words on
    # it — so the band did not mark a boundary, it drew a box round her
    # sentences, and a page with a box on it is a form.
    edge_band(c, *zl)
    bands.append(('zone plate', f'stânga x {zl[0]}..{zl[0] + zl[2] - 1}, dreapta x {zr[0]}..{zr[0] + zr[2] - 1}, '
                  f'y {zl[1]}..{zl[1] + zl[3] - 1}', 'uniforme, fără fibră'))

    # 2. The gutter, as a fold: the leaf descends into the spine over the six
    #    grains of its inner margin.
    fold_lit = ['parchment', 'parchment', 'parchment-mid', 'parchment-mid', 'parchment-shade', 'parchment-shade']
    fold_shade = ['parchment-shade', 'parchment-shade', 'parchment-deep', 'parchment-deep', 'parchment-deep', 'parchment-deep']
    for y in range(*inner_y):
        for i in range(GUTTER):
            c.put(spine_x[0] - GUTTER + i, y, fold_shade[i])
            c.put(spine_x[1] + i, y, fold_lit[GUTTER - 1 - i])
    bands.append(('jgheab', f'{GUTTER} grăunți de fiecare parte', 'aprinsă 3 trepte · umbrită cere parchment-deep'))

    # 2b. The page block on the outer margins: sheet edges, then plain leaf.
    for y in range(*inner_y):
        for i, tone in enumerate(SHEETS[:STACK]):
            c.put(left_leaf[0] + i, y, tone)
            c.put(right_leaf[1] - 1 - i, y, tone)
    for x in range(left_leaf[0], right_leaf[1]):
        if x < spine_x[0] or x >= spine_x[1]:
            for i, tone in enumerate(SHEETS[:STACK]):
                c.put(x, inner_y[0] + i, tone)
                c.put(x, inner_y[1] - 1 - i, tone)
    bands.append(('teanc', f'{STACK} grăunți pe margine', ' · '.join(SHEETS[:STACK])))

    # 3. The spine: leather, outlined down each side, grain in long runs, the
    #    motif centred with period 7.
    c.rect(spine_x[0], inner_y[0], spine, inner_y[1] - inner_y[0], 'leather')
    c.vline(spine_x[0], inner_y[0], inner_y[1] - 1, 'outline')
    c.vline(spine_x[1] - 1, inner_y[0], inner_y[1] - 1, 'outline')
    # The spine's own round, as a ramp rather than as mottle. It was blotches —
    # `leather-shade` in vertical runs wherever a hash fell low — and at 4px a
    # scatter of blotches on leather reads as damp, not as leather. The
    # correction of 2 September, and the same one the desk got: a face turned
    # towards the candle is a step lighter and the one turned away a step
    # darker, in the seventeen, with no interpolation between (decizii 47).
    lit, shade = spine_x[1] - 2, spine_x[0] + 1
    c.vline(lit, inner_y[0], inner_y[1] - 1, 'leather-light')
    c.vline(shade, inner_y[0], inner_y[1] - 1, 'leather-shade')
    # Grain lying the same way as everything else on the desk: short horizontal
    # runs, sparse, never on the two edge columns that carry the round.
    for y in range(inner_y[0], inner_y[1]):
        x = shade + 1
        while x < lit:
            if wear(x, y, 4) < 0.10:
                end = min(x + 2 + int(wear(x, y, 9) * 3), lit)
                c.hline(x, end - 1, y, 'leather-shade')
                x = end + 2
            else:
                x += 1
    motif_x = spine_x[0] + (spine - MOTIF_W) // 2
    repeats = 0
    for top in range(inner_y[0], inner_y[1], SPINE_PERIOD):
        if top + len(MOTIF) > inner_y[1]:
            break
        repeats += 1
        for r, row in enumerate(MOTIF):
            for col, g in enumerate(row):
                if g == '.':
                    continue
                tone = GLYPH[g]
                rubbed = wear(col, top + r, 6)
                if rubbed < 0.06:
                    tone = 'leather'
                elif rubbed < 0.16 and tone == 'gold':
                    tone = 'gold-mid'
                c.put(motif_x + col, top + r, tone)
    rest = L['PAGE_H'] - repeats * SPINE_PERIOD
    bands.append(('cotor', f'x {spine_x[0]}..{spine_x[1] - 1}, motiv la x {motif_x}..{motif_x + 3}',
                  f'{repeats} repetări, rest {rest}'))

    # 4. The edge: outline outside, two grains of metal, and the innermost
    #    grain is the cover's leather showing between the gilt and the page
    #    block. It was three grains of metal to the page, and at 300x198 that
    #    is 3 295 grains of metal against the cap of 2 560 the author approved
    #    on 30 August (contract §7) — the taller book grew the perimeter, not
    #    the allowance. Two grains bring it under, and the leather rim reads as
    #    what it is: the book's body, holding the pages. The rib is a two-grain
    #    notch every EDGE_RIB grains.
    for y in range(h):
        for x in range(w):
            d_top, d_bottom, d_left, d_right = y, h - 1 - y, x, w - 1 - x
            depth = min(d_top, d_bottom, d_left, d_right)
            if depth >= edge:
                continue
            vertical = min(d_top, d_bottom) <= min(d_left, d_right)
            lit = (d_top < d_bottom) if vertical else (d_right < d_left)
            along = (x if vertical else y) - CORNER
            if depth == 0:
                c.put(x, y, 'outline')
                continue
            if depth == edge - 1:
                tone = 'leather'
            else:
                on_rib = along % EDGE_RIB in (0, 1)
                tone = ('gold-mid' if on_rib else 'gold') if lit else ('gold-shade' if on_rib else 'gold-mid')
            # Wear steps DOWN THE METAL RAMP before it ever shows leather, in
            # stretches six grains long, heaviest near the corners.
            near_corner = 1 - min(min(d_top, d_bottom) + min(d_left, d_right), 70) / 70
            patch = wear(along // 6, depth, 7)
            if patch < 0.16 * near_corner + 0.05:
                tone = {'gold': 'gold-mid', 'gold-mid': 'gold-shade'}.get(tone, tone)
            if patch < 0.030 * near_corner:
                tone = 'leather'
            c.put(x, y, tone)
    bands.append(('muchie', f'{edge} grăunți, contur exterior, nervura la fiecare {EDGE_RIB}',
                  f'{(w - 2 * CORNER) // EDGE_RIB} pe orizontală, {(h - 2 * CORNER) // EDGE_RIB} pe verticală'))

    # 5. The corner pieces: the top-right one lit, the bottom-left unlit, the
    #    other two in between — drawn once and flipped, which is what a cap
    #    stamped from one die looks like.
    caps = ((0, 0, False, False, CORNER_UNLIT), (w - CORNER, 0, True, False, CORNER_LIT),
            (0, h - CORNER, False, True, CORNER_UNLIT), (w - CORNER, h - CORNER, True, True, CORNER_LIT))
    for x0, y0, flip_x, flip_y, legend in caps:
        rows = [r[::-1] for r in CORNER_ROWS] if flip_x else list(CORNER_ROWS)
        if flip_y:
            rows = rows[::-1]
        c.blit(grid(rows, legend), x0, y0)
    bands.append(('colțare', f'{CORNER}x{CORNER} la fiecare colț', 'aprinse în dreapta, umbrite în stânga'))
    return c, bands
