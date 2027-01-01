# Terra smossa del solco (Poly Haven brown_mud_03, CC0): colore, e una seconda immagine con la normale (x, y) e la quota. terra_smossa.py CARTELLA_CON_I_TRE_FILE_1k CARTELLA_USCITA
import sys, numpy as np
from PIL import Image
S,U=sys.argv[1:3]; N=768; a=lambda m,k:Image.open(f'{S}/brown_mud_03_{m}_1k.jpg').convert(k).resize((N,N),Image.LANCZOS)
d,n,h=a('diff','RGB'),np.asarray(a('nor_gl','RGB')),np.asarray(a('disp','L')).astype(float); lo,hi=np.percentile(h,[1,99]); h=np.clip((h-lo)/(hi-lo),0,1)*255
d.save(f'{U}/terra_smossa_col.webp',quality=82,method=6); Image.fromarray(np.dstack([n[...,0],n[...,1],h.astype(np.uint8)])).save(f'{U}/terra_smossa_nq.webp',quality=86,method=6)
