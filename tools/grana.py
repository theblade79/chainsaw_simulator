# Piastrella del legno tagliato dalla motosega, dalle scansioni CC0 di ambientCG (TreeEnd001 e 003): si raddrizzano le righe della
# catena, si toglie il colore di fondo e si ricompone una piastrella che si ripete cucendo toppe vere lungo i bordi che combaciano
# meglio (image quilting). Esce una RGB: pendenza lungo la barra, pendenza attraverso (0,5 = piatto), tinta (0,5 = neutra, scala log)
import numpy as np, sys, cv2
from skimage.graph import route_through_array
D='/home/claude/assets/raw/acg8/'; rng=np.random.default_rng(5); COP=.5; RIP=.05
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def carica(f,sc,hp,box=None):
    c=cv2.imread(D+f+'Color.jpg')[...,::-1]; n=cv2.imread(D+f+'NormalGL.jpg')[...,::-1]
    if box: x0,y0,x1,y1=box; c=c[y0:y1,x0:x1]; n=n[y0:y1,x0:x1]
    c=cv2.resize(c,None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA).astype(np.float32)/255; n=cv2.resize(n,None,fx=sc,fy=sc,interpolation=cv2.INTER_AREA).astype(np.float32)/127.5-1
    Y=(lin(c)@np.array([.2126,.7152,.0722])).astype(np.float32); L=np.log(np.maximum(Y,.01)); L-=cv2.GaussianBlur(L,(0,0),hp)
    nz=np.maximum(n[...,2],.2); gx=-n[...,0]/nz; gy=n[...,1]/nz # y dell'immagine verso il basso
    gx-=cv2.GaussianBlur(gx,(0,0),hp); gy-=cv2.GaussianBlur(gy,(0,0),hp)
    return np.dstack([gx,gy,L]).astype(np.float32)
def ruota(S,a,mask,zone):
    # righe a 'a' gradi dalla verticale -> orizzontali: si gira l'immagine e con lei le pendenze
    h,w=S.shape[:2]; r=90-a; M=cv2.getRotationMatrix2D((w/2,h/2),r,1); c,s=abs(M[0,0]),abs(M[0,1]); W,H=int(h*s+w*c),int(h*c+w*s); M[0,2]+=W/2-w/2; M[1,2]+=H/2-h/2
    R=cv2.warpAffine(S,M,(W,H),flags=cv2.INTER_CUBIC); m=cv2.warpAffine(mask.astype(np.float32),M,(W,H)); z=cv2.warpAffine(zone.astype(np.float32),M,(W,H))>.99; gx=R[...,0]*M[0,0]+R[...,1]*M[0,1]; gy=R[...,0]*M[1,0]+R[...,1]*M[1,1]; return np.dstack([gx,gy,R[...,2]]).astype(np.float32),m,z
def campo(S,sl=5,sw=48):
    # verso delle righe punto per punto (gradi dalla verticale, + verso destra scendendo) e quanto sono nette
    L=cv2.GaussianBlur(S[...,2],(0,0),sl); x=cv2.Sobel(L,cv2.CV_32F,1,0,scale=1/8.); y=cv2.Sobel(L,cv2.CV_32F,0,1,scale=1/8.); b=lambda v:cv2.GaussianBlur(v,(0,0),sw); xx,yy,xy=b(x*x),b(y*y),b(x*y); g=.5*np.degrees(np.arctan2(2*xy,xx-yy)); return -g,np.hypot(xx-yy,2*xy)/(xx+yy+1e-9)
def fette(S,zone,p=3.,lo=-18,hi=24,coh=.0,sl=5,sw=48,tol=.9):
    # la stessa scansione girata a passi di p gradi, ognuna buona solo dove le righe hanno quel verso
    t,c=campo(S,sl,sw); print('verso delle righe nella zona:',np.percentile(t[zone],[5,25,50,75,95]).round(1),'nettezza',np.percentile(c[zone],[5,50,95]).round(2)); R=[]
    for a in np.arange(lo,hi+.1,p):
        m=zone&(np.abs(t-a)<=p*tol)&(c>coh)
        if m.sum()<20000: continue
        X,mm,z=ruota(S,a,m,zone); y,x=np.nonzero(z); k=np.s_[y.min():y.max()+1,x.min():x.max()+1]; R.append((X[k],mm[k],z[k]))
    return R
def trapunta(srcs,N,B,O,nc,wt):
    st=B-O; n=N//st; out=np.zeros((N,N,3),np.float32); full=np.zeros((N,N),bool); w=np.array(wt,np.float32); used=[]
    ok=[]
    for k,(S,m,z) in enumerate(srcs):
        e=cv2.boxFilter(m,-1,(B,B),anchor=(0,0),borderType=cv2.BORDER_CONSTANT)>COP; e&=cv2.boxFilter(z.astype(np.float32),-1,(B,B),anchor=(0,0),borderType=cv2.BORDER_CONSTANT)>.995; e[-B:]=0; e[:,-B:]=0; y,x=np.nonzero(e); ok.append(np.stack([np.full(len(y),k),y,x],1))
    print('toppe possibili',[len(o) for o in ok]); ok=np.concatenate(ok)
    for j in range(n):
        for i in range(n):
            iy=(np.arange(B)+j*st)%N; ix=(np.arange(B)+i*st)%N; q=np.ix_(iy,ix); T=out[q]; M=full[q]; best=None
            for k,y,x in ok[rng.integers(0,len(ok),nc)]:
                rip=sum(abs(y*1.-b)<B*.55 and abs(x*1.-c)<B*.55 and a//100==k//100 for a,b,c in used)
                C=srcs[k][0][y:y+B,x:x+B]; f=rng.integers(0,4); C=C[:,::-1]*[-1,1,1] if f&1 else C; C=C[::-1]*[1,-1,1] if f&2 else C
                e=0 if not M.any() else float((((C-T)*w)**2)[M].mean())
                e+=rip*RIP
                if best is None or e<best[0]: best=(e,C.astype(np.float32),(k,y,x))
            e,C,u=best; used.append(u); E=(((C-T)*w)**2).sum(2)+1e-5; use=np.ones((B,B),bool); yy,xx=np.mgrid[0:B,0:B]
            def path(reg,ax): # cucitura di minimo errore lungo la fascia
                e=E[reg].T if ax else E[reg]; e=np.where((M[reg].T if ax else M[reg]),e,1e-5); p,_=route_through_array(e,(0,e.shape[1]//2),(e.shape[0]-1,e.shape[1]//2),fully_connected=True); r=np.zeros(e.shape[0],int)
                for a,b in p: r[a]=b
                return r
            if M[B//2,:O].any(): r=path(np.s_[:,:O],0); use&=xx>=r[:,None]
            if M[:O,B//2].any(): r=path(np.s_[:O,:],1); use&=yy>=r[None,:]
            if M[B//2,-O:].any(): r=path(np.s_[:,B-O:],0); use&=xx<=(B-O+r)[:,None]
            if M[-O:,B//2].any(): r=path(np.s_[B-O:,:],1); use&=yy<=(B-O+r)[None,:]
            use|=~M; a=cv2.GaussianBlur(use.astype(np.float32),(0,0),2.4); a=np.where(M,a,1)[...,None]; out[q]=T*(1-a)+C*a; full[q]=True
    return out
def salva(f,T,ks,kt,q=92):
    gx,gy,L=T[...,0]*ks,T[...,1]*ks,T[...,2]*kt; e=lambda g:np.clip(.5+.5*g,0,1); im=np.dstack([e(gx),e(gy),np.clip(.5+L,0,1)]); cv2.imwrite(f,(im*255+.5).astype(np.uint8)[...,::-1],[1,q]); print(f,'pendenza rms',round(float(np.hypot(gx,gy).std()),3),'tinta rms',round(float(L.std()),3),'fuori scala',round(float(((im<=0)|(im>=1)).mean()),4))
def anteprima(f,T,ks,kt,base=(.70,.51,.32)):
    gx,gy=T[...,0]*ks,T[...,1]*ks; nz=1/np.sqrt(1+gx**2+gy**2); l=.55+.45*(nz*.8-.5*gy*nz-.2*gx*nz); a=np.clip(l*np.exp(T[...,2]*kt),0,3)[...,None]*np.array(base); cv2.imwrite(f,(np.clip(a,0,1)**(1/2.2)*255).astype(np.uint8)[...,::-1])
if __name__=='__main__':
    S=carica('T001/x/TreeEnd001_4K-JPG_',.5,34); h,w=S.shape[:2]; print(S.shape,S.std((0,1)))
    def zona(polys,buchi=()):
        m=np.zeros((h,w),np.uint8)
        for p in polys: cv2.fillPoly(m,[(np.array(p)/1400*w).astype(np.int32)],1)
        for x,y,r in buchi: cv2.circle(m,(int(x/1400*w),int(y/1400*w)),int(r/1400*w),0,-1)
        return m>0
    A=zona([[(330,330),(620,180),(830,420),(860,1000),(700,1180),(380,1180),(230,900),(260,560)]],[(570,685,45),(640,770,45),(735,775,55),(545,965,95),(465,465,22),(600,600,22),(190,765,60)])
    B=zona([[(860,430),(1040,470),(1210,560),(1180,1000),(1090,1150),(860,1150),(880,800)]],[(1125,520,35),(1090,545,30),(1280,735,30)])
    R=fette(S,A,sl=4,sw=100)+fette(S,B,sl=4,sw=70)
    T=trapunta(R,1024,256,128,700,(1,1,3)); np.save('/home/claude/legno/testa.npy',T); salva('/home/claude/legno/taglio_testa.jpg',T,4.5,1.6); anteprima('/home/claude/legno/ante_testa.png',T,4.5,1.6)
    # taglio inclinato: le stesse righe, tirate per il lungo dalla catena che lavora lungo le fibre
    F=[]
    for X,m,z in fette(S,B,sl=4,sw=70)+fette(S,A,sl=4,sw=100):
        f=lambda a:cv2.resize(a,None,fx=2.6,fy=.9,interpolation=cv2.INTER_CUBIC); Q=f(X); Q[...,0]/=2.6; Q[...,1]/=.9; F.append((Q.astype(np.float32),np.clip(f(m),0,1),f(z.astype(np.float32))>.99))
    T=trapunta(F,1024,256,128,700,(1,1,3)); np.save('/home/claude/legno/fianco.npy',T); salva('/home/claude/legno/taglio_fianco.jpg',T,5.5,1.9); anteprima('/home/claude/legno/ante_fianco.png',T,5.5,1.9)
