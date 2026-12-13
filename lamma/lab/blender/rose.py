# Crystal rose gift, rendered with Blender Cycles (path tracing) on a transparent background.
# Uses the official Blender build as a Python module (pip install bpy==5.3.1; it has the OpenImageDenoise denoiser).
# Run:  python lab/blender/rose.py -- out=/path/f_ res=720 samples=128 start=1 end=90
# Output: PNG frames with alpha. The glow keeps alpha so it adds light over the room. make_video.sh turns them into a WebM.
import bpy, bmesh, math, random, sys, os
from mathutils import Vector

ARGS = dict(a.split('=', 1) for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []))
OUT = ARGS.get('out', '/tmp/rose/f_'); RES = int(ARGS.get('res', 720)); SAMPLES = int(ARGS.get('samples', 128))
START = int(ARGS.get('start', 45)); END = int(ARGS.get('end', START)); FPS = 30; FRAMES = 90
random.seed(7)

# ------------------------------------------------------------------ render settings
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True; sc.cycles.denoiser = 'OPENIMAGEDENOISE'
sc.cycles.max_bounces = 16; sc.cycles.transmission_bounces = 16; sc.cycles.glossy_bounces = 8; sc.cycles.transparent_max_bounces = 16
sc.cycles.caustics_reflective = True; sc.cycles.caustics_refractive = True; sc.cycles.blur_glossy = 0.4
sc.cycles.sample_clamp_indirect = 8.0  # no fireflies
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = RES; sc.render.fps = FPS
sc.frame_start, sc.frame_end = START, END
sc.view_settings.view_transform = ARGS.get('vt', 'Khronos PBR Neutral'); sc.view_settings.exposure = 0.0
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'
sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = 0.35
sc.render.filepath = OUT
DATA = bpy.utils.system_resource('DATAFILES')

# ------------------------------------------------------------------ world: studio HDRI only for reflections (film is transparent)
w = bpy.data.worlds.new('W'); sc.world = w; w.use_nodes = True; wn = w.node_tree.nodes; wl = w.node_tree.links
env = wn.new('ShaderNodeTexEnvironment'); env.image = bpy.data.images.load(os.path.join(DATA, 'studiolights/world/studio.exr'))
bg = wn['Background']; bg.inputs['Strength'].default_value = float(ARGS.get('env', 0.45)); wl.new(env.outputs['Color'], bg.inputs['Color'])

# ------------------------------------------------------------------ materials
def mat(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; return m, m.node_tree.nodes, m.node_tree.links

def gold_mat():
    m, n, l = mat('Gold'); p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = (1.0, 0.70, 0.28, 1); p.inputs['Metallic'].default_value = 1.0
    p.inputs['Specular Tint'].default_value = (1.0, 0.9, 0.6, 1)
    nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 220; mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 0.08; mr.inputs['To Max'].default_value = 0.2
    l.new(nz.outputs['Fac'], mr.inputs['Value']); l.new(mr.outputs['Result'], p.inputs['Roughness'])
    return m

def crystal_mat(name, color, glow, glow_k=0.35, absorb=6.0):
    """Cut crystal: full transmission, real dispersion (rainbow fire), a thin-film sheen and a soft inner glow."""
    m, n, l = mat(name); p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1); p.inputs['Roughness'].default_value = 0.0; p.inputs['IOR'].default_value = 1.6
    p.inputs['Transmission Weight'].default_value = 1.0
    p.inputs['Transmission Dispersion Abbe Number'].default_value = 22.0; p.inputs['Transmission Dispersion Scale'].default_value = 1.0
    p.inputs['Thin Film Thickness'].default_value = 260.0; p.inputs['Thin Film IOR'].default_value = 1.45
    p.inputs['Coat Weight'].default_value = 0.15; p.inputs['Coat Roughness'].default_value = 0.0
    lw = n.new('ShaderNodeLayerWeight'); lw.inputs['Blend'].default_value = 0.4  # inner glow, stronger at grazing angles
    mr = n.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = glow_k * 0.35; mr.inputs['To Max'].default_value = glow_k
    l.new(lw.outputs['Fresnel'], mr.inputs['Value']); l.new(mr.outputs['Result'], p.inputs['Emission Strength'])
    p.inputs['Emission Color'].default_value = (*glow, 1)
    va = n.new('ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value = (*color, 1); va.inputs['Density'].default_value = absorb  # deep colour inside the stone
    l.new(va.outputs[0], n['Material Output'].inputs['Volume'])
    return m

def emit_mat(name, color, strength):
    m, n, l = mat(name); n.remove(n['Principled BSDF']); e = n.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (*color, 1); e.inputs['Strength'].default_value = strength
    l.new(e.outputs[0], n['Material Output'].inputs['Surface']); return m

GOLD = gold_mat()
PINK = crystal_mat('Pink', (0.98, 0.14, 0.42), (1.0, 0.1, 0.38), 0.5)
PINK_IN = crystal_mat('PinkDeep', (0.9, 0.05, 0.3), (1.0, 0.06, 0.3), 0.8)   # inner petals: deeper, glowing heart
GREEN = crystal_mat('Green', (0.22, 0.95, 0.45), (0.08, 0.7, 0.3), 0.3)

# ------------------------------------------------------------------ geometry helpers
def mesh_obj(name, bm, material):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
    me.materials.append(material)
    for p in me.polygons: p.use_smooth = False  # flat: every face is a cut facet
    return ob

def empty(name, par=None):
    e = bpy.data.objects.new(name, None); bpy.context.collection.objects.link(e); e.parent = par; return e

def petal_bm(w, h, cup, curl, sx=5, sy=6):
    """Petal in the XZ plane (Z up). Concave side faces the centre (+Y), top rolls outward (-Y)."""
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=sx, y_segments=sy, size=0.5)
    for v in bm.verts:
        u = v.co.x * 2; t = v.co.y + 0.5
        width = max(0.0, math.sin(min(1, t * 1.08) * math.pi * 0.62 + 0.25)) ** 0.9 * ((math.sqrt(max(0, 1 - ((t - 0.82) / 0.2) ** 2)) * 0.25 + 0.75) if t > 0.82 else 1)
        y = cup * u * u * (w / 2) * 0.9 * (0.4 + 0.6 * t) - curl * (max(0, t - 0.55) / 0.45) ** 2.2 * h * 0.38
        v.co = Vector((u * w / 2 * width, y, t * h))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.04)
    for v in bm.verts: v.co += Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1))) * 0.009
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    return bm

def leaf_bm(w, h):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=4, y_segments=7, size=0.5)
    for v in bm.verts:
        u = v.co.x * 2; t = v.co.y + 0.5
        v.co = Vector((u * w / 2 * max(0, math.sin(t * math.pi)) ** 0.8, abs(u) * w * 0.2 - math.sin(t * math.pi) * 0.03, t * h))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.03)
    for v in bm.verts: v.co += Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1))) * 0.006
    bmesh.ops.triangulate(bm, faces=bm.faces[:]); return bm

def tube(name, pts, r, material, par):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.use_fill_caps = True; cu.resolution_u = 24
    sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1)
    for p, q in zip(sp.points, pts): p.co = (*q, 1)
    sp.use_endpoint_u = True; sp.order_u = 3
    ob = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(ob); cu.materials.append(material); ob.parent = par; return ob

# ------------------------------------------------------------------ the rose (Z up, about 2.7 units tall)
root = empty('Rose'); head = empty('Head', root); head.location.z = 0.6; head.scale = (1.25, 1.25, 1.25)
N = 32
for i in range(N):
    t = i / (N - 1)
    ob = mesh_obj(f'petal{i}', petal_bm(0.24 + 0.78 * t, 0.36 + 0.42 * t, 1.7 - 0.6 * t, 0.1 + 1.0 * t), PINK_IN if t < 0.35 else PINK)
    piv = empty(f'pv{i}', head); piv.rotation_euler.z = i * 2.39996  # golden-angle spiral
    ob.parent = piv; ob.location = (0, -(0.01 + 0.2 * t ** 0.8), -0.26 * t ** 1.3); ob.rotation_euler.x = 0.03 + 0.72 * t ** 2.2
for k in range(5):  # sepals under the head
    piv = empty(f'sp{k}', head); piv.rotation_euler.z = k / 5 * math.tau + 0.3
    ob = mesh_obj(f'sepal{k}', leaf_bm(0.12, 0.36), GREEN); ob.parent = piv; ob.location = (0, -0.06, -0.1); ob.rotation_euler.x = math.pi - 0.5
tube('stem', [(0, 0, 0.55), (0.06, 0.02, 0), (-0.08, 0, -0.6), (0.04, 0, -1.2), (0.12, 0, -1.5)], 0.045, GOLD, root)
for y, side, ln in [(0.05, 1, 0.55), (-0.25, -1, 0.6), (-0.55, 1, 0.5), (-0.8, -1, 0.5), (0.25, -1, 0.35)]:
    x0 = math.sin(y * 2) * 0.05
    tube('br', [(x0, 0, y), (x0 + side * ln * 0.45, -0.05, y + 0.12), (x0 + side * ln, -0.08, y + 0.05)], 0.018, GOLD, root)
    lf = mesh_obj('leaf', leaf_bm(0.26, 0.52), GREEN); lf.parent = root; lf.location = (x0 + side * ln, -0.08, y + 0.05); lf.rotation_euler = (0.5, side * 1.25, side * 0.35)
for y, side in [(-1.05, 1), (-1.3, -1)]:  # gold spiral curls
    pts = [(side * (0.06 + 0.08 * math.cos(a) * (1 - a / 12)), 0, y + 0.08 * math.sin(a) * (1 - a / 12)) for a in [i * 0.5 for i in range(13)]]
    tube('curl', pts, 0.013, GOLD, root)

# ------------------------------------------------------------------ light stage (no podium): halo base, orbit rings with beads, sparkles
GLOW_GOLD = emit_mat('GlowGold', (1.0, 0.78, 0.42), 7); GLOW_PINK = emit_mat('GlowPink', (1.0, 0.55, 0.85), 6)
def ring(name, R, r, material, loc, rot):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=256, minor_segments=8, location=loc, rotation=rot)
    ob = bpy.context.object; ob.name = name; ob.data.materials.append(material); return ob
base_z = -1.66
b1 = ring('base1', 0.7, 0.006, GLOW_GOLD, (0, 0, base_z), (0, 0, 0)); b2 = ring('base2', 0.92, 0.004, GLOW_PINK, (0, 0, base_z), (0, 0, 0))
bpy.ops.mesh.primitive_circle_add(vertices=96, radius=0.7, fill_type='NGON', location=(0, 0, base_z - 0.002)); pool = bpy.context.object
pm, pn, pl = mat('Pool'); pn.remove(pn['Principled BSDF']); e = pn.new('ShaderNodeEmission'); e.inputs['Color'].default_value = (1, 0.8, 0.55, 1)
gr = pn.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; tc = pn.new('ShaderNodeTexCoord'); mp = pn.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.43, 1.43, 1.43)
pl.new(tc.outputs['Object'], mp.inputs['Vector']); pl.new(mp.outputs['Vector'], gr.inputs['Vector'])
pw = pn.new('ShaderNodeMath'); pw.operation = 'POWER'; pw.inputs[1].default_value = 2.0; pl.new(gr.outputs['Fac'], pw.inputs[0])
sm = pn.new('ShaderNodeMath'); sm.operation = 'MULTIPLY'; sm.inputs[1].default_value = 2.5; pl.new(pw.outputs[0], sm.inputs[0]); pl.new(sm.outputs[0], e.inputs['Strength'])
tr = pn.new('ShaderNodeBsdfTransparent'); ad = pn.new('ShaderNodeAddShader'); pl.new(e.outputs[0], ad.inputs[0]); pl.new(tr.outputs[0], ad.inputs[1]); pl.new(ad.outputs[0], pn['Material Output'].inputs['Surface'])
pool.data.materials.append(pm)
o1 = ring('orbit1', 1.0, 0.005, GLOW_GOLD, (0, 0, 0.2), (0.34, 0.16, 0)); o2 = ring('orbit2', 1.12, 0.004, GLOW_PINK, (0, 0, 0.35), (-0.22, 0.3, 0))
BEAD = emit_mat('Bead', (1.0, 0.92, 0.8), 25)
for o, R in ((o1, 1.0), (o2, 1.12)):
    for i in range(3):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.022, location=(0, 0, 0)); b = bpy.context.object; b.data.materials.append(BEAD); b.parent = o; a = i * 2.1; b.location = (math.cos(a) * R, math.sin(a) * R, 0)
SPARK = emit_mat('Spark', (1.0, 0.9, 0.75), 14); sparks = []
for i in range(46):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=random.uniform(0.006, 0.016)); s = bpy.context.object; s.data.materials.append(SPARK)
    a = random.uniform(0, math.tau); r = random.uniform(0.25, 1.25); s.location = (math.cos(a) * r, math.sin(a) * r, random.uniform(-1.6, 1.4)); sparks.append(s)

# ------------------------------------------------------------------ lights: warm key, pink rim, cool top, soft front
def area(name, loc, energy, color, size, aim=(0, 0, 0.3)):
    ld = bpy.data.lights.new(name, 'AREA'); ld.energy = energy; ld.color = color; ld.size = size; ob = bpy.data.objects.new(name, ld); bpy.context.collection.objects.link(ob); ob.location = loc
    ob.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return ob
area('key', (2.5, -4, 3.5), 500, (1, 0.93, 0.84), 2.5); area('rim', (-3, 3, 2.5), 700, (1, 0.45, 0.75), 2); area('top', (0, 0.5, 5), 300, (0.85, 0.88, 1), 3)
area('front', (0, -5, 1.5), 150, (1, 0.85, 0.92), 4)
pt = bpy.data.lights.new('core', 'POINT'); pt.energy = 5; pt.color = (1, 0.35, 0.6); pt.shadow_soft_size = 0.05  # the heart of the rose glows
core = bpy.data.objects.new('core', pt); bpy.context.collection.objects.link(core); core.parent = head; core.location = (0, 0, 0.2)

# ------------------------------------------------------------------ camera: a little above, looking slightly down into the flower
cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 85; cam.location = (0, -10.2, 3.0); cam.rotation_euler = (Vector((0, 0, -0.15)) - cam.location).to_track_quat('-Z', 'Y').to_euler()

# ------------------------------------------------------------------ animation: pop-in with overshoot, slow turn, orbits spin, sparkles rise
for f in range(1, FRAMES + 1):
    t = (f - 1) / FPS; k = min(1, t / 0.6); back = 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2
    s = max(0.001, back); root.scale = (s, s, s); root.rotation_euler.z = t * 0.5; root.location.z = 0.15 + math.sin(t * 1.6) * 0.04
    for p in ('scale', 'rotation_euler', 'location'): root.keyframe_insert(p, frame=f)
    head.rotation_euler.z = math.sin(t * 1.1) * 0.12; head.keyframe_insert('rotation_euler', frame=f)
    show = min(1, t / 0.4)
    for ob in (o1, o2): ob.scale = (0.6 + 0.4 * show,) * 3; ob.keyframe_insert('scale', frame=f)
    o1.rotation_euler.z = t * 0.6; o1.keyframe_insert('rotation_euler', frame=f); o2.rotation_euler.z = -t * 0.45; o2.keyframe_insert('rotation_euler', frame=f)
    for ob in (b1, b2, pool): ob.scale = (0.5 + 0.5 * show,) * 3; ob.keyframe_insert('scale', frame=f)
for s in sparks:
    z0 = s.location.z; v = random.uniform(0.25, 0.6)
    for f in (1, FRAMES): s.location.z = z0 + v * (f - 1) / FPS; s.keyframe_insert('location', frame=f)

# ------------------------------------------------------------------ compositor: soft bloom + star glints; alpha = max(object, glow)
ng = bpy.data.node_groups.new('Comp', 'CompositorNodeTree'); sc.compositing_node_group = ng; N_ = ng.nodes; L_ = ng.links
ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
rl = N_.new('CompositorNodeRLayers'); out = N_.new('NodeGroupOutput')
fog = N_.new('CompositorNodeGlare'); fog.inputs['Type'].default_value = 'Fog Glow'; fog.inputs['Quality'].default_value = 'High'
fog.inputs['Threshold'].default_value = 0.9; fog.inputs['Strength'].default_value = 0.45; fog.inputs['Size'].default_value = 0.55
star = N_.new('CompositorNodeGlare'); star.inputs['Type'].default_value = 'Streaks'; star.inputs['Quality'].default_value = 'High'
star.inputs['Threshold'].default_value = 3.0; star.inputs['Strength'].default_value = 0.35; star.inputs['Streaks'].default_value = 4
star.inputs['Streaks Angle'].default_value = 0.785; star.inputs['Fade'].default_value = 0.88
L_.new(rl.outputs['Image'], fog.inputs['Image']); L_.new(fog.outputs['Image'], star.inputs['Image'])
bw = N_.new('CompositorNodeRGBToBW'); L_.new(star.outputs['Image'], bw.inputs['Image'])
mx = N_.new('ShaderNodeMath'); mx.operation = 'MAXIMUM'; L_.new(rl.outputs['Alpha'], mx.inputs[0]); L_.new(bw.outputs[0], mx.inputs[1])
cl = N_.new('ShaderNodeMath'); cl.operation = 'MINIMUM'; cl.inputs[1].default_value = 1.0; L_.new(mx.outputs[0], cl.inputs[0])
sa = N_.new('CompositorNodeSetAlpha'); L_.new(star.outputs['Image'], sa.inputs['Image']); L_.new(cl.outputs[0], sa.inputs['Alpha'])
try: sa.inputs['Type'].default_value = 'Replace Alpha'
except Exception: sa.mode = 'REPLACE_ALPHA'
L_.new(sa.outputs['Image'], out.inputs[0])

bpy.ops.render.render(animation=True)
print('DONE', OUT)
