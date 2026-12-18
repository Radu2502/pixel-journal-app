#!/usr/bin/env python3
"""Decision 41's confusion threshold, as something that runs.

The rule is written in the vault: silhouette overlap between any two cursors
does not exceed 0.48. Until now nothing computed it. The rule was applied by
hand, once, on 24 August — and the numbers that application produced lived only
in that day's session. When the container was rebuilt on 30 August they were
gone, along with the drawings they described. This file is so that cannot cost
a second evening.

The measure is Jaccard — intersection over union — on the authored pixels, in
the 16x16 frame, with every grid placed at the frame's top-left corner. That
placement is not a detail: it is the one under which the recorded numbers
reproduce, and SELF_CHECK below is what proves it rather than assuming it.

THREE MASKS, and all three have to pass. Decision 41 names them and says why:

  siluetă   every opaque pixel      the shape you catch from the corner of the eye
  tuș       only #150e09            on canvas and parchment the rim is invisible
                                    by identity, so only the ink is seen
  contur    only #fdfdf5            on wood the ink dies and only the rim is seen
                                    — and there the serrations disappear, which
                                    is exactly the detail that told two shapes
                                    apart on paper

THE LIMIT OF THE INSTRUMENT, repeated here because a number is easier to quote
than a caveat. IoU is dominated by area: two large shapes overlap heavily
whatever their shape, because both fill the middle of the same small frame. So
this answers "how much do they cover each other", not "are they told apart at a
glance". It holds as a threshold only while the cursors stay in one band of
area — 54 to 85 for the set that works — and the band is reported alongside
every figure for that reason.

It is also blind to the thing that actually confuses a person. A vertical
dagger scores 0.43 against the cross and still reads as a crucifix. No number
here will say so. A person looking at the drawing is still the test; this only
catches what the eye is bad at, which is comparing eight shapes to each other.

    scripts/overlap.py
"""

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_delivered():
    """The five authored grids, read from the source on disk every time.

    Deliberately not `importlib`. Importing by path writes a `__pycache__`
    entry and then trusts it, and while proving the self-check below actually
    fails, it did not: a pixel was added to the pencil, the checker stayed
    green, and the reason was a stale `.pyc` — the two versions happened to be
    the same number of bytes. The tool reported a drawing that was no longer on
    disk, in the same confident format it reports a real one.

    That is precisely the failure this file exists to prevent, arriving through
    the door rather than the window. Reading the text and executing it in a
    fresh namespace has no cache to go stale.
    """
    source = (ROOT / 'scripts' / 'build-cursors.py').read_text(encoding='utf-8')
    namespace = {'__name__': 'build_cursors_source', '__file__': str(ROOT / 'scripts' / 'build-cursors.py')}
    exec(compile(source, 'build-cursors.py', 'exec'), namespace)
    return {name: rows for name, (rows, _, _) in namespace['CURSORS'].items()}

LIMIT = 0.48
BAND = (54, 85)

# The band's own provenance: these are the areas of the five that shipped and
# were used without anyone confusing two of them. PROVISIONAL in the same sense
# every other art value here is — it moves if the set does.


# --- the calibration set, frozen ------------------------------------------
#
# The five cursors as they were on 24 August, when decision 41 measured them and
# cut the 0.48 threshold from the worst pair it found. They are frozen here
# because SELF_CHECK below re-derives that day's numbers, and on 30 August three
# of the five were replaced — so the delivered set can no longer produce them.
#
# Without this the self-check would have to be re-pointed at whatever ships
# today, which makes it assert that today equals today. These are the drawings
# the rule was cut from; they do not move again.

PENCIL = [
    '................',
    '.........####...',
    '.........#oo#...',
    '........#oo#....',
    '........#oo#....',
    '.......####.....',
    '.......#oo#.....',
    '......#oo#......',
    '......#oo#......',
    '.....#oo#.......',
    '.....#oo#.......',
    '....#oo#........',
    '....#oo#........',
    '...####.........',
    '...##...........',
    '................',
]

ERASER = [
    '................',
    '................',
    '................',
    '.......#######..',
    '.......#ooooo#..',
    '.......#ooooo#..',
    '......#######...',
    '.....#ooooo#....',
    '.....#ooooo#....',
    '....#ooooo#.....',
    '....#ooooo#.....',
    '...#ooooo#......',
    '...#######......',
    '................',
    '................',
]

BUCKET = [
    '................',
    '.........oooo...',
    '.......oo..oo...',
    '....########....',
    '....#oooooo#....',
    '...#oooooooo#...',
    '...#oooooooo#...',
    '..#oooooooooo#..',
    '..#oooooooooo#..',
    '..#oooo######...',
    '..######........',
    '................',
    '................',
    '................',
    '................',
    '................',
]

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

CALIBRARE = {'pencil': PENCIL, 'eraser': ERASER, 'bucket': BUCKET,
             'cross': CROSS, 'frame': FRAME}


# What decision 41 recorded on 24 August, for the five that ship. The tool
# reproduces these before it is allowed to report anything new: a measure that
# cannot re-derive the numbers the rule was cut from is measuring something
# else, and would say so in the same confident format.
SELF_CHECK = {
    ('pencil', 'bucket'): 0.36,
    ('bucket', 'eraser'): 0.45,
    ('pencil', 'eraser'): 0.48,
    ('bucket', 'cross'): 0.43,
}
SELF_CHECK_AREAS = {'pencil': 54, 'eraser': 70, 'frame': 80, 'cross': 81, 'bucket': 85}


def masks(rows):
    """The three masks, as sets of (x, y) in the frame."""
    silhouette, ink, rim = set(), set(), set()
    for y, row in enumerate(rows):
        for x, glyph in enumerate(row):
            if glyph == '.':
                continue
            silhouette.add((x, y))
            (ink if glyph == '#' else rim).add((x, y))
    return {'siluetă': silhouette, 'tuș': ink, 'contur': rim}


def jaccard(a, b):
    union = len(a | b)
    return len(a & b) / union if union else 0.0


def area(rows):
    return sum(1 for row in rows for glyph in row if glyph != '.')


def worst(a, b):
    """The largest of the three mask overlaps, and which mask gave it."""
    ma, mb = masks(a), masks(b)
    scored = sorted(((jaccard(ma[k], mb[k]), k) for k in ma), reverse=True)
    return scored[0]


def self_check(delivered):
    """Re-derive decision 41's own numbers, or refuse to report."""
    problems = []
    for name, expected in SELF_CHECK_AREAS.items():
        got = area(delivered[name])
        if got != expected:
            problems.append(f'aria {name}: {got}, în decizii {expected}')
    for (a, b), expected in SELF_CHECK.items():
        got = round(worst(delivered[a], delivered[b])[0], 2)
        if abs(got - expected) > 0.005:
            problems.append(f'{a}/{b}: {got:.2f}, în decizii {expected:.2f}')
    return problems


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    args = parser.parse_args()

    delivered = load_delivered()

    problems = self_check(CALIBRARE)
    if problems:
        print('AUTOVERIFICARE PICATĂ — măsura nu reproduce cifrele deciziei 41:')
        for problem in problems:
            print(f'  {problem}')
        print('\nOri s-a schimbat un desen livrat, ori s-a schimbat măsura.')
        print('Până nu se lămurește care, cifrele de mai jos nu înseamnă nimic.')
        return 2
    print(f'autoverificare: cele {len(SELF_CHECK)} perechi și cele '
          f'{len(SELF_CHECK_AREAS)} arii din decizia 41 se reproduc\n')

    shapes = dict(delivered)

    low, high = BAND
    print(f'arii (plaja setului care merge: {low}–{high})')
    for name, rows in shapes.items():
        a = area(rows)
        note = '' if low <= a <= high else '   ← ÎN AFARA PLAJEI, pragul nu mai e de crezut'
        print(f'  {name:10} {a:3}{note}')
    print()

    names = list(shapes)
    over, peak, peak_pair = [], 0.0, None
    print(f'perechi peste 0,40 (prag {LIMIT:.2f})')
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            value, mask = worst(shapes[a], shapes[b])
            if value > peak:
                peak, peak_pair = value, (a, b, mask)
            if value > LIMIT:
                over.append((a, b, value, mask))
            elif value > 0.40:
                print(f'  {a:10}/{b:10} {value:.2f}  ({mask})')
    for a, b, value, mask in over:
        print(f'  {a:10}/{b:10} {value:.2f}  ({mask})   ← PESTE PRAG')
    print()

    a, b, mask = peak_pair
    print(f'cea mai proastă pereche: {a}/{b} = {peak:.2f} pe {mask}')
    print(f'{len(over)} perechi peste {LIMIT:.2f}' if over else f'nicio pereche peste {LIMIT:.2f}')
    return 1 if over else 0


if __name__ == '__main__':
    sys.exit(main())
