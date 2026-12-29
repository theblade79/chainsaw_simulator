// Prova di caduta: dove andrebbe a finire la pianta tagliata nel verso d, con la stessa fisica della caduta vera (fall.js, urti.js) e la
// cerniera giusta. Serve a dire da che LATO la via è libera e verso dove tirare col verricello. Il conto pesa (circa 400 passi, un decimo di
// secondo su un computer, mezzo su un telefono): di solito lo fa un altro filo (prova-worker.js), così l'immagine non rallenta.
// m, solo numeri: o {kind, r, H, c0} e seme della pianta; d verso; lean pendenza; hb quota del taglio; t {h, t0, close, kerf, stop, spess, largo};
// sp legno; near [{ x, y, o, seme, lean, sp, persi: rami già persi }]; logs fusti a terra; tirata: da una fune, oltre l'equilibrio
import { TreeFall } from './fall.js';
import { Urti, neighbour } from './urti.js';
import { trunkAt, crownAt, treeParts } from './forma.js';

const memo = new Map();
// rami di una pianta: sempre gli stessi per la stessa pianta
function rami(o, seme) { const k = [o.kind, o.r, o.H, seme].join(); let P = memo.get(k); if (!P) { if (memo.size > 60) memo.clear(); P = { branches: treeParts(o, seme).branches }; memo.set(k, P); } return P; }

export class Prova {
  constructor(m) {
    const o = m.o, d = m.d, l = m.lean, T = this.T = new TreeFall({ r: o.r, H: o.H, hb: m.hb, h: m.t.h, kind: o.kind, sp: m.sp, rAt: (h) => trunkAt(o, h), crown: (h) => crownAt(o, h), cutK: 0, kerf: m.t.kerf, stop: m.t.stop,
      lean: l[0] * d[0] + l[1] * d[1], side: -l[0] * d[1] + l[1] * d[0], t0: m.t.t0, close: m.t.close });
    Object.assign(T, { d: d.slice(), org: [0, 0], roll: { x: 0, y: 0, z: 0, w: 1, set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; } } }); T.hinge(m.t.spess, m.t.largo);
    const near = m.near.map((n) => { const N = neighbour({ x: n.x, y: n.y }, n.o, rami(n.o, n.seme), n.lean, n.sp); if (n.persi) for (const b of N.br) if (n.persi.includes(b.i)) b.broken = true; return N; });
    T.urti = new Urti(T, near, { P: rami(o, m.seme), o, lean: l }, m.logs); this.esito = null;
    // tirata: la fune la porta oltre l'equilibrio, finché il suo peso piega da solo la cerniera, anche se pende dall'altra parte
    T.th = 0.06; if (m.tirata) while (T.load(T.th) < 1.1 * T.Mp && T.th < 0.4) T.th += 0.01; T.go(); T.om = 0.02;
  }
  // un passo. Vero quando è finita: esito { down: a terra, up: ha sradicato una vicina, broke: rami spezzati, hd: quale vicina la regge }
  step() {
    const T = this.T, U = T.urti; T.step(1 / 60); T.events.length = U.events.length = 0;
    const down = T.th > 1.2, stuck = T.phase === 'fermo' || T.time > 14 || (T.om <= 0 && T.time > 3 && !(U.grip > 0)); if (!down && !stuck) return false;
    const h = U.holder; this.esito = { down, up: U.near.some((N) => N.phase !== 'su'), broke: U.broke || 0, hd: h ? U.near.indexOf(h) : -1 }; return true;
  }
}
