#!/usr/bin/env python3
"""Cuts assets/scene/source/raid.png into the night raid atlas (assets/scene/raid.png) and js/data/raid-art.js.
Sprites are found by their outline and numbered row by row, so a new sheet must keep the same order."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
T = 48  # atlas pixels per grid cell
src = Image.open(ROOT / 'assets/scene/source/raid.png').convert('RGBA')
a = np.array(src).astype(int)
white = ((a[:, :, :3].min(axis=2) > 232) | (a[:, :, 3] < 20))
lab, _ = ndimage.label(white)
edge = set(lab[0]) | set(lab[-1]) | set(lab[:, 0]) | set(lab[:, -1])
edge.discard(0)
fg = ~np.isin(lab, list(edge))  # white inside an outline (aprons, hats) stays
lab, _ = ndimage.label(ndimage.binary_dilation(fg, iterations=2))
found = []
for i, sl in enumerate(ndimage.find_objects(lab), 1):
    m = fg[sl] & (lab[sl] == i)
    if m.sum() < 1500:
        continue
    yy, xx = np.nonzero(m)
    x0, y0, x1, y1 = sl[1].start + xx.min(), sl[0].start + yy.min(), sl[1].start + xx.max() + 1, sl[0].start + yy.max() + 1
    px = np.array(src.crop((x0, y0, x1, y1)))
    px[:, :, 3] = np.where(m[yy.min():yy.max() + 1, xx.min():xx.max() + 1], px[:, :, 3], 0)
    found.append(((y0 + y1) // 2 // 180, x0, Image.fromarray(px)))
S = [f[2] for f in sorted(found, key=lambda f: f[:2])]
assert len(S) == 52, len(S)


def small(img, w, h):
    out = np.array(img.convert('RGBa').resize((w, h), Image.BOX).convert('RGBA'))
    out[:, :, 3] = np.where(out[:, :, 3] > 110, 255, 0)  # hard edges, as pixel art has
    return Image.fromarray(out)


def thing(i, scale=None):
    """An object standing on the bottom of one cell."""
    img = S[i]
    k = scale or min((T - 2) / img.width, (T - 2) / img.height)
    w, h = min(T, round(img.width * k)), min(T, round(img.height * k))
    cell = Image.new('RGBA', (T, T))
    cell.paste(small(img, w, h), ((T - w) // 2, T - 1 - h))
    return cell


def tile(i):
    """A ground tile without the soft rim of the sheet."""
    img = S[i]
    return small(img.crop((5, 5, img.width - 5, img.height - 5)), T, T)


def span(img, cw, ch):
    """A piece covering cw x ch cells."""
    cell = Image.new('RGBA', (cw * T, ch * T))
    w, h = (cw * T - 2, ch * T - 6) if cw > ch else (cw * T - 6, ch * T - 2)
    cell.paste(small(img, w, h), ((cw * T - w) // 2, (ch * T - h) // 2))
    return cell


people = 46 / 132
art = {
    'log_h': span(S[0], 3, 1), 'log_v': span(S[1], 1, 3),
    'crate_h': span(S[3].rotate(90, expand=True), 2, 1), 'crate_v': span(S[3], 1, 2),
    'barrel': thing(4), 'fire0': thing(5), 'fire1': thing(6), 'fire2': thing(7), 'H': thing(8), 'S': thing(9), 'C': thing(10),
}
for i, name in enumerate(['bandit', 'guard', 'cook', 'wright', 'scout', 'trader', 'healer']):
    art[f'{name}_m'] = thing(11 + 2 * i, people)
    art[f'{name}_f'] = thing(12 + 2 * i, people)
for i in range(4):
    art[f'grass{i}'] = tile(25 + i)
for i in range(2):
    art[f'forest{i}'] = tile(29 + i)
    art[f'earth{i}'] = tile(36 + i)
    art[f'rock{i}'] = tile(40 + i)
art['water'] = tile(39)
art['trail'] = tile(42)
for i in range(3):
    art[f'tree{i}'] = thing(46 + i)

# The dog is not on the sheet: drawn here, 16 x 16 scaled up three times.
DOG = [
    '................', '................', '................', '..........k..k..', '.........kbkkbk.', '.........kbbbbk.',
    '.kk......kbkbbbk', '.kbk.....kbbbllk', '..kbkkkkkkbbbkk.', '..kbbbbbbbbblk..', '...kbbbbbbblk...', '...kbbbbbbblk...',
    '...kbblkkkblk...', '...kbk.kk.kbk...', '...kbk....kbk...', '...kkk....kkk...',
]
COAT = {'.': (0, 0, 0, 0), 'k': (45, 28, 18, 255), 'b': (168, 112, 62, 255), 'l': (222, 184, 132, 255)}
assert all(len(r) == 16 for r in DOG) and len(DOG) == 16
dog = Image.new('RGBA', (16, 16))
dog.putdata([COAT[c] for row in DOG for c in row])
art['dog'] = dog.resize((T, T), Image.NEAREST)

# the journal's raid icon: the bandit's head and shoulders
b = S[11]
side = min(b.width, round(b.height * 0.68))
small(b.crop(((b.width - side) // 2, 0, (b.width + side) // 2, side)), 20, 20).save(ROOT / 'icons/ui/raid.png', optimize=True)

# shelf packing into 8 columns of cells
W, used, where = 8, set(), {}
for name, img in sorted(art.items(), key=lambda kv: -kv[1].height * kv[1].width):
    cw, ch = img.width // T, img.height // T
    y = 0
    while name not in where:
        for x in range(W - cw + 1):
            cells = {(x + i, y + j) for i in range(cw) for j in range(ch)}
            if not cells & used:
                used |= cells
                where[name] = (x, y, cw, ch)
                break
        y += 1
atlas = Image.new('RGBA', (W * T, (max(y for _, y in used) + 1) * T))
for name, (x, y, _, _) in where.items():
    atlas.paste(art[name], (x * T, y * T))
atlas.save(ROOT / 'assets/scene/raid.png', optimize=True)
rows = ', '.join(f"{k}: [{', '.join(map(str, where[k]))}]" for k in art)
(ROOT / 'js/data/raid-art.js').write_text(
    '// Made by tools/convert-raid-assets.py: where each picture sits in assets/scene/raid.png, as [column, row, width, height] in cells.\n'
    f'export const ART_CELL = {T};\nexport const ART = {{ {rows} }};\n')
