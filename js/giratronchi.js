// Il giratronchi: forma dell'attrezzo e gesti di chi lo usa. I numeri (forza, rami che reggono il fusto, attrito) sono in giro.js
import * as THREE from 'three';
import { alongM, lerpM, clamp, ease, mix, wrapD, UP, RD, fondi } from './attrezzi.js';
import { GT, presaGT } from './giro.js';
import { Traversa } from './traversa.js';

const V = THREE.Vector3, M4 = THREE.Matrix4;
const [PX, PZ, PH, YAW, LEAN, SIDE, TWIST, ROLL, EL, ER, CL, CR, LA, LF, RA, RF, ANCA] = [...Array(17).keys()], N17 = () => new Float64Array(17); // l'ultimo: bacino chinato sulle anche, oltre alla schiena

// ---------------------------------------------------------------- forma
// Manico di alluminio col manicotto di gomma, puntale d'acciaio che morde la corteccia, anello col gancio. x: dalla punta all'impugnatura, y: dalla parte del gancio
export function giratronchiMesh() {
  const std = (c, m, r) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r }), alu = std(0xa9aeb1, 0.62, 0.42), gomma = std(0x1c1e1f, 0, 0.82), ferro = std(0x74797c, 0.8, 0.45), nero = std(0x2a2d2f, 0.4, 0.55), G1 = new THREE.Group();
  const tubo = (x0, x1, r0, r1, m, n = 18) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, x1 - x0, n).rotateZ(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0), m); G1.add(o); return o; };
  tubo(0.03, GT.L - 0.01, 0.0155, 0.0155, alu); tubo(0.8, GT.L, 0.0176, 0.0176, gomma); tubo(GT.L - 0.004, GT.L + 0.006, 0.0176, 0.012, gomma); for (let i = 0; i < 7; i++) tubo(0.86 + 0.065 * i, 0.864 + 0.065 * i, 0.0183, 0.0183, gomma, 14);
  tubo(0.014, 0.045, 0.0165, 0.018, ferro); tubo(-0.012, 0.016, 0.004, 0.0165, ferro, 10); { const p = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.008).translate(0.014, 0.016, 0), ferro); p.rotation.z = -0.35; G1.add(p); }
  tubo(GT.c - 0.034, GT.c + 0.034, 0.0225, 0.0225, nero); for (const z of [-0.0135, 0.0135]) G1.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.036, 0.006).translate(GT.c, 0.03, z), nero)); G1.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.042, 12).rotateX(Math.PI / 2).translate(GT.c, GT.e, 0), ferro));
  const manico = fondi(G1);
  // gancio: dal perno (origine) alla punta, che sta sull'asse x a distanza g; la pancia è verso y
  const n = 22, su = [], giu = [], A = (t) => { const x = GT.g * t, y = 0.098 * Math.sin(Math.PI * Math.pow(t, 0.82)) * (1 - 0.12 * t); return [x, y]; }; for (let i = 0; i <= n; i++) { const t = i / n, p = A(t), q = A(Math.min(1, t + 0.01)), o = A(Math.max(0, t - 0.01)), dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, w = 0.0125 * (t < 0.72 ? 1 - 0.12 * t : (1 - t) / 0.28 * 0.9136); su.push([p[0] - dy / l * w, p[1] + dx / l * w]); giu.push([p[0] + dy / l * w, p[1] - dx / l * w]); }
  const sh = new THREE.Shape(); sh.moveTo(...su[0]); for (const p of su.slice(1)) sh.lineTo(...p); for (const p of giu.reverse()) sh.lineTo(...p); sh.closePath(); const G2 = new THREE.Group(); G2.add(new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelOffset: -0.002, bevelSegments: 2 }).translate(0, 0, -0.004), ferro)); G2.add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 16).rotateX(Math.PI / 2), ferro));
  return { manico, gancio: fondi(G2) };
}

// ---------------------------------------------------------------- chi lo usa
// Prima torna indietro lungo il fusto, dalla sua parte, con la motosega in mano: come chi passa dall'altro lato (traversa.js), ma senza passare di là
class Lungo extends Traversa {
  // la barra non tocca il fusto: appena partito, se è sopra si alza; poi si scosta verso chi la porta
  scansa() {
    const e = this.M.elements, m = 0.03; let su = 0, via = 0; for (let i = 0; i <= 12; i++) { const q = 0.02 + (this.barra - 0.02) * i / 12, x = e[12] + e[0] * q, y = e[13] + e[1] * q, z = e[14] + e[2] * q; for (const t of this.tronchi) { if (z < t.z0 || z > t.z1) continue; const f = (z - t.z0) / (t.z1 - t.z0 || 1), dy = y - t.y0 - (t.y1 - t.y0) * f, R = t.ra + (t.rb - t.ra) * f + m; if (Math.hypot(x, dy) >= R) continue; if (this.t < 0.9 && dy > 0.3 * R) su = Math.max(su, Math.sqrt(R * R - x * x) - dy); else via = Math.max(via, x + Math.sqrt(R * R - dy * dy)); } }
    e[13] += su; e[12] -= via;
  }
}
// da A a B [x, z] restando a x = xl nel mezzo
function fila(A, B, xl) { const dz = B[1] - A[1], l = Math.max(Math.abs(dz), Math.abs(B[0] - A[0])), n = Math.max(2, Math.round(l / 0.08)), P = [[...A]]; for (let i = 1; i <= n; i++) { const k = i / n, s = Math.abs(dz) * k, u = Math.max(0.3, Math.min(1.4, Math.abs(dz) / 2)), a = Math.abs(dz) < 0.8 ? 0 : ease(s / u), b = Math.abs(dz) < 0.8 ? 1 - k : ease((Math.abs(dz) - s) / u); let x = A[0] + (xl - A[0]) * a; x = B[0] + (x - B[0]) * b; P.push([x, A[1] + dz * k]); } return P; }

// x: { oper, tools (attrezzi.js), scene, cy(): quota dell'asse, R: raggio dove aggancia }. Tutto attorno a z = 0, dove morde. Il mondo sotto i piedi scorre di gx quando il fusto rotola
// verso di lui (il fusto resta fermo a x = 0): suolo() sposta corpo, piedi e cose a terra
export class Giratronchi {
  constructor(x) { this.x = x; this.o = x.oper; this.q = N17(); this.gx = 0; this.H = { L: null, R: null }; this.g = null; this.look = new V(); }
  forma() { if (this.g && this.g.manico.parent !== this.x.scene && this.ph) for (const m of Object.values(this.g)) this.x.scene.add(m); if (!this.g) { this.g = giratronchiMesh(); for (const m of Object.values(this.g)) this.x.scene.add(m); } return this.g; }
  via() { if (this.g) for (const m of Object.values(this.g)) { m.visible = false; this.x.scene.add(m); } this.ph = null; }
  // finito: resta a terra dove l'ha messo, col gruppo che segue il terreno (origine in x, z)
  lascia(gruppo, x, z) { const T = this.Tg.clone(); T.elements[12] -= x; T.elements[14] -= z; this.posaG(T, 0, 0.6); for (const m of Object.values(this.g)) gruppo.add(m); this.ph = null; }
  spalla(q, s) { const O = this.o, u = O.H0[s + ' UpperArm'].clone().sub(O.H0.Spine2); return u.applyMatrix4(O.chest(q, new M4(), q[ANCA] || 0)); }
  get arto() { return this.o.La + this.o.Lb; }

  // corsa della leva col fusto all'altezza y: in su finché ci arriva con le braccia distese e un passo dal fusto, poi giù di una corsa
  corsa(y) {
    const R = this.x.R, S = [-(R + 0.4), 1.4]; let b0 = -40 * RD; for (let b = 24 * RD; b > -40 * RD; b -= RD) { const p = presaGT(b, R).mani[1]; if (Math.hypot(p[0] - S[0], p[1] + y - S[1]) < 0.95 * this.arto && p[1] + y < 1.84) { b0 = b; break; } }
    let b1 = b0 - GT.corsa; while (b1 < b0 - 20 * RD && presaGT(b1, R).mani[0][1] + y < 0.72) b1 += RD; return [b0, b1];
  }
  // manico nel mondo con la leva all'angolo b; k: gancio aperto (0 morde, 1 staccato)
  leva(b, out = new M4()) { const P = presaGT(b, this.x.R), cy = this.x.cy(); return alongM(new V(P.T[0], cy + P.T[1], 0), new V(P.u[0], P.u[1], 0), new V(P.v[0], P.v[1], 0), out); }
  gancioA(T, b, apri, out) {
    // nel sistema del manico il gancio sta sempre nello stesso posto finché morde: si calcola con la leva dritta
    const P = presaGT(b, this.x.R), dx = P.H[0] - P.P[0], dy = P.H[1] - P.P[1], a = Math.atan2(dx * P.v[0] + dy * P.v[1], dx * P.u[0] + dy * P.u[1]) + apri * 16 * RD; return out.copy(T).multiply(new M4().makeTranslation(GT.c, GT.e, 0)).multiply(new M4().makeRotationZ(a)).multiply(new M4().makeRotationX(Math.PI));
  }
  posaG(T, b, apri) { const g = this.forma(); g.manico.matrix.copy(T); this.gancioA(T, b, apri, g.gancio.matrix); for (const m of Object.values(g)) { m.visible = true; m.matrixWorldNeedsUpdate = true; } }

  // Postura di chi tira con la leva all'angolo b: comincia vicino al fusto, chinato in avanti e a braccia distese; finisce col peso indietro sulla gamba arretrata e le mani al petto
  tira(b, forza, q) {
    const G1 = this.G, s = clamp((G1.b0 - b) / Math.max(0.1, G1.b0 - G1.b1), 0, 1), e = s * s * (3 - 2 * s), m = presaGT(b, this.x.R).mani, cy = this.x.cy(), H = [(m[0][0] + m[1][0]) / 2, cy + (m[0][1] + m[1][1]) / 2]; q.fill(0);
    q[YAW] = 90; q[LEAN] = mix(9, -8, e) - 6 * forza; q[PH] = mix(0.862, 0.775, e) - 0.03 * forza; q[TWIST] = mix(-4, 7, e); q[EL] = mix(30, 44, e); q[ER] = mix(34, 50, e); q[CL] = mix(8, 2, e); q[CR] = mix(10, 2, e); q[LA] = 0.12; q[LF] = 0.2; q[RA] = -0.14; q[RF] = -0.3;
    const S = this.spalla(q, 'L').add(this.spalla(q, 'R')).multiplyScalar(0.5), A = this.arto * mix(0.955, 0.6, e), dy = clamp(S.y - H[1], -A * 0.97, A * 0.97); q[PX] = H[0] - Math.sqrt(A * A - dy * dy) - S.x; q[PZ] = 0.02 - S.z; return q;
  }
  // piedi di chi tira: il sinistro davanti, dove la gamba arriva distesa a fine corsa e il fusto non lo raggiunge rotolando; il destro dietro, sotto il peso di quando si è tirato indietro
  piediT() { const G1 = this.G, ro = G1.y * (G1.b0 - G1.b1), f = Math.min(-(this.x.R + 0.09 + ro), this.tira(G1.b1, 0.3, this.qf || (this.qf = N17()))[PX] + 0.43 - ro); return { L: { x: f, z: -0.13, d: 99, up: 0 }, R: { x: f - 0.46, z: 0.18, d: 58, up: 0 } }; }
  // chinato con le mani in W (punto di mezzo): prima si piega la schiena, poi il bacino gira sulle anche (17° numero), infine cedono le ginocchia
  chino(W, yaw, q, up = 0.47, ph = 0.8) {
    q.fill(0); q[YAW] = yaw; q[LA] = 0.17; q[RA] = -0.17; q[LF] = 0.14; q[RF] = -0.14; q[EL] = q[ER] = 22; const mid = () => this.spalla(q, 'L').add(this.spalla(q, 'R')).multiplyScalar(0.5); let a = 0, b = 1; for (let i = 0; i < 16; i++) { const k = (a + b) / 2; q[LEAN] = 84 * Math.min(1, 1.5 * k); q[ANCA] = 36 * clamp((k - 0.3) / 0.5, 0, 1); q[PH] = ph - 0.1 * clamp(k / 0.6, 0, 1) - 0.26 * clamp((k - 0.68) / 0.32, 0, 1); if (mid().y > W.y + up) a = k; else b = k; }
    const m = mid(), f = [Math.sin(yaw * RD), Math.cos(yaw * RD)]; q[PX] += W.x - f[0] * 0.06 - m.x; q[PZ] += W.z - f[1] * 0.06 - m.z; return q;
  }
  // giro della mano attorno al manico col polso più vicino alla spalla, nella postura q
  giroM(s, T, h, q) { const S = this.spalla(q, s); let b = 1e9, ro = 0; for (let a = 0; a < 360; a += 10) { const d = this.o.grip(s === 'R' ? 'R2' : 'L', T, h, a, {}).W.distanceTo(S); if (d < b) { b = d; ro = a; } } return ro; }
  mix(a, b, k, out = this.q) { for (let i = 0; i < 17; i++) out[i] = mix(a[i], b[i], k); out[YAW] = a[YAW] + wrapD(b[YAW] - a[YAW]) * k; return out; }

  // ---------------------------------------------------------------- le fasi
  // G: Girata; M: motosega in mano adesso; tronchi: tratti di fusto da non toccare con la barra; barra: quanto è lunga; muro: dove possono stare i piedi. Prima va al posto e
  // posa la motosega un po' in disparte, dove il fusto non arriva rotolando. fune: poi non prende il giratronchi, resta 'pronto' (lo gira col verricello, girofune.js)
  comincia(G, { M, tronchi, barra, muro, alza, lento, fune = false }) {
    this.fune = fune; this.G = G; this.gx = 0; this.fz = this.apri = 0; const O = this.o, R = this.x.R, rotola = G.hb * G.meta(), C = O.carry, u = 172 * RD, X = [Math.sin(u + Math.PI), Math.cos(u + Math.PI)], xs = -(R + 0.84 + rotola), zs = 0.8;
    this.Mg = this.x.tools.rest(new M4().makeBasis(new V(X[0], 0, X[1]), UP, new V(-X[1], 0, X[0])).setPosition(xs + X[0] * 0.22, 0, zs + X[1] * 0.22)); this.Mp = new M4(); const W = new V(); for (const s of 'LR') W.addScaledVector(O.rest[s].W.clone().applyMatrix4(O.adj[s]).applyMatrix4(this.Mg), 0.5); this.qg = this.chino(W, 8, N17());
    const q = Float64Array.from(C.p); this.q.fill(0); q[PX] = this.qg[PX]; q[PZ] = this.qg[PZ] - 0.04; q[YAW] = 8; const E = new M4().compose(C.pos, C.rot, new V(1, 1, 1)).premultiply(new M4().makeRotationY(8 * RD).setPosition(q[PX], 0, q[PZ]));
    this.T = new Lungo(O, { M, lato: -1, r: R, alto: 0, via: 'lungo', a: fila([O.p[PX], O.p[PZ]], [q[PX], q[PZ]], Math.min(-(R + 0.62), q[PX] + 0.2)), arrivo: () => ({ M: E, q }), muro, tronchi, barra, alza, lento }); this.Tg = this.aTerra(); const [b0, b1] = this.corsa(G.y); G.campo(b0, b1); G.b = b0; this.ph = 'cammina'; this.t = 0;
  }
  // giratronchi a terra accanto al fusto: la punta verso il piede, l'impugnatura vicina a chi lo prende; e la postura per prenderlo
  aTerra() { const xt = -(this.x.R + 0.36), T = alongM(new V(xt, 0.03, 1.55), new V(0, 0, -1), new V(1, 0.15, 0), new M4()); this.qa = this.chino(new V(xt, 0.05, 1.55 - (GT.mani[0] + GT.mani[1]) / 2), 24, N17()); return T; }
  salta() { if (this.ph === 'cammina') { const E = this.T.arrivo(); this.Mp.copy(E.M); this.o.place(E.q, { wall: this.x.R + 0.1, lato: 1 }); this.next('posaS'); } }
  // giro delle mani sul manico: a terra e con la leva in tre punti della corsa
  giri() {
    const G1 = this.G, q = N17(), P = [0, 0.5, 1].map((s) => { const b = mix(G1.b0, G1.b1, s), T = this.leva(b, new M4()); this.tira(b, 0.4, q); return ['L', 'R'].map((k, i) => this.giroM(k, T, GT.mani[i], q)); }), t = ['L', 'R'].map((k, i) => this.giroM(k, this.Tg, GT.mani[i], this.qa)); this.ro = { t, P };
  }
  roA(i, b) { const G1 = this.G, s = clamp((G1.b0 - b) / Math.max(0.1, G1.b0 - G1.b1), 0, 1) * 2, k = Math.min(1, Math.floor(s)), A = this.ro.P; return A[k][i] + wrapD(A[k + 1][i] - A[k][i]) * (s - k); }
  next(ph) { if (ph === 'posa') this.Tg = this.aTerra(); this.ph = ph; this.t = 0; this.q0 = N17(); this.q0.set(this.o.p); this.q0[ANCA] = ph === 'posaS' ? 0 : this.q[ANCA]; this.T0 = this.g && this.g.manico.visible ? this.g.manico.matrix.clone() : this.Tg.clone(); if (ph === 'tira') this.piedi = this.piediT(); }
  // tornato alla motosega (Mg, qg: dove sono adesso) dopo aver girato il fusto con la fune
  alSega(Mg, qg) { this.Mg = Mg; this.qg = qg; const O = this.o; this.H0 = {}; for (const s of 'LR') this.H0[s] = { W: this.spalla(O.p, s).add(new V(0, -0.5, 0.06)) }; this.q.fill(0); this.next('alSega'); }
  // smette: posa l'attrezzo e riprende la motosega
  basta() { if (this.ph === 'tira') this.next('posa'); }

  // il suolo è scorso di d verso destra rispetto al fusto: con lui i piedi, il corpo e quello che sta a terra
  suolo(d) { this.gx += d; const O = this.o; O.p[PX] += d; if (O.to) O.to[0] += d; if (O.anc) O.anc.x += d; O.sp = null; for (const f of Object.values(O.feet)) { f.x += d; f.fx += d; if (f.q) f.q.x += d; } this.q0[PX] += d; this.Tg.elements[12] += d; this.Mg.elements[12] += d; this.qa[PX] += d; this.qg[PX] += d; if (this.piedi) for (const s of 'LR') this.piedi[s].x += d; if (this.ph !== 'tira') this.T0.elements[12] += d; }

  dice(hands, saw, piedi) { return { pose: this.q.subarray(0, 16), anca: this.q[ANCA], hands, saw, piedi }; }
  // dt; dito, gas: comandi della leva. Restituisce { pose, hands, saw, piedi, look } da dare al corpo; ph 'finito' quando ha di nuovo la motosega in mano
  tick(dt, dito, gas) {
    const G1 = this.G, H = this.H; this.t += dt; const t = this.t; H.L = H.R = null; let piedi = null; const sega = { a: null, b: null, k: 0 }, tubo = (T, i, ro) => ({ T, h: GT.mani[i], ro, mine: true });
    if (this.ph === 'cammina') {
      this.T.tick(dt); if (!this.fune) this.posaG(this.Tg, 0, 0.6); this.look.set(this.T.x, 0.9, this.T.z); if (this.T.done) { this.Mp.copy(this.T.M); this.next('posaS'); } return { pose: this.T.P, hands: null, saw: this.T.M, piedi: null, passi: this.T.passi, gaze: this.T.gaze };
    } else if (this.ph === 'posaS') {
      const D = 1.05, k = ease(t / D); this.mix(this.q0, this.qg, ease(t / (0.96 * D))); if (!this.fune) this.posaG(this.Tg, 0, 0.6); lerpM(this.Mp, this.Mg, k, this.Ms || (this.Ms = new M4())); this.look.set(this.Mg.elements[12], 0.2, this.Mg.elements[14]); if (t >= D) { if (this.fune) this.next('pronto'); else { this.giri(); this.next('prende'); } } return this.dice(null, this.Ms, null);
    } else if (this.ph === 'pronto') { return this.dice(null, this.Mg, null);
    } else if (this.ph === 'alSega') {
      // tornato alla motosega: si china e la impugna
      const D = 0.95, k = ease(t / D); this.mix(this.q0, this.qg, k); ['L', 'R'].forEach((s, i) => { H[s] = { a: this.H0[s], b: null, k: ease((t - 0.25 - 0.05 * i) / (D - 0.3)) }; }); this.look.set(this.Mg.elements[12], 0.1, this.Mg.elements[14]); if (t >= D) { this.ph = 'finito'; H.L = H.R = null; }
    } else if (this.ph === 'prende') {
      // lascia la motosega e, ancora chinato, si gira a prendere il giratronchi
      const D = 0.95, k = ease(t / D), su = Math.sin(Math.PI * k); this.mix(this.q0, this.qa, k); this.q[LEAN] -= 20 * su; this.q[PH] += 0.1 * su; this.q[ANCA] *= 1 - 0.4 * su; this.posaG(this.Tg, 0, 0.6); ['L', 'R'].forEach((s, i) => { const g = ease((t - 0.06 * i) / (D - 0.12)); H[s] = { a: null, b: tubo(this.Tg, i, this.ro.t[i]), k: g, su: 0.1 }; }); this.look.set(this.Tg.elements[12], 0.1, 0.5); if (t >= D) this.next('aggancia');
    } else if (this.ph === 'aggancia') {
      // si rialza girandosi verso il fusto, porta la punta sul fusto e il gancio dall'altra parte
      const D = 1.35, k = ease(t / D), T1 = this.leva(G1.b0, new M4()), T = new M4(), q1 = this.tira(G1.b0, 0, N17()), h = this.x.tools.shift(this.T0, GT.mani[0], T1, GT.mani[0], k, T); this.mix(this.q0, q1, ease(t / (0.92 * D))); T.elements[13] += 0.12 * Math.sin(Math.PI * k); this.posaG(T, G1.b0, 1 - ease((t - D + 0.3) / 0.28));
      ['L', 'R'].forEach((s, i) => { H[s] = { a: tubo(T, i, this.ro.t[i] + wrapD(this.roA(i, G1.b0) - this.ro.t[i]) * k), b: null, k: 0 }; }); if (t > 0.25) { this.piedi = this.piedi || this.piediT(); piedi = this.piedi; } this.look.set(0, this.x.cy(), 0); if (t >= D) { this.piedi = null; this.next('tira'); this.x.colpo('appoggia'); }
    } else if (this.ph === 'tira') {
      // a ogni nuova presa la corsa si rifà con l'altezza del fusto di adesso, e i piedi arretrano quanto serve
      if (!G1.preso && G1.wl > 0.05) { const [b0, b1] = this.corsa(G1.y); if (Math.abs(b0 - G1.b0) > 3 * RD && G1.b < b0) { G1.campo(b0, b1); this.giri(); } const p = this.piediT(); if (Math.abs(p.L.x - this.piedi.L.x) > 0.1) this.piedi = p; }
      const y0 = G1.y; G1.passo(dt, dito, gas); if (G1.dx) { this.suolo(G1.dx); this.x.rotola(G1.dx); } if (y0 !== G1.y) this.x.quota(G1.y);
      this.fz = (this.fz || 0) + (clamp(G1.F / GT.F, 0, 1) - (this.fz || 0)) * (1 - Math.exp(-dt * 9)); const T = this.leva(G1.b, new M4()); this.tira(G1.b, this.fz, this.q); this.apri = (this.apri || 0) + ((G1.wl > 0.05 ? 1 : 0) - (this.apri || 0)) * (1 - Math.exp(-dt * 12)); this.posaG(T, G1.b, 0.45 * this.apri);
      ['L', 'R'].forEach((s, i) => { H[s] = { a: tubo(T, i, this.roA(i, G1.b)), b: null, k: 0 }; }); piedi = this.piedi; this.look.set(0.02, this.x.cy() + this.x.R * 0.6, 0); if (G1.finita) this.next('posa');
    } else if (this.ph === 'posa') {
      // sgancia, si gira e lo rimette a terra
      const D = 1.25, k = ease(t / D), T = new M4(); this.x.tools.shift(this.T0, GT.mani[0], this.Tg, GT.mani[0], k, T); T.elements[13] += 0.16 * Math.sin(Math.PI * Math.min(1, 1.3 * k)); this.mix(this.q0, this.qa, ease(t / (0.95 * D))); this.posaG(T, G1.b, ease(t / 0.25)); ['L', 'R'].forEach((s, i) => { const r0 = this.roA(i, G1.b); H[s] = { a: tubo(T, i, r0 + wrapD(this.ro.t[i] - r0) * k), b: null, k: 0 }; }); this.look.set(this.Tg.elements[12], 0.1, 0.5); if (t >= D) this.next('riprende');
    } else if (this.ph === 'riprende') {
      // le mani tornano sulla motosega
      const D = 0.95, k = ease(t / D), su = Math.sin(Math.PI * k); this.mix(this.q0, this.qg, k); this.q[LEAN] -= 20 * su; this.q[PH] += 0.1 * su; this.q[ANCA] *= 1 - 0.4 * su; this.posaG(this.Tg, 0, 0.6); ['L', 'R'].forEach((s, i) => { H[s] = { a: tubo(this.Tg, i, this.ro.t[i]), b: null, k: ease((t - 0.05 * (1 - i)) / (D - 0.1)), su: 0.1 }; }); this.look.set(this.Mg.elements[12], 0.1, this.Mg.elements[14]); if (t >= D) { this.ph = 'finito'; H.L = H.R = null; }
    }
    return this.dice(H.L || H.R ? H : null, this.Mg, piedi);
  }
}
