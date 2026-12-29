# Anello di corteccia in sezione: dalle scansioni CC0 (TreeEnd002 e 003), srotolato: orizzontale = lungo il contorno, verticale = dal legno verso fuori
import numpy as np, cv2, sys
D='/home/claude/assets/raw/acg8/'
def srotola(f,R=1,W=6144,H=384,q0=.80,q1=1.02,blur=60):
    c=cv2.imread(D+f+'Color.jpg'); o=cv2.imread(D+f+'Opacity.jpg',0); s=4096/c.shape[0]
    if s!=1: c=cv2.resize(c,(4096,4096),interpolation=cv2.INTER_AREA); o=cv2.resize(o,(4096,4096),interpolation=cv2.INTER_AREA)
    m=(o>128).astype(np.uint8); n,l,st,ce=cv2.connectedComponentsWithStats(m); k=1+st[1:,4].argmax(); m=(l==k).astype(np.uint8); cx,cy=ce[k]; print(f,'centro',cx,cy,'area',st[k,4])
    th=np.linspace(0,2*np.pi,W,endpoint=False); r=np.arange(0,2600); X=(cx+np.cos(th)[:,None]*r).astype(np.float32); Y=(cy+np.sin(th)[:,None]*r).astype(np.float32)
    P=cv2.remap(m,X,Y,cv2.INTER_NEAREST); R=(P*np.arange(2600)).max(1).astype(float) # raggio del contorno
    k=np.hanning(2*blur+1); k/=k.sum(); Rs=np.convolve(np.r_[R[-blur:],R,R[:blur]],k,'valid'); env=np.maximum.reduce([np.roll(R,i) for i in range(-40,41,4)]); env=np.convolve(np.r_[env[-blur:],env,env[:blur]],k,'valid')
    q=np.linspace(q1,q0,H); XX=(cx+np.cos(th)[None]*env[None]*q[:,None]).astype(np.float32); YY=(cy+np.sin(th)[None]*env[None]*q[:,None]).astype(np.float32)
    return cv2.remap(c,XX,YY,cv2.INTER_AREA),cv2.remap((m*255).astype(np.uint8),XX,YY,cv2.INTER_LINEAR),env
if False:
    for n,f in(('002','T002/x/TreeEnd002_4K-JPG_'),('003','T003/x/TreeEnd003_8K-JPG_'),('001','T001/x/TreeEnd001_4K-JPG_')):
        c,m,e=srotola(f); c=np.where(m[...,None]>0,c,(255,0,255)).astype(np.uint8); cv2.imwrite(f'/home/claude/legno/anello_{n}.png',c); print(n,'raggio medio px',e.mean().round())
# confine legno-corteccia segnato a mano sulle scansioni srotolate: (colonna, riga)
BORDO={'placche':[(x*1.2463,y*1.28) for x,y in ((0,155),(100,140),(200,150),(330,138),(410,146),(440,135),(500,128),(600,130),(700,132),(800,128),(900,127),(1000,125),(1080,128),(1150,140),(1200,156),(1280,152),(1350,156),(1400,148),(1480,142),(1550,138),(1620,140),(1700,142),(1780,132),(1850,130),(1900,128))],
 'scaglie':[(0,187),(125,197),(200,201),(275,206),(390,206),(462,187),(525,187),(600,181),(687,180),(775,183),(862,175),(937,165),(1037,146),(1150,156),(1184,166),(1265,174),(1371,166),(1477,165),(1584,166),(1696,172),(1796,169),(1884,172),(1996,166),(2246,190),(2367,197)],
 'liscia':[(0,132),(200,151),(400,151),(480,151),(560,135),(600,129),(700,126),(800,125),(900,125),(1000,123),(1100,140)]}
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
def striscia(nome,f,x0,W=2048,ov=320,H=128,sotto=.05,out=None,**kw):
    # rettificata: riga in basso = legno (più un margine), riga in alto = punto più sporgente; richiusa ad anello con una sfumatura
    c,m,_=srotola(f,**kw); n=W+ov; c=np.roll(c,-x0,1)[:,:n]; m=np.roll(m,-x0,1)[:,:n]; P=np.array(BORDO[nome]); b=np.interp(np.arange(n),P[:,0],P[:,1]); top=np.array([np.argmax(m[:,x]>128) for x in range(n)]); t0=np.percentile(top-b,6)
    vv=np.linspace(1,-sotto,H)[:,None]; Y=(b[None]+t0*vv).astype(np.float32); X=np.tile(np.arange(n,dtype=np.float32),(H,1)); s=(b*0-t0).mean()*(1+sotto)/H; k=max(0,s*.5-.3); cc=cv2.GaussianBlur(c.astype(np.float32),(0,0),k) if k>.2 else c.astype(np.float32)
    im=cv2.remap(cc,X,Y,cv2.INTER_LINEAR); al=cv2.remap(m.astype(np.float32),X,Y,cv2.INTER_LINEAR); al[vv[:,0]<.12]=255; im=lin(im[...,::-1]/255.); A=np.dstack([im,al/255])
    a=np.clip((np.arange(ov)-ov*.3)/(ov*.4),0,1); a=a*a*(3-2*a); o=A[:,:W].copy(); o[:,:ov]=A[:,W:W+ov]*(1-a)[None,:,None]+A[:,:ov]*a[None,:,None]
    r=(vv[:,0]>.05)&(vv[:,0]<.55); w=o[r][...,3:]; me=(o[r][...,:3]*w).sum((0,1))/w.sum(); g=max(1,.20/(me@np.array([.21,.72,.07]))); k=np.clip((vv[:,0]-.45)/.35,0,1); k=k*k*(3-2*k); o[...,:3]*=(g*(1-k)+min(g,1.6)*k)[:,None,None]; me=me*g # metà interna schiarita quanto basta a non perdere toni negli 8 bit: la specie la riporta al suo colore; le scaglie di fuori restano grigie come sono
    fill=cv2.inpaint((np.clip(srgb(o[...,:3]),0,1)*255).astype(np.uint8),(o[...,3]<.5).astype(np.uint8),9,cv2.INPAINT_TELEA); o[...,:3]=np.where(o[...,3:]>.5,o[...,:3],lin(fill/255.)*.45)
    print(nome,'spessore',round(-t0),'righe; colore',me.round(3)); return o
if __name__=='__main__':
    import os; from PIL import Image; O=sys.argv[1] if len(sys.argv)>1 else '/home/claude/legno/sez/'; Z=[]
    for n,f,x0,kw in(('placche','T002/x/TreeEnd002_4K-JPG_',2100,{}),('scaglie','T003/x/TreeEnd003_8K-JPG_',3150,{}),('liscia','T001/x/TreeEnd001_4K-JPG_',1500,dict(q0=.90,q1=1.01,W=768,ov=230))):
        o=striscia(n,f,x0,**kw); w=1024 if n!='liscia' else 512; h=64 if n=='liscia' else 128; im=cv2.resize(np.dstack([srgb(np.clip(o[...,:3],0,1)),o[...,3]]).astype(np.float32),(w*2 if n!='liscia' else w,h),interpolation=cv2.INTER_AREA); im=(np.clip(im,0,1)*255+.5).astype(np.uint8)
        Image.fromarray(im,'RGBA').save(f'{O}sez_{n}.webp',quality=84,method=6,exact=True); print(im.shape,os.path.getsize(f'{O}sez_{n}.webp')//1024,'kB'); v=np.where(im[...,3:]>128,im[...,:3],(255,0,255)).astype(np.uint8)[...,::-1]; Z.append(cv2.resize(v,(1900,int(v.shape[0]*1900/v.shape[1]*(1 if n!='liscia' else 1))),interpolation=cv2.INTER_LINEAR)); Z.append(cv2.resize(im[...,2::-1],(1900,120)))
    cv2.imwrite('/home/claude/legno/_z.png',np.concatenate(Z))
