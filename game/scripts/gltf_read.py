import json,struct,os
import numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def load(path):
    g=json.load(open(path)); d=os.path.dirname(path)
    bufs=[open(os.path.join(d,b['uri']),'rb').read() for b in g['buffers']]
    def acc(i):
        a=g['accessors'][i]; bv=g['bufferViews'][a['bufferView']]
        dt=CT[a['componentType']]; n=NC[a['type']]
        off=bv.get('byteOffset',0)+a.get('byteOffset',0)
        stride=bv.get('byteStride',0); isz=np.dtype(dt).itemsize*n
        raw=bufs[bv['buffer']]
        if stride and stride!=isz:
            arr=np.ndarray((a['count'],n),dtype=dt,buffer=raw,offset=off,strides=(stride,np.dtype(dt).itemsize))
        else:
            arr=np.frombuffer(raw,dtype=dt,count=a['count']*n,offset=off).reshape(a['count'],n)
        arr=arr.astype(np.float32) if dt!=np.uint16 and dt!=np.uint32 or a['type']!='SCALAR' else arr
        if a.get('normalized'): arr=arr/ {np.uint8:255.,np.uint16:65535.}.get(dt,1.)
        return np.array(arr)
    prims=[]
    for node in g['nodes']:
        if 'mesh' not in node: continue
        assert 'matrix' not in node and not node.get('rotation') and not node.get('scale') and not node.get('translation'), node
        for p in g['meshes'][node['mesh']]['primitives']:
            at=p['attributes']
            prims.append(dict(mat=g['materials'][p['material']]['name'],
              pos=acc(at['POSITION']),nrm=acc(at['NORMAL']),uv=acc(at['TEXCOORD_0']),
              uv1=acc(at['TEXCOORD_1']) if 'TEXCOORD_1' in at else None,
              c0=acc(at['COLOR_0']) if 'COLOR_0' in at else None,
              idx=acc(p['indices']).reshape(-1).astype(np.uint32)))
    return prims
