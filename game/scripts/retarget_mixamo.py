# Retarget a Mixamo animation onto the Universal Animation Library mannequin (the rig of the game's people)
# and write it into chars.json in the same compact form as the other clips.
#
# 1) dump the Mixamo FBX with Blender (scripts/dump_mixamo.py): per frame, each bone's world rotation and the hips position
# 2) python3 -I retarget_mixamo.py <UAL1_Standard.glb> <chars.json> <dump.json> <ClipName> [--inplace] [--start f] [--end f]
#
# Each mapped bone gets the same change of world rotation the Mixamo bone makes from its T-pose, applied to the
# mannequin's own T-pose (its "A_TPose" clip), with the two skeletons turned to face the same way. The hips move by
# the Mixamo hips' offset, scaled by the ratio of hip heights. --inplace removes the steady drift of the hips.
import json, struct, sys, base64
import numpy as np


def qmul(a, b):
    x1, y1, z1, w1 = a; x2, y2, z2, w2 = b
    return np.array([w1*x2 + x1*w2 + y1*z2 - z1*y2, w1*y2 - x1*z2 + y1*w2 + z1*x2, w1*z2 + x1*y2 - y1*x2 + z1*w2, w1*w2 - x1*x2 - y1*y2 - z1*z2])


def qinv(q): return np.array([-q[0], -q[1], -q[2], q[3]])


def qmat(q):
    x, y, z, w = q
    return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])


def matq(m):
    t = np.trace(m)
    if t > 0:
        s = np.sqrt(t + 1) * 2; return np.array([(m[2, 1]-m[1, 2])/s, (m[0, 2]-m[2, 0])/s, (m[1, 0]-m[0, 1])/s, 0.25*s])
    i = int(np.argmax([m[0, 0], m[1, 1], m[2, 2]]))
    if i == 0:
        s = np.sqrt(1 + m[0, 0] - m[1, 1] - m[2, 2]) * 2; return np.array([0.25*s, (m[0, 1]+m[1, 0])/s, (m[0, 2]+m[2, 0])/s, (m[2, 1]-m[1, 2])/s])
    if i == 1:
        s = np.sqrt(1 + m[1, 1] - m[0, 0] - m[2, 2]) * 2; return np.array([(m[0, 1]+m[1, 0])/s, 0.25*s, (m[1, 2]+m[2, 1])/s, (m[0, 2]-m[2, 0])/s])
    s = np.sqrt(1 + m[2, 2] - m[0, 0] - m[1, 1]) * 2; return np.array([(m[0, 2]+m[2, 0])/s, (m[1, 2]+m[2, 1])/s, 0.25*s, (m[1, 0]-m[0, 1])/s])


def bq(q): return np.array([q[1], q[2], q[3], q[0]])  # Blender (w,x,y,z) -> (x,y,z,w)


ual, charsf, clipf, name = sys.argv[1:5]
inplace = '--inplace' in sys.argv
def opt(k, d): return int(sys.argv[sys.argv.index(k) + 1]) if k in sys.argv else d


# ---------------- target skeleton: the UAL glb's nodes, posed in its T-pose clip
f = open(ual, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; J = json.loads(f[20:20+n])
blen = struct.unpack('<I', f[20+n:24+n])[0]; blob = f[28+n:28+n+blen]


def acc(i):
    a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]
    comp = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(blob, dtype=np.float32, count=a['count'] * comp, offset=off).reshape(a['count'], comp)


nodes = J['nodes']; par = {}
for i, nd in enumerate(nodes):
    for c in nd.get('children', []): par[c] = i
idx = {nd.get('name'): i for i, nd in enumerate(nodes)}
T = {i: np.array(nd.get('translation', [0, 0, 0]), float) for i, nd in enumerate(nodes)}
Rq = {i: np.array(nd.get('rotation', [0, 0, 0, 1]), float) for i, nd in enumerate(nodes)}
tp = [a for a in J['animations'] if a['name'] == 'A_TPose'][0]
for ch in tp['channels']:
    v = acc(tp['samplers'][ch['sampler']]['output'])[0]; node = ch['target']['node']
    if ch['target']['path'] == 'rotation': Rq[node] = v.astype(float)
    elif ch['target']['path'] == 'translation': T[node] = v.astype(float)


def world(i):
    if i not in par: return qmat(Rq[i]), T[i] * 1.0, Rq[i]
    pm, pt, pq = world(par[i])
    return pm @ qmat(Rq[i]), pt + pm @ T[i], qmul(pq, Rq[i])


Wt = {nm: world(i) for nm, i in idx.items() if nm}

MAP = {'Hips': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head'}
for s, t in (('Left', 'l'), ('Right', 'r')):
    MAP.update({s + 'Shoulder': 'clavicle_' + t, s + 'Arm': 'upperarm_' + t, s + 'ForeArm': 'lowerarm_' + t, s + 'Hand': 'hand_' + t,
                s + 'UpLeg': 'thigh_' + t, s + 'Leg': 'calf_' + t, s + 'Foot': 'foot_' + t, s + 'ToeBase': 'ball_' + t})
INV = {v: k for k, v in MAP.items()}

# ---------------- source: the Mixamo dump (Blender world, Z up) -> glTF world (Y up)
D = json.load(open(clipf)); pre = 'mixamorig:'
C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float)
def rs(b): return D['rest'][pre + b]
def sp(p): return C @ np.array(p)


def frame(left, up):
    l = left / np.linalg.norm(left); u = up - l * (up @ l); u /= np.linalg.norm(u); return np.stack([l, u, np.cross(l, u)], 1)


# turn the source to face like the target: frames from (left hand - right hand) and (head - hips)
Fs = frame(sp(rs('LeftHand')['p']) - sp(rs('RightHand')['p']), sp(rs('Head')['p']) - sp(rs('Hips')['p']))
Ft = frame(Wt['hand_l'][1] - Wt['hand_r'][1], Wt['Head'][1] - Wt['pelvis'][1])
A = Ft @ Fs.T
hs = sp(rs('Hips')['p'])[1] - min(sp(rs('LeftFoot')['p'])[1], sp(rs('RightFoot')['p'])[1])
ht = Wt['pelvis'][1][1] - min(Wt['foot_l'][1][1], Wt['foot_r'][1][1])
k = ht / hs
print('height ratio', round(k, 3))

f0, f1 = opt('--start', 0), opt('--end', len(D['frames']) - 1)
frames = D['frames'][f0:f1 + 1]; fps = D['fps']
ORDER = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
         'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r']
p0 = sp(frames[0][pre + 'Hips']['p']); p1 = sp(frames[-1][pre + 'Hips']['p']); pr = sp(rs('Hips')['p'])
out_q = {b: [] for b in ORDER}; out_p = []
for fi, fr in enumerate(frames):
    Wq = {}
    for b in ORDER:
        s = INV[b]
        dq = qmul(bq(fr[pre + s]['q']), qinv(bq(rs(s)['q'])))
        Rg = A @ (C @ qmat(dq) @ C.T) @ A.T
        Wq[b] = matq(Rg @ qmat(Wt[b][2]))
        pi = par[idx[b]]; pn = nodes[pi].get('name')
        pw = Wq[pn] if pn in Wq else world(pi)[2]
        lq = qmul(qinv(pw), Wq[b]); lq /= np.linalg.norm(lq)
        if out_q[b] and np.dot(out_q[b][-1], lq) < 0: lq = -lq
        out_q[b].append(lq)
    d = sp(fr[pre + 'Hips']['p']) - pr
    if inplace:
        t = fi / max(1, len(frames) - 1); drift = (p1 - p0) * t + (p0 - pr)
        d = d - np.array([drift[0], 0, drift[2]])
    wp = Wt['pelvis'][1] + A @ d * k
    pm, pt, _ = world(par[idx['pelvis']])
    out_p.append(np.linalg.inv(pm) @ (wp - pt))

# ---------------- write at 30 fps
step = max(1, round(fps / 30))
keep = list(range(0, len(frames), step))
if keep[-1] != len(frames) - 1: keep.append(len(frames) - 1)
fr30 = np.array([round(i / fps * 30) for i in keep], dtype=np.uint16)
def b64(a): return base64.b64encode(a.tobytes()).decode()
tracks = []
for b in ORDER:
    q = np.array([out_q[b][i] for i in keep]); tracks.append([b, 'q', b64(np.round(q * 32767).astype(np.int16)), b64(fr30)])
pp = np.array([out_p[i] for i in keep]); tracks.append(['pelvis', 'p', b64(np.round(pp * 1000).astype(np.int16)), b64(fr30)])
CH = json.load(open(charsf)); CH['anims'][name] = {'d': float(fr30[-1]) / 30, 't': tracks}
json.dump(CH, open(charsf, 'w'), separators=(',', ':'))
print(name, 'keys', len(keep), 'seconds', round(float(fr30[-1]) / 30, 2))
