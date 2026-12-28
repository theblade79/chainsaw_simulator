#!/usr/bin/env python3
"""Da dove arriva la luce del cielo della scena: irradianza sul terreno in funzione della pendenza della direzione.

Ogni direzione (x, y, z) con y > 0 diventa il punto (x/y, z/y): lì un tronco, una gamba o un palo proiettano una striscia. La
luce che cade sul terreno, in quel piano, si approssima con poche campane di Gauss tonde: così la parte coperta da una striscia
si calcola con quattro erf. Stampa peso, centro e larghezza delle campane da mettere in SKY_LOBI (js/ombra.js).

Uso: python3 tools/cielo.py [tex/luce_rgbe.png]
"""
import sys
import numpy as np
from PIL import Image

ROT = 2.35  # sky.rotation.y in js/main.js
im = np.asarray(Image.open(sys.argv[1] if len(sys.argv) > 1 else 'tex/luce_rgbe.png').convert('RGB')).astype(float)
H, W = im.shape[0], im.shape[1] // 2
L = (im[:, :W] * np.exp2(im[:, W:, 0] - 128)[..., None] / 255) @ np.array([.2126, .7152, .0722])
th = ((np.arange(H) + .5) / H * np.pi)[:, None]
ph = ((np.arange(W) + .5) / W - .5)[None] * 2 * np.pi
up = (th[:, 0] < np.radians(89))
x, y, z = np.sin(th) * np.cos(ph), np.cos(th) * np.ones_like(ph), np.sin(th) * np.sin(ph)
X, Z = x * np.cos(ROT) + z * np.sin(ROT), -x * np.sin(ROT) + z * np.cos(ROT)
w = (L * y * np.sin(th))[up].ravel()
w /= w.sum()
S = np.c_[(X / y)[up].ravel(), (Z / y)[up].ravel()]
print('direzione media', (w[:, None] * np.c_[X[up].ravel(), y[up].ravel(), Z[up].ravel()]).sum(0).round(3))
K = int(sys.argv[2]) if len(sys.argv) > 2 else 3
a, m, s = np.ones(K) / K, np.zeros((K, 2)), np.geomspace(.2, 1.4, K)
m[:, 0] = np.linspace(-.1, .1, K)
for _ in range(600):
    d2 = ((S[:, None] - m[None]) ** 2).sum(-1)
    r = a / (2 * np.pi * s ** 2) * np.exp(-d2 / (2 * s ** 2)) + 1e-300
    g = r / r.sum(1, keepdims=True) * w[:, None]
    n = g.sum(0)
    a, m = n / n.sum(), (g[..., None] * S[:, None]).sum(0) / n[:, None]
    s = np.sqrt((g * ((S[:, None] - m[None]) ** 2).sum(-1)).sum(0) / n / 2)
for k in range(K): print('peso %.3f centro (%.3f, %.3f) larghezza %.3f' % (a[k], *m[k], s[k]))
np.savez('/tmp/lobi.npz', a=a, m=m, s=s)
# verifica: parte coperta da un cilindro lungo di raggio r all'altezza h, nelle due direzioni
from math import erf
P = lambda t: .5 * (1 + erf(t / 2 ** .5))
for r, h in ((.15, .7686), (.15, .27), (.04, .5), (.16, 1.1)):
    for ax in (0, 1):
        t = np.tan(np.arcsin(r / h)); o = 1 - ax
        for d in (0, .3):
            q = S[:, o] + d / h; vero = w[np.abs(q) < t].sum(); st = sum(a[k] * (P((t - d / h - m[k, o]) / s[k]) - P((-t - d / h - m[k, o]) / s[k])) for k in range(K))
            print('cilindro r %.2f h %.2f lungo %s a %.1f m: coperta vera %.3f stimata %.3f' % (r, h, 'xz'[ax], d, vero, st))
