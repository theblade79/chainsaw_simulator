# Atlante delle foglie cadute: ambientCG LeafSet 012 (quercia), 011, 008 e 028 (acero), tutte CC0. Ogni foglia ritagliata, picciolo in basso; attorno il colore della foglia sfuma nel trasparente
# foglie_secche.py CARTELLA_SORGENTI USCITA.webp -> stampa la tabella [x, y, larghezza, altezza] per gruppo
import sys, os, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd
SRC,OUT=sys.argv[1],sys.argv[2]
def leggi(a):
    d=f'{SRC}/x_{a}/'; f=os.listdir(d); g=lambda k: Image.open(d+[x for x in f if k in x and x.endswith('.jpg')][0])
    return np.asarray(g('Color').convert('RGB')).astype(float), np.asarray(g('Opacity').convert('L')).astype(float), np.asarray(g('NormalGL').convert('RGB')).astype(float)
def foglie(a,giro,scala,tieni=None):
    C,O,N=leggi(a); L,n=nd.label(O>100); R=[]
    for i,s in enumerate(nd.find_objects(L)):
        m=L[s]==i+1
        if m.sum()<1500: continue
        y,x=s; p=3; y0,y1,x0,x1=max(0,y.start-p),min(O.shape[0],y.stop+p),max(0,x.start-p),min(O.shape[1],x.stop+p)
        k=(L[y0:y1,x0:x1]==i+1); al=np.where(nd.binary_dilation(k,iterations=2),O[y0:y1,x0:x1],0); c=C[y0:y1,x0:x1].copy(); nn=N[y0:y1,x0:x1]
        # un po' del rilievo (nervature, pieghe) nel colore: luce radente da un lato
        lu=1+0.55*((nn[...,0]-127.5)/127.5*0.6+(nn[...,1]-127.5)/127.5*0.8); c=np.clip(c*lu[...,None],0,255)
        idx=nd.distance_transform_edt(~(al>128),return_distances=False,return_indices=True); c=c[tuple(idx)]
        im=Image.fromarray(np.dstack([c,al]).astype(np.uint8),'RGBA')
        if giro: im=im.rotate(giro,expand=True)
        im=im.resize((max(8,round(im.width*scala)),max(8,round(im.height*scala))),Image.LANCZOS); R.append((s[0].start*4096+s[1].start,im))
    R=[r for _,r in sorted(R,key=lambda t:t[0])]; return [R[i] for i in tieni] if tieni else R
G={'quercia':foglie('LeafSet012',-90,.62),'dentata':foglie('LeafSet011',0,.46),'bruna':foglie('LeafSet008',90,.52),'acero':foglie('LeafSet028',90,.82)}
for k,v in G.items(): print(k,len(v),[i.size for i in v][:20])
if len(sys.argv)>3:
    S=Image.new('RGB',(1600,900),(110,110,110)); x=y=0; h=0
    for k,v in G.items():
        for im in v:
            if x+im.width>1600: x=0; y+=h+6; h=0
            S.paste(im,(x,y),im); x+=im.width+6; h=max(h,im.height)
    S.save(sys.argv[3],quality=90); sys.exit()
SCELTE={'quercia':[0,1,2,3,4,5,6,7],'dentata':[0,1,2,3,4,5],'bruna':[0,1,2,5],'acero':[1,8,9,12,14]}
# gli aceri sono foto d'ottobre: dopo un inverno a terra sono bruni
def bruno(im,k=.78):
    a=np.asarray(im).astype(float); L=a[...,:3]@np.array([.3,.59,.11]); L=45+(L-L[a[...,3]>128].mean())*.75+75; b=np.dstack([L*1.12,L*.8,L*.52]); a[...,:3]=np.clip(a[...,:3]*(1-k)*.8+b*k,0,255); return Image.fromarray(a.astype(np.uint8),'RGBA')
G['acero']=[bruno(i) for i in G['acero']]
W=1024; T={}; x=y=h=0; P=[]
V=[(k,i,im) for k,v in G.items() for i,im in enumerate(v) if SCELTE[k] is None or i in SCELTE[k]]
V.sort(key=lambda t:-t[2].height)
for k,i,im in V:
    if x+im.width>W: x=0; y+=h+2; h=0
    P.append((k,im,x,y)); T.setdefault(k,[]).append([x,y,im.width,im.height]); x+=im.width+2; h=max(h,im.height)
H=y+h; A=np.zeros((H,W,4),np.uint8)
for k,im,x,y in P: A[y:y+im.height,x:x+im.width]=np.asarray(im)
# fuori dalle foglie: il colore della foglia più vicina
al=A[...,3]; idx=nd.distance_transform_edt(~(al>100),return_distances=False,return_indices=True); rgb=A[...,:3][tuple(idx)]; B=np.dstack([rgb,al])
Image.fromarray(B,'RGBA').save(OUT,quality=84,alpha_quality=80,method=6,exact=True); print(W,H,os.path.getsize(OUT)); print(T)
