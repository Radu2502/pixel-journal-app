#!/usr/bin/env python3
"""
Build the palette image for a flat palette — a JSON array of hex strings.

Two palettes are shaped this way and both exist for the same reason: the
mechanical sprite audit takes a reference palette as a *file*, and reads hexes.

  scripts/her-palette.json    her thirty-two, written out from `src/pixel/palette.ts`,
                              which stays the source of truth
  scripts/tool-palette.json   the two tones every tool is drawn with — decizii 40

`desk-palette.json` is not one of these: it is a list of objects carrying a role
paragraph each, which is right for a palette whose reasoning lives nowhere else,
and is why it has a builder of its own and can only reach the audit as its PNG.

One script rather than one per palette. A third near-identical copy is how three
files start drifting from each other in three different directions.

Layout: blocks of 4x4 in palette order, `--columns` across. Order matters and is
not presentation — a drawing stores indices, so position is identity.

Both outputs are committed, not generated on demand. An artefact that only
exists after someone remembers to run a script is an artefact that gets lost.
`src/pixel/herPalette.test.ts` and `src/ui/toolPalette.test.ts` hold them to
their sources, so they cannot drift in silence.

Usage:
    scripts/build-flat-palette-png.py scripts/her-palette.json --columns 8
    scripts/build-flat-palette-png.py scripts/tool-palette.json --columns 2
"""

import argparse
import json
from pathlib import Path

from PIL import Image

BLOCK = 4


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('palette', type=Path, help='a JSON array of hex strings')
    parser.add_argument('--columns', type=int, required=True,
                        help='blocks across; the palette must divide into whole rows')
    args = parser.parse_args()

    colours = json.loads(args.palette.read_text())
    if not isinstance(colours, list) or not all(isinstance(c, str) for c in colours):
        raise SystemExit(f'{args.palette}: expected a JSON array of hex strings')
    if args.columns <= 0:
        raise SystemExit('--columns must be positive')
    if len(colours) % args.columns:
        raise SystemExit(f'{len(colours)} colours do not divide into rows of {args.columns}')

    rows = len(colours) // args.columns
    image = Image.new('RGBA', (args.columns * BLOCK, rows * BLOCK))
    pixels = image.load()
    for index, hex_colour in enumerate(colours):
        rgb = tuple(int(hex_colour[i:i + 2], 16) for i in (1, 3, 5))
        left = (index % args.columns) * BLOCK
        top = (index // args.columns) * BLOCK
        for y in range(top, top + BLOCK):
            for x in range(left, left + BLOCK):
                pixels[x, y] = (*rgb, 255)

    out = args.palette.with_suffix('.png')
    image.save(out)
    print(f'{out}  {image.width}x{image.height}  {len(colours)} colours')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
