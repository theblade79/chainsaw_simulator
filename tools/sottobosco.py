# Piante basse del bosco: modelli scansionati Poly Haven (CC0) alleggeriti e messi in un file solo con una foto sola (tex/sottobosco.webp, 6 riquadri da 512).
# Ogni pianta: vertici, normali, punti della foto, triangoli, in numeri interi (base64), come la felce. python3 sottobosco.py
import sys,json,base64,os,numpy as np,cv2,pymeshlab
sys.path.insert(0,'/home/claude/w19/ph'); from leggi import apri
R='/home/claude/w19/ph/'; T='/home/claude/taglio/public/'
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
# riquadro: (modello, alfa, colore medio voluto in lineare). Le foglie vere riflettono circa il 5% del rosso, il 10% del verde e il 3-4% del blu
Q=[('grass_medium_01',(.098,.112,.024)),('nettle_plant',(.056,.084,.019)),('celandine_01',(.062,.100,.019)),('shrub_04',(.058,.078,.022)),('weed_plant_02',(.064,.090,.018))]
S=512; A=np.zeros((2*S,3*S,4),np.uint8); img={}
for i,(n,col) in enumerate(Q):
    c=cv2.imread(f'{R}{n}/textures/{n}_diff_1k.jpg')[...,::-1].astype(np.float32)/255; a=cv2.imread(f'{R}{n}/Alpha.png',cv2.IMREAD_UNCHANGED); a=(a[...,0] if a.ndim==3 else a).astype(np.float32); a/=a.max(); a=cv2.resize(a,(1024,1024),interpolation=cv2.INTER_AREA); img[n]=(c,a)
    l=lin(c); m=(l*a[...,None]).sum((0,1))/a.sum(); k=np.array(col)/m; l=np.clip(l*k,0,1); 
    # colore anche fuori dal contorno, così rimpicciolendo non nasce un orlo nero
    v=(a>.6).astype(np.float32); num=l*v[...,None]; den=v.copy(); out=num.copy(); d2=den.copy()
    for s in(1.5,4,12,40,120): g=cv2.GaussianBlur(num.astype(np.float32),(0,0),s); h=cv2.GaussianBlur(den,(0,0),s); q=g/np.maximum(h,1e-6)[...,None]; w=(d2<.5)&(h>1e-4); out[w]=q[w]; d2[w]=1
    q=cv2.resize(out.astype(np.float32),(S,S),interpolation=cv2.INTER_AREA); b=cv2.resize(a,(S,S),interpolation=cv2.INTER_AREA); y,x=(i//3)*S,(i%3)*S; A[y:y+S,x:x+S,:3]=(np.clip(srgb(q),0,1)*255+.5)[...,::-1]; A[y:y+S,x:x+S,3]=np.clip(b*255*1.15,0,255); print(n,'media',m.round(3),'fattore',k.round(2),'pieno',a.mean().round(2))
# sesto riquadro: verde medio
A[S:,2*S:]=(40,86,66,0); cv2.imwrite(T+'tex/sottobosco.webp',A,[cv2.IMWRITE_WEBP_QUALITY,84]); print('foto',A.shape,os.path.getsize(T+'tex/sottobosco.webp')//1024,'KB')
TMP='/home/claude/w19/tmp/'; os.makedirs(TMP,exist_ok=True); cv2.imwrite(TMP+'t.png',np.full((8,8,3),200,np.uint8)); open(TMP+'m.mtl','w').write('newmtl a\nmap_Kd t.png\n')
def riduci(P,U,I,n): # le foglie sono staccate una dall'altra: si semplifica tenendo i bordi della foto
    f=TMP+'m.obj'; h=open(f,'w'); h.write('mtllib m.mtl\nusemtl a\n'+''.join('v %.6f %.6f %.6f\n'%tuple(p) for p in P)+''.join('vt %.6f %.6f\n'%(u[0],1-u[1]) for u in U)+''.join('f %d/%d %d/%d %d/%d\n'%(q[0]+1,q[0]+1,q[1]+1,q[1]+1,q[2]+1,q[2]+1) for q in I)); h.close()
    ms=pymeshlab.MeshSet(verbose=False); ms.load_new_mesh(f); ms.apply_filter('meshing_merge_close_vertices',threshold=pymeshlab.PureValue(1e-6))
    for t in range(4):
        if ms.current_mesh().face_number()<=n*1.05: break
        ms.apply_filter('meshing_decimation_quadric_edge_collapse_with_texture',targetfacenum=int(n),extratcoordw=.6,preserveboundary=t<2,boundaryweight=1.0,optimalplacement=False,preservenormal=t<1)
    c=ms.current_mesh(); P,I=c.vertex_matrix(),c.face_matrix(); w=c.wedge_tex_coord_matrix().reshape(-1,3,2).copy(); w[...,1]=1-w[...,1]; key=np.concatenate([I.reshape(-1,1).astype(np.float64),np.round(w.reshape(-1,2),4)],1); u,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); return P[I.reshape(-1)[ix]],w.reshape(-1,2)[ix],inv.reshape(-1,3)
def norm(P,I):
    N=np.zeros_like(P); f=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); [np.add.at(N,I[:,k],f) for k in range(3)]
    # stesse normali dove i punti coincidono
    q=np.round(P,5); u,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.reshape(-1); M=np.zeros((len(u),3)); np.add.at(M,inv,N); N=M[inv]; return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def pulisci(n,P,U,I,soglia=.25): # via i triangoli che nella foto sono quasi tutti trasparenti
    a=img[n][1]; w=np.array([[1,1,1],[4,1,1],[1,4,1],[1,1,4],[2,2,1],[1,2,2],[2,1,2]],float); w/=w.sum(1,keepdims=True); uv=np.einsum('kj,tjc->tkc',w,U[I]); x=np.clip((uv[...,0]%1*1024).astype(int),0,1023); y=np.clip((uv[...,1]%1*1024).astype(int),0,1023); return I[a[y,x].mean(1)>soglia]
def pezzo(n,nodo,i,tri,alto,gruppo=None):
    g,acc=apri(n); k=next(k for k in g['nodes'] if k.get('name')==nodo); p=g['meshes'][k['mesh']]['primitives'][0]; P=acc(p['attributes']['POSITION']).astype(float); U=acc(p['attributes']['TEXCOORD_0']).astype(float); I=acc(p['indices']).reshape(-1,3).astype(int)
    if gruppo is not None: # quattro piante in un modello solo: si dividono dal punto dove toccano terra
        x=P[:,0]; b=P[P[:,1]<P[:,1].min()+.012][:,0]; from scipy.cluster.vq import kmeans2; c,_=kmeans2(b.reshape(-1,1).astype(np.float64),4,seed=3,minit='++'); c=np.sort(c.ravel()); import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components; q=np.round(P,5); _,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.reshape(-1); e=np.concatenate([I[:,[0,1]],I[:,[1,2]]]); m=sp.coo_matrix((np.ones(len(e)),(inv[e[:,0]],inv[e[:,1]])),shape=(inv.max()+1,)*2); nc,lab=connected_components(m,directed=False); lab=lab[inv]
        mx=np.zeros(nc); np.add.at(mx,lab,x); mx/=np.bincount(lab,minlength=nc); own=np.abs(mx[:,None]-c[None]).argmin(1); I=I[own[lab[I[:,0]]]==gruppo]
    I=pulisci(n,P,U,I); us=np.unique(I); mp=np.full(len(P),-1); mp[us]=np.arange(len(us)); P,U,I=P[us],U[us],mp[I]; P,U,I=riduci(P,U,I,tri); I=pulisci(n,P,U,I,.2)
    b=P[:,1]<np.percentile(P[:,1],6); P=P-np.array([P[b,0].mean(),P[:,1].min() if n!='weed_plant_02' else np.percentile(P[:,1],8),P[b,2].mean()]); s=alto/P[:,1].max(); P*=s; N=norm(P,I); U=np.stack([((i%3)+np.clip(U[:,0],0,1))/3,((i//3)+np.clip(U[:,1],0,1))/2],1)
    b64=lambda a:base64.b64encode(a.tobytes()).decode(); print('  %-32s %5d punti %5d triangoli  alta %.2f larga %.2f'%(nodo,len(P),len(I),P[:,1].max(),np.ptp(P[:,0]))); assert np.abs(P).max()<1.6
    return {'n':len(P),'p':b64(np.round(P*20000).astype('<i2')),'o':b64(np.round(N*127).astype('i1')),'u':b64(np.round(U*65535).astype('<u2')),'i':b64(I.astype('<u2').reshape(-1))}
O={'erba':[pezzo('grass_medium_01',f'grass_medium_01_{k}_LOD0',0,t,h) for k,t,h in(('mid_a',620,.24),('mid_c',480,.20),('large_b',760,.23))],
 'ortica':[pezzo('nettle_plant',f'nettle_plant_tall_{k}_LOD0',1,760,h) for k,h in(('a',.92),('b',.78))],
 'ranuncolo':[pezzo('celandine_01',f'celandine_01_{k}_LOD0',2,460,h) for k,h in(('a',.2),('b',.17),('e',.14))],
 'mirtillo':[pezzo('shrub_04','shrub_04',3,820,h,q) for q,h in((1,.42),(3,.5))],
 'romice':[pezzo('weed_plant_02',f'weed_plant_02_{k}_LOD0',4,420,h) for k,h in(('a',.2),('b',.17))]}
s=json.dumps(O,separators=(',',':')); open(T+'model/sottobosco.json','w').write(s); print('modelli',len(s)//1024,'KB')
