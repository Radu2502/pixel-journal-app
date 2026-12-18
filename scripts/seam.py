#!/usr/bin/env python3
"""
Whether a seam shows: the join between a generated piece and the drawn art.

The fault this exists for was named before anything was generated — a piece
comes back using `leather-shade` where the code around it uses `leather`. Both
are palette colours, so `audit-sondaj.py` passes it; both halves are correct
drawings; and the line between them shows.

WHY THIS TAKES THE INTENT AS A PARAMETER, WHICH IS THE WHOLE DESIGN.

Two thresholded rules were tried against `src/ui/art/authored/book.png` first,
because a rule that rejects our own art is wrong about the rule and not about
the art. Both were rejected by measurement:

  a) "same tone, or one step in the same ramp, or `outline`" — failed **11.18%**
     of 88352 adjacent pairs. The bulk was `parchment` meeting `parchment-shade`
     directly, 8298 times: the lit page against the shaded gutter, a deliberate
     two-step jump that skips `parchment-mid`.

  b) "the seam may not step more than the boundaries either side of it" — failed
     the leaf edges at x=140 and x=160, which jump **+90.4 points** over their
     neighbours. Legitimate, and indistinguishable by that rule from a bad seam.

(b) is the useful failure. A deliberate edge and a bad seam look identical to any
local statistic: both are one clean uniform step down a whole line. The uniform
one-step offset is *exactly* the predicted fault, so no amount of threshold
tuning separates them. What separates them is whether the material was meant to
carry on across the line — and only whoever composed the image knows that.

So it is declared, not inferred:

  --expect continuous   the material carries on. **Zero** same-material steps.
                        Exact, no threshold, and it cannot be wrong about our own
                        art because it is only claimed where continuity is meant.

  --expect edge         a material boundary is intended. Steps are allowed, but
                        they must be *one* line: the modal signed step has to
                        cover at least COHERENCE_FLOOR of the stepping pairs. An
                        intended edge is a decision; noise is not.

Both modes print the boundary either side of the seam, inside each piece. Those
neighbours are what make the verdict legible: a seam at 100% between two
boundaries at 0% is a join, while three boundaries at 90% are an edge.

Usage:
    scripts/seam.py <composed.png> --palette scripts/desk-palette.json \
        --seam x:8 --expect continuous
    scripts/seam.py <composed.png> --palette scripts/desk-palette.json \
        --seam y:19 --expect edge
"""

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

from PIL import Image

# The ramps, as `desk-palette.json` describes them by role. A "step" is a move
# between two tones of the SAME material; a move between materials is not a step
# and is never counted, because two materials meeting is what an edge is.
RAMPS = {
    'parchment': ['parchment', 'parchment-mid', 'parchment-shade', 'parchment-deep'],
    'gold': ['gold', 'gold-mid', 'gold-shade'],
    'wax': ['wax', 'wax-shade'],
    'leather': ['leather-light', 'leather', 'leather-shade'],
    'wood': ['wood-light', 'wood', 'wood-shade'],
}

# Measured, not chosen. Across `authored/book.png`, boundaries carrying at least
# twenty steps have a modal-signed-step share with median 95.7% and p10 47.3%,
# while the six deliberate edges score 98.5, 98.5, 100.0, 98.5, 98.5 and 66.9.
# 60 sits above the noise floor and below every deliberate edge measured; the
# tightest margin is the book's outer edge at x=297, with 6.9 points to spare.
# PROVISIONAL: one drawing's worth of evidence, and the floor moves if a second
# disagrees.
COHERENCE_FLOOR = 0.60


def load_palette(path: Path):
    entries = json.loads(path.read_text('utf-8'))
    if not isinstance(entries, list) or not all(isinstance(e, dict) and 'hex' in e and 'name' in e for e in entries):
        raise SystemExit(f'{path}: expected desk-palette.json, an array of objects with `name` and `hex`')
    by_hex = {e['hex'].lower(): e['name'] for e in entries}
    where = {n: (ramp, i) for ramp, names in RAMPS.items() for i, n in enumerate(names)}
    return by_hex, where


def parse_seam(text: str):
    """`x:8` — the boundary between columns 7 and 8. `y:19` for rows."""
    parts = text.split(':')
    if len(parts) != 2 or parts[0] not in ('x', 'y'):
        raise argparse.ArgumentTypeError(f'{text}: expected x:N or y:N')
    try:
        index = int(parts[1])
    except ValueError:
        raise argparse.ArgumentTypeError(f'{text}: expected a whole number after the colon')
    if index < 1:
        raise argparse.ArgumentTypeError(f'{text}: a boundary needs something on both sides, so N >= 1')
    return parts[0], index


def boundary(image, by_hex, where, axis, k):
    """Every same-material pair across the boundary at `k`, and its signed step.

    Returns (steps, pairs, detail) where `detail` lists the stepping pairs as
    (along, before, after) so a failure can name the row it happened on rather
    than only counting.
    """
    px = image.load()
    width, height = image.size
    along = height if axis == 'x' else width
    steps, pairs, detail = [], 0, []
    for i in range(along):
        if axis == 'x':
            a_xy, b_xy = (k - 1, i), (k, i)
        else:
            a_xy, b_xy = (i, k - 1), (i, k)
        a = by_hex.get('#%02x%02x%02x' % px[a_xy][:3])
        b = by_hex.get('#%02x%02x%02x' % px[b_xy][:3])
        if a is None or b is None or a not in where or b not in where:
            continue
        if where[a][0] != where[b][0]:
            continue  # two materials meeting: not a step
        pairs += 1
        if a != b:
            steps.append(where[b][1] - where[a][1])
            detail.append((i, a, b))
    return steps, pairs, detail


def line(label, steps, pairs):
    rate = len(steps) / pairs * 100 if pairs else 0.0
    return f'   {label:<18} {len(steps):>3}/{pairs:<4} {rate:6.1f}%'


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('sprite', type=Path)
    parser.add_argument('--palette', type=Path, required=True, help='scripts/desk-palette.json')
    parser.add_argument('--seam', type=parse_seam, required=True, help='x:N or y:N — the boundary before index N')
    parser.add_argument('--expect', choices=('continuous', 'edge'), required=True,
                        help='continuous: the material carries on. edge: a material boundary is intended.')
    args = parser.parse_args()

    by_hex, where = load_palette(args.palette)
    image = Image.open(args.sprite).convert('RGBA')
    axis, k = args.seam
    span = image.width if axis == 'x' else image.height
    if not 1 <= k < span:
        raise SystemExit(f'--seam {axis}:{k} is outside {image.width}x{image.height} on that axis')

    steps, pairs, detail = boundary(image, by_hex, where, axis, k)

    print(f'sprite:   {args.sprite}')
    print(f'paletă:   {args.palette}  ({len(by_hex)} culori)')
    print(f'cusătura: {axis}={k}, declarată „{"continuă" if args.expect == "continuous" else "margine"}"')
    print()
    print(f'   {"graniță":<18} {"pași":>3}/{"per":<4} {"rată":>6}')
    if k - 1 >= 1:
        s, p, _ = boundary(image, by_hex, where, axis, k - 1)
        print(line(f'{axis}={k - 1} (înainte)', s, p))
    print(line(f'{axis}={k} CUSĂTURA', steps, pairs))
    if k + 1 < span:
        s, p, _ = boundary(image, by_hex, where, axis, k + 1)
        print(line(f'{axis}={k + 1} (după)', s, p))
    print()

    if args.expect == 'continuous':
        if not steps:
            print(f'PASS  cusătura e continuă: 0 pași de material pe {pairs} perechi')
            return 0
        print(f'FAIL  cusătura e declarată continuă, dar are {len(steps)} pași de material '
              f'pe {pairs} perechi')
        for i, a, b in detail[:20]:
            print(f'      {axis}={k}, {"y" if axis == "x" else "x"}={i}:  {a} → {b}')
        if len(detail) > 20:
            print(f'      … și încă {len(detail) - 20}')
        return 1

    if not steps:
        print('PASS  marginea nu calcă nicio rampă — două materiale care se ating, atât')
        return 0
    counted = Counter(steps)
    modal, n = counted.most_common(1)[0]
    coherence = n / len(steps)
    print(f'   pasul cel mai des: {modal:+d}, pe {n} din {len(steps)} — coerență {coherence * 100:.1f}%')
    print(f'   pragul: {COHERENCE_FLOOR * 100:.0f}%')
    if coherence >= COHERENCE_FLOOR:
        print(f'PASS  marginea e o singură linie, nu zgomot')
        return 0
    print(f'FAIL  marginea nu e o linie: pașii se împrăștie pe {len(counted)} valori — '
          f'{dict(counted.most_common(5))}')
    return 1


if __name__ == '__main__':
    sys.exit(main())
