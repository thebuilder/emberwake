"""Turn Codex-generated sprite sheets (6x4 grids of 256px cells on magenta) into a game sheet.
Usage: python3 -I tools/codex_import.py <name> <srcdir> ; reads sample-sheets/<name>.json for tags, timing and boxes,
writes src/art/<name>.png + .json in the same Aseprite layout the game loads."""
import sys, json, numpy as np
from PIL import Image
from pathlib import Path
ROOT = Path('/home/claude/emberwake')
name, srcdir = sys.argv[1], Path(sys.argv[2])
CW, CH, PX, PY, COLS = 160, 136, 80, 126, 8
TARGET_H = 76
# sheet -> rows of (tag, count); baselines are source y of the ground line per row
LAYOUT = {
  'move':   ([[('idle',4),('charge',2)], [('walk',6)], [('run',6)], [('jump',1),('fall',1),('jatk',2),('jkick',2)]], [243,241,232,None]),
  'attack': ([[('atk1',4),('dash',2)], [('atk2',4),('plunge',1),('grab',1)], [('atk3',5),('held',1)], [('heavy',6)]], [236,236,230,233]),
  'react':  ([[('back',4),('hurt',2)], [('down',2),('getup',2),('magic',2)], [('knee',3),('throw',3)], [('ride',2)]], [253,250,246,None]),
}
# the three sheets came back at slightly different character sizes; bring them to the move sheet's
KS = {'move': 1.0, 'attack': 0.93, 'react': 0.875}
# frames swapped for another drawing (art and hit box): no sword-straight-up frames inside ground attacks
REMAP = {('atk2',2): ('atk1',2), ('atk3',0): ('atk1',0), ('heavy',3): ('heavy',1)}
FEET = {'back','hurt','getup','magic','knee','throw'}
AIR = {'jump','fall','jatk','jkick','plunge'}
sample = json.load(open(ROOT/'sample-sheets'/f'{name}.json'))
skeys = list(sample['frames'].keys())
tags = {t['name']: t for t in sample['meta']['frameTags']}
SPX, SPY = 64, 126  # pivot of the procedural sheet

def key(img):
    a = np.asarray(img.convert('RGB')).astype(np.int32)
    m = np.minimum(a[...,0], a[...,2]) - a[...,1]
    return a, (m < 60)

cells = {}  # (tag,i) -> (rgb, opaque, baseline)
for sheet, (rows, bases) in LAYOUT.items():
    a, op = key(Image.open(srcdir/f'{sheet}.png'))
    for r, row in enumerate(rows):
        c = 0
        for tag, n in row:
            for i in range(n):
                cells[(tag, i)] = (a[r*256:(r+1)*256, c*256:(c+1)*256], op[r*256:(r+1)*256, c*256:(c+1)*256], bases[r], KS[sheet])
                c += 1

ya, xa = np.where(cells[('idle',0)][1])
S = TARGET_H / (ya.max() - ya.min() + 1)

def hipx(rgb, op):
    r, g, b = rgb[...,0], rgb[...,1], rgb[...,2]
    navy = op & (b > r + 18) & (b > g + 4) & (b < 175) & (g < 120)
    ys, xs = np.where(navy)
    if len(xs) > 150: return float(np.median(xs)), len(xs)
    ys, xs = np.where(op); return float(np.median(xs)), 0

def waist(rgb, op):
    r, g, b = rgb[...,0], rgb[...,1], rgb[...,2]
    navy = op & (b > r + 18) & (b > g + 4) & (b < 175) & (g < 120)
    ys, xs = np.where(navy)
    return float(np.percentile(ys, 5))
WAIST = None
def shrink(rgb, op, S):
    n = round(256 * S)
    al = Image.fromarray((op*255).astype(np.uint8)).resize((n, n), Image.BOX)
    pm = Image.fromarray((rgb * op[...,None]).astype(np.uint8)).resize((n, n), Image.BOX)
    al = np.asarray(al).astype(np.float32); pm = np.asarray(pm).astype(np.float32)
    out = np.zeros((n, n, 4), np.uint8)
    keep = al >= 128
    out[...,:3] = np.clip(pm / np.maximum(al, 1)[...,None] * 255, 0, 255) * keep[...,None]
    out[...,3] = keep * 255
    return out

# Standing poses: Codex redraws every frame slightly differently, which reads as jitter. Build them from one
# drawing instead, and animate it here: hair and scarf ripple behind her like a flag, plus a 1px breath.
def register(ref, cur):
    # shift (dx,dy) that best lays cur's silhouette over ref's, so redrawn standing frames do not jitter
    best, arg = -1, (0, 0)
    for dy in range(-6, 7):
        for dx in range(-6, 7):
            o = (np.roll(np.roll(cur, dy, 0), dx, 1) & ref).sum()
            if o > best: best, arg = o, (dx, dy)
    return arg
STEADY = {'idle', 'ride'}

order = []
for t in sample['meta']['frameTags']:
    for i in range(t['to'] - t['from'] + 1): order.append((t['name'], i))
assert len(order) == len(skeys), (len(order), len(skeys))
rowsN = -(-len(order) // COLS)
sheet = np.zeros((rowsN*CH, COLS*CW, 4), np.uint8)
ext = []
i0 = cells[('idle',0)]
WAIST = i0[2] - waist(i0[0], i0[1])     # standing waist height above the ground, source px of the move sheet
for n, (tag, i) in enumerate(order):
    stag, si = REMAP.get((tag, i), (tag, i))
    rgb, op, base, k = cells[(stag, si)]
    hx, navy = hipx(rgb, op)
    ys, xs = np.where(op)
    if stag in FEET:    # the react sheet's trousers are too dark to find the hips by colour: stand her on the midpoint of her boots
        R, G, B = rgb[...,0], rgb[...,1], rgb[...,2]
        boot = op & (R > G + 25) & (G > B) & (R < 150) & (R > 60)
        boot[:int(base) - 40] = False
        bx = np.where(boot)[1]
        if len(bx) > 40: hx = (bx.min() + bx.max()) / 2
    if tag in STEADY and i > 0:
        r0, o0, b0, _ = cells[(tag, 0)]
        dx, dy = register(o0, op)
        hx = hipx(r0, o0)[0] - dx
        base = (b0 if b0 is not None else np.where(o0)[0].max() + 1 + 12 / (S * k)) - dy
    elif tag == 'plunge': base = ys.max() - 6 / (S * k)
    elif tag in AIR: base = waist(rgb, op) + WAIST / k
    elif base is None: base = ys.max() + 1 + 12 / (S * k)   # seated: feet hang 12px above the ground line
    elif tag == 'down' and i == 1: base = ys.max() + 1
    if tag == 'ride': hx += 7 / (S * k)     # sit back on the saddle
    small = shrink(rgb, op, S * k)
    ox, oy = PX - round(hx * S * k), PY - round(base * S * k)
    cell = np.zeros((CH, CW, 4), np.uint8)
    sy, sx = np.where(small[...,3] > 0)
    clip = 0
    for y, x in zip(sy, sx):
        Y, X = y + oy, x + ox
        if 0 <= Y < CH and 0 <= X < CW: cell[Y, X] = small[y, x]
        else: clip += 1
    r, c = divmod(n, COLS)
    sheet[r*CH:(r+1)*CH, c*CW:(c+1)*CW] = cell
    cy, cx = np.where(cell[...,3] > 0)
    ext.append((tag, i, int(cx.min()), int(cx.max()), int(cy.min()), int(cy.max()), clip, navy))
    if clip or '-v' in sys.argv: print(tag, i, 'x', cx.min(), cx.max(), 'y', cy.min(), cy.max(), 'clip', clip, 'navy', navy)

# shared 32-colour palette
opq = sheet[...,3] > 0
pix = sheet[opq][:, :3]
strip = Image.fromarray(pix.reshape(1, -1, 3))
pal = strip.quantize(31, method=Image.Quantize.MEDIANCUT, kmeans=4)
q = Image.fromarray(sheet[...,:3]).quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB')
out = np.dstack([np.asarray(q) * opq[...,None], opq * 255]).astype(np.uint8)
art = ROOT/'src'/'art'; art.mkdir(exist_ok=True)
rgba = Image.fromarray(out)
pimg = rgba.quantize(64, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
pimg.save(art/f'{name}.png', optimize=True)

# json: same frames, tags and timing as the procedural sheet; boxes re-anchored to the new pivot
frames = {}
for n, k in enumerate(skeys):
    r, c = divmod(n, COLS)
    f = dict(sample['frames'][k])
    f['frame'] = {'x': c*CW, 'y': r*CH, 'w': CW, 'h': CH}
    f['spriteSourceSize'] = {'x': 0, 'y': 0, 'w': CW, 'h': CH}; f['sourceSize'] = {'w': CW, 'h': CH}
    f['rotated'] = False; f['trimmed'] = False
    frames[k] = f
bykey = {s['name']: {kf['frame']: kf['bounds'] for kf in s['keys']} for s in sample['meta']['slices']}
slices = []
for s in sample['meta']['slices']:
    keys = []
    for kf in s['keys']:
        n = kf['frame']; src = REMAP.get(order[n]) if n < len(order) else None
        b = dict(bykey[s['name']][order.index(src)] if src else kf['bounds'])
        if s['name'] == 'origin': b = {'x': PX, 'y': PY, 'w': 1, 'h': 1}
        else:
            b['x'] += PX - SPX; b['y'] += PY - SPY
            if s['name'] == 'hit' and b['w'] > 0 and n < len(ext):
                _, _, x0, x1, y0, y1, _, _ = ext[n]
                if b['x'] >= PX and x1 + 1 > b['x'] + b['w']: b['w'] = x1 + 1 - b['x']       # reach as far as the drawn blade
                elif b['x'] + b['w'] <= PX and x0 < b['x']: b['w'] += b['x'] - x0; b['x'] = x0
        keys.append({**kf, 'bounds': b})
    slices.append({**s, 'keys': keys})
meta = {**sample['meta'], 'image': f'{name}.png', 'size': {'w': COLS*CW, 'h': rowsN*CH}, 'slices': slices}
json.dump({'frames': frames, 'meta': meta}, open(art/f'{name}.json', 'w'))
print('scale', round(S, 3), 'sheet', COLS*CW, rowsN*CH, 'colours', len(set(map(tuple, out[opq][:, :3]))))
