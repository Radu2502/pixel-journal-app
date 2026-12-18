"""What every drawing in `scripts/art/` is made with, and nothing that is a drawing.

The contract (`contract-asset.md`) is the same for all nineteen: seventeen tones
from `desk-palette.json` plus transparent, binary alpha, one authored pixel to
one grain, delivered at x4 by nearest neighbour, and every object carries
`outline`. So the palette, the enlargement, the audit and the deterministic
noise live here once, and a drawing module contributes only pixels.

Two ways to say pixels, and which one a drawing uses is decided by whether a
person can read it:

- a character grid, `grid(rows, legend)`, for anything small enough to be read
  as text — the way the cursors are written;
- composition from the layout's names, for the book and the floor, whose every
  dimension is a derivation and would silently disagree with `bookLayout.ts`
  if it were typed out.

Nothing here chooses a colour or a size. The palette comes from the JSON, the
sizes from the drawing, and `wear()` is the only irregularity allowed: seeded,
so the same drawing comes out of every build and a diff shows a change.

`remap` — a tone map over one drawing — left on 7 September with the last of
its callers: the floor keeps its own map, and the small objects it served are
committed PNGs now (decizii 49).
"""

import json
import re
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent.parent
OUT = ROOT / 'src' / 'ui' / 'art'
SCALE = 4  # contract §1: decor ships at x4

PALETTE = {e['name']: e['hex'] for e in json.loads((ROOT / 'scripts' / 'desk-palette.json').read_text('utf-8'))}
CLEAR = (0, 0, 0, 0)


def rgba(name):
    """A palette name as the RGBA tuple PIL wants. `None` is transparent."""
    if name is None:
        return CLEAR
    h = PALETTE[name]
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)


def hexof(px):
    return '#%02x%02x%02x' % px[:3]


def wear(x, y, salt=0):
    """Deterministic irregularity in [0, 1). The same drawing every build.

    Ornament may vary in content but never in period — that is what keeps the
    corners closing and lets the audit count repeats.
    """
    n = (x * 73856093) ^ (y * 19349663) ^ (salt * 83492791)
    n = (n ^ (n >> 13)) * 1274126177
    return ((n ^ (n >> 16)) & 0xFFFF) / 0xFFFF


# --- the frame, read out of the code rather than retyped -----------------------
#
# Parsed, not copied. A constant duplicated here would be the fault decizii 41
# and probleme-gasite §17 are both about: a number derived in one place and
# typed in another is invisible for exactly as long as the two agree.
def _const(src, name):
    m = re.search(rf'export const {name} = (\d+)', src)
    if not m:
        raise SystemExit(f'{name} nu se mai găsește în sursă')
    return int(m.group(1))


def book_layout():
    src = (ROOT / 'src' / 'ui' / 'bookLayout.ts').read_text('utf-8')
    grid = (ROOT / 'src' / 'pixel' / 'pixelGrid.ts').read_text('utf-8')
    v = {'GRID_W': _const(grid, 'GRID_W'), 'GRID_H': _const(grid, 'GRID_H')}
    for name in ('PAGE_PADDING_X', 'PAGE_PADDING_Y', 'SPINE', 'BOOK_EDGE'):
        v[name] = _const(src, name)
    v['PAGE_W'] = v['GRID_W'] + 2 * v['PAGE_PADDING_X']
    v['PAGE_H'] = v['GRID_H'] + 2 * v['PAGE_PADDING_Y']
    v['BOOK_W'] = 2 * v['PAGE_W'] + v['SPINE'] + 2 * v['BOOK_EDGE']
    v['BOOK_H'] = v['PAGE_H'] + 2 * v['BOOK_EDGE']
    return v


L = book_layout()


# --- pixels -------------------------------------------------------------------
class Canvas:
    """An authored image: one pixel per grain, transparent until painted."""

    def __init__(self, w, h):
        self.im = Image.new('RGBA', (w, h), CLEAR)
        self.px = self.im.load()
        self.w, self.h = w, h

    def put(self, x, y, tone):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[x, y] = rgba(tone)

    def get(self, x, y):
        return self.px[x, y]

    def rect(self, x0, y0, w, h, tone):
        for y in range(y0, y0 + h):
            for x in range(x0, x0 + w):
                self.put(x, y, tone)

    def hline(self, x0, x1, y, tone):
        for x in range(x0, x1 + 1):
            self.put(x, y, tone)

    def vline(self, x, y0, y1, tone):
        for y in range(y0, y1 + 1):
            self.put(x, y, tone)

    def blit(self, other, x0, y0):
        """Paint another canvas over this one; its transparent pixels leave this alone."""
        for y in range(other.h):
            for x in range(other.w):
                p = other.px[x, y]
                if p[3]:
                    if 0 <= x0 + x < self.w and 0 <= y0 + y < self.h:
                        self.px[x0 + x, y0 + y] = p

    def outline_around(self, tone='outline'):
        """A one-grain contour on every transparent pixel touching an opaque one.

        The way most objects get their `outline`: draw the body in its tones,
        then ring it. Drawn only outward, so the body keeps every pixel it was
        given and the object grows by one grain on each side it touches.
        """
        marks = []
        for y in range(self.h):
            for x in range(self.w):
                if self.px[x, y][3]:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < self.w and 0 <= ny < self.h and self.px[nx, ny][3]:
                        marks.append((x, y))
                        break
        for x, y in marks:
            self.px[x, y] = rgba(tone)


def grid(rows, legend):
    """A drawing written as text: one character per grain, `.` transparent.

    Every row has to be as long as the first, because a short row is a
    drawing that shifted a grain to the right without anyone seeing it.
    """
    w = len(rows[0])
    c = Canvas(w, len(rows))
    for y, row in enumerate(rows):
        if len(row) != w:
            raise SystemExit(f'rândul {y} are {len(row)} caractere, primul are {w}')
        for x, ch in enumerate(row):
            if ch == '.':
                continue
            if ch not in legend:
                raise SystemExit(f'caracterul {ch!r} nu e în legendă')
            c.put(x, y, legend[ch])
    return c


def enlarge(canvas, scale=SCALE):
    """Nearest neighbour, written out so no library default can soften it."""
    out = Image.new('RGBA', (canvas.w * scale, canvas.h * scale), CLEAR)
    src, dst = canvas.px, out.load()
    for y in range(out.height):
        for x in range(out.width):
            dst[x, y] = src[x // scale, y // scale]
    return out


def audit(canvas, expect=None):
    """Contract §6 on the authored drawing: a) size b) binary alpha c) palette e) outline."""
    problems = []
    if expect and (canvas.w, canvas.h) != tuple(expect):
        problems.append(f'a) mărime {canvas.w}x{canvas.h}, se cere {expect[0]}x{expect[1]}')
    seen, partial = set(), 0
    for y in range(canvas.h):
        for x in range(canvas.w):
            r, g, b, a = canvas.px[x, y]
            if a not in (0, 255):
                partial += 1
            elif a == 255:
                seen.add(hexof((r, g, b)))
    if partial:
        problems.append(f'b) {partial} pixeli cu alfa parțială')
    stray = seen - set(PALETTE.values())
    if stray:
        problems.append(f'c) culori din afara paletei: {sorted(stray)}')
    if PALETTE['outline'] not in seen:
        problems.append('e) obiectul nu poartă `outline`')
    return problems, seen


def deliver(name, canvas, anchors, expect=None, points=None):
    """Write authored and x4 files, check the enlargement, record the anchor.

    `points` are named grain coordinates inside the drawing that the component
    needs — the wick a flame sits on, the hole an ink colour shows through —
    written into `anchors.json` in both spaces so nothing is ever typed in CSS.
    """
    problems, seen = audit(canvas, expect)
    big = enlarge(canvas)
    for y in (0, big.height // 2, big.height - 1):
        for x in (0, big.width // 2, big.width - 1):
            if big.getpixel((x, y)) != canvas.px[x // SCALE, y // SCALE]:
                problems.append(f'd) mărirea nu e vecinul cel mai apropiat la ({x},{y})')
    (OUT / 'authored').mkdir(parents=True, exist_ok=True)
    canvas.im.save(OUT / 'authored' / f'{name}.png')
    big.save(OUT / f'{name}.png')
    entry = {'width': big.width, 'height': big.height,
             'authored': {'width': canvas.w, 'height': canvas.h}}
    for key, value in (points or {}).items():
        entry[key] = {k: v * SCALE for k, v in value.items()}
        entry['authored'][key] = dict(value)
    anchors[name] = entry
    print(f'{"BAD " if problems else "OK  "}{name:12} {canvas.w:3}x{canvas.h:<3} → {big.width:4}x{big.height:<4}'
          f'  {len(seen):2} culori')
    for p in problems:
        print(f'      {p}')
    return not problems
