# Atlante di foglie vere per le latifoglie e di ciuffi per il pino (tex/foglie.webp). Fonti: ambientCG LeafSet 001, 003, 010, 014, 016, 024; Poly Haven Pine Tree 01 (CC0). python3 -I atlante_foglie.py
# Ogni foglia: ritagliata, picciolo in basso, punta in alto, colore medio portato a quello che le chiome avevano già
import json
import numpy as np
from PIL import Image
from scipy import ndimage as nd
D='/home/claude/foglie/'
def leggi(n):
    c=np.asarray(Image.open(f'{D}z_{n}/LeafSet{n}_1K-JPG_Color.jpg').convert('RGB')).astype(float); o=np.asarray(Image.open(f'{D}z_{n}/LeafSet{n}_1K-JPG_Opacity.jpg').convert('L').resize((c.shape[1],c.shape[0]))).astype(float)/255
    lab,k=nd.label(nd.binary_dilation(o>.5,iterations=2)); L=[]
    for i,s in enumerate(nd.find_objects(lab)):
        m=(lab[s]==i+1); a=o[s]*m
        if a.sum()<3000: continue
        L.append((c[s],a,s[0].start//200,s[1].start))
    L.sort(key=lambda q:(q[2],q[3])); return L
# specie: (fonte, quali, altezza in punti, larghezza max, stiramento in lunghezza, colore medio)
S={1:('024',[0,1,2,3,4,7],132,1.0,(72,95,38)),2:('016',[0,1,2,3,4,5],204,1.0,(70,91,36)),4:('001',[0,2,4,5],320,1.75,(61,78,36)),5:('003',[1,2,3],136,1.0,(63,81,41)),6:('014',[0,1,2,3,4,5],204,1.0,(61,77,36)),7:('010',[0,1,2,3],280,1.0,(66,79,42))}
W=1024; pezzi=[]; R={}
for k,(n,quali,H,st,col) in S.items():
    F=leggi(n); print(k,n,len(F),[ (f[1].shape) for f in F]); sel=[F[i] for i in quali if i<len(F)]
    med=np.array([ (f[0]*f[1][...,None]).sum((0,1))/f[1].sum() for f in sel]).mean(0)
    for c,a,_,_ in sel:
        f=np.array(col)/med; l=(np.array(col)@[.3,.6,.1])/(med@[.3,.6,.1]); c=np.clip(c*l*(f/l)**0.75,0,255); h,w=a.shape; hh=H; ww=max(8,round(w*H/h/st))
        # colore anche fuori dal bordo, così rimpicciolendo non nasce un orlo scuro
        inn=a>.9; ix=nd.distance_transform_edt(~inn,return_distances=False,return_indices=True); c=c[ix[0],ix[1]]
        rgb=Image.fromarray(c.astype('uint8')).resize((ww,hh),Image.LANCZOS); al=Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).resize((ww,hh),Image.LANCZOS); im=rgb.convert('RGBA'); im.putalpha(al); pezzi.append((k,im))
# pino: due ciuffi interi, il secondo raddrizzato
c=np.asarray(Image.open(D+'p2_d.jpg').convert('RGB')).astype(float); o=np.asarray(Image.open(D+'p2_a.png').convert('L').resize((c.shape[1],c.shape[0]))).astype(float)/255
for (x0,y0,x1,y1),gira,H in (((66,80,450,912),0,440),((1330,690,1930,1070),-71,300)):
    a=o[y0:y1,x0:x1].copy(); b=c[y0:y1,x0:x1].copy(); lab,k=nd.label(nd.binary_dilation(a>.35,iterations=3)); z=nd.sum(a,lab,range(1,k+1)); a*=(lab==1+int(np.argmax(z)))
    b=np.clip(b*(np.array([.3,.6,.1])@np.array([76,83,44])/(((b*a[...,None]).sum((0,1))/a.sum())@[.3,.6,.1])),0,255); inn=a>.8; ix=nd.distance_transform_edt(~inn,return_distances=False,return_indices=True); b=b[ix[0],ix[1]]
    # gli aghi secchi, arancioni, sono troppi per una chioma sana: due su tre tornano verdi (non il legno, più scuro)
    r_,g_,b_=b[...,0],b[...,1],b[...,2]; secco=np.clip((r_-g_)/22,0,1)*np.clip((r_-75)/40,0,1)*(nd.gaussian_filter(np.random.default_rng(5).random(r_.shape),9)>.485); l_=.3*r_+.6*g_+.1*b_; v_=np.stack([l_*.88,l_*1.1,l_*.62],-1); b=b+(v_-b)*(0.9*secco)[...,None]
    im=Image.fromarray(np.dstack([b,a*255]).astype('uint8'),'RGBA')
    if gira: im=im.rotate(-gira,expand=True,resample=Image.BICUBIC)
    bb=im.getchannel('A').point(lambda v:255 if v>60 else 0).getbbox(); im=im.crop(bb); im=im.resize((round(im.width*H/im.height),H),Image.LANCZOS); print('pino',im.size); pezzi.append((3,im))
# a scaffali, dalla più alta
pezzi.sort(key=lambda p:(-p[1].height,p[0])); x=y=riga=0; P=2; pos=[]
for k,im in pezzi:
    if x+im.width+P>W: y+=riga+P; x=0; riga=0
    pos.append((k,im,x,y)); R.setdefault(k,[]).append([x,y,im.width,im.height]); x+=im.width+P; riga=max(riga,im.height)
A=np.zeros((y+riga,W,4),'uint8')
for k,im,x,y in pos: A[y:y+im.height,x:x+im.width]=np.asarray(im)
# fuori dalle foglie: verde medio, trasparente
v=A[...,3]==0; A[v,:3]=(66,86,38)
Image.fromarray(A,'RGBA').save(D+'out/foglie.webp',quality=84,alpha_quality=85,method=6,exact=True)
import os; print(A.shape,os.path.getsize(D+'out/foglie.webp')); print(json.dumps(R).replace(' ',''))
B=Image.new('RGBA',(W,A.shape[0]),(200,200,210,255)); B.alpha_composite(Image.open(D+'out/foglie.webp').convert('RGBA')); B.convert('RGB').save('/home/claude/mani/srama/atl.jpg',quality=88)
