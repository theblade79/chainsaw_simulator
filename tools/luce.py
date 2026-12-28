#!/usr/bin/env python3
"""Misura la luce del cielo della scena su un materiale opaco e la approssima con armoniche sferiche di secondo grado.

Disegna con three.js 106 quadratini bianchi e 106 neri, ognuno rivolto in una direzione diversa, illuminati solo dal cielo
della pagina: la differenza fra bianco e nero è la luce diffusa. Stampa i coefficienti da mettere in SKY (js/luce.js), nello
stesso ordine: costante, x, y, z, y², xy, zy, x²−z², xz.

Uso: python3 -m http.server 8000      (dalla cartella principale del repository)
     python3 tools/luce.py http://localhost:8000/index.html
Servono playwright e numpy. La pagina deve offrire window.__ren (renderer) e window.__sc (scena).
"""
import asyncio
import sys

import numpy as np
from playwright.async_api import async_playwright

JS = """async () => {
  const T = await import('three'), R = __ren, S = __sc, dirs = [];
  for (let i = 0; i < 9; i++) {
    const th = Math.PI * (i + .5) / 9, n = Math.max(4, Math.round(18 * Math.sin(th)));
    for (let j = 0; j < n; j++) { const f = 2 * Math.PI * j / n; dirs.push([Math.sin(th) * Math.cos(f), Math.cos(th), Math.sin(th) * Math.sin(f)]); }
  }
  const N = dirs.length, pos = [], nor = [], ix = [];
  dirs.forEach((d, i) => {
    const a = -1 + 2 * i / N, b = -1 + 2 * (i + 1) / N, o = 4 * i;
    pos.push(a, -1, 0, b, -1, 0, b, 1, 0, a, 1, 0); for (let k = 0; k < 4; k++) nor.push(...d); ix.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(ix);
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 10), rt = new T.WebGLRenderTarget(N, 1, { type: T.FloatType }), out = { dirs };
  cam.position.z = 1;
  for (const [k, c] of [['bianco', 0xffffff], ['nero', 0x000000]]) {
    const m = new T.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, side: T.DoubleSide });
    // la normale resta quella data anche se guarda via dalla telecamera
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
    const s = new T.Scene(), q = new T.Mesh(g, m), tm = R.toneMapping, px = new Float32Array(N * 4);
    s.environment = S.environment; s.environmentRotation.copy(S.environmentRotation); q.frustumCulled = false; s.add(q);
    R.toneMapping = T.NoToneMapping; R.setRenderTarget(rt); R.setClearColor(0, 1); R.clear(); R.render(s, cam);
    R.readRenderTargetPixels(rt, 0, 0, N, 1, px); R.setRenderTarget(null); R.toneMapping = tm; out[k] = Array.from(px);
  }
  return out;
}"""


async def main(url):
    async with async_playwright() as p:
        b = await p.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        pg = await b.new_page(viewport={"width": 300, "height": 300})
        await pg.goto(url)
        await pg.wait_for_function("document.querySelector('#loading').classList.contains('done')", timeout=120000)
        r = await pg.evaluate(f"({JS})()")
        await b.close()
    d = np.array(r["dirs"])
    white, black = (np.array(r[k]).reshape(-1, 4)[:, :3] for k in ("bianco", "nero"))
    light = white - black
    x, y, z = d.T
    basis = np.c_[np.ones(len(d)), x, y, z, y * y, x * y, z * y, x * x - z * z, x * z]
    co = np.linalg.lstsq(basis, light, rcond=None)[0]
    err = np.abs(basis @ co - light) / light.mean(0)
    print("scarto medio %.1f%%, massimo %.1f%%" % (100 * err.mean(), 100 * err.max()))
    print(np.round(co, 4).tolist())


asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8000/index.html"))
