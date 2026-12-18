#!/usr/bin/env python3
"""
Mechanical audit of a sprite that came back from the survey generation.

Each property is answered PASS or FAIL with numbers rather than adjectives.
Nothing here judges whether the drawing is good — that is a person's job, and
deliberately not this script's.

**Two audits, because the contract describes two.** `contract-asset.md` is the
decor's — "Ce nu acoperă: cursoarele. Ele sunt unelte, nu decor, au a doua
scară din decizii 40, propriul builder și propriul audit" — and §6 lists the
decor checks by letter. `--kind` picks which list runs, and it defaults to
`decor` because eighteen of the nineteen drawings are decor and the cursors
have their own builder to pass the flag from.

Shared by both:

  a) the image is the size it was asked to be
  b) alpha is binary: no pixel is partly transparent. Partial alpha means the
     service rendered larger and downsampled, so the edges are not authored.
  c) every opaque colour is one of the reference palette's

`--kind decor`, the letters straight out of §6:

  d) enlargement is nearest-neighbour: every delivered pixel equals the
     authored one it came from. Runs only when `--authored` is given, because
     generated art has no authored source to compare against.
  e) the object carries `outline`. §6: "fiecare obiect conține `outline` —
     înlocuiește verificarea celor două tonuri".

`--kind cursor`, which is where the two-tone and orphan rules were measured:

  + no orphan pixels: an opaque pixel with no orthogonal neighbour of its own
    colour becomes a 4x4 blot once the image is enlarged 4x
  + at least two distinct opaque colours: nothing here is drawn in one tone
  + the hotspot pixel is opaque — only when a hotspot is given

The cursor-only checks carry no letter on purpose. They used to: the orphan
rule was printed as "d) fără orfani" while §6 (d) is "mărirea e vecinul cel
mai apropiat: fiecare pixel livrat e egal cu cel autorat" — two different
checks under one letter, which is how a decor sprite could fail (d) against a
rule the contract never asked of it.

**The orphan rule does not run on decor, and that is the contract's word, not
an omission.** `contract-asset.md` line 133: "**Regula orfanului NU se aplică
decorului. Scris explicit, fiindcă o absență nescrisă arată identic cu o
omisiune.**" The reason given there is a measurement: the rule exists because a
lone pixel in a **two-tone** shape blots at 4x and because a cursor must
survive over any of her 32 colours. Decor has seventeen tones, an outline, and
a known background — and applied here the rule would forbid something
`buget-vizual` positively asks for, `wood-shade` being "liniile de fibră de o
celulă ale dalelor". A one-pixel line is an orphan by definition.

The reference palette is a parameter, never a default: pass the same PNG that
was handed to the generator, or a JSON array of hex strings. Guessing a palette
here would let a wrong one pass silently.

The size is a parameter for exactly the same reason, and is required for the
same reason. It was hardcoded to 32x32, which is the survey's size and nothing
else's: every cursor is under 16x16 and every floor tile is 64x64, so the check
failed each of them on arrival and the other three properties never got read.
A default here would be a guess about which sprite is being audited.

Two forms, because the budget states sizes both ways: an exact size for the
things that have one, and an upper bound for the cursors, which are specified
as "sub 16×16px fiecare" rather than at a fixed size.

The palette may be a PNG, a JSON array of hex strings, or `desk-palette.json`'s
array of objects with `name` and `hex`. Only the last names its colours, so only
the last lets (e) find `outline` on its own; with the other two, `--outline` says
which colour it is, and decor without either is refused rather than guessed.

Usage:
    scripts/audit-sondaj.py <sprite.png> --palette scripts/desk-palette.json --size 64x64
    scripts/audit-sondaj.py <sprite.png> --palette scripts/desk-palette.json --size 64x64 \
        --authored <authored.png>
    scripts/audit-sondaj.py <cursor.png> --palette scripts/tool-palette.json --kind cursor \
        --max-size 16x16 --hotspot 12,59
    scripts/audit-sondaj.py <tile.png> --palette scripts/desk-palette.json --size 16x16 --tile

The two-tone check needs no flag under the two-colour tool palette: it *is*
decision 40's rule — "o unealtă poartă întotdeauna amândouă tonurile, niciodată
unul singur" — because (c) already confines the opaque colours to the palette,
so two distinct ones can only be both of them.

Measured before it existed, on a 16x16 block of tool-ink alone: the other four
returned 4/4 PASS and exit 0 on a sprite that contradicts decision 40 outright.

It was also doing duty for the decor, on the argument that every object carries
the black outline so a decor sprite has two tones as well. That argument counted
ten colours and the desk palette has held seventeen since 106e8cb, but the
count was never the weak part: two distinct tones is a strictly weaker claim
than the one §6 (e) makes, and a decor sprite drawn in `wax` and `gold` and no
outline at all passes it. Decor now gets the check the contract actually wrote.

Check (f) is the one that does need a parameter, and cannot not need one: the
hotspot is not in the image. A cursor whose hotspot lands on a transparent pixel
points at nothing — she aims with a spot she cannot see, which is the pain step
3 exists to fix, reintroduced by the fix. It was found by eye once, on a bucket
whose hotspot sat on a detached drop; found by eye is found once.

The forgettability that a parameter reintroduces is closed at the caller, not
here: `build-cursors.py` carries every hotspot beside the pixels it belongs to
and prints the audit line for each, so a cursor cannot be audited without one.

Exit status is 0 only when every check that ran passes.
"""

import argparse
import json
import sys
from collections import Counter
from pathlib import Path

from PIL import Image


def hexof(rgb):
    return '#%02x%02x%02x' % rgb


def all_pixels(image):
    """Every RGBA tuple in the image, without Pillow's deprecated getdata()."""
    px = image.load()
    width, height = image.size
    return [px[x, y] for y in range(height) for x in range(width)]


def load_reference_palette(path: Path):
    """The colours the sprite is allowed to use, and their names when it has them.

    Three accepted forms, and the third is why this returns a pair: a PNG and a
    flat array of hexes are anonymous, so nothing in them can say which colour
    is `outline`, while `desk-palette.json` names every entry and can.

    Returns `(hexes, names)` where `names` maps name -> hex, or None.
    """
    if path.suffix.lower() == '.json':
        colours = json.loads(path.read_text())
        if not isinstance(colours, list) or not colours:
            raise SystemExit(f'{path}: expected a JSON array')
        if all(isinstance(c, str) for c in colours):
            return [c.lower() for c in colours], None
        if all(isinstance(c, dict) and 'hex' in c and 'name' in c for c in colours):
            return (
                [c['hex'].lower() for c in colours],
                {c['name']: c['hex'].lower() for c in colours},
            )
        raise SystemExit(
            f'{path}: expected a JSON array of hex strings, or of objects with `name` and `hex`'
        )

    image = Image.open(path).convert('RGBA')
    seen = []
    for r, g, b, a in all_pixels(image):
        if a == 0:
            continue
        colour = hexof((r, g, b))
        if colour not in seen:
            seen.append(colour)
    return seen, None


def parse_size(text: str):
    """`64x64`, or `64` for a square. Whole positive pixels only."""
    parts = text.lower().split('x')
    if len(parts) == 1:
        parts = parts * 2
    if len(parts) != 2:
        raise argparse.ArgumentTypeError(f'{text}: expected WxH or N')
    try:
        width, height = (int(p) for p in parts)
    except ValueError:
        raise argparse.ArgumentTypeError(f'{text}: expected whole numbers')
    if width <= 0 or height <= 0:
        raise argparse.ArgumentTypeError(f'{text}: expected positive numbers')
    return width, height


def check_size(image, exact, at_most):
    """Exact when a size was given, an upper bound when a ceiling was."""
    got = f'{image.width}x{image.height}'
    if exact is not None:
        want = f'{exact[0]}x{exact[1]}'
        return image.size == exact, f'dimensiune {got} (cerut exact {want})'
    want = f'{at_most[0]}x{at_most[1]}'
    ok = image.width <= at_most[0] and image.height <= at_most[1]
    return ok, f'dimensiune {got} (cerut cel mult {want})'


def check_binary_alpha(pixels):
    partial = Counter(a for _, _, _, a in pixels if 0 < a < 255)
    if not partial:
        return True, 'alfa binar: 0 pixeli cu 0 < alfa < 255'
    total = sum(partial.values())
    worst = ', '.join(f'alfa={a}: {n}px' for a, n in sorted(partial.items())[:8])
    return False, f'alfa parțial pe {total} pixeli ({worst})'


def check_palette(pixels, palette):
    allowed = set(palette)
    foreign = Counter(hexof((r, g, b)) for r, g, b, a in pixels if a == 255 and hexof((r, g, b)) not in allowed)
    used = {hexof((r, g, b)) for r, g, b, a in pixels if a == 255}
    if not foreign:
        return True, f'{len(used)} culori opace, toate din cele {len(palette)} ale paletei'
    lines = [f'{len(foreign)} culori străine, pe {sum(foreign.values())} pixeli:']
    for colour, count in foreign.most_common():
        lines.append(f'      {colour}  {count}px')
    return False, '\n'.join(lines)


def check_orphans(image):
    """An opaque pixel with no orthogonal neighbour of the same colour.

    Opaque only, on both sides of the comparison. A partly transparent pixel is
    already check (b)'s finding, and counting it here too would report one
    defect twice under two different names.
    """
    width, height = image.size
    px = image.load()
    orphans = []
    for y in range(height):
        for x in range(width):
            r, g, b, a = px[x, y]
            if a != 255:
                continue
            mine = (r, g, b, 255)
            has_kin = False
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < width and 0 <= ny < height and px[nx, ny] == mine:
                    has_kin = True
                    break
            if not has_kin:
                orphans.append((x, y, hexof((r, g, b))))
    if not orphans:
        return True, '0 pixeli orfani'
    lines = [f'{len(orphans)} pixeli orfani:']
    for x, y, colour in orphans[:20]:
        lines.append(f'      ({x},{y})  {colour}')
    if len(orphans) > 20:
        lines.append(f'      … și încă {len(orphans) - 20}')
    return False, '\n'.join(lines)


def check_cutout(pixels):
    """The sprite is cut out of its frame — at least one fully transparent pixel.

    Check (b) cannot see this, and the gap is not theoretical: "binary alpha" is
    satisfied by an image where every pixel is 255, so an object sitting on an
    opaque field passes it. Three of the five PixelLab calls came back that way,
    and the 300x148 book scored 4/4 PASS while carrying a full parchment
    background and a drop shadow the budget excludes.

    Not run on a tile, and `--tile` is why: `buget-vizual` line 104 says the wood
    tiles "sângerează în afara ecranului pe toate laturile", so a tile with a
    transparent edge would show the desk through the floor. The exemption is a
    flag rather than a guess about the sprite, for the same reason the palette is.
    """
    clear = sum(1 for _, _, _, a in pixels if a == 0)
    if clear:
        return True, f'{clear} pixeli transparenți din {len(pixels)} — sprite-ul e decupat'
    return False, (f'niciun pixel transparent din {len(pixels)} — obiectul nu e decupat, '
                   f'stă pe un câmp opac. Dacă e dală, spune `--tile`.')


def check_nearest_neighbour(image, authored_path: Path):
    """§6 (d): "mărirea e vecinul cel mai apropiat: fiecare pixel livrat e egal cu cel autorat".

    The failure this guards is a delivered file that went through a resampler
    rather than a whole-number block copy. Partial alpha catches the blatant
    version; this catches the quiet one, where every pixel is opaque and some of
    them are the average of two authored neighbours.
    """
    authored = Image.open(authored_path).convert('RGBA')
    if image.width % authored.width or image.height % authored.height:
        return False, (f'livrat {image.width}x{image.height} nu e un multiplu întreg al '
                       f'autoratului {authored.width}x{authored.height}')
    kx = image.width // authored.width
    ky = image.height // authored.height
    if kx != ky:
        return False, f'scară neuniformă: {kx}x pe orizontală, {ky}x pe verticală'
    src = authored.load()
    dst = image.load()
    wrong = []
    for y in range(image.height):
        for x in range(image.width):
            if dst[x, y] != src[x // kx, y // ky]:
                wrong.append((x, y))
    if not wrong:
        return True, f'mărire ×{kx} exactă: toți cei {image.width * image.height} pixeli livrați egali cu autoratul'
    lines = [f'{len(wrong)} pixeli livrați diferă de autorat (mărire ×{kx}):']
    for x, y in wrong[:20]:
        lines.append(f'      ({x},{y})  livrat {hexof(dst[x, y][:3])}  autorat {hexof(src[x // kx, y // ky][:3])}')
    if len(wrong) > 20:
        lines.append(f'      … și încă {len(wrong) - 20}')
    return False, '\n'.join(lines)


def check_outline(pixels, outline_hex):
    """§6 (e): "fiecare obiect conține `outline`".

    Strictly stronger than the two-tone count it replaces, and that is the whole
    point: a decor sprite in `wax` and `gold` has two tones and no outline, and
    the old check called that a pass.
    """
    used = {hexof((r, g, b)) for r, g, b, a in pixels if a == 255}
    if outline_hex in used:
        n = sum(1 for r, g, b, a in pixels if a == 255 and hexof((r, g, b)) == outline_hex)
        return True, f'conține `outline` {outline_hex} pe {n} pixeli'
    if not used:
        return False, 'niciun pixel opac — desenul e gol'
    return False, (f'nu conține `outline` {outline_hex}; '
                   f'{len(used)} tonuri opace: {", ".join(sorted(used))}')


def parse_hotspot(text: str):
    """`3,14` — the pixel the pointer actually is, in this file's own space."""
    parts = text.split(',')
    if len(parts) != 2:
        raise argparse.ArgumentTypeError(f'{text}: expected X,Y')
    try:
        x, y = (int(p) for p in parts)
    except ValueError:
        raise argparse.ArgumentTypeError(f'{text}: expected whole numbers')
    if x < 0 or y < 0:
        raise argparse.ArgumentTypeError(f'{text}: expected non-negative numbers')
    return x, y


def check_hotspot(image, hotspot):
    """The hotspot pixel is opaque — a pointer aimed at a pixel that is there."""
    x, y = hotspot
    if not (0 <= x < image.width and 0 <= y < image.height):
        return False, f'punctul fierbinte ({x},{y}) e în afara imaginii {image.width}x{image.height}'
    r, g, b, a = image.load()[x, y]
    if a != 255:
        return False, f'punctul fierbinte ({x},{y}) are alfa {a} — arată spre un pixel care nu e acolo'
    return True, f'punctul fierbinte ({x},{y}) e opac, {hexof((r, g, b))}'


def check_two_tones(pixels):
    """At least two distinct opaque colours — never a single-tone drawing.

    Reported with the colours themselves rather than just a count, because the
    useful thing when this fails is *which* tone was drawn and which is missing.
    """
    used = sorted({hexof((r, g, b)) for r, g, b, a in pixels if a == 255})
    if len(used) >= 2:
        return True, f'{len(used)} tonuri distincte: {", ".join(used)}'
    if not used:
        return False, 'niciun pixel opac — desenul e gol'
    return False, f'un singur ton, {used[0]} — decizia 40 cere perechea, niciodată unul singur'


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('sprite', type=Path)
    parser.add_argument('--palette', type=Path, required=True,
                        help='the palette PNG handed to the generator, or a JSON array of hexes')
    # Which of the contract's two audits to run. The default is `decor` because
    # eighteen of the nineteen drawings are decor, and because the cursors have
    # `build-cursors.py` to pass the flag from — a default that has to be
    # remembered by hand is the one that gets forgotten.
    #
    # `contract-asset.md` line 133, in as many words:
    #   "Regula orfanului NU se aplică decorului. Scris explicit, fiindcă o
    #    absență nescrisă arată identic cu o omisiune."
    # So the orphan rule runs for `cursor` and not for `decor`, and this comment
    # is here so that reading the code cannot suggest it was merely forgotten.
    parser.add_argument('--kind', choices=('decor', 'cursor'), default='decor',
                        help='which audit: decor (contract §6, the default) or cursor')
    # Required, and one or the other: a sprite audited against no size at all
    # would pass (a) by having no opinion, which is worse than failing it.
    size = parser.add_mutually_exclusive_group(required=True)
    size.add_argument('--size', type=parse_size, help='exact size, e.g. 64x64 or 64')
    size.add_argument('--max-size', type=parse_size, dest='max_size',
                      help='upper bound, e.g. 16x16 — for the cursors, specified as "sub 16×16px"')
    # Optional, because only a cursor has one — a palette strip and a floor tile
    # do not. Given in THIS file's pixel space: the authored sprite and the
    # delivered 4x enlargement have different hotspots for the same corner.
    parser.add_argument('--hotspot', type=parse_hotspot,
                        help='the pixel the pointer is, e.g. 3,14 — cursors only')
    # Optional, and skipped rather than assumed when absent: art that came back
    # from a generator has no authored source, so there is nothing to compare
    # it against. A skipped check is printed as skipped, never as a pass.
    parser.add_argument('--authored', type=Path,
                        help='the authored sprite the delivered one was enlarged from — decor (d)')
    parser.add_argument('--outline', type=str,
                        help="the outline colour, e.g. #150e09 — decor (e), when the palette has no names")
    # A tile covers its whole frame on purpose, so the cutout check does not
    # apply to it. `buget-vizual` line 104 on the wood tiles: "Sângerează în
    # afara ecranului pe toate laturile."
    parser.add_argument('--tile', action='store_true',
                        help='the sprite covers its whole frame by design (a floor tile)')
    args = parser.parse_args()

    palette, names = load_reference_palette(args.palette)
    image = Image.open(args.sprite).convert('RGBA')
    pixels = all_pixels(image)

    outline_hex = None
    if args.kind == 'decor':
        outline_hex = (args.outline or (names or {}).get('outline') or '').lower() or None
        if outline_hex is None:
            raise SystemExit(
                f'{args.palette}: nu-mi spune care culoare e `outline`, deci §6 (e) nu poate rula.\n'
                f'Dă --outline #rrggbb, sau folosește scripts/desk-palette.json, care își numește culorile.\n'
                f'Ghicitul aici ar lăsa un desen fără contur să treacă.'
            )
        if outline_hex not in palette:
            raise SystemExit(f'--outline {outline_hex} nu e în paleta dată ({len(palette)} culori)')

    print(f'sprite:  {args.sprite}')
    print(f'audit:   {args.kind}')
    print(f'paletă:  {args.palette}  ({len(palette)} culori)')
    print(f'mărime:  {"exact " + "x".join(map(str, args.size)) if args.size else "cel mult " + "x".join(map(str, args.max_size))}')
    if args.hotspot:
        print(f'hotspot: {args.hotspot[0]},{args.hotspot[1]}')
    print()

    results = [
        ('a) dimensiune', *check_size(image, args.size, args.max_size)),
        ('b) alfa binar', *check_binary_alpha(pixels)),
        ('c) culori din paletă', *check_palette(pixels, palette)),
    ]
    skipped = []
    # Unlettered, and for the same reason the cursor checks are: `contract-asset`
    # §6 letters five checks and this is not one of them. It runs for both kinds
    # — a cursor with no transparency is a square block of ink.
    if args.tile:
        skipped.append('+ decupaj — `--tile`, dala acoperă tot cadrul prin construcție')
    else:
        results.append(('+ decupaj', *check_cutout(pixels)))
    if args.kind == 'decor':
        # §6's own letters. (d) needs the authored file and says so when it has
        # none; the orphan rule is absent here on purpose — see line 133, quoted
        # beside `--kind` above.
        if args.authored is not None:
            results.append(('d) mărire vecin apropiat', *check_nearest_neighbour(image, args.authored)))
        else:
            skipped.append('d) mărire vecin apropiat — fără --authored, nu s-a putut rula')
        results.append(('e) conține outline', *check_outline(pixels, outline_hex)))
    else:
        # The cursor list, unlettered: `contract-asset.md` letters the decor's
        # checks and these are not those. Printing them as (d) and (e) is what
        # made a decor sprite fail a cursor rule under the contract's own letter.
        results.append(('+ fără orfani', *check_orphans(image)))
        results.append(('+ ambele tonuri', *check_two_tones(pixels)))
        if args.hotspot is not None:
            results.append(('+ punct fierbinte opac', *check_hotspot(image, args.hotspot)))

    for label, ok, detail in results:
        print(f'{"PASS" if ok else "FAIL"}  {label}: {detail}')
    for note in skipped:
        print(f'SĂRIT {note}')

    failed = [label for label, ok, _ in results if not ok]
    print()
    print(f'{len(results) - len(failed)}/{len(results)} PASS' + (f' — picate: {", ".join(failed)}' if failed else ''))
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
