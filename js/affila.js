// Affilare la catena con la lima tonda, dente per dente, col dito. Il disegno da vicino sta in affila3d.js, i conti sul filo in filo.js.
//
// Come si fa davvero (guide di Stihl e Husqvarna): motore spento, barra stretta in una morsa. Si limano prima tutti i denti di una parte, dall'interno verso
// l'esterno, poi si gira la motosega e si fanno gli altri. La lima sta in piano, a 30° dalla perpendicolare alla barra, e taglia solo spingendo: tornando si solleva.
// Si va avanti finché sullo spigolo non c'è più la riga lucida: è lo spigolo tondo che riflette la luce. Alla fine si controllano i limitatori di profondità.
//
// Col dito: striscia lungo la lima verso il dente e la lima spinge; torna indietro (o alza il dito) e si solleva e torna; di lato la gira. Un aiuto leggero la
// riporta sui 30° quando manca poco.
import * as THREE from 'three';
import { CatenaVicina, Lima, Banco, Limatura, mani, asseLima } from './affila3d.js';
import { percorso } from './motosega.js';
import { DATI } from './moto-dati.js';
import { CORSA, Q } from './filo.js';
const V = THREE.Vector3, RD = Math.PI / 180, cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = cl(k, 0, 1); return k * k * (3 - 2 * k); };
// dove tocca il dente, in mm dal tallone della lima: a inizio spinta (vicino alla punta) e in fondo
const SA = 156, SB = 24, GUAD = 2.3, GIRA = 0.55, X0 = { piccola: 0.155, media: 0.215, grande: 0.29 }, LATO = ['destro', 'sinistro'];

export class Affilatura {
  // x: { renderer, ambiente() -> { luce, giro }, ver, tex(url, srgb), scheda(), id(), filo(), status(t, avviso), suono(k, v), tocco(ms), cambio(fn), misura() -> [larghezza, altezza], nitido(), salva(), pannello }
  constructor(x) { this.x = x; this.on = false; this.pronta = null; this.ph = null; this.dita = new Map(); this.zoom = 1; this.az = 8; this.el = 46; this.vis = {}; }

  // Prepara scena, guanti e colori la prima volta (un paio di secondi)
  prepara() {
    if (this.pronta) return this.pronta; const x = this.x, S = this.S = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(20, 1, 0.02, 6); this.C = new CatenaVicina(); this.lima = new Lima(); this.banco = new Banco(x.tex); this.pol = new Limatura(); this.C.g.add(this.lima.g, this.banco.g, this.pol.g); S.add(this.C.g);
    return this.pronta = mani(x.ver, x.tex).then((m) => { this.lima.mani = m; this.lima.g.add(m); }).catch((e) => { this.pronta = null; throw e; });
  }
  async scalda() { await this.prepara(); this.monta(); const R = this.x.renderer; try { await Promise.all([R.compileAsync(this.S, this.cam), R.compileAsync(this.banco.solo, this.cam)]); } catch { /* si preparano al primo disegno */ } }
  monta() {
    const x = this.x, id = x.id(), m = x.scheda(), P = percorso(id), a = x.ambiente(); this.f = x.filo(); this.S.environment = a.luce; this.S.environmentRotation.y = a.giro; this.giro = a.giro; this.C.monta(id, m, P, DATI[id].barra); this.lima.misura(this.C.q.df);
    this.x0 = X0[id]; this.mezza = P.h(this.x0) * 1e3 - this.C.r; this.C.bU.value = this.mezza; this.banco.metti(this.x0 * 1e3, this.mezza, this.C.q.bar); this.ridim();
  }

  // ---- apre e chiude. Vanno chiamati a schermo nero
  apri() {
    this.monta(); this.on = true; const f = this.f, S = f.stato(); this.prima = S.filo; this.lati0 = [...S.lati]; this.fr = new Float32Array(2 * f.n); this.pass = 0; this.detto = {}; this.pol.via(); this.dita.clear(); this.due = null; this.zoom = 1; this.az = 8; this.el = 46; this.esito = null; this.muto = 0; this.svelto = false; this.fa = 0; this.lima.giro = 0; this.x.nitido();
    document.body.classList.add('aff'); const [d, s] = [0, 1].map((l) => this.daFare(l).length); this.comincia(!d && s ? 1 : 0); if (!d && !s) this.conclusa();
  }
  chiudi() { this.on = false; this.ph = null; this.dita.clear(); document.body.classList.remove('aff', 'affS'); this.x.suono('lima', 0); this.x.nitido(); }
  daFare(l) { const f = this.f, o = []; for (let j = l; j < f.n; j += 2) if (!f.affilato(j)) o.push(j); return o; }
  // da che parte si comincia, e da quale dente: quello più rovinato, così si vede subito
  comincia(l) {
    this.lato = l; document.body.classList.toggle('affS', !!l); this.banco.lato.value = l ? -1 : 1; this.banco.vecchio = true; const f = this.f, L = this.daFare(l); this.tot = Math.ceil((f.n - l) / 2); let j = L.length ? L.reduce((a, b) => (f.a[b] + f.b[b] > f.a[a] + f.b[a] ? b : a)) : l; this.j = j; this.k = 2 * j; this.fase = this.meta = this.faseDi(this.k, j);
    this.s = this.sT = SA; this.su = 7; this.via = 1; this.th = 30; this.avanti = false; this.pass = 0; this.vai('lima'); this.dice(); this.pannello();
  }
  vai(ph) { this.ph = ph; this.t = 0; }
  // Fase della catena che porta il dente sotto la lima. k: numero della coppia di maglie lungo il giro, che cala a ogni dente (la catena si tira verso la punta)
  faseDi(k, j) { const C = this.C; return C.sDi(this.x0) - (k + 0.5) * C.dls - (C.q.xH + this.f.L[j] - 1.2) * 1e-3; }
  // il prossimo dente da fare da questa parte, e la sua coppia di maglie
  prossimo() { const f = this.f, N = this.C.ndl, n = this.tot; for (let i = 1; i <= n; i++) { const j = this.lato + 2 * (((this.j - this.lato) / 2 - i + n) % n); if (!f.affilato(j)) return [j, this.k - (((2 * this.j - 2 * j) % N + N) % N || N)]; } return null; }

  // ---- parole
  dice(t, avviso) { if (t) { this.x.status(t, avviso); this.muto = 2.2; return; } this.x.status(this.detto.via ? 'Spingi verso il dente, torna indietro, spingi ancora' : 'Striscia il dito lungo la lima, verso il dente: taglia solo in avanti'); }
  una(k, t, avviso) { if (this.detto[k] && (this.detto[k] > (avviso ? 5 : 2) || this.muto > 0)) return; this.detto[k] = (this.detto[k] || 0) + 1; this.dice(t, avviso); }

  // ---- dito
  // punto del dito sul piano della lima, in mm
  piano(px, py) { const [w, h] = this.x.misura(), c = this.cam, p = new V(px / w * 2 - 1, 1 - py / h * 2, 0.5).unproject(c).sub(c.position), k = (this.Py * 1e-3 - c.position.y) / Math.min(-1e-4, p.y); return [(c.position.x + p.x * k) * 1e3, (c.position.z + p.z * k) * 1e3]; }
  giu(e) { this.dita.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (this.dita.size === 2) { this.due = this.coppia(); this.molla(); } }
  coppia() { const [p, q] = [...this.dita.values()]; return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, d: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)) }; }
  muovi(e) {
    const p = this.dita.get(e.pointerId); if (!p) return; const x0 = p.x, y0 = p.y; p.x = e.clientX; p.y = e.clientY;
    if (this.dita.size > 1) { if (this.dita.size === 2 && this.due) { const n = this.coppia(), l = this.lato ? -1 : 1; this.zoom = cl(this.zoom * n.d / this.due.d, 0.62, 2.6); this.az = cl(this.az + (n.x - this.due.x) * 0.12 * l, -28, 38); this.el = cl(this.el + (n.y - this.due.y) * 0.1, 28, 72); this.due = n; } return; }
    if (this.ph !== 'lima' && this.ph !== 'avanza') return; const A = this.piano(x0, y0), B = this.piano(p.x, p.y), dx = B[0] - A[0], dz = B[1] - A[1], si = this.lato ? -1 : 1, s = Math.sin(this.th * RD), c = Math.cos(this.th * RD), z = Math.max(1, this.zoom), l = (dx * s + dz * si * c) * z, n = (dx * c - dz * si * s) * z;
    if (this.ph === 'avanza') return; if (l > 0) { this.ind = 0; if (!this.avanti && (this.ava = (this.ava || 0) + l) > 0.8) { this.avanti = true; this.sT = this.s; } if (this.avanti) this.sT = Math.max(SB, this.sT - l * GUAD); } else { this.ava = 0; if ((this.ind = (this.ind || 0) - l) > 1.6 && this.avanti) { this.avanti = false; this.sT = this.s; this.finita(); } if (!this.avanti) this.sT = Math.min(SA, this.sT - l * GUAD * 1.4); }
    this.th = cl(this.th - n * GIRA * GUAD / (this.s + 110) / RD, 0, 58);
  }
  alza(e) { if (!this.dita.delete(e.pointerId)) return; if (this.dita.size < 2) this.due = null; if (!this.dita.size) this.molla(); }
  molla() { if (this.avanti) { this.avanti = false; this.finita(); } this.sT = SA; this.ava = this.ind = 0; }
  rotella(d) { this.zoom = cl(this.zoom * Math.exp(-d * 1e-3), 0.62, 2.6); }
  // fine di una spinta: se il dente è a posto si passa al prossimo
  finita() { this.lima.giro = (this.lima.giro || 0) + 0.7; if (this.ph === 'lima' && this.f.affilato(this.j)) this.avanza(); }
  avanza() {
    const p = this.prossimo(); this.x.tocco(18); if (!p) { this.altro(); return; } this.da = this.fase; [this.j, this.k] = p; this.meta = this.faseDi(p[1], p[0]); this.dur = cl(0.26 + (this.meta - this.da) * 1.6, 0.34, 0.9); if (this.svelto) this.dur *= 0.45; this.pass = 0; this.vai('avanza'); this.sT = SA; this.clic = 0; this.pannello();
  }
  // finito un lato: si gira la motosega e si fa l'altro; finiti tutti e due si guardano i limitatori
  altro() {
    const l = 1 - this.lato; this.pannello(); if (this.daFare(l).length) { this.vai('gira'); this.dice('Lato ' + LATO[this.lato] + ' finito: gira la motosega e fa l\u2019altro'); this.x.cambio(() => { if (!this.on) return; this.comincia(l); if (this.svelto) this.vai('auto'); }); } else this.conclusa();
  }
  conclusa() { const d = this.f.limitatori(), S = this.f.stato(); this.svelto = false; this.x.salva(); this.sT = SA; this.vai('fatto'); this.esito = [this.prima, S.filo, d]; this.dice('Catena affilata: filo dal ' + Math.round(this.prima * 100) + '% al ' + Math.round(S.filo * 100) + '%' + (d ? ' \u00B7 limitatori abbassati di ' + d.toFixed(2).replace('.', ',') + ' mm' : '')); this.muto = 1e9; this.pannello(); }
  // «Fai tu gli altri»: lima lui, svelto; dopo qualche dente si salta alla fine del lato
  auto() { if (this.ph === 'fatto') return; this.molla(); this.svelto = true; this.fa = 0; if (this.ph === 'lima') this.vai('auto'); this.dice('Continua lui: stesse passate su ogni dente, sempre a 30\u00B0'); this.pannello(); }
  tutti(l) { for (const j of this.daFare(l)) { for (let i = 0; i < 90 && !this.f.affilato(j); i++) this.f.lima(j, CORSA * 0.5, 30); this.fr[2 * j] = this.fr[2 * j + 1] = 1; } }

  // ---- lavoro della lima: da s0 a s1 (mm), restituisce la velocità (m/s)
  passa(s0, s1, dt) {
    const m = (s0 - s1) * 1e-3; if (!(m > 0)) return 0; const f = this.f, j = this.j, v = m / dt, gia = f.affilato(j), r = f.lima(j, m, this.th, cl(1.35 - 0.5 * v, 0.4, 1)); for (const c of [0, 1]) this.fr[2 * j + c] = Math.min(1, this.fr[2 * j + c] + r[c] / (0.55 * Q)); this.pass += m / CORSA; this.pol.getta(m * 1e3 * 1.1 * (0.4 + 0.6 * Math.random()), this.P, this.A);
    if (!gia && f.affilato(j)) { this.x.suono('fatto'); this.x.tocco(35); this.una('fatto', 'Affilato: sullo spigolo non c\u2019\u00E8 pi\u00F9 la riga lucida'); } else if (!this.svelto) { const e = this.th - 30; if (Math.abs(e) > 8) this.una('storta', 'Lima storta, ' + Math.round(this.th) + '\u00B0: portala sulla riga tratteggiata, 30\u00B0', true); else if (v > 1.05) this.una('fretta', 'Troppo in fretta: la lima scivola e toglie poco'); else if (gia && this.pass > 5) this.una('troppo', 'Questo \u00E8 gi\u00E0 affilato: alza il dito e passa al prossimo'); }
    if (!this.detto.via && this.pass > 0.4) { this.detto.via = 1; if (this.muto <= 0) this.dice(); } return v;
  }
  tick(dt) {
    if (!this.on) return; dt = Math.min(dt, 0.05); this.t += dt; let v = 0; const f = this.f; if (this.muto > 0 && (this.muto -= dt) <= 0 && this.ph === 'lima') this.dice();
    if (this.ph === 'lima') {
      const giu = this.avanti && this.dita.size === 1; this.fermo = this.dita.size === 1 ? 0 : (this.fermo || 0) + dt; this.via += ((this.fermo > 0.4 ? 1 : 0) - this.via) * (1 - Math.exp(-dt * (this.fermo > 0.4 ? 6 : 22))); this.su += cl((giu ? 0 : 6) - this.su, -190 * dt, 120 * dt); const tocca = this.su < 0.35 && this.via < 0.06, s0 = this.s; let ds = (this.sT - this.s) * (1 - Math.exp(-dt * 30)); ds = cl(ds, -1500 * dt, 1000 * dt); if (giu && !tocca) ds *= 0.35; this.s += ds; if (tocca && !this.toc) this.x.suono('tocca'); this.toc = tocca;
      if (giu && tocca && ds < 0) v = this.passa(s0, this.s, dt); if (giu && this.s < SB + 0.6 && !this.fondo) { this.fondo = true; this.x.tocco(12); } if (!giu) this.fondo = false;
      const e = 30 - this.th, libera = this.fermo > 0.25; if (Math.abs(e) < 11 || libera) this.th += e * (1 - Math.exp(-dt * (giu ? 2.2 : 5))); // alzando il dito la rimette dritta
    } else if (this.ph === 'avanza') {
      // si solleva la lima e si tira avanti la catena, a mano, verso la punta
      this.toc = false; const k = cl((this.t - 0.1) / this.dur, 0, 1), a = this.fase; this.fase = mix(this.da, this.meta, ease(k)); this.su += (11 * Math.sin(Math.PI * cl(this.t / (this.dur + 0.2), 0, 1)) + 5 - this.su) * (1 - Math.exp(-dt * 16)); this.s += (SA - this.s) * (1 - Math.exp(-dt * 11)); this.th += (30 - this.th) * (1 - Math.exp(-dt * 6)); this.dF = this.fase - a; this.via += (0 - this.via) * (1 - Math.exp(-dt * 8));
      const c = Math.floor((this.fase - this.da) / this.C.dls); if (c > this.clic) { this.clic = c; this.x.suono('maglia'); } if (k >= 1 && this.t > this.dur + 0.14) { this.vai(this.svelto ? 'auto' : 'lima'); this.sT = this.s = SA; if (this.muto <= 0) this.dice(); }
    } else if (this.ph === 'auto') {
      const T = 0.24, B = 0.17, q = this.t % (T + B), n = Math.floor(this.t / (T + B)), s0 = this.s; this.th += (30 - this.th) * (1 - Math.exp(-dt * 12)); this.via += (0 - this.via) * (1 - Math.exp(-dt * 20)); if (n > (this.nA || 0)) this.lima.giro = (this.lima.giro || 0) + 0.7; this.nA = n;
      if (q < T) { this.su = Math.max(0, 4 * (1 - q / 0.04)); const s = mix(SA, SB, ease(q / T)); if (s < this.s) { this.s = s; v = Math.min(0.8, (s0 - s) * 1e-3 / dt); f.lima(this.j, (s0 - s) * 1e-3, 30); for (const c of [0, 1]) this.fr[2 * this.j + c] = Math.min(1, this.fr[2 * this.j + c] + (s0 - s) / 90); this.pol.getta((s0 - s) * 0.6, this.P, this.A); } } else { this.su = 5 * Math.sin(Math.PI * (q - T) / B) + 1; this.s = mix(SB, SA, ease((q - T) / B)); if (this.t > 0.3 && (n >= 2 || f.affilato(this.j)) && q > T + B * 0.8) { for (let i = 0; i < 90 && !f.affilato(this.j); i++) f.lima(this.j, CORSA * 0.5, 30); this.nA = 0; if (++this.fa % 5 === 0) { this.vai('salta'); this.x.cambio(() => { if (!this.on) return; this.tutti(this.lato); this.altroSubito(); }); } else this.avanza(); } }
    } else { this.su += (9 - this.su) * (1 - Math.exp(-dt * 8)); this.s += (SA - this.s) * (1 - Math.exp(-dt * 8)); this.via += (1 - this.via) * (1 - Math.exp(-dt * 6)); this.toc = false; }
    this.v = v; this.x.suono('lima', v); if (v > 0.06 && (this.vib = (this.vib || 0) - dt) <= 0) { this.vib = 0.055; this.x.tocco(v > 0.5 ? 10 : 7); } this.posa(dt); this.pannello();
  }
  // dopo il salto si è già a schermo nero: si passa all'altro lato, o si chiude il lavoro
  altroSubito() { const l = 1 - this.lato; if (this.daFare(l).length) { this.comincia(l); this.vai('auto'); this.svelto = true; this.dice('Girata la motosega: adesso i denti del lato ' + LATO[l]); } else this.conclusa(); }

  // ---- disegno
  posa(dt) {
    const C = this.C, f = this.f, q = C.q, l = this.lato, si = l ? -1 : 1, o = _o; if (this.ph !== 'avanza') { this.fase = this.meta = this.faseDi(this.k, this.j); this.dF = 0; } C.posa(this.fase, this.x0, f, (j) => [this.fr[2 * j], this.fr[2 * j + 1]]);
    // il dente sotto la lima: dove passa il suo asse quando tocca
    const s = this.ph === 'avanza' ? this.meta : this.fase; C.at((this.k + 0.5) * C.dls + s, o); const xa = asseLima(q, f.L[this.j], 30), ca = Math.cos(o.a), sa = Math.sin(o.a), P = this.P = (this.P || new V()).set(o.x + ca * xa - sa * q.yc, o.y + sa * xa + ca * q.yc, si * q.KZ * 0.55); this.Py = P.y; const A = this.A = (this.A || new V()).set(Math.sin(this.th * RD), 0, si * Math.cos(this.th * RD));
    this.lima.corpo.rotation.x += ((this.lima.giro || 0) - this.lima.corpo.rotation.x) * Math.min(1, dt * 9); this.lima.metti(_p.set(P.x + this.su * 0.12 + 24 * this.via, P.y + this.su + 3 * this.via, P.z), A, this.s, l); this.pol.tick(dt, this.mezza, q.bar / 2 + 0.3, this.banco.Y, this.dF * 1e3 || 0); this.S.updateMatrixWorld(); C.mondo(); this.occhio();
  }
  ridim() { if (!this.cam) return; const [w, h] = this.x.misura(); this.cam.aspect = w / h; this.banco.vecchio = true; this.vis = {}; }
  // telecamera dagli occhi di chi lima: 42 cm dal dente, un obiettivo stretto. In piedi si vedono 10 cm di barra, di traverso il doppio
  occhio() {
    const c = this.cam, [w, h] = this.x.misura(), port = w < h, alto = (port ? 92 / (w / h) : cl(h * 0.27, 92, 150)) / this.zoom, d = 0.42, k = [alto, this.az, this.el, this.lato, w, h].join(); if (this.vis.k !== k) { this.vis.k = k; const e = this.el * RD, a = this.az * RD, si = this.lato ? 1 : -1, f = _f.set(this.x0, (this.mezza + this.C.r + this.C.q.TY) * 1e-3, 0); c.position.set(f.x + d * Math.cos(e) * Math.sin(a), f.y + d * Math.sin(e), f.z + si * d * Math.cos(e) * Math.cos(a)); c.fov = 2 * Math.atan(alto * 5e-4 / d) / RD; c.lookAt(f); const giu = port ? 0.075 : 0.06; c.setViewOffset(w, h, 0, h * giu, w, h); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.banco.fuoco.value = d; this.banco.vecchio = true; }
    this.pol.px.value = 1.35 * this.x.renderer.getDrawingBufferSize(_v2).y / (2 * Math.tan(c.fov / 2 * RD) * 0.42 * 1e3);
  }
  disegna() { const R = this.x.renderer; this.banco.disegna(R, this.cam, this.C.g.matrixWorld, this.S.environment, this.giro, this.dita.size > 1 ? 0.3 : 0.62); R.render(this.S, this.cam); this.riga(); }
  px(v) { const [w, h] = this.x.misura(); _f.copy(v).multiplyScalar(1e-3).project(this.cam); return [(_f.x + 1) / 2 * w, (1 - _f.y) / 2 * h]; }
  // riga tratteggiata a 30° e quanto è girata adesso la lima
  riga() {
    const g = this.x.pannello, on = this.ph === 'lima' && this.dita.size < 2 && this.via < 0.5, e = this.th - 30, c = Math.abs(e) < 3.2 ? '#7fe08a' : Math.abs(e) < 8 ? '#ffd257' : '#ff7a5a', si = this.lato ? -1 : 1; g.riga.style.display = on ? '' : 'none'; if (!on) return;
    const a = (t, r) => this.px(_p.set(this.P.x - Math.sin(t * RD) * r, this.P.y, this.P.z - si * Math.cos(t * RD) * r)), p = a(30, 26), q = a(30, 190), m = a(30, 38), n = a(30, 54), L = Math.hypot(n[0] - m[0], n[1] - m[1]) || 1, nx = (n[1] - m[1]) / L * (this.lato ? 1 : -1), ny = -(n[0] - m[0]) / L * (this.lato ? 1 : -1);
    const R = g.riga.children; for (const [k, v] of [['x1', p[0]], ['y1', p[1]], ['x2', q[0]], ['y2', q[1]]]) R[0].setAttribute(k, v.toFixed(1)); R[0].style.stroke = c; R[0].style.opacity = Math.abs(e) < 1.2 ? 0.45 : 0.95; R[1].setAttribute('x', (m[0] - nx * 40).toFixed(1)); R[1].setAttribute('y', (m[1] - ny * 40 + 6).toFixed(1)); R[1].style.fill = c; R[1].textContent = Math.round(this.th) + '\u00B0';
  }
  // riquadro in basso: a che dente siamo, quante passate mancano, una tacca per dente (sopra i destri, sotto i sinistri)
  pannello() {
    const g = this.x.pannello, f = this.f, j = this.j, fine = this.ph === 'fatto', n = this.tot, giusti = n - this.daFare(this.lato).length, man = f.affilato(j) ? 0 : Math.max(1, f.mancano(j)), t = fine ? 'Catena affilata' : 'Lato ' + LATO[this.lato] + ' \u00B7 affilati ' + giusti + ' di ' + n, u = fine ? Math.round(this.esito[0] * 100) + '% \u2192 ' + Math.round(this.esito[1] * 100) + '%' : man ? 'ancora ' + (man === 1 ? '1 passata' : man + ' passate') : 'affilato', k = [t, u, this.svelto, f.v, j].join('|'); if (g.k === k) return; g.k = k;
    g.dove.textContent = t; g.quanto.textContent = u; g.quanto.style.color = man && !fine ? '#ffd257' : '#7fe08a'; g.auto.hidden = fine || !!this.svelto; g.fine.textContent = fine ? 'Torna a tagliare' : 'Fine'; g.fine.classList.toggle('or', fine);
    const c = g.tacche, w = c.clientWidth || 300, dp = Math.min(3, devicePixelRatio || 1); if (c.width !== Math.round(w * dp)) { c.width = Math.round(w * dp); c.height = Math.round(30 * dp); } const x = c.getContext('2d'), W = c.width, H = c.height, p = W / f.n; x.clearRect(0, 0, W, H); x.fillStyle = '#ffffff30'; x.fillRect(0, H / 2 - 0.5 * dp, W, dp);
    for (let q = 0; q < f.n; q++) { const b = f.affilato(q) ? 1 : f.buono(q), l = f.lato(q), h = (0.30 + 0.62 * b) * H / 2 - dp; x.fillStyle = b >= 1 ? '#7fe08a' : b > 0.75 ? '#c9d36a' : b > 0.45 ? '#ffb453' : '#ff6d4d'; const X = (f.n - 1 - q) * p + p * 0.16; x.fillRect(X, l ? H / 2 + dp : H / 2 - dp - h, Math.max(1, p * 0.68), h); if (q === j && !fine) { x.fillStyle = '#fff'; x.fillRect(X, l ? H - 1.6 * dp : 0, Math.max(1, p * 0.68), 1.6 * dp); } }
  }
}
const _o = {}, _p = new V(), _f = new V(), _v2 = new THREE.Vector2();
