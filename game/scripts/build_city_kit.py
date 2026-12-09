#!/usr/bin/env python3
"""Pack the Quaternius "Downtown City MegaKit" (CC0) into a small mobile-friendly kit for the game.

usage: python3 -I scripts/build_city_kit.py "<extracted pack dir>" assets/city
reads   <pack>/Exports/glTF (Godot)/*.gltf and <pack>/Textures/*.png
writes  kit.json (piece index), kit.bin (geometry; simplify_city_kit.mjs folds it into kit.json), kit.jpg (4x4 texture atlas, 512 px tiles)
Glass is dropped (the fake interior quad behind it shows instead), normal/ORM maps are not used.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageEnhance

SRC, OUT = sys.argv[1], sys.argv[2]
GL = os.path.join(SRC, 'Exports', 'glTF (Godot)')
TX = os.path.join(SRC, 'Textures')

PIECES = '''Brick_Plain_3 Brick_Plain_1 Brick_Window_Trim_Single Brick_Window_Square_Single Brick_Window_Trim Brick_BottomTrim Brick_TopTrim
Brick_HalfTrim Brick_Inset Brick_Inset_Window Brick_Inset_Window_Curved_Small Brick_RedWhite_DoubleWindow Brick_Ornament_Horizontal
Brick_CornerColumn_Bottom Brick_CornerColumn_Center Brick_CornerColumn_Top Brick_CornerColumn_Cap Brick_CornerColumn_CapShort
Brick_HalfColumn_Bottom Brick_HalfColumn_Center Brick_HalfColumn_Top Brick_Column_Small
Metal_Plain_3 Metal_Plain_1 Metal_FullWindow Metal_Window_Half Metal_Window Metal_FirstFloor_Window Metal_FirstFloor_Wall
Metal_Column_Bottom Metal_Column_Center Metal_Column_Top Metal_Column_Small_Bottom Metal_Column_Small_Center Metal_Column_Small_Top
Trim_Plain_3 Trim_Window Trim_FirstFloor_Wall Trim_FirstFloor_Window_001 Trim_FirstFloor_Window_Columns Trim_Column_Bottom Trim_Column_Center
Trim_Column_Top Trim_Wall_Guard Trim_Corner
DoorFrame_Metal_Single DoorFrame_Wooden DoorFrame_Trim Door_1 Door_2 Door_3
Cornice_Brick_Center Cornice_Brick_L Cornice_Brick_R Cornice_Brick_90Angle_L Cornice_Brick_90Angle_R
Cornice_Metal_Center Cornice_Metal_L Cornice_Metal_R Cornice_Metal_90Angle_L Cornice_Metal_90Angle_R
Cornice_Trim_Center Cornice_Trim_L Cornice_Trim_R Cornice_Trim_90Angle_L Cornice_Trim_90Angle_R
Roof_Slate_Center Roof_Slate_Corner Roof_Slate_Window_1 Roof_SlateCornice_Center Roof_SlateCornice_Corner Roof_SlateCornice_Window_1
Prop_ACUnit Prop_Bollard Prop_ManholeCover Prop_Planter_Single Sidewalk_Planter Stairs_Entrance_Concrete Entrance_Concrete_2x1'''.split()

# atlas tiles (layer index = position in this list)
TILES = [
    ('brick', 'T_RedBrick_BaseColor.png', None),
    ('brick_pale', 'T_RedBrick_BaseColor.png', 'pale'),
    ('trim', 'T_Trim_BaseColor.png', None),
    ('metal', 'T_MetalConcrete_BaseColor.png', None),
    ('concrete', 'T_Concrete_BaseColor.png', None),
    ('asphalt', 'T_Concrete_Asphalt_BaseColor.png', None),
    ('slate', 'T_RoofSlate_BaseColor.png', None),
    ('ornament', 'T_Ornaments_BaseColor.png', None),
    ('lit1', 'T_lit_interior_1.png', None),
    ('lit2', 'T_lit_interior_2.png', None),
    ('dark', 'T_dark_interior.png', None),
    ('dirt', 'T_Dirt_BaseColor.png', None),
    ('marble', 'T_MarbleFloor_BaseColor.png', None),
    ('white', None, 'white'),
]
LAYER = {t[0]: i for i, t in enumerate(TILES)}
# material -> (kind, layer). kind: wall = takes the building colour, glass = dropped, win = interior picked per window
MATS = {
    'MI_RedBrick': ('wall', 'brick'), 'MI_RedBrick_Pale': ('pale', 'brick_pale'), 'MI_InteriorWall': ('inner', 'brick'),
    'MI_Trim': ('trim', 'trim'), 'MI_Trim_Dark': ('dark', 'trim'), 'MI_Trim_Green': ('green', 'trim'),
    'MI_Trim_MetalConcrete': ('metal', 'metal'), 'MI_Concrete': ('plain', 'concrete'), 'MI_Asphalt': ('plain', 'asphalt'),
    'MI_Roof_Slate': ('plain', 'slate'), 'MI_Ornaments': ('plain', 'ornament'), 'MI_Dirt': ('plain', 'dirt'),
    'MI_InteriorFloor': ('plain', 'marble'), 'MI_InteriorRoof': ('plain', 'concrete'), 'MI_Glass': ('glass', None),
    'MI_FakeInterior': ('win', 'lit1'), 'MI_FakeInterior_1': ('win', 'lit1'), 'MI_FakeInterior_2': ('win', 'lit2'),
    'MI_FakeInterior_3': ('win', 'lit1'), 'MI_FakeInterior_4': ('win', 'dark'),
}
KINDS = ['wall', 'pale', 'inner', 'trim', 'dark', 'green', 'metal', 'plain', 'win']

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gltf_read import load  # noqa: E402

LOWPOLY = ['Trim_Window', 'Brick_Window_Trim_Single', 'Brick_Window_Square_Single', 'Metal_FullWindow', 'Metal_Window_Half']


def fit_uv(prims, kinds):
    """least squares u,v = A @ (x, y, 1) over the front faces of the given material kinds"""
    X, Y = [], []
    for p in prims:
        if MATS[p['mat']][0] in kinds:
            m = p['nrm'][:, 2] > 0.9
            if m.sum() >= 3:
                X.append(np.c_[p['pos'][m, 0], p['pos'][m, 1], np.ones(m.sum())]); Y.append(p['uv'][m])
    if not X:
        return None
    A, *_ = np.linalg.lstsq(np.concatenate(X), np.concatenate(Y), rcond=None)
    return A


def low_poly(name):
    """a cheap copy of a window panel: wall with a hole, reveals, the room picture, a thin frame and a sill"""
    prims = load(os.path.join(GL, name + '.gltf'))
    glass = [p for p in prims if p['mat'] == 'MI_Glass'][0]['pos']
    fake = [p for p in prims if MATS[p['mat']][0] == 'win'][0]
    gx0, gy0 = glass[:, 0].min(), glass[:, 1].min()
    gx1, gy1 = glass[:, 0].max(), glass[:, 1].max()
    fz = fake['pos'][:, 2].mean()
    # main wall: the wall-like material with the most front area
    area = {}
    for p in prims:
        k = MATS[p['mat']][0]
        if k in ('wall', 'pale', 'trim', 'metal'):
            t = p['pos'][p['idx'].reshape(-1, 3)]
            a = 0.5 * np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1)
            area[p['mat']] = area.get(p['mat'], 0) + a[p['nrm'][p['idx'].reshape(-1, 3)[:, 0], 2] > 0.9].sum()
    wall_mat = max(area, key=area.get)
    frame_mat = next((m for m in ('MI_Trim', 'MI_Trim_Dark', 'MI_Trim_MetalConcrete') if m in area and m != wall_mat), wall_mat)
    Aw, Af = fit_uv(prims, [MATS[wall_mat][0]]), fit_uv(prims, [MATS[frame_mat][0]])
    Ai = fit_uv([fake], ['win'])
    V, Nn, UV, KD, IX = [], [], [], [], []

    def quad(a, b, c, d, n, mat, A):
        k, layer = MATS[mat]
        base = len(V)
        for q in (a, b, c, d):
            V.append(q); Nn.append(n); UV.append(np.array([q[0], q[1], 1.0]) @ A); KD.append((KINDS.index(k), LAYER[layer]))
        IX.extend([base, base + 1, base + 2, base, base + 2, base + 3])
    W, H = 1.0, 3.0
    f = (0, 0, 1)
    # wall ring around the opening
    for (x0, y0, x1, y1) in [(-W, 0, W, gy0), (-W, gy1, W, H), (-W, gy0, gx0, gy1), (gx1, gy0, W, gy1)]:
        if x1 - x0 > 0.01 and y1 - y0 > 0.01:
            quad((x0, y0, 0), (x1, y0, 0), (x1, y1, 0), (x0, y1, 0), f, wall_mat, Aw)
    # reveals
    quad((gx0, gy0, 0), (gx0, gy0, fz), (gx1, gy0, fz), (gx1, gy0, 0), (0, 1, 0), wall_mat, Aw)
    quad((gx0, gy1, fz), (gx0, gy1, 0), (gx1, gy1, 0), (gx1, gy1, fz), (0, -1, 0), wall_mat, Aw)
    quad((gx0, gy0, fz), (gx0, gy0, 0), (gx0, gy1, 0), (gx0, gy1, fz), (1, 0, 0), wall_mat, Aw)
    quad((gx1, gy0, 0), (gx1, gy0, fz), (gx1, gy1, fz), (gx1, gy1, 0), (-1, 0, 0), wall_mat, Aw)
    # the room
    quad((gx0, gy0, fz), (gx1, gy0, fz), (gx1, gy1, fz), (gx0, gy1, fz), f, fake['mat'], Ai)
    # frame (thin, standing out 4 cm) and sill
    t, z = 0.09, 0.04
    for (x0, y0, x1, y1) in [(gx0 - t, gy1, gx1 + t, gy1 + t), (gx0 - t, gy0 - t, gx0, gy1), (gx1, gy0 - t, gx1 + t, gy1)]:
        quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), f, frame_mat, Af)
    sx0, sx1, sy = gx0 - 0.15, gx1 + 0.15, gy0
    quad((sx0, sy - 0.12, 0.12), (sx1, sy - 0.12, 0.12), (sx1, sy, 0.12), (sx0, sy, 0.12), f, frame_mat, Af)
    quad((sx0, sy, 0.12), (sx1, sy, 0.12), (sx1, sy, 0), (sx0, sy, 0), (0, 1, 0), frame_mat, Af)
    return dict(pos=np.array(V, np.float32), nrm=np.array(Nn, np.float32), uv=np.array(UV, np.float32),
                kind=np.array(KD, np.uint8), idx=np.array(IX, np.uint32))


pos, nrm, uv, kind, idx, index = [], [], [], [], [], {}
nv = ni = 0
for name in LOWPOLY:
    lp = low_poly(name)
    n = len(lp['pos'])
    pos.append(lp['pos']); nrm.append(lp['nrm']); uv.append(lp['uv']); kind.append(lp['kind']); idx.append(lp['idx'].astype(np.uint16))
    index['LP_' + name] = dict(v=[nv, n], i=[ni, len(lp['idx'])], box=[float(x) for x in list(lp['pos'].min(0)) + list(lp['pos'].max(0))])
    nv += n; ni += len(lp['idx'])
for name in PIECES:
    v0, i0 = nv, ni
    mn, mx = np.full(3, 1e9), np.full(3, -1e9)
    for p in load(os.path.join(GL, name + '.gltf')):
        k, layer = MATS[p['mat']]
        if k == 'glass':
            continue
        n = len(p['pos'])
        pos.append(p['pos']); nrm.append(p['nrm']); uv.append(p['uv'])
        kind.append(np.stack([np.full(n, KINDS.index(k)), np.full(n, LAYER[layer])], 1).astype(np.uint8))
        idx.append((p['idx'] + (nv - v0)).astype(np.uint16))
        nv += n; ni += len(p['idx'])
        mn, mx = np.minimum(mn, p['pos'].min(0)), np.maximum(mx, p['pos'].max(0))
    index[name] = dict(v=[v0, nv - v0], i=[i0, ni - i0], box=[round(float(x), 3) for x in list(mn) + list(mx)])

P = np.concatenate(pos).astype(np.float32)
N = np.clip(np.round(np.concatenate(nrm) * 127), -127, 127).astype(np.int8)
U = np.concatenate(uv).astype(np.float32)
K = np.concatenate(kind)
I = np.concatenate(idx)
parts, off = {}, 0
blob = b''
for key, arr in [('pos', P), ('uv', U), ('idx', I), ('nrm', N), ('kind', K)]:
    b = arr.tobytes(); pad = (-len(b)) % 4
    parts[key] = [off, arr.size]; blob += b + b'\0' * pad; off += len(b) + pad
os.makedirs(OUT, exist_ok=True)
open(os.path.join(OUT, 'kit.bin'), 'wb').write(blob)
json.dump(dict(parts=parts, pieces=index, layers=[t[0] for t in TILES], kinds=KINDS, verts=int(nv), tris=int(ni // 3)),
          open(os.path.join(OUT, 'kit.json'), 'w'), separators=(',', ':'))

T = 512
atlas = Image.new('RGB', (T * 4, T * 4), (255, 255, 255))
for i, (_, f, fx) in enumerate(TILES):
    if f:
        im = Image.open(os.path.join(TX, f)).convert('RGB').resize((T, T), Image.LANCZOS)
        if fx == 'pale':  # cream bricks: wash out the red
            im = ImageEnhance.Color(im).enhance(0.25)
            im = ImageEnhance.Brightness(im).enhance(1.55)
    else:
        im = Image.new('RGB', (T, T), (255, 255, 255))
    atlas.paste(im, ((i % 4) * T, (i // 4) * T))
atlas.save(os.path.join(OUT, 'kit.jpg'), quality=82, optimize=True)
print('pieces', len(index), 'verts', nv, 'tris', ni // 3, 'bin', len(blob), 'jpg', os.path.getsize(os.path.join(OUT, 'kit.jpg')))
for n, e in index.items():
    print(n, e['i'][1] // 3)
