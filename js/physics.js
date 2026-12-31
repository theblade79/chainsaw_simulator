// Fisica in unità SI (m, s, kg, N). La scena 3D usa unità grafiche: 1 m = PER_M unità
// (lo stesso rapporto di prima: il tronco da 30 cm era largo 1,458 unità).
export var PER_M = 1;
export var GRAV = 9.81;
// La motosega in uso (schede in motosega.js; la cambia setSaw, più sotto). Unità SI:
// pMax, nP, TP: potenza massima, giri e coppia a cui la dà; nTq, Tpk: coppia massima; nIdle, nMax: minimo e massimo a vuoto (con barra e catena);
// nEngage: giri a cui la frizione innesta; pitch, teeth, noseTeeth, links, gauge: passo della catena, denti di pignone e puntale, maglie, spessore
// della maglia motrice; kerf: larghezza del solco (stima, le schede non la riportano); bar: spessore della barra; dOL, dMax: spessore del truciolo (mm):
// oltre 0,5 mm lavora il limitatore di profondità, regolato a dMax (0,65 mm per la 3/8", 0,80 per la .404"); Je, Jc: inerzie di albero con volano e di
// catena con tamburo (kg m²); Kcl: frizione centrifuga, coppia trasmissibile = Kcl·(ω² − ω_innesto²); forza sulla catena = F0 + kCH·forza di taglio:
// attriti di barra e catena (Otto e Parmigiani 2015); fr: attrito del motore rispetto a un 70 cm³; nAuto: giri a cui chi taglia tiene il motore a orecchio (taglio
// automatico); nMan: lo stesso quando si preme a fondo col dito o col joystick, appena sopra la potenza massima: il motore si sente sotto sforzo ma non cala
// zE, cE, kF, tira: catena consumata (filo.js). Spinta e attrito in più per metro di barra nel legno (N/m), resistenza del truciolo, quanto tira da un lato
// zT: spinta in più perché una catena che tira da un lato striscia contro la parete del solco, sempre di più scendendo (stima)
export var SAW = { dOL: 0.5, kCH: 1.11, zE: 0, cE: 0, kF: 1, tira: 0, zT: 0 };
// Curva di coppia a pieno gas: parabola larga fino alla coppia massima, poi scende sempre più ripida fino al punto di massima potenza (dove la coppia cala
// quasi quanto crescono i giri) e un po' oltre. Al massimo a vuoto (misurato con barra e catena) resta proprio la coppia che serve a trascinare la catena in
// aria, F0·rs: lì la miscela del getto del massimo diventa grassa e il motore salta degli scoppi. La forma è quella della prova DLG 4612 della Stihl 044
let CV = null;
function curve() {
  const s0 = -0.85 * SAW.TP / SAW.nP, n1 = SAW.nP * 1.13, T1 = SAW.TP + s0 * (n1 - SAW.nP), T2 = SAW.F0 * SAW.rs;
  CV = { s0, n1, T1, T2, s1: 2 * (T2 - T1) / (SAW.nMax - n1) };
}
const herm = (t, D, a, sa, b, sb) => { const t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * D * sa + (3 * t2 - 2 * t3) * b + (t3 - t2) * D * sb; };
export function torque(n) {
  const { nTq, Tpk, nP, TP, nMax } = SAW, { s0, n1, T1, T2, s1 } = CV;
  if (n <= nTq) { const x = 1 - n / nTq; return Tpk * (1 - 0.41 * x * x); }
  if (n <= nP) return herm((n - nTq) / (nP - nTq), nP - nTq, Tpk, 0, TP, s0);
  if (n <= n1) return TP + s0 * (n - nP);
  if (n <= nMax) return herm((n - n1) / (nMax - n1), nMax - n1, T1, s0, T2, s1);
  return Math.max(0, T2 + s1 * (n - nMax));
}
// Legni allo stato fresco, con corteccia.
// k: resistenza specifica di taglio con catena (Pa): abete rosso 16-24, quercia 39-40, faggio 45-55 MPa (PMC4706016).
//    Per l'abete uso i valori dell'abete rosso: abete bianco e rosso hanno proprietà quasi uguali.
// rho12: densità al 12% di umidità; rho: densità fresca (faggio 945 e quercia 977 kg/m³, Forests 15/150;
//    abete rosso fresco ~800 kg/m³); E: modulo elastico del legno fresco (stime: abete 9,0 GPa, faggio 9,9 GPa,
//    quercia 9,0 GPa); mor: resistenza a flessione del legno fresco (abete 43-59 MPa,
//    faggio 62,9, quercia 61,6 MPa).
//    Specie aggiunte: densità secca europea (TRADA 2015); densità fresca da misure per pino (Actapol 15/7: 800-860),
//    frassino e platano (parenti americani: 850 e 1010), stimata per castagno e ciliegio dalla densità basica IPCC e da
//    un'umidità del 100% e 80%. E, mor e sc del legno verde: valori della Wood Handbook per i parenti americani più
//    vicini (pino rosso, castagno americano, frassino bianco, ciliegio nero, platano occidentale), riportati senza aver
//    potuto riaprire la tabella. k: stimata fra i valori misurati di abete, faggio e quercia secondo la densità.
// sc: resistenza a compressione del legno verde lungo le fibre (Pa); gp: energia per far correre una fessura lungo le
//    fibre (J/m²) nel piano più debole (TL): pino 187, frassino 407, ciliegio 352, quercia 488 misurate sul legno verde
//    (Özden, Ennos, Cameron 2017); abete, faggio, castagno e platano stimate
//    Betulla, larice, acero di monte, robinia. Densità fresca: betulla 936 misurata (360 campioni, Tomczak e altri, Silva Fennica 55/3, 2021), acero fra i 970 di
//    Wagenführ e i 1080 di Sedlar e altri 2021 (densità secca e resistenze da lì), larice e robinia dalle schede Teknos (750-900 e 800-950). Verdi E, mor, sc: Wood
//    Handbook, robinia proprio lei, larice occidentale per il larice, betulle gialla e da carta alla densità di quella bianca (512 kg/m³ basica, Heräjärvi), acero dai
//    valori secchi ridotti come nell'acero rosso. gp: larice 361 misurato (Özden 2017), gli altri stimati dalla densità (robinia: quella della quercia, più densa di un quinto; misure non trovate); k stimata dalla densità
// nodo: quante volte più forza vuole la catena dentro un nodo. Misurato sul legno verde segato di traverso alla fibra: abete circa 4 volte
//    (Can. J. For. Res. 1, 1971, x71-006), perché il ramo è 2,4 volte più denso (Caceres 2018) e lì il dente taglia le fibre di testa. Le altre specie
//    sono stimate togliendo la parte dovuta alla densità: nel pino il nodo è ~2 volte più denso, nelle latifoglie ~1,25
export var species = [
  { name: 'abete', k: 19.9e6, rho12: 455, rho: 800, E: 9.0e9, mor: 51e6, sc: 17e6, gp: 230, nodo: 4 },
  { name: 'faggio', k: 49.9e6, rho12: 715, rho: 945, E: 9.9e9, mor: 62.9e6, sc: 25e6, gp: 400, nodo: 1.9 },
  { name: 'quercia', k: 39.9e6, rho12: 700, rho: 977, E: 9.0e9, mor: 61.6e6, sc: 25e6, gp: 488, nodo: 1.9 },
  { name: 'pino', k: 24e6, rho12: 510, rho: 830, E: 8.8e9, mor: 40e6, sc: 18.8e6, gp: 187, nodo: 3.3 },
  { name: 'castagno', k: 29e6, rho12: 560, rho: 960, E: 7.0e9, mor: 42e6, sc: 18e6, gp: 300, nodo: 1.9 },
  { name: 'frassino', k: 42e6, rho12: 710, rho: 850, E: 9.9e9, mor: 66e6, sc: 27.5e6, gp: 407, nodo: 1.9 },
  { name: 'ciliegio', k: 36e6, rho12: 630, rho: 880, E: 9.0e9, mor: 55e6, sc: 24.4e6, gp: 352, nodo: 1.9 },
  { name: 'platano', k: 40e6, rho12: 620, rho: 1000, E: 7.3e9, mor: 45e6, sc: 20.1e6, gp: 400, nodo: 1.9 },
  { name: 'betulla', k: 38e6, rho12: 640, rho: 936, E: 9.1e9, mor: 50e6, sc: 19.5e6, gp: 380, nodo: 1.9 },
  { name: 'larice', k: 30e6, rho12: 600, rho: 850, E: 10.1e9, mor: 53e6, sc: 25.9e6, gp: 361, nodo: 3 },
  { name: 'acero', k: 37e6, rho12: 630, rho: 1020, E: 7.7e9, mor: 53e6, sc: 23.5e6, gp: 380, nodo: 1.9 },
  { name: 'robinia', k: 52e6, rho12: 750, rho: 910, E: 12.8e9, mor: 95e6, sc: 46.9e6, gp: 640, nodo: 1.9 }
];
// Forze di taglio e spinta in funzione dello spessore del truciolo d (Otto e Parmigiani, BioResources 2015):
// entrambe crescono in proporzione a d, con pendenze che salgono con la densità; oltre d = 0,5 mm il limitatore
// appoggia sul legno e la spinta in più rende meno truciolo. Per metro di catena a contatto la forza di taglio è
// Fc = c1·d con c1 = k·solco/(distanza fra due denti dallo stesso lato) e la spinta Fz = a·Fc.
// d (mm) è l'avanzamento del legno verso la catena fra il passaggio di due denti: d = 1000·vn·s/v, con vn la
// velocità con cui quel tratto di barra entra nel legno (normale al bordo) e v la velocità della catena.
// Taratura sul lavoro vero: le forze di laboratorio valgono per catena nuova e avanzamento costante; nei tagli di
// depezzatura misurati in bosco (abete rosso, motoseghe professionali) si tagliano 73-82 cm²/s. Chi taglia di mestiere
// carica il motore fino alla zona di massima potenza: nelle registrazioni di tagli veri (Stihl MS 260 di BigSoundBank,
// altre Stihl su Freesound) il motore gira a 8.500-10.500 giri. Con la curva di coppia della DLG questi giri vogliono
// una forza di taglio di 140-160 N (spinta ~80-90 N nell'abete); perché lì si taglino ~78 cm²/s servono forze di
// taglio 2,5 volte quelle di laboratorio: catena in uso, non appena affilata.
SAW.wear = 2.5;
SAW.kSlope = 0.9;
for (const sp of species) {
  const dr = Math.min(695, Math.max(500, sp.rho12)) - 544.8;   // solo dentro l'intervallo misurato (500-695 kg/m³)
  const cC = 238.61 + 0.3 * dr, cF = 131.68 + 0.37 * dr;
  sp.a = cF / cC;
  sp.a2 = (cF + 98.63) / cC;
  sp.r2 = (cC + 41.02) / cC;
  // quanto cresce la trazione sul puntale quando la barra scatta in su e il truciolo si ispessisce di colpo. L'usura del
  // tagliente è soprattutto attrito dello spigolo: alza la forza di base, non la crescita. Taratura (non misura) sugli
  // stessi casi tipici in tutti i legni: tuffo fatto bene senza contraccolpo, quarto superiore spinto a fondo sì
  sp.slope = SAW.kSlope * Math.min(1, species[0].k / sp.k);
}
// spinta e forza di taglio per metro di contatto (N/m) per lo spessore di truciolo d (mm)
// Con lo spigolo consumato serve in più zE solo per entrare: sotto quella spinta i denti strisciano (d quasi zero) e fanno attrito in proporzione
export function cutLaw(sp, d) {
  const c = sp.c1 * SAW.kF, e = Math.min(1, d / 1e-3);
  const z = SAW.zE + SAW.zT, k = SAW.cE + 0.5 * SAW.zT;
  if (d <= SAW.dOL) return { fz: c * sp.a * d + z * e, fc: c * d + k * e };
  return { fz: c * (sp.a * SAW.dOL + sp.a2 * (d - SAW.dOL)) + z, fc: c * (SAW.dOL + sp.r2 * (d - SAW.dOL)) + k };
}
// spinta totale per una lunghezza di contatto L con un solo spessore di truciolo (prove e taglio automatico)
export function cutForces(sp, Fz, L) {
  if (Fz <= 0 || L <= 0) return { d: 0, Fc: 0 };
  const c = sp.c1 * SAW.kF, FOL = c * sp.a * SAW.dOL * L, F = Math.max(0, Fz - (SAW.zE + SAW.zT) * L);
  let d = F <= FOL ? F / (c * sp.a * L) : SAW.dOL + (F - FOL) / (c * sp.a2 * L);
  d = Math.min(d, SAW.dMax);
  return { d, Fc: cutLaw(sp, d).fc * L };
}
export var clamp = (v, l2, h2) => Math.max(l2, Math.min(v, h2));
// Sul puntale il limitatore di profondità non protegge: lungo la curva il dente sporge oltre il suo limitatore di
// dMax + l²/2R (l ≈ 8 mm fra limitatore e tagliente, R fino allo spigolo dei denti, ~39 mm su una 3/8") ≈ 1,5 mm. Un dente
// del quarto superiore che deve prendere più di così si pianta nel legno: la catena si aggancia (stime geometriche): SAW.dNose, in setSaw
// Senza il limitatore che appoggia, il dente con il suo angolo di attacco si tira dentro il legno (come una catena
// "aggressiva"): sul quarto superiore del puntale la spinta diventa una leggera trazione verso il legno, stimata al 20%
// della forza di taglio. Con la reazione della catena (in su e indietro) rende instabile il contatto: più il puntale
// sale, più il dente morde, finché si pianta.
SAW.aNose = -0.2;
// Operatore. Le mani tengono la motosega dove vogliono portarla (rigidezza della presa 5 kN/m e 800 N m/rad, al
// massimo 120 N); la leva sposta quel punto fino a 0,35 m/s e intanto spinge nella sua direzione, a leva tutta spostata
// con 120 N (una spinta decisa: con tutta la barra nel legno il motore si siede già oltre ~90 N). Inclinazione: fino
// a 40 N m verso l'angolo voluto. Stime.
// Altezza, posizione lungo il tronco e inclinazione, con la barra fuori dal legno: m/s e rad/s. Prima (0,4 e 1,5) arrivavano
// ben dopo il dito
const Zv = 1.15, Za = 5, PHIv = 2.2, PHIa = 12;
// un passo verso b partendo da a con velocità v: [posizione, velocità]
function verso(a, b, v, vm, acc, dt) {
  const e = b - a, w = Math.sign(e) * Math.min(vm, 14 * Math.abs(e), Math.sqrt(1.6 * acc * Math.abs(e))); v += clamp(w - v, -acc * dt, acc * dt);
  return (Math.abs(e) < 2e-3 && Math.abs(v) < 0.06) || (v * e > 0 && Math.abs(v * dt) >= Math.abs(e)) ? [b, 0] : [a + v * dt, v];
}
// Corpo della motosega di fianco al fusto (barra tutta oltre la pianta): tornando di lato sbatterebbe contro il legno.
// Come farebbe chi taglia, prima si scosta e si tira indietro la motosega finché il corpo è libero, poi si torna di lato con la barra
export function clearBody(rig, u) {
  const f = -rig.x * Math.cos(rig.a) + (LOG.cy - rig.y) * Math.sin(rig.a), beside = LOG.vertical && f < rig.r && f > -rig.r - 0.45;
  if (!u.jy || !rig.cl && !(rig.bodyT > 0)) { rig.cl = false; return u; }
  rig.cl = beside;
  if (rig.cl) { u.jy = rig.contactBody ? -0.6 * Math.sign(u.jy) : 0; u.jx = -0.7; }
  else if (rig.bodyT > 0 && Math.abs(u.jx) < 0.1) u.jx = -0.4;
  return u;
}
export var OP = { Fmax: 120, Vmax: 0.5, Tmax: 40, kh: 5000, kr: 800, Tlev: 30, Lr: 0.1 };
// Massa che si muove: motosega con barra e catena (~8 kg) più gli avambracci (~2 kg); inerzia attorno ai ramponi
// 0,5 kg m². Le braccia smorzano: 300 N s/m e 28 N m s/rad (circa 0,7 dello smorzamento critico con quella presa).
// Stime. Con la massa la motosega accelera e frena in modo continuo: niente salti quando tocca o lascia il legno.
OP.M = 10;
// Col dito: la motosega va verso il punto del dito; se il legno la frena, la distanza L fra dito e motosega è la spinta,
// che cresce dolcemente e si satura: 120 N·tanh(L/12 cm) (5 cm = 47 N, 10 cm = 82 N, 20 cm = 112 N).
OP.Lf = 0.12;
// In aria, senza legno che la trattenga, le mani portano la motosega dietro al dito con la presa piena (5 kN/m, fino a
// 400 N): la segue a pochi centesimi di secondo.
OP.Fair = 400;
OP.Fhold = 150;
// Quando taglia la parte di sopra della barra la catena spinge la motosega verso chi taglia. Ci si mette dietro col corpo
// (fino a 220 N, stima) e si preme solo quanto basta perché quella spinta resti sotto i tre quarti di quanto si tiene
OP.Fbody = 220;
OP.Tbore = 70; // coppia con cui due mani tengono l'inclinazione mentre la punta entra (N m)
OP.I = 0.5;
OP.ch = 300;
OP.cr = 28;
// Motosega portata in aria col joystick (u.live): le mani inseguono la velocità voluta con una forza limitata, quindi parte
// e si ferma con la sua inerzia. A fondo ~1,2 m/s di lato, 1,35 in giù e 1,1 in su, dove si deve anche vincere il peso
// (~80 N): forza netta 200 N, 140 in su, 220 per frenare. Rotazione dei polsi fino a 2,1 rad/s con 14 N m. Vicino al legno
// chi taglia rallenta da sé, fino a 0,45 m/s all'appoggio, quanto riesce a frenare in quello spazio (stime).
export var EAR = { kp: 0.9, ki: 1.2, m0: 0.6, min: 0.1, giu: 9, su: 4 };
OP.live = { side: 1.2, down: 1.35, up: 1.1, F: 200, Fup: 140, Fstop: 220, kv: 260, near: 0.45, dec: 9, T: 14, kw: 160, cw: 9, dip: 1 };
// Presa diretta (u.trk): le dita tengono la motosega e le mani la portano esattamente lì. Il ritardo non è peso: una motosega in
// mano va dove va la mano. Il peso si vede dalla punta, che nelle partenze e nelle fermate resta indietro e poi si assesta (sag),
// e dal contatto, che ferma di colpo. a: accelerazione massima (m/s²); k: richiamo verso il bersaglio (1/s); v: velocità massima;
// (45 m/s² e 2,4 m/s: ~450 N, il massimo che due braccia danno a 8 kg; un dito che si muove da solo resta sempre sotto, uno scatto secco no.
// Prima erano 220 e 5: la motosega partiva a 22 g e si tirava dietro chi la tiene); u.bra: non corre più di chi la porta.
// near, dec: velocità massima all'appoggio sul legno e frenata per arrivarci (agisce solo negli ultimi millimetri); aa, ka, w: lo
// stesso per la rotazione (rad); sagW, sagZ: assestamento della punta (~2,4 Hz, metà dello smorzamento critico); sagC: quanto
// resta indietro (stima: ~2° a 10 m/s²), al massimo sagMax
// vincoli delle braccia sulla velocità della motosega: x vx + y vy + z vz + m w <= c (z: lungo il tronco, o in altezza). Si corregge il meno
// possibile, spostamento e rotazione insieme (0,35 m: distanza fra le mani)
function arms(B, wx, wy, wT, vz) {
  for (let it = 0; it < 4; it++) for (const b of B) { const q = b.x * wx + b.y * wy + b.m * wT + b.z * vz - b.c, r = b.m / 0.1225, n = b.x * b.x + b.y * b.y + r * b.m; if (q > 0 && n > 0.05) { const k = q / Math.max(n, 0.25); wx -= k * b.x; wy -= k * b.y; wT -= k * r; } }
  return [wx, wy, wT];
}
// quanto in fretta si può andare lungo z, in su o in giù
function armsZ(B, d, vm) { const s = Math.sign(d); if (B) for (const b of B) if (b.z * s > 0.08) vm = Math.min(vm, Math.max(0, b.c) / Math.abs(b.z)); return vm; }
OP.trk = { a: 45, k: 75, v: 2.4, near: 1.1, dec: 34, aa: 120, ka: 60, w: 4.5, sagW: 15, sagZ: 0.5, sagC: 0.05, sagMax: 0.07 };
// Baricentro (SAW.com, nel sistema della barra, dai ramponi): corpo motore dietro i ramponi e sopra l'asse della barra (cilindro e
// albero motore), barra e catena a metà del tratto sporgente (stima). Una spinta o una coppia fanno girare la motosega attorno al
// baricentro, non attorno ai ramponi: i ramponi fanno da perno solo se premono su qualcosa.
// Ramponi sulla corteccia: denti d'acciaio rivolti in avanti e in basso. Fanno presa (attrito ~0,7) contro gli
// spostamenti che li trascinano verso l'alto e in avanti, cioè quando la catena tira la motosega verso il tronco o la
// motosega gira attorno a loro; scivolano molto più facilmente (~0,15) quando le mani li fanno scendere lungo la
// corteccia; di quell'attrito metà la compensa chi taglia premendo di più, quindi 0,07 (stime).
SAW.muSpikes = 0.7;
SAW.muSpikesDown = 0.07;
SAW.muBody = 0.3;
// SAW.hull: contorno del corpo macchina nel piano della barra (x dai ramponi, y dalla linea di taglio), dalla scansione
// Pizzicamento: attrito acciaio-legno (con olio di catena) 0,4; forza con cui l'operatore riesce a tirar fuori la
// barra 250 N; gioco fra denti e pareti del solco 0,3 mm (rugosità); stime.
// Contraccolpo: la motosega ruota attorno all'impugnatura posteriore. Inerzia di motosega e avambracci 0,9 kg m²;
// braccia: rigidezza 600 N m/rad (presa salda, ~7 kN/m sull'impugnatura anteriore a 30 cm da quella posteriore) e
// smorzamento 150 N m s/rad (braccia tese, ~1.700 N s/m sull'impugnatura anteriore) (stime). Trazione sul puntale e
// smorzamento sono tarati insieme sui casi tipici: il tuffo fatto bene (si entra col basso del puntale e poi si raddrizza),
// il tuffo dritto con spinta leggera o normale e quello a mezzo gas non danno contraccolpo; il tuffo dritto spinto a fondo
// e quello che raddrizza troppo presto con spinta decisa sì. Freno catena a inerzia: scatta oltre 300 rad/s² se la barra ha già preso velocità
// (2,5 rad/s: i sobbalzi di un grado o due non lo fanno scattare) o quando la mano sinistra urta la protezione (oltre ~20°), il nastro stringe dopo ~20 ms e ferma la catena in 0,12 s (stime).
export var PINCH = { mu: 0.4, pull: 250, gap: 3e-4 };
export var KICK = { I: 0.9, k: 600, c: 150, brakeAcc: 300, brakeW: 2.5, brakeAng: 0.35, stop: 0.12 };
export var KH = 4e-3; // mezzo solco
// Scene. Cavalletto: tronco di 1,6 m su due cavalletti a X; il baricentro sta fra i due appoggi.
// A terra: tronco di 3 m appoggiato su due tronchetti (diametro 16 cm) a 30 cm dalle estremità: tagliando fra gli
// appoggi il peso chiude il taglio in alto e pizzica barra e catena.
// keep: distanza minima del piano di taglio dagli appoggi (la barra taglierebbe il cavalletto o il tronchetto)
export var SCENES = {
  // tronco di 2,4 m: con il baricentro fra i due appoggi può scorrere in avanti dopo ognuno dei primi pezzi
  cavalletto: { start: -1.85, end: 0.55, supports: [-0.7, -0.15], keep: 0.075 },
  // Pianta in piedi: il "tronco" della fisica è la base del fusto, da 10 cm sotto terra a 1,6 m; l'asse è verticale e il
  // piano di taglio orizzontale (y del piano = di lato rispetto a chi taglia). Nessun appoggio: il peso grava sull'asse
  pianta: { start: -0.1, end: 1.6, supports: [], keep: 0, vertical: true },
  terra: { start: -1.5, end: 1.5, supports: [-1.2, 1.2], keep: 0.11, sleeper: 0.16 },
  // fusto abbattuto da fare a pezzi: misure e appoggi li mette main.js (startPz). rAt(z): raggio (il fusto si assottiglia),
  // lying(z): lì il fusto poggia per tutta la lunghezza e non si flette. dig: la catena affonda al massimo di 2 cm nel terreno
  pezzi: { start: -10, end: 0.35, supports: [], keep: 0, dig: 0.02 }
};
// lato: da che parte del tronco coricato sta chi taglia. 1: dalle x negative del mondo, con la barra verso le positive; -1: dall'altra. Il legno (piani di
// taglio, profilo, nodi) resta nelle coordinate del mondo; la motosega ha le sue, con x sempre da chi taglia verso il tronco: x del mondo = lato · x
export var LOG = { scene: 'cavalletto', cy: 0.9, lato: 1, ...SCENES.cavalletto };
export function setScene(name) {
  Object.assign(LOG, { vertical: false, rAt: null, lying: null, dig: 0 }, SCENES[name], { scene: name, psi: 0, lato: 1 });
}

// ---------------------------------------------------------------- barra: inviluppo dei denti nel sistema della motosega
// x dai ramponi verso la punta, y dalla linea di taglio in su. La catena corre sui binari della barra, che sono un po' curvi (vedi
// percorso in motosega.js), gira attorno al puntale e torna sotto verso il motore; i denti sporgono di CH_OUT oltre i ribattini.
// SAMPLES: tratti di catena (centro, normale verso il legno, direzione della catena, lunghezza, tipo: 0 sopra, 1 puntale, 2 sotto); POLY: inviluppo.
export var SAMPLES = [], POLY = [];
function setBar(P, Y0, out) {
  SAMPLES.length = POLY.length = 0;
  const { h, xt, tt, xN, RN } = P, e = 1e-4, R2 = RN + out, on = (x) => { const k = (h(x + e) - h(x - e)) / (2 * e), q = 1 / Math.hypot(1, k); return [x - k * q * out, h(x) + q * out, -k * q, q]; };
  Object.assign(SAW, { axis: 0, noseX: xN, noseY: Y0, noseR: R2, barH: 2 * Y0, chOut: out });
  // punto del binario (ribattini) da cui la catena taglia: 1,5 cm dietro il piano dei ramponi, perché il carter in basso è un po' arretrato e il
  // legno arriva fin lì. Partendo da x = 0 restava una strisciolina dalla parte di chi taglia
  let x0 = -0.015; for (let i = 0; i < 20; i++) x0 -= on(x0)[0] + 0.015;
  const n = Math.max(1, Math.round((xt - x0) / 0.004)), top = [], bot = [];
  for (let i = 0; i < n; i++) { const [x, y, nx, ny] = on(x0 + (xt - x0) * (i + 0.5) / n), w = (xt - x0) / n; top.push({ x, y: Y0 + y, tx: ny, ty: -nx, nx, ny, w, kind: 0, up: false }); bot.push({ x, y: Y0 - y, tx: -ny, ty: -nx, nx, ny: -ny, w, kind: 2, up: false }); }
  const nose = [], span = Math.PI - 2 * tt, na = Math.max(8, Math.round(R2 * span / 0.004));
  for (let i = 0; i < na; i++) { const t = Math.PI / 2 - tt - span * (i + 0.5) / na; nose.push({ x: xN + R2 * Math.cos(t), y: Y0 + R2 * Math.sin(t), tx: Math.sin(t), ty: -Math.cos(t), nx: Math.cos(t), ny: Math.sin(t), w: R2 * span / na, kind: 1, up: t > 20 * Math.PI / 180 && t < Math.PI / 2 }); }
  SAMPLES.push(...top, ...nose, ...bot.reverse());
  const q = Math.max(3, Math.round((xt - x0) / 0.05)), rail = []; for (let i = 0; i <= q; i++) { const p = on(x0 + (xt - x0) * i / q); rail.push([p[0], p[1]]); }
  for (const [x, y] of rail) POLY.push([x, Y0 + y]);
  for (let i = 1; i < 24; i++) { const t = Math.PI / 2 - tt - span * i / 24; POLY.push([xN + R2 * Math.cos(t), Y0 + R2 * Math.sin(t)]); }
  for (const [x, y] of rail.reverse()) POLY.push([x, Y0 - y]);
}
// Cambia motosega: m scheda, d misure della scansione, P percorso della catena. Va fatto prima di creare una new Saw
const OP0 = { Fmax: 120, Fhold: 150, Fbody: 220, Fair: 400 }, LIVE0 = { F: 200, Fup: 140, Fstop: 220, T: 14, dip: 1 };
export function setSaw(m, d, P) {
  Object.assign(SAW, m.fis, { cc: m.cc, massa: m.massa });
  SAW.rs = SAW.teeth * 2 * SAW.pitch / (2 * Math.PI); SAW.s = 4 * SAW.pitch; SAW.vMax = SAW.nMax * Math.PI / 30 * SAW.rs;
  SAW.fr = m.cc / 70.7; SAW.nAuto = SAW.nP + 0.325 * (SAW.nMax - SAW.nP); SAW.nBand = SAW.nMax - SAW.nP; SAW.nMan = SAW.nP + 0.12 * SAW.nBand;
  curve(); KH = SAW.kerf / 2;
  for (const sp of species) sp.c1 = sp.k * SAW.kerf / SAW.s / 1e3 * SAW.wear;
  setBar(P, d.Y0, m.out); SAW.dNose = SAW.dMax + 8 * 8 / (2e3 * SAW.noseR);
  SAW.box = [d.box[0], 0, d.box[1], d.box[4]]; SAW.hull = d.hull; SAW.rov = d.rov; SAW.cor = d.cor; SAW.zfr = d.box[5]; SAW.pivX = m.piv[0]; SAW.pivY = m.piv[1] + d.Y0;
  // chi taglia: una motosega più pesante va più piano e preme di più col suo peso; una piccola il contrario
  const k = m.F / 120, q = Math.sqrt((m.massa + 2) / 10); OP.M = m.massa + 2; OP.I = m.I; KICK.I = m.Ik;
  // contraccolpo: le braccia trattengono la rotazione coi due manici, quindi rigidezza e smorzamento crescono col quadrato della loro distanza
  // (31 cm sulla media, 41 sulla grande: trascurandolo, la grande scattava anche spingendo poco)
  const hh = k * ((m.presa[2][0] - m.presa[0][0]) / 0.309) ** 2; KICK.k = 600 * hh; KICK.c = 150 * hh;
  // la tiene anche più salda, e con una barra più lunga fa più leva; smorzamento sempre a 0,7 di quello critico
  const lv = k * Math.sqrt(SAW.noseX / 0.39); OP.kr = 800 * lv; OP.Tmax = 40 * lv; OP.Tlev = 30 * lv; OP.Tbore = 70 * lv; OP.cr = 1.4 * Math.sqrt(OP.kr * OP.I); OP.kh = 5000 * k; OP.ch = 1.34 * Math.sqrt(OP.kh * OP.M);
  OP.Fmax = OP0.Fmax * k; OP.Fhold = OP0.Fhold * k; OP.Fbody = OP0.Fbody * Math.max(1, Math.sqrt(k)); OP.Fair = OP0.Fair * q;
  for (const n in LIVE0) OP.live[n] = LIVE0[n] * q; OP.trk.sagC = 0.05 * q * q * (SAW.noseX / 0.4) ** 0.5; OP.trk.a = 45 / (q * q); OP.trk.dec = 34 / (q * q); OP.trk.aa = clamp(66 / m.I, 60, 160);
}

// ---------------------------------------------------------------- piani di taglio inclinati (pianta in piedi)
// Il piano della barra passa per l'asse del fusto alla quota z ed è girato di phi attorno alla direzione della barra di
// chi taglia (angolo psi). Un punto (x, y) del piano sta nello spazio del fusto in E·(x, y, 0) + (0, 0, z): con phi = 0
// le due coppie di coordinate coincidono. phi > 0: il piano sale verso il lato da cui la barra entra (il taglio
// inclinato della tacca, dall'alto in giù). E: colonne ex, ey e normale n.
export function planeBasis(psi, phi) {
  const c = Math.cos(psi), s = Math.sin(psi), cf = Math.cos(phi), sf = Math.sin(phi), k = 1 - cf;
  return [c * c * k + cf, c * s * k, -s * sf, c * s * k, s * s * k + cf, c * sf, s * sf, -c * sf, cf];
}
const FLAT = [1, 0, 0, 0, 1, 0, 0, 0, 1];
// Motosega rovesciata: phi oltre 90° è lo stesso piano di phi - 180° con la motosega girata di mezzo giro attorno alla barra (nel taglio inclinato fatto dal capo opposto
// la si tiene quasi diritta, come un taglio dall'alto, non a testa in giù). I tagli stanno sempre nel verso normale; questa matrice porta dalle coordinate
// della motosega (R) a quelle del taglio (S)
const mappa = (S, R) => [S[0] * R[0] + S[1] * R[1] + S[2] * R[2], S[0] * R[3] + S[1] * R[4] + S[2] * R[5], S[3] * R[0] + S[4] * R[1] + S[5] * R[2], S[3] * R[3] + S[4] * R[4] + S[5] * R[5]];
// quanto sporge il punto dal piano (m, lungo la normale)
const over = (P, x, y, z) => P[0] * x + P[1] * y + P[2] * z - P[3];
export const inVoid = (v, x, y, z) => over(v.A, x, y, z) > 0 && over(v.B, x, y, z) < 0;

// ---------------------------------------------------------------- piano di taglio: mappa del solco
// Il piano di taglio (sezione del tronco in z) è diviso in celle di ~1,8 mm. inside: la cella è dentro il tronco
// (stesso profilo della mesh: ovalità, lobi, corteccia); cut: 1 = tolta dalla catena, 2 = fibre strappate alla rottura.
// Il legno sparisce solo dove passa l'inviluppo dei denti.
// rumore liscio a una dimensione, fra -1 e 1
const h1 = (i, s) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return 2 * (v - Math.floor(v)) - 1; };
const noise1 = (x, s) => { const i = Math.floor(x), f = x - i, k = f * f * (3 - 2 * f); return h1(i, s) * (1 - k) + h1(i + 1, s) * k; };
// prove: scarto fissato [all'inizio, in fondo (m), di sbieco (rad)] invece che a caso
export const SCARTO = { forza: null };
export class Slot {
  constructor(rig, z) {
    const N = rig.N, G = rig.G, hc = rig.hc;
    Object.assign(this, { z, N, G, hc, phi: rig.phi, psi: LOG.psi || 0, E: rig.E, tilted: Math.abs(rig.phi) > 1e-6 });
    this.inside = new Uint8Array(N * N);
    this.cut = new Uint8Array(N * N);
    // segno della catena, cella per cella: verso della barra quando è passata (1-255 = mezzo giro, 0 = mai) e pendenza lasciata
    // dal suo oscillare (128 = piatto). adv: avanzamento medio del taglio (mm), at0: ultimo istante in cui ha tolto legno
    this.dir = new Uint8Array(N * N);
    this.wave = new Uint8Array(N * N).fill(128);
    this.adv = 0; this.at0 = -1; this.lip = -9; this.sd = Math.abs(Math.floor(z * 7919)) % 97;
    this.row = new Float64Array(N);
    let a0 = 0;
    for (let i = 0; i < N; i++) {
      const y = -G + (i + 0.5) * hc;
      for (let j = 0; j < N; j++) {
        const x = -G + (j + 0.5) * hc;
        if (rig.solid(x, y, z)) { this.inside[i * N + j] = 1; this.row[i]++; a0++; }
      }
    }
    this.area0 = a0;
    this.cutIn = 0;
    this.p = 0;
    this.sep = false; this.lati = 0;
    // ripreso dall'altra parte (vedi sfasa): piano del secondo taglio e, cella per cella, chi l'ha fatta (1 il primo, 2 il secondo, 3 tutti e due)
    this.due = this.sec = null; this.da = 0;
    this.torn = 0;
    this.ver = 1;
    this.lig = null;
    // dove il piano incontra un ramo il legno è più duro (vedi durezza in carattere.js)
    this.hard = rig.nodi ? rig.nodi(this) : null;
  }
  // piano nello spazio del fusto: normale e distanza dall'origine
  get plane() { const E = this.E; return [E[6], E[7], E[8], E[8] * this.z]; }
  // punto della cella k nello spazio del fusto
  at(k) {
    const E = this.E, x = -this.G + ((k % this.N) + 0.5) * this.hc, y = -this.G + (Math.floor(k / this.N) + 0.5) * this.hc;
    return [E[0] * x + E[3] * y, E[1] * x + E[4] * y, E[2] * x + E[5] * y + this.z];
  }
  // un cuneo si è staccato: le celle che stavano lì sono aria
  carve(v) {
    for (let k = 0; k < this.inside.length; k++) {
      if (!this.inside[k]) continue;
      const p = this.at(k);
      if (!inVoid(v, p[0], p[1], p[2])) continue;
      this.inside[k] = 0;
      this.area0--;
      if (this.cut[k]) this.cutIn--; else this.row[Math.floor(k / this.N)]--;
    }
    this.p = this.area0 ? this.cutIn / this.area0 : 0;
    this.ver++;
  }
  // fronte del taglio nella direzione orizzontale d (dal centro verso il lato da cui si è entrati): la distanza
  // dall'asse del legno intero più vicino a quel lato, e lo spessore medio del legno rimasto in quella direzione
  front(d) {
    let t1 = -1e9, t0 = 1e9, w0 = 1e9, w1 = -1e9, n = 0;
    for (let k = 0; k < this.inside.length; k++) {
      if (!this.inside[k] || this.cut[k]) continue;
      const p = this.at(k), t = p[0] * d[0] + p[1] * d[1], w = -p[0] * d[1] + p[1] * d[0];
      t1 = Math.max(t1, t); t0 = Math.min(t0, t); w0 = Math.min(w0, w); w1 = Math.max(w1, w); n++;
    }
    return n ? { t1, t0, thick: n * this.hc * this.hc * Math.abs(this.E[8]) / Math.max(w1 - w0, 0.01), width: w1 - w0 } : null;
  }
  index(x, y) {
    const j = Math.floor((x + this.G) / this.hc), i = Math.floor((y + this.G) / this.hc);
    return i < 0 || j < 0 || i >= this.N || j >= this.N ? -1 : i * this.N + j;
  }
  wood(x, y) {
    const k = this.index(x, y);
    return k >= 0 && this.inside[k] === 1 && this.cut[k] === 0;
  }
  // Scarto fra i due tagli. Chi riprende il taglio dall'altra parte infila la punta nel solco vecchio, che la guida ma le lascia gioco: la barra è spessa
  // 4-5 mm e il solco 7-10, quindi su 30-40 cm di punta infilata può stare di sbieco fino a ~0,8 gradi; scendendo a tenere il piano è solo l'occhio di
  // chi taglia, che sbaglia di circa un grado. Così all'inizio i due tagli quasi combaciano e in fondo sono sfasati di qualche millimetro: sulla faccia
  // resta il gradino che si vede sui tronchi tagliati dai due lati. u: verso della barra (da chi taglia verso il legno), v: verso in cui si taglia
  sfasa(u, v, R, gioco, kh) {
    const { N, G, hc, inside, cut } = this, f = SCARTO.forza, rnd = Math.random, seg = () => rnd() < 0.5 ? -1 : 1; let j = 1e9, d1 = 1e9, d2 = -1e9;
    this.sec = new Uint8Array(N * N);
    for (let k = 0; k < N * N; k++) {
      if (cut[k] === 1) this.sec[k] = 1; if (!inside[k]) continue; const x = -G + ((k % N) + 0.5) * hc, y = -G + (Math.floor(k / N) + 0.5) * hc, t = x * v[0] + y * v[1];
      if (cut[k]) j = Math.min(j, x * u[0] + y * u[1]); d1 = Math.min(d1, t); d2 = Math.max(d2, t);
    }
    // e: scarto in fondo dove i due tagli si incontrano; a: di sbieco lungo la barra
    const L = Math.max(0.05, j + R), H = Math.max(0.1, d2 - d1), e = f ? f[1] : seg() * Math.min(H * 0.019, 0.0035 + 0.007 * rnd()), a = f ? f[2] : seg() * Math.min(0.012, gioco / L) * (0.25 + 0.75 * rnd()), z0 = f ? f[0] : (rnd() - 0.5) * 0.6 * gioco;
    const b = (e - z0) / H; let S = [z0 + a * j - b * d1, b * v[0] - a * u[0], b * v[1] - a * u[1]];
    // mai più di un solco e mezzo: oltre, chi taglia se ne accorge e raddrizza
    const m = Math.abs(S[0]) + R * Math.hypot(S[1], S[2]), q = Math.min(1, 2.9 * kh / m); this.due = S.map((s) => s * q); this.ver++;
    this.giunto = j; return this.due;
  }
  // di quanto la faccia di sotto è più alta o più bassa in (x, y): dove poggia un cuneo
  alza(x, y) { const k = this.due ? this.index(x, y) : -1, c = k < 0 ? 0 : this.sec[k]; return c === 2 ? this.scarto(x, y) : c === 3 ? Math.min(0, this.scarto(x, y)) : 0; }
  scarto(x, y) { const D = this.due; return D ? D[0] + D[1] * x + D[2] * y : 0; }
  // toglie le celle coperte dal poligono convesso (coordinate della sezione); restituisce le celle di legno tolte.
  // a: angolo della barra, t: tempo (s). La barra tenuta a mano oscilla di qualche decimo di millimetro mentre avanza: ogni
  // punto tiene la pendenza che c'era quando è passato il dente. Righe parallele alla barra, a ventaglio se la barra gira;
  // dove il taglio si era fermato resta un gradino
  fill(poly, a = 0, t = 0, chi = 1) {
    const { N, G, hc, sec } = this;
    let y0 = 1e9, y1 = -1e9, n = 0, any = false, anyS = false;
    const ad = 1 + Math.round(254 * ((a / Math.PI % 1 + 1) % 1)), ca = Math.cos(a), sa = Math.sin(a);
    if (t - this.at0 > 0.3) this.lip = this.adv;
    const q = this.adv, lip = q - this.lip < 1.4 ? 0.7 : 0, s1 = noise1(q / 6.5, this.sd), s2 = noise1(q / 3.4, this.sd + 40), s3 = noise1(q / 17, this.sd + 71);
    for (const p of poly) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    const i0 = Math.max(0, Math.ceil((y0 + G) / hc - 0.5)), i1 = Math.min(N - 1, Math.floor((y1 + G) / hc - 0.5));
    for (let i = i0; i <= i1; i++) {
      const yc = -G + (i + 0.5) * hc;
      let xl = 1e9, xr = -1e9;
      for (let e = 0; e < poly.length; e++) {
        const a = poly[e], b = poly[(e + 1) % poly.length];
        if ((a[1] - yc) * (b[1] - yc) > 0 || a[1] === b[1]) continue;
        const x = a[0] + (yc - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
        xl = Math.min(xl, x);
        xr = Math.max(xr, x);
      }
      if (xl > xr) continue;
      const j0 = Math.max(0, Math.ceil((xl + G) / hc - 0.5)), j1 = Math.min(N - 1, Math.floor((xr + G) / hc - 0.5));
      for (let j = j0; j <= j1; j++) {
        const k = i * N + j;
        if (sec && !(sec[k] & chi)) { sec[k] |= chi; anyS = true; }
        if (this.cut[k]) continue;
        this.cut[k] = 1;
        any = true;
        const u = (-G + (j + 0.5) * hc) * ca + yc * sa, m = noise1(u / 0.055 + q * 0.03, this.sd + 13), sl = s1 * (0.55 + 0.45 * m) + 0.7 * s2 * m + 0.5 * s3 + lip;
        this.dir[k] = ad; this.wave[k] = Math.max(1, Math.min(255, 128 + Math.round(127 * sl)));
        if (this.inside[k]) { this.row[i]--; n++; }
      }
    }
    if (any) { this.ver++; this.at0 = t; } else if (anyS) this.ver++;
    this.cutIn += n;
    this.p = this.area0 ? this.cutIn / this.area0 : 0;
    return n;
  }
  // legno rimasto (legamento): area, baricentro, momento d'inerzia attorno all'asse orizzontale, estremi
  ligament() {
    const { N, G, hc } = this;
    let A = 0, S1 = 0, S2 = 0, top = -1e9, bot = 1e9;
    for (let i = 0; i < N; i++) {
      const c = this.row[i];
      if (c <= 0) continue;
      const y = -G + (i + 0.5) * hc;
      A += c;
      S1 += c * y;
      S2 += c * y * y;
      top = Math.max(top, y + hc / 2);
      bot = Math.min(bot, y - hc / 2);
    }
    if (A <= 0) return { A: 0, I: 0, yc: 0, top: 0, bot: 0 };
    const yc = S1 / A;
    return { A: A * hc * hc, I: (S2 / A - yc * yc + hc * hc / 12) * A * hc * hc, yc, top, bot };
  }
  // il legno rimasto si strappa sul piano del taglio più vicino
  etichetta() {
    const { N, inside, cut, sec } = this, Q = []; for (let k = 0; k < cut.length; k++) if (cut[k] === 1 && sec[k]) Q.push(k);
    for (let q = 0; q < Q.length; q++) { const k = Q[q], j = k % N, c = sec[k] === 3 ? 1 : sec[k]; for (const [d, ok] of [[1, j < N - 1], [-1, j > 0], [N, k + N < cut.length], [-N, k >= N]]) if (ok && !sec[k + d] && inside[k + d] && !cut[k + d]) { sec[k + d] = c; Q.push(k + d); } }
  }
  // rottura: il legno rimasto si strappa
  tear() {
    if (this.sec) this.etichetta();
    for (let k = 0; k < this.cut.length; k++) if (this.inside[k] && !this.cut[k]) this.cut[k] = 2;
    this.row.fill(0);
    this.cutIn = this.area0;
    this.p = 1;
    this.sep = true;
    this.ver++;
  }
}

// ---------------------------------------------------------------- statica del tronco
// tratto di tronco intero (fra due tagli completati o pezzi caduti) che contiene z
export function segmentAt(rig, z) {
  let zs = LOG.start, ze = LOG.end;
  for (const c of rig.cuts) if (c.sep && !c.tilted) {
    if (c.z < z) zs = Math.max(zs, c.z + KH);
    else if (c.z > z) ze = Math.min(ze, c.z - KH);
  }
  for (const [a, b] of rig.gone) {
    if (b <= z) zs = Math.max(zs, b);
    else if (a >= z) ze = Math.min(ze, a);
  }
  return [zs, ze];
}
// massa (kg) e baricentro (m) del tronco fra z0 e z1, tolti i solchi parziali
export function segMass(rig, z0, z1) {
  const area = Math.PI * rig.r * rig.r;
  let vol = area * (z1 - z0), mz = vol * (z0 + z1) / 2;
  if (LOG.rAt) { vol = mz = 0; const n = 40, dz = (z1 - z0) / n; for (let i = 0; i < n; i++) { const z = z0 + (i + 0.5) * dz, v = Math.PI * LOG.rAt(z) ** 2 * dz; vol += v; mz += v * z; } }
  for (const s of rig.cuts) if (!s.sep && s.z > z0 && s.z < z1) {
    const dv = s.cutIn * s.hc * s.hc * SAW.kerf;
    vol -= dv;
    mz -= dv * s.z;
  }
  return { m: rig.sp.rho * vol, zc: mz / vol };
}
// Momento flettente del legno nella sezione z (N m; positivo = fibre in alto compresse, il taglio si chiude in alto).
// Trave sugli appoggi della scena con il peso proprio; i pezzi già staccati non contano.
export function momentAt(rig, z) {
  // pianta dritta: il peso comprime il fusto lungo l'asse, nessuna flessione nel piano di taglio (la pendenza arriverà
  // con la caduta)
  if (LOG.vertical) return 0;
  const [zs, ze] = segmentAt(rig, z);
  if (LOG.rAt) {
    // fusto rastremato: peso e momento sommati lungo l'asse
    if (LOG.lying(z)) return 0;
    let W = 0, S = 0, M = 0; const n = 48, dz = (ze - zs) / n;
    for (let i = 0; i < n; i++) { const t = zs + (i + 0.5) * dz, w = rig.sp.rho * Math.PI * LOG.rAt(t) ** 2 * GRAV * dz; W += w; S += w * t; if (t < z) M -= w * (z - t); }
    const [A, B] = LOG.supports.filter((s) => s > zs && s < ze);
    if (B == null) return A != null && z > A ? M + W * (z - A) : M;
    const RB = (S - W * A) / (B - A), RA = W - RB;
    return M + (z > A ? RA * (z - A) : 0) + (z > B ? RB * (z - B) : 0);
  }
  if (LOG.lying && LOG.lying(z)) return 0; // tratto steso a terra
  const q = rig.sp.rho * Math.PI * rig.r * rig.r * GRAV, W = q * (ze - zs), zg = (zs + ze) / 2;
  const sup = (LOG.rests || LOG.supports).filter((s) => s > zs && s < ze);
  let M = -q * (z - zs) * (z - zs) / 2;
  if (sup.length >= 2) {
    const [A, B] = sup, RB = W * (zg - A) / (B - A), RA = W - RB;
    if (z > A) M += RA * (z - A);
    if (z > B) M += RB * (z - B);
  } else if (sup.length === 1 && z > sup[0]) M += W * (z - sup[0]);
  return M;
}
// Rotazione delle due facce del taglio (rad) per il momento M: trave con intaglio (formula di Tada per la flessione
// pura); la sezione circolare è resa come un rettangolo di pari momento d'inerzia, e il legno rimasto come un
// legamento rettangolare di pari momento d'inerzia
export function kerfRotation(rig, lig, M) {
  const h = 2 * rig.r, b = 3 * Math.PI * rig.r / 8, hl = Math.cbrt(12 * Math.max(lig.I, 0) / b), al = clamp(1 - hl / h, 0, 0.995);
  const V = (al / (1 - al)) ** 2 * (5.93 - 19.69 * al + 37.14 * al ** 2 - 35.84 * al ** 3 + 13.12 * al ** 4);
  return 6 * Math.abs(M) / (rig.sp.E * b * h * h) * V;
}
const solve3 = (A, b) => {
  const [a, bb, c, d, e, f, g, h, i] = A, det = a * (e * i - f * h) - bb * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < 1e-12) return [0, 0, 0];
  return [
    (b[0] * (e * i - f * h) - bb * (b[1] * i - f * b[2]) + c * (b[1] * h - e * b[2])) / det,
    (a * (b[1] * i - f * b[2]) - b[0] * (d * i - f * g) + c * (d * b[2] - b[1] * g)) / det,
    (a * (e * b[2] - b[1] * h) - bb * (d * b[2] - b[1] * g) + b[0] * (d * h - e * g)) / det
  ];
};

// ---------------------------------------------------------------- motosega
export class Saw {
  // prof(th, z): raggio vero del tronco all'angolo th (0-2π) e alla quota z; rMax e rMin: il più grande e il più piccolo, rispetto a d2
  constructor(d2, kind2, prof, z0 = 0.25, rMax = 0, rMin = 9) {
    this.d = d2;
    this.kind = kind2;
    this.sp = species[kind2];
    this.r = d2 / 200;
    this.st = 0; this.ear = 1; this.earM = EAR.m0;
    this.prof = prof || (() => this.r);
    // pianta: la sezione inclinata fino a 60° è un'ellisse lunga il doppio del diametro
    this.G = Math.max(this.r * 1.04, rMax) * (LOG.vertical ? 2 : 1) + 0.014;
    this.big = Math.max(0.08, (rMax + 0.004) / this.r - 1); this.small = Math.min(0.9, rMin / this.r);
    this.phi = 0;
    this.E = FLAT;
    this.voids = [];
    this.setR(this.r);
    this.N = LOG.vertical ? Math.min(this.r > 0.31 ? 480 : 360, Math.ceil(2 * this.G / 0.0024)) : Math.min(this.r > 0.21 ? 300 : 256, Math.ceil(2 * this.G / 0.0018));
    this.hc = 2 * this.G / this.N;
    // posa: ramponi (origine del sistema della motosega) in (x, y) dal centro della sezione, barra inclinata di a
    // ramponi a 4 cm dal tronco, o meno se la barra passa appena dall'altra parte
    this.gapX = this.lontana(Math.max(rMax, this.r));
    this.x = -this.r - this.gapX;
    this.y = this.r + 0.035;
    this.a = 0;
    this.z = z0;
    this.cuts = [];
    this.gone = [];
    this.slot = null;
    this.time = 0;
    this.ne = SAW.nIdle;
    this.wc = 0;
    this.v = 0;
    this.Fc = 0;
    this.d0 = 0;
    this.kd = 0;
    this.kw = 0;
    this.kmax = 0;
    this.brake = false;
    this.kicked = false;
    this.pinchN = 0;
    this.pinchF = 0;
    this.stuck = false;
    this.kerf = 0;
    this.extraF = 0;
    this.chips = new Map();
    this.punti();
    this.q = [0, 0, 0];
    this.lastOverlap = 0;
  }
  lontana(r = this.r) { return clamp(SAW.noseX + SAW.noseR - 2 * r - 0.015, 0.008, 0.04); }
  punti() { this.W = SAMPLES.map(() => ({ x: 0, y: 0, nx: 0, ny: 0, tx: 0, ty: 0, con: false, act: false, un: 0, h: 1 })); }
  // un'altra motosega in mano: stesso tronco, stessi tagli
  cambia() { this.punti(); this.gapX = this.lontana(); this.v = this.Fc = this.kd = this.kw = this.a = this.st = 0; this.A = null; this.q = [0, 0, 0]; this.contact = this.touch = this.stuck = this.brake = false; this.x = -this.r - this.gapX; this.y = this.r + 0.09; }
  get speed() {
    return this.v / SAW.vMax;
  }
  get p() {
    return this.slot ? this.slot.p : 0;
  }
  // da che parte si sta tagliando: 1 quella da cui il taglio è cominciato, 2 l'altra. Per la pianta in piedi solo il taglio di abbattimento
  lato2(s = this.slot) {
    if (!s) return 1;
    if (LOG.vertical) return s.tilted || !this.voids.length || this.voids.some((v) => v.a === s || v.b === s) || Math.cos((LOG.psi || 0) - s.psi) > -0.2 ? 1 : 2;
    const l = LOG.lato > 0 ? 1 : 2; if (!s.da) s.da = l; return l === s.da ? 1 : 2;
  }
  passata(F) {
    const s = this.slot; if (!s || s.sep) return 1; const chi = this.lato2(s); if (chi === 1 || s.due) return chi; if (!s.cutIn) { s.da = 0; return this.lato2(s); }
    // tocca il legno per la prima volta dall'altra parte: qui si decide il suo piano
    if (!this.W.some((w) => this.wood(w.x + w.nx * 1e-3, w.y + w.ny * 1e-3))) return chi; const V = LOG.vertical, u = V ? [Math.cos(this.a), Math.sin(this.a)] : [LOG.lato, 0]; let v = [0, -1];
    if (V) { let x = 0, y = 0, n = 0; for (let k = 0; k < s.inside.length; k += 3) if (s.inside[k] && !s.cut[k]) { x += (k % s.N) + 0.5; y += Math.floor(k / s.N) + 0.5; n++; } x = x / Math.max(1, n) * s.hc - s.G - this.x; y = y / Math.max(1, n) * s.hc - s.G - this.y; v = [-u[1], u[0]]; if (x * v[0] + y * v[1] < 0) v = [u[1], -u[0]]; }
    s.sfasa(u, v, this.r, (SAW.kerf - SAW.bar) / 2, SAW.kerf / 2); return chi;
  }
  // Motore, frizione centrifuga e catena. th: acceleratore (0-1); Fc: forza di taglio sulla catena (N).
  // Acceleratore parziale: la farfalla del carburatore fa passare circa th^1,5 della carica (stima); a farfalla chiusa
  // il motore frena (0,35 N m più l'attrito che cresce coi giri) e la vite del minimo lo tiene a 2.500 giri/min.
  // fuori: quello che la catena sega oltre al tronco (rami a terra o ancora attaccati, N)
  drive(dt2, th, Fc) {
    // motore spento: i giri li decide il cordino (avviamento.js), la catena si ferma e non riparte
    if (this.off) { this.thEff = this.Te = 0; this.wc = Math.max(0, this.wc - 900 * dt2); this.v = this.wc * SAW.rs; return; }
    const wI = SAW.nIdle * Math.PI / 30, wE = SAW.nEngage * Math.PI / 30, wM = (SAW.nMax + 600) * Math.PI / 30;
    const J = SAW.Je, Jc = SAW.Jc, w0 = this.ne * Math.PI / 30, c0 = this.wc;
    let we = w0, wc = c0;
    if (this.brake && !this.tasto) th = 0; // tasto: gas tenuto apposta col freno inserito. La catena resta ferma e la frizione slitta, trattenendo il motore verso i 4.700-5.000 giri
    const f = Math.pow(th, 1.5), closed = SAW.fr * (we > wI ? -0.95 - 0.5 * (this.ne - SAW.nIdle) / 7000 : (wI - we) * 0.01);
    const Te = f * torque(this.ne) + (1 - f) * closed;
    this.thEff = f;
    this.Te = Te;
    const Tl = (SAW.F0 + SAW.kCH * (Fc + (this.fuori || 0)) + this.extraF + (this.pinchF || 0)) * SAW.rs;
    const cap = we > wE ? SAW.Kcl * (we * we - wE * wE) : 0;
    // freno inserito e tamburo già fermo: il nastro lo tiene, qualunque coppia passi dalla frizione, che slitta
    if (this.brake && c0 <= 0) { this.ne = clamp(we + (Te - cap) / J * dt2, 0, wM) * 30 / Math.PI; this.wc = this.v = 0; return; }
    let locked = false;
    if (Math.abs(we - wc) < 2) {
      const acc = (Te - Tl) / (J + Jc), Tcl = Tl + Jc * acc;
      if (Tcl <= cap && !(wc < 0.01 && acc < 0)) {
        we = Math.max(0, we + acc * dt2);
        if (we > wM) we = wM;
        wc = we;
        locked = true;
      }
    }
    if (!locked) {
      const Tcl = we > wc ? cap : -cap;
      we += (Te - Tcl) / J * dt2;
      if (wc < 0.01 && Tcl <= Tl) wc = 0;
      else wc = Math.max(0, wc + (Tcl - Tl) / Jc * dt2);
      if ((we - wc) * (w0 - c0) < 0) we = wc = (J * we + Jc * wc) / (J + Jc);
      if (we > wM) we = wM;
      we = Math.max(0, we);
    }
    // freno catena: il nastro blocca il tamburo della frizione e ferma la catena in KICK.stop secondi
    if (this.brake) wc = Math.max(0, wc - SAW.vMax / SAW.rs / KICK.stop * dt2);
    this.ne = we * 30 / Math.PI;
    this.wc = wc;
    this.v = wc * SAW.rs;
  }
  // Raggio del tronco verso l'angolo t alla quota z. Costa parecchio (forma, nodi, placche della corteccia) e con la motosega appoggiata si chiede
  // migliaia di volte a fotogramma: i valori già calcolati si tengono, uno ogni 0,18 gradi alla quota del taglio; con la barra inclinata uno ogni 0,35 gradi e
  // 3 mm di quota. chiave(): cambia se il tronco scorre o è un altro
  raggio(t, z) {
    const f = this.prof; if (!f.chiave) return f(t, z);
    if (this.phi) {
      const T = this.tr2 || (this.tr2 = { f: null, k: 0, z: 1e9, r: new Float32Array(1024 * 384) }), k = f.chiave(), o = (z - T.z) / 0.003; if (T.f !== f || T.k !== k || o < 0 || o >= 384) { T.f = f; T.k = k; T.z = (Math.abs(z - this.z) < 0.57 ? this.z : z) - 0.576; T.r.fill(0); }
      const j = Math.min(383, Math.floor((z - T.z) / 0.003)), i = Math.min(1023, Math.floor(t * 162.97466172)), q = j * 1024 + i; return T.r[q] || (T.r[q] = f((i + 0.5) / 162.97466172, T.z + (j + 0.5) * 0.003));
    }
    const T = this.tr || (this.tr = { f: null, z: 0, k: 0, r: new Float32Array(2048) }), k = f.chiave(); if (T.f !== f || T.z !== z || T.k !== k) { T.f = f; T.z = z; T.k = k; T.r.fill(0); }
    const i = Math.min(2047, Math.floor(t * 325.94932345)); return T.r[i] || (T.r[i] = f((i + 0.5) / 325.94932345, z));
  }
  // il punto (x, y) del piano di taglio alla quota z sta nel tronco (e non in un cuneo già tolto)?
  solid(x, y, z = this.z) {
    if (this.phi) { const E = this.E, X = E[0] * x + E[3] * y, Y = E[1] * x + E[4] * y; z += E[2] * x + E[5] * y; x = X; y = Y; }
    const r2 = x * x + y * y;
    if (r2 > this.rOut2) return false;
    if (LOG.vertical && (z < LOG.start || z > LOG.end || (this.above && over(this.above, x, y, z) > 0))) return false;
    if (r2 >= this.rIn2) {
      let t = Math.atan2(y, x);
      if (t < 0) t += 2 * Math.PI;
      if (Math.sqrt(r2) >= this.raggio(t, z)) return false;
    }
    for (const v of this.voids) if (inVoid(v, x, y, z)) return false;
    return true;
  }
  // distanza orizzontale dall'asse del punto (x, y) del piano
  radial(x, y) {
    if (!this.phi) return Math.hypot(x, y);
    const E = this.E;
    return Math.hypot(E[0] * x + E[3] * y, E[1] * x + E[4] * y);
  }
  // Due tagli che si incontrano chiudono un cuneo: il legno sopra un piano e sotto l'altro. Si stacca quando le sue due
  // facce sono tagliate fino alla linea d'incontro (meno di 1,5 cm² ancora attaccati: li strappa la catena).
  // Restituisce il cuneo staccato; altrimenti this.gap = quanti metri mancano all'incontro (o null) e this.near = il cuneo
  // più vicino a staccarsi, con la forza sul suo bordo che spezza il legno rimasto.
  wedge() {
    this.gap = null; this.near = null;
    const C = this.cuts;
    for (let i = 0; i < C.length; i++) for (let j = 0; j < C.length; j++) {
      const a = C[i], b = C[j];
      if (i === j || a.split || b.split || !(a.tilted || b.tilted)) continue;
      const v = { A: a.plane, B: b.plane };
      // la stessa coppia ha già dato il suo cuneo; un taglio già usato può invece staccare un'altra fetta con uno nuovo
      // (tacca allargata o approfondita). Al massimo 4 vuoti diversi: di più il disegno non ne tiene
      if (this.voids.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a))) continue;
      // direzione orizzontale in cui il cuneo si apre: dove il piano di sopra si alza rispetto a quello di sotto
      const sx = -v.B[0] / v.B[2] + v.A[0] / v.A[2], sy = -v.B[1] / v.B[2] + v.A[1] / v.A[2], sl = Math.hypot(sx, sy);
      if (sl < 0.05) continue;
      const d = [sx / sl, sy / sl], t0 = (v.A[3] / v.A[2] - v.B[3] / v.B[2]) / sl;
      // la linea d'incontro deve cadere nel fusto
      if (t0 < -0.9 * this.r || t0 > 0.97 * this.r) continue;
      let left = 0, reach = -1e9, open = true; const near = { a, b, d, t0, A: v.A, B: v.B, M: 0, done: 1, rest: [] };
      for (const [s, o, up] of [[a, v.B, false], [b, v.A, true]]) {
        const cell = s.hc * s.hc;
        let n = 0, un = 0, far = -1e9; const by = 5 * s.hc, m = Math.ceil(s.G / by) * 2, strip = new Float64Array(m), cells = [];
        for (let k = 0; k < s.inside.length; k++) {
          if (!s.inside[k]) continue;
          const p = s.at(k), h = over(o, p[0], p[1], p[2]);
          if (up ? h < KH : h > -KH) continue;
          n++;
          if (!s.cut[k]) { const q = p[0] * d[0] + p[1] * d[1]; un++; far = Math.max(far, q); cells.push(k); strip[Math.max(0, Math.min(m - 1, Math.floor((p[1] * d[0] - p[0] * d[1]) / by + m / 2)))] += cell / by; }
        }
        if (n * cell < 5e-4 || s.cutIn === 0) open = false;
        left += un * cell; reach = Math.max(reach, far);
        // il legno rimasto lavora a flessione, come una striscia di spessore t: M = resistenza · larghezza · t² / 6
        for (const t of strip) near.M += this.sp.mor * by * t * t / 6;
        near.done = Math.min(near.done, 1 - un / Math.max(n, 1));
        if (un) near.rest.push({ slot: s, cells, miss: far - t0 });
      }
      if (!open) continue;
      if (left > 1.5e-4) { const g = reach - t0; if (this.gap == null || g < this.gap) this.gap = g; near.F = near.M / Math.max(0.02, this.r - t0); if (!this.near || near.F < this.near.F) this.near = near; continue; }
      Object.assign(v, { a, b, d, t0, h: (v.A[3] - v.A[0] * d[0] * t0 - v.A[1] * d[1] * t0) / v.A[2] });
      // vuoti più piccoli finiti dentro quello nuovo: si staccano solo le fette in più, sopra e sotto
      const old = this.voids.filter((w) => this.within(w, v));
      if (this.voids.length - old.length >= 4) continue;
      v.pieces = old.length ? [] : [v];
      for (const w of old) {
        const rim = (P, Q) => { const x = d[0] * this.r, y = d[1] * this.r; return (Q[3] - Q[0] * x - Q[1] * y) / Q[2] - (P[3] - P[0] * x - P[1] * y) / P[2]; };
        for (const s of [{ A: v.A, B: w.A, a, b: w.a }, { A: w.B, B: v.B, a: w.b, b }]) if (rim(s.A, s.B) > 2 * KH + 0.002) v.pieces.push({ ...s, d, t0: w.t0 });
      }
      // se gran parte del cuneo era già aria (tacche che si incrociano) quello che resta è un pezzetto: non si disegna
      if (!old.length && this.voids.length) {
        let all = 0, neu = 0; const n = 30, z = (P, x, y) => (P[3] - P[0] * x - P[1] * y) / P[2];
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const x = this.r * (2 * (i + 0.5) / n - 1), y = this.r * (2 * (j + 0.5) / n - 1), lo = z(v.A, x, y), hi = z(v.B, x, y);
          if (x * x + y * y > this.r * this.r || hi <= lo) continue;
          for (let k = 0; k < 6; k++) { all += hi - lo; if (!this.voids.some((w) => inVoid(w, x, y, lo + (hi - lo) * (k + 0.5) / 6))) neu += hi - lo; }
        }
        if (neu < 0.7 * all) v.pieces = [];
      }
      this.voids = this.voids.filter((w) => !old.includes(w));
      this.voids.push(v);
      for (const s of C) if (s !== a && s !== b) s.carve(v);
      this.gap = null;
      return v;
    }
    return null;
  }
  // spezza il legno che tiene ancora il cuneo: fibre strappate; al prossimo controllo il cuneo si stacca
  snap(near) {
    for (const { slot, cells } of near.rest) {
      for (const k of cells) if (!slot.cut[k]) { slot.cut[k] = 2; slot.cutIn++; slot.row[Math.floor(k / slot.N)]--; }
      slot.p = slot.area0 ? slot.cutIn / slot.area0 : 0; slot.ver++;
    }
  }
  // il vuoto w sta tutto dentro v (a meno dello spessore di un solco)?
  within(w, v) {
    const n = 14, r = this.r, z = (P, x, y) => (P[3] - P[0] * x - P[1] * y) / P[2];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
      const x = r * (2 * i / n - 1), y = r * (2 * j / n - 1), lo = z(w.A, x, y), hi = z(w.B, x, y);
      if (x * x + y * y > r * r || hi - lo < 2 * KH) continue;
      if (z(v.A, x, y) > lo + 2 * KH || z(v.B, x, y) < hi - 2 * KH) return false;
    }
    return true;
  }
  // Taglio di punta a mano (col dito o con lo stick). Chi lo sa fare tiene ferme altezza e inclinazione e spinge piano, a orecchio:
  // 45 N finché il puntale non è dentro, poi fino a 70, meno appena la catena rallenta. Il comando dice solo "avanti". Prima la
  // punta scivolava via lungo la corteccia, oppure la spinta a fondo piantava la catena o faceva scattare il freno
  boreTick(dt, u, run, jx, jy, air) {
    const T = u.trk && !u.A ? u.trk : null, g = this.a + SAW.axis, ax = Math.cos(g), ay = Math.sin(g), W = this.W;
    const drop = (keep) => { if (this.bore && T) this.regrab = keep; this.bore = null; return null; };
    if (!u.bore || u.A || this.stuck || this.isGone || this.brake) return drop(0);
    const ex = T ? T.x1 - this.x : jx * 0.2, ey = T ? T.y1 - this.y : jy * 0.2, al = ex * ax + ey * ay, lt = -ex * ay + ey * ax;
    let nose = 0, side = 0, nx = 0, ny = 0;
    for (let i = 0; i < W.length; i++) if (W[i].con) { const p = SAMPLES[i]; if (p.kind === 1) { nose++; nx += W[i].nx; ny += W[i].ny; } else if (p.x < SAW.noseX - 0.06) side++; }
    let b = this.bore;
    if (!b) {
      // tocca solo il puntale, il legno è davanti (entro ~60 gradi) e si spinge lungo la barra
      if (!nose || side || this.contactBody || al < 0.004 || al < Math.abs(lt) || nx * ax + ny * ay < 0.5 * Math.hypot(nx, ny)) return null;
      b = this.bore = { x: this.x, y: this.y, a: this.a, p: 30, t: 0, free: 0, ax, ay, s: 0, P: 0 };
    }
    b.t += dt; b.ax = ax; b.ay = ay; b.s = (this.x - b.x) * ax + (this.y - b.y) * ay; b.free = nose ? 0 : b.free + dt;
    // fine: ramponi alla corteccia, si tira indietro, si è usciti dal legno, o si vuole tagliare di lato (la barra è già dentro)
    if (this.contactBody || al < (T ? -0.012 : -0.02) || (b.free > 0.3 && (b.s < 0.03 || !this.deep()))) return drop(0);
    if (Math.abs(lt) > (b.s > 0.1 ? Math.max(0.045, 0.9 * al) : Math.max(0.1, 1.6 * al))) return drop(lt);
    if (!T && al < 1e-3 && b.t > 0.2) return drop(0);
    // spinta a orecchio: cresce con la catena in pieno regime, cala subito se rallenta. E a mano: se il quarto superiore del puntale
    // comincia a mordere troppo (la punta tira in su) si alleggerisce prima che si pianti
    const v = this.v / SAW.vMax, up = this.bite || 0;
    b.p = clamp(b.p + (up > 0.7 ? -260 : up > 0.5 ? -60 : v > 0.74 ? 45 : v > 0.6 ? -40 : -260) * dt, 8, b.s < 0.05 ? 45 : 70);
    b.P = (run ? b.p : 15) * clamp(al / (T ? 0.05 : 0.1), 0, 1);
    // l'angolo si può correggere mentre entra, piano: secondo dito o stick destro
    const tw = (T && T.turn ? T.a1 : u.aT ?? this.a) - this.a;
    if (Math.abs(tw) > 0.035) b.a = clamp(b.a + clamp(tw / 0.15, -1, 1) * 0.5 * dt, this.a - 0.08, this.a + 0.08);
    return b;
  }
  // c'è legno intero in (x, y) nel piano di taglio corrente?
  wood(x, y) {
    const T = this.Tm; if (T && this.slot) return this.slot.wood(T[0] * x + T[1] * y, T[2] * x + T[3] * y);
    if (LOG.lato < 0) x = -x;
    if (this.slot) return this.slot.wood(x, y);
    if (this.isGone) return false;
    return this.solid(x, y);
  }
  // sistema effettivo della barra: posa comandata più la rotazione del contraccolpo attorno all'impugnatura
  frame() {
    const ca = Math.cos(this.a), sa = Math.sin(this.a), th = this.a + this.kd, c = Math.cos(th), s = Math.sin(th);
    const pvx = this.x + SAW.pivX * ca - SAW.pivY * sa, pvy = this.y + SAW.pivX * sa + SAW.pivY * ca;
    return { th, c, s, pvx, pvy, ox: pvx - (SAW.pivX * c - SAW.pivY * s), oy: pvy - (SAW.pivX * s + SAW.pivY * c) };
  }
  place(F) {
    const { c, s, ox, oy } = F, W = this.W;
    for (let i = 0; i < SAMPLES.length; i++) {
      const p = SAMPLES[i], w = W[i];
      w.x = ox + p.x * c - p.y * s;
      w.y = oy + p.x * s + p.y * c;
      w.nx = p.nx * c - p.ny * s;
      w.ny = p.nx * s + p.ny * c;
      w.tx = p.tx * c - p.ty * s;
      w.ty = p.tx * s + p.ty * c;
    }
  }
  poly(F) {
    const { c, s, ox, oy } = F;
    return POLY.map(([x, y]) => [ox + x * c - y * s, oy + x * s + y * c]);
  }
  // quasi statica: la forza delle braccia bilancia spinta e forze di taglio, che crescono con la velocità con cui
  // ogni tratto di catena entra nel legno (q = vx, vy della posa e velocità di rotazione attorno ai ramponi)
  solve(F, Lx, Ly, La, run, veff, dt, Px = 0, Py = 0) {
    const sp = this.sp, K = 1e3 * SAW.s / veff, W = this.W, dlt = 0.75 * this.hc, hard = this.slot && this.slot.hard, kN = (sp.nodo - 1) / 255;
    let n = 0;
    for (let i = 0; i < W.length; i++) {
      const w = W[i];
      w.con = this.wood(w.x + w.nx * dlt, w.y + w.ny * dlt) || this.wood(w.x, w.y);
      w.act = false; w.h = 1;
      if (w.con) { n++; if (hard) { const T = this.Tm, X = w.x + w.nx * dlt, Y = w.y + w.ny * dlt, k = T ? this.slot.index(T[0] * X + T[1] * Y, T[2] * X + T[3] * Y) : this.slot.index(LOG.lato * X, Y); if (k >= 0) w.h = 1 + kN * hard[k]; } }
    }
    // Eulero implicito: (M/dt + smorzamento + rigidezza·dt + legno) q = M/dt q_prima + forze delle mani
    // massa col baricentro fuori dai ramponi (c nel piano di taglio): [M 0 -M cy; 0 M M cx; -M cy M cx I]
    const k = this.kHand || OP.kh, kr = this.kRot || OP.kr, q0 = this.q, mT = OP.M / dt + OP.ch + k * dt, mR = OP.I / dt + OP.cr + kr * dt;
    const ca = Math.cos(this.a), sa = Math.sin(this.a), gx = SAW.com[0] * ca - SAW.com[1] * sa, gy = SAW.com[0] * sa + SAW.com[1] * ca;
    const mx = -OP.M * gy / dt, my = OP.M * gx / dt;
    const Fx = k * Lx + Px + OP.M / dt * q0[0] + mx * q0[2], Fy = k * Ly + Py + OP.M / dt * q0[1] + my * q0[2];
    const Tq = kr * La + mx * q0[0] + my * q0[1] + OP.I / dt * q0[2];
    const A0 = [mT, 0, mx, 0, mT, my, mx, my, mR];
    let q = solve3(A0.slice(), [Fx, Fy, Tq]);
    this.touch = n > 0;
    if (!n) return q;
    const smusso = run && SAW.zE + SAW.zT > 0;
    for (let it = 0; it < 6; it++) {
      const A = A0.slice();
      let changed = false;
      for (let i = 0; i < W.length; i++) {
        const w = W[i], p = SAMPLES[i];
        if (!w.con) continue;
        const rx = w.x - F.ox, ry = w.y - F.oy, jn2 = -w.nx * ry + w.ny * rx;
        // con lo spigolo consumato la spinta non cresce più in proporzione alla velocità: si parte dalla velocità del passo prima e si ripete un po' di più
        const un0 = w.nx * q[0] + w.ny * q[1] + jn2 * q[2], un = smusso && it === 0 && w.un > 0 ? w.un : un0;
        const act = it === 0 || un > 1e-6;
        if (act !== w.act) changed = true;
        w.act = act;
        if (!act) continue;
        let bz, bc;
        if (!run) { bz = 1e6 * p.w; bc = 0; }
        else {
          const d = Math.max(K * Math.max(un, 0), 1e-3), f = cutLaw(sp, d);
          bz = f.fz / d * K * p.w * w.h;
          bc = f.fc / d * K * p.w * w.h;
        }
        const jn = [w.nx, w.ny, jn2];
        for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) A[r * 3 + k] += bz * jn[r] * jn[k];
        for (let k = 0; k < 3; k++) {
          A[k] += bc * w.tx * jn[k];
          A[3 + k] += bc * w.ty * jn[k];
        }
      }
      q = solve3(A, [Fx, Fy, Tq]);
      if (it > (smusso ? 3 : 0) && !changed) break;
    }
    // limitatori di profondità: oltre il loro spessore il legno non entra più veloce, la spinta in più li fa strisciare
    let ratio = 1;
    for (let i = 0; i < W.length; i++) {
      const w = W[i];
      if (!w.act) continue;
      const rx = w.x - F.ox, ry = w.y - F.oy;
      w.un = w.nx * q[0] + w.ny * q[1] + (-w.nx * ry + w.ny * rx) * q[2];
      if (run && w.un > 0) ratio = Math.max(ratio, K * w.un / (SAMPLES[i].kind === 1 ? SAW.dNose : SAW.dMax));
    }
    if (!run) ratio = 1;
    if (ratio > 1) for (let k = 0; k < 3; k++) q[k] /= ratio;
    for (const w of W) if (w.act) w.un /= ratio;
    return q;
  }
  // contraccolpo: i tratti del quarto superiore del puntale che entrano nel legno ricevono la reazione della catena
  // (in su e indietro) proporzionale al truciolo che devono prendere; se il truciolo supera quello che il dente può
  // prendere sul puntale, il dente si pianta e la catena spinge la barra con tutta la forza che la frizione trasmette.
  // Gli altri tratti a contatto frenano la rotazione: con la barra già dentro il solco il puntale non sale.
  kickStep(dt, q) {
    // niente da calcolare se il quarto superiore del puntale non tocca il legno e la motosega non sta ruotando
    if (Math.abs(this.kd) < 1e-5 && Math.abs(this.kw) < 1e-4 && this.brakeArm == null) {
      let up = false;
      for (let i = 0; i < SAMPLES.length && !up; i++) if (SAMPLES[i].up && this.W[i].con) up = true;
      if (!up) { this.kd = this.kw = 0; this.nose = false; this.bite = 0; return; }
    }
    const n = Math.max(1, Math.ceil(dt / 5e-4)), h = dt / n, sp = this.sp, W = this.W;
    let hit = false; this.bite = 0;
    for (let st = 0; st < n; st++) {
      const F = this.frame();
      this.place(F);
      const veff = Math.max(this.v, 0.5), K = 1e3 * SAW.s / veff, run = this.v > 1;
      let tq = 0, damp = 0, hook = null, hd = 0;
      const dlt = 0.75 * this.hc;
      for (let i = 0; i < W.length; i++) {
        const w = W[i], p = SAMPLES[i];
        if (!(this.wood(w.x + w.nx * dlt, w.y + w.ny * dlt) || this.wood(w.x, w.y))) continue;
        const rx = w.x - F.pvx, ry = w.y - F.pvy, ox = w.x - F.ox, oy = w.y - F.oy;
        // velocità del tratto: posa comandata più rotazione del contraccolpo
        const ux = q[0] - q[2] * oy - this.kw * ry, uy = q[1] + q[2] * ox + this.kw * rx;
        const un = w.nx * ux + w.ny * uy, lever = -w.nx * ry + w.ny * rx;
        if (p.up && un > 0 && run) {
          const d = K * un; this.bite = Math.max(this.bite, d / SAW.dNose);
          if (d > SAW.dNose) { if (d > hd) { hd = d; hook = w; } continue; }
          // spessore dovuto alla spinta delle mani, più quello aggiunto dalla rotazione (cresce meno: sp.slope)
          const d0 = Math.max(0, d - K * Math.max(0, this.kw * lever)), f0 = cutLaw(sp, d0), f = { fc: f0.fc + (cutLaw(sp, d).fc - f0.fc) * sp.slope }; f.fc *= w.h; const fz = SAW.aNose * f.fc, fx = -fz * w.nx - f.fc * w.tx, fy = -fz * w.ny - f.fc * w.ty;
          tq += (rx * fy - ry * fx) * p.w;
          hit = true;
        } else {
          // resistenza alla rotazione del contraccolpo (taglio o urto se la catena è ferma)
          const b = run ? cutLaw(sp, 1).fz * K * p.w * w.h : 1e5 * p.w;
          if (this.kw * lever > 0) damp += b * lever * lever;
        }
      }
      if (hook) {
        hit = true;
        // forza massima che la frizione trasmette alla catena: Kcl (ω² - ω innesto²) / raggio del pignone
        // col freno inserito il tamburo è bloccato: resta solo l'inerzia della catena che rallenta
        const we = this.ne * Math.PI / 30, wE = SAW.nEngage * Math.PI / 30;
        const Fh = this.brake ? SAW.Jc / (SAW.rs * SAW.rs) * this.v / KICK.stop : Math.max(0, SAW.Kcl * (we * we - wE * wE)) / SAW.rs;
        const rx = hook.x - F.pvx, ry = hook.y - F.pvy;
        tq += rx * (-hook.ty * Fh) - ry * (-hook.tx * Fh);
        this.extraF = Math.max(this.extraF, Fh);
        this.kicked = true;
      }
      // smorzamento implicito (stabile anche con il legno rigido)
      const acc = (tq - KICK.k * this.kd - KICK.c * this.kw) / KICK.I;
      this.kw = (this.kw + acc * h) / (1 + damp * h / KICK.I);
      this.kd += this.kw * h;
      if (this.kd < -0.05) { this.kd = -0.05; this.kw = Math.max(0, this.kw); }
      // freno a inerzia: la massa nella protezione scatta, il nastro stringe il tamburo dopo ~20 ms
      this.kwm = Math.max(this.kwm || 0, this.kw);
      if ((acc > KICK.brakeAcc && this.kw > KICK.brakeW || this.kd > KICK.brakeAng) && this.brakeArm == null && !this.brake && this.v > 1) this.brakeArm = 0.02;
      if (this.brakeArm != null) { this.brakeArm -= h; if (this.brakeArm <= 0) { this.brake = true; this.brakeArm = null; } }
      this.kmax = Math.max(this.kmax, this.kd);
    }
    this.nose = hit;
  }
  // pizzicamento: il legno rimasto si piega, il taglio si chiude dal lato compresso e stringe la catena
  pinch(slot, M, lig) {
    this.pinchN = this.pinchF = 0;
    this.stuck = false;
    if (LOG.vertical) {
      // pianta: la forza con cui si siede sulla barra arriva dalla fisica della caduta (fall.js)
      this.pinchN = this.treeN || 0;
      this.pinchF = 2 * PINCH.mu * this.pinchN;
      this.stuck = this.pinchF > PINCH.pull;
      return;
    }
    if (!slot || slot.wedge || Math.abs(M) < 1) return; // un cuneo nel taglio lo tiene aperto
    const sg = Math.sign(M), F = this.frame();
    this.place(F);
    // il tratto di barra più spostato verso il lato che si chiude, dentro il tronco
    let yc = null;
    for (const w of this.W) {
      if (Math.hypot(w.x, w.y) > this.r) continue;
      if (yc == null || (w.y - yc) * sg > 0) yc = w.y;
    }
    if (yc == null) return;
    let N = 0;
    // diviso: a terra le parti si siedono (crollo.js) e il taglio in basso è aperto
    if (slot.sep) return;
    {
      const lever = (yc - lig.yc) * sg;
      if (lever <= 0.005) return;
      const th = kerfRotation(this, lig, M), thc = PINCH.gap / lever;
      if (th > thc) N = Math.abs(M) * (1 - thc / th) / lever;
    }
    this.pinchN = N;
    const Ff = 2 * PINCH.mu * N;
    this.pinchF = Ff;
    this.stuck = Ff > PINCH.pull;
  }
  // raggio del fusto nel punto in cui sta la motosega (fusto che si assottiglia)
  setR(r) { this.r = r; this.rOut2 = (r * (1 + this.big) + 0.025) ** 2; this.rIn2 = Math.max(0, r * this.small - 0.004) ** 2; }
  // la barra è (anche in parte) dentro il tronco?
  inLog() {
    const R = this.r * 1.05 + 0.012;
    for (const w of this.W) if (this.radial(w.x, w.y) < R) return true;
    return false;
  }
  // la barra è oltre la corteccia, nel legno o nel taglio?
  deep() {
    const R = this.r * 1.02 + 0.002;
    for (const w of this.W) if (this.radial(w.x, w.y) < R) return true;
    return false;
  }
  // quanto la barra è dentro un taglio (m oltre la corteccia). Zero se al fusto è solo appoggiata: lì si può alzare, abbassare e inclinare
  incassata() {
    const s = this.slot; if (!s || !(s.cutIn > 0)) return 0;
    let q = 1e9; for (const w of this.W) q = Math.min(q, this.radial(w.x, w.y));
    return Math.max(0, this.r - q);
  }
  // Gira il piano della barra attorno alla sua direzione; la motosega resta alla stessa distanza dal fusto. giro: di quanto si è spostata nel
  // piano, sommato: chi la tiene (main.js) sposta con lei il punto dove la vuole, altrimenti finirebbe contro il fusto
  setPhi(phi) {
    const psi = LOG.psi || 0, k = Math.cos(this.phi) / Math.cos(phi), c = Math.cos(psi), s = Math.sin(psi), x0 = this.x, y0 = this.y;
    const mv = (x, y) => { const l = x * c + y * s, t = (-x * s + y * c) * k; return [l * c - t * s, l * s + t * c]; };
    [this.x, this.y] = mv(this.x, this.y);
    if (this.A) this.A = mv(this.A[0], this.A[1]);
    this.phi = phi;
    this.E = phi ? planeBasis(psi, phi) : FLAT;
    const g = this.giro || (this.giro = [0, 0]); g[0] += this.x - x0; g[1] += this.y - y0;
  }
  // tornando in piano il bordo di sotto della barra si riavvicina al fusto: se lo toccherebbe si scosta di lato quel tanto che basta
  scosta() {
    let q = 1e9; for (const w of this.W) q = Math.min(q, this.radial(w.x, w.y)); const d = this.r * 1.02 + 0.004 - q; if (!(d > 0)) return;
    const psi = LOG.psi || 0, t = -this.x * Math.sin(psi) + this.y * Math.cos(psi), m = Math.min(d, 0.06) / Math.abs(Math.cos(this.phi)) * (t < 0 ? -1 : 1), dx = -Math.sin(psi) * m, dy = Math.cos(psi) * m; if (Math.abs(t) < 0.4 * this.r) return;
    this.x += dx; this.y += dy; if (this.A) { this.A[0] += dx; this.A[1] += dy; } const g = this.giro || (this.giro = [0, 0]); g[0] += dx; g[1] += dy;
  }
  tick(dt, u) {
    this.extraF = 0;
    this.tasto = !!u.tasto; const th = this.brake && !this.tasto ? 0 : clamp(u.th || 0, 0, 1);
    // spostamento lungo il tronco: solo con la barra fuori dal legno
    let F = this.frame();
    this.place(F);
    this.zBlocked = false;
    if (LOG.vertical) {
      const want = u.phi || 0, off = Math.abs(want - this.phi) > 1e-4;
      // dentro un taglio no; appoggiata alla corteccia o accanto al fusto sì: altezza e inclinazione si cambiano
      if (this.incassata() > 0.006) this.zBlocked = off || (u.zT != null && Math.abs(u.zT - this.z) > 3 * KH);
      else {
        if (off) { const [ph, v] = verso(this.phi, want, this.vphi || 0, PHIv * (u.bra ? clamp(Math.min(...u.bra.map((b) => b.s)) / 0.06, 0.2, 1) : 1), PHIa, dt); this.vphi = v; this.setPhi(ph); F = this.frame(); this.place(F); this.scosta(); }
        else if (this.phi) this.E = planeBasis(LOG.psi || 0, this.phi);
        if (u.zT != null) [this.z, this.vz] = verso(this.z, u.zT, this.vz || 0, armsZ(u.bra, u.zT - this.z, Zv), Za, dt);
        F = this.frame();
        this.place(F);
      }
    } else if (u.zT != null && Math.abs(u.zT - this.z) > 1e-4) {
      if (this.inLog()) this.zBlocked = true;
      else {
        [this.z, this.vz] = verso(this.z, u.zT, this.vz || 0, armsZ(u.bra, u.zT - this.z, Zv), Za, dt);
      }
    } else this.vz = 0;
    const En = this.E, sn = En[8] < 0 ? -1 : 1;
    this.slot = this.cuts.find((c) => Math.abs(c.z - this.z) < 3 * KH && (!LOG.vertical || Math.abs(c.E[6] - sn * En[6]) + Math.abs(c.E[7] - sn * En[7]) < 0.03)) || null;
    if (this.slot && !this.zBlocked && Math.abs(u.zT - this.slot.z) < 3 * KH) {
      this.z = this.slot.z;
      if (this.phi && Math.abs((u.phi || 0) - this.phi) < 0.02) { if (sn > 0) { this.E = this.slot.E; if (this.slot.phi * this.phi > 0) this.phi = this.slot.phi; } } // (preso dal capo opposto lo stesso piano ha l'inclinazione col segno contrario)
    }
    this.Tm = sn < 0 && this.slot ? mappa(this.slot.E, this.E) : null;
    this.isGone = !this.phi && (this.z <= LOG.start || this.z >= LOG.end || this.gone.some(([a, b]) => this.z > a && this.z < b));
    // senza legno da tagliare qui (appoggio troppo vicino) la barra non entra: il legno fa da ostacolo
    this.nearSupport = !this.farFromSupports();
    const run = this.v > 1 && !this.nearSupport, veff = Math.max(this.v, 0.5);
    // un piano di taglio rimasto vuoto si dimentica appena la motosega si sposta
    for (let i = this.cuts.length - 1; i >= 0; i--) if (this.cuts[i] !== this.slot && this.cuts[i].cutIn === 0) this.cuts.splice(i, 1);
    // mani: tengono la motosega nel punto A, che il joystick sposta (avanti/indietro lungo la barra, su/giù in verticale)
    // fino a 0,5 m/s; in più spingono nella direzione del joystick con una forza fino a 120 N. A joystick lasciato la spinta
    // finisce subito, ma le mani continuano a tenere (per esempio contro la catena che tira la barra verso il tronco)
    // in diagonale la spinta delle mani resta al massimo 120 N (e la velocità 0,5 m/s) in qualunque direzione
    // jy: per il tronco orizzontale in su; per la pianta in piedi di lato rispetto a chi taglia (che sta all'angolo psi
    // attorno al fusto: il suo "di lato" nel piano è (-sin psi, cos psi))
    const ca = Math.cos(this.a), sa = Math.sin(this.a), s0 = (LOG.psi || 0) + this.st, sp0 = Math.sin(s0), cp0 = Math.cos(s0);
    const jx0 = u.jx * ca - u.jy * sp0, jy0 = u.jx * sa + u.jy * cp0, jm0 = Math.hypot(jx0, jy0), js = jm0 > 1 ? 1 / jm0 : 1;
    const jx = jx0 * js, jy = jy0 * js, jm = Math.hypot(jx, jy);
    let Px = 0, Py = 0;
    this.kHand = OP.kh;
    const air = !this.touch && !this.contactBody;
    if (u.A) {
      this.A = [u.A[0], u.A[1]];
      const Lm = Math.hypot(this.A[0] - this.x, this.A[1] - this.y);
      const Lf = u.Lf || OP.Lf;
      this.kHand = air ? OP.kh : Lm > 1e-6 ? (u.Fh || OP.Fmax) * Math.tanh(Lm / Lf) / Lm : OP.Fmax / Lf;
    }
    else {
      this.kHand = OP.kh;
      // in aria, a leva lasciata (o appena lasciato il dito), le mani sono dove sta la motosega (niente ritorno)
      if (!this.A || this.stuck || u.release || (jm < 1e-3 && !this.touch && !this.contactBody)) this.A = [this.x, this.y];
      this.A[0] += jx * OP.Vmax * dt;
      this.A[1] += jy * OP.Vmax * dt;
    }
    if (this.stuck) this.A = [this.x, this.y];
    // Se la catena si pianta (frizione che slitta, meno di ~6 m/s) chi taglia alleggerisce subito, spinta e leva, la lascia ripartire
    // e torna a premere quando ha ripreso giri: a joystick a fondo prima restava ferma per sempre contro il legno
    const slow = th > 0.3 && this.touch;
    this.lift = clamp((this.lift ?? 1) + (slow && this.v < 0.21 * SAW.vMax ? -5 : this.v > 0.53 * SAW.vMax || !this.touch ? 1.5 : 0) * dt, 0.12, 1);
    // A orecchio (u.orec: giri/min da tenere): chi taglia sente il motore e dosa la spinta. Risponde subito allo scarto (kp) e intanto aggiusta
    // la spinta media (ki). Prima correggeva soltanto a poco a poco: quando i giri calavano la spinta era ancora alta, e viceversa, così in un
    // taglio continuo il motore andava su e giù fra 7.000 e 10.500 giri ogni secondo e mezzo. u.dosa: la correzione vale già qui sulla spinta
    if (u.orec) {
      const V = EAR, on = (this.touch || this.contactBody) && th > 0.3 && !this.brake, e = clamp((this.ne - u.orec) / SAW.nBand, -1, 1);
      this.earM = clamp(on ? this.earM + V.ki * e * dt : this.earM + (V.m0 - this.earM) * Math.min(1, dt / 0.3), V.min, 1);
      this.ear += clamp((on ? clamp(this.earM + V.kp * e, V.min, 1) : this.earM) - this.ear, -V.giu * dt, V.su * dt);
    } else { this.ear = 1; this.earM = EAR.m0; }
    const calma = slow || this.lift < 1 ? this.lift : 1, easy = calma * (u.dosa ? this.ear : 1);
    let Lx = this.A[0] - this.x, Ly = this.A[1] - this.y, brace = false;
    if (!u.A && jm > 1e-3) {
      const ux = jx / jm, uy = jy / jm, along = Lx * ux + Ly * uy;
      if (along > 0) { Lx -= along * ux; Ly -= along * uy; }
      // le mani trattengono la motosega quando la catena di sotto la tira avanti, ma non la riportano avanti se
      // arretra (per esempio mentre i ramponi scendono lungo la corteccia), a meno che il joystick spinga avanti.
      // Se taglia la catena di sopra (dal basso) la catena la spinge indietro verso chi taglia: lì le mani tengono
      let top = 0, bot = 0;
      for (let i = 0; i < this.W.length; i++) if (this.W[i].con) { if (SAMPLES[i].kind === 0) top++; else if (SAMPLES[i].kind === 2) bot++; }
      if (u.jx <= 0 && top <= bot) { const fw = Lx * ca + Ly * sa; if (fw > 0) { Lx -= fw * ca; Ly -= fw * sa; } }
      brace = top > bot && u.jx > -0.1;
      const back = this.trkF ?? Math.max(0, Lx * ca + Ly * sa) * this.kHand;
      this.ease = brace ? clamp((this.ease ?? 0.45) + (0.75 - back / OP.Fbody) * 5 * dt, 0.12, 1) : top + bot ? 1 : 0.45;
      // Nodo: la barra rallenta e chi taglia insiste un po' per tenere il passo, finché sente che il motore regge (stima: fino al 40% in più)
      const lt = this.contact ? 1 + 0.4 * (this.knot || 0) * clamp((this.ne / SAW.nP - 0.76) / 0.24, 0, 1) : 1;
      this.lean = (this.lean ?? 1) + (lt - (this.lean ?? 1)) * Math.min(1, dt / (lt > (this.lean ?? 1) ? 0.25 : 0.45));
      const eased = easy * Math.min(this.lean, 1 / jm);
      Px = OP.Fmax * jx * (brace ? this.ease : 1) * eased;
      Py = OP.Fmax * jy * (brace ? this.ease : 1) * eased;
      // Con tanto legno sotto la barra la catena tira la motosega contro il tronco più di quanto si spinge (fino a 170 N su un metro): per arretrare
      // seguendone la curva chi taglia ci si mette col peso e trattiene quella trazione (u.tira), fin dove la presa regge
      if (u.tira && this.contact && !brace) { const h = Math.min(OP.Fhold, this.Fc); Px -= h * ca; Py -= h * sa; }
    }
    // le mani spingono al massimo con 120 N, ma per trattenere (per esempio la catena che tira la motosega verso il
    // tronco) tengono un po' di più, fino a 150 N: quando la catena tira più forte la motosega arriva ai ramponi (stima)
    const Lm = Math.hypot(Lx, Ly), lmax = (u.A ? u.Fa || OP.Fair : brace ? OP.Fbody : jm > 1e-3 ? OP.Fhold : OP.Fmax) / this.kHand;
    if ((!u.A || air) && Lm > lmax) { Lx *= lmax / Lm; Ly *= lmax / Lm; }
    if (!u.A) this.A = [this.x + Lx, this.y + Ly]; else if (u.dosa && !air) this.kHand *= this.ear;
    // spinta delle mani verso il dito (per il messaggio)
    this.push = Math.hypot(Lx, Ly) * this.kHand;
    // polsi: in aria tengono in modo rigido l'inclinazione voluta (800 N m/rad, al massimo 40 N m). Nel legno, come per
    // la spinta, ruotare le dita vuol dire fare leva: la coppia cresce con quanto le dita sono andate oltre la barra,
    // 30 N m·tanh(scarto/0,1 rad), e la barra gira solo quanto il legno si lascia tagliare. Così inclinare la barra nel
    // taglio non impone una velocità di rotazione che il motore non riesce a seguire (lo strozzerebbe). 30 N m sono
    // una leva decisa: ~100 N sollevando l'impugnatura posteriore, a ~30 cm dai ramponi (stima).
    const err = (u.aT ?? this.a) - this.a;
    let La;
    this.aTgt = u.aT ?? this.a;
    if ((u.A || u.soft) && !air) {
      const e = Math.abs(err);
      this.kRot = (e > 1e-6 ? OP.Tlev * Math.tanh(e / OP.Lr) / e : OP.Tlev / OP.Lr) * easy;
      La = err;
    } else {
      this.kRot = OP.kr;
      La = clamp(err, -(u.Tm || OP.Tmax) / OP.kr, (u.Tm || OP.Tmax) / OP.kr);
    }
    // con la catena in moto contro il legno si taglia: lì comandano la spinta e la leva, non la posizione
    // (anche con la catena in moto, finché è solo il corpo della motosega a toccare)
    const bore = this.boreTick(dt, u, run, jx, jy, air);
    const trk = u.trk && !u.A && !this.stuck && !bore && (!this.touch || !run) ? u.trk : null;
    if (trk) {
      const V = OP.trk, q0 = this.q, sT = trk.s ?? 1, TX = trk.x0 + (trk.x1 - trk.x0) * sT, TY = trk.y0 + (trk.y1 - trk.y0) * sT, TA = trk.a0 + (trk.a1 - trk.a0) * sT;
      const eT = Math.hypot(TX - this.x, TY - this.y), kT = eT > 1e-9 ? Math.min(V.k, Math.sqrt(1.4 * V.a / eT)) : 0;
      let wx = trk.vx + kT * (TX - this.x), wy = trk.vy + kT * (TY - this.y);
      const wm = Math.hypot(wx, wy); if (wm > V.v) { wx *= V.v / wm; wy *= V.v / wm; }
      // punta: segue l'angolo voluto; accelerando di traverso resta indietro e poi si assesta (non se un dito tiene la barra)
      const S = this.sag || (this.sag = [0, 0, 0]);
      const eA = TA - this.a + (air && !trk.two ? S[0] : 0);
      let wT = clamp(trk.w + Math.sign(eA) * Math.min(V.ka * Math.abs(eA), Math.sqrt(1.4 * V.aa * Math.abs(eA))), -V.w, V.w);
      if (u.bra) [wx, wy, wT] = arms(u.bra, wx, wy, wT, this.vz || 0);
      if (air && !this.isGone) {
        // arrivo sul legno: niente cuscino, si frena solo negli ultimi millimetri per non attraversarlo
        let d = 9, nx = 0, ny = 0;
        const near = (X, Y) => { const e = this.radial(X, Y) - this.r; if (e < d) { d = e; const h = Math.hypot(X, Y) || 1; nx = X / h; ny = Y / h; } };
        for (const w of this.W) near(w.x, w.y);
        for (let i = 0; i < SAW.hull.length; i += 4) { const [px, py] = SAW.hull[i]; near(F.ox + px * F.c - py * F.s, F.oy + px * F.s + py * F.c); }
        const lim = Math.sqrt(V.near ** 2 + 2 * V.dec * Math.max(0, d)), vn = -(wx * nx + wy * ny);
        if (vn > lim) { wx += (vn - lim) * nx; wy += (vn - lim) * ny; }
        wT = clamp(wT, -lim / 0.4, lim / 0.4);
      }
      // appoggiata al legno a catena ferma: si toglie la parte del movimento che lo attraverserebbe (rotazione compresa), il
      // resto scivola sulla corteccia
      if (this.touch) for (let it = 0; it < 4; it++) for (const w of this.W) if (w.con) {
        const un = wx * w.nx + wy * w.ny + (-w.nx * (w.y - F.oy) + w.ny * (w.x - F.ox)) * wT;
        if (un > 0) { wx -= un * w.nx; wy -= un * w.ny; }
      }
      // lo stesso per il corpo macchina contro la corteccia: ci si appoggia e ci scivola attorno
      if (this.contactBody && this.bn) { const un = wx * this.bn[0] + wy * this.bn[1]; if (un < 0) { wx -= un * this.bn[0]; wy -= un * this.bn[1]; } }
      let dx = wx - q0[0], dy = wy - q0[1]; const dm = Math.hypot(dx, dy), am = V.a * dt; if (dm > am) { dx *= am / dm; dy *= am / dm; }
      const dw = clamp(wT - q0[2], -V.aa * dt, V.aa * dt), vx = q0[0] + dx, vy = q0[1] + dy, w1 = q0[2] + dw, m = OP.M / dt;
      S[2] += ((dx * -F.s + dy * F.c) / dt - S[2]) * Math.min(1, dt / 0.03);
      S[1] += (-2 * V.sagZ * V.sagW * S[1] - V.sagW ** 2 * S[0] - V.sagC * V.sagW * clamp(S[2], -40, 40)) * dt; S[0] = clamp(S[0] + S[1] * dt, -V.sagMax, V.sagMax);
      // forze che danno proprio questa velocità (il baricentro è dietro i ramponi: traslare e girare insieme si influenzano)
      const gx = SAW.com[0] * ca - SAW.com[1] * sa, gy = SAW.com[0] * sa + SAW.com[1] * ca;
      this.kHand = 1e-6; Lx = Ly = 0; this.A = [this.x, this.y];
      Px = (m + OP.ch) * vx - m * q0[0] - m * gy * dw; Py = (m + OP.ch) * vy - m * q0[1] + m * gx * dw;
      this.kRot = OP.kr;
      La = ((OP.I / dt + OP.cr + OP.kr * dt) * w1 - OP.I / dt * q0[2] - m * gy * dx + m * gx * dy) / OP.kr;
    } else if (this.sag) this.sag[0] = this.sag[1] = this.sag[2] = 0;
    // La catena taglia e un dito tiene la motosega: verso il legno comanda la spinta (la distanza del dito, qui sopra); nelle
    // direzioni in cui il legno non la trattiene (lungo la barra, fuori dal taglio) la motosega resta sotto il dito, con la
    // forza con cui la si tiene davvero (150 N, 220 col corpo dietro). Prima anche lì andava solo a spinta e scivolava dietro al dito
    this.bodyR = this.contactBody ? 1.5 : Math.max(0, (this.bodyR || 0) - dt);
    this.trkF = null; this.turnFree = false;
    if (u.trk && !trk && !bore && !u.A && !this.stuck && !this.isGone) {
      const V = OP.trk, T = u.trk, q0 = this.q, sT = T.s ?? 1, ex = T.x0 + (T.x1 - T.x0) * sT - this.x, ey = T.y0 + (T.y1 - T.y0) * sT - this.y;
      const cap = brace ? OP.Fbody : OP.Fhold, acc = 0.7 * cap / OP.M, m = OP.M / dt, wx = T.vx + V.k * ex, wy = T.vy + V.k * ey;
      // si toglie la parte che entra nel legno (r): lì resta la spinta
      let fx = wx, fy = wy;
      for (let it = 0; it < 4; it++) for (const w of this.W) if (w.con) { const un = fx * w.nx + fy * w.ny; if (un > 0) { fx -= un * w.nx; fy -= un * w.ny; } }
      let rx = wx - fx, ry = wy - fy; const rm = Math.hypot(rx, ry), fm = Math.hypot(fx, fy);
      // la punta girata dal secondo dito: verso il legno è la leva (sopra); dove il legno non la trattiene segue il dito. Si gira
      // attorno all'impugnatura, che sta sotto l'altro dito
      if (T.turn) {
        const ea = T.a0 + (T.a1 - T.a0) * sT - this.a, aa = OP.Tlev / OP.I, wt = clamp(T.w + Math.sign(ea) * Math.min(V.ka * Math.abs(ea), Math.sqrt(1.4 * aa * Math.abs(ea))), -V.w, V.w), Gx = F.ox - 0.22 * ca - 0.12 * sa, Gy = F.oy - 0.22 * sa + 0.12 * ca;
        let hold = false;
        for (const w of this.W) if (w.con && (w.ny * (w.x - Gx) - w.nx * (w.y - Gy)) * wt > 1e-3 * Math.abs(wt)) { hold = true; break; }
        if (!hold) { const w1 = q0[2] + clamp(wt - q0[2], -aa * dt, aa * dt); La = ((OP.I / dt + OP.cr + this.kRot * dt) * w1 - OP.I / dt * q0[2]) / this.kRot; this.turnFree = true; }
      }
      // Ramponi o corpo contro la corteccia e dito più avanti: la catena tira la motosega contro il tronco e resterebbe appesa lì.
      // Se si preme soprattutto verso il legno chi taglia la trattiene e arretra (6 cm/s) quanto basta per seguire la curva del
      // tronco, e la presa scorre di altrettanto (slipA, metri); se si spinge in avanti i ramponi premono e basta
      // Col dito appena più indietro, premendo in giù, lungo il filo della barra si finisce comunque contro la corteccia: la motosega restava
      // appesa lì, a catena in moto e senza tagliare. Si arretra anche allora
      const al = ex * ca + ey * sa, tgx = fm > 1e-3 ? fx / fm : -ry / (rm || 1), tgy = fm > 1e-3 ? fy / fm : rx / (rm || 1), etg = ex * tgx + ey * tgy;
      const dogs = this.contactBody && (al > -0.004 || al > -0.03 && rm > 1e-4 && !!this.bn && etg * (tgx * this.bn[0] + tgy * this.bn[1]) < 0), back = dogs && rm > 1e-4 && al < 0.8 * (ex * rx + ey * ry) / rm;
      if (back && al > 0) this.slipA = al;
      if (back || !dogs) {
        let vx, vy, Pn = 0;
        if (rm > 1e-4) {
          rx /= rm; ry /= rm; Pn = Math.max(0, Px * rx + Py * ry);
          const tx = fm > 1e-3 ? fx / fm : -ry, ty = fm > 1e-3 ? fy / fm : rx, et = ex * tx + ey * ty, tb = tx * ca + ty * sa;
          const vt = back && Math.abs(tb) > 0.3 ? -0.06 / tb : T.vx * tx + T.vy * ty + Math.sign(et) * Math.min(V.k * Math.abs(et), Math.sqrt(2 * acc * Math.abs(et)));
          vx = vt * tx; vy = vt * ty;
        } else {
          const e = Math.hypot(ex, ey), g = e > 1e-9 ? Math.min(V.k, Math.sqrt(2 * acc / e)) : 0;
          vx = T.vx + g * ex; vy = T.vy + g * ey;
        }
        // appena staccata dalla corteccia ci torna piano, senza batterci contro
        const fw = vx * ca + vy * sa;
        if (this.bodyR > 0 && fw > 0.15) { vx -= (fw - 0.15) * ca; vy -= (fw - 0.15) * sa; }
        const vm = Math.hypot(vx, vy); if (vm > V.v) { vx *= V.v / vm; vy *= V.v / vm; }
        // forza che dà quella velocità nella direzione libera; quella verso il legno la decide il taglio
        const q0x = rm > 1e-4 ? q0[0] - (q0[0] * rx + q0[1] * ry) * rx : q0[0], q0y = rm > 1e-4 ? q0[1] - (q0[0] * rx + q0[1] * ry) * ry : q0[1];
        // (lo smorzamento delle braccia, OP.ch, qui non frena: accompagnano il movimento)
        let dx = vx - q0x, dy = vy - q0y; const Hm = m * Math.hypot(dx, dy);
        if (Hm > cap) { dx *= cap / Hm; dy *= cap / Hm; }
        const gx = SAW.com[0] * ca - SAW.com[1] * sa, gy = SAW.com[0] * sa + SAW.com[1] * ca, Hx = m * dx + OP.ch * (q0x + dx), Hy = m * dy + OP.ch * (q0y + dy);
        La += (-m * gy * dx + m * gx * dy) / this.kRot;
        Px = Pn * rx * (rm > 1e-4 ? 1 : 0) + Hx; Py = Pn * ry * (rm > 1e-4 ? 1 : 0) + Hy;
        this.trkF = Math.max(0, m * (dx * ca + dy * sa)); this.push = Pn;
        this.kHand = 1e-6; Lx = Ly = 0; this.A = [this.x, this.y];
      }
    }
    if (bore) {
      // avanti la spinta dosata, di traverso le mani tengono la motosega sulla linea in cui è entrata (fino a 220 N), i polsi l'angolo
      const { ax, ay } = bore, q0 = this.q, m = OP.M / dt, vl = -q0[0] * ay + q0[1] * ax, el = (this.x - bore.x) * ay - (this.y - bore.y) * ax;
      const vw = clamp(OP.trk.k * el, -0.6, 0.6), Hm = OP.Fbody * calma, H = clamp(m * (vw - vl) + OP.ch * vw, -Hm, Hm), P = bore.P;
      Px = P * ax - H * ay; Py = P * ay + H * ax;
      this.kHand = 1e-6; Lx = Ly = 0; this.A = [this.x, this.y]; this.push = P;
      // (coi polsi che forzavano l'angolo a catena ferma il puntale restava piantato: si raddrizza a catena in moto)
      this.kRot = OP.kr; La = clamp(bore.a - this.a, -OP.Tbore / OP.kr, OP.Tbore / OP.kr) * calma;
    }
    const fly = !trk && !bore && u.live != null && !u.A && !this.stuck && air && !this.inLog();
    if (fly) {
      const V = OP.live, q0 = this.q, m = jm0 > 1e-6 ? Math.min(1, u.live) : 0, dx = m ? jx0 / jm0 : 0, dy = m ? jy0 / jm0 : 0;
      // più svelta in giù che in su (solo dove il piano della barra è verticale)
      const V0 = LOG.vertical || !m ? V.side : 1 / Math.hypot(dx / V.side, dy / (dy > 0 ? V.up : V.down));
      let wx = dx * V0 * m, wy = dy * V0 * m, wT = u.wT || 0;
      // Dove le braccia non arrivano la motosega devia verso chi la porta: appena il corpo l'ha raggiunta torna sulla linea che la
      // leva le sta facendo fare (dev: di quanto ne è uscita, di traverso)
      const D = this.dev || (this.dev = [0, 0]), al = m ? D[0] * dx + D[1] * dy : 0;
      if (m) { D[0] -= al * dx; D[1] -= al * dy; } else D[0] = D[1] = 0;
      const Dm = Math.hypot(D[0], D[1]), rk = Dm > 1e-6 ? Math.min(6, 0.45 / Dm) : 0;
      wx -= rk * D[0]; wy -= rk * D[1];
      if (!this.isGone) {
        let d = 9, nx = 0, ny = 0;
        const near = (X, Y) => { const e = this.radial(X, Y) - this.r * 1.05 - 0.012; if (e < d) { d = e; const h = Math.hypot(X, Y) || 1; nx = X / h; ny = Y / h; } };
        for (const w of this.W) near(w.x, w.y);
        for (let i = 0; i < SAW.hull.length; i += 4) { const [px, py] = SAW.hull[i]; near(F.ox + px * F.c - py * F.s, F.oy + px * F.s + py * F.c); }
        const lim = Math.sqrt(V.near ** 2 + 2 * V.dec * Math.max(0, d)), vn = -(wx * nx + wy * ny);
        if (vn > lim) { wx += (vn - lim) * nx; wy += (vn - lim) * ny; }
        wT = clamp(wT, -lim / 0.5, lim / 0.5);
      }
      const cx = wx + rk * D[0], cy = wy + rk * D[1];
      if (u.bra) [wx, wy, wT] = arms(u.bra, wx, wy, wT, this.vz || 0);
      if (m) { const ex = wx - cx, ey = wy - cy, ea = ex * dx + ey * dy; D[0] += (ex - ea * dx) * dt; D[1] += (ey - ea * dy) * dt; }
      let ax = V.kv * (wx - q0[0]), ay = V.kv * (wy - q0[1]);
      const stop = ax * q0[0] + ay * q0[1] < 0, fm = stop ? V.Fstop : !LOG.vertical && ay > 0 ? V.Fup : V.F, f = Math.hypot(ax, ay);
      if (f > fm) { ax *= fm / f; ay *= fm / f; }
      // le mani spingono sul baricentro; la barra, che sporge davanti, resta un po' indietro quando si parte e prosegue
      // quando ci si ferma
      Px = ax + OP.ch * q0[0]; Py = ay + OP.ch * q0[1]; Lx = Ly = 0; this.A = [this.x, this.y];
      const gx = SAW.com[0] * F.c - SAW.com[1] * F.s, gy = SAW.com[0] * F.s + SAW.com[1] * F.c;
      const T = clamp(V.kw * err + V.cw * (wT - q0[2]), -V.T, V.T) - V.dip * (ay * F.c - ax * F.s) / OP.M;
      this.kRot = OP.kr;
      La = (T + OP.cr * q0[2] + gx * ay - gy * ax) / OP.kr;
    }
    if (!fly && this.dev) this.dev[0] = this.dev[1] = 0;
    const v0 = Math.hypot(this.q[0], this.q[1]);
    let q = this.stuck ? [0, 0, 0] : this.solve(F, Lx, Ly, La, run, veff, dt, Px, Py);
    // appoggio: la velocità con cui la motosega arriva sul legno (suono, scossa)
    if (air && this.touch && v0 > 0.15) this.hit = Math.max(this.hit || 0, v0 * (run ? 0.5 : 1));
    // nel legno chi taglia accompagna la punta alla stessa velocità dai due lati: verso il taglio già aperto non c'è niente
    // che la freni e scatterebbe via al doppio della velocità con cui taglia dall'altra parte (u.wMax, rad/s)
    if (u.wMax && !this.stuck && !this.turnFree && q[2] * La > 0 && Math.abs(q[2]) > u.wMax) {
      q = this.solve(F, Lx, Ly, La * u.wMax / Math.abs(q[2]), run, veff, dt, Px, Py);
      q[2] = clamp(q[2], -u.wMax, u.wMax);
    }
    if (this.stuck) for (const w of this.W) w.act = false;
    this.q = q;
    const x0 = this.x, y0 = this.y, a0 = this.a;
    this.x += q[0] * dt;
    this.y += q[1] * dt;
    // i polsi girano la barra al massimo di 60° per parte rispetto a chi taglia
    // Pianta in piedi: con la barra fuori dal legno chi taglia gira anche lui con i piedi (st: quanto si è girato rispetto
    // al lato scelto), quindi la barra può puntare in qualunque direzione, anche di nuovo verso la pianta dopo averla
    // attraversata. Nel legno i piedi restano fermi. Sotto i 60° torna a stare di fronte al lato scelto
    if (LOG.vertical && !this.inLog()) {
      const rel = this.a - (LOG.psi || 0), want = Math.abs(rel) <= 1.04 ? 0 : rel;
      this.st = clamp(this.st + clamp(want - this.st, -2.5 * dt, 2.5 * dt), rel - 1.05, rel + 1.05);
    }
    const psi = (LOG.psi || 0) + this.st;
    this.a = clamp(this.a + q[2] * dt, psi - 1.05, psi + 1.05);
    if (Math.abs(this.a - psi) >= 1.05) this.q[2] = 0;
    // perno della rotazione voluta: con i ramponi sulla corteccia si ruota su di loro; con il puntale piantato nel legno
    // (taglio di punta) l'operatore fa girare la motosega attorno al puntale, come nella tecnica vera. Le mani seguono
    // la rotazione attorno a quel perno, così non la contrastano.
    const da = this.a - a0;
    if (Math.abs(da) > 1e-9) {
      let px = this.x, py = this.y;
      const noseIn = !this.contactBody && this.W.some((w, i) => w.con && SAMPLES[i].kind === 1);
      if (noseIn) { px = x0 + SAW.noseX * Math.cos(a0) - SAW.noseY * Math.sin(a0); py = y0 + SAW.noseX * Math.sin(a0) + SAW.noseY * Math.cos(a0); }
      const c = Math.cos(da), sn = Math.sin(da), tx = this.A[0] - px, ty = this.A[1] - py;
      this.A = [px + tx * c - ty * sn, py + tx * sn + ty * c];
    }
    // rotazione attorno ai ramponi (origine): spostamento dell'origine dovuto alla rotazione del sistema
    this.kickStep(dt, q);
    F = this.frame();
    this.place(F);
    // vincoli: il corpo macchina (ramponi compresi) non entra nel tronco; la barra non entra nel terreno
    this.contactBody = this.bodyConstraint(F, dt);
    // i ramponi toccano a tratti: chi trattiene la motosega non molla a ogni sobbalzo (altrimenti a immagini fitte il taglio si pianta)
    this.bodyT = this.contactBody ? 0.35 : Math.max(0, (this.bodyT || 0) - dt);
    F = this.frame();
    this.place(F);
    let low = 1e9, lowB = 1e9;
    for (const w of this.W) lowB = Math.min(lowB, w.y);
    for (const [bx, by] of [[SAW.box[0], SAW.box[2]], [SAW.box[1], SAW.box[2]]]) low = Math.min(low, F.oy + bx * F.s + by * F.c);
    // il terreno nel piano di taglio (solo per il tronco orizzontale: per la pianta in piedi il terreno è sotto il piano)
    // il corpo macchina ci poggia; la catena invece ci entra di 2 cm (e perde il filo)
    const ground = LOG.dig ? -LOG.cy - LOG.dig : -LOG.cy + 0.012, giuB = -LOG.cy - 0.02 - lowB, giu = Math.max(ground - low, giuB);
    this.soil = !LOG.vertical && lowB < -LOG.cy;
    this.soilL = 0; if (this.soil && this.v > 1) for (let i = 0; i < this.W.length; i++) if (this.W[i].y < -LOG.cy) this.soilL += SAMPLES[i].w; // metri di barra nella terra
    SAW.zT = SAW.tira && this.slot && !this.slot.sep ? 110 * Math.abs(SAW.tira) * Math.min(1, this.slot.p) : 0;
    this.low = !LOG.vertical && giu > -1.5e-3; // posata a terra
    if (!LOG.vertical && giu > 0) { this.y += giu; this.q[1] = Math.max(0, this.q[1]); F = this.frame(); this.place(F); }
    // con la catena ferma la barra non entra nel legno intero, ma si può sempre tirare fuori: si annulla solo un
    // movimento che aumenta il legno intero sotto la barra
    if (!run && this.overlap(F) > this.lastOverlap + 2) {
      // tirata indietro lungo sé stessa la barra esce anche a catena ferma: sfila nel solco già aperto, scostandosi di
      // 1-2 mm dalla parete che tocca. Prima bastava sfiorarla e restava dentro
      const g = a0 + SAW.axis, bx = -Math.cos(g), by = -Math.sin(g), out = Math.max(0, q[0] * bx + q[1] * by) * dt;
      let best = 1e9, at = 0;
      this.a = a0;
      if (out > 0) for (const e of [0, 1e-3, -1e-3, 2e-3, -2e-3]) {
        this.x = x0 + bx * out - by * e; this.y = y0 + by * out + bx * e;
        const o = this.overlap(this.frame());
        if (o < best) { best = o; at = e; }
      }
      this.x = x0 + (out > 0 ? bx * out - by * at : 0); this.y = y0 + (out > 0 ? by * out + bx * at : 0);
      this.q = [bx * out / dt, by * out / dt, 0]; F = this.frame(); this.place(F);
    }
    this.lastOverlap = run ? 0 : this.overlap(F);
    // Col dito fermo la pressione resta: chi taglia non tiene le mani ferme nello spazio, tiene la spinta e accompagna
    // la motosega mentre affonda nel legno. Quindi, nel legno, il punto delle mani avanza quanto avanza la motosega
    // nella direzione in cui il dito spingeva (u.Fdir), e solo se in quella direzione c'è ancora spinta: la distanza fra
    // dito e motosega, cioè la spinta, resta quella. Gli spostamenti di lato non si seguono: le mani continuano a tenere
    // contro la catena che tira la motosega verso il tronco. Spostare il dito oltre aumenta la spinta, tornare
    // indietro la toglie.
    if (u.A && u.Fdir && !air) {
      const ux = u.Fdir[0], uy = u.Fdir[1], adv = (this.x - x0) * ux + (this.y - y0) * uy;
      const lead = (this.A[0] - this.x) * ux + (this.A[1] - this.y) * uy;
      if (adv > 0 && lead > 0) { this.A[0] += adv * ux; this.A[1] += adv * uy; }
    }
    // stessa cosa per la leva: se le dita sono ruotate oltre la barra (più di ~1°) e la barra gira in quel verso,
    // l'inclinazione voluta la accompagna e la coppia resta quella (dita ferme = leva costante). Sotto il grado non si
    // accompagna nulla: le piccole oscillazioni della barra non devono trascinare via l'inclinazione.
    if (u.A && !air && u.aT != null && Math.abs(err) > 0.02) {
      const da = this.a - a0;
      if (da * err > 0) this.aTgt = clamp(this.aTgt + da, psi - 1.05, psi + 1.05);
    }
    // taglio: il legno sotto l'inviluppo dei denti sparisce
    let removed = 0;
    if (run && !this.isGone && (this.phi || (this.z < LOG.end - 0.005 && this.z > LOG.start + 0.005))) {
      if (!this.slot && this.cutsWood(F) && this.cuts.reduce((n, c) => n + (LOG.rAt && c.sep ? 0 : 1), 0) < (LOG.rAt ? 14 : 16)) {
        if (sn < 0) { const E = this.E, f = this.phi; this.phi = f - Math.PI; this.E = planeBasis(LOG.psi || 0, this.phi); this.slot = new Slot(this, this.z); this.phi = f; this.E = E; this.Tm = mappa(this.slot.E, E); } else this.slot = new Slot(this, this.z);
        this.cuts.push(this.slot);
        this.cuts.sort((a, b) => a.z - b.z);
      }
      const Tm = this.Tm, chi = this.passata(F); if (this.slot && !this.slot.sep) removed = Tm ? this.slot.fill(this.poly(F).map(([x, y]) => [Tm[0] * x + Tm[1] * y, Tm[2] * x + Tm[3] * y]), Math.atan2(Tm[2] * Math.cos(this.a) + Tm[3] * Math.sin(this.a), Tm[0] * Math.cos(this.a) + Tm[1] * Math.sin(this.a)), this.clk = (this.clk || 0) + dt, chi) : LOG.lato < 0 ? this.slot.fill(this.poly(F).map(([x, y]) => [-x, y]), Math.PI - this.a, this.clk = (this.clk || 0) + dt, chi) : this.slot.fill(this.poly(F), this.a, this.clk = (this.clk || 0) + dt, chi);
    }
    // forze di taglio sulla catena e trucioli (volume, spessore, punto in cui la catena esce dal legno)
    let Fc = 0, Fn = 0, vol = 0, vn = 0, dsum = 0, Lsum = 0, Fr = 0;
    const sp = this.sp, K = 1e3 * SAW.s / veff, W = this.W;
    if (run) for (let i = 0; i < W.length; i++) {
      const w = W[i];
      if (!w.act || w.un <= 0) continue;
      const d = K * w.un, f = cutLaw(sp, d), L = SAMPLES[i].w;
      Fc += f.fc * L * w.h; Fn += f.fc * L * (w.h - 1); Fr += (SAW.cE + 0.5 * SAW.zT) * Math.min(1, d / 1e-3) * L * w.h;
      Lsum += L;
      const dv = w.un * L * SAW.kerf * dt;
      vol += dv; if (w.h > 1.2) vn += dv;
      dsum += dv * d;
      // il truciolo viaggia con la catena finché la catena non esce dal legno
      let e = i;
      while (e < W.length - 1 && this.radial(W[e].x, W[e].y) < this.r * 1.02) e++;
      const o = this.chips.get(e) || { vol: 0, d: 0 };
      o.vol += dv;
      o.d += dv * d;
      this.chips.set(e, o);
    }
    this.Fc = Fc; this.striscia = Fr * this.v; // W persi dallo spigolo consumato che striscia sul legno: lo scaldano finché fuma
    // parte dello sforzo dovuta ai nodi, e parte dei trucioli che viene da lì
    this.knot = Fc > 0 ? Fn / Fc : 0; this.knotV = vol > 0 ? vn / vol : 0;
    if (this.slot && Lsum > 0) this.slot.adv += 1e3 * vol / (SAW.kerf * Lsum);
    if (this.slot && vol > 0) this.slot.lati |= LOG.lato > 0 ? 1 : 2; // da che parti è stato tagliato
    this.d0 = vol > 0 ? dsum / vol : 0;
    this.contact = this.touch && run && Fc > 0;
    this.drive(dt, th, Fc);
    this.bog = this.contact && this.v > 0.3 && this.ne < SAW.nTq;
    this.slip = this.touch && th > 0.3 && this.v <= 0.3;
    this.load = this.contact ? (SAW.F0 + SAW.kCH * Fc) * this.v / SAW.pMax : 0;
    if (this.contact) this.time += dt;
    // resistenza del legno rimasto
    const slot = this.slot;
    this.breakNow = false;
    if (slot) {
      const M = momentAt(this, slot.z);
      this.moment = M;
      if (!slot.sep) {
        const lig = slot.ligament();
        slot.lig = lig;
        this.kerf = lig.A > 0 ? kerfRotation(this, lig, M) : 0;
        this.pinch(slot, M, lig);
        const c = M > 0 ? lig.yc - lig.bot : lig.top - lig.yc;
        // tronco retto da tutte e due le parti col cuneo in cima al taglio: in alto le facce premono sul cuneo, in basso la striscia rimasta è
        // solo tirata (forza = momento / distanza dal cuneo) e tiene fin quasi all'ultima fibra. Altrimenti si piega da sola
        const sag = !LOG.vertical && M > 0 && slot.wedge && lig.top < -0.6 * this.r;
        // due tagli dalle due parti non combaciano mai (vedi sfasa): la striscia fra i due è tirata di sbieco e si piega, quindi cede prima
        const alta = Math.max(1e-3, lig.top - lig.bot), ecc = sag && slot.lati === 3 ? 1 + 6 * (slot.due ? Math.max(5e-4, Math.abs(slot.scarto(slot.giunto * (slot.da === 1 ? -1 : 1), lig.yc))) : 0.003) / Math.max(5e-4, Math.min(alta, lig.A / alta)) : 1;
        // leva: momento del cuneo battuto in cima (vedi spezzaFondo in main.js)
        const sigma = lig.A > 0 ? slot.leva ? slot.leva * Math.max(lig.top - lig.yc, lig.yc - lig.bot) / Math.max(lig.I, 1e-18) : sag ? ecc * Math.abs(M) / (1.7 * this.r) / lig.A : Math.abs(M) * c / Math.max(lig.I, 1e-18) : Infinity;
        // pianta, taglio inclinato: il peso spinge il fusto giù lungo il piano, meno l'attrito (0,4). La striscia rimasta
        // cede di taglio (~1/3 della resistenza a flessione, stima); sotto mezzo cm² si strappa comunque
        const slip = LOG.vertical && slot.tilted && lig.A < Math.max(5e-5, (this.treeW || 0) * (Math.sin(Math.abs(slot.phi)) - 0.4 * Math.cos(slot.phi)) / (this.sp.mor / 3));
        // le ultime fibre non si rompono tutte insieme: la striscia regge finché è tutta al limite (momento plastico, una
        // volta e mezzo quello elastico di una sezione rettangolare). Un pezzo che sporge comincia a piegarsi prima, quando il legno verde
        // si schiaccia dal lato compresso (poco oltre metà di quel momento): da lì in poi lo segue Body.foldStep
        const hang = !LOG.vertical && M < 0 && lig.A > 0 && lig.yc < 0;
        if (sigma >= (hang ? 0.8 : 1.5) * this.sp.mor || lig.A <= 0 || slip) {
          // Mc: momento plastico della striscia rimasta; A: la sua area
          slot.fold = hang ? { y: lig.yc, t: Math.max(1e-3, lig.top - lig.bot), M: Math.abs(M) * Math.max(1, 1.5 * this.sp.mor / sigma), A: lig.A } : null;
          this.torn = slot.torn = lig.A > 0 ? Math.min(lig.top - lig.bot, lig.A / Math.max(1e-3, lig.top - lig.bot)) * 1e3 : 0; // spessore: una striscia in piedi (taglio dai due lati) è alta ma sottile
          slot.tear();
          slot.breakM = M;
          this.breakNow = true;
        }
      } else if (LOG.scene === 'terra') this.pinch(slot, slot.breakM || M, null);
      else { this.pinchN = this.pinchF = 0; this.stuck = false; }
    } else { this.pinchN = this.pinchF = 0; this.stuck = false; }
  }
  // il corpo macchina (scatola dei ramponi e del carter, sistema della motosega) contro il tronco: la motosega si
  // sposta fuori (i ramponi appoggiano sulla corteccia)
  bodyConstraint(F, dt = 1 / 240) {
    if (this.isGone) return false;
    const c = F.c, s = F.s, H = SAW.hull;
    // punto del corpo macchina più dentro il tronco (contorno dalla scansione, sistema della motosega)
    let best = 0, bx = 0, by = 0, nx = 0, ny = 0, hx = 0, hy = 0;
    for (let i = 0; i < H.length; i++) {
      const px = H[i][0], py = H[i][1], X = F.ox + px * c - py * s, Y = F.oy + px * s + py * c, d = Math.hypot(X, Y);
      if (this.phi || this.voids.length || this.above) {
        // piano inclinato: distanza dalla corteccia nel piano (ellisse), lungo la discesa più ripida
        const E = this.E, xh = E[0] * X + E[3] * Y, yh = E[1] * X + E[4] * Y, zh = this.z + E[2] * X + E[5] * Y, rh = Math.hypot(xh, yh);
        if (rh < 1e-9 || rh > this.r * (1.02 + this.big) + 0.02 || (this.above && over(this.above, xh, yh, zh) > 0) || this.voids.some((v) => inVoid(v, xh, yh, zh))) continue;
        let th = Math.atan2(yh, xh);
        if (th < 0) th += 2 * Math.PI;
        const gx = (xh * E[0] + yh * E[1]) / rh, gy = (xh * E[3] + yh * E[4]) / rh, g = Math.hypot(gx, gy), pen = (this.prof(th, zh) - rh) / Math.max(g, 0.2);
        if (pen > best && g > 1e-6) { best = pen; nx = gx / g; ny = gy / g; hx = px; hy = py; }
        continue;
      }
      let t = Math.atan2(Y, LOG.lato * X);
      if (t < 0) t += 2 * Math.PI;
      const pen = this.prof(t, this.z) - d;
      if (pen > best && d > 1e-9) { best = pen; nx = X / d; ny = Y / d; hx = px; hy = py; }
    }
    if (best <= 0) return false;
    this.bn = [nx, ny];
    // spinta fuori dal tronco lungo il raggio; la velocità verso il tronco si annulla
    this.x += nx * best;
    this.y += ny * best;
    const vn = this.q[0] * nx + this.q[1] * ny;
    // corpo macchina che batte sulla corteccia: rimbalza appena (restituzione ~0,25)
    if (vn < -0.2 && !this.bodyT) { this.hit = Math.max(this.hit || 0, -vn); this.q[0] -= 1.25 * vn * nx; this.q[1] -= 1.25 * vn * ny; }
    else if (vn < 0) { this.q[0] -= vn * nx; this.q[1] -= vn * ny; }
    // attrito sulla corteccia: la velocità di scivolamento del punto di contatto cala quanto permette la spinta contro
    // il tronco (velocità normale tolta in questo passo, compresa la penetrazione corretta). I ramponi (davanti, gli
    // ultimi 3,5 cm) fanno presa contro la trazione verso l'alto e in avanti e scendono più facilmente; il fondo del
    // carter scivola (~0,3)
    const rcx = hx * c - hy * s, rcy = hx * s + hy * c;
    const sg = nx >= 0 ? -1 : 1, tx = -ny * sg, ty = nx * sg;
    const vtx = this.q[0] - this.q[2] * rcy, vty = this.q[1] + this.q[2] * rcx, vt = vtx * tx + vty * ty;
    // scendendo chi taglia preme di più e ne compensa circa metà: vale anche per lo spigolo in basso del carter, che è quello che tocca per primo
    const mu = vt > 0 ? (hx > -0.06 ? SAW.muSpikesDown : 0.5 * SAW.muBody) : hx > -0.035 ? SAW.muSpikes : SAW.muBody;
    // mentre taglia la velocità la decide il legno (quasi come in un fluido denso): l'attrito toglie solo la sua parte di spinta. A colpetti,
    // togliendo tutta la velocità a ogni tocco, il taglio andava a metà
    const quota = this.contact && vt > 0 && this.push > 5 ? clamp(mu * (this.Fc + (this.trkF || 0) + 20) / this.push, 0, 1) : 1;
    const dvn = Math.max(-vn, 0) + Math.min(best / dt, 0.5), dv = Math.sign(vt) * Math.min(quota * Math.abs(vt), mu * dvn);
    this.q[0] -= dv * tx;
    this.q[1] -= dv * ty;
    this.x -= dv * tx * dt;
    this.y -= dv * ty * dt;
    this.bodyX = hx;
    return true;
  }
  // celle di legno intero sotto l'inviluppo dei denti
  overlap(F) {
    if (!this.inLog()) return 0;
    // ferma, non si ricalcola
    const s = this.slot, K = [F.ox, F.oy, F.c, F.s, this.z, this.phi, this.psi || 0, LOG.lato, s ? s.ver : -1, s ? s.z : 0, this.voids.length, this.above ? 1 : 0, this.isGone ? 1 : 0, this.r, this.prof.chiave ? this.prof.chiave() : 0], M = this.sovra; if (M && this.prof.chiave && M.s === s && M.K.every((v, i) => v === K[i])) return M.n;
    const n = this.conta(F); this.sovra = { K, s, n }; return n;
  }
  conta(F) {
    const P = this.poly(F), hc = this.hc, R2 = this.phi ? 1e9 : this.rOut2;
    let y0 = 1e9, y1 = -1e9, n = 0;
    for (const p of P) { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
    y0 = Math.max(y0, -this.G);
    y1 = Math.min(y1, this.G);
    for (let y = y0 + hc / 2; y < y1; y += hc) {
      if (y * y >= R2) continue; let xl = 1e9, xr = -1e9;
      for (let e = 0; e < P.length; e++) {
        const a = P[e], b = P[(e + 1) % P.length];
        if ((a[1] - y) * (b[1] - y) > 0 || a[1] === b[1]) continue;
        const x = a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
        xl = Math.min(xl, x);
        xr = Math.max(xr, x);
      }
      const xm = Math.min(this.G, Math.sqrt(R2 - y * y)), x0 = Math.max(xl, -this.G) + hc / 2; // fuori dal tronco non c'è niente da contare
      for (let x = x0 + Math.max(0, Math.floor((-xm - x0) / hc)) * hc; x < Math.min(xr, xm); x += hc) if (this.wood(x, y)) n++;
    }
    return n;
  }
  // l'inviluppo dei denti copre legno intero?
  cutsWood(F) {
    for (const w of this.W) if (this.wood(w.x - w.nx * 0.002, w.y - w.ny * 0.002)) return true;
    const P = this.poly(F);
    let cx = 0, cy = 0;
    for (const p of P) { cx += p[0] / P.length; cy += p[1] / P.length; }
    return this.wood(cx, cy);
  }
  farFromSupports() {
    return LOG.supports.every((s) => Math.abs(this.z - s) > LOG.keep);
  }
};
