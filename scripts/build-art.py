#!/usr/bin/env python3
"""The drawn decor: every one of the nineteen drawings, plus the flame.

    scripts/build-art.py               builds them all into src/ui/art/
    scripts/build-art.py --only book   one of them
    scripts/build-art.py --report      the book's bands and measured extents

The contract (`contract-asset.md`) governs every number: sizes from
`src/ui/bookLayout.ts`, tones from `scripts/desk-palette.json`, one authored
pixel to one grain, delivered at x4 by nearest neighbour. Each drawing is a
module in `scripts/art/` and contributes pixels; what they are made with is
`scripts/art/__init__.py`, once.

The book is composed from the layout's names and the small things are written
as character grids — the same split as `build-cursors.py`, for the same reason:
a drawing has to be reviewable without a paint program, and 198 rows of 300
characters are not, while 12 rows of 12 are.

The audit is the contract's §6 on every file, and the same audit again from
outside with `scripts/audit-sondaj.py --kind decor`, which is the one that
counts.

NOT EVERY DRAWING IS BUILT HERE ANY MORE, since decizii 49. A small decor object
may be a PixelLab asset, repaletted to the seventeen and committed as a PNG —
and for one of those the PNG *is* the source, so it has no module, no entry
below, and `--only <name>` on it means nothing. The two that stay obligatory for
it are the two that survive the source going away: the repalette, and
`audit-sondaj.py --kind decor`. The watch was the first, on 7 September, and the same day took the inkwell, the
quill, the brush and the lamp with it — six files, since the quill and the brush
are two drawings each.

THE FLAME DID NOT GO WITH THE LAMP, and it is the line worth stating: it is
**three frames over one named centre**, which is not something a generated
sprite can be. `lamp.py` built both and is now `flame.py`, building only what
stayed. Their `anchors.json` entries are written once, at wiring, instead
of at every build.

The two lifted states are still the object with its silhouette cast down-left in
`wood-shade`, five grains, the way `quill.lifted` threw it — the cast is the
desk's one convention and it did not move when the drawings did. It is applied
once, when the asset is made, and both states are committed.

A drawing that IS built here must stay built here, and that is why `watch.py`,
`inkwell.py`, `quill.py`, `brush.py` and the lamp half of `lamp.py` were deleted
rather than left unreferenced: a module still on disk is a module
someone re-adds to the table below, and the next build would quietly overwrite
the committed asset with the procedural one.
"""

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from art import L, OUT, deliver  # noqa: E402
from art import book, bookmark, cover, flame, floor, seal  # noqa: E402


def build_book(anchors):
    c, bands = book.compose()
    ok = deliver('book', c, anchors, expect=(L['BOOK_W'], L['BOOK_H']))
    return ok, bands


def build_floor(anchors):
    return floor.build(anchors), []


BUILDERS = {
    'book': build_book,
    'floor': build_floor,
    'flame': lambda anchors: (flame.build(anchors), []),
    'bookmark': lambda anchors: (bookmark.build(anchors), []),
    'seal': lambda anchors: (seal.build(anchors), []),
    'cover': lambda anchors: (cover.build(anchors), []),
}


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--report', action='store_true', help='tipărește benzile cărții și întinderile lor')
    ap.add_argument('--only', help='un singur desen')
    args = ap.parse_args()

    anchors_path = OUT / 'anchors.json'
    anchors = json.loads(anchors_path.read_text('utf-8')) if anchors_path.exists() else {}
    names = [args.only] if args.only else list(BUILDERS)
    all_ok = True
    for name in names:
        if name not in BUILDERS:
            raise SystemExit(f'nu există desenul {name}; există: {", ".join(BUILDERS)}')
        ok, bands = BUILDERS[name](anchors)
        all_ok &= ok
        if args.report and bands:
            for nume, unde, ce in bands:
                print(f'  {nume:12} {unde:60} {ce}')
    anchors_path.write_text(json.dumps(anchors, indent=2, sort_keys=True) + '\n', 'utf-8')
    return 0 if all_ok else 1


if __name__ == '__main__':
    sys.exit(main())
