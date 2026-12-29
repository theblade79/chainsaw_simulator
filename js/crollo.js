// Tronco a terra tagliato fra i due tronchetti: le parti si siedono.
//
// Perché cadono. Ogni metà poggia su un tronchetto solo, col baricentro verso il taglio: gira attorno a lui e il capo tagliato scende. I
// bordi alti del taglio si toccano e le due metà si puntellerebbero, ma per reggersi così servirebbe sotto ai tronchi un attrito di circa
// 1,5; il legno ne ha 0,45 e i tronchetti rotolano via con molto meno. Quindi i capi si allargano in alto di qualche centimetro e
// arrivano a terra. Da lì le parti restano ferme e si possono tagliare ancora, dove sono e inclinate come sono.
//
// Modello. Aste rigide nel piano verticale del tronco (quota y, lungo z, rotazione th attorno a x), 960 passi al secondo:
// - tronchetti: legno contro legno (molla 5e5 N/m), attrito 0,45, rotolano sul terreno con coefficiente 0,2;
// - terreno: letto di molle di Winkler sotto un cilindro, lo stesso dei pezzi che rotolano (body.js), quasi senza rimbalzo, attrito 0,55;
// - facce del taglio: spigolo contro faccia, dopo che il solco si è chiuso; un cuneo infilato in alto fa da spessore.
// Per 0,6 s dopo il taglio le ultime fibre si sfilano e frenano il movimento (stima, come negli altri tagli).
// Il rotolamento di lato non c'è: con la corteccia che affonda nel terreno un tratto così lungo resta dov'è (semplificato).
import { GRAV } from './physics.js';
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), H = 1 / 960, SOIL = 4e6, STRAPPO = 0.6;
const KW = 5e5, CW = 3900, MUW = 0.45, KF = 1.5e5, CF = 1300, MUG = 0.55, CRR = 0.2, KT = 2e5, CT = 350;
// punti d'appoggio lungo il fondo, più fitti ai capi: distanza dal capo (m)
const PASSI = [0, 0.015, 0.035, 0.06, 0.095, 0.14, 0.2, 0.3, 0.45, 0.65, 0.9, 1.2];

export class Crollo {
  // r: raggio; rs: quanto sporge il tronco sugli appoggi; cy: quota dell'asse; z: quote dei tronchetti; rt: loro raggio; mt: loro massa
  constructor({ r, rs, cy, z, rt = 0.08, mt = 11 }) {
    Object.assign(this, { r, rs, cy, rt, mt }); this.aste = []; this.rulli = z.map((v) => ({ z: v, z0: v, v: 0 })); this.t = 0; this.fermo = true; this.quiete = 0; this.ev = []; this.att = new Map(); this.sp = new Map(); this.max = 0; this.h = r < 0.12 ? H / 2 : H; // le parti leggere vogliono passi più corti
  }
  // tratti di adesso (z0, z1, m, zc), nelle coordinate del tronco dritto: ognuno parte da dove stava il tratto da cui viene
  dividi(segs) {
    const old = this.aste;
    this.aste = segs.map((s) => {
      const L = s.z1 - s.z0, p = old.find((a) => s.z0 >= a.z0 - 1e-6 && s.z1 <= a.z1 + 1e-6), a = { z0: s.z0, z1: s.z1, m: s.m, zc: s.zc, I: s.m * (L * L / 12 + this.r * this.r / 4), vy: 0, vz: 0, om: 0, th: p ? p.th : 0, y: this.cy, z: s.zc, giu: {}, N: [] };
      if (p) { const q = this.punto(p, 0, s.zc); a.y = q[0]; a.z = q[1]; a.giu = {}; }
      const P = new Set(); for (const d of PASSI) if (d < L / 2) { P.add(s.z0 + d); P.add(s.z1 - d); } else break; P.add((s.z0 + s.z1) / 2);
      a.p = [...P].sort((u, v) => u - v); a.w = a.p.map((v, i) => ((i ? v - a.p[i - 1] : 0) + (i < a.p.length - 1 ? a.p[i + 1] - v : 0)) / 2); return a;
    });
    this.att.clear(); this.t = 0; this.quiete = 0; this.fermo = false; this.max = 0;
  }
  // [y, z] del mondo del punto alto h sull'asse alla quota zl del tronco dritto
  punto(a, h, zl) { const c = Math.cos(a.th), s = Math.sin(a.th), l = zl - a.zc; return [a.y + h * c - l * s, a.z + h * s + l * c]; }
  asta(zl) { return this.aste.find((a) => zl >= a.z0 - 1e-6 && zl <= a.z1 + 1e-6) || null; }
  // cuneo o altro spessore nel solco che comincia a z1: k quota della faccia, d spessore (m)
  spessore(z1, d) { if (d) this.sp.set(z1.toFixed(4), d); else this.sp.delete(z1.toFixed(4)); }
  // attrito con aderenza: molla tangenziale che scivola oltre mu·N
  attrito(k, u, N, mu, h) { let e = (this.att.get(k) || 0) + u * h, f = -KT * e - CT * u; const M = mu * N; if (Math.abs(f) > M) { f = cl(f, -M, M); e = -(f + CT * u) / KT; e = cl(e, -M / KT, M / KT); } this.att.set(k, N > 0 ? e : 0); return f; }

  passo(h) {
    const { r, rs, rt, aste, rulli } = this, G = this.g || 1; this.t += h;
    for (const a of aste) { a.fy = -a.m * GRAV * G; a.fz = 0; a.T = 0; a.c = Math.cos(a.th); a.s = Math.sin(a.th); a.N.length = 0; }
    // forza (fy, fz) nel punto (y, z)
    const tira = (a, fy, fz, y, z) => { a.fy += fy; a.fz += fz; a.T += (y - a.y) * fz - (z - a.z) * fy; };
    const vel = (a, y, z) => [a.vy - a.om * (z - a.z), a.vz + a.om * (y - a.y)];
    // tronchetti
    rulli.forEach((R, j) => {
      let f = 0, N = 0;
      aste.forEach((a, i) => {
        const dy = rt - a.y, dz = R.z - a.z, ly = dy * a.c + dz * a.s, lz = -dy * a.s + dz * a.c, k = 'r' + i + '_' + j; if (lz < a.z0 - a.zc || lz > a.z1 - a.zc) { this.att.delete(k); return; }
        const p = ly + rt + rs; if (p <= 0) { this.att.delete(k); return; }
        // punto di contatto in cima al tronchetto, normale lungo il "su" dell'asta
        const y = rt + rt * a.c, z = R.z + rt * a.s, v = vel(a, y, z), vn = v[0] * a.c + v[1] * a.s - R.v * a.s, n = Math.max(0, KW * p - CW * vn); if (!n) return;
        const u = -v[0] * a.s + v[1] * a.c - 2 * R.v, t = this.attrito(k, u, n, MUW, h);
        tira(a, n * a.c - t * a.s, n * a.s + t * a.c, y, z); f -= t; N += n; a.N.push([lz + a.zc, n]);
      });
      // rotola: la forza in cima vale doppio, il terreno schiacciato davanti frena
      const F = 2 * f, M = CRR * (N + this.mt * GRAV), g = Math.abs(R.v) < 2e-3 && Math.abs(F) < M ? -R.v / h * 1.5 * this.mt : F - M * Math.tanh(R.v / 0.01); R.v += g / (1.5 * this.mt) * h;
    });
    // terreno
    const KS = SOIL * 4 / 3 * Math.sqrt(2 * r);
    aste.forEach((a, i) => {
      let tot = 0, mz = 0; a.vg = 0;
      for (let q = 0; q < a.p.length; q++) {
        const l = a.p[q] - a.zc, y = a.y - r * a.c - l * a.s, z = a.z - r * a.s + l * a.c, d = -y; if (d <= 0) continue;
        const v = vel(a, y, z), e = KS * d * Math.sqrt(d) * a.w[q], n = Math.max(0, e * (1 + cl(-2.5 * v[0], -0.95, 4))), t = this.attrito('g' + i + '_' + q, v[1], n, MUG, h);
        tira(a, n, t, y, z); tot += n; mz += n * a.p[q]; a.vg = Math.min(a.vg, v[0]);
      }
      if (tot > 5) {
        const zg = mz / tot, lato = zg > a.zc ? 1 : 0; a.N.push([zg, tot]);
        if (!a.giu[lato] && a.vg < -0.12) { this.ev.push(['tonfo', -a.vg, a.m, a.z + (zg - a.zc) * a.c]); } a.giu[lato] = true;
      }
    });
    // facce dei tagli: gli spigoli di una contro la faccia dell'altra
    for (let i = 0; i + 1 < aste.length; i++) {
      const A = aste[i], B = aste[i + 1]; if (B.z0 - A.z1 > 0.02) continue; const sp = this.sp.get(A.z1.toFixed(4)) || 0;
      for (const [P, Q, zp, zq, sg] of [[A, B, A.z1, B.z0, 1], [B, A, B.z0, A.z1, -1]]) for (const h1 of [r, -r]) {
        const [y, z] = this.punto(P, h1, zp), dy = y - Q.y, dz = z - Q.z, ly = dy * Q.c + dz * Q.s, lz = -dy * Q.s + dz * Q.c, k = 'f' + i + sg + h1;
        const p = sg * (lz - (zq - Q.zc)) + (h1 > 0 ? sp : 0); if (p <= 0 || p > 0.06 || Math.abs(ly) > r + 0.02) { this.att.delete(k); continue; }
        const vp = vel(P, y, z), vq = vel(Q, y, z), wy = vp[0] - vq[0], wz = vp[1] - vq[1], vn = sg * (-wy * Q.s + wz * Q.c), n = Math.max(0, KF * p + CF * vn), u = wy * Q.c + wz * Q.s, t = this.attrito(k, u, n, MUW, h);
        // su P: verso opposto alla penetrazione lungo l'asse di Q, più l'attrito lungo il suo "su"
        const fy = sg * n * Q.s + t * Q.c, fz = -sg * n * Q.c + t * Q.s; tira(P, fy, fz, y, z); tira(Q, -fy, -fz, y, z);
      }
    }
    // le ultime fibre che si sfilano
    const x = cl(this.t / STRAPPO, 0, 1), lam = this.lento ? 420 * (1 - x * x * (3 - 2 * x)) : 0, fr = 1 / (1 + lam * h); let m = 0;
    for (const a of aste) { a.vy = (a.vy + a.fy / a.m * h) * fr; a.vz = (a.vz + a.fz / a.m * h) * fr; a.om = (a.om + a.T / a.I * h) * fr; a.y += a.vy * h; a.z += a.vz * h; a.th += a.om * h; const L = (a.z1 - a.z0) / 2; m = Math.max(m, Math.hypot(a.vy, a.vz) + Math.abs(a.om) * L); }
    for (const R of rulli) { R.v *= fr; R.z += R.v * h; m = Math.max(m, Math.abs(R.v)); }
    this.max = m; this.quiete = m < 0.01 && this.t > (this.lento ? STRAPPO + 0.15 : 0.1) ? this.quiete + h : 0;
    if (this.quiete > 0.25 || this.t > 6) { this.fermo = true; for (const a of aste) a.vy = a.vz = a.om = 0; for (const R of rulli) R.v = 0; this.ev.push(['fermo']); }
  }
  // un tratto corto che si ribalta non è più un'asta: diventa un pezzo libero (main.js)
  ribaltata() { return this.aste.find((a) => Math.abs(a.th) > 0.4 && a.z1 - a.z0 < 1); }
  togli(a) { this.aste.splice(this.aste.indexOf(a), 1); this.att.clear(); }
  tick(dt) { if (this.fermo) return false; const h = this.h; this.resto = Math.min(0.1, (this.resto || 0) + dt); while (this.resto >= h && !this.fermo) { this.resto -= h; this.passo(h); } return true; }
  // assesta il tronco intero sui tronchetti prima di cominciare, così il primo istante non sobbalza
  assesta() { this.lento = false; for (let i = 0; i < 1500; i++) this.passo(this.h); for (const a of this.aste) a.vy = a.vz = a.om = 0; for (const R of this.rulli) R.v = 0; this.ev.length = 0; this.t = 0; this.quiete = 0; this.fermo = false; this.att.clear(); }
  // il tratto poggia a terra per tutta la lunghezza (nessuna flessione)
  steso(a) { return Math.abs(a.th) < 0.03 && a.y < this.r + 0.02; }
}
