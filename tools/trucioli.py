import numpy as np,sys
from PIL import Image
N=1024;b=open('/tmp/tr.bin','rb').read();f=np.frombuffer(b[:N*N*20],np.float32);C=f[:N*N*3].reshape(N,N,3).copy();X=f[N*N*3:N*N*4].reshape(N,N);Y=f[N*N*4:].reshape(N,N);R=np.frombuffer(b[N*N*20:],np.uint8).reshape(N,N)
# stessa media della piastrella di prima (colore della segatura della foto): la taratura della resa resta valida
C*=np.array([.55506,.42791,.27640])/C.mean((0,1)); C=C.clip(0,1); print(C.mean((0,1)),C.std((0,1)))
s=np.where(C<=.0031308,C*12.92,1.055*C**(1/2.4)-.055)
D='/home/claude/taglio/public/tex/'
Image.fromarray((s*255+.5).astype('uint8')).save(D+'trucioli_col.jpg',quality=86)
Image.fromarray((np.stack([X*.8,Y*.8,np.sqrt(np.clip(1-(X*.8)**2-(Y*.8)**2,.05,1))],2)*127.5+127.5).clip(0,255).astype('uint8')).save(D+'trucioli_nor.jpg',quality=82)
h=np.bincount(R.ravel(),minlength=256).cumsum()/N**2; R=np.round(h[R]*250).astype('uint8') # rango -> frazione coperta
Image.fromarray(R).save(D+'trucioli_rango.png')
Image.fromarray((s*255+.5).astype('uint8')[:512,:512]).resize((1024,1024),3).save('/home/claude/shots5/q.png')
