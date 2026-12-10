#!/usr/bin/env python3
"""Cut the parallax sheets into separate, trimmed sprites.

    python3 tools/cut_sprites.py

Reads  assets/images/parallax/parallax_*.png, and the runway supplied as
       assets/images/sprites/base-board.png
Writes assets/images/sprites/<name>.png   one trimmed sprite per element
       js/sprites-manifest.js             sizes, offsets and anchor points
       js/sprites-data.js                 the same PNGs as data: URLs, used only
                                          when the page is opened from file://
                                          (file:// images taint a canvas, which
                                          would block the WebM export)

Alpha clean-up: the source PNGs keep "opaque" pixels at alpha 252-254 and
carry faint specks (alpha 1-40) around the shapes. Stacked layers would read
slightly see-through and speckled, so alpha >= 220 becomes 255, alpha <= 24
becomes 0, and islands smaller than MIN_ISLAND pixels are dropped.

Needs Pillow, numpy and scipy. Run it again after changing a source sheet;
its output is committed, so the page never needs it to play.
"""
import base64
import io
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'images', 'parallax')
OUT = os.path.join(ROOT, 'assets', 'images', 'sprites')
MANIFEST = os.path.join(ROOT, 'js', 'sprites-manifest.js')
DATA = os.path.join(ROOT, 'js', 'sprites-data.js')

ALPHA_LO, ALPHA_HI = 24, 220
MIN_ISLAND = 300      # px, at alpha > 128
GROUP_GAP = 20        # px: parts closer than this belong to one sprite
PAD = 2               # px of transparent margin kept around each sprite


def load(name):
    return Image.open(os.path.join(SRC, name))


def clean(rgba):
    a = rgba[:, :, 3].astype(np.int32)
    a[a <= ALPHA_LO] = 0
    a[a >= ALPHA_HI] = 255
    solid = a > 128
    lab, n = ndi.label(solid)
    if n:
        sizes = ndi.sum(solid, lab, range(1, n + 1))
        keep_solid = np.isin(lab, np.where(sizes >= MIN_ISLAND)[0] + 1)
        # soft edge pixels survive only next to a kept island
        near = ndi.binary_dilation(keep_solid, iterations=3)
        a[~near] = 0
    out = rgba.copy()
    out[:, :, 3] = a.astype(np.uint8)
    out[a == 0, :3] = 0
    return out


def groups(rgba):
    """Bounding boxes (x0, y0, x1, y1) and masks of each separate element."""
    solid = rgba[:, :, 3] > 128
    grown = ndi.binary_dilation(solid, iterations=GROUP_GAP)
    lab, n = ndi.label(grown)
    res = []
    for i, sl in enumerate(ndi.find_objects(lab)):
        mask = lab == i + 1
        ys, xs = np.where(mask & (rgba[:, :, 3] > 0))
        if xs.size == 0:
            continue
        res.append({'box': (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1),
                    'mask': mask})
    return res


def crop(rgba, box, mask=None):
    x0, y0, x1, y1 = box
    h, w = rgba.shape[:2]
    x0, y0 = max(0, x0 - PAD), max(0, y0 - PAD)
    x1, y1 = min(w, x1 + PAD), min(h, y1 + PAD)
    part = rgba[y0:y1, x0:x1].copy()
    if mask is not None:
        part[~mask[y0:y1, x0:x1]] = 0
    return part, x0, y0


def trim(rgba):
    ys, xs = np.where(rgba[:, :, 3] > 0)
    return crop(rgba, (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))


def bright_blobs(part, count, min_l=225):
    """Centres and radii of the `count` largest near-white blobs (lamp glass,
    engine glow), in sprite-local pixels."""
    rgb = part[:, :, :3].astype(np.int32)
    m = (rgb.min(axis=2) >= min_l) & (part[:, :, 3] > 200)
    lab, n = ndi.label(m)
    sizes = ndi.sum(m, lab, range(1, n + 1))
    idx = np.argsort(sizes)[::-1][:count]
    res = []
    for i in idx:
        ys, xs = np.where(lab == i + 1)
        res.append({'x': round(float(xs.mean()), 1), 'y': round(float(ys.mean()), 1),
                    'rx': round((xs.max() - xs.min() + 1) / 2, 1),
                    'ry': round((ys.max() - ys.min() + 1) / 2, 1)})
    res.sort(key=lambda b: b['x'])
    return res


def cut_out(rgb, glow=None, step=30, outline=18):
    """Lift artwork off the flat backdrop it was delivered on (white, or a
    fake checkerboard). The backdrop is everything joined to the border by
    smooth colour (no jump bigger than `step` between neighbours); the art's
    outline is a sharp jump, so it stops there. With `glow`, a soft halo in
    that backdrop is kept as that colour at partial opacity (its darkness
    against white); otherwise the backdrop goes fully transparent."""
    c = rgb.astype(np.int32)
    jump = np.zeros(c.shape[:2], bool)
    dx = np.abs(np.diff(c, axis=1)).max(axis=2) > step
    dy = np.abs(np.diff(c, axis=0)).max(axis=2) > step
    jump[:, :-1] |= dx
    jump[:, 1:] |= dx
    jump[:-1, :] |= dy
    jump[1:, :] |= dy
    lab, _ = ndi.label(~jump)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    back = np.isin(lab, border[border > 0])
    if glow is not None:
        # the art's white outer outline can blend into a white backdrop with
        # no sharp edge; keep near-white pixels hugging the art as outline
        near = ndi.binary_dilation(~back, iterations=outline)
        cand = back & near & (c.min(axis=2) > 225)
        # keep only near-white bits that touch the art itself; loose white
        # specks and streaks floating in the backdrop stay backdrop
        lab2, n2 = ndi.label(cand)
        touch = np.unique(lab2[ndi.binary_dilation(~back, iterations=2) & cand])
        back &= ~np.isin(lab2, touch[touch > 0])
    out = np.zeros(c.shape[:2] + (4,), np.uint8)
    out[:, :, :3] = rgb
    out[:, :, 3] = 255
    if glow is None:
        out[back, 3] = 0
    else:
        g = np.array(glow)
        a = np.clip((255 - c[:, :, 1]) / float(255 - g[1]), 0, 1)
        out[back, :3] = g
        out[back, 3] = (a[back] * 255).astype(np.uint8)
    return out


def drop_pad(part):
    """Remove the orange thruster pad hanging under a hover car: the warm
    (red over blue) pixels in its bottom rows, below the dark-blue underside.
    The jet comes out of the back instead."""
    part = part.copy()
    h = part.shape[0]
    rgb = part[:, :, :3].astype(np.int32)
    warm = rgb[:, :, 0] > rgb[:, :, 2] + 30
    warm[:int(h * 0.85)] = False
    part[warm] = 0
    # stray faint pixels the pad's soft edge leaves behind
    for y in range(int(h * 0.85), h):
        if np.count_nonzero(part[y, :, 3]) < 5:
            part[y] = 0
    return part


def car_rear(part, facing_right):
    """Where the jet leaves the car: the back edge of the body, at the height
    of the cyan exhaust vents near the tail (sprite px). ry is half the
    vents' height."""
    rgb = part[:, :, :3].astype(np.int32)
    a = part[:, :, 3]
    h, w = a.shape
    vents = (rgb[:, :, 0] < 40) & (rgb[:, :, 1] > 190) & (rgb[:, :, 2] > 200) & (a > 200)
    keep = np.zeros_like(vents)
    cols = slice(0, w * 2 // 5) if facing_right else slice(w * 3 // 5, w)
    keep[int(h * 0.3):int(h * 0.7), cols] = True
    ys, xs = np.nonzero(vents & keep)
    y = int(round(ys.mean()))
    body = np.nonzero(a[y] > 128)[0]
    x = int(body.min()) if facing_right else int(body.max())
    return {'x': x, 'y': y, 'ry': round((ys.max() - ys.min() + 1) / 2, 1)}


sprites = {}


def top_span(part):
    """left and right x of the solid pixels in the top rows: the runway's far edge"""
    rows = part[:4, :, 3] > 128
    xs = np.nonzero(rows.any(axis=0))[0]
    return [int(xs.min()), int(xs.max())]


def save(name, part, ox, oy, sheet, extra=None):
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(part).save(os.path.join(OUT, name + '.png'), optimize=True)
    entry = {'file': 'assets/images/sprites/' + name + '.png',
             'w': int(part.shape[1]), 'h': int(part.shape[0]),
             'ox': int(ox), 'oy': int(oy), 'sheet': sheet}
    if extra:
        entry.update(extra)
    sprites[name] = entry
    print('  %-14s %5d x %-5d from %s' % (name, entry['w'], entry['h'], sheet))


def sheet_parts(fname, names, merge=None):
    """Split a sheet into its elements. `names` lists them in reading order
    (top row first, left to right); `merge` joins several detected parts
    into one sprite: {'name': [index, ...]}."""
    rgba = clean(np.asarray(load(fname).convert('RGBA')))
    gs = groups(rgba)
    # reading order: rows by vertical centre (120 px bands), then by x
    gs.sort(key=lambda g: (round(((g['box'][1] + g['box'][3]) / 2) / 120), g['box'][0]))
    merge = merge or {}
    merged = set(i for idx in merge.values() for i in idx)
    plain = [i for i in range(len(gs)) if i not in merged]
    out = []
    for i in plain:
        out.append((gs[i]['box'], gs[i]['mask']))
    for name, idx in merge.items():
        box = (min(gs[i]['box'][0] for i in idx), min(gs[i]['box'][1] for i in idx),
               max(gs[i]['box'][2] for i in idx), max(gs[i]['box'][3] for i in idx))
        mask = np.zeros_like(gs[idx[0]]['mask'])
        for i in idx:
            mask |= gs[i]['mask']
        out.append((box, mask))
    plain_names = [n for n in names if n not in merge] + list(merge.keys())
    if len(out) != len(plain_names):
        raise SystemExit('%s: found %d parts, expected %d (%s)' %
                         (fname, len(out), len(plain_names), [g['box'] for g in gs]))
    res = {}
    for (box, mask), name in zip(out, plain_names):
        part, ox, oy = crop(rgba, box, mask)
        res[name] = (part, ox, oy)
    return res


def main():
    # 01 sky: opaque background, kept whole
    sky = np.asarray(load('parallax_01_sky_background.png').convert('RGB'))
    save('sky', sky, 0, 0, '01')

    # whole layers, trimmed
    for name, fname, sheet in [('skyline', 'parallax_02_far_city_skyline.png', '02'),
                               ('domes', 'parallax_04_midground_dome_district.png', '04'),
                               ('cloudsLight', 'parallax_09_clouds_foreground_light.png', '09'),
                               ('cloudsBlue', 'parallax_10_clouds_midground_blue.png', '10')]:
        part, ox, oy = trim(clean(np.asarray(load(fname).convert('RGBA'))))
        save(name, part, ox, oy, sheet)

    # 03 towers: two buildings side by side, split at the empty column x=488
    towers = clean(np.asarray(load('parallax_03_near_hero_towers.png').convert('RGBA')))
    for name, x0, x1 in [('towerSpire', 0, 488), ('towerBlock', 488, towers.shape[1])]:
        half = np.zeros_like(towers)
        half[:, x0:x1] = towers[:, x0:x1]
        part, ox, oy = trim(half)
        save(name, part, ox, oy, '03')

    # the runway on its own (supplied as assets/images/sprites/base-board.png);
    # it replaces sheet 05's gate, and the portal eye (06) is no longer used
    board = np.asarray(Image.open(os.path.join(OUT, 'base-board.png')).convert('RGBA'))
    part, ox, oy = trim(clean(board))
    save('baseBoard', part, ox, oy, 'base-board', {'top': top_span(part)})

    # the welcome screen: background kept whole; title and play button cut
    # out of their flat backdrops
    IMG = os.path.join(ROOT, 'assets', 'images')
    bg = np.asarray(Image.open(os.path.join(IMG, 'image.png')).convert('RGB'))
    save('welcomeBg', bg, 0, 0, 'welcome')
    title = np.asarray(Image.open(os.path.join(IMG, 'image copy.png')).convert('RGB'))
    part, ox, oy = trim(cut_out(title, glow=(118, 84, 214)))
    save('welcomeTitle', part, ox, oy, 'welcome')
    button = np.asarray(Image.open(os.path.join(IMG, 'image copy 2.png')).convert('RGB'))
    part, ox, oy = trim(cut_out(button))
    save('playButton', part, ox, oy, 'welcome')

    # 07 ship, with its two engine lights for the streak
    part, ox, oy = trim(clean(np.asarray(load('parallax_07_hero_spaceship.png').convert('RGBA'))))
    save('ship', part, ox, oy, '07', {'engines': bright_blobs(part, 2)})

    # 08 vehicles: two hover cars, two drones, one light trail
    parts = sheet_parts('parallax_08_traffic_vehicles_sheet.png',
                        ['carRight', 'carLeft', 'droneLeft', 'droneRight', 'trail'])
    for name, (p, x, y) in parts.items():
        extra = None
        if name in ('carRight', 'carLeft'):
            p, dx, dy = trim(drop_pad(p))
            x, y = x + dx, y + dy
            extra = {'rear': car_rear(p, name == 'carRight')}
        save(name, p, x, y, '08', extra)

    # 11 puffs: 3 cyan clouds on top, 2 blue clouds and a cluster of dots below
    parts = sheet_parts('parallax_11_cloud_puffs_sheet.png',
                        ['puffBig', 'puffMid', 'puffSmall', 'puffBlueBig', 'puffBlueSmall', 'puffDots'],
                        merge={'puffDots': [5, 6]})
    for name, (p, x, y) in parts.items():
        save(name, p, x, y, '11')

    # 12 ground pieces
    parts = sheet_parts('parallax_12_foreground_ground_sheet.png',
                        ['groundLong', 'groundDome', 'groundArch', 'groundHill'])
    for name, (p, x, y) in parts.items():
        save(name, p, x, y, '12')

    header = '/* generated by tools/cut_sprites.py -- do not edit */\n'
    with open(MANIFEST, 'w') as f:
        f.write(header + 'window.SPRITES = ' + json.dumps(sprites, indent=1) + ';\n')

    data = {}
    for name, e in sprites.items():
        with open(os.path.join(ROOT, e['file']), 'rb') as img:
            data[name] = 'data:image/png;base64,' + base64.b64encode(img.read()).decode('ascii')
    with open(DATA, 'w') as f:
        f.write(header + 'window.SPRITE_DATA = ' + json.dumps(data) + ';\n')
    print('wrote', os.path.relpath(MANIFEST, ROOT), 'and', os.path.relpath(DATA, ROOT))


if __name__ == '__main__':
    main()
