// Verricello usato col dito: si sceglie dove ancorarlo (e dove mettere la carrucola) sulla mappa o sull'immagine, a che altezza legare la
// pianta, poi chi taglia lo porta e lo monta, e si tira tenendo premuto. Serve a tenere e tirare giù una pianta in piedi dove si vuole, o a
// tirare via il piede di una rimasta impigliata. La forza la decide la fisica (fune.js, fall.js); la coreografia è in tiro.js.
// Consigli e pericoli dai manuali (Husqvarna, Forest Research, FISA): fune alta sul fusto, poca tensione prima del taglio, il grosso del tiro
// dopo la cerniera; se la pianta arriva fino al verricello, carrucola nel verso della caduta e verricello di lato; mai sulla linea della fune.
// Due attrezzi con la stessa mappa e lo stesso montaggio (kind): il verricello a motore, 1.000 kg, e il tirfor, 3.200 kg, a mano (tirfor.js). Col
// tirfor un dito sull'immagine muove la leva avanti e indietro; TIRA lo fa pompare da solo.
// x: quello che serve dal resto del simulatore (main.js); lav: la barra degli attrezzi (lavoro.js)
import * as THREE from 'three';
import { Fune, VE, TF, tiene } from './fune.js';
import { Tirfor, LV } from './tirfor.js';
import { TU } from './tirfor3d.js';
import { VERR } from './attrezzi.js';
const V = THREE.Vector3, RD = Math.PI / 180, G = 9.81, cl = (v, a, b) => Math.min(b, Math.max(a, v)), $ = (s) => document.querySelector(s), it = (n, k = 1) => n.toFixed(k).replace('.', ','), kg = (N) => Math.round(N / G / 10) * 10, mila = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const ang = (a, b) => Math.abs(Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])) / RD, unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; }, yawOf = (x, z) => Math.atan2(x, z) / RD;
const deg = (d) => (Math.round(Math.atan2(-d[0], d[1]) / RD) + 360) % 360, dir = (a) => [-Math.sin(a * RD), Math.cos(a * RD)]; // LATO in gradi e il suo verso
const LOCK = 'TIRA DA SOLO<br><small>tocca per fermare</small>';
const PX_CORSA = 150; // punti di schermo per una corsa intera della leva
const NESSUNO = 'Qui attorno non c’è un punto buono: tocca tu il ceppo meno peggio, o cambia direzione di caduta';
const COL = { ok: '#8bf08b', so: '#ffd24d', no: '#ff6a4a', x: '#dbe7e0' };

export class Verricello {
  constructor(x, lav) {
    Object.assign(this, { x, lav, st: null, role: 'C', B: null, C: null, h: 4, rope: null, w: null, gas: false, mol: false, list: [], need: null, note: null, off: { a: 0, p: 0, z: 1 }, g: null, two: null, dbl: false, flex: 0, mapT: 0, uiT: 0, told: {}, kind: 'verricello', dito: null }); this.pts = new Map(); this.levaUI();
    // TIRA e MOLLA finché si tengono premuti; con due tocchi svelti TIRA resta giù fino al tocco dopo
    const hold = (id, k) => { const b = $(id); let last = 0, lock = false; const on = (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); const t = performance.now(); if (k === 'gas' && this.lock) { this.lock = false; lock = true; return; } lock = false; if (k === 'gas' && t - last < 380) this.lock = true; last = t; this[k] = true; b.classList.add('on'); if (this.lock) $('#tPull').innerHTML = LOCK; }, no = () => { if (k === 'gas' && this.lock && !lock) return; this[k] = false; b.classList.remove('on'); if (k === 'gas') this.label(); }; b.addEventListener('pointerdown', on); for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(e, no); };
    hold('#tPull', 'gas'); hold('#tFree', 'mol');
    $('#tC').onclick = () => { this.role = 'C'; this.ui(); }; $('#tB').onclick = () => { if (this.role === 'B' && this.B) { this.B = null; this.touched = true; if (this.C && this.lav.guide && !this.lodged && this.x.fresh()) this.aimAt(this.C); this.changed(); } this.role = 'B'; this.ui(); }; $('#tHm').onclick = () => this.setH(this.h - 0.5); $('#tHp').onclick = () => this.setH(this.h + 0.5);
    $('#tGo').onclick = () => this.mount(); $('#tSkip').onclick = () => { if (this.st === 'tira') { this.fast = !this.fast; this.ui(); } else this.tiro.skip(); }; $('#tMove').onclick = () => this.redo(); $('#tVista').onclick = () => { this.vista = this.alPiede ? 'uomo' : 'piede'; this.latoP = null; this.ui(); }; $('#tDbl').onclick = () => { this.dbl = !this.dbl; this.changed(); };
    const m = $('#tMap'); m.addEventListener('pointerdown', (e) => { e.preventDefault(); const r = m.getBoundingClientRect(); this.tapMap((e.clientX - r.left) / r.width * m.width, (e.clientY - r.top) / r.height * m.height); });
  }
  label() { $('#tPull').innerHTML = (this.tf ? 'TIENI: POMPA' : 'TIENI: TIRA') + (this.told.lk ? '' : '<br><small>due tocchi: da solo</small>'); }
  stopPull() { this.gas = this.mol = this.lock = false; this.dito = null; for (const e of ['#tPull', '#tFree']) $(e).classList.remove('on'); this.label(); }
  get tiro() { return this.x.tools.tiro; }
  get T() { return this.x.tree(); }
  // quale dei due: dati, portata in kg, e il suo nome nelle frasi scritte per il verricello
  get tf() { return this.kind === 'tirfor'; }
  get K() { return this.tf ? TF : VE; }
  nm(t) { return t && this.tf ? t.replace(/verricello/g, 'tirfor').replace(/Verricello/g, 'Tirfor').replace(/VERRICELLO/g, 'TIRFOR') : t; }
  // Quanto può arrivare all'ancoraggio (kg). Il verricello tira fino al suo massimo; col tirfor si va piano, si legge quanto tira e ci si ferma: conta
  // quello che serve (che ha già il suo margine)
  get tiraMax() { if (!this.tf) return 1000; const go = this.lodged ? this.needs().go : this.base().go; return cl(go, 900, TF.kg); }
  get lodged() { const T = this.T; return !!T && (T.lodged || !!(T.pull && T.pull.fune)); }
  // chi taglia è via dalla motosega, col verricello
  away() { return this.st === 'monta' || this.st === 'tira' || this.st === 'guarda'; }
  why() {
    const T = this.T; if (!T || T.phase === 'su' || T.lodged || T.poised || T.pull && T.pull.fune) return T && (T.chair || T.hung) ? 'Il fusto si è spaccato: con la fune qui non si fa più niente' : null;
    return T.phase === 'fermo' ? 'La pianta è già a terra' : 'La pianta si sta muovendo: stai lontano';
  }

  // ---------------------------------------------------------------- apri e scegli
  enter() {
    this.auta = this.go1 = false;
    if (this.rope && this.w && this.lodged && !this.w.lod) { this.drop(); this.lav.say('È rimasta impigliata: adesso la fune va legata al piede, e si tira all’indietro', 4.5, 1); }
    if (this.rope && this.w) { if (this.st === 'taglio') this.goBack(); else if (this.st === 'torna' && this.tiro.ph === 'torna1') { this.st = 'monta'; this.x.tools.job.mode = 'verricello'; this.tiro.go(this.w.E); this.tiro.next('vaVerr'); this.ui(); } return; }
    this.st = 'scelta'; const lista = (l) => { this.list = this.x.anchors(l); for (const a of this.list) a.F = tiene(a.d) * (0.93 + 0.14 * a.u); }; lista(); this.role = 'C'; this.B = this.C = null; this.dbl = false; this.off = { a: 0, p: 0, z: 1 }; this.told = {}; const L = this.lodged; this.h = L ? 0.3 : cl(this.h < 1 ? 4 : this.h, 1, VE.hmax); this.wish = this.aim = this.aimDir(); if (this.tf && !L && this.base().go > 550) this.h = VE.hmax; this.touched = false; this.gd = this.lav.guide; this.q = this.free = this.warn = null; if (L) { this.suggest(true); if (!this.C) lista(true); this.B = this.C = this.face = null; } /* impigliata, e da qui non c'è dove tirarla: si va a cercare più lontano */ if (this.lav.guide) { this.suggest(); this.seek(); } this.changed(); this.x.stop();
    if (this.lav.guide && !this.C && !this.q) this.lav.say(NESSUNO, 4.5, 1);
  }
  // Guidata, pianta ancora intera: da che parte cade libera e c'è dove ancorarsi, cominciando vicino a LATO. La caduta la prova main.js con la
  // stessa fisica; qui si mettono in ordine le direzioni: poco girate, corridoio largo, ancoraggi comodi, non troppi chili
  seek() {
    this.q = null; if (!this.lav.guide || this.lodged || this.T || !this.x.fresh()) return; const W = this.wish, a0 = deg(W), k = [this.B, this.C, this.face], L = []; for (let i = 0; i < 24; i++) {
      const a = (a0 + 15 * i) % 360, d = this.wish = dir(a), g = this.x.gap(d), c = this.suggest(true), n = this.C ? this.needs().go : 0; if (this.C && n < 0.9 * this.K.kg) L.push([a, 0.6 * Math.min(i, 24 - i) + c / 8 + (n > 0.6 * this.K.kg ? 3 : n < 10 ? 2.5 : 0) + (g < 0.8 ? 9 : g < 1.2 ? 7 : g < 2 ? 3.5 : 0)]); // corridoio: su 480 prove libere il 6% sotto 0,8 m, il 26% fra 1,2 e 1,6, il 40% oltre 2
    }
    this.wish = W; [this.B, this.C, this.face] = k; if (L.length) { this.q = this.x.seek(L.sort((a, b) => a[1] - b[1]).map((v) => v[0])); this.seen = this.q.seen; this.q0 = a0; this.q.one = false; }
  }
  // scelto a mano da che parte tirare: la pianta va lì. Resta la direzione già provata se è vicina, altrimenti si prova questa
  aimAt(n) { const p = this.foot(), d = unit(n.x - p[0], n.y - p[1]); this.warn = null; if (this.free && ang(this.free, d) <= 28) { this.wish = this.free; this.q = null; return; } this.wish = d; this.q = this.x.seek([deg(d)]); this.seen = this.q.seen; this.q0 = deg(d); this.q.one = true; }
  // a ogni immagine mentre si sceglie: guarda se la ricerca è finita
  sought() {
    if (this.gd !== this.lav.guide) { this.gd = this.lav.guide; if (this.gd && !this.touched && !this.lodged) { this.suggest(); this.seek(); } this.changed(); }
    const q = this.q, g = this.lav.guide; if (!g || this.lodged || !this.x.fresh()) { this.q = null; return; } const d = this.aimDir(); if (!this.touched && ang(d, this.aim) > 1) { this.wish = this.aim = d; this.suggest(); this.seek(); this.changed(); return; }
    if (!q) return; if (!this.x.seeking(q)) { if (q.one) this.q = Object.assign(this.x.seek([this.q0]), { one: true }); else this.seek(); return; } if (!q.done) return; this.q = null; const w = (q.seen[this.q0] || {}).why;
    if (q.best == null) { this.warn = w ? { k: 'so', t: 'Da questa parte ' + w } : null; if (!q.one) this.lav.say('Non c’è una direzione libera: da qualunque parte resta impigliata, poi si tira via il piede', 5, 1); } else { this.free = dir(q.best); this.warn = null; if (q.one) this.wish = this.free; else if (ang(this.free, this.wish) > 1 || !this.C) { const v = ang(this.free, this.wish) > 1; this.wish = this.free; this.suggest(); if (v) this.lav.say(w ? 'Verso ATTORNO ' + this.q0 + '° ' + w + ': meglio ATTORNO ' + q.best + '°' : 'La via libera provata è verso ATTORNO ' + q.best + '°: propongo di tirare di là', 5); } }
    this.changed(); if (this.go1) { this.go1 = false; if (this.C) this.mount(); } // aveva già premuto MONTA
  }
  // verso cui si vuole tirare: dove deve cadere, o all'indietro se è impigliata
  aimDir() { const T = this.T; if (this.lodged) return [-T.d[0], -T.d[1]]; return T && T.d0 ? T.d0 : this.x.wish(); }
  setH(h) { if (this.lodged) return; this.h = cl(Math.round(h * 10) / 10, VE.hmin, VE.hmax); this.changed(); }
  // asse del fusto alla quota h, da dove parte la fune, prima di montarla
  foot() { const T = this.T; if (this.lodged) { const p = T.at(0, 0.3), d = T.d, o = T.org; return [o[0] + d[0] * p[0], o[1] + d[1] * p[0], Math.max(p[1], 0.05)]; } const l = this.x.lean(), s = this.x.sweep(this.h); return [l[0] * s, l[1] * s, this.h]; }
  // Quanto serve tirare (kg): per farla partire con la cerniera a misura (0: parte da sola), quanto si può tendere prima di tagliare senza
  // che parta da sola mentre lui è ancora al ceppo (0: pende già in avanti, la fune va tenuta lenta) o che il fusto si spacchi (spl),
  // quanto basta perché non si sieda sul taglio
  needs() {
    if (this.lodged) { const T = this.T; return { go: kg(0.3 * T.m * G / (this.dbl ? 2 * VE.eff : 1)), lodged: true, m: T.m }; }
    // se la fune tira molto di lato, al momento della tacca LATO va nel verso della fune (back): i chili si contano di là
    const T0 = this.T, ya = T0 && T0.phase === 'su' && T0.cut && !T0.blind, q = this.B || this.C, p = this.foot(), de = this.devi(), gira = !ya && !!q && de > 28, T = ya ? T0 : this.x.model(gira ? unit(q.x - p[0], q.y - p[1]) : this.wish), f = T.fune; T.fune = null; const lev = Math.max(0.3, this.h - T.hb), r = T.r, w = 1.9 * r, mp = (t) => T.sp.sc * w * t * t / 4, t1 = 0.2 * r, th = T === T0 ? T.th : 0, avanti = T.m * G * (T.Lc * Math.sin(th) + (T.qc - (T.t0 - t1 / 2)) * Math.cos(th)), tc = T.Gi * T.sp.E / (0.375 * T.sp.sc ** 2), now = T === T0 && T.t < 1.5 * r ? T.Mp : null; T.fune = f;
    // la fune scende verso l'ancoraggio: conta solo la parte in orizzontale. Col tirfor i chili sono tanti e si leggono: il margine è più piccolo
    const k = 1 / lev / G / Math.max(0.3, Math.cos(gira ? 0 : de * RD)) / (this.tf ? this.pende() : 1), su = this.tf ? 1.15 : 1.6; return { go: Math.max(0, Math.round((mp(t1) - avanti) * su * k / 10) * 10), safe: Math.max(0, Math.round((Math.min(0.75 * mp(tc), 0.85 * mp(t1)) - avanti) * k / 10) * 10), spl: Math.max(0, (0.75 * mp(tc) - avanti) * k), hold: avanti < 0 ? Math.round((0.2 * mp(t1) - avanti) * k / 10) * 10 : 0, giu: avanti > 0.6 * mp(t1), now: now == null ? null : Math.max(0, now - avanti) * k, tc, t: now == null ? null : T.t, m: T.m };
  }
  // coseno dell'inclinazione della fune fra la pianta e il prossimo punto
  pende() { const n = this.B || this.C, p = this.foot(); if (!n) return 0.93; const l = Math.hypot(n.x - p[0], n.y - p[1]); return Math.max(0.5, l / Math.hypot(l, this.h - 0.25)); }
  // lo stesso prima di aver scelto dove ancorarsi; si ricorda finché non cambiano verso e quota
  base() { const T = this.T, k = [this.wish, this.h, T && T.phase, T && T.t, T && T.th].join(); if (this.bk !== k) { const o = [this.B, this.C]; this.B = this.C = null; this.bv = this.needs(); [this.B, this.C] = o; this.bk = k; } return this.bv; }
  // angolo fra il tiro e il verso voluto
  devi() { const n = this.B || this.C, p = this.foot(); return n ? ang(this.wish, [n.x - p[0], n.y - p[1]]) : 0; }

  // ---------------------------------------------------------------- giudizi e consiglio
  // tratto di fune libero da altri fusti?
  clear(a, b, skip) {
    const dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1; for (const t of this.list) { if (skip.includes(t) || !t.su) continue; const k = cl(((t.x - a[0]) * dx + (t.y - a[1]) * dy) / l2, 0, 1); if (Math.hypot(a[0] + dx * k - t.x, a[1] + dy * k - t.y) < t.r + 0.12) return t; } return null;
  }
  // quante volte il tiro porta la carrucola in q, con il verricello in c: due se la fune torna indietro, una e mezza ad angolo retto
  due1(q, c) { if (!c) return 1.6; const p = this.foot(), a = unit(p[0] - q[0], p[1] - q[1]), b = unit(c[0] - q[0], c[1] - q[1]); return Math.hypot(a[0] + b[0], a[1] + b[1]); }
  // la pianta cadendo arriva fin lì? p: punto a terra
  reach(p) { const f = this.foot(), D = this.wish, v = [p[0] - f[0], p[1] - f[1]], l = Math.hypot(...v), a = ang(D, v); return !this.lodged && l < this.x.H() + 1.5 && a < 35; }
  // un fusto in piedi dove deve cadere la pianta: ci finirebbe contro
  onWay(a) { const f = this.foot(), D = this.wish, v = [a.x - f[0], a.y - f[1]], s = v[0] * D[0] + v[1] * D[1]; return a.su && !this.lodged && s > 0 && s < this.x.H() * 0.85 && Math.abs(v[1] * D[0] - v[0] * D[1]) < a.r + 0.9 + 0.05 * s; }
  // Quanto indietro deve venire il piede di una pianta impigliata perché arrivi a terra: finché la cima non esce da dove è appoggiata.
  // Se si sa a che distanza è la pianta che la regge, quasi tutta la lunghezza meno quella; una pianta pesante spezza i rami e scende prima
  // (k: dalle prove fatte qui, 9-10 m con 20 e 30 cm di diametro, 4-5 con 50)
  slideL() { const T = this.T, L = T.H - T.hb, o = T.urti && T.urti.holder, X = T.at(0, 0)[0]; const k = cl(1.05 - 5 * (T.r - 0.1), 0.3, 1.05); return Math.max(1, (o && o.dist ? Math.min(0.9 * L - o.dist, L * (1 - Math.sin(T.th)) + 1 - X) : L * (1 - Math.sin(T.th)) - X) * k + X); }
  judge(a, role) {
    const cap = a.F / G, p = this.foot(), l = Math.hypot(a.x - p[0], a.y - p[1]), n = a.su ? 'Pianta da ' : 'Ceppo da ', d = n + Math.round(a.d * 100) + ' cm', nx = [a.x, a.y]; if (a.rotto) return { k: 'no', t: d + ': si è già strappato' };
    const first = role === 'B' || !this.B, dev = ang(this.wish, [a.x - p[0], a.y - p[1]]), nuova = first && dev > 28 && !this.lodged && this.x.fresh(), mx = this.tiraMax, need = role === 'B' ? mx * this.due1([a.x, a.y], this.C && this.C !== a ? [this.C.x, this.C.y] : null) : this.dbl ? 2 * mx : mx;
    const go = this.lodged && role === 'C' && !this.B ? this.needs().go : 0; if (cap < 0.8 * need && !(go && cap > (this.tf ? 1.2 : 2.5) * go)) return { k: 'no', t: d + ': troppo sottile, tiene ' + mila(kg(a.F)) + ' kg e gliene possono arrivare ' + mila(Math.round(need / 50) * 50) };
    if (role === 'C' && (nuova ? l < this.x.H() + 1.5 : this.reach(nx))) return { k: 'no', t: 'La pianta è alta ' + it(this.x.H(), 0) + ' m: a ' + it(l, 0) + ' m ti arriva addosso. Qui metti la carrucola, e il ' + this.kind + ' di lato' };
    if (first) { const b = this.clear(p, nx, [a]); if (b) return { k: 'no', t: 'La fune toccherebbe un’altra pianta, da ' + Math.round(b.d * 100) + ' cm' }; } if (role === 'C' && this.B && a !== this.B) { const b = this.clear([this.B.x, this.B.y], nx, [a, this.B]); if (b) return { k: 'no', t: 'Dalla carrucola la fune toccherebbe un’altra pianta' }; }
    if (nuova) return { k: 'so', t: d + ': la pianta cadrebbe da quella parte. Toccalo, e provo se è libera' }; // ancora intera: la direzione la decide la fune
    if (first && dev > (this.lodged ? 60 : 40)) return { k: 'no', t: this.lodged ? 'Da qui tira di lato: il piede va tirato all’indietro' : 'Tira di traverso di ' + Math.round(dev) + '°: la cerniera si strapperebbe da un lato' };
    if (this.onWay(a)) return { k: 'so', t: d + ' proprio dove deve cadere: la pianta ci resterebbe contro' };
    if (this.lodged && first && l < this.slideL() + 1) return { k: 'so', t: d + ' a ' + it(l, 0) + ' m: il piede deve fare circa ' + it(this.slideL(), 0) + ' m, ' + (role === 'C' ? 'ti arriva addosso prima' : 'arriva prima alla carrucola') + '. Meglio più lontano' };
    if (first && dev > (this.lodged ? 35 : 22)) return { k: 'so', t: d + ': tira di lato di ' + Math.round(dev) + '°' }; if (cap < (role === 'B' ? 1.2 : 1.6) * need) return { k: 'so', t: d + ': tiene ' + mila(kg(a.F)) + ' kg, ' + (go && cap < need ? 'qui basta: ne servono circa ' + mila(go) : cap < need ? 'meno dei ' + mila(Math.round(need / 50) * 50) + ' che possono arrivargli' : 'poco più di quello che può arrivargli') };
    return { k: 'ok', t: d + ' a ' + it(l, 0) + ' m: tiene ' + mila(kg(a.F)) + ' kg' };
  }
  suggest(solo) {
    if (this.tf && !solo && !this.lodged) { this.h = 4; if (this.base().go > 550) this.h = VE.hmax; } const p = this.foot(), L = this.list.filter((a) => !a.rotto && Math.hypot(a.x - p[0], a.y - p[1]) > (this.lodged ? 3 : 2.2)), W = this.wish, H = this.x.H(), lod = this.lodged; let best = null, bc = 1e9;
    const fi = (a) => ang(W, [a.x - p[0], a.y - p[1]]), far = (a) => Math.hypot(a.x - p[0], a.y - p[1]), cost1 = (a) => { const e = fi(a); return e > (lod ? 60 : 40) ? 1e3 : e * e / (lod ? 70 : 45) + (this.clear(p, [a.x, a.y], [a]) ? 90 : 0); };
    const mx = this.tiraMax, minC = lod ? this.tf ? 1.25 * this.needs().go : Math.max(500, 3 * this.needs().go) : 1.1 * mx; // quella impigliata tira solo quanto pesa il piede: basta anche un ceppo piccolo
    const sl = lod ? this.slideL() + 1.8 : 0, corto = (a) => Math.min(30, 4 * Math.max(0, sl - far(a))); // impigliata: più vicino di quanto deve scorrere il piede, poi va spostato
    // c: verricello; b: carrucola
    const Bs = L.filter((b) => b.F / G >= 1.1 * mx).map((b) => [b, cost1(b) + (this.onWay(b) ? 25 : 0) + corto(b)]).filter((v) => v[1] < 60);
    for (const c of L) {
      const cap = c.F / G; if (cap < minC) continue; const r = [c.x, c.y], l0 = far(c), e = fi(c), c0 = (cap < 1.7 * mx ? 5 : 0) + Math.max(0, 1.1 * mx - cap) / 60 + l0 / 8 + 1.6 * Math.max(0, (!lod && e > 100 ? 4 : 9) - l0);
      { const k = c0 + cost1(c) + (lod ? corto(c) : l0 < H + 1.5 ? 60 : 0); if (k < bc) { bc = k; best = [null, c]; } }
      const c1 = 9 + c0 + (this.onWay(c) ? 25 : 0) + (!lod && this.reach(r) ? 70 : 0) + (lod ? 0 : Math.max(0, 100 - e) / 12); for (const [b, cb] of Bs) {
        if (b === c) continue; const q = [b.x, b.y], l = Math.hypot(q[0] - r[0], q[1] - r[1]); if (l < 3) continue; let k = c1 + cb + l / 8; if (k >= bc) continue; if (near0(q, r, p) < 1.5) k += 20; { const m = b.F / G / mx / this.due1(q, r); if (m < 1) continue; if (m < 1.2) k += 8; } if (this.clear(q, r, [b, c])) k += 90;
        if (!lod) for (const u of [0.3, 0.5, 0.7, 0.9]) if (this.reach([q[0] + (r[0] - q[0]) * u, q[1] + (r[1] - q[1]) * u])) k += 2.5; if (k < bc) { bc = k; best = [b, c]; }
      }
    }
    this.B = this.C = null; if (best && bc < 60) [this.B, this.C] = best; if (solo) return bc;
    // impigliata e pesante: con la carrucola sul fusto la forza raddoppia
    this.face = this.B || this.C ? [(this.B || this.C).x, (this.B || this.C).y] : null; this.dbl = false; if (lod && 0.3 * this.T.m * G > 0.7 * this.K.F) this.dbl = true; if (!lod && !this.tf) { this.h = 4; if (this.C && this.needs().go > 550) this.h = 5; } return bc;
  }
  changed() { this.need = this.C ? this.needs() : null; this.note = this.C ? this.judge(this.C, 'C') : null; if (this.B) { const b = this.judge(this.B, 'B'); if (!this.note || b.k === 'no' && this.note.k !== 'no' || b.k === 'so' && this.note.k === 'ok') this.note = b; } if (this.warn && this.note && this.note.k === 'ok') this.note = this.warn; this.mapT = 0; this.ui(); }
  // tocca un ancoraggio: va nel ruolo scelto. Lo stesso di prima si toglie
  pickA(a) {
    this.touched = true; this.go1 = false;
    const o = this.role === 'C' ? 'B' : 'C'; if (this[this.role] === a) this[this.role] = null; else { if (this[o] === a) this[o] = this[this.role]; this[this.role] = a; } this.x.tick(); this.face = [a.x, a.y]; const n = this.B || this.C; if (n && this.lav.guide && !this.lodged && this.x.fresh()) this.aimAt(n); this.changed(); const j = this[this.role] === a ? this.judge(a, this.role) : null;
    if (j && this.lav.guide) this.lav.say(j.t, 4.2, j.k === 'no'); else if (j) this.lav.say((a.su ? 'Pianta da ' : 'Ceppo da ') + Math.round(a.d * 100) + ' cm a ' + it(Math.hypot(a.x, a.y), 0) + ' m', 2.2);
  }

  // ---------------------------------------------------------------- monta
  // mondo dalle coordinate del fusto
  W(p, z = 0) { return new V(p[0], z, -p[1]); }
  // dove stanno tamburo, carrucola e chi lavora
  geometry() {
    const tf = this.tf, x = this.x, T = this.T, lod = this.lodged, self = this, p0 = this.foot(), P0 = this.W(p0), A = (a) => ({ x: a.x, z: -a.y, r: a.r, h: a.su ? 9 : a.h, a }), C = A(this.C), B = this.B ? A(this.B) : null, C0 = new V(C.x, 0, C.z), B0 = B && new V(B.x, 0, B.z), ob = this.list.map((a) => [a.x, -a.y, a.r, a.su ? 9 : a.h]); ob.push([0, 0, x.rad()]); { const m = x.place().M.elements, l = Math.hypot(m[0], m[2]) || 1; ob.push([m[12] - 0.32 * m[0] / l, m[14] - 0.32 * m[2] / l, 0.28, 0.3], [m[12] + 0.02 * m[0] / l, m[14] + 0.02 * m[2] / l, 0.13, 0.15], [m[12] + 0.24 * m[0] / l, m[14] + 0.24 * m[2] / l, 0.1, 0.12], [m[12] + 0.45 * m[0] / l, m[14] + 0.45 * m[2] / l, 0.1, 0.12]); } // e la motosega che resta lì, con la sua barra
    let Bp = null, Bn = null, Bz = null, Cf; if (B) { const t = P0.clone().sub(B0).normalize(), c = C0.clone().sub(B0).normalize(), m = t.clone().add(c); if (m.length() < 0.15) m.set(t.z, 0, -t.x); m.normalize(); Bp = B0.clone().addScaledVector(m, B.r + 0.2).setY(B.h > 1 ? 0.5 : Math.min(0.2, B.h - 0.08)); Bn = m.clone().negate(); Bz = new V(0, 1, 0); Cf = Bp.clone().setY(0).sub(C0).normalize(); } else Cf = P0.clone().sub(C0).normalize();
    // tirfor: la cinghia forma un triangolo, tanto più lungo quanto più è grosso il fusto a cui è legata
    const gamba = Math.max(0.42, C.r), Sp = C0.clone().setY(C.h > 1 ? 0.22 : Math.min(0.2, C.h - 0.08)), pv = B ? Bp : this.W(p0, lod ? Math.max(0.35, p0[2]) : this.h), el = Math.atan2(pv.y - Sp.y, Math.hypot(pv.x - Sp.x, pv.z - Sp.z)), xm = TU.P1[0] * Math.cos(el) + LV.R * Math.sin((LV.min + LV.max) / 2 - el) - 0.07;
    const Cp = C0.clone().addScaledVector(Cf, C.r + (tf ? gamba : 0.62)).setY(tf ? TU.y : VERR.y), stare = (s) => tf ? Cp.clone().addScaledVector(Cf, xm).addScaledVector(s, xm < -0.15 ? Math.max(0.5, C.r + 0.26) : 0.5) : Cp.clone().addScaledVector(Cf, -0.95).addScaledVector(s, C.r + 0.36), free = (X, Z, skip = 0) => ob.reduce((s, [a, b, r]) => Math.min(s, Math.hypot(X - a, Z - b) - r - skip), 9);
    // chi tira sta accanto all'ancoraggio, dalla parte più libera e più lontana da dove cade la pianta
    let Cs = null, bs = -9; for (const g of [1, -1]) { const s = new V(Cf.z * g, 0, -Cf.x * g), e = stare(s), w = this.wish, side = Math.abs((e.x - P0.x) * -w[1] + -(e.z - P0.z) * w[0]), k = Math.min(0.5, free(e.x, e.z)) * 4 + 0.02 * side + (window.__latoTF ? 99 * g * window.__latoTF : 0); if (k > bs) { bs = k; Cs = s; } }
    // lato: 1 se il tirfor sta alla sua sinistra quando guarda verso il carico
    const lato = Cs.x * Cf.z - Cs.z * Cf.x > 0 ? -1 : 1, e = stare(Cs), look = Cp.clone().addScaledVector(Cf, -0.05), E = { x: e.x, z: e.z, yaw: tf ? yawOf(Cf.x, Cf.z) + lato * 50 : yawOf(look.x - e.x, look.z - e.z) }, m = Cp.clone().addScaledVector(Cs, 0.62).addScaledVector(Cf, tf ? 0.42 : -0.16), Em = { x: m.x, z: m.z, yaw: yawOf(-Cs.x, -Cs.z) };
    // dove si mette per legare la fascia: di lato o dietro rispetto al tiro, con posto dietro di sé per la pertica
    const n = B ? B0 : C0, D = n.clone().sub(P0).setY(0).normalize(), r = lod ? x.rad() : x.trunkR(this.h), M = x.tools.oper.p, high = !lod && this.h > 1.7; let S1 = null, sc = 1e9; for (const g of lod ? [90, -90, 72, -72, 108, -108, 55, -55, 125, -125] : [60, -60, 75, -75, 90, -90, 105, -105, 120, -120, 140, -140, 160, -160]) { const a = Math.atan2(D.z, D.x) + g * RD, o = new V(Math.cos(a), 0, Math.sin(a)), q = P0.clone().addScaledVector(o, (lod ? r + 0.5 : x.rad() * 1.25 + 0.25)), pie = P0.clone().addScaledVector(o, lod ? r + 0.5 : x.rad() * 1.25 + 0.16); let c = 0.25 * Math.hypot(q.x - M[0], q.z - M[1]) + Math.abs(Math.abs(g) - 90) / 90 + 14 * Math.max(0, (lod ? 0.28 : 0.2) - Math.min(...ob.slice(-4).map(([a, b, r]) => Math.hypot(pie.x - a, pie.z - b) - r))); for (const l of high ? [0, 1.2, 2.4, 3.6] : [0]) c += 6 * Math.max(0, 0.45 - free(q.x + o.x * l, q.z + o.z * l, l < 1 ? -1 : 0)); if (c < sc) { sc = c; S1 = { x: q.x, z: q.z, yaw: yawOf(-o.x, -o.z) }; } }
    let Bs = null; if (B) { const t = Bn.clone().negate(), l = new V(t.z, 0, -t.x), g = free(Bp.x + l.x * 0.6, Bp.z + l.z * 0.6) > free(Bp.x - l.x * 0.6, Bp.z - l.z * 0.6) ? 1 : -1, q = Bp.clone().addScaledVector(t, 0.42).addScaledVector(l, 0.3 * g); Bs = { x: q.x, z: q.z, yaw: yawOf(Bp.x - q.x, Bp.z - q.z) }; }
    const flat = new THREE.Matrix4(), drum = new V(Cp.x, Cp.y - 0.034, Cp.z), rope = () => self.rope;
    return { modo: 'monta', tf, lato, gamba, Sp, corda: () => self.rope, verso: () => B ? Bp.clone() : self.w && self.tiro.band && self.tiro.band.k >= 1 ? self.w.hook(self.tiro.band.y) : self.W(p0, lod ? Math.max(0.35, p0[2]) : self.h), r, rA: (y) => lod ? x.rad() + x.relief() : x.trunkR(y) + x.relief(), h: lod ? Math.max(0.35, p0[2]) : this.h, B, C, Bp, Bn, Bz, Cp, Cf, Cs, E, Em, S1, Bs, ob, lod,
      // asse del fusto all'altezza y da terra (impigliata: pende)
      asse: (y) => { if (!lod) return null; const t = self.T, a = t.at(0, 0), b = t.at(0, 1), k = (y - a[1]) / Math.max(0.2, b[1] - a[1]), q = a[0] + (b[0] - a[0]) * k; return self.W([t.org[0] + t.d[0] * q, t.org[1] + t.d[1] * q], y); },
      pt: (y) => lod ? self.W(self.foot(), self.foot()[2]) : self.W(((s) => [x.lean()[0] * s, x.lean()[1] * s])(x.sweep(y)), y), dirL: () => D, top: () => x.top(), T: () => rope() ? rope().T : 0, v: () => rope() ? rope().v * self.rush() : 0, drum: () => drum,
      // fascia: il sistema del fusto, che si inclina e cade con lui
      band: (y) => { const l = lod ? self.rope ? self.rope.h : (T.hb + 0.3) : y, s = lod ? 0 : x.sweep(l), k = x.lean(), f = x.flexed(); return flat.copy(x.frame()).multiply(new THREE.Matrix4().set(1, 0, 0, (k[0] + f[0]) * s, 0, 0, -1, (k[1] + f[1]) * s, 0, 1, 0, l, 0, 0, 0, 1)); },
      hook: (y) => D.clone().multiplyScalar(self.w.rA(y) + 0.1).applyMatrix4(self.w.band(y)), F: null, fade: (f) => x.fade(f), done: (k) => self.done(k) };
  }
  mount() {
    if (this.st !== 'scelta' || !this.C) { this.lav.say('Tocca prima dove ancorare il ' + this.kind, 2.5); return; } const x = this.x; if (!x.ready()) { this.lav.say('L’operatore si sta preparando: riprova fra un attimo', 2); return; }
    // la prova delle direzioni non è finita: la si aspetta, a meno che non prema di nuovo
    if (this.q && !this.q.one && !this.go1) { this.go1 = true; this.lav.say('Un attimo: provo da che parte cade libera', 3); this.ui(); return; } this.go1 = false; if (this.q && !this.q.one) this.q = this.x.seek([deg(this.wish)]); this.near = this.live = false; const lod = this.lodged, n = lod ? this.T.hb + 0.3 : this.h; this.w = this.geometry(); const c = (a, p) => ({ p: [p.x, -p.z, p.y], d: a.d, F: a.F, a }); const F = { h: n, C: c(this.C, this.w.Cp), B: this.B ? c(this.B, this.w.Bp) : null, doppia: lod && this.dbl }; if (this.tf) { F.C.p = [F.C.p[0] + this.w.Cf.x * 0.6, F.C.p[1] - this.w.Cf.z * 0.6, 0.2]; this.rope = new Tirfor(F, Math.random()); this.rope.ct = lod ? 2e-6 : n ** 3 / (3 * x.E() * Math.PI * x.rad() ** 4 / 4); } else this.rope = new Fune(F); if (lod) this.rope.back = -0.9 * x.rad(); this.rope.L0 = 0;
    this.st = 'monta'; this.gas = this.mol = false; x.stop(); const o = this.lav.env({ win: this.w }); const J = x.tools.job; if (J && J.man && J.ph !== 'svelto' && J.ph !== 'riprende') { J.o = o; x.tools.mode('verricello'); } else { if (J) x.tools.drop(); if (!x.tools.hand('verricello', 0, o)) { this.rope = this.w = null; this.st = 'scelta'; return; } } this.off = { a: 0, p: 0, z: 1 }; x.keep([this.C, this.B].filter(Boolean).map((a) => a.ref)); this.lav.ui(); this.ui();
  }
  // Dal tasto «Usa il verricello»: sceglie il punto migliore, è già montato (stacco) e tira da solo. Falso se non può
  auto(fast) {
    const x = this.x; if (this.st === 'tira' && (this.lodged || this.tf) && !this.near) { this.gas = this.lock = true; $('#tPull').classList.add('on'); $('#tPull').innerHTML = LOCK; return true; } // è già lì: continua a tirare
    if (!x.ready() || this.why()) return false; x.fade(() => {
      if (!this.lodged && !this.manca) return; x.calm(); const L = this.lav; if (this.rope) this.drop(); this.kind = this.meglio(); L.open = true; L.tool = this.kind; if (this.rope) this.drop(); this.st = null; this.enter(); if (!this.C) this.suggest(); this.changed(); L.ui(); if (!this.C) return L.say('Nessun ceppo è nella direzione giusta: scegli tu il meno peggio', 4.5, 1);
      this.self = 1; this.auta = true; this.fast1 = !!fast;
    }); return true;
  }
  selfMount() { const x = this.x; this.mount(); const J = x.tools.job; if (!J) return; if (J.ph === 'posa') J.M0.copy(J.Mr); x.tools.out = null; x.tools.next('tiro'); this.tiro.now(); this.self = 2; x.cutCam(); }
  // quante volte più in fretta scorre il tempo mentre tira una pianta impigliata, o mentre pompa da solo (tasto ×3, come un video accelerato)
  rush() { return this.fast && this.st === 'tira' && this.gas && (this.lodged || this.tf) ? 3 : 1; }
  // pianta tagliata e coi cunei tutti dentro che non parte: qui serve la fune
  get manca() { const T = this.T; return !!T && T.phase === 'su' && !!T.cut && !T.blind && !T.fune && T.t < 0.31 * T.r && (T.wedged && T.wedge >= T.wmax - 1e-4 || T.cu.list.length > 1 && T.cu.tops().every((w) => T.cu.full(w))) && !this.x.forbid('verricello'); }
  // Pianta ancora intera che pende dalla parte opposta tanto che non partirebbe nemmeno coi cunei tutti dentro: la fune va legata prima di
  // tagliare (manuale della Regione Piemonte). Di quanti gradi pende all'indietro, oppure 0
  get prima() {
    const x = this.x; if (this.T || this.rope || !x.tree0() || !x.fresh() || x.forbid('verricello')) return 0; const d = x.wish(), l = x.lean(), k = [d[0].toFixed(3), d[1].toFixed(3), l[0], l[1], x.rad(), x.E()].join(); if (k === this.pk) return this.pv;
    this.pk = k; const g = -(l[0] * d[0] + l[1] * d[1]) / RD; if (g < 1.5) return this.pv = 0; const T = x.model(d); return this.pv = T.load(Math.min(T.wmax / T.lw, 0.12)) < T.Mp ? g : 0;
  }
  // Quale dei due conviene adesso: il verricello fa molto prima, il tirfor ci vuole quando servono più chili di quelli che ha
  meglio() {
    const T = this.T, w = this.wish, q = this.st ? w : this.aimDir(), k = [this.lodged, this.manca, T && T.phase, T && T.t, T && T.th, q, this.h, this.x.rad()].join(); if (k === this.gk) return this.gv; const o = this.kind; this.kind = 'verricello'; this.wish = q; this.bk = null; const go = this.lodged ? 0.3 * T.m / 1.9 : this.manca ? this.base().now * 1.15 : this.base().go; this.kind = o; this.wish = w; this.bk = null; this.gk = k; return this.gv = go > 800 ? 'tirfor' : 'verricello';
  }
  // Passa da un attrezzo all'altro. Falso se quello montato sta reggendo la pianta
  cambia(k) {
    if (this.kind === k) return true; const T = this.T, f = this.rope; if (f && T && T.phase === 'su' && T.cut && T.fune === f && f.T > 300) { const g = T.fune; T.fune = null; const L = T.load(T.th); T.fune = g; if (L < -0.2 * T.Mp) { this.lav.say('La fune sta reggendo la pianta: col taglio aperto non si smonta. Tirala giù, o metti prima i cunei', 4.5, 1); return false; } }
    if (this.w) { const x = this.x; this.settle(); this.drop(); if (x.tools.job) x.tools.back(); x.calm(); x.cutCam(); } this.st = null; this.stopPull(); this.kind = k; this.bk = null; this.label(); return true;
  }
  // torna al verricello già montato
  goBack() { const x = this.x; if (x.tools.job || !x.ready()) return; this.w.modo = 'va'; this.st = 'monta'; x.stop(); x.tools.hand('verricello', 0, this.lav.env({ win: this.w })); this.off = { a: 0, p: 0, z: 1 }; this.lav.ui(); this.ui(); }
  done(k) {
    const T = this.T; if (k === 'montato') { this.rope.lay(this.P()); if (T && !this.lodged) T.fune = this.rope; }
    if (k === 'pronto') { this.st = 'tira'; this.visto = false; this.latoP = null; this.told = {}; this.need = this.needs(); this.label(); this.gauge(); this.fast = false; if (this.self === 2) { this.self = 0; this.fast = this.fast1; this.gas = this.lock = true; $('#tPull').classList.add('on'); $('#tPull').innerHTML = LOCK; } } if (k === 'lascia') { this.stopPull(); this.st = 'torna'; this.settle(); } this.lav.ui(); this.ui();
  }
  // Di nuovo alla motosega, con la fune montata. Guidata: LATO si porta da solo dove va la tacca. Se la fune tira lì vicino è il verso con la
  // via libera (di traverso ci pensa la cerniera), altrimenti quello in cui tira la fune
  back() { const T = this.T; if (T && T.phase === 'fermo' && !T.lodged) { this.drop(); this.st = null; this.lav.ui(); this.ui(); return; } this.st = 'taglio'; const n = this.rope && this.rope.to.p; if (n && this.lav.guide && !this.lodged) { const p = this.P(), d = unit(n[0] - p[0], n[1] - p[1]), e = ang(this.wish, d), ok = e <= 28; const v = (this.seen || {})[deg(ok ? this.wish : d)]; if (this.x.side(ok ? this.wish : d)) this.x.tell('ATTORNO portato ' + (v && v.ok ? 'dove la via è libera' : 'nel verso della fune') + ': qui la tacca' + (v && !v.ok ? ' · Attento, di là ' + v.why : ok && e > 8 ? ' · La fune tira ' + Math.round(e) + '° di lato, la cerniera la guida' : '')); } this.lav.ui(); this.ui(); }
  // chi tira se ne va e la pianta è ancora impigliata: resta lì, ferma
  settle() { const T = this.T; if (T && T.pull && T.pull.fune && T.phase !== 'fermo') { T.pull = null; T.phase = 'fermo'; T.lodged = true; T.fune = null; T.vx = T.vz = T.om = 0; } }
  // smonta tutto e si torna a scegliere
  redo() { if (this.st !== 'tira' || this.fail > 0) return; this.lav.msgT = 0; $('#toolMsg').hidden = true; this.settle(); this.afresh(); }
  afresh(t) { const x = this.x, w = this.w; x.fade(() => { if (this.w !== w) return; this.drop(); x.tools.back(); x.calm(); this.lav.tool = this.kind; this.lav.open = true; this.enter(); this.lav.ui(); if (t) this.lav.say(t, 5, 1); }); }
  drop() { const T = this.T; if (T && T.fune && T.fune === this.rope) { this.settle(); T.fune = null; } this.tiro.clear(); this.rope = this.w = null; this.x.keep([]); this.stopPull(); this.x.flexTo([0, 0]); }
  reset() { this.drop(); this.st = null; this.self = 0; this.fast = false; this.jam = this.over = this.fail = 0; this.yank = null; this.danger = false; this.B = this.C = null; this.x.motor(0, 0); this.ui(); }
  // si chiude la barra degli attrezzi: se è montato resta montato, e lui torna alla motosega
  leave() {
    if (this.st === 'scelta') { this.st = null; this.drop(); } this.stopPull(); const J = this.x.tools.job, w = this.w;
    if (this.st === 'monta' && w) { if (this.rope && this.rope.L0 > 0) { if (J && J.ph === 'tiro') this.tiro.leave(); } else { this.st = 'annulla'; this.x.fade(() => { if (this.w !== w) return; this.drop(); this.st = null; if (this.x.tools.job) this.x.tools.back(); this.lav.ui(); this.ui(); }); } }
    this.ui();
  }

  // ---------------------------------------------------------------- a ogni immagine
  // punto legato, nelle coordinate del fusto
  P() { const T = this.T, f = this.rope; if (T && T.d) { const g = T.fune; T.fune = f; const p = T.tieW(); T.fune = g; return p; } const l = this.x.lean(), s = this.x.sweep(f.h); return [l[0] * s, l[1] * s, f.h]; }
  tick(dt) {
    if (this.w) { if (this.tiro.w === this.w) this.live = true; else if (this.live) return this.lost(); }
    const x = this.x, T = this.T, f = this.rope, m = Math.min(dt, 0.05); if (f && f.L0 > 0) {
      const P = this.P(); if (this.st === 'tira' && !this.near && this.lodged && f.run > 0.5 && f.spans(P)[0] / (f.doppia ? 2 : 1) < (this.B ? 0.9 : 1.9)) this.arrived(); const su = this.st === 'tira' && !(this.fail > 0) && !this.near && (!this.tf || this.tiro.pronta), gas = su && this.gas, dito = su && this.tf && !this.gas && !this.mol ? this.dito : null, tira = gas || dito != null; if (T && T.lodged && tira && f.T > 30) T.hook(f); else if (T && !this.lodged && T.fune !== f && T.d) T.fune = f;
      const b = f.step(m, P, gas, this.st === 'tira' && this.mol && (!this.tf || su), dito); if (b) this.broken(b); if (tira) this.pulling(m, T, f); else this.slipT = 0; this.v0 = f.v; if (this.tf) this.levaTick(m, f);
      // la pianta intera si piega: spostamento della cima dalla forza sul fusto come una mensola
      const F = f.force(P), r = x.rad(), k = !T || T.phase === 'su' ? f.h * f.h / (2 * x.E() * Math.PI * r ** 4 / 4) : 0; x.flexTo([F[0] * k, F[1] * k], 1 - Math.exp(-m * 9)); x.motor(this.tf ? 0 : gas ? 1 : this.st === 'tira' ? 0.25 : 0, cl(f.T / VE.F, 0, 1)); if (T && T.pull && T.pull.fune && T.th > 1.35 && Math.abs(T.om) < 0.02 && T.com()[1] < 1.2) { T.pull = T.fune = null; this.stopPull(); this.st = 'guarda'; this.lasciaCoda(); f.L0 = Math.max(f.L0, f.spans(P).reduce((a, b) => a + b, 0) + 0.4); this.lav.say('È a terra', 2.5); this.lav.ui(); this.ui(); }
    } else x.motor(0, 0); if (this.tf) this.levaDraw(dt);
    // va giù da sola: molla la fune e la guarda
    if (this.st === 'tira' && T && !this.lodged && T.phase !== 'su' && T.th > 0.12) { this.stopPull(); this.st = 'guarda'; this.lasciaCoda(); this.lav.ui(); this.ui(); }
    if (this.st === 'guarda' && T) { // si è fermata a metà: ancora in bilico si tira di nuovo, impigliata si lega al piede
      if (T.poised && !T.lodged) { const via = ['fugge', 'guarda'].includes(this.tiro.ph); this.st = via ? 'monta' : 'tira'; if (via) { this.tiro.go(this.w.E); this.tiro.next('vaVerr'); } this.told = {}; x.calm(); this.lav.say('Si è fermata a ' + it(T.th / RD, 0) + '°: tira ancora', 4); this.lav.ui(); this.ui(); }
      else if (T.phase === 'fermo' && T.lodged && !(this.jam > 0)) this.jam = 2.6; if (this.jam > 0 && (this.jam -= dt) <= 0) { this.jam = 0; this.afresh('Impigliata: la fune va legata al piede e si tira all’indietro'); }
    }
    if (this.w && !(x.tools.job && x.tools.job.ph === 'tiro' && x.tools.oper.on)) this.tiro.draw(x.cam(), dt); if (this.away() && T && T.phase === 'fermo' && !T.lodged && !this.over) this.over = 1.2; if (this.over && this.away()) { this.over -= dt; if (this.over <= 0) this.finish(); }
    if (this.st === 'scelta') this.sought(); // la direzione libera è stata trovata? Il consiglio cambia, se non è già stato scelto altro
    if (this.self === 1 && this.st === 'scelta' && x.ready()) this.selfMount();
    // ancoraggio strappato: il verricello fa un balzo verso il carico, poi si sceglie un altro punto
    if (this.yank && this.w) { const y = this.yank; y.t = Math.min(1, y.t + dt / 0.28); this.w.Cp.copy(y.p).addScaledVector(this.w.Cf, 0.32 * (1 - (1 - y.t) ** 2)); this.w.Cp.y = y.p.y + 0.12 * Math.sin(Math.PI * y.t); if (this.tf) this.w.yankT = 1; else this.tiro.setWin(this.tiro.ground()); this.tiro.sck = null; if (y.t >= 1) this.yank = null; }
    if (this.fail > 0 && (this.fail -= dt) <= 0) { this.fail = 0; this.afresh(); }
    if (this.st === 'torna' && !x.tools.job) this.back(); if (this.st === 'taglio' && this.lav.open && this.lav.tool === this.kind && !x.tools.job && x.ready()) this.goBack(); /* stava ancora posando un cuneo */ if (this.tiro.ph !== this.phK) { this.phK = this.tiro.ph; this.ui(); } if ((this.uiT -= dt) <= 0) { this.uiT = 0.1; this.gauge(); } if (this.st === 'scelta') { this.marks(); if ((this.mapT -= dt) <= 0) { this.mapT = 0.1; this.map($('#tMap')); } } else if (this.away() && (this.mapT -= dt) <= 0) { this.mapT = 0.12; this.map($('#plan'), true); }
  }
  // il piede è arrivato a chi lo tira e la pianta non è ancora a terra: serve un ancoraggio più lontano
  arrived() {
    this.near = true; const da = this.lock && this.auta, v = this.fast; this.stopPull(); this.ui(); this.lav.say('Il piede è arrivato ' + (this.B ? 'alla carrucola' : 'al verricello') + ' e la pianta non è ancora a terra: ' + (da ? 'mi sposto più lontano' : 'tocca Sposta e scegli un ancoraggio più lontano'), 5, 1);
    if (da) { this.settle(); this.auto(v); }
  }
  // operatore spento dal menu: senza chi lo usa il verricello si toglie
  lost() { this.reset(); const L = this.lav; if (L.tool === this.kind) { L.open = false; L.tool = 'sega'; } L.ui(); }
  // messaggi mentre tira
  pulling(dt, T, f) {
    const say = (k, t, s = 4, b = 1) => { if (this.told[k]) return; this.told[k] = 1; this.lav.say(t, s, b); }; if (f.T > 300 && !this.told.x) { this.told.x = 1; x0(this); } this.slipT = f.slip ? (this.slipT || 0) + dt : 0;
    if (this.tf) {
      const intera = !T || !T.cut || T.t > 0.6 * T.r; if (f.duro) this.duroT = (this.duroT || 0) + dt; else this.duroT = 0; if (this.duroT > 0.5) say('duro', 'La leva non va più: ci vorrebbero più di 90 kg di braccia', 4); if (f.T > TF.F) say('oltre', 'Oltre i 3.200 kg di portata: ' + (this.lodged ? 'fermati e usa il tiro doppio' : intera ? 'la pianta è ancora intera, si piega e basta. Prima la tacca e il taglio' : 'fermati, o si trancia la spina. Assottiglia la cerniera, o alzala prima coi cunei'), 5.5);
      else if (intera && !this.lodged && this.lav.guide && this.need && f.T / G > this.need.safe * 1.4 + 150 && !(T && T.d && !T.cut)) say('teso', 'Per adesso basta: la pianta è ancora intera e la fune la piega soltanto', 4);
    }
    if (this.slipT > 0.6) say('slip', this.lodged ? 'Più di 1.000 kg non ne fa: ' + (this.dbl ? 'cambia direzione di tiro' : 'tocca Sposta e usa il tiro doppio') : !T || !T.cut || T.t > 0.6 * T.r ? '1.000 kg, il massimo: la pianta è ancora intera, si piega e basta. Prima la tacca e il taglio' : 'Più di 1.000 kg non ne fa: lega più in alto o assottiglia la cerniera', 5);
    if (T && T.phase === 'su' && T.cut && T.t > (this.need && this.need.tc || 9) && T.split(Math.min(T.load(T.th), T.Mp)) > 0.6 * T.Gi) say('spacca', 'Attento: col legno rimasto così spesso (' + it(T.t * 100) + ' cm) il fusto si può spaccare. Molla, e prima assottiglia la cerniera', 5);
  }
  broken(k) {
    const f = this.rope, A = f[k].a, x = this.x; A.rotto = true; x.crack(); x.thud(2); x.buzz(40); x.pullUp(A, k === 'B' ? this.w.Bn.clone().negate() : this.w.Cf); this.stopPull(); this.lav.say((A.su ? 'La pianta da ' : 'Il ceppo da ') + Math.round(A.d * 100) + ' cm ha ceduto a ' + mila(kg(f.brokeT)) + ' kg: le radici si sono strappate. Serve un ancoraggio più grosso' + (k === 'B' ? ': la carrucola porta più del tiro, fino al doppio' : ''), 6, 1); this.fail = 3.6; x.cutCam(); this.yank = k === 'C' ? { t: 0, p: this.w.Cp.clone() } : null; this.ui();
  }
  // la pianta parte mentre lui è al verricello. Vero se se ne occupa lui
  falls(T) {
    if (!this.away() || !this.w) return false; const E = this.w.E, d = T.d, p = [E.x, -E.z], a = p[0] * d[0] + p[1] * d[1], y = -p[0] * d[1] + p[1] * d[0], w = this.x.crown() + 1; this.danger = a > 0.5 && a < this.x.H() + 1.5 && Math.abs(y) < w + 0.05 * a; if (this.st !== 'tira' || this.danger) { this.stopPull(); this.st = 'guarda'; }
    if (this.danger && this.x.tools.job && this.x.tools.job.ph === 'tiro') { const g = y >= 0 ? 1 : -1, l = w + 2.5 - Math.abs(y), e = [p[0] - d[1] * g * l - d[0] * 0.8, p[1] + d[0] * g * l - d[1] * 0.8]; this.w.F = { x: e[0], z: -e[1], yaw: yawOf(-e[0], e[1]) }; this.tiro.flee(); this.lav.say('Ti viene addosso: molla tutto e via di lato!', 3, 1); } this.ui(); this.lav.ui(); return true;
  }
  // il tronco a terra è finito sul verricello?
  crushed() { const T = this.T, w = this.w; if (!T || !w || this.lodged) return null; const a = T.at(0, 0.5)[0], b = T.at(0, T.H - T.hb)[0], q = [w.Cp.x - T.org[0], -w.Cp.z - T.org[1]], s = q[0] * T.d[0] + q[1] * T.d[1], y = -q[0] * T.d[1] + q[1] * T.d[0]; return s > Math.min(a, b) && s < Math.max(a, b) && Math.abs(y) < T.r + 0.3; }
  after() { if (!this.w) return ''; const l = Math.hypot(this.w.Cp.x, this.w.Cp.z); return this.crushed() ? ' · È finita sul verricello: era a ' + it(l, 0) + ' m, la pianta è alta ' + it(this.x.H(), 0) + '. La prossima volta carrucola e verricello di lato' : this.danger ? ' · Il verricello era dentro la zona di caduta: ti è andata bene' : ''; }
  finish() { this.over = 0; this.st = 'finito'; const J = this.x.tools.job; if (J) { J.mode = 'sega'; if (this.tiro.ph !== 'fugge') this.tiro.next('guarda'); } this.lav.open = false; this.lav.tool = 'sega'; this.lav.ui(); this.ui(); }

  // ---------------------------------------------------------------- dito sull'immagine
  down(e, pts) {
    const p = { x: e.clientX, y: e.clientY }; if (pts.size > 1) { this.g = null; this.dito = null; return; } if (this.tf && this.st === 'tira' && this.rope) { this.g = { k: 'leva', id: e.pointerId, ...p, m: 0, ...this.verso() }; this.dito = this.rope.a; return; } const b = this.st === 'scelta' && !this.lodged ? this.bandPx() : null;
    this.g = b && Math.abs(p.x - b[0]) < 62 && Math.abs(p.y - b[1]) < 46 ? { k: 'fascia', id: e.pointerId, ...p, h: this.h, m: 0 } : { k: 'vista', id: e.pointerId, ...p, m: 0, t: performance.now() };
  }
  move(dx, dy, e) {
    const g = this.g; if (!g || g.id !== e.pointerId) return; g.m += Math.hypot(dx, dy); if (g.k === 'fascia') { const a = this.x.toPx(this.axis(g.h)), b = this.x.toPx(this.axis(g.h + 0.5)), k = Math.max(20, (a[1] - b[1]) * 2); g.h = cl(g.h - dy / k, VE.hmin, VE.hmax); const h = Math.round(g.h * 10) / 10; if (h !== this.h) { this.h = h; this.changed(); } return; }
    if (g.k === 'leva') { this.muovi(dx, dy); return; } if (this.st === 'scelta') this.x.orbit(dx, dy); else { this.off.a -= dx * 0.007; this.off.p = cl(this.off.p + dy * 0.004, -0.12, 0.7); }
  }
  // dito sull'immagine: in su verso il carico (in giù, se il carico viene verso chi guarda), e di lato segue la leva quando si muove di lato
  verso() { const y = this.x.yaw(), u = this.w.Cf, f = -(u.x * Math.sin(y) + u.z * Math.cos(y)); return { sg: f > -0.35 ? 1 : -1, lat: u.x * Math.cos(y) - u.z * Math.sin(y) }; }
  muovi(dx, dy) { const g = this.g; if (this.dito == null || !this.w || !g) return; this.dito = cl(this.dito + (-dy * g.sg + dx * g.lat) / PX_CORSA * (LV.max - LV.min), LV.min, LV.max); this.mossa = true; }
  // la leva disegnata a destra: il dito dice dove portarla, il pomello mostra dov'è
  levaUI() {
    const e = $('#leva'); if (!e) return; addEventListener('resize', () => { this.lvH = 0; }); const at = (v) => { const r = $('#lvT').getBoundingClientRect(); this.dito = cl(LV.min + (1 - (v.clientY - r.top - 31) / Math.max(1, r.height - 62)) * (LV.max - LV.min), LV.min, LV.max); }, no = (v) => { if (this.padId === v.pointerId) { this.padId = null; this.dito = null; } };
    e.addEventListener('pointerdown', (v) => { if (this.st !== 'tira' || !this.rope) return; v.preventDefault(); e.setPointerCapture?.(v.pointerId); this.padId = v.pointerId; if (this.lock) this.stopPull(); this.mossa = true; at(v); }); e.addEventListener('pointermove', (v) => { if (this.padId === v.pointerId) at(v); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(k, no);
  }
  levaDraw(dt) {
    const f = this.rope; if (this.st !== 'tira' || !f) return; if (!(this.lvH > 0)) this.lvH = $('#lvT').clientHeight - 62; const h = this.lvH, d = this.dito, y = ((1 - f.s) * h).toFixed(1), o = d == null ? '' : ((1 - (d - LV.min) / (LV.max - LV.min)) * h).toFixed(1); if (h > 0) { if (y !== this.lvY) $('#lvK').style.transform = `translateY(${this.lvY = y}px)`; if (o !== this.lvO) { const g = $('#lvG'); this.lvO = o; g.style.opacity = o ? 1 : 0; if (o) g.style.transform = `translateY(${o}px)`; } }
    if ((this.lvT = (this.lvT || 0) - dt) <= 0) { this.lvT = 0.12; const k = Math.round(f.sforzo() / G); $('#lvN').textContent = f.rotta ? '—' : k; $('#lvK').className = f.rotta || k > 65 ? 'no' : k > 40 ? 'so' : ''; $('#leva').classList.toggle('puls', !this.mossa); }
  }
  // quello che succede dentro il tirfor: si sente e si sente in mano
  levaTick(dt, f) {
    const x = this.x, k = cl(f.T / TF.F, 0, 1); for (const e of f.ev) { if (e === 'presa') x.ganasce(k); else if (e === 'spina') { x.crack(); x.thud(1.2); x.buzz(40); this.dito = null; if (this.g && this.g.k === 'leva') this.g = null; this.padId = null; const l = this.lock; this.stopPull(); this.riprende = l; this.lav.say('Spina di sicurezza tranciata a ' + mila(kg(f.rottaT)) + ' kg: la portata è 3.200. La fune resta tenuta, ma la leva gira a vuoto finché non la cambia', 6.5, 1); this.ui(); } else if (e === 'nuova') this.lav.say('Spina nuova: erano di scorta nella maniglia. Adesso piano, sotto i 3.200 kg', 4); } f.ev.length = 0;
    if (Math.abs(f.w) > 0.15 && f.T > 3000) x.buzz(3 + 13 * cl(f.sforzo() / LV.Fmax, 0, 1));
  }
  zoom(k) { if (this.st === 'scelta') this.x.zoomBy(k); else this.off.z = cl(this.off.z * k, 0.55, 2.2); }
  orbit(dx, dy) { this.move(dx, dy, { pointerId: null }); if (this.st !== 'scelta') { this.off.a -= dx * 0.007; this.off.p = cl(this.off.p + dy * 0.004, -0.12, 0.7); } else this.x.orbit(dx, dy); }
  up(e) { const g = this.g; this.g = null; if (g && g.k === 'leva') this.dito = null; if (!g || g.id !== e.pointerId || g.k !== 'vista' || g.m > 9 || this.st !== 'scelta') return; let b = null, bd = 40; for (const a of this.list) { const q = this.x.toPx(this.W([a.x, a.y], Math.min(0.45, a.h))); if (q[2] > 1) continue; const d = Math.hypot(q[0] - g.x, q[1] - g.y); if (d < bd) { bd = d; b = a; } } if (b) this.pickA(b); }
  axis(h) { const l = this.x.lean(), s = this.x.sweep(h); return this.W([l[0] * s, l[1] * s], h); }
  bandPx() { return this.x.toPx(this.axis(this.h)); }

  // ---------------------------------------------------------------- inquadratura
  // mentre si sceglie: da dietro la pianta verso dove tira la fune, abbastanza lontano da vedere la fascia
  view() { if (this.st !== 'scelta') return null; const f = this.face || this.wish, d = unit(f[0], f[1]), y = Math.atan2(-d[0], d[1]) + 0.3, port = this.x.port(); return { c: new V(0, port ? 2.1 : 1.9, 0), yaw: y, pitch: 0.2, dist: port ? 5.6 : 6.4 }; }
  // dietro chi cammina; poi alle spalle di chi tira, con la pianta in fondo
  // Mentre si tira si guarda chi tira, oppure il piede della pianta da vicino (tasto VISTA). Da sola la vista passa al piede appena comincia a strisciare
  get alPiede() { const T = this.T; if (this.vista) return this.vista === 'piede'; if (this.lodged && T && T.pull && T.pull.go && !this.visto) { this.visto = true; this.ui(); } return !!(this.lodged && this.visto); }
  // di fianco al piede, dalla parte dove nessun fusto copre la vista. v: dal verricello alla pianta
  camPiede(at) {
    const w = this.w, f = this.lodged ? this.foot() : [0, 0], F = new V(f[0], 0, -f[1]), v = new V(F.x - w.Cp.x, 0, F.z - w.Cp.z).normalize(), D = (this.x.port() ? 3.1 : 3.5) + (this.lodged ? 0 : 0.6), T = this.T, dir = (a) => { const c = Math.cos(a * RD), s = Math.sin(a * RD); return [v.x * c - v.z * s, v.x * s + v.z * c]; };
    const voto = (a) => { const [x, z] = dir(a), p = [F.x + x * D, F.z + z * D]; let m = 0.6; for (const b of [...this.list, ...(this.lodged ? [{ x: 0, y: 0, r: (T ? T.r : 0.2) + 0.05 }] : [])]) m = Math.min(m, near0(p, [F.x, F.z], [b.x, -b.y]) - b.r - (Math.hypot(p[0] - b.x, p[1] + b.y) < b.r + 0.5 ? 1 : 0)); return m - 0.004 * Math.abs(Math.abs(a) - 102); };
    if (this.latoP == null || voto(this.latoP) < 0.02) { let bs = -9; for (let a = 60; a <= 130; a += 7) for (const g of [1, -1]) { const q = voto(a * g) + (this.latoP != null && g === Math.sign(this.latoP) ? 0.15 : 0); if (q > bs) { bs = q; this.latoB = a * g; } } this.latoP = this.latoB; }
    const [x, z] = dir(this.latoP); return at(F, x, z, D, this.lodged ? 1.2 : 1.45, new V(F.x - v.x * 0.22, 0, F.z - v.z * 0.22), this.lodged ? 0.4 : 0.85);
  }
  // la pianta va: molla la coda, abbassa le mani e la guarda
  lasciaCoda() { if (!this.danger && this.tiro.ph === 'tira') this.tiro.next('guarda'); }
  cam() {
    // la pianta che cade si guarda da vicino, come quando si abbatte senza fune; se viene addosso a chi tira si resta con lui
    if (this.st === 'guarda' && !this.danger && this.T && this.T.phase !== 'su' && this.x.cade()) return null;
    const w = this.w, s = this.tiro.s, x = this.x, P = x.tools.pose, o = this.off; if (!w || !this.away() || !x.tools.job || x.tools.job.ph !== 'tiro' || !s) return this.st === 'guarda' && this.lastCam ? this.lastCam : null; const at = (c, ax, az, dist, h, look, ly) => { const a = Math.atan2(ax, az) + o.a, d = dist * o.z, p = new V(c.x + Math.sin(a) * d, Math.max(0.5, h + o.p * d), c.z + Math.cos(a) * d), v = new V(look.x - c.x, 0, look.z - c.z), l = v.length(), b = Math.atan2(v.x, v.z) + o.a; return { p, l: new V(c.x + Math.sin(b) * l, ly, c.z + Math.cos(b) * l) }; }; let r;
    if (this.fail > 0) { const f = w.Cf, g = w.Cs, a = Math.atan2(-g.x * 0.8 + f.x * 0.5, -g.z * 0.8 + f.z * 0.5); return this.lastCam = at(new V(w.C.x, 0, w.C.z), Math.sin(a), Math.cos(a), 3.3, 1.55, new V(w.Cp.x, 0, w.Cp.z), 0.5); }
    if (['vaPianta', 'lega', 'alza'].includes(s.ph)) { const S = w.S1, hi = s.ph === 'alza', m = this.W(this.foot()).setY(0), o = [-Math.sin(S.yaw * RD), -Math.cos(S.yaw * RD)], a = (S.yaw + (hi ? 98 : 118)) * RD, c = hi ? new V(m.x + o[0] * 1.5, 0, m.z + o[1] * 1.5) : m; r = at(c, Math.sin(a), Math.cos(a), hi ? x.port() ? 5.4 : 5 : 3.4, 1.55, c, hi ? 2.3 : 1.15); }
    else if (['portaB', 'porta', 'vaVerr', 'torna1'].includes(s.ph)) { const y = this.cy == null ? P[3] * RD : this.cy; this.cy = y + wr(P[3] * RD - y) * 0.03; const f = [Math.sin(this.cy), Math.cos(this.cy)], c = new V(P[0], 0, P[1]); r = at(c, -f[0] * 0.95 - f[1] * 0.42, -f[1] * 0.95 + f[0] * 0.42, 3.5, 1.95, new V(c.x + f[0] * 3, 0, c.z + f[1] * 3), 1.0); }
    else if (['aggancia', 'monta'].includes(s.ph)) { const S = s.ph === 'monta' ? w.Em : w.Bs, c = s.ph === 'monta' ? w.Cp : w.Bp, y = S.yaw * RD, f = [Math.sin(y), Math.cos(y)], t = s.ph === 'monta' ? -1 : 1; r = at(c, f[0] * 0.3 + f[1] * t * 0.9, f[1] * 0.3 - f[0] * t * 0.9, 3.0, 1.5, c, 0.62); }
    else if (s.ph === 'tira' && this.st === 'tira' && this.alPiede) { this.cy = null; r = this.camPiede(at); }
    else { this.cy = null; const m = this.W([0, 0]), v = new V(m.x - w.Cp.x, 0, m.z - w.Cp.z), l = v.length() || 1; v.divideScalar(l); const c = new V((w.E.x + w.Cp.x) / 2, 0, (w.E.z + w.Cp.z) / 2), T = this.T, q = T && T.phase !== 'su' ? x.top() : null, D = this.tf ? x.port() ? 3.5 : 4.4 : x.port() ? 3.9 : 5.6;
      // spostata di lato quanto basta per vedere la pianta senza altri fusti in mezzo, con l'uomo e il verricello ancora in campo
      if (w.q == null) {
        const n = [v.z, -v.x], half = x.port() ? 22 : 36, g = Math.sign(w.Cs.x * n[0] + w.Cs.z * n[1]) || 1; let bs = -99; for (let i = -17; i <= 17; i++) {
          const e = i * 0.16, p = [c.x - v.x * D + n[0] * e, c.z - v.z * D + n[1] * e], t = [m.x - p[0], m.z - p[1]], off = (a, z) => ang(t, [a - p[0], z - p[1]]); let f = 0.55, h = 0; for (const b of this.list) if (b.su) { const B = [b.x, -b.y]; f = Math.min(f, near0(p, [m.x, m.z], B) - b.r); h += Math.max(0, 0.42 - near0(p, [w.E.x, w.E.z], B) + b.r) + 0.7 * Math.max(0, 0.3 - near0(p, [w.Cp.x, w.Cp.z], B) + b.r); }
          const s = 2 * f - 4 * h - 0.12 * Math.max(0, off(w.E.x, w.E.z) - half + 4) - 0.12 * Math.max(0, off(w.Cp.x, w.Cp.z) - half + 2) + Math.min(0, near0(p, [w.Cp.x, w.Cp.z], [w.E.x, w.E.z]) - 0.45) - 0.12 * Math.abs(e + (this.tf ? 1.4 : 0.9) * g); if (s > bs) { bs = s; w.q = e; }
        }
      }
      const X = -v.x * D + v.z * w.q, Z = -v.z * D - v.x * w.q; r = at(c, X, Z, Math.hypot(X, Z), x.port() ? 1.95 : 1.75, new V(c.x + v.x * l, 0, c.z + v.z * l), q ? cl(q.y * 0.6, 1.2, 3.4) : x.port() ? 0.09 * l + 0.95 : 0.35);
      if (q && s.ph !== 'fugge') { r.l.x = r.l.x * 0.6 + q.x * 0.4; r.l.z = r.l.z * 0.6 + q.z * 0.4; }
      // alla leva: la pianta e chi pompa tutti e due in campo, spostati a sinistra di quanto occupa la leva disegnata a destra
      if (this.tf && s.ph !== 'fugge') { const p = r.p, a0 = Math.atan2(r.l.x - p.x, r.l.z - p.z), a1 = Math.atan2(c.x + 0.25 * w.Cf.x - p.x, c.z + 0.25 * w.Cf.z - p.z), d = wr(a1 - a0), k = (x.port() ? 9 : 15) * RD, a = a0 + d - Math.sign(d) * Math.min(Math.abs(d), k) - (x.port() ? 5.5 : 8) * RD, R = Math.hypot(r.l.x - p.x, r.l.z - p.z); r.l.set(p.x + Math.sin(a) * R, r.l.y - (q ? 0 : x.port() ? 0.05 * R : 0.075 * R), p.z + Math.cos(a) * R); } }
    return this.lastCam = r;
  }

  // ---------------------------------------------------------------- mappa dall'alto, girata come si sta guardando
  frameMap(cv) { const y = this.x.yaw(), c = Math.cos(y), s = Math.sin(y), w = cv.width, h = cv.height, L = this.list, R = this.mapR = Math.max(12, ...[this.B, this.C].filter(Boolean).map((a) => Math.hypot(a.x, a.y) + 3), ...(this.st === 'scelta' ? L.map((a) => Math.min(24, Math.hypot(a.x, a.y) + 1.5)) : [])), k = Math.min(w, h) / 2 / R; return { k, f: (p) => [w / 2 + k * (p[0] * c + p[1] * s), h / 2 + k * (p[0] * s - p[1] * c)] }; }
  tapMap(px, py) { if (this.st !== 'scelta') return; const m = this.frameMap($('#tMap')); let b = null, bd = 62; for (const a of this.list) { const q = m.f([a.x, a.y]), d = Math.hypot(q[0] - px, q[1] - py) - 6 * (a.d > 0.25 ? 1 : 0); if (d < bd) { bd = d; b = a; } } if (b) this.pickA(b); }
  map(cv, small) {
    if (!cv.clientWidth) return; const g = cv.getContext('2d'), w = cv.width, h = cv.height, M = this.frameMap(cv), F = M.f, k = M.k, T = this.T, lod = this.lodged, H = this.x.H(), W = T && T.phase !== 'su' && !lod ? T.d : this.wish, p0 = this.rope && this.rope.L0 ? this.P() : this.foot(), gd = this.lav.guide, L = this.list; g.clearRect(0, 0, w, h); g.lineCap = g.lineJoin = 'round';
    const dot = (p, r, f, s, lw = 2) => { const q = F(p); g.beginPath(); g.arc(q[0], q[1], r, 0, 7); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.lineWidth = lw; g.strokeStyle = s; g.stroke(); } return q; }, line = (P, c, lw, dash) => { g.beginPath(); P.forEach((p, i) => { const q = F(p); if (i) g.lineTo(...q); else g.moveTo(...q); }); g.setLineDash(dash || []); g.lineWidth = lw; g.strokeStyle = c; g.stroke(); g.setLineDash([]); };
    // zona dove arriva cadendo
    if (!lod) { const a0 = Math.atan2(W[1], W[0]), Q = [[0, 0]]; for (let i = -7; i <= 7; i++) Q.push([Math.cos(a0 + i * 5 * RD) * H, Math.sin(a0 + i * 5 * RD) * H]); g.beginPath(); Q.forEach((p, i) => { const q = F(p); if (i) g.lineTo(...q); else g.moveTo(...q); }); g.closePath(); g.fillStyle = 'rgba(255,106,74,.17)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,106,74,.5)'; g.setLineDash([7, 7]); g.stroke(); g.setLineDash([]); line([[0, 0], [W[0] * H, W[1] * H]], 'rgba(139,240,139,.55)', 3, [2, 9]); }
    else { const a = T.at(0, 0)[0], b = T.at(0, (T.H - T.hb) * 0.95)[0], d = T.d, o = T.org; line([[o[0] + d[0] * a, o[1] + d[1] * a], [o[0] + d[0] * b, o[1] + d[1] * b]], '#8a6a42', small ? 6 : 9); }
    if (this.C) { const P = [p0]; if (this.B) P.push([this.B.x, this.B.y]); P.push([this.C.x, this.C.y]); const t = this.rope ? this.rope.T / VE.F : 0; line(P, t > 0.7 ? '#ff8a5a' : '#fff3d6', small ? 4 : 5); }
    for (const a of L) {
      const s = a === this.B || a === this.C; if (small && !s && !a.su) continue; const j = gd && !small ? this.judge(a, this.role === 'B' ? 'B' : 'C').k : 'x', c = s && !small ? '#ff9a35' : a.rotto ? '#777' : COL[j], r = small ? 5 + a.d * 14 : 13 + a.d * 26; const q = dot([a.x, a.y], r, s ? '#ff9a35' : a.su ? 'rgba(58,84,60,.95)' : 'rgba(70,56,38,.95)', c, s ? 5 : 3); if (small) continue;
      g.fillStyle = s ? '#1d1306' : '#fff'; g.font = 'bold ' + (r > 21 ? 23 : 20) + 'px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.round(a.d * 100), q[0], q[1] + 1);
    }
    dot([0, 0], small ? 8 : 15, '#d6b07a', '#4f3a22', 5); const n = F([0, 0]); if (!small) { g.fillStyle = '#2a1d0e'; g.font = 'bold 17px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('●', n[0], n[1]); }
    if (this.away() && this.w) { const P = this.x.tools.pose, q = F([P[0], -P[1]]); g.beginPath(); g.arc(q[0], q[1], small ? 6 : 9, 0, 7); g.fillStyle = '#7ec8ff'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#0f1f1b'; g.stroke(); }
    if (small) { const kgT = this.rope ? kg(this.rope.T) : 0, D = this.B || this.C; $('#planT').textContent = D ? it(Math.hypot(D.x - p0[0], D.y - p0[1]) + (this.B ? Math.hypot(this.B.x - this.C.x, this.B.y - this.C.y) : 0), 0) + ' m' : ''; let q = 0; if (T && T.phase === 'su' && T.cut) { const f = T.fune; T.fune = null; const L0 = T.load(-0.01); T.fune = f; q = cl((T.load(T.th) - L0) / Math.max(1, T.Mp - L0), 0, 1); } else if (lod && T.pull) q = cl(T.th / 1.45, 0, 1); $('#planB').style.width = Math.round(q * 100) + '%'; $('#planN').textContent = lod ? (kgT < 30 ? 'fune lenta' : 'verso terra') : !T || !T.cut ? 'pianta intera' : kgT < 30 ? 'fune lenta' : 'cerniera ' + it(T.t * 100) + ' cm'; }
  }
  // etichette sugli ancoraggi nell'immagine, e la fascia da alzare e abbassare
  marks() {
    const box = $('#ancs'), L = this.list; while (box.children.length < L.length) { const b = document.createElement('div'); box.append(b); } const gd = this.lav.guide, top = 92, vw = innerWidth;
    [...box.children].forEach((b, i) => { const a = L[i]; if (!a) { b.hidden = true; return; } const s = a === this.B || a === this.C, q = this.x.toPx(this.W([a.x, a.y], a.su ? 0.6 : a.h * 0.6)), vis = q[2] < 1 && q[0] > -20 && q[0] < vw + 20 && q[1] > top; b.hidden = !vis; if (!vis) return; const t = (s ? (a === this.C ? 'Verricello · ' : 'Carrucola · ') : '') + Math.round(a.d * 100) + (s ? ' cm' : ''); if (b.textContent !== t) b.textContent = t; const c = s ? 'sel' : gd ? this.judge(a, this.role).k : 'x'; if (b.className !== c) b.className = c; b.style.transform = `translate(${q[0].toFixed(1)}px,${(q[1] + (s ? 26 : 0)).toFixed(1)}px) translate(-50%,-50%)`; });
    const h = $('#bandH'), lo = this.lodged, q = lo ? null : this.bandPx(); h.hidden = !q || q[2] > 1; if (!h.hidden) { h.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,-50%)`; $('#bandT').textContent = it(this.h) + ' m'; }
  }
  gauge() {
    if (this.st !== 'tira') return; const f = this.rope, k = f.T / G, n = this.need, T = this.T, m = this.K.kg; $('#tKg').textContent = mila(Math.round(k / 10) * 10); $('#tG').classList.toggle('oltre', k > m); if (this.tf) $('#lvC').textContent = it(f.run) + ' m'; /* scala più larga in basso, dove serve precisione */ const at = (v) => 100 * Math.sqrt(cl(v / m, 0, 1)); $('#tNow').style.width = at(k) + '%'; const [c1, b1] = f.loads(), lim = Math.min(f.C.F * f.T / Math.max(c1, 1), f.B ? f.B.F * f.T / Math.max(b1, 1) : 1e9) / G; $('#tLim').style.left = at(lim) + '%'; $('#tLim').hidden = lim > m;
    // zona verde: quanto conviene tirare adesso
    const cut = T && T.phase === 'su' && T.cut && T.t <= Math.max(n && n.tc || 0, 0.24 * T.r), z = !this.lav.guide || !n ? null : n.lodged ? [n.go, Math.min(m, 2.2 * n.go)] : cut ? this.tf ? [Math.min(0.9 * m, n.now || n.go), Math.min(m, 1.3 * (n.now || n.go) + 120)] : [Math.min(900, (n.now || n.go)), Math.min(m, 2.5 * n.go + 80)] : [n.hold, n.safe]; const Z = $('#tZone'); Z.hidden = !z; if (z) { const a = Math.min(at(z[0]), 95); Z.style.left = a + '%'; Z.style.width = Math.max(5, at(z[1]) - a) + '%'; }
    const t = T ? [T.phase, T.t.toFixed(3), T.cut && T.cut.ver].join() : ''; if (t !== this.nk) { this.nk = t; if (T && T.phase === 'su' && !this.lodged) this.need = this.needs(); }
  }
  ui() {
    const c = document.body.classList, s = this.lav.open && this.lav.tool === this.kind ? this.st : null; c.toggle('tirfor', this.tf); c.toggle('scelta', s === 'scelta'); c.toggle('tira', s === 'tira'); const ph = this.tiro && this.tiro.ph; const acc = s === 'tira' && (this.lodged || this.tf); $('#tSkip').hidden = !(this.lav.open && (this.st === 'monta' || this.st === 'torna') && ph && ph !== 'tira') && !acc; $('#tSkip').textContent = acc ? this.fast ? 'TEMPO ×3' : 'TEMPO ×1' : 'SALTA ▸▸'; $('#tSkip').classList.toggle('vel', acc); $('#tMove').hidden = s !== 'tira'; $('#tVista').hidden = s !== 'tira'; $('#tVista b').textContent = this.alPiede ? 'Pianta' : 'Uomo'; $('#tMove').classList.toggle('puls', !!this.near); $('#ancs').hidden = s !== 'scelta'; if (s !== 'scelta') $('#bandH').hidden = true; if (s !== 'scelta') return;
    const lab = (a, r) => a ? (a.su ? 'pianta ' : 'ceppo ') + Math.round(a.d * 100) + ' cm' : r === 'B' ? 'no' : 'scegli'; $('#tC small').textContent = this.nm('VERRICELLO'); $('#tC b').textContent = lab(this.C, 'C'); $('#tB b').textContent = lab(this.B, 'B'); $('#tC').classList.toggle('on', this.role === 'C'); $('#tB').classList.toggle('on', this.role === 'B'); $('#tH').textContent = this.lodged ? 'al piede' : it(this.h) + ' m'; $('#tHm').hidden = $('#tHp').hidden = this.lodged; $('#tDbl').hidden = !this.lodged; $('#tDbl b').textContent = this.dbl ? 'sì' : 'no'; $('#tGo').disabled = !this.C; $('#tGo').textContent = this.go1 ? 'PROVO…' : 'MONTA';
    const n = this.need, e = $('#tNote'), j = this.note; e.className = this.lav.guide && j ? j.k : ''; const troppo = this.C && this.lav.guide && n.go > this.K.kg, lungo = this.C && this.lav.guide && this.tf && n.lodged && n.go < 900; if (troppo || lungo) e.className = 'so'; e.textContent = !this.C ? 'Tocca sulla mappa dove ancorarlo' : this.lav.guide ? j.k !== 'ok' ? j.t : troppo ? 'Servono circa ' + mila(n.go) + ' kg, ' + (this.tf ? 'più dei 3.200 del tirfor: ' + (n.lodged ? 'metti il tiro doppio' : 'alzala prima coi cunei') : 'e il verricello ne fa 1.000: qui ci vuole il tirfor') : lungo ? 'Bastano ' + mila(n.go) + ' kg: col verricello fai prima. Qui sono circa ' + mila(Math.round(this.slideL() / 0.3) * 10) + ' andate e ritorni' : n.lodged ? 'Per muovere il piede servono circa ' + mila(n.go) + ' kg' : n.giu ? 'Pende già da questa parte: con la cerniera giusta cade da sola' : 'Per farla partire bastano circa ' + mila(n.go) + ' kg' + (n.hold > 20 ? ', per tenerla ' + mila(n.hold) : '') : 'Decidi tu: diametri in centimetri';
  }
  // con la fune montata e la cerniera pronta il tasto grande porta al verricello
  get due() { const T = this.T; return this.st === 'taglio' && !!T && T.phase === 'su' && !!T.cut && !T.cut.tilted && T.t < 0.31 * T.r && T.fune === this.rope && !!this.rope; }
  // alla motosega con la fune montata: cosa fare adesso, o null
  sawHint() {
    const T = this.T, f = this.rope; if (!f || this.st !== 'taglio') return null; const n = Math.round(f.T / G / 10) * 10, k = n < 20 ? 'une lenta' : 'une a ' + mila(n) + ' kg'; if (this.due) return 'Cerniera di ' + it(T.t * 100) + ' cm, f' + k + ': ora tirala giù col ' + this.kind; if (!T && this.x.fresh()) return 'F' + k + ': adesso la tacca, da questa parte'; return null;
  }
  hint() { return this.nm(this.hint1()); }
  hint1() {
    if (this.fail > 0) return 'L’ancoraggio si è strappato'; const s = this.st, ph = this.tiro.ph, T = this.T, g = this.lav.guide, n = this.need; if (s === 'scelta') return this.q && !this.lodged ? 'Provo da che parte cade libera…' : this.lodged ? 'Tira il piede all’indietro: scegli un ceppo dalla parte opposta alla cima' : this.lav.guide ? 'Tocca dove ancorarlo, poi alza o abbassa la fascia' : 'Tocca un ceppo o una pianta sulla mappa; trascina la fascia sul fusto';
    const M = { vaPianta: 'Posa la motosega e va alla pianta', lega: 'Lega la fascia', alza: 'Spinge la fascia a ' + it(this.h) + ' m con la pertica', portaB: this.tf ? 'Stende la fune fino alla carrucola' : 'Porta verricello e fune alla carrucola', aggancia: 'Aggancia la carrucola', porta: this.tf ? 'Stende la fune fino all’ancoraggio: il verricello è già là' : 'Va all’ancoraggio con verricello e fune', monta: this.tf ? 'Infila la fune, la tira a mano e chiude le ganasce' : 'Monta il verricello', prende: this.tf ? 'Va alla leva col manico' : 'Prende la coda della fune', vaVerr: 'Torna al verricello', raccoglie: 'Raccoglie la coda della fune', torna1: 'Torna alla motosega: la fune resta tesa', fugge: 'Via di lato!' }; if (M[ph]) return M[ph];
    if (s === 'guarda' || s === 'finito') return this.x.said() || 'La pianta viene giù'; if (s !== 'tira') return 'Verricello montato'; const cut = T && T.cut && T.phase === 'su', k = this.rope.T / G;
    if (this.near) return 'Il piede è arrivato ' + (this.B ? 'alla carrucola' : 'al verricello') + ': tocca Sposta e ancorati più lontano'; const leva = 'Leva: dito su e giù'; if (this.tf && this.rope.rotta) return 'Cambia la spina tranciata: intanto la fune resta tenuta'; if (this.tf && !this.tiro.pronta) return 'Infila il manico sulla leva'; if (this.lodged) return this.tf ? leva + ', o tieni POMPA: il piede viene indietro poco alla volta' : 'Tieni premuto TIRA: il piede viene indietro finché la pianta è a terra'; if (T && T.poised) return 'È tagliata e in bilico: tira e viene giù'; if (T && T.phase !== 'su') return 'Si muove: continua a ' + (this.tf ? 'pompare' : 'tirare') + ' finché cade da sola'; if (!g) return this.tf ? leva + ', o tieni POMPA · Motosega per tornare a tagliare' : 'Tieni premuto TIRA · Motosega per tornare a tagliare con la fune tesa';
    if (!cut || T.t > n.tc && T.t > 0.24 * T.r) return n.giu ? 'Pende già da questa parte: ' + (k < 60 ? 'lascia la fune lenta e torna alla motosega' : 'molla la fune, o il fusto si può spaccare') : k < (n.hold > 20 ? n.hold : Math.min(25, 0.5 * n.safe)) ? this.tf ? 'Con la leva porta la fune ' + (n.hold > 20 ? 'a ' + mila(n.hold) + '-' : 'fino a ') + mila(n.safe) + ' kg, poi la motosega' : 'Tendi la fune, poco: ' + (n.hold > 20 ? mila(n.hold) + '-' : 'fino a ') + mila(n.safe) + ' kg, poi torna alla motosega' : k > n.safe * 1.2 + 10 ? 'Troppo teso prima del taglio: molla fino a ' + mila(n.safe) + ' kg, o ' + (k > n.spl ? 'il fusto si può spaccare' : 'parte mentre stai ancora tagliando') : 'Così va bene: adesso Motosega, e fai ' + (T && T.cut ? 'la cerniera' : 'tacca e taglio'); return this.tf ? (T.th > 0.004 ? 'Si alza: ' + it(T.th / RD) + '°' + (T.th < 0.06 ? ', continua con la leva' : ', manca poco') : 'Cerniera di ' + it(T.t * 100) + ' cm: ' + leva.toLowerCase() + ' finché parte' + (n.now ? ', circa ' + mila(Math.round(n.now / 50) * 50) + ' kg' : '')) : 'Cerniera di ' + it(T.t * 100) + ' cm: adesso tira finché parte';
  }
}
const wr = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// distanza del punto p dal tratto a-b
function near0(a, b, p) { const dx = b[0] - a[0], dy = b[1] - a[1], k = cl(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(a[0] + dx * k - p[0], a[1] + dy * k - p[1]); }
function x0(w) { w.x.tick(); }
