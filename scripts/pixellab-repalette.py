#!/usr/bin/env python3
"""Ce vine de la PixelLab, mapat pe cele 17 ale biroului, și trecut prin audit.

Rulează după `node scripts/pixellab-probe.mjs`, pe fișierul pe care îl lasă
acela. Nu cheamă serviciul și nu costă nimic, deci se poate relua oricât.

TREI LUCRURI SE MĂSOARĂ, ȘI AL TREILEA E CEL CARE DECIDE.

  1. ce a venit — mărime, câte culori, câtă alfa parțială
  2. ce rămâne după mapare — câte din cele 17 sunt chiar folosite
  3. **dacă ceara a rămas roșie**

Al treilea e proba. Cele 17 acoperă 59,8° de nuanță din 360 — măsurat pe
culorile cu C>0,02 în OKLCh, interval 27,7° (leather-light) – 87,6°
(parchment); cifra de 37° de dinainte era a paletei de zece, de dinaintea
rampelor. Iar 73% dintre culorile arbitrare ajung, în OKLab, la peste 0,10 de
cea mai apropiată — adică altă culoare. `repaletare-proba.png` arată un accent
verde care dispare complet în maro. Ceara e singurul roșu al paletei, deci
sigiliul e obiectul pe care întrebarea se poate pune: dacă `color_image` chiar
constrânge generarea, ceara se întoarce ceară. Dacă nu, se întoarce lemn, și
atunci fiecare obiect generat cere corectură de mână — ceea ce e chiar motivul
pentru care nu-l conectăm.

Maparea e nearest în OKLab, nu în RGB. Diferența e mică aici, și e măsurată:
paleta e o scară brun-auriu, deci un spațiu perceptual n-are ce nuanță să
respecte mai bine. Se folosește totuși, fiindcă e corect pe orice paletă
viitoare, nu fiindcă plătește pe asta.

Alfa se binarizează la 50%: contractul §6 (b) cere 0 sau 255, iar ce vine de la
un generator are muchii moi prin construcție.
"""

import json
import math
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
# Ce obiect se repaletează, din linia de comandă: același script, alt fișier.
NAME = sys.argv[1] if len(sys.argv) > 1 else 'seal'
RAW = ROOT / '.pixellab-out' / f'{NAME}-raw.png'
OUT = ROOT / '.pixellab-out' / f'{NAME}-17.png'
PALETTE = json.loads((ROOT / 'scripts' / 'desk-palette.json').read_text('utf-8'))
CEARA = {'wax', 'wax-shade'}


def srgb_to_linear(c):
    c /= 255
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def oklab(rgb):
    r, g, b = (srgb_to_linear(v) for v in rgb)
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = (v ** (1 / 3) if v > 0 else 0.0 for v in (l, m, s))
    return (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)


def main():
    if not RAW.exists():
        raise SystemExit(f'{RAW} nu există — rulează întâi `node scripts/pixellab-probe.mjs`')
    im = Image.open(RAW).convert('RGBA')
    px = im.load()

    seen, partial = {}, 0
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if 0 < a < 255:
                partial += 1
            if a > 127:
                seen[(r, g, b)] = seen.get((r, g, b), 0) + 1
    print(f'1. ce a venit: {im.width}x{im.height}, {len(seen)} culori opace, '
          f'{partial} pixeli cu alfa parțială')

    names = [e['name'] for e in PALETTE]
    rgbs = [tuple(int(e['hex'][i:i + 2], 16) for i in (1, 3, 5)) for e in PALETTE]
    labs = [oklab(c) for c in rgbs]
    cache, worst = {}, 0.0
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a <= 127:
                px[x, y] = (0, 0, 0, 0)
                continue
            if (r, g, b) not in cache:
                lab = oklab((r, g, b))
                i = min(range(len(rgbs)), key=lambda j: math.dist(lab, labs[j]))
                cache[(r, g, b)] = (i, math.dist(lab, labs[i]))
            i, d = cache[(r, g, b)]
            worst = max(worst, d)
            px[x, y] = (*rgbs[i], 255)

    used = {}
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][3] == 255:
                used[px[x, y][:3]] = used.get(px[x, y][:3], 0) + 1
    total = sum(used.values())
    by_name = {names[rgbs.index(c)]: n for c, n in used.items()}
    print(f'2. după mapare: {len(used)} din cele {len(PALETTE)} folosite, '
          f'cea mai mare deplasare {worst:.3f} în OKLab')
    for n, c in sorted(by_name.items(), key=lambda kv: -kv[1]):
        print(f'     {n:16} {c:5}  {c / total * 100:5.1f}%')

    ceara = sum(c for n, c in by_name.items() if n in CEARA)
    OUT.parent.mkdir(exist_ok=True)
    im.save(OUT)
    print()
    verdict = ceara / total * 100 if total else 0
    print(f'3. CEARA: {ceara} pixeli, {verdict:.1f}% din obiect')
    print('   ' + ('TRECE — sigiliul s-a întors roșu, deci color_image constrânge'
                   if verdict >= 15 else
                   'PICĂ — ceara nu s-a întors ceară; repaletarea costă cât arată repaletare-proba.png'))
    print()
    print(f'{OUT}')
    # `desk-palette.json` rather than the PNG handed to the generator: they carry
    # the same seventeen colours, but only the JSON names them, and §6 (e) has to
    # know which one is `outline`.
    print(f'audit: python3 scripts/audit-sondaj.py {OUT} '
          f'--palette scripts/desk-palette.json --size {im.width}x{im.height}')
    return 0 if verdict >= 15 else 1


if __name__ == '__main__':
    sys.exit(main())
