# atlante dei rametti veri (Poly Haven, CC0): sei riquadri 384x384, attacco in basso al centro. Uso: python3 -I atlante_rametti.py
from PIL import Image, ImageFilter
import numpy as np
S='/home/claude/rami/'; OUT='/home/claude/proto/public/tex/'
d=Image.open(S+'fir_tree_01_twig_diff_2k.jpg').convert('RGB'); a=Image.open(S+'fir_tree_01_twig_alpha_2k.png').convert('L'); k=2048/900
src=Image.merge('RGBA',(*d.split(),a))
def pezzo(x0,y0,x1,y1):
    return src.crop(tuple(int(v*k) for v in (x0,y0,x1,y1)))
def pulisci(im):
    # tiene solo il pezzo attaccato più grande (via le briciole dei vicini)
    m=np.array(im.split()[3])>40; from collections import deque
    h,w=m.shape; lab=np.zeros((h,w),int); best=(0,0); n=0
    for y in range(0,h,3):
        for x in range(0,w,3):
            if m[y,x] and not lab[y,x]:
                n+=1; q=deque([(y,x)]); lab[y,x]=n; c=0
                while q:
                    b,e=q.popleft(); c+=1
                    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1),(3,0),(-3,0),(0,3),(0,-3)):
                        yy,xx=b+dy,e+dx
                        if 0<=yy<h and 0<=xx<w and m[yy,xx] and not lab[yy,xx]: lab[yy,xx]=n; q.append((yy,xx))
                if c>best[0]: best=(c,n)
    A=np.array(im); A[...,3]=np.where(lab==best[1],A[...,3],0); return Image.fromarray(A)
def base(im):
    m=np.array(im.split()[3])>90; ys=np.where(m.any(1))[0]; y=ys[-1]; xs=np.where(m[max(0,y-6):y+1].any(0))[0]; return int(xs.mean()), int(y)
T=[pezzo(272,356,582,702),pezzo(584,34,848,334),pezzo(566,404,864,752),pezzo(168,38,388,284)]; T=[pulisci(t) for t in T]
C=384; W=Image.new('RGBA',(3*C,2*C),(0,0,0,0))
def metti(im,cell,scala,ang=0,dx=0,dy=0):
    x,y=base(im); h=im.height; f=scala*C/h; im2=im.resize((max(1,int(im.width*f)),max(1,int(im.height*f))),Image.LANCZOS); bx,by=int(x*f),int(y*f)
    big=Image.new('RGBA',(3*C,3*C),(0,0,0,0)); big.paste(im2,(int(1.5*C)-bx,int(2*C)-by)); big=big.rotate(ang,resample=Image.BICUBIC,center=(1.5*C,2*C)); ox=int(C+dx*C); oy=int(C-dy*C)
    cel=big.crop((ox,oy,ox+C,oy+C)); cx,cy=cell; t=Image.new('RGBA',W.size,(0,0,0,0)); t.paste(cel,(cx*C,cy*C)); return Image.alpha_composite(W0[0],t)
W0=[W]
def add(*q,**w): W0[0]=metti(*q,**w)
# 0-3: verdi; il più grande ha sotto qualche ramoscello in più, come nei rametti di due o tre anni
add(T[0],(0,0),0.99)
add(T[1],(1,0),0.62,34,0.0,-0.22); add(T[1],(1,0),0.98)
add(T[2],(2,0),0.99)
add(T[3],(0,1),0.72,-30,0,-0.16); add(T[3],(0,1),0.97)
# 4: rametto rado, da ombra
add(T[3],(1,1),0.8,-6)
# 5: secco: ramoscelli morti senza aghi (disegnati: linee che si assottigliano, un po' storte)
from PIL import ImageDraw
K=4; sec=Image.new('RGBA',(C*K,C*K),(0,0,0,0)); dr=ImageDraw.Draw(sec); rnd=np.random.default_rng(11)
def ramo(x,y,an,L,w,liv):
    n=max(6,int(L/14)); q=an; P=[(x,y,w)]
    for i in range(n):
        q+=rnd.normal(0,0.05)+(0.012 if liv else 0)*np.sign(an); x+=np.sin(q)*L/n; y-=np.cos(q)*L/n; P.append((x,y,w*(1-0.72*(i+1)/n)))
    for (x0,y0,w0),(x1,y1,w1) in zip(P,P[1:]):
        c=0.75+0.5*rnd.random(); col=(int(104*c),int(88*c),int(72*c),255); dr.line((x0,y0,x1,y1),fill=col,width=max(2,int(w0))); dr.ellipse((x1-w1/2,y1-w1/2,x1+w1/2,y1+w1/2),fill=col)
    if liv<2:
        m=(15 if liv==0 else 5); sd=1 if rnd.random()<0.5 else -1
        for k in range(m):
            t=(0.1+0.85*(k+rnd.random()*0.6)/m); a=P[int(t*n)]; sd=-sd
            if rnd.random()<0.2: continue
            ramo(a[0],a[1],q*0+an+sd*(0.75+0.35*rnd.random()),L*(0.46*(1-t)+0.07)*(0.6+0.7*rnd.random()),a[2]*0.62,liv+1)
ramo(C*K/2,C*K-2,0.0,0.95*C*K,22,0)
sec=sec.resize((C,C),Image.LANCZOS); t=Image.new('RGBA',W.size,(0,0,0,0)); t.paste(sec,(2*C,C)); W0[0]=Image.alpha_composite(W0[0],t); W=W0[0]
# il colore si allarga oltre il bordo, così le versioni piccole non prendono un alone scuro
A=np.array(W).astype(float); rgb=A[...,:3]; al=A[...,3:]/255; acc=rgb*al; w=al.copy(); cur=acc.copy(); cw=w.copy(); out=np.where(al>0.5,rgb,0); fatto=(al[...,0]>0.5)
for r in (1,2,4,8,16,32,64):
    def f(M):
        k=2*r+1; o=[]
        for i in range(M.shape[-1]):
            q=np.pad(M[...,i],r+1,mode='edge').cumsum(0).cumsum(1); o.append((q[k:,k:]-q[:-k,k:]-q[k:,:-k]+q[:-k,:-k])[:M.shape[0],:M.shape[1]]/(k*k))
        return np.stack(o,-1)
    B=f(acc); D=f(w); m=(D[...,0]>1e-3)&~fatto; out[m]=(B[m]/D[m]); fatto|=m
out[~fatto]=(60,74,40); F=np.concatenate([np.clip(out,0,255),A[...,3:]],-1).astype('uint8'); im=Image.fromarray(F,'RGBA'); im.save(OUT+'rametti.webp',quality=84,alpha_quality=90,method=6,exact=True)
bg=Image.new('RGB',im.size,(170,175,170)); bg.paste(im,(0,0),im.split()[3]); bg.save('/home/claude/mani/srama/atl.jpg')
# corteccia dei rami
for n,o,q in (('fir_sapling_branches_diff_1k.jpg','ramo_col.jpg',82),('fir_sapling_branches_nor_gl_1k.jpg','ramo_nor.jpg',84)): Image.open(S+n).convert('RGB').resize((512,512),Image.LANCZOS).save(OUT+o,quality=q)
import os
for n in ('rametti.webp','ramo_col.jpg','ramo_nor.jpg'): print(n,os.path.getsize(OUT+n)//1024,'KB')
