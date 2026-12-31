// Attrezzi usati col dito: la barra in basso, i cunei trascinati lungo il taglio, l'accetta caricata e lanciata.
// Un dito lavora, due dita girano e ingrandiscono la visuale. Chi taglia (attrezzi.js) porta davvero il cuneo e l'accetta dove li porta il
// dito; quanto entra il cuneo e quanto si alza la pianta li decide la fisica (cunei.js). x: quello che serve dal resto del simulatore
import * as THREE from 'three';
import { CU } from './cunei.js';
import { Verricello } from './verricello.js';
import { Stanga } from './stanga.js';
const V = THREE.Vector3, cl = (v, a, b) => Math.min(b, Math.max(a, v)), wr = (a) => Math.atan2(Math.sin(a), Math.cos(a)), RD = Math.PI / 180;
const $ = (s) => document.querySelector(s), it = (n, k = 1) => n.toFixed(k).replace('.', ',');
const NOMI = { sega: 'Motosega', cunei: 'Cunei', accetta: 'Accetta', stanga: 'Stanga', verricello: 'Verricello', tirfor: 'Tirfor' }, OK = [0.49, 1, 0.49], SO = [1, 0.82, 0.3], NO = [1, 0.38, 0.26], NB = 120;
// spazio per il cuneo (m): da 9 cm in su lavora bene, sotto i 5 non regge
const ROOM = [0.05, 0.09];
// ora del tocco (ms); nelle prove automatiche la dà la prova
const ora = (e) => window.__ora ? window.__ora() : e.timeStamp || performance.now();

export class Lavoro {
  constructor(x) {
    this.x = x; this.open = false; this.tool = 'sega'; this.guide = true; this.a = 0; this.sel = null; this.g = null; this.pts = new Map(); this.done = {}; this.msgT = 0; this.idle = 0; this.t = 0; this.planT = 0; this.rooms = null; this.blows = 0;
    try { this.guide = localStorage.getItem('taglio3d.guida') !== 'no'; } catch { /* niente memoria */ }
    this.mesh = []; for (let i = 0; i < CU.n; i++) { const m = new THREE.Mesh(x.wedge.geometry, x.wedge.material); m.castShadow = m.receiveShadow = true; m.visible = false; x.group.add(m); this.mesh.push(m); }
    this.ghost = new THREE.Mesh(x.wedge.geometry, new THREE.MeshStandardMaterial({ color: 0xff7a35, roughness: 0.6, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })); this.ghost.visible = false; x.group.add(this.ghost);
    // striscia sotto il taglio: dove c'è posto per un cuneo
    const g = new THREE.BufferGeometry(), I = []; for (let i = 0; i < NB; i++) { const a = 2 * i, b = 2 * ((i + 1) % NB); I.push(a, b, a + 1, b, b + 1, a + 1); } g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NB * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NB * 8), 4));
    this.band = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false })); this.band.frustumCulled = false; this.band.renderOrder = 3; this.band.visible = false; x.group.add(this.band);
    $('#toolsC button').onclick = () => this.show(); document.querySelectorAll('#tray button').forEach((b) => b.onclick = () => this.pick(b.dataset.t));
    $('#guideB').onclick = () => { this.guide = !this.guide; try { localStorage.setItem('taglio3d.guida', this.guide ? 'si' : 'no'); } catch { /* niente memoria */ } this.ui(); this.say(this.guide ? 'Guidata: ti mostro il punto giusto e il colpo si raddrizza un po’ da solo' : 'Libera: decidi tutto tu, errori compresi', 2.6); };
    this.win = new Verricello(x, this); this.pole = new Stanga(x, this); this.ui();
  }
  get T() { return this.x.tree(); }
  // verricello o tirfor: stessa mappa e stesso montaggio (verricello.js)
  get fune() { return this.tool === 'verricello' || this.tool === 'tirfor'; }
  get job() { const J = this.x.tools.job; return J && J.man ? J : null; }
  // si possono usare i cunei adesso? null se sì, altrimenti il perché
  why(t) {
    const T = this.T, x = this.x;
    if (t === 'sega') return null; { const f = x.forbid(t); if (f) return f; }
    if (t === 'stanga') return this.pole.why();
    if (t === 'verricello' || t === 'tirfor') return this.win.why();
    if (!T || T.phase !== 'su' || T.blind || !T.cut) return T && T.phase !== 'su' ? 'La pianta è già partita: i cunei non servono più' : 'Prima la tacca e il taglio di abbattimento: i cunei si infilano lì, da dietro';
    if (T.cut.tilted) return 'Il taglio di abbattimento è inclinato: il cuneo scivolerebbe. Serve un taglio in piano';
    if (x.brake()) return 'Prima sblocca il freno della catena';
    if (t === 'cunei' && !T.cu.list.length && !this.free()) return 'Nel taglio non c’è ancora posto: servono almeno 5 cm fra la corteccia e la barra o il legno';
    if (t === 'accetta' && !T.cu.list.length) return 'Prima infila un cuneo: l’accetta serve a batterlo';
    return null;
  }
  // c'è almeno un punto dove il cuneo ci sta
  free() { return this.scan().some((r) => r >= ROOM[0]); }

  // ---------------------------------------------------------------- posto lungo il taglio
  back() { const d = this.T.d0; return Math.atan2(-d[1], -d[0]); }
  // punto dell'orlo all'angolo a: p sul bordo, n verso che va dentro. Dietro i cunei stanno paralleli alla direzione di caduta, di lato
  // girano verso l'asse del fusto
  rim(a) {
    const T = this.T, r = this.x.rimR(a, T.hb), c = Math.cos(a), s = Math.sin(a), e = wr(a - this.back()), u = cl((Math.abs(e) - 25 * RD) / (45 * RD), 0, 1), f = a + Math.PI - e * (1 - u * u * (3 - 2 * u));
    return { p: [r * c, r * s], n: [Math.cos(f), Math.sin(f)], z: T.hb + (T.cut && T.cut.due ? T.cut.alza((r - 0.03) * c, (r - 0.03) * s) : 0) };
  }
  // quanto spazio c'è all'angolo a prima di trovare legno, la barra o un altro cuneo (m). on: il cuneo che c'è già proprio lì
  room(a, skip, solo) {
    const T = this.T, sl = T.cut, { p, n } = this.rim(a), q = [-n[1], n[0]], bar = this.x.bar(), L = solo ? [] : T.cu.list.filter((w) => w !== skip); let on = null, lim = 0.16, by = null;
    for (const w of L) { const e = Math.hypot(w.p[0] - p[0], w.p[1] - p[1]); if (e < 0.03) on = w; else if (e < 0.052) { lim = 0; by = w; } }
    if (on) { while (L.some((w) => w.under === on)) on = L.find((w) => w.under === on); return { room: Math.min(on.room, CU.max), on, bar: false, by: null }; }
    let hit = false; for (const v of [-0.02, 0, 0.02]) {
      let inn = false;
      for (let l = 0; l < lim; l += 0.002) {
        const x = p[0] + n[0] * l + q[0] * v, y = p[1] + n[1] * l + q[1] * v, k = sl.index(x, y); if (k >= 0 && sl.inside[k]) { inn = true; if (!sl.cut[k]) { lim = l; break; } } else if (inn && l > 0.03) { lim = l; break; } else if (!inn && l > 0.02) { lim = 0; break; }
        if (bar && inPoly(bar, x, y)) { lim = l; hit = true; break; }
        if (L.some((w) => segD(x, y, w) < 0.026)) { lim = l; break; }
      }
    }
    return { room: Math.max(0, lim - 0.002), on: null, bar: hit, by };
  }
  scan() { const T = this.T, k = [T.cut.ver, T.cu.list.length, T.cu.list.reduce((s, w) => s + w.a, 0), this.x.barKey()].join(); if (this.roomsK !== k) { this.roomsK = k; this.rooms = Array.from({ length: NB }, (_, i) => this.room(-Math.PI + 2 * Math.PI * i / NB).room); this.kerf = T.cu.list.length ? Array.from({ length: NB }, (_, i) => this.room(-Math.PI + 2 * Math.PI * i / NB, null, true).room) : this.rooms; this.paint(); } return this.rooms; }
  // solo: senza contare i cunei che ci sono già
  roomNear(a, solo) { const R = this.scan() && solo ? this.kerf : this.rooms, i = Math.round((wr(a) + Math.PI) / (2 * Math.PI) * NB) % NB; return R[i]; }
  paint() {
    const T = this.T, P = this.band.geometry.attributes.position, C = this.band.geometry.attributes.color;
    for (let i = 0; i < NB; i++) { const a = -Math.PI + 2 * Math.PI * i / NB, r = this.x.rimR(a, T.hb) + this.x.relief() + 0.003, z = T.hb - this.x.KH - 0.0025, c = this.rooms[i] >= ROOM[1] ? OK : this.rooms[i] >= ROOM[0] ? SO : NO, al = this.rooms[i] > 0.004 ? 0.95 : 0; for (let j = 0; j < 2; j++) { P.setXYZ(2 * i + j, r * Math.cos(a), r * Math.sin(a), z - 0.0075 * j); C.setXYZW(2 * i + j, ...c, al); } }
    P.needsUpdate = C.needsUpdate = true;
  }
  // punto migliore per il prossimo cuneo, e perché
  best() {
    const T = this.T, back = this.back(), L = T.cu.list, lean = Math.abs(T.yc) > 0.3 ? Math.sign(T.yc) : 0, w0 = Math.asin(Math.min(0.9, 0.034 / T.r)), at = (e) => wr(back - e), used = (e) => L.some((w) => Math.abs(wr(w.a - at(e))) * T.r < 0.05), tries = [];
    // entrati tutti e non è ancora partita: un secondo cuneo sopra il primo alza il doppio
    const up = () => { let b = null; for (const w of T.cu.tops()) if (!w.under && w.d > 0.09 && (!b || w.d > b.d)) b = w; return b && { a: b.a, t: 'sopra, è già tutto dentro' }; }; if (L.length > 1 && T.cu.tops().every((w) => T.cu.full(w))) { const b = up(); if (b) return b; }
    // positivo: dalla parte in cui la coordinata di traverso è positiva
    if (lean) for (const e of [55, 45, 35, 65]) tries.push([lean * e * RD, 'dove pende, la regge', 'lato']);
    for (const e of lean ? [0, 2.1 * w0, -2.1 * w0] : [w0, -w0, 3 * w0, -3 * w0]) tries.push([e, 'dietro alza meglio', 'dietro']);
    let sideDone = false; for (const min of [ROOM[1] - 0.01, ROOM[0] + 0.005]) for (const [e, t, k] of tries) { if (k === 'lato' && (sideDone || L.some((w) => Math.sign(T.cu.side(T, w)) === lean && Math.abs(T.cu.side(T, w)) > 0.5 * T.r))) { sideDone = true; continue; } if (used(e) || this.room(at(e)).room < min) continue; return { a: at(e), t }; }
    return up();
  }
  // il cuneo da battere: quello che alza di meno, così i cunei lavorano a turno
  next() { const T = this.T, C = T.cu; let b = null, f = 1e9; for (const w of C.tops()) { const l = C.lever(T, w), th = (C.thick(w) - T.kerf) / Math.max(l, 0.02); if (!C.full(w) && th < f) { f = th; b = w; } } return b || C.tops()[0] || null; }

  // ---------------------------------------------------------------- mondo
  W(p, z) { return this.x.fromLog(p[0], p[1], z); }
  D(n) { return new V(n[0], 0, -n[1]); }
  // orlo del taglio per la mano che tiene il cuneo (più in alto se ce n'è già uno sotto)
  hold(a) { const T = this.T; if (!T) return this.lastHold || (this.lastHold = { W: new V(0, 0.4, 0), D: new V(1, 0, 0) }); const { p, n, z } = this.rim(a), o = this.over(a); return this.lastHold = { W: this.W(p, z - this.x.KH + CU.H / 2 + (o ? T.cu.thick(o) : 0)), D: this.D(n) }; }
  over(a) { const T = this.T; let on = null; for (const w of T.cu.tops()) if (Math.abs(wr(w.a - a)) * T.r < 0.03) on = w; return on; }
  // dorso del cuneo w
  tail(w) { const T = this.T, l = w.d - CU.L; return this.W([w.p[0] + w.n[0] * l, w.p[1] + w.n[1] * l], w.z - this.x.KH + CU.H / 2 + (w.under ? T ? T.cu.thick(w.under) : 0.02 : 0)); }
  target(w) { return { w, W: () => this.tail(w), D: this.D(w.n) }; }
  px(v) { return this.x.toPx(v.clone()); }

  // ---------------------------------------------------------------- attrezzi
  show() {
    if (this.open) return this.shut(); if (!this.x.on()) { this.say('Gli attrezzi li usa l’operatore: accendilo dal menu in alto a destra', 3.5, 1); return; } this.open = true; this.adopt(); this.x.panels(); this.x.stop(); this.ui(); this.say('Tocca l’attrezzo da usare · Motosega per tornare a tagliare', 3.5);
  }
  shut() { const w = this.fune, q = this.tool === 'stanga'; this.open = false; this.tool = 'sega'; this.g = null; this.msgT = 0; $('#toolMsg').hidden = true; this.pts.clear(); this.sel = null; const J = this.job; if (J && (J.ph === 'tiro' || !this.T || this.T.phase === 'su')) this.x.tools.mode('sega'); if (w) this.win.leave(); if (q) this.pole.leave(); this.ui(); }
  pick(t) {
    if (t === 'sega') return this.shut(); const no = this.why(t); if (no) { this.say(no, 4); return; }
    if (this.tool === 'stanga' && t !== 'stanga') { this.pole.leave(); this.waitT = 1.5; } // posa la stanga e torna alla pianta: un attimo
    if (t === 'stanga') { if (this.tool === t && this.pole.st) return; if (!this.x.ready()) { this.say('L’operatore si sta preparando: riprova fra un attimo', 2); return; } if (this.fune) this.win.leave(); this.adopt(); this.tool = t; this.idle = this.msgT = 0; $('#toolMsg').hidden = true; this.g = null; this.sel = null; if (this.job) this.x.tools.drop(); this.pole.enter(); this.ui(); return; }
    if (t === 'verricello' || t === 'tirfor') { if (this.tool === t && this.win.st) return; if (this.win.kind !== t && !this.win.cambia(t)) return; this.adopt(); this.tool = t; this.idle = this.msgT = 0; $('#toolMsg').hidden = true; this.g = null; this.sel = null; if (this.job && this.job.ph !== 'tiro') this.x.tools.mode('sega'); this.win.enter(); this.ui(); return; } if (this.fune) this.win.leave();
    if (!this.waitT && !this.x.ready()) { this.say('L’operatore si sta preparando: riprova fra un attimo', 2); return; }
    this.x.stop(); this.adopt(); this.tool = t; this.idle = 0; this.msgT = 0; $('#toolMsg').hidden = true; this.g = null; if (t === 'cunei') this.aim(); else this.sel = this.next(); this.order(); this.ui();
  }
  // dove tiene il prossimo cuneo: nel punto giusto se è guidata, altrimenti dietro, nel primo punto libero
  aim() {
    const b = this.best(); if (this.guide && b) { const e = this.x.port() ? 26 : 34; this.a = this.free0(b.a, e * RD); return; } const k = this.back(); this.a = this.free0(k, 0);
  }
  // angolo libero più vicino ad a, scostato di e (così lo si porta nel punto col dito)
  free0(a, e) { for (let i = 0; i < 40; i++) for (const s of [1, -1]) { const q = wr(a + s * (e + i * 3 * RD)); if (this.roomNear(q) >= ROOM[0]) return q; } return a; }
  order() {
    const J = this.job, x = this.x, m = this.tool; if (J) { J.to = J.ph === 'tiene' ? J.to : this.a; x.tools.mode(m, m === 'accetta' && this.sel ? this.target(this.sel) : null); return; }
    if (x.tools.job) { if (x.tools.job.kind !== 'stanga' && x.tools.job.ph !== 'svelto') x.tools.cancel(); return; } // lascia quello che stava facendo da solo
    if (x.tools.hand(m, this.a, this.env())) x.tools.job.tgt = this.sel ? this.target(this.sel) : null;
  }
  env(more) { return { vert: true, ...this.x.place(), rim: (a) => this.hold(a), depth: (a) => this.depth(a), place: (a) => this.insert(a), hit: (b, v) => this.blow(b, v), more: () => !!this.T && this.T.cu.list.length < CU.n, ...more }; }
  // i due cunei messi da soli dal tasto o dal taglio automatico diventano cunei come gli altri
  adopt() {
    const T = this.T; if (!T || !T.wedged || T.phase !== 'su') return; const th = T.wedge / T.lw, e0 = Math.asin(Math.min(0.9, 0.045 / T.r)); T.wedged = false; T.wedge = 0;
    for (const e of [e0, -e0]) { const a = wr(this.back() + (T.wa || 0) + e), { p, n, z } = this.rim(a), w = T.cu.add(T, { a, p, n, room: CU.max }); w.z = z; w.d = cl((T.kerf + th * T.cu.lever(T, w)) * CU.L / CU.H, 0.004, CU.max); w.room = Math.max(w.d, this.room(a, w).room); }
  }
  make(a) { const { p, n, z } = this.rim(a), q = this.room(a); return { a, p, n, z, room: Math.max(0.004, q.room), under: q.on }; }
  depth(a) { return this.T.cu.byHand(this.T, this.make(a)); }
  insert(a) {
    const T = this.T, x = this.x; if (!T || T.phase !== 'su') return; const o = this.make(a), w = T.cu.add(T, o); w.z = o.z; this.sel = w; x.tap(); this.done.cunei = (this.done.cunei || 0) + 1; const n = T.cu.list.length, sh = w.d < 0.012;
    this.say(w.under ? 'Appoggiato sopra l’altro: battilo in pieno, all’inizio piano' : sh ? 'Il taglio è quasi chiuso: entra solo di ' + it(w.d * 1000, 0) + ' mm, all’inizio battilo piano e in pieno' : 'Dentro di ' + it(w.d * 100) + ' cm' + (n >= CU.n ? ' · Erano ' + CU.n + ': adesso l’accetta' : n >= 2 && this.guide ? ' · Adesso batti con l’accetta, o mettine un altro' : ''), 3.6);
    this.aim(); const J = this.job; if (J) J.to = this.a; this.ui();
  }
  // il cuneo già dentro si riprende, se non regge niente
  take(w) { const T = this.T, x = this.x; if (T.cu.who === w && T.cu.N > 60) { this.say('Regge la pianta con ' + it(T.cu.N / 9.81 / 10, 0) + '0 kg: non si sfila a mano', 3); return false; } if (T.cu.list.some((q) => q.under === w)) { this.say('Ha un altro cuneo sopra: togli prima quello', 2.5); return false; } T.cu.drop(w); if (this.sel === w) this.sel = null; x.tap(); this.say('Cuneo ripreso', 1.6); this.ui(); return true; }

  // Catena in moto contro un cuneo: è di plastica apposta, la catena lo mangia senza rovinarsi. Se non regge niente lo lancia fuori
  chain(dt) {
    const T = this.T, x = this.x, bar = x.bar(); if (!T || !bar || T.phase !== 'su' || !T.cu.list.length || x.chain() < 3) return;
    for (const w of T.cu.list.slice()) {
      const l0 = w.d - (w.eaten || 0); let l = l0; while (l > 0 && [-0.02, 0, 0.02].some((q) => inPoly(bar, w.p[0] + w.n[0] * l - w.n[1] * q, w.p[1] + w.n[1] * l + w.n[0] * q))) l -= 0.002; if (l0 - l < 0.001) continue;
      const b = Math.min(l0 - l, 0.12 * dt); w.eaten = (w.eaten || 0) + b; this.flakes(w, l0, 1 + Math.round(b * 900)); x.buzz(20); if (!(this.biteT > 0)) x.tap(); this.biteT = 0.12;
      if (T.cu.who === w && T.cu.N > 60 && l0 > 0.015) this.say('La catena mangia il cuneo che regge la pianta: fermati e allontana la barra', 2.5, 1);
      else { T.cu.drop(w); this.flakes(w, l0, 14); x.thud(0.5); if (this.sel === w) this.sel = null; this.say('La catena ha preso il cuneo e l’ha lanciato via: è di plastica apposta, la catena non si rovina', 4, 1); this.ui(); }
    }
  }
  // schegge di plastica
  flakes(w, l, n) {
    if (!this.fl) { const g = new THREE.InstancedMesh(new THREE.BoxGeometry(0.007, 0.003, 0.0014), new THREE.MeshStandardMaterial({ color: 0xe8480c, roughness: 0.6 }), 40); g.frustumCulled = false; g.visible = false; this.x.group.add(g); this.fl = { g, p: [], i: 0 }; }
    const F = this.fl; for (let k = 0; k < n; k++) { const q = F.p[F.i % 40] || (F.p[F.i % 40] = {}); F.i++; const r = () => Math.random() - 0.5; q.x = w.p[0] + w.n[0] * l * 0.3; q.y = w.p[1] + w.n[1] * l * 0.3; q.z = w.z + 0.004; q.u = -w.n[0] * (2 + 2 * Math.random()) + 1.6 * r(); q.v = -w.n[1] * (2 + 2 * Math.random()) + 1.6 * r(); q.w = 0.6 + 1.4 * Math.random(); q.a = 6 * Math.random(); q.t = 0; }
  }
  flakeTick(dt) {
    const F = this.fl; if (!F || !F.p.some((q) => q.t < 6)) { if (F) F.g.visible = false; return; } const m = this.fm || (this.fm = new THREE.Matrix4()), e = this.fe || (this.fe = new THREE.Euler()), z = this.zero || (this.zero = new THREE.Matrix4().makeScale(0, 0, 0)); F.g.visible = true;
    for (let i = 0; i < 40; i++) { const q = F.p[i]; if (!q || q.t > 6) { F.g.setMatrixAt(i, z); continue; } q.t += dt; if (q.z > 0.004 || q.w > 0) { q.w -= 9.81 * dt; q.x += q.u * dt; q.y += q.v * dt; q.z = Math.max(0.004, q.z + q.w * dt); q.a += 14 * dt; if (q.z <= 0.004) { q.w = q.u = q.v = 0; } } m.makeRotationFromEuler(e.set(q.a, q.z > 0.005 ? q.a * 0.7 : 0, q.a * 1.3)).setPosition(q.x, q.y, q.z); F.g.setMatrixAt(i, m); }
    F.g.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- colpo
  // Il dito verso il cuneo: v velocità (punti al secondo), off di quanto la sua linea passa di fianco (punti)
  throw(v, off, sg) {
    const J = this.job, x = this.x; if (!J || J.ph !== 'batte' || J.sw || J.back) return false; const u = J.uf, max = 9 * Math.sqrt(0.1 + 0.9 * u), vh = cl(1.9 + 0.00205 * v, 2, max), m = off * (this.guide ? 0.4 : 1), q = m <= 34 ? 1 : m <= 72 ? 1 - 0.72 * (m - 34) / 38 : 0, ppm = Math.max(120, x.ppm());
    const side = sg * Math.min(0.075, m / ppm), b = { q, soft: vh > max - 0.05 && v > 1600 && u < 0.6, miss: q === 1 ? side * 0.15 : q > 0 ? side * 0.5 : sg * 0.07, thru: q > 0 ? 0 : this.sel ? CU.L - this.sel.d : 0 };
    return x.tools.launch(vh, b);
  }
  blow(b, v) {
    const T = this.T, x = this.x, w = this.sel; if (!T || T.phase !== 'su' || !w) return; this.blows++; this.done.accetta = (this.done.accetta || 0) + 1; const vs = it(v) + ' m/s';
    if (!(b.q > 0)) { x.thud(1.1); x.buzz(22); this.say('Mancato: l’accetta ha preso il fusto di fianco al cuneo', 2.6, 1); return; }
    const r0 = this.room(w.a, w); w.room = Math.max(w.d, w.under ? w.room : r0.room); const C = T.cu, f0 = Math.max(T.th, C.floor(T).th), r = C.drive(T, w, v, b.q), f1 = Math.max(T.th, C.floor(T).th), top = (f1 - f0) * (x.H() - T.hb) * 100; x.hit(v, b.q, r.dd);
    if (r.out) { this.flakes(w, w.d, 3); this.sel = this.next(); this.ui(); if (this.sel) this.order(); else this.pick('cunei'); this.say(vs + ' · preso di striscio: il cuneo è schizzato via, non reggeva ancora niente', 3.6, 1); return; }
    const how = b.q > 0.9 ? 'in pieno' : b.q > 0.55 ? 'un po’ storto' : 'di striscio';
    if (r.dd < 4e-4) this.say(r.stop === 'testa' ? 'Questo è tutto dentro: ' + (C.list.length < CU.n ? 'mettine un altro sopra o accanto' : 'assottiglia un po’ la cerniera con la motosega') : r.stop === 'fondo' ? (r0.bar ? 'La punta tocca la barra: tirala fuori, o batti quelli più lontani' : 'La punta tocca il legno: qui non entra di più') : vs + ' · non si muove: colpo troppo debole', 3.4, 1);
    else this.say('<b>' + vs + '</b> · ' + how + ' · cuneo +' + it(r.dd * 1000, r.dd < 0.00995 ? 1 : 0) + ' mm' + (top > 0.4 ? ' · cima +' + it(top, 0) + ' cm' : ' · non regge ancora') + (b.soft ? ' · caricala di più per avere più forza' : ''), 3, q3(b.q));
    // guidata: i cunei vicini si battono uno per uno, quelli lontani tre colpi alla volta (deve girare attorno al fusto)
    this.same = (this.same || 0) + 1; if (this.guide) { const n = this.next(); if (n && n !== w && (this.D(n.n).distanceTo(this.D(w.n)) < 0.02 || this.same > 2 || r.stop)) { this.sel = n; this.same = 0; this.order(); } } this.ui();
  }
  select(w) { if (!w || w === this.sel) return; this.sel = w; this.order(); this.ui(); }

  // ---------------------------------------------------------------- dito sull'immagine. Vero: se ne occupa questo modulo
  down(e) {
    if (!this.open || this.tool === 'sega') return false; const p = { x: e.clientX, y: e.clientY }; this.pts.set(e.pointerId, p); this.x.panels(); if (this.fune) { this.two = this.pts.size > 1 ? this.pair() : null; this.win.down(e, this.pts); return true; }
    if (this.tool === 'stanga') { this.two = this.pts.size > 1 ? this.pair() : null; this.g = { k: 'vista', id: e.pointerId, ...p }; return true; }
    if (this.pts.size > 1) { const J = this.job; if (this.g && J) { J.u = 0; } this.g = null; this.two = this.pair(); return true; }
    const J = this.job; this.idle = 0; if (!J) return true; const now = ora(e);
    if (this.tool === 'cunei') {
      const W = this.px(this.hold(J.w).W), b = this.guide && this.spot ? this.px(this.hold(this.spot.a).W) : W, near = Math.min(Math.hypot(p.x - W[0], p.y - W[1]), Math.hypot(p.x - b[0], p.y - b[1])), in1 = this.hitWedge(p);
      this.g = in1 && Math.hypot(p.x - W[0], p.y - W[1]) > 34 ? { k: 'prendi', w: in1, id: e.pointerId, ...p, x0: p.x, y0: p.y, t0: now, m: 0 } : near < 105 ? { k: 'cuneo', id: e.pointerId, ...p, x0: p.x, y0: p.y, t0: now, m: 0 } : { k: 'vista', id: e.pointerId, ...p };
    } else { this.g = { k: 'accetta', id: e.pointerId, ...p, x0: p.x, y0: p.y, t0: now, m: 0, tr: [[now, p.x, p.y]] }; }
    return true;
  }
  pair() { const [p, q] = [...this.pts.values()]; return { cx: (p.x + q.x) / 2, cy: (p.y + q.y) / 2, d: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)) }; }
  // cuneo già messo sotto il dito
  hitWedge(p) { const T = this.T; let b = null, bd = 38; if (T) for (const w of T.cu.tops()) { const q = this.px(this.tail(w)), d = Math.hypot(p.x - q[0], p.y - q[1]); if (d < bd) { bd = d; b = w; } } return b; }
  move(e) {
    const p = this.pts.get(e.pointerId); if (!p) return false; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (this.pts.size > 1) { if (this.two) { const n = this.pair(), w = this.fune ? this.win : null; (w ? w.zoom.bind(w) : this.x.zoomBy)(this.two.d / n.d); (w ? w.orbit.bind(w) : this.x.orbit)(n.cx - this.two.cx, n.cy - this.two.cy); this.two = n; } return true; } if (this.fune) { this.win.move(dx, dy, e); return true; }
    const g = this.g, J = this.job; if (!g || g.id !== e.pointerId) return true; g.x = p.x; g.y = p.y; g.m = Math.max(g.m || 0, Math.hypot(p.x - g.x0, p.y - g.y0));
    if (g.k === 'vista') { this.x.orbit(dx, dy); return true; } if (!J || !this.T) return true;
    if (g.k === 'prendi' && g.m > 10 && this.take(g.w)) { this.a = g.w.a; this.raw = null; g.k = 'cuneo'; }
    if (g.k === 'cuneo') {
      // il dito scorre lungo l'orlo: i punti di schermo diventano angolo attorno al fusto
      if (['tiene', 'tasca', 'va'].includes(J.ph)) { const h = 0.06, a = this.px(this.hold(J.w - h).W), b = this.px(this.hold(J.w + h).W), k = (b[0] - a[0]) / (2 * h), kk = Math.sign(k || 1) * Math.max(Math.abs(k), 34); this.slide(dx / kk); }
      return true;
    }
    if (g.k === 'accetta' && J.ph === 'batte' && this.sel) {
      const c = this.px(this.tail(this.sel)), tr = g.tr, all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of all.length ? all : [e]) track(tr, ora(q), q.clientX, q.clientY); const now = tr[tr.length - 1][0]; while (tr.length > 2 && now - tr[0][0] > 90) tr.shift();
      // l'accetta sta dove la tiene il dito: più è lontano dal cuneo, più è carica
      const l = Math.hypot(p.x - c[0], p.y - c[1]), u = cl((l - 46) / (this.x.port() ? 115 : 145), 0, 1), s = this.speed(tr, c);
      // lancio: il dito va verso il cuneo in fretta. Parte quando ci arriva o quando si alza il dito
      if (s.v > 420 && J.uf > 0.15) { if (l < 46 || s.past) this.fire(g, s); } else J.u = u;
    }
    return true;
  }
  // velocità del dito verso il punto c e di quanto la sua linea lo manca
  speed(tr, c) { const a = tr[0], b = tr[tr.length - 1], dt = Math.max(8, b[0] - a[0]) / 1000, vx = (b[1] - a[1]) / dt, vy = (b[2] - a[2]) / dt, v = Math.hypot(vx, vy) || 1, ex = c[0] - a[1], ey = c[1] - a[2], al = (ex * vx + ey * vy) / v; return { v: al > 0 ? v : 0, off: Math.abs(ex * vy - ey * vx) / v, sg: Math.sign(ex * vy - ey * vx) || 1, past: Math.hypot(b[1] - a[1], b[2] - a[2]) > al }; }
  fire(g, s) { if (s.off > 150 || !this.throw(s.v, s.off, s.sg)) return; g.tr = [g.tr[g.tr.length - 1]]; this.idle = 0; }
  up(e) {
    if (!this.pts.delete(e.pointerId)) return false; if (this.pts.size) { this.two = null; return true; } this.two = null; if (this.fune) { if (e.type === 'pointerup') this.win.up(e); return true; } const g = this.g, J = this.job; this.g = null; if (!g || g.id !== e.pointerId || e.type !== 'pointerup' || !this.T) { if (J) J.u = 0; return true; }
    const now = ora(e), tap = g.m < 10 && now - g.t0 < 350;
    if (g.k === 'prendi') { if (tap) this.take(g.w); }
    else if (g.k === 'cuneo' && J) { if (g.m >= 10 || tap) this.release(); }
    else if (g.k === 'accetta' && J) {
      if (tap) { const w = this.hitWedge(g); if (w && w !== this.sel) { this.select(w); return true; } if (!this.done.accetta || J.ph === 'batte') this.say('Tira indietro il dito dal cuneo, poi lancialo contro', 2.4); }
      else if (J.ph === 'batte' && this.sel) { while (g.tr.length > 2 && now - g.tr[0][0] > 120) g.tr.shift(); const s = this.speed(g.tr, this.px(this.tail(this.sel))); if (s.v > 420 && J.uf > 0.15 && now - g.tr[g.tr.length - 1][0] < 90) this.fire(g, s); }
      J.u = 0;
    }
    return true;
  }
  // sposta il cuneo in mano di da (rad); guidata: nel punto giusto si aggancia
  slide(da) {
    const J = this.job; this.raw = wr((this.raw == null || Math.abs(wr(this.raw - this.a)) > 0.3 ? this.a : this.raw) + da); let to = this.raw; if (this.guide && this.spot && Math.abs(wr(to - this.spot.a)) < 7 * RD) to = this.spot.a;
    if (this.roomNear(to, true) < 0.004) { this.raw = this.a; return; } if (this.a !== to && this.guide && this.spot && to === this.spot.a) this.x.tick(); this.a = to; if (J.ph === 'tiene' || J.ph === 'tasca') J.to = to;
  }
  release() {
    const J = this.job, q = this.room(this.a); this.raw = null; if (J.ph !== 'tiene' && J.ph !== 'tasca' && J.ph !== 'va') return; J.to = this.a;
    if (q.on && q.on.under) return this.say('Già due uno sopra l’altro: di più si sfilano', 2.6, 1); if (q.on && q.on.d < 0.09) return this.say('Qui c’è già un cuneo: di fianco, o sopra quando è tutto dentro', 2.8, 1);
    if (!q.on && q.by) return this.say('Troppo vicino all’altro cuneo: spostati ancora un po’', 2.4, 1);
    if (!q.on && q.room < ROOM[0]) return this.say(q.bar ? 'Qui la barra è a ' + it(q.room * 100) + ' cm: il cuneo la toccherebbe subito' : 'Qui non c’è posto: ' + it(q.room * 100) + ' cm, ne servono almeno 5', 3, 1);
    J.go = true;
  }

  // ---------------------------------------------------------------- a ogni immagine
  tick(dt) {
    const T = this.T, x = this.x, W = this.fune || this.tool === 'stanga'; this.t += dt; this.win.tick(dt); this.pole.tick(dt); this.biteT = Math.max(0, (this.biteT || 0) - dt); this.meshes(); this.chain(dt); this.flakeTick(dt); if (this.msgT > 0 && (this.msgT -= dt) <= 0) $('#toolMsg').hidden = true;
    const vis = x.tree0(), C = $('#toolsC'); if (C.hidden === vis) C.hidden = !vis; if ((this.tipT = (this.tipT || 0) - dt) <= 0) { this.tipT = 0.5; this.chip(); C.firstElementChild.classList.toggle('puls', vis && !this.open && (!(this.done.cunei > 1) && x.wedgeTime() || this.win.prima > 0)); } if (!this.open) { if (this.band.visible || this.ghost.visible) this.band.visible = this.ghost.visible = false; this.over2(null); return; } if (!vis && !(W && (this.tool === 'stanga' ? this.pole.st : this.win.st)) || this.tool === 'stanga' && !this.pole.st) { this.shut(); return; } if (W) { if (this.band.visible || this.ghost.visible) this.band.visible = this.ghost.visible = false; this.over2(null); return; }
    // la pianta è partita: attrezzi a posto, chi taglia scappa
    if (this.tool !== 'sega' && (!T || T.phase !== 'su')) { this.open = false; this.tool = 'sega'; this.g = null; this.pts.clear(); this.sel = null; this.msgT = Math.min(this.msgT, 1.2); this.band.visible = this.ghost.visible = false; this.ui(); this.over2(null); return; }
    const J = this.job, on = this.tool !== 'sega' && !!T; this.band.visible = on && this.tool === 'cunei'; if (on) this.scan();
    if (J && this.tool === 'cunei' && J.ph === 'tiene' && !J.go) J.to = this.a; this.waitT = Math.max(0, (this.waitT || 0) - dt); if (on && !x.tools.job) { if (x.ready()) this.order(); else if (!this.waitT) this.shut(); }
    if (on && this.sel && !T.cu.list.includes(this.sel)) this.sel = this.next();
    this.spot = on && this.tool === 'cunei' ? this.best() : null; this.shadow(on ? J : null); this.idle += dt; this.over2(J); if ((this.planT -= dt) <= 0) { this.planT = 0.12; if (on) this.plan(); }
  }
  // cunei nel taglio
  meshes() {
    const T = this.T, L = T ? T.cu.list : []; for (let i = 0; i < this.mesh.length; i++) { const m = this.mesh[i], w = L[i]; m.visible = !!w; if (!w) continue; const u = w.under ? T.cu.thick(w.under) : 0; m.rotation.set(0, w.under ? Math.atan(CU.H / CU.L) : 0, Math.atan2(w.n[1], w.n[0]), 'ZYX'); m.position.set(w.p[0] + w.n[0] * w.d, w.p[1] + w.n[1] * w.d, w.z - this.x.KH + (w.under ? u - w.d * CU.H / CU.L : 0)); }
  }
  // cuneo in trasparenza dove lo sta portando il dito, finché chi taglia non ci arriva
  shadow(J) {
    const g = this.ghost, T = this.T; g.visible = !!J && this.tool === 'cunei' && !!T && T.cu.list.length < CU.n && ['tiene', 'tasca', 'va'].includes(J.ph) && !(J.ph === 'tiene' && Math.abs(wr(J.w - this.a)) < 0.03 && J.up < 0.05); if (!g.visible) return;
    const { p, n, z } = this.rim(this.a), o = this.over(this.a), u = o ? T.cu.thick(o) : 0; g.rotation.set(0, 0, Math.atan2(n[1], n[0])); g.position.set(p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, z - this.x.KH + u);
  }
  // cerchi e linee sopra l'immagine
  over2(J) {
    const sv = $('#toolSv'), show = !!J && this.open && this.tool !== 'sega'; if (sv.hasAttribute('hidden') === show) { if (show) sv.removeAttribute('hidden'); else sv.setAttribute('hidden', ''); } if (!show) return;
    const c = $('#tsR'), l = $('#tsL'), f = $('#tsF'), set = (e, o) => { for (const k in o) e.setAttribute(k, o[k]); }; let ring = null, col = '#ffb453', line = null, dot = null;
    if (this.tool === 'cunei') {
      const held = ['tiene', 'tasca', 'infila'].includes(J.ph), at = this.guide && this.spot ? this.spot.a : J.w, W = this.px(this.hold(at).W); if (held && J.ph !== 'infila') { ring = W; const r = this.room(this.a).room, onIt = this.guide && this.spot && Math.abs(wr(this.a - this.spot.a)) < 0.01; col = this.guide ? onIt ? '#7dff7d' : '#ffb453' : r >= ROOM[1] ? '#7dff7d' : r >= ROOM[0] ? '#ffd24d' : '#ff6a4a'; }
      if (held && this.guide && this.spot && !this.g && (this.done.cunei || 0) < 2 && this.idle > 0.8) { const a = this.px(this.hold(J.w).W), k = cl(((this.idle - 0.8) % 2) / 1.2, 0, 1), e = k * k * (3 - 2 * k); dot = [a[0] + (W[0] - a[0]) * e, a[1] + 34 + (W[1] - a[1]) * e]; line = [a[0], a[1] + 34, W[0], W[1] + 34]; }
    } else if (this.sel && J.ph === 'batte') {
      const W = this.px(this.tail(this.sel)); ring = W; const g = this.g; col = J.uf > 0.75 ? '#7dff7d' : J.uf > 0.2 ? '#ffd24d' : '#ffb453';
      if (g && g.k === 'accetta' && !J.sw && !J.back) { line = [W[0], W[1], g.x, g.y]; dot = [g.x, g.y]; }
      else if (!g && (this.done.accetta || 0) < 2 && this.idle > 1 && !J.sw && !J.back) { const s = (this.idle - 1) % 2.6, H = this.px(this.x.tools.head()), a = Math.atan2(H[1] - W[1], H[0] - W[0]), R = 118, k = s < 1.3 ? cl(s / 1.1, 0, 1) : 1 - cl((s - 1.3) / 0.16, 0, 1), e = s < 1.3 ? k * k * (3 - 2 * k) : k; dot = [W[0] + Math.cos(a) * (36 + R * e), W[1] + Math.sin(a) * (36 + R * e)]; line = [W[0], W[1], W[0] + Math.cos(a) * (36 + R), W[1] + Math.sin(a) * (36 + R)]; }
    }
    set(c, ring ? { cx: ring[0].toFixed(1), cy: ring[1].toFixed(1), stroke: col, opacity: 1 } : { opacity: 0 }); set(l, line ? { x1: line[0].toFixed(1), y1: line[1].toFixed(1), x2: line[2].toFixed(1), y2: line[3].toFixed(1), opacity: 0.9 } : { opacity: 0 }); set(f, dot ? { cx: dot[0].toFixed(1), cy: dot[1].toFixed(1), r: this.g ? (15 + 13 * (J.uf || 0)).toFixed(1) : 15, stroke: col, opacity: 1 } : { opacity: 0 });
  }
  // sezione dall'alto, girata come la si sta guardando: in alto quello che è più lontano
  plan() {
    const T = this.T, x = this.x, cv = $('#plan'); if (!T || !T.cut || !cv.clientWidth) return; const g = cv.getContext('2d'), w = cv.width, h = cv.height, sl = T.cut, s = (this.tool === 'stanga' ? 0.29 : 0.44) * h / (T.r * 1.06), cx = w / 2, cy = h / 2, y = x.yaw(), co = Math.cos(y), si = Math.sin(y), P = (p) => [cx + s * (p[0] * co + p[1] * si), cy + s * (p[0] * si - p[1] * co)];
    if (this.secK !== sl.ver + ':' + sl.N + ':' + T.t.toFixed(4)) { this.secK = sl.ver + ':' + sl.N + ':' + T.t.toFixed(4); const c = this.sec || (this.sec = document.createElement('canvas')), n = c.width = c.height = sl.N, q = c.getContext('2d'), im = q.createImageData(n, n), d = im.data, r2 = (T.r * 0.985) ** 2; for (let k = 0; k < n * n; k++) { const i = Math.floor(k / n), j = k % n, X = -sl.G + (j + 0.5) * sl.hc, Y = -sl.G + (i + 0.5) * sl.hc, o = 4 * k, C = sl.inside[k] ? sl.cut[k] ? [214, 176, 122] : [122, 79, 34] : X * X + Y * Y < r2 ? [30, 44, 38] : null; if (C) { d[o] = C[0]; d[o + 1] = C[1]; d[o + 2] = C[2]; d[o + 3] = 255; } } q.putImageData(im, 0, 0); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); const k = s * sl.hc, G = -sl.G; g.setTransform(k * co, k * si, k * si, -k * co, cx + s * (G * co + G * si), cy + s * (G * si - G * co)); g.imageSmoothingEnabled = true; g.drawImage(this.sec, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    g.beginPath(); for (let i = 0; i <= 48; i++) { const a = 2 * Math.PI * i / 48, r = x.rimR(a, T.hb), q = P([r * Math.cos(a), r * Math.sin(a)]); if (i) g.lineTo(...q); else g.moveTo(...q); } g.lineWidth = 7; g.strokeStyle = '#4f3a22'; g.stroke();
    const bar = x.bar(); if (bar) { g.beginPath(); bar.forEach((p, i) => { const q = P([p.x, p.y]); if (i) g.lineTo(...q); else g.moveTo(...q); }); g.closePath(); g.fillStyle = '#9aa4a6cc'; g.fill(); }
    const quad = (p, n, d, c, st) => { const v = [-n[1] * 0.025, n[0] * 0.025], a = d, b = d - CU.L; g.beginPath(); [[a, 1], [a, -1], [b, -1], [b, 1]].forEach(([l, u], i) => { const q = P([p[0] + n[0] * l + v[0] * u, p[1] + n[1] * l + v[1] * u]); if (i) g.lineTo(...q); else g.moveTo(...q); }); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = st ? 4 : 1.5; g.strokeStyle = st ? '#fff' : '#5a1c08'; g.stroke(); };
    for (const q of T.cu.list) quad(q.p, q.n, q.d, T.cu.who === q ? '#ff5a1f' : '#ff9a52', q === this.sel && this.tool === 'accetta'); const J = this.job; if (this.tool === 'cunei' && J && ['tiene', 'tasca', 'infila', 'va'].includes(J.ph)) { const q = this.rim(J.w); quad(q.p, q.n, 0.012, '#ffd9b8', true); }
    const ar = (a, b, c, lw) => { const p = P(a), q = P(b), t = Math.atan2(q[1] - p[1], q[0] - p[0]); g.strokeStyle = g.fillStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(...p); g.lineTo(q[0] - 9 * Math.cos(t), q[1] - 9 * Math.sin(t)); g.stroke(); g.beginPath(); g.moveTo(...q); for (const e of [2.6, -2.6]) g.lineTo(q[0] + 17 * Math.cos(t + e), q[1] + 17 * Math.sin(t + e)); g.closePath(); g.fill(); };
    const d = T.d0, R = T.r; ar([-d[0] * R * 0.25, -d[1] * R * 0.25], [d[0] * R * 0.82, d[1] * R * 0.82], '#8bf08b', 6); const lx = T.qc * d[0] - T.yc * d[1], ly = T.qc * d[1] + T.yc * d[0], ll = Math.hypot(lx, ly); if (ll > 0.12) ar([0, 0], [lx / ll * R * 0.62, ly / ll * R * 0.62], '#ff6a4a', 5);
    // stanga: da dove e verso dove spinge
    if (this.tool === 'stanga') { const q = this.pole, e = q.d, lat = Math.round(Math.abs(q.a) / RD); ar([-e[0] * R * 1.62, -e[1] * R * 1.62], [-e[0] * R * 1.02, -e[1] * R * 1.02], '#ffb453', 11); $('#planT').textContent = lat ? lat + '°' : 'dietro'; const gT = q.goTop || 1, lo = Math.min(q.backTop || -0.1, -0.05); $('#planB').style.width = Math.round(cl((q.top() - lo) / (gT - lo), 0, 1) * 100) + '%'; $('#planN').textContent = this.guide && q.info ? q.info.k === 'no' ? 'troppo per la stanga' : q.info.k === 'so' ? 'al limite: a tempo' : 'ci riesci' : ''; return; }
    const L0 = T.load(-0.01), k1 = cl((T.load(T.th) - L0) / Math.max(1, T.Mp - L0), 0, 1); $('#planB').style.width = Math.round(k1 * 100) + '%'; $('#planT').textContent = T.cu.list.length + '/' + CU.n; $('#planN').textContent = T.cu.N > 60 ? 'reggono ' + it(T.cu.N / 9.81 / 10, 0) + '0 kg' : ll > 0.12 ? 'rosso: dove pende' : 'non reggono ancora';
  }
  say(t, s = 3, bad = 0) { const e = $('#toolMsg'); e.innerHTML = t; e.className = bad ? 'ko' : ''; e.hidden = false; this.msgT = s; }
  ui() {
    document.body.classList.toggle('tools', this.open); document.body.classList.toggle('work', this.open && this.tool !== 'sega'); this.chip();
    document.querySelectorAll('#tray button').forEach((b) => { const t = b.dataset.t; b.classList.toggle('on', t === this.tool); b.classList.toggle('no', this.open && !!this.why(t)); b.classList.toggle('puls', this.open && this.guide && this.advice() === t); }); $('#guideB b').textContent = this.guide ? 'Guidata' : 'Libera';
  }
  chip() { const f = this.win && this.win.rope, t = this.open ? NOMI[this.tool] : f && f.L0 > 0 ? f.T < 200 ? 'Fune lenta' : 'Fune ' + Math.round(f.T / 98.1) * 10 : 'Usa', e = $('#toolsC b'); if (e.textContent !== t) e.textContent = t; }
  // guidata: quale attrezzo prendere adesso
  advice() { const T = this.T; if (this.win.prima) return this.win.meglio(); if (T && (T.lodged || this.win.manca)) return this.win.meglio(); if (!T || T.phase !== 'su' || this.why('cunei') && this.why('accetta')) return null; const n = T.cu.list.length; if (this.tool === 'accetta' && T.cu.N > 60 && T.t > 0.17 * 2 * T.r && this.blows > 0) return 'sega'; if (this.tool === 'cunei' && n >= 2 && !this.why('accetta')) return 'accetta'; if (this.tool === 'accetta' && n && n < CU.n && T.cu.tops().every((w) => T.cu.full(w))) return 'cunei'; return this.tool === 'sega' ? n >= 2 ? 'accetta' : 'cunei' : null; }
  hint() {
    const J = this.job, T = this.T; if (this.tool === 'stanga') return this.pole.hint(); if (this.fune || J && J.ph === 'tiro') return this.win.hint(); if (J && ['torna', 'riprende', 'svelto'].includes(J.ph)) return 'Riprende la motosega'; if (!T || this.tool === 'sega') return 'Tocca l’attrezzo da usare · Motosega per tornare a tagliare'; if (!J) return 'Prende gli attrezzi';
    if (J.ph === 'posa') return 'Posa la motosega';
    const thick = this.guide && T.cu.N > 60 && T.t > 0.17 * 2 * T.r; // i cunei tengono ma la cerniera è troppo spessa per partire
    if (thick && (this.tool === 'accetta' ? J.ph === 'batte' && this.blows > 0 : !this.spot)) return 'I cunei reggono, ma la cerniera è di ' + it(T.t * 100) + ' cm: torna alla motosega e assottigliala';
    if (this.tool === 'cunei') return T.cu.list.length >= CU.n ? 'Cunei finiti: prendi l’accetta' : this.guide && !this.spot ? 'Qui non ce ne stanno altri: battili con l’accetta' : this.guide && this.spot ? 'Trascina il cuneo sul cerchio e lascia · ' + this.spot.t : 'Trascina il cuneo lungo il taglio e lascia: verde = c’è posto';
    return J.ph === 'prende' ? this.blows ? 'Si sposta davanti al cuneo' : 'Prende l’accetta' : this.blows < 2 ? 'Tira indietro il dito, poi lancialo contro il cuneo' : 'Colpi: ' + this.blows + ' · ' + (this.guide ? 'batti i cunei a turno' : 'tocca un cuneo per sceglierlo');
  }
  // inquadratura da vicino mentre si mettono i cunei: centro, giro, altezza, distanza
  view() {
    if (this.open && this.fune) return this.win.view(); if (this.open && this.tool === 'stanga') return this.pole.view(); const J = this.job; if (!this.open || this.tool !== 'cunei' || !J || !this.T || !['va', 'tiene', 'infila', 'tasca', 'attende'].includes(J.ph)) return null; const { W, D } = this.hold(J.w), q = [-D.z, D.x], r = this.T.r;
    return { c: W.clone().addScaledVector(D, 0.10).add(new V(0, 0.02, 0)), yaw: Math.atan2(-D.x * 0.72 + q[0] * 0.42, -D.z * 0.72 + q[1] * 0.42), pitch: 0.54, dist: 0.97 * (0.82 + 1.2 * r) };
  }
  reset() { this.win.reset(); this.pole.reset(); this.open = false; this.tool = 'sega'; this.g = null; this.pts.clear(); this.sel = null; this.blows = 0; this.roomsK = null; this.secK = null; this.band.visible = this.ghost.visible = false; $('#toolMsg').hidden = true; for (const m of this.mesh) m.visible = false; this.ui(); }
}
// percorso del dito: col dito fermo non arrivano eventi, quindi dopo una pausa il movimento comincia adesso, non quando si era fermato
function track(tr, t, x, y) { const l = tr[tr.length - 1]; if (t - l[0] > 50) l[0] = t - 16; if (t > l[0]) tr.push([t, x, y]); else { l[1] = x; l[2] = y; } }
const q3 = (q) => q > 0.55 ? 0 : 1;
function inPoly(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; }
// distanza del punto dall'asse del cuneo w, dentro il taglio
function segD(x, y, w) { const l = cl((x - w.p[0]) * w.n[0] + (y - w.p[1]) * w.n[1], 0, Math.max(w.d, 0.06)); return Math.hypot(x - w.p[0] - w.n[0] * l, y - w.p[1] - w.n[1] * l); }
