# Rilievo della fibra strappata per le facce spaccate della legna: da una scansione vera (ambientCG Wood061, CC0) si tengono solo pendenze e altezza, senza il
# colore, che è quello della specie. R, G: pendenza lungo la fibra e di traverso; B: altezza (per scurire i solchi). fibra.py cartella_scansione uscita.webp
import sys, numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1:3]; a = src.rstrip('/').split('/')[-1]
n = np.asarray(Image.open(f'{src}/{a}_1K-JPG_NormalGL.jpg').convert('RGB'), float) / 255 * 2 - 1
d = np.asarray(Image.open(f'{src}/{a}_1K-JPG_Displacement.jpg').convert('L'), float) / 255
nz = np.maximum(n[..., 2], 0.25); sx, sy = -n[..., 0] / nz, -n[..., 1] / nz
# altezza: via le differenze larghe, che darebbero macchie ripetute; allargata fra il 2 e il 98 per cento
def blur(x, s): 
    f = np.fft.fft2(x); ky = np.fft.fftfreq(x.shape[0])[:, None]; kx = np.fft.fftfreq(x.shape[1])[None]; return np.real(np.fft.ifft2(f * np.exp(-2 * (np.pi * s) ** 2 * (kx ** 2 + ky ** 2))))
h = d - blur(d, 60); lo, hi = np.percentile(h, [2, 98]); h = np.clip((h - lo) / (hi - lo), 0, 1)
print('pendenze (scarto)', round(sx.std(), 3), round(sy.std(), 3), 'altezza media', round(h.mean(), 3))
im = np.stack([np.clip(sx * 0.5 + 0.5, 0, 1), np.clip(sy * 0.5 + 0.5, 0, 1), h], -1)
Image.fromarray((im * 255 + 0.5).astype('uint8')).save(out, quality=86, method=6)
import os; print(os.path.getsize(out) // 1024, 'KB')
