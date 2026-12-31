import json,sys,os,numpy as np
T={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def apri(n):
    d=f'/home/claude/w19/ph/{n}/'; g=json.load(open(d+n+'.gltf')); B=[open(d+b['uri'],'rb').read() for b in g['buffers']]
    def acc(i):
        a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); c=C[a['type']]; t=T[a['componentType']]; s=v.get('byteStride') or 0; e=np.dtype(t).itemsize*c
        if s and s!=e: x=np.frombuffer(B[v['buffer']],np.uint8,count=s*(a['count']-1)+e,offset=o); x=np.lib.stride_tricks.as_strided(x,(a['count'],e),(s,1)).copy().view(t).reshape(-1,c)
        else: x=np.frombuffer(B[v['buffer']],t,count=a['count']*c,offset=o).reshape(-1,c)
        return x.astype(np.float32) if t==np.float32 else x
    return g,acc
if __name__=='__main__':
    for n in sys.argv[1:]:
        g,acc=apri(n); print('==',n,[i['uri'] for i in g.get('images',[])],[ (m['name'],m.get('alphaMode')) for m in g['materials']])
        for k in g['nodes']:
            if 'mesh' not in k: continue
            m=g['meshes'][k['mesh']]; P=[acc(p['attributes']['POSITION']) for p in m['primitives']]; I=[acc(p['indices']).size//3 for p in m['primitives']]; lo=np.min([p.min(0) for p in P],0); hi=np.max([p.max(0) for p in P],0); print('  ',k.get('name'),'tri',I,'mis',(hi-lo).round(2),'centro',((hi+lo)/2).round(2),'t',k.get('translation'),'s',k.get('scale'))
