// Stanga usata col dito: si sceglie da che parte spingere e si spinge tenendo premuto, a tempo con la pianta che dondola. La forza la mette
// chi spinge (dondolo.js: 380 N al massimo, cala se non molla mai), il resto lo decide la fisica (fall.js): spingendo mentre la cima va avanti
// il dondolio cresce, spingendo mentre torna indietro lo si frena. Basta per piante fino a 30-35 cm quasi dritte; di più, cunei o verricello.
// x: quello che serve dal resto del simulatore (main.js); lav: la barra degli attrezzi (lavoro.js)
import * as THREE from 'three';
import { SPINTA, serve, prova } from './dondolo.js';
const V = THREE.Vector3, RD = Math.PI / 180, G = 9.81, cl = (v, a, b) => Math.min(b, Math.max(a, v)), $ = (s) => document.querySelector(s), it = (n, k = 0) => n.toFixed(k).replace('.', ',');

export class Stanga {
  constructor(x, lav) {
    Object.assign(this, { x, lav, st: null, a: 0, F: 0, su: 0, tp: 0, gas: false, n: 0, best: 0, h: 3.6, drawT: 0, needT: 0, info: null, told: {}, on: 0, ok: 0, idle: 0 });
    const b = $('#sPush'), on = (e) => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); this.press(true); }, no = () => this.press(false);
    b.addEventListener('pointerdown', on); for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(e, no);
    $('#sL').onclick = () => this.turn(1); $('#sR').onclick = () => this.turn(-1);
  }
  get T() { return this.x.tree(); }
  // tagliata tutta e in bilico sul ceppo (senza cerniera), anche mentre la si sta spingendo
  get loose() { const T = this.T; return !!T && T.phase === 'cerniera' && (T.poised || !!this.st && T.rock && T.th - T.th0 < 0.075); }
  why() {
    const T = this.T; if (!T) return 'Prima la tacca e il taglio di abbattimento: una pianta intera con la stanga non si muove';
    if (T.phase === 'fermo') return T.lodged ? 'È impigliata: la stanga non arriva a liberarla, tira via il piede col verricello' : 'La pianta è già a terra'; if (T.phase !== 'su' && !this.loose) return 'La pianta si sta già muovendo: stai lontano';
    if (T.phase === 'su' && (T.blind || !T.cut)) return 'Prima la tacca e il taglio di abbattimento: una pianta intera con la stanga non si muove';
    if (T.strapA) return 'Dietro c’è ancora il lembo che la tiene: prima taglia quello, poi spingi'; if (T.fune && T.fune.T > 200) return 'La fune è in tiro: o il verricello o la stanga, non tutti e due';
    if (this.x.brake()) return 'Prima sblocca il freno della catena'; return null;
  }
  // verso della spinta nel sistema del fusto: a = 0 da dietro, verso la tacca
  get d() { const T = this.T, d = T.phase === 'su' ? T.d0 : T.d, c = Math.cos(this.a), s = Math.sin(this.a); return [d[0] * c - d[1] * s, d[1] * c + d[0] * s]; }

  // ---------------------------------------------------------------- apri, gira attorno, posa
  enter() { this.a = 0; this.n = this.best = this.on = this.ok = 0; this.told = {}; this.st = 'va'; this.info = null; this.x.stop(); this.place(); this.ui(); }
  place() {
    this.press(false); this.F = this.su = 0; if (this.T) this.T.pole = null;
    this.x.fade(() => {
      const T = this.T, t = this.x.tools; if (!this.st || !T || this.why()) return; if (t.job) t.drop(); this.x.calm(); const d = this.d, P = this.x.place(), D = new V(d[0], 0, -d[1]);
      if (!t.push({ D, M: P.M, inWood: P.inWood, where: (h) => this.touch(h), start: () => {}, force: () => this.su * (0.55 + 0.45 * cl((this.F - SPINTA.tieni) / (SPINTA.F - SPINTA.tieni), 0, 1)), over: () => this.st !== 'spinge' })) { this.st = null; this.lav.shut(); return; }
      this.h = t.job.h; this.st = 'spinge'; if (T.phase !== 'su') { T.rock = true; this.x.watch(T.th); } this.pre = prova(T, this.h, this.a); this.study(); this.ui();
      if (!this.told.via) { this.told.via = 1; const no = this.lav.guide && this.info.k === 'no'; this.lav.say(no ? this.info.t : this.lav.guide ? 'Tieni premuto SPINGI mentre la cima va avanti, molla quando torna indietro' : 'Tieni premuto SPINGI', 4.5, no ? 1 : 0); }
    });
  }
  turn(s) { if (this.st !== 'spinge') return; const a = cl(this.a + s * 20 * RD, -80 * RD, 80 * RD); if (Math.abs(a - this.a) < 0.01) { this.lav.say('Da davanti la spingeresti all’indietro, contro il taglio', 2.6, 1); return; } this.a = a; this.st = 'va'; this.place(); this.ui(); }
  leave() { const T = this.T; if (T) T.pole = null; if (!this.st) return; this.press(false); this.st = null; this.F = this.su = 0; const J = this.x.tools.job; if (J && J.kind === 'stanga' && T && (T.phase === 'su' || T.poised)) this.x.fade(() => { const J2 = this.x.tools.job; if (J2 && J2.kind === 'stanga' && !this.st) { this.x.tools.clear(); this.x.tools.back(); } }); this.ui(); }
  reset() { this.press(false); this.st = null; this.F = this.su = this.tp = 0; this.info = null; this.ui(); }
  press(on) {
    if (on && this.st !== 'spinge') return; const b = $('#sPush'); if (on === this.gas) return; this.gas = on; b.classList.toggle('on', on); if (on) { this.on = this.ok = 0; this.x.tick(); this.idle = 0; return; }
    // com'è andata questa spinta
    if (this.on < 0.15) return; this.n++; const q = this.ok / this.on, g = this.lav.guide; if (!g || this.over) return; const top = this.top() * 100;
    if (q < 0.45) this.lav.say('Fuori tempo: la cima stava tornando verso di te e l’hai frenata', 2.6, 1); else if (this.n <= 2) this.lav.say('Adesso lasciala tornare; quando riparte in avanti, spingi di nuovo', 2.8); else this.lav.say('A tempo · cima a ' + (top >= 0 ? '+' : '−') + it(Math.abs(top)) + ' cm', 1.6);
  }

  // ---------------------------------------------------------------- mondo
  // punto del fusto a quella quota dalla parte di chi spinge
  touch(h) { const d = this.d, p = this.x.axis(h), r = this.x.trunkR(h) * 0.93; return p.add(new V(-d[0] * r, 0, d[1] * r)); }
  // spostamento della cima (m) e sua velocità
  top() { const T = this.T; if (!T) return 0; const S = T.sw, l = T.H - T.hb; return (T.th - (T.phase === 'su' ? 0 : T.th0)) * l + (S ? S.u : 0); }
  vtop() { const T = this.T; if (!T) return 0; const S = T.sw; return T.om * (T.H - T.hb) + (S ? S.v : 0); }
  // Dove parte da sola e quanta spinta ferma servirebbe per portarcela (N alla quota della stanga)
  study() {
    const T = this.T; if (!T) return; const l = T.H - T.hb, q = serve(T, this.h, this.a), N = q.N, Lf = T.phase === 'su' ? -T.kerf / (T.r + T.pivot) : 0; this.goTop = q.top; this.backTop = Math.min(-0.1, Lf * l); this.N = N; const thick = T.phase === 'su' && T.t > 0.13 * 2 * T.r, kg = Math.round(N / G / 5) * 5, me = Math.round(SPINTA.F / G);
    const more = T.phase === 'su' ? thick ? 'assottiglia la cerniera, o usa i cunei' : 'usa i cunei o il verricello' : 'alzala coi cunei';
    // l'esito non si stima dal peso: si è provato su una copia della pianta, con la stessa fisica (prova in dondolo.js)
    const P = this.pre, S = this.a === 0 ? '' : ' da questo lato'; this.info = !P ? { k: 'no', t: N <= SPINTA.F * 1.1 ? 'Servirebbero ' + kg + ' kg sempre in spinta, e tu cali: ' + more : 'Servirebbe una spinta di ' + kg + ' kg' + S + ' e tu ne fai ' + me + ': ' + more } : P.a === 'tempo' ? { k: 'so', t: 'Al limite: ci riesci solo a tempo, in circa ' + Math.max(2, P.n) + ' spinte' } : { k: 'ok', t: 'Bastano ' + Math.max(5, kg) + ' kg' };
  }

  // ---------------------------------------------------------------- a ogni immagine
  tick(dt) {
    const T = this.T, x = this.x, J = x.tools.job; if (T && T.sw) { const S = T.sw, d = T.phase === 'su' ? T.d0 : T.d, k = 1 / x.sweep(T.H); x.flexTo([(d[0] * S.u - d[1] * S.us) * k, (d[1] * S.u + d[0] * S.us) * k]); this.bent = true; if (T.phase !== 'su' && S.still && Math.abs(S.u) < 0.004) T.sw = null; } else if (this.bent) { const f = x.flexed(); x.flexTo([0, 0], 1 - Math.exp(-3 * dt)); if (Math.hypot(...f) < 1e-5) this.bent = false; }
    if (!this.st) return; const out = !T || T.phase !== 'su' && !this.loose; if (out || this.st === 'spinge' && (!J || J.kind !== 'stanga')) { if (out && T && T.rock) x.went(); this.over = true; if (T) T.pole = null; this.press(false); this.over = false; this.st = null; this.F = this.su = 0; this.ui(); return; }
    if (this.st !== 'spinge') return; const ready = J.t > 0.7, on = this.gas && ready; if (on) { this.tp += dt; this.su = Math.min(1, this.su + dt / SPINTA.sale); } else { this.tp = Math.max(0, this.tp - 2 * dt); this.su = Math.max(0, this.su - dt / SPINTA.scende); }
    const B = ready ? SPINTA.base : 0; this.F = B + (SPINTA.tieni + (SPINTA.F - SPINTA.tieni) * Math.exp(-this.tp / SPINTA.tau) - B) * this.su; T.pole = { F: this.F, h: this.h, c: Math.cos(this.a), s: Math.sin(this.a) };
    const v = this.vtop(), top = this.top(); this.idle += dt; if (on) { this.on += dt; if (v > -0.012) this.ok += dt; } this.best = Math.max(this.best, top);
    // si sente nella mano: quanto spinge
    if (on && this.su > 0.5) x.buzz(6 + 8 * (this.F - SPINTA.tieni) / (SPINTA.F - SPINTA.tieni));
    if ((this.mapT = (this.mapT || 0) - dt) <= 0) { this.mapT = 0.15; this.lav.plan(); }
    if ((this.needT -= dt) <= 0) { this.needT = 0.5; this.study(); } if ((this.drawT -= dt) <= 0) { this.drawT = 0.05; this.draw(top, v); }
    if (this.n >= 7 && !this.told.basta && !this.pre && this.goTop && this.best < 0.75 * this.goTop) { this.told.basta = 1; this.lav.say('Con la stanga non ce la fai: ' + (T.phase === 'su' ? 'infila un cuneo dietro, o assottiglia ancora un po’ la cerniera' : 'alzala coi cunei'), 5, 1); }
  }
  // indicatore: dov'è la cima, da che parte va, dove parte da sola
  draw(top, v) {
    const cv = $('#sG'), b = $('#sPush'), ora = this.st === 'spinge' && (v > 0.012 || Math.abs(v) <= 0.012 && !this.gas); b.classList.toggle('ora', this.lav.guide && ora && !this.gas); if (!cv.clientWidth) return; const g = cv.getContext('2d'), w = cv.width, h = cv.height, lo = Math.min(this.backTop * 1.15, this.lo || 0, top - 0.05), hi = Math.max(0.3, (this.goTop || 0.6) * 1.18, top + 0.05), X = (m) => 16 + (w - 32) * (m - lo) / (hi - lo), y = h * 0.52; this.lo = Math.min(-0.12, lo * 0.98);
    g.clearRect(0, 0, w, h); g.lineCap = 'round'; const line = (a, z, c, l) => { g.beginPath(); g.moveTo(X(a), y); g.lineTo(X(z), y); g.strokeStyle = c; g.lineWidth = l; g.stroke(); }, txt = (t, x, q, c, f, al) => { g.fillStyle = c; g.font = 'bold ' + f + 'px Arial'; g.textAlign = al; g.fillText(t, x, q); };
    line(lo, hi, '#ffffff2b', 14); const G2 = this.lav.guide && this.goTop; if (G2) line(this.goTop, hi, '#6fdc6f', 14);
    g.fillStyle = '#ffffff70'; g.fillRect(X(0) - 1.5, y - 15, 3, 30);
    const c = v > 0.012 ? '#8bf08b' : v < -0.012 ? '#ff8a5a' : '#ffe0a6', px = X(top), a = cl(v * 70, -52, 52); g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 7; if (Math.abs(a) > 8) { const q = px + a + 15 * Math.sign(a); g.beginPath(); g.moveTo(px, y); g.lineTo(px + a, y); g.stroke(); g.beginPath(); g.moveTo(q, y); g.lineTo(q - 17 * Math.sign(a), y - 12); g.lineTo(q - 17 * Math.sign(a), y + 12); g.closePath(); g.fill(); }
    g.beginPath(); g.arc(px, y, 15, 0, 7); g.fill(); g.lineWidth = 3; g.strokeStyle = '#0f1f1b'; g.stroke();
    txt((top >= 0 ? '+' : '−') + it(Math.abs(top) * 100) + ' cm', 14, 33, '#fff', 31, 'left'); if (G2) txt('parte a +' + it(this.goTop * 100), w - 13, 31, '#8bf08b', 24, 'right'); else txt('cima', w - 13, 31, '#ffffff90', 24, 'right'); txt(Math.round(this.F / G) + ' kg', 14, h - 9, '#ffe0a6', 24, 'left'); txt(v > 0.012 ? 'va avanti' : v < -0.012 ? 'torna indietro' : 'ferma', w - 13, h - 9, c, 24, 'right');
  }
  // da dietro e di fianco: si vedono chi spinge, la punta della stanga e un buon pezzo di fusto
  view() { if (!this.st || !this.T) return null; const d = this.d, y = Math.atan2(-d[0], d[1]), port = this.x.port(), s = this.a > 0.05 ? -1 : 1; return { c: new V(-d[0] * 1.15, port ? 2.25 : 1.33, d[1] * 1.15), yaw: y + s * 1.18, pitch: 0.02, dist: port ? 5.7 : 7.6 }; }
  hint() {
    const T = this.T; if (this.st === 'va' || !T) return 'Prende la stanga e va dietro la pianta'; const i = this.info, v = this.vtop(); if (!this.lav.guide) return 'Tieni premuto SPINGI · ‹ › per girarle attorno'; if (i && i.k === 'no') return i.t; if (Math.abs(this.a) > 50 * RD) return 'Da qui spingi quasi di traverso: la cerniera non cede da quella parte';
    if (!this.n && !this.gas) return i.t + ' · Tieni premuto SPINGI'; return v > 0.012 ? 'Va avanti: spingi!' : v < -0.012 ? 'Torna indietro: molla e aspetta' : 'Ferma: spingi forte per farla partire';
  }
  ui() { const on = this.lav.open && this.lav.tool === 'stanga'; document.body.classList.toggle('spinta', on && !!this.st); $('#sL').disabled = this.a > 75 * RD; $('#sR').disabled = this.a < -75 * RD; if (on && this.st) this.draw(this.top(), this.vtop()); }
}
