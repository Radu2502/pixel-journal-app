#!/usr/bin/env python3
"""
The five cursors, authored pixel by pixel, and the PNGs built from them.

The drawing lives here as text rather than only as bytes, for the same reason
`desk-palette.json` is a file and not a comment: a sprite whose pixels exist
only inside a PNG cannot be reviewed, diffed, or corrected without a paint
program. Sixteen rows of sixteen characters can be read in a code review.

Decision 41 fixes what they are: six tools, five cursors, `rect` and `ellipse`
sharing the cross. Decision 40 fixes what they are drawn with: two tones, both
of them, always — `#150e09` ink and `#fdfdf5` rim.

Three rules govern every shape here, and all three come from the audit:

  no anti-aliasing        every pixel is alpha 0 or alpha 255, by construction
  two tones, both present decision 40, and check (e)
  no orphan pixels        every opaque pixel needs an orthogonal neighbour of
                          its own colour, or it becomes a 4x4 blot at 4x

The third one is the one that shapes the drawing rather than merely checking
it. A one-pixel diagonal is *entirely* orphaned — every pixel on it touches its
neighbours only at the corners — so a pencil drawn at 45 degrees, which is how
a pencil is normally drawn, cannot exist here at all. The shaft is stepped two
rows per column instead, which reads as a steep lean rather than a diagonal.
That is not a compromise forced by the checker; it is what a two-colour 16x16
grid can actually hold, discovered before the drawing rather than after.

The cross is 15x15 and not 16x16, deliberately. Its hotspot is its exact
centre, and an even-sided square has no centre pixel — it has four. The audit
takes `--max-size 16x16`, an upper bound, precisely because the budget says
"sub 16×16px fiecare" rather than naming a size.

TWO FILES PER CURSOR, and the reason is the whole of why this script exists.

`cursor: url(...)` does not scale. The browser takes the PNG at its natural
size, so a 16x16 file is a 16x16 cursor on screen — one screen pixel per drawn
pixel, which stops reading as pixel art at all. What ships is therefore an
enlargement:

    src/ui/cursors/authored/<name>.png   16x16, the drawing, source of truth
    src/ui/cursors/<name>.png            SCALE x nearest-neighbour, what CSS loads

SCALE is 2 as of 24 August and is PROVISIONAL — decizii 41. It was 4, and the
step down was chosen by drawing at each of 4x, 3x and 2x on all three grounds
rather than by argument: at 4x the cursor covered fifteen cells at zoom 1x and
sat on top of the thing being aimed at. Changing it back is this constant, the
one in `cursors.test.ts`, and a rebuild — no drawing is touched, and the
hotspots follow because they are derived here rather than typed.

The enlargement is derived here and never exported by hand. A hand-made one is
one Save As away from bilinear, and bilinear is invisible in a thumbnail and
fatal in the file: soft edges are partial alpha, and partial alpha means the
cursor's outline is a grey haze rather than a pixel. Check (b) catches it,
`cursors.test.ts` catches it, and neither would ever have been asked to.

Hotspots live in both spaces, so both are written down. `hotspots.json` carries
the delivered ones, because that is the file the CSS will name, and the test
holds the three — authored pixels, delivered PNG, delivered hotspot — together
so they cannot drift apart.

Build, and it audits what it built:
    scripts/build-cursors.py
"""

import json
import sys
from pathlib import Path

from PIL import Image

INK = (0x15, 0x0E, 0x09, 255)   # tool-ink
RIM = (0xFD, 0xFD, 0xF5, 255)   # tool-rim
NONE = (0, 0, 0, 0)

GLYPH = {'#': INK, 'o': RIM, '.': NONE}

OUT = Path(__file__).resolve().parent.parent / 'src' / 'ui' / 'cursors'


# The quill, for the `pencil` tool. A vane carrying two serrations on its lower
# edge, tapering into a bare shaft, tip down-left. Every edge holds its column
# two rows, so nothing is orphaned — a one-pixel diagonal is the shape this grid
# cannot hold at all.
#
# The shaft has a rim core rather than being two columns of ink, and that is what
# separates a quill from a leaf: drawn solid it vanishes on wood, where only the
# rim is seen, and what is left there is the vane alone. It costs one pixel a row
# and keeps the object in all three masks.
#
# What makes it read is the *second* serration, not its area — with one it is a
# leaf with a nick. That is the floor, and it sits around 57 px.
QUILL = [
    '..........#####.',
    '..........#ooo#.',
    '........##oooo#.',
    '........#ooooo#.',
    '.........#ooo#..',
    '.........#ooo#..',
    '.......##oooo#..',
    '.......##oooo#..',
    '.........#oo#...',
    '.........#o##...',
    '........#o#.....',
    '........#o#.....',
    '.......#o#......',
    '.......#o#......',
    '......###.......',
    '................',
]

# The dagger, for the `eraser` tool — the knife that scrapes ink off parchment.
# It leans the other way, grip up-left and tip down-right, and that is a finding
# rather than a preference: leaning with the family it scored 0.50 against the
# quill, because two thin leaning blades are the same drawing at two widths,
# which is the pencil/eraser problem again. Upright it scored 0.43 and read as a
# crucifix beside the cross — which no number here says.
#
# The mirrored lean is the only direction nothing else in the set occupies. It
# costs nothing and takes the dagger to 0.26, the most distinct of the eight.
# Its hotspot is the only `down-right` one, which is why that corner exists.
DAGGER = [
    '..###...........',
    '..#o#...........',
    '..#o#...........',
    '..#o#...........',
    '.#ooo####.......',
    '.###ooo##.......',
    '....#o#.........',
    '....#o#.........',
    '.....#o#........',
    '.....#o#........',
    '......#o#.......',
    '......#o#.......',
    '.......#o#......',
    '.......#o#......',
    '........###.....',
    '................',
]

# The inkwell, for the `bucket` tool. Lip, pinched neck, shoulder, squat body —
# four steps, and they are four because with two it read as a hill.
#
# It sits low in the frame, which is the other half of why it clears everything:
# the bucket it replaces was upended in the top half, so the two barely touch.
# The hotspot is the lip's lower-left corner, by analogy with the bucket's mouth
# — a new choice rather than an inherited one, since this shape did not exist
# when decision 41 wrote the other four.
INKWELL = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '.....######.....',
    '.....#oooo#.....',
    '......#oo#......',
    '......#oo#......',
    '....##oooo##....',
    '....#oooooo#....',
    '...#oooooooo#...',
    '...#oooooooo#...',
    '...#oooooooo#...',
    '...##########...',
    '................',
]

# Fifteen rows, so the centre is a pixel and not a gap between four. The core is
# a one-pixel rim cross; the ink is everything orthogonally touching it, with
# three-pixel caps at the four ends because a one-pixel cap would be an orphan.
CROSS = [
    '......###......',
    '......#o#......',
    '......#o#......',
    '......#o#......',
    '......#o#......',
    '......#o#......',
    '#######o#######',
    '#ooooooooooooo#',
    '#######o#######',
    '......#o#......',
    '......#o#......',
    '......#o#......',
    '......#o#......',
    '......#o#......',
    '......###......',
]

# Four corner brackets, and nothing in the middle: a selection cursor has to
# show where the corner will land without hiding what is under it. The hotspot
# is the top-left pixel, so that corner is the one she is actually placing.
FRAME = [
    '######....######',
    '#ooooo....ooooo#',
    '#o............o#',
    '#o............o#',
    '#o............o#',
    '#o............o#',
    '................',
    '................',
    '................',
    '................',
    '#o............o#',
    '#o............o#',
    '#o............o#',
    '#o............o#',
    '#ooooo....ooooo#',
    '######....######',
]

SCALE = 2

# name -> (rows, authored hotspot, which corner of the SCALE x SCALE block it becomes).
#
# The hotspots are decision 41's, and they are carried here beside the pixels
# rather than in the CSS, so the pixel each one names can be checked against the
# drawing that contains it.
#
# Enlarging turns one authored pixel into SCALE x SCALE of them, so an authored
# hotspot names a block rather than a pixel and something has to choose within
# it. The rule is that the hotspot keeps pointing the way it already pointed: a
# tip that aims down-left becomes the block's down-left pixel, so the point of
# the pencil is still the point. Any other corner would move the aim by up to
# SCALE-1 pixels in the drawing whose whole purpose is to stop her missing the
# cell she aimed at — and the rule is written this way, in terms of SCALE,
# precisely so that changing SCALE cannot silently change the aim.
#
# The cross is the exception, and it is the reason it is 15x15. Its hotspot has
# no direction to keep, so it takes the centre of the delivered image instead —
# and there the exception needs one of its own. 15 x an even SCALE is even, so
# the delivered image has no centre pixel: at 2x the centre falls at 14.5, and
# 14 and 15 are each half a pixel from it. "Nearest" cannot choose between them,
# and writing that it did would hide a decision behind a measurement.
#
# What chooses is the convention this project already wrote down for an even
# side, in `centredAt`: it rounds DOWN, to the lower of the two middle cells,
# "rather than left to whichever expression got typed". Same rule, same
# expression, and `cursors.test.ts` holds the two together — a cursor and a paste
# that both "take the centre" while leaning opposite ways is a disagreement
# nobody notices until something lands a pixel off.
#
# Half a delivered pixel off is unavoidable either way: an even enlargement of
# an odd grid has no centre pixel either.
CORNER = {'down-left': (0, 1), 'down-right': (1, 1), 'up-left': (0, 0), 'centre': None}

CURSORS = {
    'quill': (QUILL, (6, 14), 'down-left'),
    'dagger': (DAGGER, (10, 14), 'down-right'),
    'inkwell': (INKWELL, (5, 6), 'down-left'),
    'cross': (CROSS, (7, 7), 'centre'),
    'frame': (FRAME, (0, 0), 'up-left'),
}


def delivered_hotspot(rows, authored, aim):
    """Which of the sixteen pixels the authored hotspot became."""
    hx, hy = authored
    if aim == 'centre':
        return (len(rows[0]) * SCALE - 1) // 2, (len(rows) * SCALE - 1) // 2
    dx, dy = CORNER[aim]
    return hx * SCALE + dx * (SCALE - 1), hy * SCALE + dy * (SCALE - 1)


def enlarge(image):
    """SCALE x, nearest neighbour, done by hand so no library default can soften it.

    `Image.NEAREST` would do the same thing today, and the point is that it
    would be a default someone could change. Writing the loop makes the
    guarantee — every delivered pixel is exactly some authored pixel — a
    property of this file rather than of Pillow's resampling enum.
    """
    out = Image.new('RGBA', (image.width * SCALE, image.height * SCALE), NONE)
    src, dst = image.load(), out.load()
    for y in range(out.height):
        for x in range(out.width):
            dst[x, y] = src[x // SCALE, y // SCALE]
    return out


def build(rows):
    """An RGBA image from the character grid, with nothing between 0 and 255."""
    width = len(rows[0])
    if any(len(r) != width for r in rows):
        raise SystemExit('rows are not all the same width')
    image = Image.new('RGBA', (width, len(rows)), NONE)
    px = image.load()
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch not in GLYPH:
                raise SystemExit(f'unknown glyph {ch!r} at ({x},{y})')
            px[x, y] = GLYPH[ch]
    return image


def orphans(rows):
    """Opaque pixels with no orthogonal neighbour of their own colour.

    The same property the audit checks, repeated here so the drawing can be
    corrected while it is still text — a failure reported against a PNG has to
    be traced back to the character that caused it anyway.
    """
    out = []
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch == '.':
                continue
            kin = False
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= ny < len(rows) and 0 <= nx < len(rows[ny]) and rows[ny][nx] == ch:
                    kin = True
                    break
            if not kin:
                out.append((x, y, ch))
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'authored').mkdir(exist_ok=True)
    bad = 0
    hotspots = {}

    for name, (rows, (hx, hy), aim) in CURSORS.items():
        found = orphans(rows)
        tones = {ch for row in rows for ch in row if ch != '.'}
        problems = []
        if found:
            problems.append(f'{len(found)} orfani: ' + ', '.join(f'({x},{y}){c}' for x, y, c in found[:8]))
        if tones != {'#', 'o'}:
            problems.append(f'tonuri {sorted(tones)} — decizia 40 cere amândouă')
        if rows[hy][hx] == '.':
            problems.append(f'punctul fierbinte autorat ({hx},{hy}) e transparent')

        small = build(rows)
        big = enlarge(small)
        dx, dy = delivered_hotspot(rows, (hx, hy), aim)
        if big.load()[dx, dy][3] != 255:
            problems.append(f'punctul fierbinte livrat ({dx},{dy}) e transparent')

        small.save(OUT / 'authored' / f'{name}.png')
        big.save(OUT / f'{name}.png')
        hotspots[name] = {'x': dx, 'y': dy, 'width': big.width, 'height': big.height}

        bad += bool(problems)
        print(f'{"OK  " if not problems else "BAD "}{name:7} '
              f'{small.width}x{small.height} → {big.width}x{big.height}   '
              f'hotspot ({hx},{hy}) → ({dx},{dy})  {aim}')
        for p in problems:
            print(f'      {p}')

    (OUT / 'hotspots.json').write_text(
        json.dumps(hotspots, indent=2, sort_keys=True) + '\n', encoding='utf-8')

    print()
    print('auditul pe fișierul livrat — cel pe care îl vede browserul:')
    for name, h in sorted(hotspots.items()):
        # `--kind cursor` is not optional here. The audit defaults to `decor`,
        # where `contract-asset.md` line 133 exempts the orphan rule — and the
        # orphan rule is the one that shaped every cursor in decizii 41.
        print(f"  scripts/audit-sondaj.py src/ui/cursors/{name}.png"
              f" --palette scripts/tool-palette.json --kind cursor"
              f" --size {h['width']}x{h['height']} --hotspot {h['x']},{h['y']}")
    return 1 if bad else 0


if __name__ == '__main__':
    sys.exit(main())
