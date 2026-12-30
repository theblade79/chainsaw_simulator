// Accendere la motosega. La fisica dello strappo sta in cordino.js; qui ci sono chi la tiene, la leva dell'aria, il dito sulla manopola,
// i suoni e le parole.
// Come si fa davvero (istruzioni d'uso Stihl): motosega a terra in piano, freno della catena inserito, mano sinistra sul manubrio che la
// preme giù, punta del piede destro nell'impugnatura posteriore. Leva su aria chiusa a motore freddo, cordino tirato piano finché fa
// resistenza e poi di strappo, senza lasciarlo sbattere indietro. Al primo scoppietto leva a mezza aria e si continua; quando parte, un
// colpetto di gas e torna al minimo.
import * as THREE from 'three';
import { Cordino, CORSA, SCINTILLA } from './cordino.js';
import { alongM, lerpM, setPos, ease, clamp, mix, wrapD, UP, RD } from './attrezzi.js';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, one = new V(1, 1, 1), _m = new M4(), _q = new Q(), $ = (s) => document.querySelector(s);
const PX = 0, PZ = 1, PH = 2, YAW = 3, LEAN = 4, SIDE = 5, TWIST = 6, ROLL = 7, EL = 8, ER = 9, LA = 12, LF = 13, RA = 14, RF = 15;
// orologio del gioco e istante in cui il dito si è mosso davvero (s): con pochi fotogrammi al secondo uno strappo ne dura due o tre, quindi
// il cordino segue la traccia del dito e non i fotogrammi
const ora = () => performance.now() / 1000, quando = (e) => { const n = performance.now(), d = n - e.timeStamp; return (d >= 0 && d < 400 ? e.timeStamp : n) / 1000; };
const LEVE = { stop: 'STOP', marcia: 'MARCIA', mezza: 'MEZZA ARIA', chiusa: 'ARIA CHIUSA' };

export class Avviamento {
  // x: { tools, oper, scene, barG, moto(), scheda(), arm(), posto(), toPx, status(t, sec), suono, tocco(ms), fumo, finito(), port() }
  constructor(x) {
    this.x = x; this.on = false; this.ph = null; this.t = 0; this.C = {}; this.saw = new M4(); this.Mr = new M4(); this.dito = null; this.ne = 0; this.th = 0; this.parla = 0;
    this.filo = new THREE.Mesh(new THREE.CylinderGeometry(1.7e-3, 1.7e-3, 1, 7), new THREE.MeshStandardMaterial({ color: 0xc9c4b4, roughness: 0.8 })); this.filo.castShadow = true; this.filo.visible = false; this.filo.frustumCulled = false; x.barG.add(this.filo);
    this.P = new Float64Array(16); this.A = new Float64Array(16); this.B = new Float64Array(16); this.G = { ahead: new V(), top: new V(), k: 0, on: 1 }; this.Tc = new M4(); this.H = { L: null, R: null };
    for (const b of document.querySelectorAll('#avvLev button')) b.onclick = () => this.leva(b.dataset.l, true);
  }
  // motorino d'avviamento di quella motosega, con la benzina che ha in corpo
  motore(T) { const m = this.x.scheda(), k = m.nome; const c = this.C[k] || (this.C[k] = new Cordino(m, T)); c.T = T; return c; }
  leva(l, dito) { const c = this.c; if (!c || this.ph === 'via' || this.ph === 'gas') return; if (dito && l !== c.leva) { this.x.suono('leva'); this.x.tocco(15); } c.leva = l; document.querySelectorAll('#avvLev button').forEach((b) => b.classList.toggle('on', b.dataset.l === l)); if (dito) this.consiglio(); }

  // comincia: T temperatura del motore (0 freddo - 1 caldo). Va chiamato a schermo nero
  apri(T) {
    const x = this.x, s = x.posto(); this.on = true; this.pop = false; this.scatto = 0; this.str = null; this.tp = null; this.dito = null; this.ne = this.th = 0; this.stato = ''; this.ult = null; this.msgT = 0;
    // posata sul fondo, barra verso D
    const [b, h] = x.oper.base; this.Mr = setPos(new M4().makeRotationY(Math.atan2(-s.D.z, s.D.x)).multiply(_m.makeRotationZ(b)), new V(s.o.x, h, s.o.z)); this.D = s.D; this.muri = s.trunk || null;
    const old = this.c; this.c = this.motore(T); this.c.gira = false; if (old !== this.c) this.c.film = Math.max(this.c.film, 0.8 / (0.32 + 0.68 * T) * Math.min(1, T / 0.35)); this.c.s = this.c.v = this.c.w = 0; this.c.ev.length = 0; this.c.n = 0; this.leva('marcia');
    // prese nel sistema della barra: manopola, uscita del cordino, verso dello strappo (in su, un po' indietro e verso la spalla destra)
    const k = x.scheda().corda, Y = 0; this.g = new V(...k.g); this.e = new V(...k.p); this.u = new V(...((window.__avvQ || {}).uu || [-0.17, 0.95, 0.24])).normalize(); this.g.y += Y; this.gambo = this.g.clone().sub(this.e).normalize(); this.ro = null;
    this.posture(); this.saw.copy(this.alza(1)); this.next(x.oper.on ? 'giu' : 'pronto'); document.body.classList.add('avv'); this.consiglio(true);
  }
  chiudi() { this.on = false; this.ph = null; this.dito = null; document.body.classList.remove('avv'); this.filo.visible = false; const h = this.x.moto().maniglia; if (h) { h.position.set(0, 0, 0); h.quaternion.identity(); } }
  next(ph) { this.ph = ph; this.t = 0; }
  // motosega sollevata di h (0-1): appena sopra il posto dove sta a terra
  alza(h, out = new M4()) { return out.copy(this.Mr).premultiply(_m.makeTranslation(-this.D.x * 0.1 * h, 0.42 * h, -this.D.z * 0.1 * h)); }

  // postura con le due mani sulle impugnature e posture dello strappo, in basso (Qd) e in alto (Qu)
  posture() {
    const O = this.x.oper; if (!O.rest) return; const y = Math.atan2(this.D.x, this.D.z), f = this.D, l = new V(f.z, 0, -f.x), at = (a, s) => { const p = new V(a, 0, s).applyMatrix4(this.Mr); return p; }, R = this.x.arm();
    const T = window.__avvQ || {}, B0 = { pa: -0.10, ps: -0.30, la: 0.10, ls: -0.52, ...T.b }, zi = this.x.scheda().presa[0][2], imp = at(-R + 0.01, zi), sin = at(-R + B0.la, zi + B0.ls), pel = at(-R + B0.pa, B0.ps);
    this.piedi = { R: { x: imp.x, z: imp.z, d: y / RD, up: 0.02 }, L: { x: sin.x, z: sin.z, d: y / RD + 14, up: 0 } };
    const mk = (o) => { const q = new Float64Array(16); q[PX] = pel.x + f.x * (o.a || 0); q[PZ] = pel.z + f.z * (o.a || 0); q[PH] = o.ph; q[YAW] = y / RD + (o.yaw || 0); q[LEAN] = o.lean; q[SIDE] = o.side || 0; q[TWIST] = o.twist || 0; q[EL] = o.el == null ? 25 : o.el; q[ER] = o.er == null ? 40 : o.er; for (const [s, A1, F1] of [['L', LA, LF], ['R', RA, RF]]) { const p = this.piedi[s], dx = p.x - q[PX], dz = p.z - q[PZ]; q[A1] = dx * l.x + dz * l.z; q[F1] = dx * f.x + dz * f.z; } return q; };
    this.Qd = mk({ ph: 0.72, lean: 88, side: 0, twist: 4, a: 0, er: 20, el: 20, ...T.d }); this.Qu = mk({ ph: 0.78, lean: 74, side: 0, twist: -8, a: -0.03, er: 62, el: 20, ...T.u }); this.td = T.td == null ? 6 : T.td; this.tu = T.tu == null ? -38 : T.tu;
  }

  // ---- dito sulla manopola
  manopola(s = this.c ? this.c.s : 0) { return this.g.clone().addScaledVector(this.u, s).applyMatrix4(this.x.barG.matrixWorld); }
  ppm() { const p = this.manopola(), a = this.x.toPx(p.clone()), b = this.x.toPx(p.clone().add(new V(0, 0.1, 0))); return Math.max(60, Math.hypot(a[0] - b[0], a[1] - b[1]) * 10); }
  giu(e) {
    if (!this.on || this.ph !== 'pronto' || this.dito) return false; const vicino = (s) => { const o = this.x.toPx(this.manopola(s)); return Math.hypot(e.clientX - o[0], e.clientY - o[1]) < 74; };
    const s0 = vicino(this.c.s) ? this.c.s : vicino(0) ? 0 : -1; if (s0 < 0) return false; if (this.str) this.fine(); // si può riprendere la manopola anche mentre il cordino rientra
    this.dito = { id: e.pointerId, y0: e.clientY, k: 1 / this.ppm(), s0, coda: [[quando(e), s0]], fine: null }; this.c.nuovo(); this.str = { rpm: 0, ev: [], t: 0 }; this.scatto = 0; this.x.tocco(12); return true;
  }
  muovi(e) {
    const d = this.dito; if (!d || d.id !== e.pointerId) return false; const L = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    if (d.fine == null) for (const q of L.length ? L : [e]) { const t = quando(q); if (t > d.coda[d.coda.length - 1][0] + 5e-4) d.coda.push([t, Math.max(0, d.s0 + (d.y0 - q.clientY) * d.k)]); }
    return true;
  }
  su(e) { const d = this.dito; if (!d || d.id !== e.pointerId) return false; if (d.fine == null) d.fine = Math.max(quando(e), d.coda[d.coda.length - 1][0]); return true; }
  // dove il dito vuole la mano all'istante t. Alzato il dito, il braccio finisce il gesto (non può andare veloce come un dito) e poi accompagna giù
  mano(t) {
    const d = this.dito; if (!d) return null; const q = d.coda, c = this.c; while (q.length > 2 && q[1][0] <= t) q.shift(); const [a, b] = q;
    if (d.fine != null && t >= d.fine) { const s = q[q.length - 1][1]; if (c.s > s - 0.03 || t > d.fine + 0.3 || s < 0.06) { this.dito = null; return null; } return { s, v: Math.max(1, c.v) }; }
    if (!b || t <= a[0]) return { s: a[1], v: 0 }; if (t >= b[0]) return { s: b[1], v: 0 };
    return { s: mix(a[1], b[1], (t - a[0]) / (b[0] - a[0])), v: Math.max(0, (b[1] - a[1]) / (b[0] - a[0])) };
  }

  tick(dt) {
    if (!this.on) return; const c = this.c, x = this.x; this.t += dt; dt = Math.min(dt, 0.05); const adesso = ora();
    if (this.ph === 'pronto') {
      let scoppi = 0; const d = this.dito, T1 = d && d.fine == null ? Math.max(d.coda[d.coda.length - 1][0], adesso - 0.04) : adesso, Ti = Math.max(this.tp == null ? T1 - dt : this.tp, T1 - 0.4);
      for (let t = Ti; t < T1 - 1e-6 && !c.gira;) {
        const h = Math.min(0.004, T1 - t); t += h; c.passo(h, this.mano(t));
        for (const [k, v] of c.ev.splice(0)) {
          const q = t - Ti; if (this.str) { if (k === 'giro' && !this.str.ev.includes('scoppio')) this.scatto = this.str.rpm = Math.max(this.str.rpm, v); this.str.ev.push(k); }
          if (k === 'giro') { x.suono('giro', clamp(v / 900, 0.15, 1), q); x.tocco(v > 480 ? 14 : 9); } else if (k === 'scoppio') { scoppi++; x.fumo.m += 0.007 * x.scheda().cc / 59 * (0.4 + 0.6 * (1 - c.T)); } else if (k === 'fine') { x.suono('fine', 1, q); x.tocco(40); } else if (k === 'riposo') x.suono('riposo', clamp(v / 1.5, 0.2, 1), q);
        }
      }
      this.tp = T1;
      if (scoppi) { this.voce = 0.16; x.tocco(45); } this.voce = Math.max(0, (this.voce || 0) - dt); this.ne = c.w * 30 / Math.PI; this.th = this.voce > 0 ? 0.2 : 0;
      x.suono('filo', c.v > 0 ? c.v : -0.6 * c.v); if (this.str && !this.dito && !c.gira && (c.w < 3 || (this.str.t += dt) > 0.6)) { this.fine(); this.str = null; } // com'è andata si dice quando l'albero si ferma
      if (c.gira) { this.next('via'); this.dito = null; x.suono('filo', 0); x.tocco(180); this.t0 = this.ne; this.say(c.leva === 'mezza' ? 'Partita! Un colpo di gas e torna al minimo' : 'Partita!', 6); }
    } else if (this.tp = adesso, this.ph === 'via' || this.ph === 'gas') {
      // al minimo o a gas bloccato a metà; a freddo borbotta
      c.passo(dt, null); c.ev.length = 0; c.w = Math.max(c.w, 90); const blip = this.ph === 'gas' ? ease(this.t / 0.16) * (1 - ease((this.t - 0.3) / 0.75)) : 0, base = c.leva === 'mezza' && this.ph === 'via' ? 4600 : 2800, to = mix(base, 8600, blip) * (1 + 0.05 * (1 - c.T) * Math.sin(this.t * 23) * Math.sin(this.t * 7.3)); this.ne += (to - this.ne) * (1 - Math.exp(-dt * (to > this.ne ? 11 : 5))); this.th = this.ph === 'gas' ? blip : c.leva === 'mezza' ? 0.4 : 0; this.voce = 1;
      if (this.ph === 'via' && (this.t > (c.leva === 'mezza' ? 6 : 1.6))) this.gas();
      // scesa al minimo toglie il freno, sempre con la sinistra, e solo dopo la solleva
      if (this.ph === 'gas' && this.t > 0.85 && x.freno.on() && !x.freno.fa()) x.freno.togli();
      if (this.ph === 'gas' && this.t > (x.oper.on ? 1.0 : 1.1) && !x.freno.on() && !x.freno.fa()) this.next('su');
    } else if (this.ph === 'su') { c.passo(dt, null); c.ev.length = 0; this.ne += (2800 - this.ne) * (1 - Math.exp(-dt * 5)); this.th = 0; this.voce = 1; if (this.t > 0.75 && !this.uscita) { this.uscita = true; x.finito(); } } else if (this.ph === 'giu') { if (this.t > 0.2 && !x.freno.on() && !x.freno.fa()) x.freno.metti(); if (this.t > 0.95) this.next('mette'); } else if (this.ph === 'mette' && this.t > 0.6) this.next('pronto');
    this.segna(); if (this.ph !== 'su') this.uscita = false; if (this.parla > 0 && (this.parla -= dt) <= 0) this.consiglio(true);
    // motosega: si inclina un poco sotto lo strappo, trema quando gira
    const lift = this.ph === 'giu' ? 1 - ease(this.t / 0.9) : this.ph === 'su' ? ease(this.t / 0.75) : 0; this.alza(lift, this.saw); const F = this.ph === 'pronto' ? c.F : 0; this.ka = (this.ka || 0) + (F / 320 - (this.ka || 0)) * Math.min(1, dt * 18);
    const j = this.ne > 700 ? 2.2e-4 * (1 + this.th) : 0, r = () => (Math.random() - 0.5) * 2 * j; this.saw.multiply(_m.makeRotationX(0.03 * this.ka)); if (j) this.saw.premultiply(_m.makeTranslation(r(), r(), r()));
  }
  // un colpetto di gas: la leva scatta su marcia
  gas() { if (this.ph !== 'via') return; this.leva2('marcia'); this.next('gas'); this.x.tocco(60); this.say('Al minimo: toglie il freno e la riprende in mano', 4); }
  leva2(l) { this.c.leva = l; document.querySelectorAll('#avvLev button').forEach((b) => b.classList.toggle('on', b.dataset.l === l)); }
  // dove andrebbe messa la leva adesso: quel bottone ha il bordo arancione
  suggerita() { const c = this.c, l = c.leva; return c.ingolfato || l === 'stop' && c.T > 0.35 ? 'marcia' : c.T > 0.35 ? (l === 'chiusa' ? 'mezza' : l) : this.pop ? 'mezza' : 'chiusa'; }
  segna() { const s = this.ph === 'pronto' || this.ph === 'giu' || this.ph === 'mette' ? this.suggerita() : null; if (s === this.sug) return; this.sug = s; document.querySelectorAll('#avvLev button').forEach((b) => b.classList.toggle('sug', b.dataset.l === s)); }
  // subito accesa, senza strappi
  salta() { if (!this.on || this.uscita) return; this.uscita = true; this.x.finito(); }

  // ---- parole
  say(t, s = 3) { this.stato = t; this.parla = s; this.x.status(t); }
  consiglio(zitto) {
    const c = this.c, l = c.leva; if (this.parla > 0 && zitto && this.stato) return; let t;
    if (c.ingolfato) t = l === 'marcia' ? 'Ingolfata: tira ancora, deciso, per asciugarla (' + Math.round(c.phi / 1.75 * 100) + '% di benzina)' : 'Ingolfata, troppa benzina: leva su MARCIA e tira qualche volta per asciugarla';
    else if (l === 'stop') t = 'Leva su STOP: la candela è spenta, non può partire';
    else if (c.T > 0.35) t = l === 'chiusa' ? 'Il motore è caldo: con l’aria chiusa si ingolfa. Leva su MEZZA ARIA' : 'Motore caldo, niente aria chiusa: basta uno strappo deciso in su';
    else if (this.pop) t = l === 'mezza' ? 'Adesso tira: con mezza aria dovrebbe partire' : 'Ha scoppiettato: leva su MEZZA ARIA e tira ancora';
    else t = l === 'chiusa' ? 'Dito sulla manopola e uno strappo rapido in su, 40-60 cm' : 'Motore freddo: prima leva su ARIA CHIUSA';
    this.stato = ''; this.parla = 0; this.x.status(t);
  }
  // fine di uno strappo: che cosa è successo e perché
  fine() {
    const c = this.c, s = this.str; if (!s || c.gira) return; const top = c.top, ev = s.ev; if (top < 0.1) return;
    if (ev.includes('scoppietto')) { this.pop = true; this.say('Scoppietto! È quasi: leva su MEZZA ARIA e tira ancora', 5); return; }
    if (ev.includes('muore')) { this.say('È partita e si è spenta: a freddo non regge, leva su MEZZA ARIA', 4); return; }
    if (c.ingolfato || c.leva === 'stop') { this.parla = 0; this.consiglio(); return; }
    if (s.rpm < SCINTILLA) { this.say(top < 0.3 ? 'Strappo corto, ' + Math.round(top * 100) + ' cm: tira di 40-60' : this.x.scheda().cc > 100 ? 'Troppo piano: questa è dura, serve uno strappo più deciso' : 'Troppo piano: la candela fa scintilla solo con uno strappo rapido', 3.5); return; }
    if (c.T < 0.35 && c.leva === 'marcia') { this.say('Niente: a freddo senza ARIA CHIUSA la miscela è troppo magra', 3.5); return; }
    this.say(c.n + '\u00BA strappo, buono: ancora ' + (c.leva === 'chiusa' ? 'troppo poca benzina, tira di nuovo' : 'niente, tira di nuovo'), 3);
  }

  // ---- disegno: manopola, cordino, corpo. Va chiamato quando la motosega è già al suo posto
  disegna() {
    const h = this.x.moto().maniglia, s = this.c.s; if (!h) return; const off = this.u.clone().multiplyScalar(s), a = this.e, g1 = this.g.clone().add(off), d = g1.clone().sub(a).normalize(), k = clamp(s / 0.12, 0, 1); _q.setFromUnitVectors(this.gambo, d); const q = new Q().slerp(_q, k); h.quaternion.copy(q); h.position.copy(g1).sub(this.g.clone().applyQuaternion(q));
    // il cordino va dal foro del carter al gambo della manopola
    const l0 = this.g.distanceTo(a), piede = g1.clone().addScaledVector(d, -0.92 * l0), v = piede.clone().sub(a), L = v.length(); this.filo.visible = s > 0.004; if (this.filo.visible) { this.filo.position.copy(a).addScaledVector(v, 0.5); this.filo.scale.set(1, L, 1); this.filo.quaternion.setFromUnitVectors(UP, v.normalize()); }
    const e = this.x.barG.matrixWorld; alongM(g1.clone().applyMatrix4(e), new V(1, 0, 0).applyQuaternion(q).transformDirection(e), UP, this.Tc);
  }
  // postura per attrezzi.js: { pose, hands, saw, gaze, piedi }
  corpo(dt) {
    const O = this.x.oper, P = this.P, H = this.H, t = this.t, c = this.c, ph = this.ph; this.disegna(); O.goal(this.saw, { vert: true }, this.A); const A = this.A, B = this.B;
    const k = ph === 'pronto' ? 1 : ph === 'mette' ? ease(t / 0.55) : ph === 'via' ? 1 - ease((t - 0.55) / 0.6) : 0, s = ease(clamp(c.s / (CORSA * 0.95), 0, 1)); for (let i = 0; i < 16; i++) B[i] = mix(this.Qd[i], this.Qu[i], s);
    for (let i = 0; i < 16; i++) P[i] = mix(A[i], B[i], k); P[YAW] = A[YAW] + wrapD(B[YAW] - A[YAW]) * k; P[ROLL] = A[ROLL];
    if (this.ro == null || s < 0.02) this.ro = this.rollio(P); const T = { T: this.Tc, h: 0, ro: this.ro }; H.R = k > 0 ? { a: null, b: T, k } : null; H.L = null;
    this.G.ahead.copy(this.g).applyMatrix4(this.x.barG.matrixWorld); this.G.top.copy(this.G.ahead); const piedi = ['mette', 'pronto', 'via', 'gas'].includes(ph) ? this.piedi : null;
    return this.out = { pose: P, hands: H, saw: this.saw, gaze: this.G, aim: null, piedi, torci: k * mix(this.td, this.tu, s), vert: true, trunk: this.muri };
  }
  // giro della mano attorno alla manopola: quello con il braccio più dritto
  rollio(P) { const O = this.x.oper, S = O.H0['R UpperArm'].clone().sub(O.H0.Spine2).applyMatrix4(O.chest(P, new M4())); let b = 1e9, ro = 0; for (let a = 0; a < 360; a += 10) { const d = O.grip('R2', this.Tc, 0, a, {}).W.distanceTo(S); if (d < b) { b = d; ro = a; } } return ro; }

  // telecamera: davanti all'operatore, girata verso il lato del cordino, così si vede la mano che sale
  vista(port) {
    const T = window.__avvQ || {}, z = new V(0, 0, -1).transformDirection(this.Mr), D = this.D, a = (T.az == null ? 22 : T.az) * RD, d = z.multiplyScalar(Math.sin(a)).addScaledVector(D, Math.cos(a)).setY(0).normalize(), c = new V().setFromMatrixPosition(this.Mr).addScaledVector(D, -0.22);
    c.y = port ? 0.34 : 0.47; return { c, yaw: Math.atan2(d.x, d.z), pitch: T.pi == null ? 0.2 : T.pi, dist: T.di || (port ? 1.6 : 2.0) };
  }
}
