// Le tre motoseghe: dati, barra, catena maglia per maglia e corpo macchina da scansione.
// Piccola: Stihl 021 ("Motorsäge Stihl" di fhernand, Sketchfab, CC BY 4.0), barra da 30 cm, catena 3/8" Picco.
// Media: Stihl MS 311 ("finalized" di lebernum, Sketchfab, CC BY 4.0), barra da 50 cm, catena 3/8".
// Grande: Stihl MS 881 (scansione di tom tom, GrabCAD, usata col suo permesso), barra da 75 cm, catena .404". La scansione è solo
// forma: colori, sporco, ramponi, barra e catena sono aggiunti qui, copiando la macchina vera.
import * as THREE from 'three';
import { DATI } from './moto-dati.js';

// Scheda tecnica. Coppia e giri: 021 dai manuali Stihl (1,5 kW a 9.000 giri; la coppia massima è stimata); MS 311 dalla prova KWF
// 5303 (3,1 kW a 9.750 giri, 3,3 N·m a 7.000); MS 881 dalla scheda Stihl (6,4 kW, 8,0 N·m) coi giri della prova KWF 3758 della MS 880.
// Inerzie, frizione e attrito a vuoto della catena sono in proporzione a quelli stimati per 70 cm³; solco: stima dal tipo di catena.
// massa: motosega pronta coi serbatoi a metà. F: spinta massima delle mani nel taglio, compreso il peso che grava sulla barra (N)
export const MOTO = {
  piccola: { nome: 'Piccola', modello: 'Stihl 021', cc: 35.2, cm: 30, fis: { pMax: 1.5e3, nP: 9000, TP: 1.59, nTq: 6500, Tpk: 1.75, nIdle: 2800, nMax: 11500, nEngage: 3600, pitch: 9.32e-3, teeth: 7, noseTeeth: 9, links: 44, gauge: 1.3e-3, kerf: 6.6e-3, bar: 3.9e-3, dMax: 0.65, Je: 6e-4, Jc: 9e-5, Kcl: 1.5e-5, F0: 7.5, com: [-0.1, 0.045] },
    massa: 5.6, I: 0.3, Ik: 0.6, F: 100, out: 5.35e-3, tag: 1.3, piv: [-0.32, 0.045], vano: [-0.03, 0.044, 0.0085], suono: 1.126, volume: 0.72, vibra: [0.5, 0.86],
    marmitta: { p: [-0.012, 0.052, -0.066], d: [0.86, -0.35, -0.37] }, corda: { p: [-0.1345, 0.060, -0.1445], g: [-0.125, 0.093, -0.146] }, frenata: 4830, piede: [-0.305, 0.012], levaP: [-0.25, 0.082, -0.09], presa: [[-0.345, 0.045, -0.047], [-0.19, 0.09, -0.07], [-0.071, 0.173, -0.075]], base: [0.068, 0.062], ombra: { caps: [[[-0.2, 0.08, -0.075], [-0.08, 0.08, -0.075], 0.09], [[-0.385, 0.045, -0.05], [-0.26, 0.02, -0.05], 0.032]], s1: [-0.07, 0.085, -0.075, 0.115], s2: [-0.19, 0.085, -0.07, 0.105] }, barraMat: [0.75, 0.42], foro: [0.1912, 0.0008, 0.0052] },
  media: { nome: 'Media', modello: 'Stihl MS 311', cc: 59, decomp: true, cm: 50, fis: { pMax: 3.1e3, nP: 9750, TP: 3.04, nTq: 7000, Tpk: 3.3, nIdle: 2800, nMax: 13000, nEngage: 3600, pitch: 9.32e-3, teeth: 7, noseTeeth: 11, links: 72, gauge: 1.6e-3, kerf: 8e-3, bar: 5e-3, dMax: 0.65, Je: 1.2e-3, Jc: 2.1e-4, Kcl: 2.4e-5, F0: 14.5, com: [-0.085, 0.05] },
    massa: 8.1, I: 0.55, Ik: 0.95, F: 120, out: 6.55e-3, tag: 1.5, piv: [-0.385, 0.045], vano: [-0.046, 0.054, 0.0085], suono: 0.948, volume: 1, vibra: [0.6, 1],
    marmitta: { p: [-0.017, 0.043, -0.062], d: [0.92, -0.3, -0.25] }, corda: { p: [-0.17, 0.067, -0.158], g: [-0.179, 0.098, -0.171] }, frenata: 5010, piede: [-0.372, 0.015], levaP: [-0.31, 0.088, -0.103], valvola: [-0.151, 0.143, -0.037], presa: [[-0.405, 0.045, -0.062], [-0.24, 0.105, -0.08], [-0.096, 0.183, -0.078]], base: [0.077, 0.071], ombra: { caps: [[[-0.26, 0.09, -0.08], [-0.09, 0.09, -0.08], 0.105], [[-0.45, 0.05, -0.065], [-0.31, 0.02, -0.065], 0.035]], s1: [-0.09, 0.09, -0.075, 0.135], s2: [-0.25, 0.09, -0.07, 0.125] }, barraMat: [0.3, 0.5] },
  grande: { nome: 'Grande', modello: 'Stihl MS 881', cc: 121.6, decomp: true, cm: 75, fis: { pMax: 6.4e3, nP: 8500, TP: 7.19, nTq: 6750, Tpk: 8.0, nIdle: 2800, nMax: 11300, nEngage: 3500, pitch: 10.26e-3, teeth: 7, noseTeeth: 12, links: 91, gauge: 1.6e-3, kerf: 9.2e-3, bar: 5.2e-3, dMax: 0.8, Je: 2.9e-3, Jc: 4.5e-4, Kcl: 7.6e-5, F0: 26, com: [-0.115, 0.055] },
    massa: 13.5, I: 1.3, Ik: 2.1, F: 190, out: 7.45e-3, tag: 1.7, piv: [-0.49, 0.065], vano: [-0.066, 0.056, 0.0095], suono: 0.745, volume: 1.18, vibra: [0.7, 1],
    marmitta: { p: [-0.05, 0.036, -0.106], d: [0.88, -0.32, -0.35] }, corda: { p: [-0.2335, 0.0735, -0.1765], g: [-0.247, 0.115, -0.193] }, frenata: 4630, piede: [-0.468, 0.016], levaP: [-0.405, 0.098, -0.103], valvola: [-0.21, 0.166, -0.072], presa: [[-0.515, 0.06, -0.066], [-0.33, 0.12, -0.09], [-0.107, 0.2, -0.112]], base: [0.122, 0.1], ombra: { caps: [[[-0.32, 0.1, -0.1], [-0.11, 0.1, -0.1], 0.12], [[-0.54, 0.07, -0.07], [-0.4, 0.04, -0.07], 0.037]], s1: [-0.12, 0.085, -0.09, 0.15], s2: [-0.3, 0.09, -0.085, 0.14] }, barraMat: [0.3, 0.5], ramponi: true }
};
export const ORDINE = ['piccola', 'media', 'grande'];

// percorso dei ribattini: binario di sopra dal corpo al puntale, puntale, binario di sotto, e il ritorno nascosto attorno al pignone.
// I binari veri non sono dritti: due archi molto larghi con l'apice in comune, tangenti al puntale. s cresce nel verso della catena
// (sopra verso la punta). Tabella a passo costante, con la normale verso l'esterno
export function percorso(id) {
  const { xN, RN, RS, xS, xa, Rf, Rr, h0 } = DATI[id].perc, tt = Math.asin((xN - xa) / (Rf - RN)), xb = -0.055;
  const h = (x) => x > xa ? h0 - Rf + Math.sqrt(Rf * Rf - (x - xa) ** 2) : h0 - Rr + Math.sqrt(Rr * Rr - (x - xa) ** 2), xt = xN + RN * Math.sin(tt), P = [];
  const n = 700, B = [xb, h(xb)], dx = xS - B[0], dy = -B[1], D = Math.hypot(dx, dy), g = Math.atan2(dy, dx) - Math.asin(RS / D), L = Math.sqrt(D * D - RS * RS), T = [B[0] + L * Math.cos(g), B[1] + L * Math.sin(g)];
  const aT = Math.atan2(T[1], T[0] - xS); // punto di tangenza sul pignone, sopra
  for (let i = 0; i < n; i++) { const x = xb + (xt - xb) * i / n; P.push([x, h(x)]); }
  for (let i = 0; i <= 240; i++) { const a = Math.PI / 2 - tt - (Math.PI - 2 * tt) * i / 240; P.push([xN + RN * Math.cos(a), RN * Math.sin(a)]); }
  for (let i = n - 1; i >= 0; i--) { const x = xb + (xt - xb) * i / n; P.push([x, -h(x)]); }
  for (let i = 1; i <= 60; i++) P.push([B[0] + (T[0] - B[0]) * i / 60, -(B[1] + (T[1] - B[1]) * i / 60)]);
  for (let i = 1; i < 160; i++) { const a = -aT - (2 * Math.PI - 2 * aT) * i / 160; P.push([xS + RS * Math.cos(a), RS * Math.sin(a)]); }
  for (let i = 0; i <= 60; i++) P.push([T[0] + (B[0] - T[0]) * i / 60, T[1] + (B[1] - T[1]) * i / 60]);
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const tot = S[S.length - 1], N = Math.round(tot / 0.0011), X = new Float32Array(N + 1), Y = new Float32Array(N + 1), A = new Float32Array(N + 1);
  for (let i = 0, j = 0; i <= N; i++) { const s = tot * i / N; while (j < S.length - 2 && S[j + 1] < s) j++; const f = (s - S[j]) / Math.max(S[j + 1] - S[j], 1e-12); X[i] = P[j][0] + (P[j + 1][0] - P[j][0]) * f; Y[i] = P[j][1] + (P[j + 1][1] - P[j][1]) * f; }
  for (let i = 0; i <= N; i++) { const a = i ? i - 1 : N - 1, b = i < N ? i + 1 : 1; let t = Math.atan2(Y[b] - Y[a], X[b] - X[a]); if (i) t = A[i - 1] + Math.atan2(Math.sin(t - A[i - 1]), Math.cos(t - A[i - 1])); A[i] = t; }
  return { N, tot, X, Y, A, h, xt, xb, tt, xN, RN };
}

const b64 = (b, o, n, T) => new T(b.slice(o, o + n * T.BYTES_PER_ELEMENT));

export class Motosega {
  // G: gruppo della barra (asse a y = 0). o: { shaded, tex, ver, materiali { catena, denti, acciaio, scuro } }
  constructor(G, o) { this.G = G; Object.assign(this, o); this.fissi = [...G.children]; this.id = null; this.usate = new Map(); this.gen = 0; this.cp = {}; this.dummy = new THREE.Object3D(); }

  // cambia motosega. Barra e catena ci sono subito; il corpo appena scaricato (promessa)
  monta(id) {
    if (this.id === id) return this.pronta;
    this.id = id; const m = this.m = MOTO[id], d = this.d = DATI[id], gen = ++this.gen;
    for (const c of [...this.G.children]) if (!this.fissi.includes(c)) { this.G.remove(c); c.traverse((q) => { if (q.geometry) q.geometry.dispose(); if (q.isInstancedMesh) q.dispose(); }); }
    if (this.barMat) { this.barMat.map.dispose(); this.barMat.dispose(); this.barMat = null; }
    this.corpo = this.maniglia = this.paramano = null; this.G.rotation.z = 0; this.G.position.y = d.Y0;
    this.P = percorso(id); this.dls = 2 * m.fis.pitch; this.ndl = m.fis.links; this.giro = this.ndl * this.dls; this.k = this.P.tot / this.giro;
    this.barra(); this.catena(); this.vano(); if (m.ramponi) this.ramponi();
    this.G.traverse((q) => { if (q.isMesh && q !== this.fascia) q.castShadow = true; });
    return this.pronta = this.scarica(id).then((g) => { if (gen !== this.gen) return; for (const [k, n] of [['corpo', g.corpo], ['maniglia', g.maniglia]]) { const q = this[k] = new THREE.Mesh(n, g.mat); q.castShadow = true; q.name = 'motosega ' + k; this.G.add(q); }
      // il paramano è la leva del freno: gira attorno al suo perno (leva, gradi: 0 inserito, com'è nelle scansioni)
      const q = new THREE.Mesh(g.paramano, g.mat), c = this.paramano = new THREE.Group(); q.castShadow = true; q.name = 'motosega paramano'; q.position.set(-g.perno[0], -g.perno[1], 0); c.position.set(g.perno[0], g.perno[1], 0); c.add(q); this.G.add(c); this.leva(this.gradi || 0);
      if (this.quando) this.quando(); });
  }

  // gradi del paramano verso il manico: 0 freno inserito (com'è nelle scansioni), 7 libero, negativi spinto oltre verso la punta (freno.js)
  leva(g) { this.gradi = g; if (this.paramano) this.paramano.rotation.z = g * Math.PI / 180; }

  // punto e angolo della catena a s metri lungo il giro
  at(s, out) {
    const P = this.P, u = ((s / this.giro) % 1 + 1) % 1 * P.N, i = Math.min(P.N - 1, u | 0), f = u - i;
    out.x = P.X[i] + (P.X[i + 1] - P.X[i]) * f; out.y = P.Y[i] + (P.Y[i + 1] - P.Y[i]) * f; out.a = P.A[i] + (P.A[i + 1] - P.A[i]) * f; return out;
  }

  barra() {
    const { P, m, d } = this, r = 2.3e-3 * m.out / 6.55e-3, sh = new THREE.Shape(), x0 = P.xb - 0.03, n = 60, xt = P.xt, on = [];
    for (let i = 0; i <= n; i++) { const x = P.xb + (xt - P.xb) * i / n, e = 1e-4, k = (P.h(x + e) - P.h(x - e)) / (2 * e), q = 1 / Math.hypot(1, k); on.push([x + k * q * r, P.h(x) - q * r]); }
    sh.moveTo(x0, on[0][1]); for (const p of on) sh.lineTo(p[0], p[1]);
    const a = Math.PI / 2 - P.tt; sh.absarc(P.xN, 0, P.RN - r, a, -a, true); for (let i = n; i >= 0; i--) sh.lineTo(on[i][0], -on[i][1]); sh.lineTo(x0, -on[0][1]);
    if (m.foro) { const o = new THREE.Path(); o.absarc(m.foro[0], m.foro[1], m.foro[2], 0, 2 * Math.PI, false); sh.holes.push(o); }
    const t = m.fis.bar, g = new THREE.ExtrudeGeometry(sh, { depth: t - 8e-4, bevelEnabled: true, bevelThickness: 4e-4, bevelSize: 5e-4, bevelOffset: -5e-4, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -t / 2 + 4e-4);
    const B = d.barra, pa = g.attributes.position, ua = g.attributes.uv; // faccia destra nella metà di sopra della trama
    for (let i = 0; i < pa.count; i++) { const v = 0.25 + pa.getY(i) / B.v * 0.25; ua.setXY(i, (pa.getX(i) - B.u0) / (B.u1 - B.u0), pa.getZ(i) > 0 ? 0.5 + v : v); }
    const map = this.trama(`tex/moto_${this.id}_b.jpg`, true, true), mat = this.shaded(new THREE.MeshStandardMaterial({ map, metalness: m.barraMat[0], roughness: m.barraMat[1] }), true);
    this.barMat = mat; this.G.add(new THREE.Mesh(g, [mat, this.materiali.acciaio]));
  }

  // Catena maglia per maglia. Misure in mm su una 3/8" (passo 9,32), sagome laterali con x nel verso di marcia e y verso l'esterno;
  // ribattini a x = ±P/2; per le altre catene in proporzione al passo e all'altezza del dente. Alcune quote sono stime da foto:
  // piastra superiore del dente 1,1 mm, affilatura a 30°, limitatore 0,65 mm sotto lo spigolo tagliente
  catena() {
    const F = this.m.fis, fx = F.pitch * 1e3 / 9.32, TY = this.m.out * 1e3 + 0.2, fy = TY / 6.75, Pp = F.pitch * 1e3, Gg = F.gauge * 1e3, TH = this.m.tag, KZ = F.kerf * 1e3 / 2;
    const shape = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x * fx / 1e3, y * fy / 1e3)); return s; };
    const extrude = (s, th, z, seg = 6) => new THREE.ExtrudeGeometry(s, { depth: th / 1e3, bevelEnabled: false, curveSegments: seg }).translate(0, 0, z / 1e3);
    const rivets = (z0, dir) => [-Pp / 2, Pp / 2].map((x) => { const g = new THREE.CylinderGeometry(1.5e-3 * fy, 1.6e-3 * fy, 0.35e-3, 12).rotateX(Math.PI / 2).translate(x / 1e3, 0, (z0 + dir * 0.17) / 1e3).toNonIndexed(); g.deleteAttribute('uv'); return g; });
    const tie = (() => { const s = new THREE.Shape(), r = 2.6e-3 * fy, c = 0.1e-3, h = Pp / 2e3; s.moveTo(-h, c - r); s.lineTo(h, c - r); s.absarc(h, c, r, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-h, c + r); s.absarc(-h, c, r, Math.PI / 2, Math.PI * 1.5, false); return s; })();
    const drive = shape([[-6.2, 0.8], [-5.6, 2.1], [-4.0, 2.6], [4.0, 2.6], [5.6, 2.1], [6.2, 0.8], [5.8, -1.2], [3.2, -3.0], [1.8, -5.6], [0.6, -7.0], [-0.6, -7.0], [-1.6, -5.9], [-1.3, -4.4], [-3.0, -3.4], [-5.6, -1.4]]);
    // dente: davanti il limitatore di profondità, poi la gola, il filo laterale che sale allo spigolo e la piastra che scende verso il tallone
    const T0 = 6.75, cut = shape([[-6.3, -2.5], [6.3, -2.5], [7.3, -1.2], [7.6, 1.5], [7.3, 4.4], [6.6, T0 - 0.85], [5.7, T0 - 0.65], [4.9, T0 - 1.05], [4.2, 4.3], [3.4, 3.0], [2.4, 2.6], [1.5, 3.0], [1.0, 4.2], [0.9, 5.6], [1.1, T0], [-4.8, T0 - 0.45], [-6.0, T0 - 1.15], [-6.6, 4.4], [-6.6, -1.0]]);
    const top = (side) => {
      const zo = KZ, zi = -1.2, xf = 1.1 * fx, xi = xf - Math.tan(Math.PI / 6) * (zo - zi), xr = -5.6 * fx, t = 1.1 * fy, y = (x) => TY + (x - xf) * 0.075;
      const a = [[xf, zo], [xi, zi], [xr, zi], [xr, zo]].map(([x, z]) => [x, y(x), z]), b = a.map(([x, yy, z], i) => [x - (i < 2 ? 1.0 : 0), yy - t, z]), v = [...a, ...b].map(([x, yy, z]) => [x / 1e3, yy / 1e3, side * z / 1e3]), pos = [];
      for (const q of [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]]) for (const k of side > 0 ? q : [q[0], q[2], q[1]]) pos.push(...v[k]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
    };
    // il fianco del dente si apre verso l'esterno salendo, fino a metà solco allo spigolo
    const flare = (g, side) => { const a = g.attributes.position, y0 = 2.5 * fy; for (let i = 0; i < a.count; i++) { const y = a.getY(i) * 1e3; if (y > y0) a.setZ(i, a.getZ(i) + side * Math.min(1, (y - y0) / (TY - y0)) * (KZ - Gg / 2 - TH) / 1e3); } g.computeVertexNormals(); return g; };
    const { catena, denti } = this.materiali, z = Gg / 2, nd = Math.floor(this.ndl / 2), dente = (k, r) => k % 4 === r && k < 2 * nd;
    this.parti = [
      // maglie laterali a metà fra due motrici. Catena piena: un dente ogni due motrici, uno a destra e il prossimo a sinistra (filo.js conta allo stesso modo);
      // dove da quella parte non c'è un dente c'è una maglia di collegamento
      [extrude(drive, Gg, -z), () => true, catena, 0], [merge([extrude(tie, TH, z, 8), ...rivets(z + TH, 1)]), (k) => !dente(k, 0), catena, 0.5], [merge([extrude(tie, TH, -z - TH, 8), ...rivets(-z - TH, -1)]), (k) => !dente(k, 2), catena, 0.5],
      [merge([flare(extrude(cut, TH, z), 1), top(1), ...rivets(z + TH, 1)]), (k) => dente(k, 0), denti, 0.5], [merge([flare(extrude(cut, TH, -z - TH), -1), top(-1), ...rivets(-z - TH, -1)]), (k) => dente(k, 2), denti, 0.5]
    ].map(([g, si, mat, half]) => { const K = []; for (let k = 0; k < this.ndl; k++) if (si(k)) K.push(k); const q = new THREE.InstancedMesh(g, mat, K.length); q.userData = { K, half }; q.frustumCulled = false; this.G.add(q); return q; });
    // catena veloce: come la vede una videocamera (otturatore 1/120 s) è una fascia sfocata: media nel tempo delle maglie
    const N = 300, pos = [], uv = [], idx = [], o = {}, hh = [-2.8e-3 * fy, 7.2e-3 * fy];
    for (let i = 0; i <= N; i++) { this.at(this.giro * i / N * (1 - 1e-7), o); const nx = -Math.sin(o.a), ny = Math.cos(o.a); for (const k of [0, 1]) for (const zz of [F.kerf / 2, -F.kerf / 2]) { pos.push(o.x + nx * hh[k], o.y + ny * hh[k], zz); uv.push(i / N, k); } }
    for (let i = 0; i < N; i++) for (const s of [0, 1]) { const a = i * 4 + s, b = a + 4; idx.push(a, b, a + 2, a + 2, b, b + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    if (!this.sfoca) this.sfoca = new THREE.MeshStandardMaterial({ color: 0xa4a8ae, metalness: 0.9, roughness: 0.45, alphaMap: blurTex(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    const q = this.fascia = new THREE.Mesh(g, this.sfoca); q.renderOrder = 2; q.castShadow = false; this.G.add(q);
  }

  // fase: metri di catena passati; sfoc: 0 maglie nitide, 1 fascia sfocata
  gira(fase, sfoc) {
    const { dls, dummy, cp } = this;
    for (const m of this.parti) {
      const { K, half } = m.userData; let n = 0; m.visible = sfoc < 0.98; if (!m.visible) continue;
      for (const k of K) { this.at((k + half) * dls + fase, cp); dummy.position.set(cp.x, cp.y, 0); dummy.rotation.set(0, 0, cp.a); dummy.updateMatrix(); m.setMatrixAt(n++, dummy.matrix); }
      m.count = n; m.instanceMatrix.needsUpdate = true;
    }
    this.materiali.catena.opacity = this.materiali.denti.opacity = 1 - sfoc; this.sfoca.opacity = sfoc; this.fascia.visible = sfoc > 0.004;
  }

  // dentro la fessura fra carter e coperchio è buio: un tappo scuro attorno alla barra
  vano() { const [x, h, w] = this.m.vano, g = new THREE.BoxGeometry(0.05, 2 * h, 2 * w).translate(x - 0.025, 0, 0); this.G.add(new THREE.Mesh(g, this.materiali.buio)); }

  // ramponi della MS 881: due piastre d'acciaio da 3 mm, una per lato della barra; contorno misurato sulla sede nel coperchio e sulla foto del
  // costruttore. La sinistra ha la base nascosta dietro il serbatoio dell'olio
  ramponi() {
    const C = [[-38.1, 81.6], [-19.8, 85.1], [0.1, 89.1], [-14.2, 73.2], [-23.2, 61.2], [-27.3, 50.6], [-26.5, 42.9], [-15.5, 37.6], [4, 32.4], [-8.8, 27.2], [-18.5, 21.3], [-25.5, 14.1], [-28.9, 7], [-28.2, -0.2], [-16.5, -3.3], [-1.3, -6.1], [-14.6, -11.9], [-23.4, -18.4], [-29.6, -27.7], [-32.2, -36.4], [-28.4, -43], [-17.1, -49.4], [-3.7, -54.8], [-23.7, -61.7], [-42.8, -69.4], [-56.7, -76.3], [-62.2, -80.1], [-68.5, -69.8], [-70.6, -62], [-68.9, -52.1], [-64.6, -46.1], [-55.7, -43.6], [-51.2, -39.2], [-44.3, 18.4], [-47.7, 21.7], [-54, 24.2], [-57.9, 29.2], [-57.9, 37.2], [-53.2, 50.8], [-45.9, 65]];
    const s = new THREE.Shape(C.map(([x, y]) => new THREE.Vector2(x / 1e3, y / 1e3)).reverse()), mat = this.materiali.ramponi;
    for (const z of [0.0219, -0.0215]) this.G.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 2.4e-3, bevelEnabled: true, bevelThickness: 3e-4, bevelSize: 5e-4, bevelOffset: -5e-4, bevelSegments: 1 }).translate(0, 0, z + 3e-4), mat));
    for (const [x, y] of [[-0.0494, 0.0322], [-0.0616, -0.0631]]) { this.G.add(new THREE.Mesh(new THREE.CylinderGeometry(4.2e-3, 4.8e-3, 3.2e-3, 20).rotateX(Math.PI / 2).translate(x, y, 0.0264), this.materiali.acciaio)); this.G.add(new THREE.Mesh(new THREE.CylinderGeometry(1.9e-3, 1.9e-3, 6e-4, 6).rotateX(Math.PI / 2).translate(x, y, 0.0281), this.materiali.buio)); }
  }

  trama(u, srgb, flip = false) { const t = this.tex(u, srgb, false); t.flipY = flip; return t; }
  // corpo macchina: maglia leggera (model/moto_*.bin), colore, e rilievo con la ruvidezza nel terzo canale (sotto metà: metallo)
  scarica(id) {
    if (this.usate.has(id)) return this.usate.get(id);
    const p = fetch(this.ver(`model/moto_${id}.bin`)).then((r) => { if (!r.ok) throw new Error('moto ' + id); return r.arrayBuffer(); }).then((b) => {
      const n = new DataView(b).getUint32(4, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), nv = h.nv; let o = 8 + n;
      const p16 = b64(b, o, nv * 3, Uint16Array); o += nv * 6; const n16 = b64(b, o, nv * 3, Int16Array); o += nv * 6; const u16 = b64(b, o, nv * 2, Uint16Array); o += nv * 4; const ix = b64(b, o, h.nf * 3, Uint16Array); o += h.nf * 6; const ao = new Uint8Array(b.slice(o, o + nv));
      const pos = new Float32Array(nv * 3); for (let i = 0; i < nv * 3; i++) pos[i] = h.min[i % 3] + h.dim[i % 3] * p16[i] / 65535;
      const A = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(n16, 3, true), uv: new THREE.BufferAttribute(u16, 2, true), aoM: new THREE.BufferAttribute(ao, 1, true) };
      const geo = (a, c) => { const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(ix.slice(a * 3, (a + c) * 3), 1)); return g; };
      const mat = new THREE.MeshStandardMaterial({ map: this.trama(`tex/moto_${id}.jpg`, true), normalMap: this.trama(`tex/moto_${id}_n.jpg`, false), roughness: 1, metalness: 1 });
      mat.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', 'vec3 nrT = texture2D(normalMap, vNormalMapUv).xyz;\n  float metT = 1.0 - smoothstep(0.42, 0.5, nrT.b), roughnessFactor = clamp(mix(nrT.b * 2.0 - 1.0, nrT.b / 0.40, metT), 0.16, 1.0);')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metT;')
          .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(nrT.xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);');
      };
      mat.customProgramCacheKey = () => 'motosega';
      return { corpo: geo(0, h.corpo), maniglia: geo(h.corpo, h.man), paramano: geo(h.corpo + h.man, h.nf - h.corpo - h.man), perno: h.perno, mat: this.shaded(mat, true) };
    });
    // in memoria ne restano due al massimo: ognuna pesa una cinquantina di MB nella scheda grafica
    for (const [k, q] of this.usate) if (this.usate.size > 1 && k !== id) { this.usate.delete(k); q.then((g) => { g.mat.map.dispose(); g.mat.normalMap.dispose(); g.mat.dispose(); }).catch(() => {}); break; }
    this.usate.set(id, p); p.catch(() => this.usate.delete(id)); return p;
  }
}
function merge(list) {
  for (const g of list) if (g.attributes.uv) g.deleteAttribute('uv');
  const n = list.reduce((t, g) => t + (g.index ? g.index.count : g.attributes.position.count), 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g of list) { const q = g.index ? g.toNonIndexed() : g; if (!q.attributes.normal) q.computeVertexNormals(); pos.set(q.attributes.position.array, o * 3); nor.set(q.attributes.normal.array, o * 3); o += q.attributes.position.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); return m;
}
// frazione di tempo in cui un punto della fascia è coperto da metallo, dalle sagome delle maglie: in basso le maglie laterali sono
// continue; più su ci sono solo denti e limitatori, in cima solo gli spigoli dei denti
function blurTex() {
  const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'), im = g.createImageData(4, 64);
  for (let j = 0; j < 64; j++) { const y = j / 63 * 10 - 2.8, v = Math.round(255 * (y < 2.7 ? 1 : y < 5.6 ? 0.32 : y < 6.75 ? 0.17 : 0)); for (let i = 0; i < 4; i++) { const k = (j * 4 + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; } }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.flipY = false; return t;
}
