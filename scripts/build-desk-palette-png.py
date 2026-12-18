#!/usr/bin/env python3
"""
Build the ten-colour palette image that PixelLab's `color_image` parameter takes.

There is no field that accepts a list of hex strings — the palette has to be
delivered as an image whose pixels are the palette colours. So this reads
`desk-palette.json`, which is the source of truth, and writes the PNG beside it.

Layout: five columns by two rows of 4x4 blocks, one block per colour, in the
order the JSON lists them, which is the value scale from lightest to darkest.
The whole image is 20x8. Blocks rather than single pixels so the palette
survives any resampling on the service side.

The PNG is committed, not generated on demand. An artefact that only exists
after someone remembers to run a script is an artefact that gets lost — which is
exactly what happened to the last one. `src/ui/deskPalette.test.ts` holds the
committed file to the JSON, so the two cannot drift apart in silence.

Usage:  scripts/build-desk-palette-png.py
"""

import json
from pathlib import Path

from PIL import Image

BLOCK = 4

HERE = Path(__file__).resolve().parent


def main() -> int:
    palette = json.loads((HERE / 'desk-palette.json').read_text())
    # One row of however many colours there are. It was five across and two
    # down while the palette was ten; at seventeen — a prime — every grid but a
    # single row leaves holes, and a hole is a transparent block on a sheet whose
    # whole guarantee is that no colour arrives diluted. A single row also reads
    # left to right as the value scale, which is what the JSON reads top to
    # bottom. Nothing here is typed: the shape follows the palette.

    image = Image.new('RGBA', (len(palette) * BLOCK, BLOCK))
    pixels = image.load()

    for i, colour in enumerate(palette):
        hex_value = colour['hex']
        rgb = tuple(int(hex_value[j:j + 2], 16) for j in (1, 3, 5))
        col, row = i, 0
        for dy in range(BLOCK):
            for dx in range(BLOCK):
                pixels[col * BLOCK + dx, row * BLOCK + dy] = rgb + (255,)

    out = HERE / 'desk-palette.png'
    image.save(out)

    print(f'{out}  {image.width}x{image.height}, {len(palette)} colours')
    for colour in palette:
        print(f"    {colour['hex']}  {colour['name']}")
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
