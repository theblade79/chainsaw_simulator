// Prove: una pianta preparata apposta, un paletto a 15 m da centrare e un voto alla fine.
// Misure e punti sono quelli dell'abbattimento nei campionati mondiali dei boscaioli (regolamento ialc, World Logging Championships, edizione
// italiana 2014, https://www.forestry-skills.it/downloads/regelwerk_ita14.pdf): paletto a 15 m alto 1,5 m con due paletti a 1 m di lato; un
// punto in meno per ogni centimetro fra il paletto e l'asse del fusto a terra (400 in tutto); profondità della tacca 20 punti, apertura 60,
// cerniera 60 (25-35 mm, conta l'estremità peggiore), gradino 60 (20-35 mm), tempo 60 (un punto in meno al secondo dopo il limite).
// Adattato: là le piante sono di 28-38 cm e quasi dritte, qui tacca e cerniera seguono il diametro; una tacca più aperta di 55 gradi non perde
// punti (qui si insegna quella da 60); le penalità per contraccolpo, barra stretta, pianta impigliata o vicine sradicate sono scelte nostre.
// x: quello che serve dal resto del simulatore (main.js)
import * as THREE from 'three';
const V = THREE.Vector3, RD = Math.PI / 180, cl = (v, a, b) => Math.min(b, Math.max(a, v)), wr = (a) => ((a + 540) % 360 + 360) % 360 - 180, $ = (s) => document.querySelector(s), it = (n, k = 0) => n.toFixed(k).replace('.', ','), dirOf = (a) => [-Math.sin(a * RD), Math.cos(a * RD)];
const PAL = 15, CHIAVE = 'taglio3d.prove', mmss = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0'), metri = (m) => Math.abs(m) < 0.995 ? Math.round(Math.abs(m) * 100) + ' cm' : it(Math.abs(m), 1) + ' m';
// k specie, d diametro (cm), pende gradi e b da che parte (0 = verso il paletto, 180 = dalla parte opposta), t tempo pieno (s), no attrezzi esclusi
export const PROVE = [
  { id: 'gara', n: 'Centra il paletto', k: 0, d: 32, pende: 0.4, b: null, t: 180, s: 'Abete da 32 cm, quasi dritto. Fallo cadere sul paletto a 15 metri, come nelle gare dei boscaioli.', c: 'Dietro taglia 2-3 cm più in alto del fondo della tacca e lascia una cerniera di 3 cm, uguale dalle due parti.' },
  { id: 'stanga', n: 'Solo la stanga', k: 0, d: 32, pende: 0.3, b: 180, t: 240, no: ['cunei', 'accetta', 'verricello'], s: 'Abete da 32 cm che da solo non parte. Niente cunei né verricello: mandalo giù con la stanga, spingendo a tempo.', c: 'Più la cerniera è spessa, più devi spingere. E togli la barra prima che la pianta ci si sieda sopra.' },
  { id: 'indietro', n: 'Pende indietro', k: 1, d: 35, pende: 3, b: 180, t: 300, s: 'Faggio da 35 cm che pende di 3° dalla parte sbagliata: deve cadere dall’altra, sul paletto.', c: 'Infila i cunei appena c’è posto dietro la barra, prima che si sieda sul taglio. O prepara il verricello.' },
  { id: 'lato', n: 'Pende di lato', k: 3, d: 35, pende: 8, b: 90, t: 300, s: 'Pino da 35 cm che pende di 8° di fianco. Il paletto è davanti, non dove pende.', c: 'La cerniera deve restare intera, più spessa dalla parte opposta a dove pende. Un cuneo dalla parte dove pende la regge.' },
  { id: 'avanti', n: 'Tira in avanti', k: 5, d: 35, pende: 14, b: 0, t: 240, s: 'Frassino da 35 cm che pende di 14° proprio verso il paletto. Se lo tagli da dietro il fusto si spacca in verticale.', c: 'Entra di punta dietro la cerniera, lascia un lembo dietro che la tiene e taglia quello per ultimo.' }
];
const stelle = (p) => p >= 560 ? 3 : p >= 440 ? 2 : p >= 300 ? 1 : 0, segni = (n) => '<i class="st">' + '★'.repeat(n) + '<u>' + '★'.repeat(3 - n) + '</u></i>';

export class Prove {
  constructor(x) {
    this.x = x; this.p = null; this.st = null; this.t = 0; this.d = [0, 1]; this.a = 0; this.caricando = false; this.rec = {}; try { this.rec = JSON.parse(localStorage.getItem(CHIAVE)) || {}; } catch { /* niente memoria */ }
    this.S = new V(); this.build(); $('#proveB').onclick = () => { x.panels(); this.list(true); }; $('#provaB').onclick = () => { x.panels(); this.card(this.st === 'via' ? 'pausa' : this.st); }; this.list(false);
    // mira: si trascina l'immagine e la riga a terra gira; piano è fine (un decimo di grado per punto), in fretta va lontano
    const M = $('#miraPad'); let id = null, x0 = 0, t0 = 0; M.addEventListener('pointerdown', (e) => { id = e.pointerId; x0 = e.clientX; t0 = e.timeStamp; M.setPointerCapture?.(id); });
    M.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const d = e.clientX - x0, v = Math.abs(d) / Math.max(8, e.timeStamp - t0); x0 = e.clientX; t0 = e.timeStamp; x.turn(x.psi() - d * (0.09 + 0.55 * cl((v - 0.12) / 0.9, 0, 1)) * RD); });
    const su = (e) => { if (e.pointerId !== id) return; id = null; if (x.guide() && Math.abs(this.off(this.dir())) < 1.6 && Math.abs(this.off(this.dir())) > 1e-3) { x.turn(x.psi() + wr(this.a - x.psi() / RD) * RD); x.tick(); } }; M.addEventListener('pointerup', su); M.addEventListener('pointercancel', su); $('#miraOk').onclick = () => this.aim(false);
  }
  get on() { return !!this.p && !this.caricando && (this.st === 'brief' || this.st === 'via'); }

  // ---------------------------------------------------------------- paletto e mira a terra
  build() {
    const g = this.g = new THREE.Group(), mat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }), W = mat(0xb98f58), R = mat(0xc92a17), B = mat(0xefeae0); g.visible = false; this.x.scene.add(g);
    const pal = (h, r, n, hb) => { const o = new THREE.Group(), add = (z0, z1, m, r0 = r) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r0, z1 - z0, 14).translate(0, (z0 + z1) / 2, 0), m); c.castShadow = true; o.add(c); }; add(-0.05, h - n * hb, W); for (let i = 0; i < n; i++) add(h - (n - i) * hb, h - (n - i - 1) * hb, i % 2 ? B : R); return o; };
    this.pal = pal(1.5, 0.022, 5, 0.18); const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.49, 0, 0, 1.25, 0, 0.36, 1.36, 0.02], 3)); f.setIndex([0, 1, 2]); f.computeVertexNormals(); this.pal.add(new THREE.Mesh(f, new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.9, side: THREE.DoubleSide, emissive: 0x5a1c00 })));
    this.lati = [pal(1, 0.016, 2, 0.12), pal(1, 0.016, 2, 0.12)]; g.add(this.pal, ...this.lati);
    // riga di mira: dove cadrebbe la pianta con LATO (o la tacca) di adesso
    const P = [], I = []; for (let s = 0.7; s < PAL - 0.1; s += 0.75) { const e = Math.min(PAL, s + 0.46), w = 0.028, n = P.length / 3; P.push(s, 0, -w, e, 0, -w, e, 0, w, s, 0, w); I.push(n, n + 2, n + 1, n, n + 3, n + 2); }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.setIndex(I); this.mira = new THREE.Mesh(m, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); this.mira.position.y = 0.02; this.mira.renderOrder = 4; this.mira.frustumCulled = false; g.add(this.mira);
  }
  // punto a terra davanti alla pianta: s metri verso il paletto, l di lato (a destra di chi guarda il paletto)
  at(s, l = 0, y = 0) { const D = this.D; return new V(D.x * s - D.z * l, y, D.z * s + D.x * l); }
  put() { this.D = new V(this.d[0], 0, -this.d[1]); this.S.copy(this.at(PAL)); this.pal.position.copy(this.S); this.pal.rotation.set(0, Math.random() * 6, 0); this.pal.quaternion.setFromAxisAngle(new V(0, 1, 0), Math.atan2(this.D.x, this.D.z) + 1.2); this.lati.forEach((o, i) => o.position.copy(this.at(PAL, i ? 1 : -1))); this.g.visible = true; }

  // ---------------------------------------------------------------- comincia, riprova, esci
  async start(id) {
    const P = PROVE.find((q) => q.id === id); if (!P || this.caricando) return; this.list(false); this.close(); this.caricando = true; this.p = P; this.st = 'carica'; const x = this.x;
    this.a = (30 + 120 * Math.random()) * (Math.random() < 0.5 ? -1 : 1); this.d = dirOf(this.a); this.D = new V(this.d[0], 0, -this.d[1]); const H = x.height(P.d), g = P.pende * RD, v = dirOf(this.a + (P.b == null ? 360 * Math.random() : P.b === 90 ? (Math.random() < 0.5 ? 90 : -90) : P.b)), d = this.d;
    // davanti resta un corridoio libero; ox e oz sono metri nel mondo rispetto alla pianta
    const ok = await x.load({ kind: P.k, d: P.d, lean: [v[0] * g, v[1] * g], dir: d, ok: (ox, oz) => { const s = ox * d[0] - oz * d[1], l = Math.abs(ox * d[1] + oz * d[0]); return s < -1.5 || s > H || l > 4.7; } });
    this.caricando = false; if (!ok) { this.p = null; this.st = null; return; }
    Object.assign(this, { t: 0, snap: null, colpi: 0, strette: 0, legata: false, was: {}, endT: 0, hit: 0, crepa: false }); this.put(); document.body.classList.add('prova'); $('#provaB').hidden = false; this.clock(); this.st = 'brief'; this.card('brief');
  }
  go() { if (this.st !== 'brief') return; this.close(); this.st = 'via'; this.t = 0; if (this.free) this.aim(true); }
  // si può ancora prendere la mira? Prima di aver tagliato
  get free() { return this.on && !this.x.tree() && !this.x.rig().cuts.length && !this.x.rig().voids.length; }
  aim(on) { if (on === !!this.mir || on && !this.free) return; this.mir = on; this.x.panels(); document.body.classList.toggle('mira', on); if (!on) this.x.say(Math.abs(this.off(this.dir())) < 2 ? 'Mira presa: adesso la tacca, da questa parte' : 'Adesso la tacca, da questa parte · ATTORNO per tornare alla mira', 5); }
  again() { if (this.p) this.start(this.p.id); }
  // torna al simulatore normale; la pianta resta com'è
  leave() { if (!this.p || this.caricando) return; this.p = null; this.st = null; this.g.visible = false; this.close(); document.body.classList.remove('prova'); $('#provaB').hidden = true; $('#pvTag').hidden = true; this.x.left(); }
  close() { $('#pvCard').hidden = true; this.mir = false; document.body.classList.remove('mira'); }

  // ---------------------------------------------------------------- pannelli
  list(on) {
    const e = $('#pvList'), tot = PROVE.reduce((s, p) => s + stelle(this.rec[p.id] || 0), 0); $('#proveB').innerHTML = 'Scegli una prova' + (tot ? ' · ' + tot + '/' + 3 * PROVE.length + ' ★' : ''); e.hidden = !on; if (!on) return;
    e.innerHTML = '<div class="pvT"><b>Prove</b><button id="pvX" aria-label="Chiudi">✕</button></div><p>Una pianta, un paletto a 15 metri e un voto con i punti delle gare dei boscaioli: 660 al massimo.</p>' + PROVE.map((p, i) => { const r = this.rec[p.id]; return '<button class="pvP" data-p="' + p.id + '"><span><b>' + (i + 1) + '. ' + p.n + '</b>' + (r != null ? segni(stelle(r)) + ' ' + r : segni(0)) + '</span><em>' + p.s + '</em></button>'; }).join('');
    $('#pvX').onclick = () => this.list(false); e.querySelectorAll('.pvP').forEach((b) => b.onclick = () => this.start(b.dataset.p));
  }
  card(k) {
    const e = $('#pvCard'), p = this.p; if (!p) return; const att = !p.no ? 'cunei, stanga, verricello' : ['cunei', 'stanga', 'verricello'].filter((t) => !p.no.includes(t)).join(', ') || 'solo la motosega';
    if (k === 'brief' || k === 'pausa') {
      e.innerHTML = '<div class="pvT"><b>' + p.n + '</b>' + (k === 'pausa' ? '<button id="pvX" aria-label="Chiudi">✕</button>' : '') + '</div><p>' + p.s + '</p><p class="pvC">' + p.c + '</p><p class="pvD">Attrezzi: ' + att + ' · Tempo pieno: ' + mmss(p.t) + ' · Il taglio automatico è spento</p><div class="row"><button id="pvG" class="or">' + (k === 'brief' ? 'Comincia' : 'Ricomincia') + '</button><button id="pvE">Esci</button></div>';
      $('#pvG').onclick = () => k === 'brief' ? this.go() : this.again(); $('#pvE').onclick = () => { this.leave(); this.list(true); }; const X = $('#pvX'); if (X) X.onclick = () => this.close();
    } else if (k === 'fine') {
      const r = this.res, i = PROVE.indexOf(p), n = PROVE[(i + 1) % PROVE.length];
      e.innerHTML = '<div class="pvT"><b>' + (r.ko ? 'Prova fallita' : segni(stelle(r.tot)) + ' ' + r.tot + ' <small>su 660</small>') + '</b><button id="pvX" aria-label="Chiudi">✕</button></div>' + (r.ko ? '<p>' + r.ko + '</p>' : '<table>' + r.righe.map((q) => '<tr' + (q.p < 0 ? ' class="ko"' : q.p < 0.5 * q.m ? ' class="so"' : '') + '><td>' + q.n + '</td><td>' + q.v + '</td><td>' + (q.m ? q.p + '/' + q.m : q.p) + '</td></tr>').join('') + '</table>') + '<p class="pvC">' + r.cons + '</p>' + (r.nuovo ? '<p class="pvD">È il tuo punteggio migliore in questa prova</p>' : '') + '<div class="row"><button id="pvG" class="or">Riprova</button><button id="pvN">' + n.n + ' ›</button></div>';
      $('#pvG').onclick = () => this.again(); $('#pvN').onclick = () => this.start(n.id); $('#pvX').onclick = () => this.leave();
    }
    e.scrollTop = 0; e.hidden = false;
  }
  clock() { const e = $('#provaB b'), t = mmss(this.t); if (e.textContent !== t) e.textContent = t; }

  // ---------------------------------------------------------------- regole
  // attrezzo escluso? il perché, altrimenti null
  forbid(t) { if (t === 'tirfor') t = 'verricello'; return this.p && !this.caricando && this.p.no && this.p.no.includes(t) ? 'In questa prova non si può usare: ' + ({ cunei: 'niente cunei', accetta: 'niente cunei', stanga: 'niente stanga', verricello: 'niente verricello' })[t] : null; }
  // di quanti gradi il verso d è fuori dal paletto: positivo a destra
  off(d) { return wr(-(Math.atan2(-d[0], d[1]) / RD - this.a)); }
  dir() { const v = this.x.notch(); return v ? v.d : this.mir ? dirOf(this.x.psi() / RD) : this.x.dir(); }
  hint() { if (!this.on || this.x.rig().cuts.length) return null; const e = this.off(this.dir()), a = Math.abs(e); return this.mir ? 'Trascina l’immagine e porta la riga sul paletto · piano per la mira fine' : a < 2 ? 'Sei in mira: adesso la tacca, da questa parte' : 'Tocca ATTORNO e porta la riga sul paletto'; }
  // dietro la pianta, all'altezza degli occhi, con un obiettivo lungo verso il paletto
  view() { if (!this.mir) return null; const port = this.x.port(), C = this.at(port ? -7.6 : -6, port ? 1.35 : 1.5, port ? 2.6 : 2.1), c = this.at(8, 0.35, port ? 0.6 : 0.5), q = C.clone().sub(c), l = q.length(); return { c, yaw: Math.atan2(q.x, q.z), pitch: Math.asin(q.y / l), dist: l, lens: port ? 1.75 : 1.5 }; }

  // ---------------------------------------------------------------- misure
  // eventi della caduta (fall.js, da moveTree)
  event(e, k, T) { if (!this.p || this.st !== 'via') return; if (e === 'parte') this.shot(T); else if (e === 'spacco') { this.crepa = true; this.shot(T); } }
  // com'erano tacca, cerniera e gradino quando la pianta è partita
  shot(T) {
    if (this.snap) return; const v = this.x.notch(), h = T.w / 2 * Math.abs(T.slope || 0), cut = T.blind === 'cerniera' || T.blind === 'tacca' || T.t < 1.5e-3;
    this.snap = { t: this.t, v: v && { prof: this.x.rad() - v.t0, apre: this.x.closeOf(v) / RD, h: v.h, off: this.off(v.d) }, cern: cut ? [0, 0] : [Math.max(0, T.t - h), T.t + h], grad: v ? T.hb - v.h : 0, blind: T.blind };
  }
  tick(dt) {
    if (!this.p || this.caricando) return; const x = this.x, T = x.tree(), rig = x.rig();
    if (this.st === 'brief' && rig.cuts.some((c) => c.p > 0.002)) this.go(); if (this.mir && !this.free) this.aim(false); if (this.mir) { const e = this.off(this.dir()), a = Math.abs(e), t = !x.guide() ? 'Porta la riga sul paletto' : a < 0.6 ? 'In mira' : 'La riga è ' + (a < 9.95 ? it(a, 1) : Math.round(a)) + '° troppo a ' + (e > 0 ? 'destra' : 'sinistra'), m = $('#miraT'); if (m.textContent !== t) { m.textContent = t; m.className = a < 1.6 && x.guide() ? 'ok' : ''; } }
    if (this.st === 'via') {
      this.t += dt; this.clock(); if (rig.brake && !rig.brakeM && !this.was.brake) this.colpi++; if (rig.stuck && !this.was.stuck) this.strette++; this.was.brake = rig.brake; this.was.stuck = rig.stuck;
      if (T && T.phase !== 'su' && !this.snap) this.shot(T); if (T && T.lodged) this.legata = true;
      if (T && T.phase === 'fermo' && (!T.lodged || this.forbid('verricello'))) { if ((this.endT += dt) > 1.8) this.finish(T); } else this.endT = 0;
    }
    // riga di mira e paletto
    const su = !T || T.phase === 'su', d = this.dir(), e = this.off(d), m = this.mira; m.visible = su && this.st !== 'fine'; if (m.visible) { m.rotation.y = Math.atan2(d[1], d[0]); m.material.color.set(!x.guide() ? 0xffe9c8 : Math.abs(e) < 1.6 ? 0x4dff6a : Math.abs(e) < 6 ? 0xffd21f : 0xff5a3c); }
    if (T && !su && T.slot) this.clash(T, dt); this.tag(su);
  }
  // la pianta arriva sul paletto: lo butta giù
  clash(T, dt) {
    const o = this.pal; if (this.hit) { this.hit = Math.min(1, this.hit + dt / 0.22); const q = this.q0 || (this.q0 = o.quaternion.clone()); o.quaternion.setFromAxisAngle(new V(this.D.z, 0, -this.D.x), 1.53 * this.hit * this.hit).multiply(q); return; } this.q0 = null;
    const M = x3(this.x.frame()), A = new V(0, 0, T.hb).applyMatrix4(M), B = new V(0, 0, this.x.H()).applyMatrix4(M), s = (p) => p.x * this.D.x + p.z * this.D.z, a = s(A), b = s(B); if (b < PAL) return; const u = (PAL - a) / (b - a), P = A.lerp(B, u), lat = Math.hypot(P.x - this.S.x, P.z - this.S.z);
    if (P.y < 1.5 && lat < this.x.trunkR(u * this.x.H()) + 0.04) { this.hit = 0.01; this.x.crack(); }
  }
  // cartellino sul paletto; se è fuori dall'immagine, una freccia sul bordo
  tag(su) {
    const el = $('#pvTag'), on = this.st !== 'fine' && su && !this.x.busy(); if (el.hidden === on) el.hidden = !on; if (!on) return; const c = this.x.camera(), v = this.S.clone().setY(1.75), q = v.clone().applyMatrix4(c.matrixWorldInverse), W = innerWidth, H = innerHeight; let t = 'paletto';
    const p = this.x.toPx(v), inn = q.z < 0 && p[0] > 34 && p[0] < W - 34; let X, Y; if (inn) { X = Math.min(p[0], W - (this.mir ? 34 : 118)); Y = cl(p[1] - 14, 92, H * 0.62); } else { const r = q.x > 0; X = r ? W - 118 : 46; Y = H * 0.46; t = r ? 'paletto ›' : '‹ paletto'; }
    if (el.textContent !== t) el.textContent = t; const k = X.toFixed(0) + ',' + Y.toFixed(0); if (this.tagK !== k) { this.tagK = k; el.style.transform = 'translate(-50%,-100%) translate(' + X.toFixed(1) + 'px,' + Y.toFixed(1) + 'px)'; }
  }
  // distanza fra il centro del paletto e l'asse del fusto a terra, in orizzontale e ad angolo retto con il fusto; lat positivo a destra
  dev(T) { const M = x3(this.x.frame()), A = new V(0, 0, T.hb).applyMatrix4(M), B = new V(0, 0, this.x.H()).applyMatrix4(M), ux = B.x - A.x, uz = B.z - A.z, l2 = ux * ux + uz * uz, t = cl(((this.S.x - A.x) * ux + (this.S.z - A.z) * uz) / l2, 0, 1), px = A.x + ux * t - this.S.x, pz = A.z + uz * t - this.S.z; return { m: Math.hypot(px, pz), lat: -px * this.D.z + pz * this.D.x, fall: this.off([ux / Math.sqrt(l2), -uz / Math.sqrt(l2)]) }; }
  finish(T) {
    if (this.st === 'fine') return; this.st = 'fine'; this.res = this.vote(T); const r = this.res, b = this.rec[this.p.id]; r.nuovo = !r.ko && r.tot > (b || 0); if (r.nuovo) { this.rec[this.p.id] = r.tot; try { localStorage.setItem(CHIAVE, JSON.stringify(this.rec)); } catch { /* niente memoria */ } } this.x.stop(); this.x.panels(); this.card('fine'); this.list(false);
  }
  vote(T) {
    const p = this.p, s = this.snap, D = p.d, R = [], add = (n, m, q, v) => R.push({ n, m, p: Math.round(q), v }), lim = (v, lo, hi, k, m) => Math.max(0, m - k * Math.max(0, lo - v, v - hi)), v = s && s.v, q = this.dev(T);
    if (this.crepa || T.chair) return { ko: 'Il fusto si è spaccato in verticale: il legno rimasto era ancora spesso e la pianta tirava in avanti.', righe: [], tot: 0, cons: 'Quando pende in avanti entra di punta dietro la cerniera, lascia un lembo dietro e taglialo per ultimo.' };
    if (T.lodged) return { ko: 'La pianta è rimasta impigliata in una vicina e qui il verricello non si può usare.', righe: [], tot: 0, cons: 'Prima di tagliare controlla la mira: davanti al paletto la via è libera, di fianco no.' };
    const cm = Math.round(q.m * 100), lato = q.lat > 0 ? 'a destra' : 'a sinistra'; add('Precisione', 400, Math.max(0, 400 - cm), cm < 4 ? 'paletto centrato' : metri(q.m) + ' ' + lato);
    const pr = v ? v.prof * 100 : 0; add('Tacca, profondità', 20, v ? lim(pr, 0.19 * D, 0.37 * D, 5, 20) : 0, v ? it(pr, 1) + ' cm' : 'non c’è'); add('Tacca, apertura', 60, v ? lim(v.apre, 45, 95, 10, 60) : 0, v ? Math.round(v.apre) + '°' : '–');
    const lo = 0.76 * D, hi = 1.06 * D, c = s ? s.cern.map((t) => t * 1000) : [0, 0], cp = Math.min(...c.map((t) => t < 10 * D / 33 ? 0 : lim(t, lo, hi, 4, 60))); add('Cerniera', 60, cp, c[1] < 2 ? 'tagliata tutta' : c[1] - c[0] < 2 ? it(c[1] / 10, 1) + ' cm' : it(c[0] / 10, 1) + '–' + it(c[1] / 10, 1) + ' cm');
    const gr = s ? s.grad * 1000 : 0; add('Gradino', 60, v && !s.blind ? lim(gr, 20, 35, 5, 60) : 0, v && !s.blind ? it(gr / 10, 1) + ' cm' : '–'); const t = s ? s.t : this.t; add('Tempo', 60, Math.max(0, 60 - Math.max(0, t - p.t)), mmss(t));
    if (this.colpi) add('Contraccolpo', 0, -20 * this.colpi, this.colpi > 1 ? this.colpi + ' volte' : 'una volta'); if (this.strette) add('Barra stretta', 0, -20 * this.strette, this.strette > 1 ? this.strette + ' volte' : 'una volta'); if (this.legata) add('Impigliata', 0, -100, 'poi liberata'); const via = this.x.broken(); if (via) add('Vicine sradicate', 0, -50 * via, String(via)); if (this.x.danger()) add('Verricello', 0, -50, 'dentro la zona di caduta');
    return { righe: R, tot: Math.max(0, R.reduce((a, r) => a + r.p, 0)), cons: this.tip(R, q, s, D) };
  }
  // un consiglio solo: sulla cosa che è costata di più
  tip(R, q, s, D) {
    const w = R.map((r) => [r.m ? r.m - r.p : -r.p, r.n]).sort((a, b) => b[0] - a[0])[0]; if (w[0] < 25) return 'Ottimo lavoro: poco da migliorare.'; const v = s && s.v, a = v ? v.off : 0, f = q.fall - a;
    if (w[1] === 'Precisione') return !v ? 'Senza tacca la pianta va dove pende: la tacca decide la direzione.' : s.blind ? 'Hai tagliato anche la cerniera: senza quella niente guida la pianta.' : Math.abs(a) > Math.abs(f) ? 'La tacca guardava ' + it(Math.abs(a), 1) + '° ' + (a > 0 ? 'a destra' : 'a sinistra') + ' del paletto: prendi la mira con ATTORNO, ogni grado vale 26 cm.' : 'La tacca era giusta, ma cadendo è scappata di ' + it(Math.abs(f), 1) + '° ' + (f > 0 ? 'a destra' : 'a sinistra') + ': lascia la cerniera intera e più spessa dalla parte opposta.';
    if (w[1] === 'Cerniera') { const c = s.cern; return c[1] < 0.002 ? 'Fermati prima: la cerniera va lasciata, circa un decimo del diametro.' : c[1] - c[0] > 0.012 ? 'La cerniera era storta: da una parte ' + it(c[0] * 100, 1) + ' cm, dall’altra ' + it(c[1] * 100, 1) + '. Tieni la barra parallela al fondo della tacca.' : 'Cerniera ' + (c[1] > 0.00106 * 10 * D ? 'troppo spessa' : 'troppo sottile') + ': con ' + D + ' cm di diametro va fra ' + it(0.076 * D, 1) + ' e ' + it(0.106 * D, 1) + ' cm.'; }
    return { 'Gradino': 'Dietro taglia da 2 a 3,5 cm più in alto del fondo della tacca.', 'Tempo': 'Hai superato il tempo: con la pratica i tagli vengono da soli.', 'Tacca, apertura': 'Tacca troppo chiusa: aprila almeno a 45°, altrimenti la cerniera si strappa a metà caduta.', 'Tacca, profondità': 'La tacca va profonda fra 1/5 e 1/3 del diametro.', 'Contraccolpo': 'Tieni il quarto superiore del puntale lontano dal legno.', 'Barra stretta': 'Metti un cuneo prima che la pianta si sieda sul taglio.', 'Impigliata': 'Fuori mira le vicine la fermano: la via libera è solo verso il paletto.', 'Vicine sradicate': 'Fuori mira la pianta butta giù le vicine: la via libera è solo verso il paletto.', 'Verricello': 'Verricello e carrucola vanno fuori da dove arriva la cima.' }[w[1]] || '';
  }
}
const x3 = (m) => m.clone();
