# dump a Mixamo FBX animation: per frame, each bone's world rotation relative to its rest (T-pose) and the hips world position
import bpy, sys, json
f, out = sys.argv[sys.argv.index('--')+1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=f)
arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
act = arm.animation_data.action
f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
sc = bpy.context.scene; fps = sc.render.fps / sc.render.fps_base
M = arm.matrix_world
names = [b.name for b in arm.data.bones]
rest = {}
for b in arm.data.bones:
    W = M @ b.matrix_local
    rest[b.name] = {'q': list(W.to_quaternion()), 'p': list(W.to_translation())}
frames = []
for fr in range(f0, f1 + 1):
    sc.frame_set(fr)
    d = {}
    for pb in arm.pose.bones:
        W = M @ pb.matrix
        d[pb.name] = {'q': list(W.to_quaternion()), 'p': list(W.to_translation())}
    frames.append(d)
json.dump({'fps': fps, 'names': names, 'rest': rest, 'frames': frames}, open(out, 'w'))
print('DUMPED', len(frames), fps)
