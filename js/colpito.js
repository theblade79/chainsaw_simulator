// La pianta che cade addosso a chi taglia.
// Finché la pianta si muove si guarda dove passa davvero il fusto (raggio e velocità in ogni punto) e dove passa la chioma: se incontra il corpo di chi taglia lo colpisce.
// Da lì in poi il corpo non segue più una postura scritta: è un manichino articolato, diciotto punti con il peso delle parti del corpo di un uomo di 82 kg (percentuali di
// de Leva 1996, arrotondate) legati alla lunghezza vera delle ossa, con ginocchia, gomiti, schiena e collo che si piegano solo dove possono. Cade, scivola e si ferma per attrito.
// Il fusto pesa cento volte più di lui: non si ferma, lo sposta di lato dal suo passaggio. Niente ferite: si vede l'urto e la caduta, poi una scritta dice che cosa è successo.
import * as THREE from 'three';
const V = THREE.Vector3, cl = (v, a, b) => Math.max(a, Math.min(b, v));
// punto: [osso di riferimento, peso (kg), raggio (m)]
const PUNTI = { pel: ['Pelvis', 13, 0.115], che: ['Spine2', 17, 0.125], nec: ['Neck', 5, 0.07], tes: ['Head', 6, 0.115], spL: ['L UpperArm', 3, 0.07], spR: ['R UpperArm', 3, 0.07], goL: ['L Forearm', 2, 0.05], goR: ['R Forearm', 2, 0.05], poL: [null, 1.2, 0.045], poR: [null, 1.2, 0.045],
  anL: ['L Thigh', 7, 0.09], anR: ['R Thigh', 7, 0.09], giL: ['L Calf', 5, 0.065], giR: ['R Calf', 5, 0.065], caL: ['L Foot', 1.8, 0.055], caR: ['R Foot', 1.8, 0.055], ptL: ['L Toe0', 0.6, 0.035], ptR: ['R Toe0', 0.6, 0.035] };
const K = Object.keys(PUNTI), I = Object.fromEntries(K.map((k, i) => [k, i]));
// legami: [a, b, minimo, massimo] in proporzione alla distanza da fermo (1, 1: rigido)
const LEGAMI = [['pel', 'anL', 1, 1], ['pel', 'anR', 1, 1], ['anL', 'anR', 1, 1], ['che', 'nec', 1, 1], ['che', 'spL', 1, 1], ['che', 'spR', 1, 1], ['spL', 'spR', 1, 1], ['nec', 'spL', 1, 1], ['nec', 'spR', 1, 1], ['pel', 'che', 0.97, 1.01],
  ['anL', 'spL', 0.8, 1.05], ['anR', 'spR', 0.8, 1.05], ['anL', 'spR', 0.86, 1.05], ['anR', 'spL', 0.86, 1.05], ['pel', 'nec', 0.84, 1.01], ['nec', 'tes', 1, 1], ['tes', 'che', 0.86, 1.02], ['tes', 'spL', 0.78, 1.2], ['tes', 'spR', 0.78, 1.2]];
for (const s of 'LR') LEGAMI.push(['sp' + s, 'go' + s, 1, 1], ['go' + s, 'po' + s, 1, 1], ['an' + s, 'gi' + s, 1, 1], ['gi' + s, 'ca' + s, 1, 1], ['ca' + s, 'pt' + s, 1, 1]);
const G = 9.81, H = 1 / 240, MU = 0.75, CRANIO = 0.09; // CRANIO: dal collo al centro della testa

export class Manichino {
  // oper: chi taglia, com'è adesso; v0: velocità del corpo [x, z]
  constructor(oper, v0 = [0, 0]) {
    this.p = []; this.q = []; this.w = []; this.r = []; this.t = 0; this.resto = 0; this.fermo = false; const O = oper.H;
    for (const k of K) { const [o, m, r] = PUNTI[k], a = o ? O[o].clone() : oper.wrist[k[2]].clone(); if (k === 'tes') a.add(new V().subVectors(O.Head, O.Neck).setLength(CRANIO)); this.p.push(a.clone()); this.q.push(a.clone().sub(new V(v0[0] * H, 0, v0[1] * H))); this.w.push(1 / m); this.r.push(r); }
    // le lunghezze sono quelle dello scheletro, non della postura del momento
    const Z = (k) => { const o = PUNTI[k][0], z = oper.H0[o]; return k === 'tes' ? z.clone().add(new V().subVectors(z, oper.H0.Neck).setLength(CRANIO)) : z; }, L0 = (a, b) => PUNTI[a][0] && PUNTI[b][0] ? Z(a).distanceTo(Z(b)) : oper.Lb;
    this.L = LEGAMI.map(([a, b, lo, hi]) => { const l = L0(a, b); return [I[a], I[b], l * lo, l * hi]; });
    const br = oper.La + oper.Lb, ga = oper.Lc + oper.Ld; for (const s of 'LR') this.L.push([I['sp' + s], I['po' + s], 0.4 * br, br], [I['an' + s], I['ca' + s], 0.45 * ga, ga], [I['gi' + s], I['pt' + s], 0.93 * oper.Ld, 1.22 * oper.Ld]); this.L.push([I.giL, I.giR, 0.14, 9], [I.caL, I.caR, 0.12, 9], [I.poL, I.pel, 0.17, 9], [I.poR, I.pel, 0.17, 9]);
    this.f = new V(0, 0, 1); this.n = [new V(), new V(), new V(), new V()];
  }
  at(k) { return this.p[I[k]]; }
  // spinta: ogni punto entro R da c prende la velocità v (m/s), meno chi è lontano
  colpo(c, v, R = 0.5, min = 0.25) { this.p.forEach((p, i) => { const k = cl(1 - p.distanceTo(c) / R, min, 1); this.q[i].addScaledVector(v, -k * H); }); }
  // davanti del corpo, dal bacino e dalle spalle
  fronte() { const [a, b, c] = this.n; a.subVectors(this.at('anL'), this.at('anR')).add(this.at('spL')).sub(this.at('spR')); b.subVectors(this.at('nec'), this.at('pel')); c.crossVectors(a, b); if (c.lengthSq() > 1e-6) this.f.copy(c.normalize()); return this.f; }
  // fusto: tratti { a, b, r } (estremi nel mondo, raggio) che lo spingono verso il lato `lato` (vettore orizzontale); suolo(x, z): quota del terreno
  passo(dt, tratti = [], lato = null, suolo = null) {
    if (this.fermo) return; this.t += dt; const n = Math.max(1, Math.round(Math.min(dt, 0.05) / H)), p = this.p, q = this.q, d = this.n[3], c = this.n[2];
    for (let g = 0; g < n; g++) {
      for (let i = 0; i < p.length; i++) { const P = p[i], Q = q[i], x = P.x, y = P.y, z = P.z; let vx = (x - Q.x) * 0.999, vy = (y - Q.y) * 0.999 - G * H * H, vz = (z - Q.z) * 0.999; const v = Math.hypot(vx, vy, vz), m = 9 * H; if (v > m) { vx *= m / v; vy *= m / v; vz *= m / v; } P.set(x + vx, y + vy, z + vz); Q.set(x, y, z); }
      this.fronte();
      for (let it = 0; it < 10; it++) {
        for (const [a, b, lo, hi] of this.L) { d.subVectors(p[b], p[a]); const l = d.length() || 1e-6, t = l < lo ? lo : l > hi ? hi : 0; if (!t) continue; const s = (l - t) / l / (this.w[a] + this.w[b]); p[a].addScaledVector(d, s * this.w[a]); p[b].addScaledVector(d, -s * this.w[b]); }
        for (const s of 'LR') { this.verso(I['an' + s], I['gi' + s], I['ca' + s], 1); this.verso(I['sp' + s], I['go' + s], I['po' + s], -1); }
        // il fusto: il corpo gli esce di lato
        if (lato) for (const T of tratti) for (let i = 0; i < p.length; i++) {
          const P = p[i]; d.subVectors(T.b, T.a); const L2 = d.lengthSq() || 1, u = cl((P.x - T.a.x) * d.x / L2 + (P.y - T.a.y) * d.y / L2 + (P.z - T.a.z) * d.z / L2, 0, 1); c.copy(T.a).addScaledVector(d, u).sub(P).negate(); const R = T.r + this.r[i], l = c.length(); if (l >= R) continue;
          const dy = c.y, h = c.x * lato.x + c.z * lato.z, e = Math.sqrt(Math.max(0, R * R - Math.min(R * R, dy * dy))) - h; if (e > 0) { const k = Math.min(e, 3.4 * H); P.x += lato.x * k; P.z += lato.z * k; } if (dy > 0 && dy < R) P.y += Math.min(R - dy, 2 * H) * 0.5;
        }
        for (let i = 0; i < p.length; i++) { const P = p[i], y = (suolo ? suolo(P.x, P.z) : 0) + this.r[i]; if (P.y < y) P.y = y; }
      }
      // attrito a terra: decelerazione μ g, e niente rimbalzi
      for (let i = 0; i < p.length; i++) { const P = p[i], Q = q[i], y = (suolo ? suolo(P.x, P.z) : 0) + this.r[i]; if (P.y > y + 2e-3) continue; const vx = P.x - Q.x, vz = P.z - Q.z, v = Math.hypot(vx, vz), k = v > 1e-7 ? Math.min(1, 1.5 * MU * G * H * H / v) : 0; Q.x += vx * k; Q.z += vz * k; if (P.y > Q.y) Q.y = P.y; }
    }
    let v = 0; for (let i = 0; i < p.length; i++) v = Math.max(v, p[i].distanceTo(q[i]) / H); this.resto = v < 0.12 ? this.resto + dt : 0; if (this.resto > 0.8 || this.t > 7) this.fermo = true;
  }
  // ginocchio (k 1) davanti e gomito (k -1) dietro la linea fra i due capi
  verso(a, b, c, k) { const p = this.p, A = p[a], B = p[b], C = p[c], d = this.n[3], e = this.n[2]; d.subVectors(C, A); const t = cl(e.subVectors(B, A).dot(d) / (d.lengthSq() || 1), 0, 1); e.copy(A).addScaledVector(d, t).sub(B).negate(); const s = e.dot(this.f) * k; if (s < 0.004) { const m = (0.004 - s) * 0.5 * k; B.addScaledVector(this.f, m); A.addScaledVector(this.f, -m * 0.3); C.addScaledVector(this.f, -m * 0.3); } }
}

// Dove passa la pianta. asse(h): punto dell'asse del fusto alla quota h (da terra, a pianta in piedi) nel mondo, adesso; prima: gli stessi un istante fa
export class Passaggio {
  constructor() { this.P = null; }
  // Aggiorna; o: { asse, h0, H, r(h), chioma(h), c0 }. Restituisce { h, P, v } per ogni quota
  segui(dt, o) {
    const n = Math.max(8, Math.ceil((o.H - o.h0) / 0.4)), V1 = this.P && this.P.length === n + 1 ? this.P : null, L = []; for (let i = 0; i <= n; i++) { const h = o.h0 + (o.H - o.h0) * i / n, p = o.asse(h); L.push({ h, p, v: V1 && dt > 0 ? p.clone().sub(V1[i].p).divideScalar(dt) : new V() }); }
    this.dt = dt; return this.P = L;
  }
  // Chi tocca? capsule: funzione di operatore.js. Il fusto conta dove è più veloce di 1 m/s; i rami grossi, nella parte interna della chioma, sopra i 2,5
  tocca(oper, o) {
    const L = this.P; if (!L) return null; let best = null; const a = new V(), b = new V(), c1 = new V(), c2 = new V();
    oper.capsules((A, B, ra, rb, nome) => {
      a.copy(A); b.copy(B); for (let i = 0; i < L.length - 1; i++) { const S = L[i], E = L[i + 1], v = Math.max(S.v.length(), E.v.length()); if (v < (nome === 'braccio' ? 2.5 : 1)) continue; const d = seg(S.p, E.p, a, b, c1, c2), r = o.r(S.h) + Math.max(ra, rb); if (d < r && verso(S.v, c1, c2) && (!best || best.chi === 'rami' || v > best.v)) best = { chi: 'fusto', v, vel: S.v.clone(), dove: c2.clone(), da: c1.clone(), h: S.h, parte: nome }; }
    });
    if (best) return best; const H = oper.H; a.copy(H.Pelvis); b.copy(H.Head); for (let i = 0; i < L.length - 1; i++) { const S = L[i]; if (S.h < o.c0 + 0.6 || S.v.length() < 2.5) continue; const d = seg(S.p, L[i + 1].p, a, b, c1, c2); if (d < 0.5 * o.chioma(S.h) && verso(S.v, c1, c2)) return { chi: 'rami', v: S.v.length(), vel: S.v.clone(), dove: c2.clone(), da: c1.clone(), h: S.h, parte: 'busto' }; }
    return null;
  }
  // tratti di fusto vicini a P, per il manichino
  vicini(P, o, R = 2.2) { const L = this.P, T = []; if (L) for (let i = 0; i < L.length - 1; i++) { const S = L[i], E = L[i + 1]; if (Math.min(S.p.distanceTo(P), E.p.distanceTo(P)) < R) T.push({ a: S.p, b: E.p, r: o.r(S.h) }); } return T; }
}
// viene verso il corpo (o ci sta passando sopra), non se ne allontana
function verso(v, da, a) { const l = da.distanceTo(a); return l < 0.05 || (a.x - da.x) * v.x + (a.y - da.y) * v.y + (a.z - da.z) * v.z > -0.1 * l * v.length(); }
// distanza fra due segmenti; c1, c2: i punti più vicini
const s1 = new V(), s2 = new V(), s3 = new V();
function seg(p0, p1, q0, q1, c1, c2) {
  const d1 = s1.subVectors(p1, p0), d2 = s2.subVectors(q1, q0), r = s3.subVectors(p0, q0), a = d1.dot(d1), e = d2.dot(d2), f = d2.dot(r); let s = 0, t = cl(f / (e || 1), 0, 1);
  if (a > 1e-9) { const c = d1.dot(r), b = d1.dot(d2), den = a * e - b * b; s = den > 1e-9 ? cl((b * f - c * e) / den, 0, 1) : 0; t = e > 1e-9 ? cl((b * s + f) / e, 0, 1) : 0; s = cl((b * t - c) / a, 0, 1); }
  c1.copy(p0).addScaledVector(d1, s); c2.copy(q0).addScaledVector(d2, t); return c1.distanceTo(c2);
}

// La motosega (o l'accetta) gli sfugge di mano: cade e resta lì. base: altezza a cui si ferma; steso: si posa di lungo (asse x) invece che sul fondo
export class Volata {
  constructor(M, v, base = 0.08, steso = false) { this.steso = steso; this.p = new V(); this.q = new THREE.Quaternion(); const s = new V(); M.decompose(this.p, this.q, s); this.v = v.clone(); this.v.y = Math.max(this.v.y, 1.2); this.w = new V(1.5, 0.8, -2); this.base = base; this.M = M.clone(); this.r = new THREE.Quaternion(); this.a = new V(); }
  passo(dt) {
    const n = Math.max(1, Math.round(dt / 0.005)), h = dt / n; for (let i = 0; i < n; i++) {
      this.v.y -= G * h; this.p.addScaledVector(this.v, h); const l = this.w.length(); if (l > 1e-4) this.q.premultiply(this.r.setFromAxisAngle(this.a.copy(this.w).divideScalar(l), l * h));
      if (this.p.y < this.base) { this.p.y = this.base; if (this.v.y < 0) this.v.y *= -0.12; const k = Math.exp(-h * 9); this.v.x *= k; this.v.z *= k; this.w.multiplyScalar(Math.exp(-h * 14));
        // si posa sul fondo: l'asse verticale della motosega torna verso l'alto
        if (this.steso) { const u = this.a.set(1, 0, 0).applyQuaternion(this.q), l = Math.hypot(u.x, u.z); if (l > 1e-3 && Math.abs(u.y) > 2e-3) this.q.premultiply(this.r.setFromAxisAngle(new V(u.z / l, 0, -u.x / l), Math.sign(u.y) * Math.min(Math.asin(Math.min(1, Math.abs(u.y))), 6 * h))); continue; }
        const u = this.a.set(0, 1, 0).applyQuaternion(this.q), ax = new V(u.z, 0, -u.x), s = ax.length(); if (s > 1e-3) this.q.premultiply(this.r.setFromAxisAngle(ax.divideScalar(s).negate(), Math.min(Math.asin(Math.min(1, s)), 6 * h))); }
    } return this.M.compose(this.p, this.q, new V(1, 1, 1));
  }
}
