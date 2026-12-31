# contorni dei sei rametti d'abete (tex/rametti.webp) per rami3d.js
import subprocess,json; from PIL import Image; import numpy as np
im=Image.open('/home/claude/taglio/public/tex/rametti.webp').convert('RGBA'); W,H=im.size; np.array(im)[::-1].copy().tofile('/home/claude/w17/sag/r.bin'); print(W,H)
open('/home/claude/w17/sag/s.mjs','w').write("""import {sagoma} from '/home/claude/proto/src/forma.js'; import fs from 'fs'; const A=new Uint8Array(fs.readFileSync('/home/claude/w17/sag/r.bin')),W=%d,H=%d;
for(const N of [4,5,6,8]){let t=0;const o=[];for(let v=0;v<6;v++){const x0=(v%%3)*W/3|0,y0=(v>2?0:1)*H/2|0,S=sagoma(A,W,[x0,y0,W/3|0,H/2|0],N);let ar=0,fuori=0;for(let k=0;k<N;k++)ar+=(S[k][1]-S[k][0]+S[k+1][1]-S[k+1][0])/2*(S[k+1][2]-S[k][2]);
 for(let y=0;y<H/2;y++)for(let x=0;x<W/3;x++)if(A[((y0+y)*W+x0+x)*4+3]>102){const f=((y+.5)/(H/2)-S[0][2])/(S[1][2]-S[0][2]),k=Math.max(0,Math.min(N-1,Math.floor(f))),u=f-k,l=S[k][0]*(1-u)+S[k+1][0]*u,r=S[k][1]*(1-u)+S[k+1][1]*u,X=(x+.5)/(W/3);if(X<l-1e-3||X>r+1e-3)fuori++}
 t+=ar;o.push(S.map(r=>r.map(x=>+x.toFixed(3))));console.log(N,v,ar.toFixed(3),'fuori',fuori)}if(N===6)fs.writeFileSync('/home/claude/w17/sag/sag.json',JSON.stringify(o));console.log('media',(t/6).toFixed(3))}"""%(W,H))
print(subprocess.run(['node','/home/claude/w17/sag/s.mjs'],capture_output=True,text=True))
