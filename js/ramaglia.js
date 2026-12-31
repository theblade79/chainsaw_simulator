// Ramaglia: i rami tagliati, da quando cadono a quando stanno a terra. Solo numeri, niente disegno. Sistema del terreno: x di traverso al fusto, y in alto, z lungo il fusto.
//
// Quelli fermi dormono e fanno uno strato su cui si posano gli altri. Si svegliano quando qualcosa li tocca: una gamba, la barra, il corpo della motosega, il fusto che rotola.
// Le gambe e la motosega li spostano; la catena in moto li trascina nel suo verso e, se non possono scappare, li taglia in due. Lo scarpone ci passa sopra: il ramo si schiaccia a terra
// e chi cammina sta più in alto di quanto è grosso; per scavalcare quelli sollevati alza di più il piede.
const G = 9.81, cl = (v, a, b) => Math.max(a, Math.min(b, v)), cella = (x, z) => Math.round(x * 4) * 4096 + Math.round(z * 4), PUNTI = [0, 0.22, 0.45, 0.7, 0.98];
// raggio del ramo (m) alla distanza q dall'attacco: si assottiglia fino al 30%
const grosso = (c, q) => c.r * (1 - 0.7 * cl((c.s0 + q) / c.L0, 0, 1));

// Punti più vicini fra il segmento a + u s (0-1) e c + w t: restituisce [s, t, distanza]
const R3 = [0, 0, 0]; export function accosta(a, u, c, w) {
  const rx = a[0] - c[0], ry = a[1] - c[1], rz = a[2] - c[2], A = u[0] * u[0] + u[1] * u[1] + u[2] * u[2], E = w[0] * w[0] + w[1] * w[1] + w[2] * w[2], f = w[0] * rx + w[1] * ry + w[2] * rz, k = u[0] * rx + u[1] * ry + u[2] * rz; let s = 0, t = 0;
  if (E < 1e-9) s = cl(-k / A, 0, 1); else { const b = u[0] * w[0] + u[1] * w[1] + u[2] * w[2], d = A * E - b * b; s = d > 1e-9 ? cl((b * f - k * E) / d, 0, 1) : 0; t = (b * s + f) / E; if (t < 0) { t = 0; s = cl(-k / A, 0, 1); } else if (t > 1) { t = 1; s = cl((b - k) / A, 0, 1); } }
  R3[0] = s; R3[1] = t; R3[2] = Math.hypot(rx + u[0] * s - w[0] * t, ry + u[1] * s - w[1] * t, rz + u[2] * s - w[2] * t); return R3;
}

// Un ramo che cade: asta con due punti che pesano quanto serve per avere baricentro e inerzia giusti (k²: asta rastremata coi rametti, ~L²/13). I rametti lo tengono sollevato da terra e lo
// frenano nell'aria
export class Caduta {
  // a: attacco, D: direzione, L, r, m, lc: baricentro dall'attacco, fr: coi rametti, v0: velocità dell'attacco, w0: giro iniziale [vx, vy, vz] della punta
  constructor(a, D, L, r, m, lc, fr, v0 = [0, 0, 0], w0 = [0, 0, 0]) { this.L = this.L0 = L; this.s0 = 0; this.r = r; this.m = m; this.fr = fr; this.misure(L, lc); const k = this.k; this.p = [a.map((v, i) => v + D[i] * (lc - k)), a.map((v, i) => v + D[i] * (lc + k))]; this.v = [v0.slice(), v0.map((v, i) => v + w0[i])]; this.t = 0; this.fermo = 0; this.dorme = false; this.colpo = 0; this.tg = 0; this.tq = 0; }
  misure(L, lc) { this.L = L; this.lc = lc; this.k = Math.max(0.03, Math.min(L * 0.277, lc * 0.98)); }
  dir() { const [a, b] = this.p, x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }
  base() { const D = this.dir(), k = this.lc - this.k; return this.p[0].map((v, i) => v - D[i] * k); }
  // spinge il punto a distanza q dall'attacco di uno spostamento d, dividendolo fra le due masse
  sposta(q, d) { const f = cl((q - this.lc + this.k) / (2 * this.k), -0.8, 1.8), a = 1 - f, w = 1 / (a * a + f * f); for (let i = 0; i < 3; i++) { this.p[0][i] += d[i] * a * w; this.p[1][i] += d[i] * f * w; } }
  vel(q) { const f = (q - this.lc + this.k) / (2 * this.k); return [0, 1, 2].map((i) => this.v[0][i] + (this.v[1][i] - this.v[0][i]) * f); }

  // env: { terra(x, z) quota di quello che c'è sotto, fusto: [{ x, z0, z1, y0, y1, r0, r1 }], corpi: [{ a, u, r, k }] (capsula da a ad a + u; k: 'gamba', 'piede', 'sega' o 'barra'), sega }
  passo(dt, env) {
    const [a, b] = this.p, [va, vb] = this.v, o = [a.slice(), b.slice()], air = this.fr ? 1.1 : 0.15; this.t += dt;
    for (const v of this.v) { v[1] -= G * dt; const s = Math.hypot(v[0], v[1], v[2]), k = 1 / (1 + air * s * dt * (this.fr ? 0.55 : 0.05)); for (let i = 0; i < 3; i++) v[i] *= k; }
    for (let i = 0; i < 3; i++) { a[i] += va[i] * dt; b[i] += vb[i] * dt; }
    let toc = 0, spinto = 0; this.sega = null; for (let it = 0; it < 4; it++) {
      const D = this.dir(), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e = (l - 2 * this.k) / 2; for (let i = 0; i < 3; i++) { a[i] += D[i] * e; b[i] -= D[i] * e; }
      let B = this.base(); for (const f of PUNTI) {
        const q = f * this.L, x = B[0] + D[0] * q, y = B[1] + D[1] * q, z = B[2] + D[2] * q, r = grosso(this, q), alto = r + (this.fr && f > 0.2 ? 0.05 + 0.05 * Math.sin(3.14 * f) : 0);
        const p = env.terra(x, z) + alto - y; if (p > 0) { this.sposta(q, [0, p * (this.fr && f > 0.2 ? 0.5 : 1), 0]); toc = 1; }
        // contro il fusto: di lato, come su un tubo
        for (const T of env.fusto) { if (z < T.z0 || z > T.z1) continue; const k = (z - T.z0) / (T.z1 - T.z0), yT = T.y0 + (T.y1 - T.y0) * k, R = T.r0 + (T.r1 - T.r0) * k + r + 0.003, dx = x - T.x, dy = y - yT, d = Math.hypot(dx, dy); if (d < R) { const u = d > 1e-4 ? 1 / d : 0; this.sposta(q, [(u ? dx * u : 1) * (R - d), (u ? dy * u : 0) * (R - d), 0]); toc = 1; } }
      }
      if (env.corpi.length) { B = this.base(); const U = this.dir().map((v) => v * this.L); for (const c of env.corpi) {
        const [s, t, d] = accosta(B, U, c.a, c.u), q = s * this.L, r = grosso(this, q), R = c.r + r; if (d >= R) continue; const w = Math.min(0.45 * dt, R - d) / (d || 1), nx = B[0] + U[0] * s - c.a[0] - c.u[0] * t, ny = B[1] + U[1] * s - c.a[1] - c.u[1] * t, nz = B[2] + U[2] * s - c.a[2] - c.u[2] * t;
        if (c.k === 'piede') { const giu = B[1] + U[1] * s + r - (c.a[1] + c.u[1] * t - c.r) - 0.012; if (giu > 0 && ny > -0.6 * d) this.sposta(q, [0, -Math.min(0.02, giu), 0]); toc = 1; continue; } // sotto la suola si schiaccia
        this.sposta(q, [nx * w, ny * w * (c.k === 'gamba' ? 0.25 : 1), nz * w]); toc = 1; spinto = c.k === 'gamba' ? 0.9 : 1.6; if (c.k === 'barra') this.sega = { q, r, n: [nx / (d || 1), ny / (d || 1), nz / (d || 1)], t };
      } }
    }
    for (const [p, q, v] of [[a, o[0], va], [b, o[1], vb]]) { const y0 = v[1]; for (let i = 0; i < 3; i++) v[i] = cl((p[i] - q[i]) / dt, -14, 14); if (spinto) { const s = Math.hypot(v[0], v[2]); if (s > spinto) { v[0] *= spinto / s; v[2] *= spinto / s; } } if (toc) { const fr = Math.max(0, 1 - 7 * dt); v[0] *= fr; v[2] *= fr; if (v[1] > 0) v[1] *= 0.25; if (y0 < -1.2 && v[1] > y0 * 0.4) this.colpo = Math.max(this.colpo, -y0); } }
    this.toc = toc; const V = Math.max(Math.hypot(...va), Math.hypot(...vb)); this.fermo = V < 0.12 && toc ? this.fermo + dt : 0; if (this.fermo > 0.25 || this.t > 6) this.dorme = true;
  }
}

export class Ramaglia {
  constructor() { this.posti = 48; this.vivi = []; this.giu = []; this.c = new Map(); this.ord = 0; this.ev = []; this.Fc = 0; }
  get tutti() { return this.vivi.concat(this.giu); }
  aggiungi(c) { this.vivi.push(c); }
  // strato di rami già a terra: chi cade dopo ci si posa sopra. Celle di 25 cm
  h(x, z) { const q = this.c.get(cella(x, z)); return q ? Math.min(0.38, q) : 0; }
  posa(c) {
    const B = c.B = c.base(), D = c.D = c.dir(), L = c.L, S = c.celle = []; for (let q = 0; q < L; q += 0.2) { const k = cella(B[0] + D[0] * q, B[2] + D[2] * q), v = c.fr && c.s0 + q > 0.2 * c.L0 ? 0.028 : c.r; S.push(k, v); this.c.set(k, (this.c.get(k) || 0) + v); }
    const E = B.map((v, i) => v + D[i] * L); c.q0 = [Math.min(B[0], E[0]), Math.max(B[0], E[0]), Math.max(B[1], E[1]), Math.min(B[2], E[2]), Math.max(B[2], E[2])]; c.ord = ++this.ord; this.giu.push(c);
  }
  sveglia(c) {
    const i = this.giu.indexOf(c); if (i < 0) return; this.giu.splice(i, 1); const S = c.celle, V = new Set(); for (let j = 0; j < S.length; j += 2) { const v = this.c.get(S[j]) - S[j + 1]; if (v > 1e-4) this.c.set(S[j], v); else this.c.delete(S[j]); V.add(S[j]); } c.celle = null; c.dorme = false; c.fermo = c.t = 0; c.v[0].fill(0); c.v[1].fill(0); this.vivi.push(c);
    // quelli che ci stavano sopra scendono: quelli posati dopo, dove non c'è altro sotto (uno per volta, non a catena)
    if (!this.giro) { this.giro = true; for (const d of this.giu.slice()) if (d.ord > c.ord && this.vivi.length < 40) { let n = 0; for (let j = 0; j < d.celle.length; j += 2) if (V.has(d.celle[j])) n++; if (n > 1 && n > 0.25 * d.celle.length / 2) this.sveglia(d); } this.giro = false; }
  }
  // Chi si muove sveglia i rami che tocca. corpi: come in Caduta.passo; fusto(z): { x, y, R } se rotola
  tocca(corpi, fusto) {
    if (!this.giu.length || !corpi.length && !fusto) return; let x0 = 9e9, x1 = -9e9, z0 = 9e9, z1 = -9e9; for (const c of corpi) { x0 = Math.min(x0, c.a[0], c.a[0] + c.u[0]); x1 = Math.max(x1, c.a[0], c.a[0] + c.u[0]); z0 = Math.min(z0, c.a[2], c.a[2] + c.u[2]); z1 = Math.max(z1, c.a[2], c.a[2] + c.u[2]); }
    for (const c of this.giu.slice()) {
      const Q = c.q0; if (!c.celle) continue; let si = false; if (Q[1] > x0 - 0.15 && Q[0] < x1 + 0.15 && Q[4] > z0 - 0.15 && Q[3] < z1 + 0.15) { const U = c.D.map((v) => v * c.L); for (const k of corpi) { const [s, t, d] = accosta(c.B, U, k.a, k.u), r = grosso(c, s * c.L); if (d > k.r + r - 0.006) continue; if (k.k === 'piede' && c.B[1] + U[1] * s + r < k.a[1] + k.u[1] * t - k.r + 0.03) continue; si = true; break; } }
      if (!si && fusto) for (const f of PUNTI) { const q = f * c.L, F = fusto(c.B[2] + c.D[2] * q); if (F && Math.hypot(c.B[0] + c.D[0] * q - F.x, c.B[1] + c.D[1] * q - F.y) < F.R + grosso(c, q) - 0.004) { si = true; break; } }
      if (si) this.sveglia(c);
    }
  }
  // dt a immagine; tubo(z): tratti di fusto vicini alla quota z; sega: { X, Y, Z assi, v velocità della catena, kerf }
  passo(dt, corpi, tubo, sega) {
    this.Fc = 0; if (!this.vivi.length) return; const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, terra = (x, z) => this.h(x, z), nati = [];
    for (const c of this.vivi) {
      const B = c.base(), vic = corpi.filter((k) => { const m = k.r + c.L + 0.3; return Math.abs(k.a[0] - B[0]) < m + Math.abs(k.u[0]) && Math.abs(k.a[2] - B[2]) < m + Math.abs(k.u[2]); }), env = { terra, fusto: tubo(c.p[0][2]), corpi: vic };
      for (let i = 0; i < n && !c.dorme; i++) { c.passo(h, env); if (c.sega && sega && sega.v > 4) { const p = this.sega(c, h, sega); if (p) { nati.push(p); break; } } }
      if (c.colpo) { this.ev.push({ t: 'tonfo', c, v: c.colpo }); c.colpo = 0; }
    }
    this.vivi.push(...nati); const D = this.vivi.filter((c) => c.dorme); if (D.length) { this.vivi = this.vivi.filter((c) => !c.dorme); for (const c of D) { this.posa(c); this.ev.push({ t: 'fermo', c }); } }
  }
  // La catena in moto contro un ramo libero: lo trascina nel suo verso e, se lui resta lì, lo sega (avanza di ~16 cm/s: stima). Di piatto la barra spinge e basta
  sega(c, h, S) {
    const { q, r, n } = c.sega, nx = n[0] * S.X[0] + n[1] * S.X[1] + n[2] * S.X[2], ny = n[0] * S.Y[0] + n[1] * S.Y[1] + n[2] * S.Y[2], l = Math.hypot(nx, ny); if (l < 0.75) return null; const tx = ny / l, ty = -nx / l, k = Math.min(1.3, 0.05 * S.v) * h; c.sposta(q, [0, 1, 2].map((i) => (S.X[i] * tx + S.Y[i] * ty) * k));
    if (Math.abs(q - c.tq) > 0.04) { c.tq = q; c.tg = 0; } const d = 0.16 * Math.min(1, S.v / 12) * h, w = 2 * Math.sqrt(Math.max(1e-6, r * r - (c.tg - r) ** 2)); c.tg += d; this.Fc += 28 * w / 0.02; this.ev.push({ t: 'sega', c, q, vol: d * w * S.kerf, tx, ty }); if (c.tg < 1.85 * r) return null; c.tg = 0; if (q < 0.05 || q > c.L - 0.05 || !c.o || this.posti <= 0) return null; return this.mozza(c, q);
  }
  // due pezzi: quello dalla parte dell'attacco resta c, l'altro è nuovo
  mozza(c, q) {
    const B = c.base(), D = c.dir(), L = c.L, vol = (a) => a - 0.7 * (2 * c.s0 * a + a * a) / c.L0 + 0.49 * ((c.s0 + a) ** 3 - c.s0 ** 3) / (3 * c.L0 ** 2), f = cl(vol(q) / vol(L), 0.02, 0.98), M = c.m, va = c.vel(0), vq = c.vel(q), vb = c.vel(L), d = new Caduta(B.map((v, i) => v + D[i] * q), D, L - q, grosso(c, q), M * (1 - f), 0.44 * (L - q), c.fr, vq, vb.map((v, i) => (v - vq[i]))); d.r = c.r; d.s0 = c.s0 + q; d.L0 = c.L0; d.b = c.b; c.m = M * f; c.misure(q, 0.47 * q); c.p = [B.map((v, i) => v + D[i] * (c.lc - c.k)), B.map((v, i) => v + D[i] * (c.lc + c.k))]; c.v = [va.slice(), vq.slice()];
    this.ev.push({ t: 'mozza', c, d, q }); return d;
  }

  // ---------------- chi ci cammina
  // quota della suola nel punto (x, z: punta dello scarpone, d: verso in gradi): spessore dei rami schiacciati sotto il piede
  suola(x, z, d) { const a = d * Math.PI / 180, u = [-0.24 * Math.sin(a), 0, -0.24 * Math.cos(a)], p = [x, 0, z]; let h = 0; for (const c of this.giu) { const Q = c.q0; if (Q[1] < x - 0.32 || Q[0] > x + 0.32 || Q[4] < z - 0.32 || Q[3] > z + 0.32) continue; const [s, , e] = accosta([c.B[0], 0, c.B[2]], [c.D[0] * c.L, 0, c.D[2] * c.L], p, u), r = grosso(c, s * c.L); if (e < 0.045 + r) h += 1.7 * r; } return Math.min(0.09, h); }
  // quanto bisogna alzare il piede per andare da (x0, z0) a (x1, z1)
  ostacolo(x0, z0, x1, z1) { let h = 0; for (const c of this.giu) { const Q = c.q0; if (Q[1] < Math.min(x0, x1) - 0.1 || Q[0] > Math.max(x0, x1) + 0.1 || Q[4] < Math.min(z0, z1) - 0.1 || Q[3] > Math.max(z0, z1) + 0.1) continue; const [s, , e] = accosta([c.B[0], 0, c.B[2]], [c.D[0] * c.L, 0, c.D[2] * c.L], [x0, 0, z0], [x1 - x0, 0, z1 - z0]); if (e < 0.05) h = Math.max(h, c.B[1] + c.D[1] * s * c.L + grosso(c, s * c.L)); } return Math.min(0.34, h); }
}
