# Cortecce vere ricavate da foto di tronchi (iNaturalist, tutte CC0, della specie giusta): il tronco si srotola, si toglie la luce
# disuguale, si uniscono due foto per non ripetere sempre lo stesso disegno, si richiude ad anello nei due versi con tagli di minimo
# errore; il rilievo si ricava dalla foto (fessure scure = fondo). Colori riportati a riflettanze plausibili (betulla: misurate) e al tono delle
# altre cortecce: il telefono toglie da sé il celeste della luce nel bosco, qui la luce celeste c'è.
import cv2, numpy as np, sys, os
S='/home/claude/w19/inat/grandi/'; O=sys.argv[1] if len(sys.argv)>1 else '/home/claude/w19/cort/'; SOLO=sys.argv[2].split(',') if len(sys.argv)>2 else None
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
LU=np.array([.2126,.7152,.0722],np.float32); lum=lambda c:(c@LU).astype(np.float32)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
B=lambda x,s,wrap=True:cv2.GaussianBlur(x,(0,0),s) if not wrap else sfuma(x,s)
def sfuma(x,s): # sfocatura che continua oltre i bordi (la foto è un anello)
    p=int(min(3*s+2,min(x.shape[:2]))); q=np.pad(x,((p,p),(p,p))+((0,0),)*(x.ndim-2),mode='wrap'); return cv2.GaussianBlur(q,(0,0),s)[p:-p,p:-p]
# foto: bordi del tronco sinistro e destro [x in alto, x in basso] alle righe y; ang: mezzo angolo usato attorno all'asse; D: diametro stimato (m)
# parti: colonne affiancate; ogni colonna è una pila di pezzi (foto, bordo sinistro, bordo destro, righe dei bordi, mezzo angolo, diametro, tratto usato 0-1, solo chiari)
P={'betulla':dict(parti=[[('betulla_586',(500,232),(1395,1075),(60,1960),58,.34)],[('betulla_137',(370,307),(1055,836),(600,1700),56,.25,(0,1),1),('betulla_238',(330,300),(1115,1135),(20,2030),58,.34,(.38,1))],[('betulla_163',(410,145),(1520,1110),(0,2047),58,.40)]],refl=.335,tinta=(1.12,1.,.77),rilievo=.0045,tipo='bianca'),
 'larice':dict(parti=[[('larice_38',(-240,-240),(1560,1560),(0,2047),52,.52)],[('larice_262',(150,290),(1255,1225),(0,2047),56,.40)]],refl=.140,tinta=(1.36,1.,.66),rilievo=.010,tipo='placche'),
 'robinia':dict(parti=[[('robinia_572',(312,335),(1398,1455),(0,2047),60,.46)],[('robinia_557',(310,360),(1470,1090),(250,2040),56,.42)]],refl=.130,tinta=(1.22,1.,.64),rilievo=.015,tipo='solchi'),
 'acero':dict(parti=[[('acero_266',(345,392),(1100,1160),(30,2010),60,.52)]],refl=.175,tinta=(1.22,1.,.68),rilievo=.003,tipo='scaglie')}
def srotola(f,sx,dx,yy,ang,D,tr=(0,1),ch=0):
    im=lin(cv2.imread(S+f+'.jpg')[...,::-1].astype(np.float32)/255).astype(np.float32); y0,y1=yy; a=np.array([(sx[0]+dx[0])/2,y0]); b=np.array([(sx[1]+dx[1])/2,y1]); L=np.hypot(*(b-a)); t=(b-a)/L; n=np.array([t[1],-t[0]])
    r0,r1=(dx[0]-sx[0])/2*t[1],(dx[1]-sx[1])/2*t[1]; R=(r0+r1)/2; W=int(2*np.radians(ang)*R); s=np.linspace(0,1,400); vv=np.r_[0,np.cumsum(R/((r0+(r1-r0)*s))[:-1]*np.diff(s)*L)]; H=int(vv[-1])
    v=np.interp(np.arange(H),vv,s); u=np.linspace(-np.radians(ang),np.radians(ang),W); r=(r0+(r1-r0)*v)[:,None]; c=a+(b-a)*v[:,None]; q=r*np.sin(u)[None]
    x=(c[:,:1]+q*n[0]).astype(np.float32); y=(c[:,1:]+q*n[1]).astype(np.float32); o=cv2.remap(im,x,y,cv2.INTER_LANCZOS4,borderMode=cv2.BORDER_REFLECT); o=np.clip(o,1e-4,None)
    # luce: un piano curvo (secondo grado) nel logaritmo della luminanza, che le chiazze non spostano
    Y=np.log(lum(o)); U,V=np.meshgrid(np.linspace(-1,1,W),np.linspace(-1,1,H)); A=np.stack([np.ones_like(U),U,V,U*U,V*V,U*V],-1); k=np.linalg.lstsq(A[::9,::9].reshape(-1,6),Y[::9,::9].ravel(),rcond=None)[0]; F=A@k; o=o*np.exp(-.9*(F-F.mean()))[...,None].astype(np.float32)
    return o,R/(D/2) # punti per metro
def cuci(a,b,ov): # b continua a: taglio di minimo errore nella fascia comune
    p,q=a[:,-ov:],b[:,:ov]; e=((np.sqrt(p)-np.sqrt(q))**2).sum(2); D=e.copy(); H=len(e)
    for i in range(1,H): D[i]+=np.minimum(np.minimum(np.r_[1e9,D[i-1,:-1]],D[i-1]),np.r_[D[i-1,1:],1e9])
    c=np.zeros(H,int); c[-1]=D[-1].argmin()
    for i in range(H-2,-1,-1): l=max(0,c[i+1]-1); c[i]=l+D[i,l:c[i+1]+2].argmin()
    m=(1/(1+np.exp((np.arange(ov)[None]-c[:,None])/4.)))[...,None].astype(np.float32); return np.concatenate([a[:,:-ov],p*m+q*(1-m),b[:,ov:]],1)
def anello(x,ov): # chiude in orizzontale: la fine ricomincia dall'inizio
    W=x.shape[1]; g=cuci(x[:,W//2:],x[:,:W//2+ov],ov) if False else cuci(x,x[:,:ov*2],ov); return g[:,ov:ov+W-ov]
def classi(o): Y=lum(o); a,b=np.percentile(Y,[12,88]); return o[Y<a].mean(0),o[Y>b].mean(0)
for n,p in P.items():
    if SOLO and n not in SOLO: continue
    K=[[(srotola(*q),q) for q in c] for c in p['parti']]; pm=min(m for c in K for (_,m),_ in c); C=[]; c0=None
    for c in K:
        T=[]
        for (o,m),q in c:
            if m>pm*1.001: o=cv2.resize(o,None,fx=pm/m,fy=pm/m,interpolation=cv2.INTER_AREA)
            t=q[6] if len(q)>6 else (0,1); o=o[int(t[0]*len(o)):int(t[1]*len(o))]; c1=classi(o)
            if c0 is None: c0=c1
            elif len(q)>7 and q[7]: o=o*(c0[1]/c1[1]).astype(np.float32) # quasi tutta bianca: si pareggiano solo i chiari
            else: g=(np.log(c0[1])-np.log(c0[0]))/(np.log(c1[1])-np.log(c1[0])); o=np.exp((np.log(o)-np.log(c1[1]))*np.clip(g,.7,1.4)+np.log(c0[1])).astype(np.float32)
            if p['tinta'] and not(len(q)>7 and q[7]): k=np.array(p['tinta'])/(o.reshape(-1,3).mean(0)/lum(o).mean()); o=o*((k/(k@LU))**p.get('pari',.8)).astype(np.float32) # stesso tono fra una foto e l'altra
            T.append(o)
        w=min(o.shape[1] for o in T); T=[o[:,(o.shape[1]-w)//2:(o.shape[1]-w)//2+w] for o in T]; y=T[0]
        for o in T[1:]: y=cuci(y.transpose(1,0,2).copy(),o.transpose(1,0,2).copy(),int(.16*min(len(y),len(o)))).transpose(1,0,2).copy()
        C.append(y)
    h=min(len(o) for o in C); C=[o[:h] for o in C]; x=C[0]
    for o in C[1:]: x=cuci(x,o,int(.13*o.shape[1]))
    print(n,'srotolata',x.shape,'punti/m',int(pm),'larga m',round(x.shape[1]/pm,3),'alta m',round(x.shape[0]/pm,3))
    x=anello(x,int(.12*x.shape[1])); x=anello(x.transpose(1,0,2).copy(),int(.12*x.shape[0])).transpose(1,0,2).copy(); w,hh=x.shape[1]/pm,x.shape[0]/pm
    Y=lum(x); 
    if p['tinta']: x*=(np.array(p['tinta'])/(x.reshape(-1,3).mean(0)/Y.mean())).astype(np.float32)
    x*=p['refl']/lum(x).mean(); x=np.clip(x,0,.92); ow=2048 if w>.6 else 1024; oh=2048 if hh>.45 else 1024; col=cv2.resize(x,(ow,oh),interpolation=cv2.INTER_AREA if x.shape[1]>=ow else cv2.INTER_CUBIC); col=np.clip(col,0,1)
    # rilievo: logaritmo della luminanza a tre scale (mm veri)
    N=(1024,1024) if ow==2048 else (1024,2048 if oh==2048 else 1024); c=cv2.resize(x,N,interpolation=cv2.INTER_AREA); y=np.log(np.clip(lum(c),1e-3,None)); mm=N[0]/w/1000; f=lambda s:sfuma(y,s*mm)
    if p['tipo']=='bianca':
        w0=sm(*np.percentile(lum(c),[38,62]),lum(c)); w0=np.clip(sfuma(w0.astype(np.float32),1.2*mm),0,1); d1=y-f(3.); d2=f(1.2)-f(9.); H=w0*(.80+.10*np.tanh(d1/.25))+(1-w0)*(.45+.30*np.tanh(d2/.55)+.12*np.tanh(d1/.4)); rgh=.93-.22*w0
    elif p['tipo']=='scaglie': d1=y-f(2.); d2=f(1.)-f(12.); H=.55+.28*np.tanh(d2/.5)+.12*np.tanh(d1/.3); rgh=np.full_like(y,.88)
    else: k=1. if p['tipo']=='placche' else 1.5; d1=y-f(2.); d2=f(1.)-f(9.*k); d3=f(4.)-f(28.*k); H=.55+.26*np.tanh(d2/.55)+.24*np.tanh(d3/.40)+.07*np.tanh(d1/.35); rgh=np.full_like(y,.92)
    H=sfuma(H.astype(np.float32),.35*mm); a,b=np.percentile(H,[.7,99.3]); H=np.clip((H-a)/(b-a),0,1); z=H*p['rilievo']*mm*1000; dx=(np.roll(z,-1,1)-np.roll(z,1,1))/2; dy=(np.roll(z,-1,0)-np.roll(z,1,0))/2; q=np.hypot(dx,dy); lim=np.minimum(1,1.6/np.maximum(q,1e-6))*.85; nn=np.stack([-dx*lim,dy*lim,np.ones_like(z)],-1); nn/=np.linalg.norm(nn,axis=2,keepdims=True)
    occ=sum(np.maximum(0,sfuma(H,s*mm)-H)*g for s,g in((2,.5),(6,.8),(16,.8))); ao=np.exp(-1.15*occ); ao/=np.percentile(ao,97)
    W=lambda k,im,q:cv2.imwrite(f'{O}{n}_{k}.jpg',im,[1,q]); W('col',(srgb(col)*255+.5).astype(np.uint8)[...,::-1],86); W('nor',((nn+1)*127.5+.5).astype(np.uint8)[...,::-1],86); W('rgh',(np.clip(rgh+.06*(sfuma(H,1.)-.5),0,1)*255).astype(np.uint8),82); W('ao',(np.clip(ao,0,1)*255).astype(np.uint8),82)
    d=cv2.resize(sfuma(H,.6*mm),(512,512*N[1]//N[0]),interpolation=cv2.INTER_AREA); cv2.imwrite(f'{O}{n}_dsp.png',(np.clip(d,0,1)*255).astype(np.uint8))
    print('   mattonella m',round(w,3),round(hh,3),'col',(ow,oh),'medie lineari',x.reshape(-1,3).mean(0).round(3),'rilievo medio',H.mean().round(2),[os.path.getsize(f'{O}{n}_{k}')//1024 for k in('col.jpg','nor.jpg','rgh.jpg','ao.jpg','dsp.png')],'KB')
