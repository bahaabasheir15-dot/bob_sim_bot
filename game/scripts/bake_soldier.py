# Bake how the Soldier (Mixamo rig) follows the game's people (Universal Animation Library rig).
# python3 -I bake_soldier.py <UAL1_Standard.glb> <model.glb> <out rig.json> [--align]
# Works for any Mixamo-style rig (Mixamo "mixamorig:" bones, Ready Player Me bones).
#
# Both rigs are put in their T-pose (the model's "TPose" clip, or its rest pose). With --align, the model's limbs are
# first turned to point where the mannequin's do (for a model whose rest pose is an A-pose, like Ready Player Me). A turns the Soldier to face like the mannequin (from hands and head).
# For each pair of bones M = inverse(mannequin T-pose world rotation) * A * Soldier T-pose world rotation, so at run time
# Soldier bone world rotation = mannequin bone world rotation * M (whatever the mannequin is doing).
import json, struct, sys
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


def rig(path, clip):
    f = open(path, 'rb').read(); n = struct.unpack('<I', f[12:16])[0]; J = json.loads(f[20:20+n]); blob = f[28+n:]

    def acc(i):
        a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]; c = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]
        return np.frombuffer(blob, np.float32, a['count'] * c, bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], c)
    nodes = J['nodes']; par = {}
    for i, nd in enumerate(nodes):
        for c in nd.get('children', []): par[c] = i
    T = {i: np.array(nd.get('translation', [0, 0, 0]), float) for i, nd in enumerate(nodes)}
    R = {i: np.array(nd.get('rotation', [0, 0, 0, 1]), float) for i, nd in enumerate(nodes)}
    S = {i: np.array(nd.get('scale', [1, 1, 1]), float) for i, nd in enumerate(nodes)}
    a = ([x for x in J.get('animations', []) if x['name'] == clip] + [{'channels': [], 'samplers': []}])[0]
    for ch in a['channels']:
        v = acc(a['samplers'][ch['sampler']]['output'])[0].astype(float); nd = ch['target']['node']
        if ch['target']['path'] == 'rotation': R[nd] = v
        elif ch['target']['path'] == 'translation': T[nd] = v

    def world(i):
        M = np.eye(4); M[:3, :3] = qmat(R[i]) * S[i]; M[:3, 3] = T[i]
        q = R[i]
        if i in par:
            PM, pq = world(par[i]); return PM @ M, qmul(pq, q)
        return M, q
    out = {}; nm = lambda i: nodes[i].get('name', '').replace('mixamorig:', '')
    for i, nd in enumerate(nodes):
        if nd.get('name'):
            M, q = world(i); out[nm(i)] = [M[:3, 3], q / np.linalg.norm(q)]
    kids = {nm(i): [nm(c) for c in nd.get('children', [])] for i, nd in enumerate(nodes) if nd.get('name')}
    return out, kids


U, _ = rig(sys.argv[1], 'A_TPose'); Sd, SK = rig(sys.argv[2], 'TPose')
MAP = {'pelvis': 'Hips', 'spine_01': 'Spine', 'spine_02': 'Spine1', 'spine_03': 'Spine2', 'neck_01': 'Neck', 'Head': 'Head'}
for t, s in (('l', 'Left'), ('r', 'Right')):
    MAP.update({'clavicle_' + t: s + 'Shoulder', 'upperarm_' + t: s + 'Arm', 'lowerarm_' + t: s + 'ForeArm', 'hand_' + t: s + 'Hand',
                'thigh_' + t: s + 'UpLeg', 'calf_' + t: s + 'Leg', 'foot_' + t: s + 'Foot', 'ball_' + t: s + 'ToeBase'})
    for fg, mf in (('thumb', 'Thumb'), ('index', 'Index'), ('middle', 'Middle'), ('ring', 'Ring'), ('pinky', 'Pinky')):
        for k in (1, 2, 3): MAP['%s_0%d_%s' % (fg, k, t)] = '%sHand%s%d' % (s, mf, k)


def frame(left, up):
    l = left / np.linalg.norm(left); u = up - l * (up @ l); u /= np.linalg.norm(u); return np.stack([l, u, np.cross(l, u)], 1)


Fu = frame(U['hand_l'][0] - U['hand_r'][0], U['Head'][0] - U['pelvis'][0])
Fs = frame(Sd['LeftHand'][0] - Sd['RightHand'][0], Sd['Head'][0] - Sd['Hips'][0])
# keep only the turn about the vertical (the T-poses lean their heads a little differently)
fu, fs = Fu[:, 2], Fs[:, 2]; yaw = np.arctan2(fu[0], fu[2]) - np.arctan2(fs[0], fs[2])
A = np.array([0, np.sin(yaw / 2), 0, np.cos(yaw / 2)])  # Soldier space -> mannequin space
print('A', np.round(A, 3))
# the model in the mannequin's facing
Am = qmat(A)
for k in Sd: Sd[k] = [Am @ Sd[k][0], qmul(A, Sd[k][1])]
if '--align' in sys.argv:
    def rot_from_to(a, b):
        a = a / np.linalg.norm(a); b = b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b
        if c < -0.9999: return np.array([0, 0, 1, 0.0])
        q = np.array([v[0], v[1], v[2], 1 + c]); return q / np.linalg.norm(q)

    def subtree(b):
        out = [b]
        for c in SK.get(b, []): out += subtree(c)
        return out
    CHAIN = []
    for t in 'lr':
        CHAIN += [('clavicle_' + t, 'upperarm_' + t), ('upperarm_' + t, 'lowerarm_' + t), ('lowerarm_' + t, 'hand_' + t), ('hand_' + t, 'middle_01_' + t),
                  ('thigh_' + t, 'calf_' + t), ('calf_' + t, 'foot_' + t), ('foot_' + t, 'ball_' + t)]
        for fg in ('thumb', 'index', 'middle', 'ring', 'pinky'): CHAIN += [('%s_01_%s' % (fg, t), '%s_02_%s' % (fg, t)), ('%s_02_%s' % (fg, t), '%s_03_%s' % (fg, t))]
    for ub, uc in CHAIN:
        sb, sc = MAP[ub], MAP[uc]
        if sb not in Sd or sc not in Sd: continue
        R = rot_from_to(Sd[sc][0] - Sd[sb][0], U[uc][0] - U[ub][0]); Rm = qmat(R); o = Sd[sb][0].copy()
        for d in subtree(sb):
            if d in Sd: Sd[d] = [o + Rm @ (Sd[d][0] - o), qmul(R, Sd[d][1])]
M = {}
for u, s in MAP.items():
    if u in U and s in Sd:
        m = qmul(qinv(U[u][1]), Sd[s][1]); M[u] = [round(float(x), 6) for x in m / np.linalg.norm(m)]
json.dump({'A': [round(float(x), 6) for x in A], 'map': MAP, 'M': M}, open(sys.argv[3], 'w'), separators=(',', ':'))
print(len(M), 'bones')
