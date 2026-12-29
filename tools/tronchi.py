# Materiali per il carattere dei tronchi, da scansioni vere CC0 (Poly Haven, ambientCG): nodi con callo e resina, legno senza corteccia,
# muschio, licheni. Uso: python3 tronchi.py cartella_sorgenti cartella_tex
# - nodi.webp: 4 x 4 ritagli. RGB = colore rispetto alla corteccia attorno, 0,5 + log2(rapporto)/6; A = altezza, 0,5 + 1,25 · h/semilato
# - legno_nudo.webp, muschio.webp: colore e, in A, altezza rispetto al lato della piastrella (0,5 + h/lato · K)
# - macchie.webp: tre forme di lichene (dischi, foglietti, croste), solo dove ci sono
import sys, numpy as np
from PIL import Image
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
S, T = sys.argv[1] + '/', sys.argv[2] + '/'
lin = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
srgb = lambda a: np.where(a <= .0031308, a * 12.92, 1.055 * np.clip(a, 0, None) ** (1 / 2.4) - .055)
ap = lambda f: np.asarray(Image.open(S + f)).astype(np.float32)
def carica(k):
    d = lin(np.asarray(Image.open(S + k + '_diff.jpg').convert('RGB')).astype(np.float32) / 255); n = np.asarray(Image.open(S + k + '_nor.jpg').convert('RGB')).astype(np.float32) / 127.5 - 1; h = ap(k + '_disp.jpg'); h = h if h.ndim == 2 else h[..., 0]; return d, n, h / 255
# altezza in pixel: la mappa di rilievo non ha unità, la scala si trova dalle pendenze della mappa delle normali
def scala(n, h):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; nz = np.clip(n[..., 2], .2, 1); sx, sy = -n[..., 0] / nz, n[..., 1] / nz
    s = slice(None, None, 3); a, b = nd.gaussian_filter(gx, 2)[s, s], nd.gaussian_filter(sx, 2)[s, s]; c, e = nd.gaussian_filter(gy, 2)[s, s], nd.gaussian_filter(sy, 2)[s, s]; return float(((a * b).sum() + (c * e).sum()) / ((a * a).sum() + (c * c).sum()))
NODI = [('knotted_pine_bark', 484, 92, 58, .36), ('knotted_pine_bark', 660, 108, 48, .5), ('knotted_pine_bark', 425, 384, 58, .37), ('knotted_pine_bark', 636, 503, 58, .42),
        ('knotted_pine_bark', 944, 603, 46, .4), ('knotted_pine_bark', 65, 300, 50, .42), ('knotted_pine_bark', 140, 845, 46, .4), ('bark_brown_01', 793, 249, 68, .34),
        ('bark_brown_01', 866, 446, 60, .3), ('bark_brown_01', 629, 414, 62, .36), ('bark_brown_01', 63, 268, 80, .34), ('bark_brown_02', 638, 562, 62, .32),
        ('bark_brown_02', 99, 717, 64, .3), ('bark_brown_02', 503, 249, 56, .36), ('chinese_cedar_bark', 63, 645, 56, .33), ('chinese_cedar_bark', 787, 366, 62, .36)]
C = 256; At = np.zeros((4 * C, 4 * C, 4), np.float32); At[...] = .5; cache = {}
for i, (k, x, y, r, rs) in enumerate(NODI):
    if k not in cache: cache.clear(); d, n, h = carica(k); cache[k] = (d, n, h, scala(n, h))
    d, n, h, kh = cache[k]; W = d.shape[0]; f = W / 1000; ii = (np.arange(int(2 * r * f)) + int((y - r) * f)) % W; jj = (np.arange(int(2 * r * f)) + int((x - r) * f)) % W
    c, z = d[np.ix_(ii, jj)], h[np.ix_(ii, jj)] * kh / (r * f)   # altezza in semilati
    m = c.shape[0]; q = (np.arange(m) + .5) / m * 2 - 1; X, Y = np.meshgrid(q, q); R = np.hypot(X, Y); ring = (R > .82) & (R < 1.05)
    lg = np.log2(np.clip(c, 1e-4, 1) / np.exp(np.log(np.clip(c[ring], 1e-4, 1)).mean(0)))
    # piano medio del bordo a zero, sfumatura verso il neutro
    A = np.c_[X[ring], Y[ring], np.ones(ring.sum())]; co = np.linalg.lstsq(A, z[ring], rcond=None)[0]; z = z - (co[0] * X + co[1] * Y + co[2]); w = np.clip((1.0 - R) / .28, 0, 1); w = w * w * (3 - 2 * w)
    o = np.dstack([.5 + lg * w[..., None] / 6, .5 + 1.25 * z * w]); o = np.dstack([np.asarray(Image.fromarray(o[..., q2].astype(np.float32)).resize((C, C), Image.LANCZOS)) for q2 in range(4)]); a, b = i // 4, i % 4; At[a * C:(a + 1) * C, b * C:(b + 1) * C] = o
    print(i, k, 'altezza', round(float(z.min() * r), 1), round(float(z.max() * r), 1), 'millesimi di lato; log', np.round([lg.min(), lg.max()], 1))
Image.fromarray((np.clip(At, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(T + 'nodi.webp', quality=88, alpha_quality=92, method=6)
def piastrella(c, z, K, out, N, q=86):
    z = z - nd.gaussian_filter(z, z.shape[0] / 12, mode='wrap'); o = np.dstack([np.clip(srgb(c), 0, 1), np.clip(.5 + z * K, 0, 1)]); im = Image.fromarray((o * 255 + .5).astype(np.uint8), 'RGBA').resize((N, N), Image.LANCZOS); im.save(T + out, quality=q, alpha_quality=88, method=6); print(out, 'altezza/lato', round(float(z.min()), 4), round(float(z.max()), 4), 'colore medio', np.round(c.mean((0, 1)), 3))
d, n, h = carica('rough_wood'); kh = scala(n, h); piastrella(d, h * kh / d.shape[0], 14, 'legno_nudo.webp', 1024)
M = 'z_Moss003/Moss003_1K-JPG_'; d = lin(np.asarray(Image.open(S + M + 'Color.jpg').convert('RGB')).astype(np.float32) / 255); n = np.asarray(Image.open(S + M + 'NormalGL.jpg').convert('RGB')).astype(np.float32) / 127.5 - 1; h = ap(M + 'Displacement.jpg'); h = (h if h.ndim == 2 else h[..., 0]) / 255; piastrella(d, h * scala(n, h) / d.shape[0], 14, 'muschio.webp', 512, 84)
# Licheni: si prendono le macchie vere di due cortecce (dischi crostosi e foglietti) e si spargono su una piastrella di 0,9 m, ognuna col suo
# rango: alzando la soglia ne restano sempre meno. R = dischi, G = foglietti, B = disegno interno
def macchie(k, mm, lo, hi, sat, amin):
    im = Image.open(S + k + '_diff.jpg').convert('RGB'); N = im.width // 2; im = im.resize((N, im.height // 2), Image.LANCZOS); c = lin(np.asarray(im).astype(np.float32) / 255); L = c @ np.array([.3, .55, .15]); b = nd.median_filter(L[::4, ::4], 41, mode='wrap'); b = np.kron(b, np.ones((4, 4)))[:c.shape[0], :N]; b = nd.gaussian_filter(b, 9, mode='wrap'); s = c[..., 2] / np.maximum(c[..., 0], 1e-4)
    m = np.clip((L / np.maximum(b, 1e-4) - lo) / (hi - lo), 0, 1) * np.clip((s - sat) / .12, 0, 1); m = nd.gaussian_filter(m, .8); lab, n = nd.label(nd.binary_closing(m > .42, iterations=2)); out = []
    for i, sl in enumerate(nd.find_objects(lab)):
        if sl is None: continue
        q = (lab[sl] == i + 1); area = q.sum() * (mm / N) ** 2; h, w = q.shape
        if area < amin or min(sl[0].start, sl[1].start) < 2 or sl[1].stop > N - 2 or sl[0].stop > c.shape[0] - 2 or max(h, w) * mm / N > 130: continue
        q = nd.binary_fill_holes(q) if area < 900 else q; g = L[sl] / max(L[sl][q].mean(), 1e-4); out.append((area, np.pad(nd.gaussian_filter(q.astype(np.float32), .6), 6), np.pad(np.clip(g / 2, 0, 1), 6, constant_values=.5), mm / N))
    print(k, 'macchie', len(out), 'area media', round(float(np.mean([o[0] for o in out]))), 'mm²'); return out
def sparge(L, N, mm, n, sc, seme):
    R = np.random.default_rng(seme); M, D = np.zeros((N, N), np.float32), np.full((N, N), .5, np.float32); p = np.array([o[0] for o in L]) ** .35; p /= p.sum()
    for i in range(n):
        a, q, g, px = L[R.choice(len(L), p=p)]; z = px / (mm / N) * R.uniform(*sc); ang = R.uniform(0, 360); f = lambda v, cv: nd.rotate(nd.zoom(v, z, order=1), ang, order=1, cval=cv, reshape=True); q, g = np.clip(f(q, 0), 0, 1), f(g, .5); h, w = q.shape
        if h >= N or w >= N or h < 3 or w < 3: continue
        ii, jj = (np.arange(h) + R.integers(N)) % N, (np.arange(w) + R.integers(N)) % N; v = q * (1 - .85 * (i + .5) / n); o = M[np.ix_(ii, jj)]; k = v > o; M[np.ix_(ii, jj)] = np.where(k, v, o); D[np.ix_(ii, jj)] = np.where(k & (q > .3), g, D[np.ix_(ii, jj)])
    return M, D
N = 1024; a, da = sparge(macchie('chinese_hackberry_bark', 1800, 1.35, 2.0, .5, 60), N, 900, 420, (.45, 1.15), 5); b, db = sparge(macchie('knotted_pine_bark', 1700, 1.6, 2.8, .68, 40), N, 900, 520, (.5, 1.2), 9)
print('quota coperta', [round(float((x > .15).mean()), 2) for x in (a, b)]); d = np.where(b > a, db, da); Image.fromarray((np.dstack([a, b, d]) * 255 + .5).astype(np.uint8)).save(T + 'macchie.webp', quality=88, method=6)
