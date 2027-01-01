// Il tirfor in mano a chi abbatte. Le fasi comuni col verricello (fascia, pertica, cammino, carrucola) sono in tiro.js, qui c'è quello che cambia:
// la matassa di fune d'acciaio nella sinistra e il manico nella destra, il tirfor già posato all'ancoraggio, la fune infilata, e la leva.
// Gesti dai fotogrammi di video veri (Tractel, «Easy set-up and use»; S. Jacobi, «Griphoist in Action»): sta in piedi accanto al tirfor, coi piedi
// larghi lungo la fune e fermi; le due mani vicine, una sopra l'altra, in cima al manico. Spingendo verso il carico si gira col petto da quella
// parte e distende le braccia; tirando indietro torna di fianco. Un'andata dura circa un secondo.
// w (verricello.js): tf vero, Cp perno a terra, Cf verso della fune, Cs da che parte sta lui, Sp asse dell'ancoraggio alla quota della cinghia,
// gamba lunghezza della cinghia fuori dal legno, verso() prossimo punto della fune, corda() il tirfor (tirfor.js)
import * as THREE from 'three';
import { alongM, setPos, lerpM, clamp, ease, mix, wrapD, UP, RD } from './attrezzi.js';
import { tirforMesh, TU, FERRO } from './tirfor3d.js';
import { LV } from './tirfor.js';
import { chino, arriva } from './postura.js';

const V = THREE.Vector3, M4 = THREE.Matrix4, _a = new M4(), _b = new M4(), _c = new M4();
const [PX, PZ, PH, YAW, LEAN, SIDE, TWIST] = [...Array(16).keys()], [LA, LF, RA, RF] = [12, 13, 14, 15];
const FERMO = [0, 0, 0.9, 0, 5, 0, 0, 0, 20, 20, 0, 0, 0.12, 0.08, -0.12, 0.02], PORTO = Object.assign(FERMO.slice(), { [LEAN]: 7, [SIDE]: -1.5 }), mj = (t) => { t = clamp(t, 0, 1); return t * t * t * (10 + t * (6 * t - 15)); };
const fw = (y) => new V(Math.sin(y * RD), 0, Math.cos(y * RD)), lf = (y) => new V(Math.cos(y * RD), 0, -Math.sin(y * RD)), yawOf = (x, z) => Math.atan2(x, z) / RD, one = new V(1, 1, 1);
export const PRESA = 0.33; // dove tiene il manico portandolo (m dal fondo)
const R_MAT = 0.205; // raggio della matassa

export const metodi = {
  makeTF() {
    const g = this.g; if (!this.tf) { this.tf = tirforMesh(); for (const m of Object.values(this.tf)) { m.visible = false; this.scene.add(m); } }
    for (const c of [this.cA, this.cB, this.cC]) { const m = c.mesh; if (!m.userData.m0) m.userData.m0 = m.material; m.material = this.w.tf ? FERRO : m.userData.m0; c.r = this.w.tf ? 0.0082 : 0.0065; c.l = this.w.tf ? 0.1 : 0.08; c.piega = this.w.tf ? 0.95 : 0.84; }
  },
  // tirfor già all'ancoraggio con la sua cinghia: ce l'ha portato prima (27 kg, in un viaggio a parte). La fune ancora non c'è
  posaTF() { const k = this.tf; this.kc = 1; this.sck = null; this.tk = 0; k.corpo.visible = k.leva.visible = k.leva2.visible = true; k.manico.visible = k.matassa.visible = true; k.manico.userData.apri(0); k.matassa.userData.quanta(1); k.resto.visible = false; this.tubo = 'mano'; this.fatto = 0; this.posata = this.rc = null; this.macchina(); },
  hideTF() { if (this.tf) for (const m of Object.values(this.tf)) m.visible = false; this.tubo = null; this.tk = null; },

  // ---------------------------------------------------------------- la macchina
  // Con la fune lenta sta appoggiata a terra; quando si tende si alza e si mette in linea fra la cinghia e il prossimo punto della fune
  macchina() {
    const w = this.w, k = this.tf, f = w.corda(), T = f ? f.T : 0, k0 = clamp((T - 150) / 1100, 0, 1); this.tk = this.tk == null ? k0 : this.tk + (k0 - this.tk) * 0.14; const e = ease(this.tk), u1 = w.verso().sub(w.Sp).normalize(), p1 = w.Sp.clone().addScaledVector(u1, w.C.r + w.gamba), u = w.Cf.clone().lerp(u1, e).normalize(), p = w.Cp.clone().lerp(p1, e);
    if (!(this.w.yankT > 0)) this.pin = p; else this.pin = w.Cp.clone(); alongM(this.pin, u, UP, k.corpo.matrix); k.corpo.matrixWorldNeedsUpdate = true; this.u = u; this.bocca = new V(TU.bocca, 0, 0).applyMatrix4(k.corpo.matrix);
    // la leva che non si usa resta dov'era; quando ci si sposta il manico ci va incontro
    const a = f ? f.a : LV.max - 4 * RD, tr = f ? f.tr : 0; if (!this.lv) this.lv = [a, TU.a2]; const n = tr < 0.5 ? 0 : 1, solo = tr === 0 || tr === 1; if (solo) this.lv[n] = a; else this.lv[1 - n] += 0, this.lv[tr > 0.5 ? 1 : 0] += (a - this.lv[tr > 0.5 ? 1 : 0]) * 0.12;
    const at = (P, q, o) => { o.copy(k.corpo.matrix).multiply(_a.makeTranslation(P[0], P[1], 0)).multiply(_a.makeRotationZ(Math.PI / 2 - q)); return o; }; at(TU.P1, this.lv[0], k.leva.matrix); at(TU.P2, this.lv[1], k.leva2.matrix); k.leva.matrixWorldNeedsUpdate = k.leva2.matrixWorldNeedsUpdate = true; return k;
  },
  // manico infilato sulla leva; mentre lo sposta da una all'altra (tr) lo sfila, lo porta di là e lo rinfila
  manicoSu(out) {
    const k = this.tf, f = this.w.corda(), tr = f ? f.tr : 0, su = (m, d, o) => o.copy(m).multiply(_a.makeTranslation(TU.r0 + d, 0, 0)); if (tr === 0) return su(k.leva.matrix, 0, out); if (tr === 1) return su(k.leva2.matrix, 0.01, out);
    const via = 0.15 * ease(tr / 0.3) * (1 - ease((tr - 0.7) / 0.3)), z = ease((tr - 0.28) / 0.44); return lerpM(su(k.leva.matrix, via, _b), su(k.leva2.matrix, via + 0.01, _c), z, out);
  },
  setManico(m) { const g = this.tf.manico; g.matrix.copy(m); g.matrixWorldNeedsUpdate = true; g.visible = true; },

  // ---------------------------------------------------------------- portare fune e manico
  sopraL() { if (this.roL0 == null) { const T = alongM(new V(), new V(0, 0, 1), UP, new M4()); let b = -9; for (let a = 0; a < 360; a += 5) { const y = this.oper.grip('L', T, 0, a, {}).W.y; if (y > b) { b = y; this.roL0 = a; } } } return this.roL0; },
  // manico chiuso nella destra, orizzontale lungo il fianco; matassa appesa alla sinistra
  carryTF() {
    const O = this.oper, P = this.tools.pose, y = P[YAW], f = fw(y), l = lf(y), an = this.an(), sw = this.dondolo(an, 'R', 1), sl = this.dondolo(an, 'L', 0.7), SR = this.tools.punto('R UpperArm'), SL = this.tools.punto('L UpperArm');
    const WR = SR.clone().addScaledVector(l, -0.1).addScaledVector(f, 0.05 + 0.5 * sw).add(new V(0, -0.53, 0)), T = alongM(new V(), new V(f.x, 0.1 - 0.35 * sw, f.z), UP, new M4()), ro = this.tools.above(), g = O.grip('R2', T, 0, ro, {}); setPos(T, WR.clone().sub(g.W));
    const WL = SL.clone().addScaledVector(l, 0.16).addScaledVector(f, 0.03 + 0.4 * sl).add(new V(0, -0.53, 0)), TL = alongM(new V(), f, UP, new M4()), rl = this.sopraL(), gl = O.grip('L', TL, 0, rl, {}); setPos(TL, WL.clone().sub(gl.W)); this.hand = new V().setFromMatrixPosition(TL).addScaledVector(UP, -1.7 * R_MAT).addScaledVector(f, -0.1);
    return { R: { T, h: 0, ro, mine: true }, L: { T: TL, h: 0, ro: rl, mine: true }, m: T.clone().multiply(_a.makeTranslation(-PRESA, 0, 0)) };
  },
  // la matassa pende dalla mano sinistra e si assottiglia man mano che la fune resta a terra
  matassaIn(TL) { const k = this.tf.matassa, e = TL.elements, f = new V(e[0], 0, e[2]).normalize(), c = new V(e[12], e[13] - R_MAT * 1.02, e[14]); alongM(c, f, UP, k.matrix); this.mm = k.matrix.clone(); k.matrixWorldNeedsUpdate = true; k.visible = true; const p = this.path, q = p && ['porta', 'portaB'].includes(this.s.ph) ? p.s / Math.max(p.len, 1) : 0, B = this.w.B; this.fatto = Math.max(this.fatto || 0, B ? this.s.ph === 'porta' ? 0.5 + 0.5 * q : 0.5 * q : q); k.userData.quanta(1 - 0.62 * this.fatto); },
  // Con due mani da usare la matassa si posa: a terra alla sua sinistra, piatta. O: posizione dei piedi (base.su), M: dove sta quando è posata, presa: il bordo da cui la tiene
  postoMatassa(su, yaw, a = 0.5, av = 0.06) { const f = fw(yaw), l = lf(yaw), c = new V(su[PX], 0.045, su[PZ]).addScaledVector(l, a).addScaledVector(f, av), M = alongM(c, f, UP, new M4()).multiply(_b.makeRotationX(-Math.PI / 2)); return { M, presa: c.clone().addScaledVector(l, -R_MAT * 0.92).setY(0.085) }; },
  // k: 0 in mano, 1 a terra. Scende tenuta per il bordo, e si corica quando tocca
  posaMatassa(TL, G, k) {
    this.matassaIn(TL); if (k <= 0) { this.posata = null; return; } const m = this.tf.matassa; lerpM(this.mm, G.M, k, m.matrix); m.matrix.elements[13] = Math.max(m.matrix.elements[13], 0.045 + R_MAT * (1 - ease(clamp((k - 0.45) / 0.55, 0, 1)))); m.matrixWorldNeedsUpdate = true; this.posata = new V().setFromMatrixPosition(m.matrix);
  },
  // dove arriva la fune che sta srotolando: alla mano, o alla matassa posata
  capo() { return this.w && this.w.tf && this.posata ? this.posata : this.palm('L'); },
  // posto della matassa avanzata, a terra dietro il tirfor dalla parte opposta a lui, e del manico mentre infila la fune
  restoTF() { const w = this.w, k = this.tf, c = w.Cp.clone().addScaledVector(w.Cf, -0.02).addScaledVector(w.Cs, -0.6).setY(0.035); k.matassa.visible = false; k.resto.visible = true; k.resto.userData.quanta(0.38); alongM(c, w.Cf, UP, _a); k.resto.matrix.copy(_a).multiply(_b.makeRotationX(Math.PI / 2)); k.resto.matrixWorldNeedsUpdate = true; this.rc = c; },
  // Dove sta mentre infila la fune: di fianco al tirfor, girato verso di lui. Posture: posa il manico alla sua destra, infila nella bocca, tira di là
  postoMontaTF() {
    const w = this.w, O = this.oper, yaw = yawOf(-w.Cs.x, -w.Cs.z), f = fw(yaw), l = lf(yaw), at = (a, y = 0.2) => w.Cp.clone().addScaledVector(w.Cf, a).setY(y), base = chino(O, { W: at(0.4), yaw, a: 0.18, s: 0, base: FERMO, av: 6 }), F = base.F, lat = (p) => (p.x - base.su[PX]) * l.x + (p.z - base.su[PZ]) * l.z, su = (W) => arriva(O, { W, F, yaw, base: FERMO, torci: clamp(lat(W) * 60, -32, 32) });
    const M = alongM(new V(base.su[PX], 0.02, base.su[PZ]).addScaledVector(l, -0.42).addScaledVector(f, -0.12), f, UP, new M4()), H1 = new V(PRESA, 0.05, 0).applyMatrix4(M), mt = this.postoMatassa(base.su, yaw, 0.52, -0.02); return { q: base.q, F, su: base.su, yaw, M, mt, giu: su(H1.clone().lerp(mt.presa, 0.5).addScaledVector(f, 0.05)), bocca: su(at(TU.bocca + 0.05, 0.2)), dietro: su(at(0.1, 0.2)), W1: at(TU.bocca + 0.05, 0.17), W2: at(0.1, 0.19) };
  },
  // Chinato accanto al tirfor: posa manico e matassa ai due lati, infila la punta nella bocca, tira la fune a mano da dietro (di qua la matassa finisce, di là si ammucchia) e chiude le ganasce; poi riprende il manico
  montaTF(dt, J, H, t) {
    const w = this.w, S = this.s, G = this.q.monta, T = [1.15, 1.35, 1.95, 2.75, 3.3, 4.0], D = T[5] + 1.1, k = this.tf; this.macchina(); this.lookAt(t < 1 ? new V().setFromMatrixPosition(G.M) : t < T[3] ? G.W1 : G.W2, dt); this.corpo([[0, null], [T[0], G.giu], [T[1], G.giu], [T[2], G.bocca], [T[3] - 0.25, G.bocca], [T[3] + 0.25, G.dietro], [T[4], G.dietro], [T[5], G.giu], [D, null]], t, PORTO, PORTO);
    const c = this.carryTF(), ria = mj((t - T[5]) / 0.9), aria = t > T[5] ? ria : 1 - mj((t - 0.3) / (T[0] - 0.3)), e = new V(PRESA, 0, 0).applyMatrix4(G.M), Tg = S.Tg || (S.Tg = alongM(e, new V().setFromMatrixColumn(G.M, 0), UP, new M4())); if (S.ro2 == null) S.ro2 = this.roll('R', Tg, 0, G.giu); this.setManico(lerpM(G.M, c.m, aria, new M4())); const Tm = lerpM(Tg, c.R.T, aria, new M4()), man = { T: Tm, h: 0, ro: S.ro2 + wrapD(c.R.ro - S.ro2) * aria }; this.held = { p: new V().setFromMatrixPosition(Tm), w: t < T[0] || t > T[5] ? 1 : 0 };
    // la matassa: giù con la sinistra; poi, tirata la fune da dietro, di qua cala e di là cresce
    { const c0 = mj((t - 0.4) / (T[0] - 0.4)), pas = clamp((t - T[3]) / (T[4] + 0.1 - T[3]), 0, 1); if (t < T[3]) this.posaMatassa(c.L.T, G.mt, c0); else { if (!this.rc) this.restoTF(); k.matassa.visible = pas < 1; k.matassa.userData.quanta(0.38 * (1 - pas)); k.resto.visible = true; k.resto.userData.quanta(0.38 * Math.max(0.12, pas)); if (pas >= 1) this.posata = null; } }
    const f = fw(G.yaw), l = lf(G.yaw), la = (W, g) => () => ({ W: W.clone().addScaledVector(l, g * (0.07 + 0.015 * Math.sin(t * 5.3 + g))).addScaledVector(f, 0.012 * g * Math.sin(t * 6.1)).add(new V(0, 0.05 + 0.014 * Math.sin(t * 7.1 + 2 * g), 0)) }), tira = (g) => () => { const z = ((t - T[3]) * 1.6 + (g > 0 ? 0.5 : 0)) % 1, a = Math.sin(Math.PI * z); return { W: G.W2.clone().addScaledVector(w.Cf, -0.12 * z).addScaledVector(l, 0).add(new V(0, 0.06 + 0.05 * a, 0)).addScaledVector(f, 0.03 * g) }; };
    this.mano(H, 'R', [[0, this.was('R')], [0.12, () => man], [T[0], () => man], [T[2], la(G.W1, -1), 0.05], [T[3] - 0.25, la(G.W1, -1)], [T[3] + 0.2, tira(-1), 0.03], [T[4], tira(-1)], [T[5], () => man, 0.04], [99, () => man]], t);
    this.mano(H, 'L', [[0, this.was('L')], [0.2, () => this.carryTF().L], [0.45, () => this.carryTF().L], [T[0] - 0.05, { W: G.mt.presa.clone() }, 0], [T[2], la(G.W1, 1), 0.04], [T[3] - 0.25, la(G.W1, 1)], [T[3] + 0.2, tira(1), 0.03], [T[4], tira(1)], [T[4] + 0.6, null]], t);
    if (t > T[3] && !this.laid) this.lay(); if (t > D - 0.5) { this.vai(this.postoTira(), { v: 0.9, acc: 1.1, dec: 0.9, lato: 1.2 }); this.next('prende'); }
  },
  // col manico in mano fino al suo posto, accanto alla leva
  prendeTF(dt, J, H) { this.lookAt(this.w.Cp, dt); const a = this.sta(FERMO, FERMO), c = this.carryTF(); this.to(H, 'R', c.R, 0.3); this.setManico(c.m); this.held = { p: new V().setFromMatrixPosition(c.R.T), w: 1 }; this.macchina(); this.fatta = true; if (a) this.next('tira'); },
  // i piedi di chi pompa: larghi lungo la fune, e fermi
  piediTF() { const w = this.w, u = w.Cf, n = w.Cs, m = w.lato, y0 = yawOf(u.x, u.z), p = (a, b, d) => ({ x: w.E.x + u.x * a + n.x * b, z: w.E.z + u.z * a + n.z * b, d: y0 + m * d }), av = p(0.27, 0.02, 24), di = p(-0.25, -0.04, 80); return m > 0 ? { R: av, L: di } : { L: av, R: di }; },

  // ---------------------------------------------------------------- la leva
  // Postura per le mani in g[0] (sotto) e g[1] (sopra): petto girato verso le mani, bacino fermo sui piedi che si sposta di poco col peso
  postura(g, q, forza = 0) {
    const w = this.w, c = w.E, u = w.Cf, m = w.lato, x = (0.5 * (g[0].x + g[1].x) - c.x) * u.x + (0.5 * (g[0].z + g[1].z) - c.z) * u.z, s = clamp((x + 0.42) / 1.2, 0, 1), e = s * s * (3 - 2 * s) * 0.4 + s * 0.6, y0 = yawOf(u.x, u.z), basso = clamp(1.32 - 0.5 * (g[0].y + g[1].y), 0, 0.5), petto = mix(98, 16, e), bac = mix(66, 36, e), est = (2 * s - 1) ** 2;
    q.fill(0); q[PH] = 0.872 - 0.035 * est - 0.05 * basso - 0.012 * forza; q[YAW] = y0 + m * bac; q[TWIST] = m * (petto - bac); q[LEAN] = 7 + 15 * Math.max(0, 2 * s - 1) + 5 * Math.max(0, 1 - 2 * s) + 34 * basso + 5 * forza * Math.abs(2 * s - 1); q[8] = q[9] = 34; q[PX] = c.x + u.x * (0.3 * (s - 0.5)); q[PZ] = c.z + u.z * (0.3 * (s - 0.5)); return s;
  },
  // le braccia ci arrivano? Se no il bacino va incontro alle mani; se sono troppo vicine si scosta
  arriva(q, W) { for (let i = 0; i < 4; i++) { let dx = 0, dz = 0, n = 0; for (const s of 'LR') { const S = this.shoulder(q, s), e = W[s].clone().sub(S), l = e.length(), o = l > 0.56 ? l - 0.56 : l < 0.3 ? l - 0.3 : 0; if (!o) continue; const h = Math.hypot(e.x, e.z) || 1; dx += e.x / h * o; dz += e.z / h * o; n++; } if (!n) return; q[PX] += dx / n; q[PZ] += dz / n; } },
  presaTF(T, m) { const su = m > 0 ? 'R' : 'L', giu = m > 0 ? 'L' : 'R', at = (h) => new V(h, 0, 0).applyMatrix4(T); return { su, giu, g: [at(TU.mani[0]), at(TU.mani[1])] }; },
  // Come stanno girate le mani sul manico coi tre angoli di riferimento: si calcola una volta, poi si passa dall'uno all'altro
  giri() {
    const f = this.w.corda(), k = this.tf, R = { L: [], R: [] }, q = new Float64Array(16); for (const s of [0, 0.5, 1]) { const T = _c.copy(k.corpo.matrix).multiply(_a.makeTranslation(TU.P1[0], TU.P1[1], 0)).multiply(_a.makeRotationZ(Math.PI / 2 - (LV.min + s * (LV.max - LV.min)))).multiply(_a.makeTranslation(TU.r0, 0, 0)).clone(), p = this.presaTF(T, this.w.lato); this.postura(p.g, q); this.arriva(q, { [p.giu]: p.g[0], [p.su]: p.g[1] }); R[p.giu].push(this.roll(p.giu, T, TU.mani[0], q)); R[p.su].push(this.roll(p.su, T, TU.mani[1], q)); } return R;
  },
  pompa(dt, J, H, t) {
    const w = this.w, P = this.tools.pose, S = this.s, f = w.corda(), k = this.macchina(), m = w.lato, u = w.Cf, n = w.Cs, y0 = yawOf(u.x, u.z); this.fatta = true;
    if (!S.via) { S.via = true; S.mano = this.tubo === 'mano'; S.ro = this.giri(); S.T0 = this.tf.manico.matrix.clone(); S.fz = 0; w.done('pronto'); }
    // il manico: dalla mano alla leva, poi si allunga
    const T = new M4(); let hs = 1, ka = 1; if (S.mano) { const z = ease((t - 0.1) / 0.55); hs = ease((t - 0.62) / 0.5); ka = ease((t - 0.62) / 0.45); this.manicoSu(T); lerpM(this.along0(S.T0, S.q0), T, z, T, 0.08); if (t > 1.15) { this.tubo = 'leva'; S.mano = false; } } else this.manicoSu(T); k.manico.userData.apri(ka); this.setManico(T); this.pronta = t > (this.tubo === 'mano' ? 9 : 0.5);
    const p = this.presaTF(T, m), forza = clamp(f.sforzo() / LV.Fmax, 0, 1); S.fz += (forza * Math.min(1, Math.abs(f.w) * 2) - S.fz) * Math.min(1, dt * 6); const q = S.q || (S.q = new Float64Array(16)); this.postura(p.g, q, S.fz); const s3 = clamp(f.s, 0, 1) * 2, i3 = Math.min(1, Math.floor(s3)), giro = (s) => { const r = S.ro[s]; return r[i3] + wrapD(r[i3 + 1] - r[i3]) * (s3 - i3); }, G = {}; for (const s of 'LR') G[s] = { T, h: TU.mani[s === p.su ? 1 : 0], ro: giro(s) };
    const W = {}; for (const s of 'LR') W[s] = this.oper.grip(s === 'R' ? 'R2' : 'L', T, G[s].h, G[s].ro, {}).W; this.arriva(q, W);
    // spina tranciata, o fune lenta da tirare a mano nelle ganasce aperte (f.recupera): si china sul tirfor
    const sp = S.sp = clamp((S.sp || 0) + (f.spinaT > 0.5 || f.recupera ? dt : -dt) / 0.6, 0, 1); if (sp > 0) { const C = new V(TU.P1[0], TU.P1[1] + 0.12, 0).applyMatrix4(k.corpo.matrix); if (!S.qs) S.qs = arriva(this.oper, { W: C.clone().add(new V(0, 0.04, 0)), F: this.fermi || this.piediTF(), yaw: yawOf(-n.x, -n.z), base: FERMO }); this.mixP(Float64Array.from(q), S.qs, ease(sp), q); const e = ease(sp), a = f.spinaT || t, wg = (g) => C.clone().addScaledVector(u, 0.05 * g + 0.012 * Math.sin(a * 8 + g)).add(new V(0, 0.03 + 0.015 * Math.sin(a * 6.3 + 2 * g), 0)); for (const s of 'LR') G[s] = { a: G[s], b: { W: wg(s === p.su ? 1 : -1) }, k: e }; }
    this.mixP(S.q0, q, ease(t / 0.5)); for (const s of 'LR') {
      const g = G[s]; if (g.b) { H[s] = g; continue; } if (S.mano && s === 'R') { const c = { T, h: mix(PRESA, g.h, hs), ro: this.tools.above() + wrapD(g.ro - this.tools.above()) * hs }; H.R = { a: c, b: null, k: 0 }; } else if (S.mano) H.L = t < 0.72 ? { a: this.tools.hang('L'), b: null, k: 0 } : { a: this.tools.hang('L'), b: g, k: ease((t - 0.72) / 0.42) }; else if (S.ex || t > 0.45) { S.ex = true; H[s] = { a: g, b: null, k: 0 }; } else this.to(H, s, g, 0.45);
    }
    const tr = w.top(); this.lookAt(sp > 0.3 ? this.pin : Math.sin(t * 0.8) > 0.9 ? this.bocca : tr, dt, 4); if (J.again && J.mode !== 'verricello') this.leave();
  },
  // il manico com'era all'inizio della fase, portato dal corpo che si muove
  along0(T0, q0) { return this.tools.along(T0, q0, this.tools.pose, new M4()); },

  // ---------------------------------------------------------------- disegno: tutto quello che non è nelle mani
  drawTF(cam) {
    const k = this.tf, w = this.w, g = this.g; if (!this.fatta) this.macchina(); this.fatta = false; if (this.tubo === 'leva' && !(this.s && this.s.ph === 'tira')) { this.manicoSu(_c); this.setManico(_c); }
    // cinghia attorno all'ancoraggio, fino al perno
    const p = this.pin, key = [p.x, p.y, p.z].map((v) => Math.round(v * 250)).join(); if (key !== this.sck) { this.sck = key; const z = new V().setFromMatrixColumn(k.corpo.matrix, 2); this.sling(g.sC, w.C, w.Sp.y, w.Cf, p.clone().addScaledVector(z, 0.012), p.clone().addScaledVector(z, -0.012), 0.055, 1); } g.sC.visible = this.up;
    // la fune esce dalla parte del perno e finisce nella matassa
    if (this.laid && this.rc) { const o = (x, y) => new V(x, y, 0).applyMatrix4(k.corpo.matrix), a = o(0.06, 0.012), b = o(-0.05, 0.03), s = w.Cs, f = w.Cf, c = this.rc, C = this.cC, e = new V(c.x, 0.035, c.z).addScaledVector(f, -0.1).addScaledVector(s, -0.18); if (!C.n) { const m = b.clone().addScaledVector(f, -0.14).addScaledVector(s, -0.1); m.y = Math.max(0.05, b.y * 0.55); C.posa([a, b, m, new V(b.x, 0.012, b.z).addScaledVector(f, -0.22).addScaledVector(s, -0.3), new V(c.x, 0.02, c.z).addScaledVector(f, -0.2).addScaledVector(s, 0.02), e]); } C.tiene('uscita', 0, a); C.tiene('uscita2', 1, a.clone().add(b.clone().sub(a).setLength(C.passo))); C.tiene('resto', -1, e); const [K, O] = this.solidi(); C.passi(this.dt || 1 / 60, K, O); C.disegna(cam); g.coda.visible = true; }
  }
};
