// Accendere la motosega. La fisica dello strappo sta in cordino.js; qui ci sono chi la tiene, la leva dell'aria, il dito sul cordino, i suoni
// e le parole.
// La sequenza è quella di un video di una Stihl MS 391 (24,9 s, 25 fotogrammi al secondo), misurata fotogramma per fotogramma ricostruendo
// la telecamera, e delle istruzioni d'uso Stihl. In piedi mette il freno della catena; posa la motosega a terra, coricata davanti a sé, e le
// sta sopra dalla parte del cordino: mano sinistra sul manubrio, punta del piede destro nell'impugnatura posteriore, gambe quasi diritte,
// schiena orizzontale, testa sopra il manubrio. Porta la leva su aria chiusa, preme la valvola di decompressione e tira: qualche centimetro
// piano, poi 60-70 cm in due o tre decimi di secondo. Al primo scoppietto leva a mezza aria e tira ancora. Quando parte rimette la destra
// sull'impugnatura, toglie il piede, un colpetto di gas, la solleva e solo in piedi toglie il freno.
import * as THREE from 'three';
import { Cordino, CORSA, SCINTILLA } from './cordino.js';
import { alongM, setPos, ease, clamp, mix, wrapD, UP, RD } from './attrezzi.js';
const V = THREE.Vector3, Q = THREE.Quaternion, M4 = THREE.Matrix4, _m = new M4(), _q = new Q();
const PX = 0, PZ = 1, PH = 2, YAW = 3, LEAN = 4, SIDE = 5, ROLL = 7, EL = 8, ER = 9, CL = 10, CR = 11, ANCA = 16, TORCI = 17, NQ = 18;
// orologio del gioco e istante in cui il dito si è mosso davvero (s): con pochi fotogrammi al secondo uno strappo ne dura due o tre, quindi
// il cordino segue la traccia del dito e non i fotogrammi
const ora = () => performance.now() / 1000, quando = (e) => { const n = performance.now(), d = n - e.timeStamp; return (d >= 0 && d < 400 ? e.timeStamp : n) / 1000; };
// giri: al minimo e a gas bloccato a metà, misurati dal suono del video. Col gas tutto aperto e il freno inserito la frizione slitta e trattiene il
// motore ai giri della scheda (frenata: equilibrio fra coppia del motore e frizione, calcolato da physics.js)
const MINIMO = 2800, VELOCE = 4600;
const PRONTE = ['pronto', 'leva'];
// Posture, nel sistema della motosega a terra: in piedi con la motosega in mano (s), chinato con le due mani sulle impugnature (g), con la destra sulla
// manopola (d) e a cordino tirato (u). Bacino lungo la barra dal punto fra le impugnature e verso chi guarda (m), altezza (m), verso, schiena, anca,
// di lato, torsione (gradi), spalle verso le mani, giro della sinistra sul manubrio. Partono da quelle misurate sul video (bacino a 0,80-0,84 m, schiena
// orizzontale, testa a 0,62-0,72 m sopra il manubrio, gambe quasi diritte) e sono state cercate al calcolatore, una motosega alla volta, perché
// in nessun momento un braccio o una gamba debba essere più lungo di com'è
const POSE = {
  Piccola: { s: [-0.002, -0.651, 0.879, 0.8, 9, 3, -0.3, 0, 2, 4, -49.8], g: [-0.037, -0.653, 0.783, -3.6, 51.4, 56.9, -0.9, 8.8, 12, 19.9, -66.1],
    d: [-0.028, -0.638, 0.798, 1.4, 45.5, 57.1, 1.2, 17.4, 17.1, 20, -69.9], u: [-0.012, -0.628, 0.802, -1.9, 49, 49.5, 2.5, -29.2, 10, 0, -68] },
  Media: { s: [-0.001, -0.651, 0.878, 0.6, 9, 3.1, -0.3, 0, 1.9, 4, -50.1], g: [-0.032, -0.652, 0.801, -0.1, 50, 60.2, -1.9, 4.1, 11.9, 19.8, -66],
    d: [-0.028, -0.64, 0.812, 4.4, 51.6, 53.4, -0.7, 15.4, 14, 17.7, -67.7], u: [-0.008, -0.633, 0.813, 1, 49.2, 50.5, 0.5, -31.6, 10, 0, -68.5] },
  Grande: { s: [-0.002, -0.652, 0.879, 0.7, 9, 3, -0.4, 0, 2, 4, -49.9], g: [-0.024, -0.653, 0.807, 2.7, 51.3, 60, -3.2, -0.6, 12, 18, -65.9],
    d: [-0.022, -0.638, 0.819, 6.9, 53, 53.7, -2, 9.8, 13.9, 13.9, -68], u: [-0.003, -0.633, 0.819, 3.7, 49.7, 51.7, -1.1, -31, 10, 0, -68] }
};

export class Avviamento {
  // x: { tools, oper, scene, barG, moto(), scheda(), posto(), toPx, status(t), suono, tocco(ms), fumo, finito(), freno }
  constructor(x) {
    this.x = x; this.on = false; this.ph = null; this.t = 0; this.C = {}; this.saw = new M4(); this.Mr = new M4(); this.dito = this.forse = null; this.ne = 0; this.th = 0; this.parla = 0; this.lift = 0;
    this.filo = new THREE.Mesh(new THREE.CylinderGeometry(1.7e-3, 1.7e-3, 1, 7), new THREE.MeshStandardMaterial({ color: 0xc9c4b4, roughness: 0.8 })); this.filo.castShadow = true; this.filo.visible = false; this.filo.frustumCulled = false; x.barG.add(this.filo);
    this.P = new Float64Array(NQ); this.pose = this.P.subarray(0, 16); this.B = new Float64Array(NQ); this.G = { ahead: new V(), top: new V(), k: 0, on: 1 }; this.Tc = new M4(); this.H = { L: null, R: null };
    for (const b of document.querySelectorAll('#avvLev button')) b.onclick = () => this.leva(b.dataset.l, true);
    // Il telefono a volte non dice che il dito si è alzato (strappo che esce dallo schermo, notifica, cambio di app): il cordino restava teso per sempre
    const via = (e) => { if (!e || e.touches ? !e || !e.touches.length : this.dito && e.pointerId === this.dito.id) this.perso(); }; for (const k of ['pointerup', 'pointercancel', 'touchend', 'touchcancel']) addEventListener(k, via, { capture: true, passive: true });
    addEventListener('blur', () => this.perso()); addEventListener('pagehide', () => this.perso()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.perso(); });
  }
  // il dito non c'è più: la mano accompagna il cordino a posto
  perso() { this.forse = null; const d = this.dito; if (d && d.fine == null) d.fine = Math.max(ora(), d.coda[d.coda.length - 1][0]); }
  // motorino d'avviamento di quella motosega, con la benzina che ha in corpo
  motore(T) { const m = this.x.scheda(), k = m.nome; const c = this.C[k] || (this.C[k] = new Cordino(m, T)); c.T = T; return c; }
  // la leva la muove lui, da solo quando serve; se la tocca chi gioca, da lì in poi decide chi gioca
  leva(l, dito) {
    const c = this.c; if (!c || ['via', 'gas', 'su', 'sfrena'].includes(this.ph)) return; if (dito) { this.mia = true; if (l === c.leva && !this.vuole) return; }
    if (dito && this.x.oper.on && this.ph !== 'frena') { this.vuole = l; if (this.ph === 'pronto' && !this.dito && !this.str) this.next('leva'); this.bottoni(); return; }
    if (dito) { this.x.suono('leva'); this.x.tocco(15); } this.leva2(l); if (dito) this.consiglio();
  }
  leva2(l) { this.c.leva = l; this.vuole = null; this.bottoni(); }
  bottoni() { const l = this.vuole || this.c.leva; document.querySelectorAll('#avvLev button').forEach((b) => b.classList.toggle('on', b.dataset.l === l)); }

  // comincia: T temperatura del motore (0 freddo - 1 caldo). Va chiamato a schermo nero
  apri(T) {
    const x = this.x, s = x.posto(), m = x.scheda(), O = x.oper, k = m.corda; this.on = true; this.pop = this.mia = this.partita = this.uscita = this.tieni = this.colpo = false; this.vuole = this.str = this.tp = this.dito = this.forse = this.sug = null; this.scatto = this.ne = this.th = this.voce = this.ka = 0; this.stato = ''; this.fatti = {}; this.mai = true;
    // Posata sul fondo, di traverso davanti a lui: coperchio della frizione verso chi guarda (w), barra alla sua sinistra (D). a: a metà fra le impugnature
    this.W = s.w; this.D = new V(s.w.z, 0, -s.w.x); this.muri = s.trunk || null; this.a = (m.piede[0] + k.g[0]) / 2 + 0.04; const [b, h] = O.base;
    this.Mr = setPos(new M4().makeRotationY(Math.atan2(-this.D.z, this.D.x)).multiply(_m.makeRotationZ(b)), new V(s.c.x - this.D.x * this.a, h, s.c.z - this.D.z * this.a));
    const old = this.c; this.c = this.motore(T); this.c.gira = false; if (old !== this.c) this.c.film = Math.max(this.c.film, 0.8 / (0.32 + 0.68 * T) * Math.min(1, T / 0.35)); this.c.s = this.c.v = this.c.w = 0; this.c.ev.length = 0; this.c.n = 0; this.leva2('marcia');
    // manopola, uscita del cordino, verso dello strappo: in su e un po' verso l'impugnatura posteriore, come nel video
    this.g = new V(...k.g); this.e = new V(...k.p); this.u = new V(-0.28, 0.96, 0).normalize(); this.gambo = this.g.clone().sub(this.e).normalize();
    this.posture(); this.lift = O.on ? 1 : 0; this.alza(this.lift, this.saw); this.next(O.on ? 'frena' : 'pronto'); if (!O.on) { if (!x.freno.on()) x.freno.metti(); this.leva2(this.suggerita()); } document.body.classList.add('avv'); this.consiglio(true);
  }
  chiudi() { this.on = false; this.ph = null; this.dito = this.forse = null; this.tieni = false; document.body.classList.remove('avv'); this.filo.visible = false; const h = this.x.moto().maniglia; if (h) { h.position.set(0, 0, 0); h.quaternion.identity(); } }
  next(ph) { this.ph = ph; this.t = 0; this.fatti = {}; }
  // una volta sola in questa fase, quando arriva a t secondi
  volta(k, t) { if (this.fatti[k] || this.t < t) return false; return this.fatti[k] = true; }
  // motosega in mano davanti alla pancia (h 1) o a terra (h 0), con la punta un po' più bassa
  alza(h, out = new M4()) {
    const T = [0.78, 0.2, -13], p = this.g, c = new V(p.x, p.y, 0).applyMatrix4(this.Mr); out.copy(this.Mr); if (h <= 0) return out;
    out.premultiply(_m.makeTranslation(-c.x, -c.y, -c.z)).premultiply(_m.makeRotationAxis(this.W, T[2] * h * RD)).premultiply(_m.makeTranslation(c.x - this.W.x * T[1] * h, c.y + T[0] * h, c.z - this.W.z * T[1] * h)); return out;
  }

  // posture nel mondo, piedi e bersagli della mano destra
  posture() {
    const O = this.x.oper; if (!O.rest) return; const y = Math.atan2(this.W.x, this.W.z) / RD, a0 = this.a, m = this.x.scheda(), at = (a, s) => new V(a, 0, s).applyMatrix4(this.Mr), T = POSE[m.nome];
    const mk = ([a, s, ph, yaw, lean, anca, side, torci, cl, cr, roll], el, er) => { const q = new Float64Array(NQ), p = at(a0 + a, s); q[PX] = p.x; q[PZ] = p.z; q[PH] = Math.min(ph, O.hMax); q[YAW] = y + yaw; q[LEAN] = lean; q[SIDE] = side; q[ROLL] = roll; q[EL] = el; q[ER] = er; q[CL] = cl; q[CR] = cr; q[ANCA] = anca; q[TORCI] = torci; return q; };
    this.Qs = mk(T.s, 24, 34); this.Qg = mk(T.g, 22, 24); this.Qd = mk(T.d, 25, 15); this.Qu = mk(T.u, 25, 65);
    // piedi: punta del destro nell'impugnatura (infilata sopra il ponte, sotto il grilletto), sinistro mezzo passo indietro
    const z = m.presa[0][2], P1 = at(m.piede[0], z - 0.04), P0 = at(m.piede[0] - 0.02, -0.38), L = at(a0 + 0.14, -0.715); this.piedi = { L: { x: L.x, z: L.z, d: y + 12, up: 0 }, R: { x: P0.x, z: P0.z, d: y - 6, up: 0 } }; this.piediD = { L: this.piedi.L, R: { x: P1.x, z: P1.z, d: y, up: m.piede[1], alza: 0.03 } };
    // bersagli della destra: leva dell'aria e valvola di decompressione, toccate con la punta dell'indice
    const tocca = (p, F, N) => ({ P: new V(...p), F0: new V(...F), N0: new V(...N), P0: new V(...p), N: new V(), F: new V(), dito: true }); this.tLeva = tocca(m.levaP, [0.25, -0.6, 0.76], [0.05, 0.78, 0.62]); this.tValv = m.valvola && tocca(m.valvola, [0.1, -0.62, 0.78], [0, 0.78, 0.62]);
    this.roD = this.rollio(this.Qd, this.terna(0, this.Mr)); this.roU = this.rollio(this.Qu, this.terna(0.62, this.Mr)); this.tMan = { T: this.Tc, h: 0, ro: this.roD };
  }
  // giro della destra attorno alla manopola T con il braccio più dritto
  rollio(P, T) { const O = this.x.oper, S = O.H0['R UpperArm'].clone().sub(O.H0.Spine2).applyMatrix4(O.chest(P, new M4(), P[ANCA], P[TORCI])); let b = 1e9, ro = 0; for (let a = 0; a < 360; a += 5) { const d = O.grip('R2', T, 0, a, {}).W.distanceTo(S); if (d < b) { b = d; ro = a; } } return ro; }
  // Chinarsi e posare la motosega (u da 0, in piedi, a 1, a terra): il corpo parte appena prima di lei. Restituisce [quanto è chinato, quanto è alta]
  posa(u) { return [ease(u / 0.94), 1 - ease((u - 0.05) / 0.95)]; }

  // ---- dito sul cordino
  manopola(s = this.c ? this.c.s : 0) { return this.g.clone().addScaledVector(this.u, s).applyMatrix4(this.x.barG.matrixWorld); }
  ppm() { const p = this.manopola(), a = this.x.toPx(p.clone()), b = this.x.toPx(p.clone().add(new V(0, 0.1, 0))); return Math.max(60, Math.hypot(a[0] - b[0], a[1] - b[1]) * 10); }
  // Sulla manopola la prende subito. Altrove aspetta di capire: in su è uno strappo, di lato o in giù si gira la visuale. altri: dita già sullo schermo
  giu(e, altri = 0) {
    this.forse = null; if (!this.on || this.ph !== 'pronto' || this.dito || altri) return false; const vicino = (s) => { const o = this.x.toPx(this.manopola(s)); return Math.hypot(e.clientX - o[0], e.clientY - o[1]) < 74; };
    if (vicino(this.c.s)) this.prende(e, this.c.s, [[quando(e), e.clientY]]); else if (vicino(0)) this.prende(e, 0, [[quando(e), e.clientY]]); else { this.forse = { id: e.pointerId, x: e.clientX, y: e.clientY, tr: [[quando(e), e.clientY]] }; return false; } return true;
  }
  // tr: traccia del dito [istante, y] da quando ha toccato lo schermo. Si può riprendere la manopola anche mentre il cordino rientra
  prende(e, s0, tr) { if (this.str) this.fine(); const y0 = tr[0][1], k = 1.15 / this.ppm(); this.dito = { id: e.pointerId, y0, k, s0, coda: tr.map(([t, y]) => [t, Math.max(0, s0 + (y0 - y) * k)]), fine: null, vivo: ora() }; this.forse = null; this.mai = false; this.c.nuovo(); this.str = { rpm: 0, ev: [], t: 0 }; this.scatto = 0; this.x.tocco(12); }
  muovi(e) {
    const L = e.getCoalescedEvents ? e.getCoalescedEvents() : [], E = L.length ? L : [e], f = this.forse;
    if (f && f.id === e.pointerId) {
      for (const q of E) { const t = quando(q); if (t > f.tr[f.tr.length - 1][0] + 5e-4) f.tr.push([t, q.clientY]); } const dx = Math.abs(e.clientX - f.x), su = f.y - e.clientY;
      if (su > 9 && su > 1.2 * dx && this.ph === 'pronto' && !this.dito) { this.prende(e, this.c.s, f.tr); return true; } if (dx > 9 || su < -9) this.forse = null; return !!this.forse;
    }
    const d = this.dito; if (!d || d.id !== e.pointerId) return false; d.vivo = ora(); if (d.fine == null) for (const q of E) { const t = quando(q); if (t > d.coda[d.coda.length - 1][0] + 5e-4) d.coda.push([t, Math.max(0, d.s0 + (d.y0 - q.clientY) * d.k)]); }
    return true;
  }
  su(e) { if (this.forse && this.forse.id === e.pointerId) this.forse = null; const d = this.dito; if (!d || d.id !== e.pointerId) return false; if (d.fine == null) d.fine = Math.max(quando(e), d.coda[d.coda.length - 1][0]); return true; }
  // dove il dito vuole la mano all'istante t. Alzato il dito, il braccio finisce il gesto (non può andare veloce come un dito) e poi accompagna giù
  mano(t) {
    const d = this.dito; if (!d) return null; const q = d.coda, c = this.c; while (q.length > 2 && q[1][0] <= t) q.shift(); const [a, b] = q;
    if (d.fine != null && t >= d.fine) { const s = q[q.length - 1][1]; if (c.s > s - 0.03 || t > d.fine + 0.3 || s < 0.06) { this.dito = null; return null; } return { s, v: Math.max(1, c.v) }; }
    if (!b || t <= a[0]) return { s: a[1], v: 0 }; if (t >= b[0]) return { s: b[1], v: 0 };
    return { s: mix(a[1], b[1], (t - a[0]) / (b[0] - a[0])), v: Math.max(0, (b[1] - a[1]) / (b[0] - a[0])) };
  }

  // tasto GAS: premuto (true) e lasciato (false). Prima che parta non fa niente, dopo è il colpetto di gas
  premi(on) { this.tieni = on; if (on && this.ph === 'via') this.gas(); }

  tick(dt) {
    if (!this.on) return; const c = this.c, x = this.x, F = x.freno, op = x.oper.on; this.t += dt; dt = Math.min(dt, 0.05); const adesso = ora(), ph = this.ph;
    if (ph !== 'pronto') this.tp = adesso; else if (this.dito && this.dito.fine == null && adesso - this.dito.vivo > 3) this.perso(); // fermo da tre secondi a cordino tirato: il dito non c'è più
    if (c.s > 0 && (ph === 'mette' || ph === 'leva')) { c.passo(dt, null); c.ev.length = 0; } // il cordino finisce di rientrare anche mentre muove la leva
    if (ph === 'frena') {
      if (this.volta('freno', 0.35) && !F.on()) F.metti(); if (this.t > 0.5 && !F.fa()) { this.next('giu'); this.consiglio(true); }
    } else if (ph === 'giu') { if (this.t >= 0.95) { this.next('mette'); this.consiglio(true); } }
    else if (ph === 'mette' || ph === 'leva') {
      const S = this.giro(); if (this.volta('leva', S.leva)) { const l = this.vuole || (this.mia ? c.leva : this.suggerita()); if (l !== c.leva || ph === 'mette') { x.suono('leva'); x.tocco(15); } this.leva2(l); this.consiglio(true); }
      if (S.valv && this.volta('valv', S.valv)) { x.suono('valvola'); x.tocco(12); } if (this.t > S.fine) { this.next('pronto'); if (this.vuole) this.next('leva'); else this.consiglio(true); }
    } else if (ph === 'pronto') {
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
      // la leva la sposta lui appena il cordino è rientrato, se chi gioca non ha preso il comando
      if (op && !c.gira && !this.dito && !this.str && c.s < 0.01 && (this.vuole || !this.mia && this.suggerita() !== c.leva)) this.next('leva');
      if (!op && !this.mia && !this.str && this.suggerita() !== c.leva && !c.gira) { x.suono('leva'); this.leva2(this.suggerita()); }
      if (c.gira) { this.next('via'); this.dito = null; x.suono('filo', 0); x.tocco(180); this.partita = true; this.say('Partita! Tieni premuto GAS per un colpetto', 6); }
    } else if (ph === 'via' || ph === 'gas') {
      // al minimo o a gas bloccato a metà (a freddo borbotta); il colpetto di gas fa scattare la leva su marcia. Col freno inserito la frizione la trattiene
      c.passo(dt, null); c.ev.length = 0; c.w = Math.max(c.w, 90); if (ph === 'gas' && this.tieni) this.t = Math.min(this.t, 0.3); const g = ph === 'gas' ? ease(clamp(this.t / 0.14, 0, 1)) * (1 - ease(clamp((this.t - 0.3) / 0.3, 0, 1))) : 0;
      const max = F.on() ? x.scheda().frenata : 8600, base = c.leva === 'mezza' && ph === 'via' ? Math.min(VELOCE, max - 330) : MINIMO, to = mix(base, max, g) * (1 + 0.05 * (1 - c.T) * Math.sin(this.t * 23) * Math.sin(this.t * 7.3)); this.ne += (to - this.ne) * (1 - Math.exp(-dt * (to > this.ne ? 11 : 5))); this.th = ph === 'gas' ? g : c.leva === 'mezza' ? 0.4 : 0; this.voce = 1;
      if (ph === 'via' && (this.colpo && this.t > (op ? 0.85 : 0.1) || this.t > (c.leva === 'mezza' ? 2.6 : 1.6))) { this.colpo = false; this.leva2('marcia'); x.suono('leva'); x.tocco(40); this.next('gas'); this.say(op ? 'Al minimo: la solleva e toglie il freno' : 'Al minimo', 5); }
      if (ph === 'gas' && this.t > 0.75) this.next(op ? 'su' : 'sfrena');
    } else if (ph === 'su' || ph === 'sfrena') {
      c.passo(dt, null); c.ev.length = 0; const g = this.tieni && F.on() ? 1 : 0, to = mix(MINIMO, x.scheda().frenata, g); this.ne += (to - this.ne) * (1 - Math.exp(-dt * (g ? 9 : 5))); this.th += (g - this.th) * Math.min(1, dt * 10); this.voce = 1;
      if (ph === 'su' && this.t >= 0.85) this.next('sfrena');
      if (ph === 'sfrena') { if (!this.tieni && this.volta('freno', 0.05) && F.on()) F.togli(); // finché si tiene il gas il freno resta inserito
        if (this.t > 0.5 && !F.on() && !F.fa() && !this.uscita) { this.uscita = true; x.finito(); } }
    }
    this.segna(); if (this.parla > 0 && (this.parla -= dt) <= 0) this.consiglio(true);
    // motosega: si inclina un poco sotto lo strappo, trema quando gira
    const q = this.ph, h = !op ? 0 : q === 'frena' || q === 'sfrena' ? 1 : q === 'giu' ? this.posa(this.t / 0.95)[1] : q === 'su' ? this.posa(1 - this.t / 0.85)[1] : 0; this.lift = h; this.alza(h, this.saw); const Fz = q === 'pronto' ? c.F : 0; this.ka += (Fz / 320 - this.ka) * Math.min(1, dt * 18);
    const j = this.ne > 700 ? 2.2e-4 * (1 + this.th) : 0, r = () => (Math.random() - 0.5) * 2 * j; this.saw.multiply(_m.makeRotationX(0.02 * this.ka)); if (j) this.saw.premultiply(_m.makeTranslation(r(), r(), r()));
  }
  // un colpetto di gas: la leva scatta su marcia (appena la destra è sull'impugnatura)
  gas() { if (this.ph !== 'via' || this.colpo) return; this.colpo = true; }
  // tempi (s) di quello che fa la destra: dall'impugnatura (o dalla manopola) alla leva, alla valvola, alla manopola
  giro() { const v = !!this.tValv, a = this.ph === 'mette' ? 0.34 : 0.36, b = a + 0.2, c = v ? b + 0.3 : b, d = v ? c + 0.24 : c, e = d + 0.36; return { a, leva: a + 0.08, b, c, valv: v ? c + 0.09 : 0, d, e, fine: e + 0.06 }; }
  // dove andrebbe messa la leva adesso: quel bottone ha il bordo arancione
  suggerita() { const c = this.c; return c.ingolfato ? 'marcia' : c.T > 0.35 || this.pop ? 'mezza' : 'chiusa'; } // a caldo mezza aria, come dice il libretto
  segna() { const s = this.mia && PRONTE.includes(this.ph) ? this.suggerita() : null; if (s === this.sug) return; this.sug = s; document.querySelectorAll('#avvLev button').forEach((b) => b.classList.toggle('sug', b.dataset.l === s)); }
  // subito accesa, senza strappi
  salta() { if (!this.on || this.uscita) return; this.uscita = true; this.x.finito(); }

  // ---- parole
  say(t, s = 3) { this.stato = t; this.parla = s; this.x.status(t); }
  consiglio(zitto) {
    const c = this.c, l = c.leva, ph = this.ph; if (this.parla > 0 && zitto && this.stato) return; let t;
    if (ph === 'frena') t = 'Prima di accendere mette il freno della catena'; else if (ph === 'giu') t = 'La posa a terra, piede nell’impugnatura'; else if (ph === 'mette') t = this.tValv ? 'Leva dell’aria, valvola di decompressione, manopola' : 'Leva dell’aria, poi la manopola';
    else if (['via', 'gas', 'su', 'sfrena'].includes(ph)) t = this.stato; else if (ph === 'leva') t = this.pop ? 'Ha scoppiettato: leva su MEZZA ARIA' : 'Sposta la leva';
    else if (c.ingolfato) t = l === 'marcia' ? 'Ingolfata: tira ancora, deciso, per asciugarla (' + Math.round(c.phi / 1.75 * 100) + '% di benzina)' : 'Ingolfata, troppa benzina: leva su MARCIA e tira qualche volta per asciugarla';
    else if (l === 'stop') t = 'Leva su STOP: la candela è spenta, non può partire';
    else if (c.T > 0.35) t = l === 'chiusa' ? 'Il motore è caldo: con l’aria chiusa si ingolfa. Leva su MEZZA ARIA' : 'Motore caldo: tira il cordino, basta uno strappo deciso in su';
    else if (this.pop) t = l === 'mezza' ? 'Tira ancora: con mezza aria dovrebbe partire' : 'Ha scoppiettato: leva su MEZZA ARIA e tira ancora';
    else t = l === 'chiusa' ? 'Tira il cordino: striscia il dito in su, veloce' : 'Motore freddo: prima leva su ARIA CHIUSA';
    this.stato = ''; this.parla = 0; this.x.status(t);
  }
  // fine di uno strappo: che cosa è successo e perché
  fine() {
    const c = this.c, s = this.str; if (!s || c.gira) return; const top = c.top, ev = s.ev; if (top < 0.1) return; const io = this.mia || !this.x.oper.on;
    if (ev.includes('scoppietto')) { this.pop = true; this.say(io ? 'Scoppietto! È quasi: leva su MEZZA ARIA e tira ancora' : 'Scoppietto! Mette la leva a mezza aria', io ? 5 : 1.6); return; }
    if (ev.includes('muore')) { this.pop = true; this.say(io ? 'È partita e si è spenta: a freddo non regge, leva su MEZZA ARIA' : 'È partita e si è spenta: mette mezza aria', io ? 4 : 1.8); return; }
    if (c.ingolfato || c.leva === 'stop') { this.parla = 0; this.consiglio(); return; }
    if (s.rpm < SCINTILLA) { this.say(top < 0.3 ? 'Strappo corto, ' + Math.round(top * 100) + ' cm: tira di 40-60' : this.x.scheda().cc > 100 ? 'Troppo piano: questa è dura, serve uno strappo più deciso' : 'Troppo piano: la candela fa scintilla solo con uno strappo rapido', 3.5); return; }
    if (c.T < 0.35 && c.leva === 'marcia') { this.say('Niente: a freddo senza ARIA CHIUSA la miscela è troppo magra', 3.5); return; }
    this.say(c.n + '\u00BA strappo, buono: ancora ' + (c.leva === 'chiusa' ? 'troppo poca benzina, tira di nuovo' : 'niente, tira di nuovo'), 3);
  }

  // ---- disegno: manopola, cordino, corpo. Va chiamato quando la motosega è già al suo posto
  // quanto è girata la manopola tirata di s, e la sua terna nel mondo (asse x lungo la manopola)
  piega(s, q = new Q()) { const d = this.g.clone().addScaledVector(this.u, s).sub(this.e).normalize(); return q.slerp(_q.setFromUnitVectors(this.gambo, d), clamp(s / 0.12, 0, 1)); }
  terna(s, e, out = new M4()) { return alongM(this.g.clone().addScaledVector(this.u, s).applyMatrix4(e), new V(1, 0, 0).applyQuaternion(this.piega(s)).transformDirection(e), UP, out); }
  disegna() {
    if (!this.on) return;
    const h = this.x.moto().maniglia, s = this.c.s; if (!h) return; const a = this.e, g1 = this.g.clone().addScaledVector(this.u, s), d = g1.clone().sub(a).normalize(), q = this.piega(s); h.quaternion.copy(q); h.position.copy(g1).sub(this.g.clone().applyQuaternion(q));
    // il cordino va dal foro del carter al gambo della manopola
    const l0 = this.g.distanceTo(a), piede = g1.clone().addScaledVector(d, -0.92 * l0), v = piede.clone().sub(a), L = v.length(); this.filo.visible = s > 0.004; if (this.filo.visible) { this.filo.position.copy(a).addScaledVector(v, 0.5); this.filo.scale.set(1, L, 1); this.filo.quaternion.setFromUnitVectors(UP, v.normalize()); }
    this.terna(s, this.x.barG.matrixWorld, this.Tc);
  }
  // bersaglio dell'indice nel mondo; giu: di quanto preme (m)
  punta(b, giu = 0) { const e = this.x.barG.matrixWorld; b.P.copy(b.P0); b.P.y -= giu; b.P.applyMatrix4(e); b.F.copy(b.F0).transformDirection(e); b.N.copy(b.N0).transformDirection(e); return b; }
  // postura per attrezzi.js: { pose, hands, saw, gaze, piedi }
  corpo(dt) {
    const P = this.P, H = this.H, t = this.t, c = this.c, ph = this.ph, dopo = (a, b) => ease(clamp((t - a) / (b - a), 0, 1)); this.disegna(); H.L = null; H.R = null;
    const fra = (A, B, k) => { for (let i = 0; i < NQ; i++) P[i] = mix(A[i], B[i], k); P[YAW] = A[YAW] + wrapD(B[YAW] - A[YAW]) * k; }, s = ease(clamp(c.s / (CORSA * 0.92), 0, 1)), man = this.tMan; man.ro = this.roD + wrapD(this.roU - this.roD) * s;
    const va = (a, b, k, su = 0.05) => { H.R = { a, b, k, su }; };
    if (ph === 'frena' || ph === 'sfrena') P.set(this.Qs); else if (ph === 'giu') fra(this.Qs, this.Qg, this.posa(t / 0.95)[0]); else if (ph === 'gas') P.set(this.Qg); else if (ph === 'su') fra(this.Qs, this.Qg, this.posa(1 - t / 0.85)[0]);
    else if (ph === 'via') { fra(this.Qd, this.Qu, s); this.B.set(P); fra(this.B, this.Qg, dopo(0.2, 0.8)); va(man, null, dopo(0.22, 0.78)); }
    else {
      fra(this.Qd, this.Qu, s); va(man, man, 1, 0);
      if (ph === 'mette' || ph === 'leva') {
        const S = this.giro(), L = this.punta(this.tLeva), W = this.tValv && this.punta(this.tValv, 0.006 * Math.sin(Math.PI * clamp((t - S.c) / (S.d - S.c), 0, 1))), da = ph === 'mette' ? null : man; if (ph === 'mette') fra(this.Qg, this.Qd, dopo(0, S.c));
        if (t < S.b) va(da, L, dopo(0, S.a), 0.03); else if (W && t < S.d) va(L, W, dopo(S.b, S.c), 0.05); else va(W || L, man, dopo(S.d, S.e), 0.05);
      }
    }
    // guarda la motosega che ha davanti: la manopola, o il paramano mentre muove il freno
    this.G.ahead.copy(ph === 'frena' || ph === 'sfrena' ? _g.set(this.g.x + 0.13, this.g.y + 0.1, -0.06) : _g.copy(this.g).setZ(-0.08)).applyMatrix4(this.x.barG.matrixWorld); this.G.top.copy(this.G.ahead); const dentro = ['mette', 'pronto', 'leva'].includes(ph) || ph === 'via' && t < 0.55;
    return this.out = { pose: this.pose, hands: H, saw: this.saw, gaze: this.G, aim: null, piedi: dentro ? this.piediD : this.piedi, torci: P[TORCI], anca: P[ANCA], vert: true, trunk: this.muri };
  }

  // Telecamera: davanti a lui, dalla parte del coperchio della frizione, un po' dall'alto, come nel video ma più lontana
  vista(port) {
    const l = this.lift, lung = Math.max(0, (this.x.scheda().cm - 50) / 100), a = (port ? -14 : -27) * RD, d = this.W.clone().multiplyScalar(Math.cos(a)).addScaledVector(this.D, Math.sin(a)).normalize(), c = new V(this.a + (port ? 0.09 + 0.8 * lung : 0), 0, -0.2).applyMatrix4(this.Mr);
    c.y = (port ? 0.24 : 0.44) + (port ? 0.5 : 0.4) * l; return { c, yaw: Math.atan2(d.x, d.z), pitch: 0.38 - 0.1 * l, dist: (port ? 1.6 : 1.95) + lung + (port ? 0.4 : 0.95) * l };
  }
}
const _g = new V();
