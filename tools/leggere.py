# Cortecce leggere per le piante attorno: ~550 punti per metro, colore (con dentro un po' d'ombra delle fessure) e rilievo. Quelle intere si scaricano solo per la pianta che si taglia e per la più vicina
import cv2,numpy as np,os,sys
T=sys.argv[1] if len(sys.argv)>1 else '/home/claude/taglio/public/tex/'; O=sys.argv[2] if len(sys.argv)>2 else T
M={'abete':(.32,.32),'faggio':(.35,.35),'quercia':(1.,2.),'pino':(1.,2.),'castagno':(1.,1.),'frassino':(1.,1.),'ciliegio':(1.,1.6),'platano':(1.1,2.2),'betulla':(.8,.67),'larice':(.715,.521),'acero':(.48,1.191),'robinia':(.738,.718)}
P=lambda m:int(2**np.clip(np.round(np.log2(m*600)),8,10)); tot=0
for n,(w,h) in M.items():
    if not os.path.exists(T+n+'_col.jpg'): print('manca',n); continue
    W,H=P(w),P(h); c=cv2.imread(T+n+'_col.jpg').astype(np.float32)/255; a=cv2.imread(T+n+'_ao.jpg',0).astype(np.float32)/255; a=cv2.resize(a,(c.shape[1],c.shape[0]),interpolation=cv2.INTER_AREA if a.shape[1]>c.shape[1] else cv2.INTER_LINEAR); lin=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)*(a/max(.2,np.percentile(a,96)))[...,None].clip(0,1)**.55
    q=cv2.resize(lin.astype(np.float32),(W,H),interpolation=cv2.INTER_AREA); q=np.where(q<=.0031308,q*12.92,1.055*np.clip(q,1e-9,None)**(1/2.4)-.055); cv2.imwrite(O+n+'_lc.webp',(np.clip(q,0,1)*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,80])
    m=cv2.imread(T+n+'_nor.jpg').astype(np.float32)/127.5-1; q=cv2.resize(m,(W,H),interpolation=cv2.INTER_AREA); q/=np.linalg.norm(q,axis=2,keepdims=True)+1e-6; cv2.imwrite(O+n+'_ln.webp',((q+1)*127.5+.5).clip(0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,78])
    k=[os.path.getsize(O+n+s)//1024 for s in('_lc.webp','_ln.webp')]; tot+=sum(k); print(n,(W,H),k,'KB')
print('in tutto',tot,'KB')
