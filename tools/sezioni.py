# Sezione del legno appena tagliato, specie per specie: anelli di crescita simulati (larghezze irregolari, midollo fuori centro, contorno
# mosso), legno tardivo, pori e raggi secondo la specie, alburno e durame, zone più umide. Niente segni della motosega: quelli li mette
# lo shader, nel verso vero della barra. Colori: riflettanza del legno verde, stime da foto e tabelle
import numpy as np, cv2, sys
from scipy.ndimage import gaussian_filter as G, map_coordinates
O=sys.argv[1] if len(sys.argv)>1 else '/home/claude/legno/sez/'
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
# superficie segata e umida: nelle cavità la luce rimbalza, quindi più scura e più carica del legno piallato
L=lambda *c:.93*lin(np.array(c)/255.)**1.3
S=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# n anelli su 20 cm; tardo: quanto scurisce il legno tardivo e quanta parte dell'anello occupa; pori: legno a porosità anulare;
# raggi: raggi midollari chiari; cuore: raggio del durame (0 = non si distingue), morbido: larghezza del passaggio
SP={'abete':dict(n=62,sap=L(224,195,153),tardo=(.46,.30),tinta=(.80,.62,.42),umido=.10),
 'pino':dict(n=52,sap=L(226,199,152),cuore=.52,heart=L(213,171,128),morbido=.010,tardo=(.50,.34),tinta=(.80,.58,.38),umido=.12),
 'faggio':dict(n=58,sap=L(226,189,150),tardo=(.16,.16),tinta=(.86,.74,.62),raggi=.10,umido=.06),
 'quercia':dict(n=66,sap=L(217,192,146),cuore=.86,heart=L(194,155,111),morbido=.008,tardo=(.06,.4),tinta=(.9,.82,.7),pori=.40,raggi=.30,umido=.05),
 'castagno':dict(n=44,sap=L(219,196,155),cuore=.93,heart=L(192,155,113),morbido=.007,tardo=(.06,.4),tinta=(.9,.82,.7),pori=.42,raggi=.0,umido=.05),
 'frassino':dict(n=50,sap=L(230,210,175),cuore=.36,heart=L(216,190,150),morbido=.05,tardo=(.07,.4),tinta=(.9,.82,.68),pori=.34,raggi=.0,umido=.05),
 'ciliegio':dict(n=48,sap=L(229,194,153),cuore=.78,heart=L(205,156,119),morbido=.010,tardo=(.20,.2),tinta=(.84,.7,.56),raggi=.08,umido=.05),
 # aggiunte il 31/12: betulla chiara e uniforme, larice col durame rosso-bruno e il legno tardivo marcato, acero quasi bianco, robinia col durame giallo-verde e l'alburno sottile
 'betulla':dict(n=56,sap=L(228,200,162),tardo=(.12,.14),tinta=(.86,.73,.6),raggi=.05,umido=.08),
 'larice':dict(n=64,sap=L(228,200,150),cuore=.86,heart=L(213,167,129),morbido=.009,tardo=(.46,.34),tinta=(.80,.58,.40),umido=.07),
 'acero':dict(n=52,sap=L(233,212,178),tardo=(.13,.13),tinta=(.86,.76,.64),raggi=.10,umido=.07),
 'robinia':dict(n=40,sap=L(230,214,173),cuore=.92,heart=L(192,168,124),morbido=.007,tardo=(.07,.4),tinta=(.9,.82,.68),pori=.42,raggi=.05,umido=.04),
 'platano':dict(n=54,sap=L(225,189,153),cuore=.62,heart=L(212,170,135),morbido=.09,tardo=(.14,.16),tinta=(.86,.74,.62),raggi=.26,umido=.05)}
def rumore(shape,s,rng,wrap=False):
    n=G(rng.standard_normal(shape),s,mode='wrap' if wrap else 'reflect'); return n/n.std()
def sezione(nome,N=2048,seed=1):
    p=SP[nome]; rng=np.random.default_rng(seed); y,x=(np.mgrid[0:N,0:N]+.5)/N*2-1; r=np.hypot(x,y); a=rng.random()*6.283; c=rng.uniform(.05,.11); k=np.clip(1-r,0,1)
    u=x-c*np.cos(a)*k; v=y-c*np.sin(a)*k; q=np.hypot(u,v); th=np.arctan2(v,u)
    d=sum(rng.normal()*.02/j**.6*np.cos(j*th+rng.random()*6.283+rng.normal()*1.2*q)*np.clip(q,0,1)**.8*np.clip(1.0-q,0,1)**.35 for j in range(2,9)) # onde larghe: al bordo gli anelli seguono il contorno
    # increspatura minuta degli anelli, coerente da un anello all'altro: rumore in coordinate polari
    T=rumore((256,1024),(9,7),rng,True)*.0032+rumore((256,1024),(5,2.6),rng,True)*.0011; w=map_coordinates(T,[np.clip(q,0,1.4)*180,(th/6.283185+.5)*1024],order=1,mode='grid-wrap'); q=q*(1+d)+w*np.clip(q*1.5,0,1)
    n=p['n']; e=np.zeros(n+30)
    for i in range(1,len(e)): e[i]=.72*e[i-1]+rng.normal()*.30
    W=np.exp(e)*np.interp(np.arange(len(e))/n,[0,.12,.45,1,1.6],[1.0,1.35,1.05,.72,.6]); R=np.r_[0,np.cumsum(W)]; R/=R[n]
    i=np.clip(np.searchsorted(R,q,side='right')-1,0,len(W)-1); f=(q-R[i])/(R[i+1]-R[i]); D=rng.uniform(.6,1.35,len(W)); lw=np.clip(rng.normal(p['tardo'][1],.07,len(W)),.08,.6)
    mm=200./(N/2) # mm per punto con un tronco da 40 cm
    late=S(0,1,(f-(1-lw[i]-.28))/(lw[i]*.55+.28))*(1-S(.965,1.,f)); s=p['tardo'][0]*D[i]*late*S(.0,.05,q)
    base=np.ones((N,N,3))*p['sap']
    if p.get('cuore'):
        h=p['cuore']; T=rumore((64,1024),(9,34),rng,True); bo=h*(1+.028*map_coordinates(T,[np.clip(q,0,1.4)*20,(th/6.283185+.5)*1024],order=1,mode='grid-wrap')+.018*np.sin(2*th+1)+.012*np.sin(5*th)); m=S(-1,1,(bo-q)/p['morbido'])[...,None]; base=base*(1-m)+p['heart']*m
    col=base*(1-s[...,None]*(1-np.array(p['tinta']))/(1-np.mean(p['tinta']))*1.0)
    if p.get('pori'):
        z=(1-S(.16,.42,f))*S(.0,.03,f); g=G(rng.standard_normal((N,N)),.75); g/=g.std(); po=S(.35,1.1,g)*z; col*=(1-p['pori']*(.30*z+po*.95))[...,None]*np.array([1,.98,.94])
    if p.get('raggi'):
        K=6000; t=(th/6.283185+.5)*K; ray=np.zeros((400,K),np.float32)
        for _ in range(int(5200 if nome!='quercia' else 2600)):
            j=rng.integers(0,K); q0=rng.uniform(.03,1); l=rng.uniform(.03,.35 if nome=='quercia' else .10); ray[int(q0*380):int(min(1.04,q0+l)*380)+1,j]=rng.uniform(.4,1)
        ray=cv2.GaussianBlur(ray,(0,0),sigmaX=1.1,sigmaY=1.5); ray/=ray.max(); y0=map_coordinates(ray,[np.clip(q,0,1.04)*380,t],order=1,mode='grid-wrap'); y0*=S(.02,.25,q); col*=(1+p['raggi']*(y0-y0.mean()))[...,None]*np.ones(3)
    # legno verde: chiazze umide più scure e cariche, soprattutto nell'alburno
    bl=rumore((N,N),N*.035,rng)*.55+rumore((N,N),N*.012,rng)*.45; um=S(.2,1.3,bl)*p['umido']*(.4+.6*S(.45,.8,q)); col*=(1-um[...,None]*np.array([.8,1.0,1.35])); col*=(1+.022*rumore((N,N),N*.05,rng))[...,None]
    pith=np.exp(-(q/(.010*rng.uniform(.8,1.3)))**2)[...,None]; col=col*(1-pith)+p['sap']*np.array([.42,.33,.24])*pith
    return col
if __name__=='__main__':
    import os; os.makedirs(O,exist_ok=True); solo=sys.argv[2].split(',') if len(sys.argv)>2 else SP
    for k,n in enumerate(SP):
        if n not in solo: continue
        c=sezione(n,seed=11+k); c=cv2.resize(c.astype(np.float32),(1024,1024),interpolation=cv2.INTER_AREA); m=c[256:768,256:768].reshape(-1,3).mean(0); cv2.imwrite(f'{O}{n}_sez.jpg',(np.clip(srgb(c),0,1)*255+.5).astype(np.uint8)[...,::-1],[1,90]); print(n,'media lineare al centro',m.round(3),os.path.getsize(f'{O}{n}_sez.jpg')//1024,'kB')
