# Faccia di un ceppo tagliato anni fa (disegnata qui, non una foto): anelli, spaccature a raggiera, solchi della catena, la cerniera strappata, legno ingrigito, alghe e muschio.
# ceppo_vecchio.py USCITA_COL.webp USCITA_NOR.webp
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
N=768; rng=np.random.default_rng(11); y,x=np.mgrid[0:N,0:N]; x=(x+.5)/N*2-1; y=(y+.5)/N*2-1
def rum(s,seme=0,ot=4):
    R=np.random.default_rng(100+seme); o=np.zeros((N,N)); a=1; t=0
    for k in range(ot):
        m=max(2,int(s*2**k)); g=R.random((m+3,m+3)); o+=a*nd.map_coordinates(g,[(y+1)/2*m+1,(x+1)/2*m+1],order=3,mode='nearest'); t+=a; a*=.5
    return o/t
sm=lambda a,b,v: (lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
cx,cy=.07,-.05; dx,dy=x-cx,y-cy; r=np.hypot(x,y); a=np.arctan2(dy,dx); q=np.hypot(dx,dy)
# quanto dista il bordo dal midollo in ogni direzione: gli anelli seguono il bordo
b=-(dx*cx+dy*cy)/np.maximum(q,1e-6); R=np.sqrt(np.maximum(0,b*b+1-(cx*cx+cy*cy)))+b; u=np.clip(q/np.maximum(R,1e-3),0,1.2); u=u+.022*(rum(5,1)-.5)*2*sm(0,.3,u)+.006*np.sin(5*a+2)*u
# larghezza degli anelli: fitti fuori, larghi dentro
w=np.cumsum(.6+.9*rng.random(64)*np.linspace(1.5,.75,64)); w/=w[-1]; t=np.interp(u,np.r_[0,w],np.arange(65)); f=t%1; tardivo=f**5
h=.5+.10*(1-tardivo)-.05*rum(60,2,2)
# spaccature da essiccazione
cr=np.zeros((N,N)); JJ=rum(55,44,3)*2; ang=np.sort(rng.random(13))*2*np.pi
for i,g in enumerate(ang):
    u0=.02+.55*rng.random()**1.6*(i%3>0); u1=.72+.3*rng.random(); wd=.006+.016*rng.random()**2; ph=rng.random()*9
    d=np.arctan2(np.sin(a-g-(.014*np.sin(5*u+ph)+.007*np.sin(23*u+2*ph)+.006*(JJ-.5))/np.maximum(u,.15)*.6),np.cos(a-g-(.014*np.sin(5*u+ph)+.007*np.sin(23*u+2*ph)+.006*(JJ-.5))/np.maximum(u,.15)*.6))*q; l=wd*sm(u0,u0+.35,u)*(1-sm(u1-.12,u1,u))*(.6+.8*rum(24,5+i,2))
    cr=np.maximum(cr,np.clip(1.4-np.abs(d)/np.maximum(l,1e-4),0,1)*(l>.0006))
# cerniera: una striscia di fibre strappate, e la faccia della tacca un po' più bassa
yc=y-.40-.02*np.sin(3*x); cern=sm(-.065,-.045,yc)*(1-sm(.045,.07,yc))*(np.abs(x)<.95); fib=nd.gaussian_filter1d(rng.random((N,N)),5,axis=0); fib=(fib-fib.min())/np.ptp(fib); tacca=sm(.03,.06,yc)
sega=.5+.5*np.sin((y*.97+x*.22+.15*x*x)*150+6*rum(4,31)); sega=np.where(yc>0,.5+.5*np.sin((y*.9-x*.35)*120),sega)
h=h-.28*tacca+cern*(.12+.5*(fib-.45))-.75*cr+.035*sega*(1-cern)+.10*(rum(7,8)-.5)
# colore
c=np.zeros((N,N,3)); base=np.array([118,106,91.]); scuro=np.array([74,62,50.]); k=rum(3.2,9); c[:]=base+(k[...,None]-.5)*np.array([58,50,40.]); c-=tardivo[...,None]*np.array([40,38,34.]); c*=(.86+.28*rum(70,3,2))[...,None]; c*=(.93+.1*sega)[...,None]
c=c*(1-.55*cern[...,None]*(1-fib[...,None]))+cern[...,None]*np.array([20,11,2.]); mid=np.exp(-(q/.1)**2)[...,None]; c=c*(1-.45*mid)+scuro*.45*mid
marc=sm(.6,.78,rum(4,12)+.12*(1-u))[...,None]; c=c*(1-.55*marc)+np.array([66,45,30.])*.55*marc # bruno, dove il legno marcisce
al=(sm(.48,.72,rum(5,13)+.20*(u-.6))*(.35+.65*rum(40,14,2)))[...,None]; c=c*(1-.5*al)+np.array([78,88,46.])*.5*al
mu=sm(.60,.70,rum(6,15)+.26*sm(.55,1,u)-.06)*(.55+.45*sm(.3,.7,rum(60,16,2))); mt=np.array([56,66,27.])+(rum(90,17,2)[...,None]-.5)*np.array([58,64,30.]); c=c*(1-mu[...,None])+mt*mu[...,None]; h=h+mu*(.22+.5*(rum(80,18,2)-.5))
c*=(1-.82*cr*(1-.5*mu))[...,None]
# corteccia attorno: un anello scuro largo 5-7%, staccato qua e là
bo=sm(.925,.945,r+.018*(rum(9,19)-.5)*2); st=sm(.915,.93,r+.018*(rum(9,19)-.5)*2)*(1-bo); bc=np.array([62,50,41.])*(.55+.9*rum(50,20,3))[...,None]; c=c*(1-bo[...,None])+bc*bo[...,None]; c*=(1-.7*st)[...,None]; h=h*(1-bo)+(.42+.35*rum(40,21,2))*bo-.3*st
c=np.clip(c,0,255); H=nd.gaussian_filter(h,.8); gx=(np.roll(H,-1,1)-np.roll(H,1,1)); gy=(np.roll(H,-1,0)-np.roll(H,1,0)); K=3.2; n=np.dstack([-gx*K,gy*K,np.ones_like(H)]); n/=np.linalg.norm(n,axis=2,keepdims=True)
Image.fromarray(c.astype(np.uint8)).save(sys.argv[1],quality=84,method=6); Image.fromarray((n*127.5+127.5).astype(np.uint8)).save(sys.argv[2],quality=86,method=6)
