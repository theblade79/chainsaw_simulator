// Taglio 3D — tappa 1: ambiente da foto, tronco con materiali scansionati, barra e catena vere, fisica in metri.
import * as THREE from 'three';
import { fondale } from './fondale.js';
import { SCARTO, clearBody, planeBasis, OP, inVoid, SAW, species, KH, LOG, Saw, SCENES, setScene, setSaw, segMass, segmentAt } from './physics.js';
import { Motosega, MOTO, ORDINE, percorso } from './motosega.js';
import { DATI } from './moto-dati.js';
import { wedgeBody, Body } from './body.js';
import { Sawdust, SHADE, chipPatch, corpoMoto } from './sawdust.js';
import { Fumo } from './fumo.js';
import { Avviamento } from './avviamento.js';
import { SCINTILLA } from './cordino.js';
import { Freno } from './freno.js';
import { Crollo } from './crollo.js';
import { noiseTile, VN_GLSL, VN_NZ, FBM_NZ, skyTurn, luceFoglie } from './luce.js';
import { TreeFall, section, sweep } from './fall.js';
import { Haptics, Gyro, framed, vibraMoto } from './sensori.js';
import { Girata, GT, presaGT } from './giro.js';
import { Giratronchi } from './giratronchi.js';
import { GiroFune } from './girofune.js';
import { LV } from './tirfor.js';
import { SHAPE, heightOf, trunkAt, crownAt, isBroad, sprayTexture, treeParts, stubMesh, branchMesh, cardMesh, branchColor, breakBranch, dropBranch, takeBranches } from './chioma.js';
import { Hand, dir } from './mano.js';
import { caricaErbe } from './sottobosco.js';
import { Bosco, loadFern, noiseMap, NORTH, BARK_GLSL, barkMap, barkNormal } from './bosco.js';
import { Urti, neighbour } from './urti.js';
import { Operatore } from './operatore.js';
import { OmbraCielo } from './ombra.js';
import { Ritirata, RIT } from './ritirata.js';
import { Traversa, TRA, SOPRA, strada, lontano, Linea, davantiA } from './traversa.js';
import { Attrezzi, lerpM } from './attrezzi.js';
import { forza } from './cunei.js';
import { Lavoro } from './lavoro.js';
import { Prove } from './prove.js';
import { Tiro } from './tiro.js';
import { Prova } from './prova.js';
import { Affilatura } from './affila.js';
import { Ramo, raggiRami, pendenza, curva } from './rami.js';
import { Sramatura, ZONE } from './srama.js';
import { Rami3D, colletto, BUCO } from './rami3d.js';
import { Tocco, punto, segPx } from './tocco.js';
import { Manichino, Passaggio, Volata } from './colpito.js';
import { Corpo, giro as sraGiro } from './srama-corpo.js';
import { Filo, R0 as FILO0 } from './filo.js';
import { Legna, TAGLIE, CEPPO } from './legna.js';
import { carattere, pronta, forma, collare, monconi, disegna, libera, altezza, spessoreMuschio, conCorteccia, newCarU, contorno, durezza, metti, dado, CAR_PARS, CAR_BASE, CAR_NODO, CAR_SOPRA, CAR_SPEC, carNorm, fotoU, setAniso as carAniso } from './carattere.js';
import { CODICE, INTERO2, SCARTO_GLSL, orlo, corone, ritaglia, bordo as bordoGr, strisce as strisceGr, geo as geoGr } from './scarto.js';
import { legnoU, LEGNO_GLSL, LEGNO_VERT, LEGNO_MAIN, LEGNO_SPEC, fascioGeo, strappo, load as legnoTex, setAniso, PESI } from './legno.js';

const $ = (s) => document.querySelector(s);
// numero di versione (?v=… nell'indirizzo di questo file, messo da tools/versione.py nella copia su GitHub): lo stesso
// numero va sugli altri file, così il browser scarica subito quelli nuovi dopo un aggiornamento
const VER = new URL(import.meta.url).searchParams.get('v');
const ver = (u) => VER ? u + '?v=' + VER : u;
// motosega in uso (vedi motosega.js): si ricorda l'ultima scelta
let motoId = 'media';
try { const v = localStorage.getItem('taglio3d.motosega'); if (MOTO[v]) motoId = v; } catch { /* niente memoria */ }
setSaw(MOTO[motoId], DATI[motoId], percorso(motoId));
// accensione: a mano col cordino, o motore sempre acceso (menu). acceso: il motore gira
let accMano = true, acceso = false, avv = null, aff = null; const avvV = { y: 0, p: 0, z: 1 };
try { accMano = localStorage.getItem('taglio3d.accensione') !== 'auto'; } catch { /* niente memoria */ } acceso = !accMano;
// misure della pagina. Non innerWidth/innerHeight: su alcuni telefoni, dopo un cambio di forma dello schermo (rotazione,
// finestra ridotta), restano quelle di una pagina più larga del vero e i comandi finiscono fuori posto
let vW = 0, vH = 0;
const readSize = () => { vW = document.documentElement.clientWidth || innerWidth; vH = document.documentElement.clientHeight || innerHeight; };
const vw = () => vW, vh = () => vH;
readSize(); addEventListener('resize', readSize, true); window.visualViewport && visualViewport.addEventListener('resize', readSize);
const clamp2 = (x, a, b) => Math.max(a, Math.min(x, b));
const rand = Math.random;
const NAMES = species.map((s) => s.name);
// dimensione reale coperta da una ripetizione della corteccia (m; tileV lungo il tronco) e rilievo della corteccia (m).
// Quercia: "Jolcham Oak Bark 01" di Poly Haven (CC0), foto di 1 x 2 m.
// inner: colore della corteccia interna dove la corteccia si stacca (sRGB). Abete: misurato sulla foto dell'ambiente
// (tronchi d'abete con la corteccia rovinata); faggio e quercia: stime. chip: larghezza massima delle scheggiature
// della corteccia ai bordi del taglio (stima; più larghe dove la catena esce dal legno)
const BARK = [
  { tile: 0.32, relief: 0.004, ring: 0.008, inner: [189, 134, 96], chip: 0.010 },
  { tile: 0.35, relief: 0.0012, ring: 0.005, inner: [196, 178, 128], chip: 0.004 },
  { tile: 1.0, tileV: 2.0, relief: 0.009, ring: 0.016, inner: [160, 95, 65], chip: 0.016 },
  // pino: "Pine Bark"; castagno: "Bark Brown 02"; frassino: "Tree Bark 03"; ciliegio: "Sakura Bark"; platano: "Japanese
  // Sycamore" (tutte Poly Haven, CC0; castagno e frassino sono cortecce simili, non della stessa specie). Preparate da
  // scripts/cortecce.py: ritaglio di circa 1 m richiuso ad anello. Rilievo, spessore, colori interni e schegge: stime
  { tile: 1.0, tileV: 2.0, relief: 0.011, ring: 0.014, inner: [196, 118, 76], chip: 0.015 },
  { tile: 1.0, tileV: 1.0, relief: 0.011, ring: 0.013, inner: [172, 118, 80], chip: 0.014 },
  { tile: 1.0, tileV: 1.0, relief: 0.008, ring: 0.010, inner: [205, 186, 142], chip: 0.010 },
  { tile: 1.0, tileV: 1.6, relief: 0.002, ring: 0.006, inner: [178, 98, 62], chip: 0.006 },
  { tile: 1.1, tileV: 2.2, relief: 0.003, ring: 0.006, inner: [202, 182, 132], chip: 0.005 },
  // betulla, larice, acero di monte, robinia: foto CC0 di tronchi di quelle specie (iNaturalist), srotolate e cucite; rilievo ricavato dalla
  // foto (scripts/cortecce_foto.py). Spessore, colori interni e schegge: stime
  { tile: 0.8, tileV: 0.67, relief: 0.0045, ring: 0.008, inner: [188, 122, 80], chip: 0.008 },
  { tile: 0.715, tileV: 0.521, relief: 0.010, ring: 0.018, inner: [178, 96, 70], chip: 0.014 },
  { tile: 0.48, tileV: 1.191, relief: 0.003, ring: 0.007, inner: [206, 170, 124], chip: 0.007 },
  { tile: 0.738, tileV: 0.718, relief: 0.014, ring: 0.016, inner: [192, 164, 108], chip: 0.016 }
];
// ripetizioni intere attorno al tronco: la foto si allarga o si stringe un po' ma non resta la riga di giunzione
const barkRep = (k, r) => Math.max(1, Math.round(2 * Math.PI * r / BARK[k].tile));
for (const b of BARK) b.tileV = b.tileV || b.tile;
// Colore del legno appena tagliato: quello delle sezioni (tex/*_sez.jpg, riflettanza del legno verde; abete: L* 78, a* 5, b* 22,
// stima: il legno secco e piallato misura L* 80-85, quello fresco, umido e segato, è un po' più scuro)

// ---------------------------------------------------------------- renderer e scena
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.AgXToneMapping;
// AgX con esposizione x1,41 riproduce lo sviluppo della foto (misurato confrontando HDR e foto: scarto 0,053)
renderer.toneMappingExposure = 1.41;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
// Sistema del tronco: x verso il tronco, y in su nel piano di taglio, z lungo l'asse. Per il tronco orizzontale coincide
// col mondo; per la pianta in piedi è girato di -90° attorno a x: l'asse va in su e il piano di taglio è orizzontale
// (y del piano = -z del mondo, cioè alla sinistra di chi taglia stando dalla parte delle x negative)
const frameG = new THREE.Group();
scene.add(frameG);
const camera = new THREE.PerspectiveCamera(45, 1, 0.02, 200);
// schede grafiche di fascia media di qualche anno fa (per esempio la Mali-G68 dei Galaxy A53 e A54): si parte più leggeri
const gpuName = (() => { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); })();
const slowGpu = /Mali-(G3|G5|G6[0-8]|G7[0-2]|T)|Adreno[^0-9]*[3-6]\d\d|PowerVR/i.test(gpuName);
const maxAniso = Math.min(slowGpu ? 4 : 16, renderer.capabilities.getMaxAnisotropy());
const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);

// ---------------------------------------------------------------- caricamento
const manager = new THREE.LoadingManager();
const texLoader = new THREE.TextureLoader(manager);
const bar = $('#loadbar');
manager.onProgress = (u, a, b) => bar && (bar.style.width = (100 * a / b) + '%');
function tex(url, srgb = false, repeat = true) {
  const t = texLoader.load(url);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso;
  return t;
}
function image(url) {
  return new Promise((ok, no) => {
    const im = new Image();
    im.onerror = () => { manager.itemEnd(url); no(new Error(url)); };
    manager.itemStart(url);
    im.onload = () => { manager.itemEnd(url); ok(im); };
    im.src = url;
  });
}

// ---------------------------------------------------------------- ambiente: foto a 360° di una radura in un bosco di abeti
// Poly Haven, "Niederwihl Forest" (CC0): luce dall'HDR, sfondo dalla foto sviluppata, proiettata sul terreno
const PHOTO_H = 1.7;
const bgTex = tex(renderer.capabilities.maxTextureSize >= 8192 && !mobile ? 'tex/bg6k.jpg' : 'tex/bg4k.jpg', true, false);
bgTex.generateMipmaps = false;
bgTex.minFilter = THREE.LinearFilter;
const sky = new THREE.Mesh(fondale(PHOTO_H), new THREE.MeshBasicMaterial({ map: bgTex, side: THREE.DoubleSide }));
sky.position.y = PHOTO_H - 0.005;
sky.material.toneMapped = false;
// pianta in piedi: il terreno è vero (bosco.js) e la foto fa solo da sfondo lontano, su una sfera semplice: gli alberi
// restano dritti anche guardando da qualche metro di distanza
const skyFar = sky.geometry, skyNear = new THREE.SphereGeometry(90, 64, 40).scale(1, 1, -1);
sky.rotation.y = 2.35;
sky.material.depthWrite = false; sky.renderOrder = -5;
scene.add(sky);
// la luce HDR è salvata come PNG senza perdita: mantissa RGB a sinistra, esponente comune a destra (errore < 0,4%)
image('tex/luce_rgbe.png').then((im) => {
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data, W = im.width / 2, H = im.height;
  const f = new Uint16Array(W * H * 4), half = THREE.DataUtils.toHalfFloat;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = (y * 2 * W + x) * 4, k = Math.pow(2, d[(y * 2 * W + W + x) * 4] - 128) / 255, o = ((H - 1 - y) * W + x) * 4;
    f[o] = half(d[a] * k);
    f[o + 1] = half(d[a + 1] * k);
    f[o + 2] = half(d[a + 2] * k);
    f[o + 3] = half(1);
  }
  const hdr = new THREE.DataTexture(f, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  hdr.colorSpace = THREE.LinearSRGBColorSpace;
  hdr.magFilter = hdr.minFilter = THREE.LinearFilter;
  hdr.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromEquirectangular(hdr).texture;
  scene.environmentRotation.y = sky.rotation.y;
  hdr.dispose();
  pm.dispose();
});

// ---------------------------------------------------------------- ombre di contatto (cielo coperto: ombre morbide sotto gli oggetti)
const CS = { w: 4, h: 4, res: mobile ? 256 : 512, opacity: 1 };
const shadowGroup = new THREE.Group();
shadowGroup.position.y = 0.002;
scene.add(shadowGroup);
const rtShadow = new THREE.WebGLRenderTarget(CS.res, CS.res);
rtShadow.texture.generateMipmaps = false;
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(CS.w, CS.h).rotateX(Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: rtShadow.texture, opacity: CS.opacity, transparent: true, depthWrite: false }));
shadowPlane.renderOrder = 1;
shadowPlane.scale.y = -1;
shadowGroup.add(shadowPlane);
// secondo riquadro, più piccolo, per chi si allontana dal ceppo
const rtShadow2 = new THREE.WebGLRenderTarget(CS.res, CS.res), CS2 = 3.2;
rtShadow2.texture.generateMipmaps = false;
const shadow2 = new THREE.Mesh(new THREE.PlaneGeometry(CS2, CS2).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: rtShadow2.texture, transparent: true, depthWrite: false, color: 0 }));
shadow2.renderOrder = 1; shadow2.scale.y = -1; shadow2.position.y = 0.002; shadow2.visible = false;
scene.add(shadow2);
let csSig = '', csAge = 9;
function shadowMoved(dt) {
  csAge += dt;
  const q = (v, k) => Math.round(v * k), sig = [q(rig.x, 500), q(rig.y, 500), q(rig.z, 500), q(rig.a + rig.kd, 300), q(rig.phi, 300), q(LOG.psi || 0, 300), LOG.lato, revision, crollo ? q(crollo.t, 100) : 0, LOG.scene, woodOn && !saw.visible, oper.on ? [q(oper.p[0], 60), q(oper.p[1], 60), q(oper.p[2], 60), ...['L', 'R'].map((k) => [q(oper.feet[k].x, 60), q(oper.feet[k].z, 60), q(oper.feet[k].up, 60)])].join() : 0].join();
  if (sig === csSig && csAge < 0.4 && !slide && !(tree && tree.phase !== 'su') && !pieces.some((p) => !p.body.asleep)) return false;
  csSig = sig; csAge = 0; return true;
}
// La luce del cielo coperta da ogni oggetto si calcola (ombra.js), in tutte le scene
const ombra = new OmbraCielo(), oA = new THREE.Vector3(), oB = new THREE.Vector3();
// motosega e chi la tiene
function workCaps() {
  if (woodOn && !saw.visible) return; // si cammina nel bosco: motosega e chi la tiene non si vedono
  const v = ([x, y, z], o) => o.set(x, y, z); saw.updateWorldMatrix(true, false);
  for (const [a, b, r] of SAW_CAPS) ombra.add(v(a, oA).applyMatrix4(saw.matrixWorld), v(b, oB).applyMatrix4(saw.matrixWorld), r);
  if (oper.on) oper.capsules((a, b, ra, rb) => ombra.add(a, b, ra, rb));
  const K = tools.tiro.tf; if (K && K.corpo.visible) { ombra.add(v([0.12, -0.01, 0], oA).applyMatrix4(K.corpo.matrix), v([0.56, 0.03, 0], oB).applyMatrix4(K.corpo.matrix), 0.095); } const W = tools.tiro.g && tools.tiro.g.win; if (W && W.visible) { ombra.add(v([-0.12, 0.02, -0.19], oA).applyMatrix4(W.matrix), v([0, 0.02, -0.19], oB).applyMatrix4(W.matrix), 0.085); ombra.add(v([-0.2, 0, -0.06], oA).applyMatrix4(W.matrix), v([0.02, 0.02, -0.03], oB).applyMatrix4(W.matrix), 0.06); }
}
// Pianta in piedi: fusto, motosega e chi taglia. Quando cade: ceppo e primi metri del fusto (il resto ha un'ombra sua, updateShade)
function treeCaps() {
  const T = tree, u = ombra.mat.uniforms; ombra.clear();
  if (!T || T.phase === 'su') u.fusto.value.set(0, 0, rad);
  else {
    ombra.add(oA.set(0, 0, 0), oB.set(0, T.hb, 0), -rad);
    const at = (l, o) => { const p = T.at(0, l); return o.set(T.org[0] + T.d[0] * p[0], Math.max(p[1], rad * 0.6), -(T.org[1] + T.d[1] * p[0])); };
    ombra.add(at(0, oA), at(3, oB), -rad); ombra.add(at(3, oA), at(9, oB), -rad * 0.9);
  }
  workCaps(); u.bordo.value.set(0, 0, 1.5, 2);
}
// Fusto abbattuto: i tratti vicini col loro assottigliarsi, i pezzi, i rami più vicini (le fronde lasciano passare più di metà
// della luce)
function pzCaps() {
  ombra.clear(); workCaps();
  for (const s of segmentsOf()) { const a = Math.max(s.z0, -3.5), b = Math.min(s.z1, 3.5); if (b > a) ombra.add(oA.set(0, pzAxis(s, a), a), oB.set(0, pzAxis(s, b), b), -pzR(a), -pzR(b)); }
  for (const q of pieces) { q.group.updateWorldMatrix(true, false); ombra.add(oA.set(0, 0, q.z0 - q.zRef).applyMatrix4(q.group.matrixWorld), oB.set(0, 0, q.z1 - q.zRef).applyMatrix4(q.group.matrixWorld), -pzRaw(q, 0), -pzRaw(q, 1)); }
  const br = pz.br.filter((b) => !b.off && !b.stub && Math.abs(b.z + logOff) < 2.6).sort((a, b) => Math.abs(a.z + logOff) - Math.abs(b.z + logOff)).slice(0, 14);
  for (const b of br) { const z = b.z + logOff, L = b.L * 0.85, y0 = cy + b.r * b.s, y1 = cy + (b.r + L) * b.s; if (Math.max(y0, y1) > 0.03) ombra.add(oA.set(b.r * b.c, Math.max(0.02, y0), z), oB.set((b.r + L) * b.c, Math.max(0.04, y1), z - b.slope * L), 10.03, 10 + Math.min(0.3, 0.16 * b.L)); }
  ombra.mat.uniforms.bordo.value.set(0, 0, 1.6, 2);
}
function groundCaps() {
  const w = world(), v = ([x, y, z], o) => o.set(x, y, z), dz = logs.position.z; ombra.clear();
  for (const q of crollo ? crollo.aste.map((a) => { const p = crollo.punto(a, 0, a.z0), b = crollo.punto(a, 0, a.z1); return { z0: p[1], z1: b[1], y0: p[0], y1: b[0], R: rad * 1.01 }; }) : w.statics) ombra.add(oA.set(0, q.y0 ?? q.cy, q.z0 + dz), oB.set(0, q.y1 ?? q.cy, q.z1 + dz), -q.R);
  for (const q of w.poles) ombra.add(v(q.a, oA), v(q.b, oB), q.r);
  if (LOG.scene === 'cavalletto') for (const q of [-1, 1]) { const x = q * (SB.cross - 0.25) * Math.tan(SB.alpha); ombra.add(oA.set(x, 0.25, SB.frames[0] - 0.1), oB.set(x, 0.25, SB.frames[1] + 0.1), -0.03); }
  workCaps();
  for (const q of pieces) { q.group.updateWorldMatrix(true, false); ombra.add(oA.set(0, 0, q.z0 - q.zRef).applyMatrix4(q.group.matrixWorld), oB.set(0, 0, q.z1 - q.zRef).applyMatrix4(q.group.matrixWorld), -rad); }
}
// motosega: corpo, impugnatura e barra (sistema della motosega, m)
let SAW_CAPS = [];
function renderContactShadow() {
  SHADE.shMap.value = rtShadow.texture; SHADE.shK.value = 0.85; SHADE.shL.value = 1; SHADE.shD.value = LOG.vertical || pz ? 0.8 : 1; // sotto le chiome arriva meno cielo
  shadowPlane.material.color.setScalar(0);
  shadow2.visible = false;
  if (LOG.vertical) treeCaps(); else if (pz) pzCaps(); else groundCaps();
  ombra.draw(renderer, rtShadow, shadowGroup.position.x, shadowGroup.position.z, CS.w / 2);
  // chi taglia si è allontanato dal ceppo, o passa dall'altra parte del tronco
  const p = oper.p, sx = shadowGroup.position.x, sz = shadowGroup.position.z, solo = LOG.vertical || !!pz;
  if (oper.on && Math.max(Math.abs(p[0] - sx), Math.abs(p[1] - sz)) > (LOG.vertical ? 0.55 : 1.1)) {
    const u = ombra.mat.uniforms, h = CS2 / 2; if (solo) { ombra.clear(); workCaps(); u.primo.value.set(sx, sz, pz ? 1.6 : 1.5, 2); } else u.primo.value.set(sx, sz, 1.99, 2); // coi tronchi corti il secondo riquadro continua il primo, con dentro gli stessi oggetti
    u.bordo.value.set(p[0], p[1], h - 0.4, h);
    ombra.draw(renderer, rtShadow2, p[0], p[1], h); shadow2.position.x = p[0]; shadow2.position.z = p[1]; shadow2.visible = true;
  }
}

// ---------------------------------------------------------------- materiali
const NOISE_GLSL = `
float hs2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hs2(i), hs2(i + vec2(1.0, 0.0)), f.x), mix(hs2(i + vec2(0.0, 1.0)), hs2(i + vec2(1.0, 1.0)), f.x), f.y); }
float hs1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float vn1(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hs1(i), hs1(i + 1.0), f); }`;
// ---------------------------------------------------------------- solco: mappa del taglio di ogni piano
// Atlante di 16 piani di taglio uno sopra l'altro (lo stesso ordine di slot.row): canale R = legno tolto dalla catena,
// G = fibre strappate alla rottura, B = pendenza lasciata dalla barra che oscilla, A = verso della barra (vedi legno.js). La corteccia sparisce solo dove la catena l'ha davvero attraversata.
const MAXS = 16;
// I valori sono creati ogni volta che una pianta abbattuta resta nel bosco (vedi freezeTree): lei si tiene i suoi
const newMaskU = () => ({ maskTex: { value: null }, cutZ: { value: new Float32Array(MAXS).fill(99) }, nCut: { value: 0 },
  // orientamento di ogni piano: (cos psi, sin psi, cos phi, sin phi); cunei tolti: sopra il piano A e sotto il piano B
  cutP: { value: Array.from({ length: MAXS }, () => new THREE.Vector4(1, 0, 1, 0)) },
  // taglio ripreso dall'altra parte: il secondo piano (vedi scarto.js)
  cutD: { value: Array.from({ length: MAXS }, () => new THREE.Vector4()) },
  voidA: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, voidB: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, nVoid: { value: 0 },
  // pianta che pende (curva del fusto sopra 1,6 m) e fusto spaccato: lamina davanti al piano q = spl.z fino alla quota
  // spl.w; splB: quota della base, perno, angolo e lunghezza dell'arco
  // fusto abbattuto: verso di caduta (x, y), acceso, quota sul fusto dell'origine z (la corteccia resta quella della pianta)
  fell: { value: new THREE.Vector4() },
  leanU: { value: new THREE.Vector2() }, spl: { value: new THREE.Vector4() }, splB: { value: new THREE.Vector4() },
  kh: { value: KH }, gHalf: { value: 0.2 }, mN: { value: 128 }, rad: { value: 0.15 }, footU: { value: 0 },
  // riga di taglio: piano della barra (normale, quota sull'asse), colore e accesa, fine corsa (verso, distanza, acceso), quota oltre la
  // quale è quasi trasparente (e da che parte)
  lineN: { value: new THREE.Vector4(0, 0, 1, 0) }, lineC: { value: new THREE.Vector4(0, 0, 0, 0) }, lineS: { value: new THREE.Vector4(0, 0, 0, 0) }, lineT: { value: new THREE.Vector4(0, 0, 0, 0) }, lineK: { value: new THREE.Vector3() } });
let maskU = newMaskU();
// vertici: curva del fusto che pende e, per la lamina rimasta sul ceppo, piega ad arco (v: punto, h: quota sul fusto)
const SWEEP_GLSL = `
uniform vec2 leanU;
float sweepAt(float h) { return h < 1.6 ? 0.0 : h < 4.6 ? (h - 1.6) * (h - 1.6) / 6.0 : h - 3.1; }
#ifdef SLAB
uniform vec4 spl, splB;
vec3 slabBend(vec3 v) {
  float c = max(splB.w, 1e-3), a = max(splB.z, 1e-4), z = v.z - splB.x, zc = clamp(z, 0.0, c), f = a * zc / c, q = dot(v.xy, spl.xy) - splB.y;
  float nq = c / a * (1.0 - cos(f)) + q * cos(f) + (z - zc) * sin(f), nz = c / a * sin(f) - q * sin(f) + (z - zc) * cos(f);
  return vec3(v.xy + spl.xy * (nq - q), splB.x + nz);
}
#endif`;
let maskData = null, maskTex = null, maskN = 0;
// fusto abbattuto che si sta facendo a pezzi (vedi startPz); vacant: posto di una pianta già tagliata
let pz = null, vacant = false;
function maskAtlas(N, G) {
  maskU.gHalf.value = G;
  maskU.mN.value = N;
  if (maskTex && maskN === N) { maskData.fill(0); maskTex.needsUpdate = true; return; }
  if (maskTex) maskTex.dispose();
  maskN = N;
  maskData = new Uint8Array(N * N * MAXS * 4);
  maskTex = new THREE.DataArrayTexture(maskData, N, N, MAXS);
  maskTex.format = THREE.RGBAFormat;
  maskTex.type = THREE.UnsignedByteType;
  maskTex.minFilter = maskTex.magFilter = THREE.LinearFilter;
  maskTex.unpackAlignment = 1;
  maskTex.needsUpdate = true;
  maskU.maskTex.value = maskTex;
}
// righe dell'atlante: ogni piano ne prende una libera e la tiene
function syncMasks() {
  const used = new Set(rig.cuts.map((s) => s.atlas).filter((r) => r != null));
  maskU.cutZ.value.fill(99);
  let dirty = false;
  maskU.nVoid.value = Math.min(4, rig.voids.length);
  rig.voids.slice(0, 4).forEach((v, i) => { maskU.voidA.value[i].set(...v.A); maskU.voidB.value[i].set(...v.B); });
  // fusto a pezzi: l'ultima riga vale "tutto tagliato"; quando le righe finiscono ci passano i tagli completati più vecchi
  if (pz && !pz.full) { pz.full = true; maskTex.addLayerUpdate(MAXS - 1); const o = (MAXS - 1) * maskN * maskN * 4; for (let i = o; i < maskData.length; i += 4) { maskData[i] = 255; maskData[i + 1] = 0; maskData[i + 2] = 128; maskData[i + 3] = 150; } dirty = true; }
  if (pz) used.add(MAXS - 1);
  for (const s of rig.cuts) {
    if (s.atlas === MAXS - 1 && pz) continue;
    if (pz && s.atlas == null && used.size >= MAXS) {
      const o = rig.cuts.find((c) => c.sep && c.atlas != null && c.atlas !== MAXS - 1);
      if (o) { used.delete(o.atlas); o.atlas = MAXS - 1; for (const k in o.fm) o.fm[k].userData.row.value = MAXS - 1; }
    }
    if (s.atlas == null) { let r = 0; while (used.has(r)) r++; s.atlas = r; used.add(r); s.sent = -1; }
    maskU.cutZ.value[s.atlas] = s.z - logOff;
    if (s.tilted) maskU.cutP.value[s.atlas].set(Math.cos(s.psi), Math.sin(s.psi), Math.cos(s.phi), Math.sin(s.phi)); else maskU.cutP.value[s.atlas].set(1, 0, 1, 0);
    const S = s.due && s.sec; if (S) maskU.cutD.value[s.atlas].set(...s.due, s.sep || s.split ? 2 : 1); else maskU.cutD.value[s.atlas].set(0, 0, 0, 0);
    if (s.sent === s.ver) continue;
    // piante grosse: la mappa pesa quasi il doppio, si rimanda al massimo trenta volte al secondo
    if (maskN > 400 && s.sent > 0 && !s.sep && !s.split) { const t = performance.now(); if (t - (s.sentT || -1e9) < 30 && t >= s.sentT) continue; s.sentT = t; }
    s.sent = s.ver;
    dirty = true;
    // si rimanda alla scheda grafica solo il piano cambiato
    maskTex.addLayerUpdate(s.atlas);
    const N = maskN, off = s.atlas * N * N * 4, c = s.cut, w = s.wave, d = s.dir;
    for (let i = 0; i < N * N; i++) {
      const o = off + 4 * i;
      maskData[o] = c[i] === 1 ? S ? CODICE[S[i]] : 255 : S && !c[i] && S[i] === 2 ? INTERO2 : 0;
      maskData[o + 1] = c[i] === 2 ? S ? CODICE[S[i]] : 255 : 0;
      maskData[o + 2] = w[i];
      maskData[o + 3] = d[i];
    }
  }
  if (dirty) maskTex.needsUpdate = true;
  maskU.nCut.value = pz ? MAXS : rig.cuts.reduce((m, c) => Math.max(m, c.atlas + 1), 0);
}
// bordo strappato in cima alla lamina: denti di 5-20 cm, gli stessi (in negativo) sul fusto
const RAG_GLSL = 'float rag(float s) { return 0.2 * abs(fract(s * 19.0 + 0.6) - 0.5) + 0.14 * abs(fract(s * 47.0) - 0.5) + 0.1 * abs(fract(s * 113.0 + 0.3) - 0.5); }';
const MASK_GLSL = `
uniform highp sampler2DArray maskTex; uniform float cutZ[16]; uniform vec4 cutP[16]; uniform float kh, gHalf, mN;
uniform vec4 voidA[4], voidB[4], spl, splB; uniform int nVoid;
${RAG_GLSL}
bool splGone(vec2 h, float z) {
#ifdef SLAB
  return !(dot(spl.xy, h) > spl.z && z >= splB.x && z < spl.w - rag(h.y * spl.x - h.x * spl.y));
#else
  return splB.w > 0.0 && dot(spl.xy, h) > spl.z && z > splB.x && z < spl.w - rag(h.y * spl.x - h.x * spl.y);
#endif
}
vec4 maskAt(int k, vec2 p) {
  vec2 uv = (p + gHalf) / (2.0 * gHalf);
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  return texture(maskTex, vec3(uv, float(k)));
}
${SCARTO_GLSL}
bool inVoid(vec3 p) {
  for (int i = 0; i < 4; i++) if (i < nVoid && dot(voidA[i].xyz, p) > voidA[i].w && dot(voidB[i].xyz, p) < voidB[i].w) return true;
  return false;
}`;
// nodi per lo shader: (angolo, z, raggio del ramo, rigonfiamento)
// nodi della corteccia: posizioni (k) e una griglia attorno al fusto che dice quali nodi toccano ogni casella (al massimo 4),
// così per ogni punto se ne guardano uno o due invece di tutti e 48
const KG = [48, 256];
const newKnotU = () => {
  const map = new THREE.DataTexture(new Uint8Array(KG[0] * KG[1] * 4), KG[0], KG[1], THREE.RGBAFormat); map.wrapS = THREE.RepeatWrapping; map.needsUpdate = true;
  return { k: { value: Array.from({ length: 48 }, () => new THREE.Vector4()) }, n: { value: 0 }, map: { value: map }, r: { value: new THREE.Vector2(0, 1) } };
};
function knotGrid(C, KU) {
  KU.n.value = C.nodi.length; C.nodi.forEach((k, i) => KU.k.value[i].set(k.th, k.z, k.q, k.t ? 100 * k.t + k.ix + (k.fl ? 0.5 : 0) : 0));
  const K = C.nodi, [W, H] = KG, t = KU.map.value, d = t.image.data; d.fill(0);
  if (K.length) {
    const reach = (k) => 1.06 * k.q, a = Math.min(...K.map((k) => k.z - reach(k))) - 0.03, b = Math.max(...K.map((k) => k.z + reach(k))) + 0.03, dz = (b - a) / H, du = 2 * Math.PI / W;
    KU.r.value.set(a, 1 / (b - a));
    K.forEach((k, n) => {
      const R = 1.06 * k.q / C.r + du, j0 = Math.max(1, Math.floor((k.z - reach(k) - a) / dz) - 1), j1 = Math.min(H - 2, Math.ceil((k.z + reach(k) - a) / dz) + 1);
      for (let j = j0; j <= j1; j++) for (let i = 0; i < W; i++) {
        let q = (i + 0.5) * du - Math.PI - k.th; q -= 2 * Math.PI * Math.round(q / (2 * Math.PI));
        if (Math.abs(q) > R) continue;
        const o = (j * W + i) * 4; for (let c = 0; c < 4; c++) if (!d[o + c]) { d[o + c] = n + 1; break; }
      }
    });
  }
  t.needsUpdate = true;
}
let knotU = newKnotU(), carU = newCarU();
// Taratura delle foto della corteccia (bright; faggio: la foto è più chiara della corteccia vera, grigia, riflettanza ~15-20%) e quanto
// vale il loro rilievo; muschio e licheni medi per le piante del bosco lontane. Il resto lo decide il carattere del tronco (carattere.js)
// up: colore della parte alta del fusto rispetto alla base (pino silvestre: arancio; platano: più chiaro), da up[3] · H
const BARK_LOOK = [
  { lichen: 0.35, moss: 0.25, bright: [1, 1, 1] },
  { lichen: 0.55, moss: 0.12, bright: [0.62, 0.56, 0.52], normal: 0.45 },
  { lichen: 0.3, moss: 0.35, bright: [1, 1, 1] },
  { lichen: 0.1, moss: 0.08, bright: [1, 1, 1], up: [1.9, 1.15, 0.62, 0.3], resin: 0.8 },
  { lichen: 0.2, moss: 0.2, bright: [1, 1, 1] },
  { lichen: 0.25, moss: 0.12, bright: [1, 1, 1] },
  { lichen: 0.12, moss: 0.05, bright: [1, 1, 1], normal: 0.8 },
  { lichen: 0.05, moss: 0.04, bright: [1, 1, 1], normal: 0.7, up: [1.2, 1.2, 1.08, 0.25] },
  { lichen: 0.1, moss: 0.06, bright: [1, 1, 1], up: [1.3, 1.32, 1.36, 0.16] },
  { lichen: 0.35, moss: 0.12, bright: [1, 1, 1], resin: 0.6 },
  { lichen: 0.35, moss: 0.2, bright: [1, 1, 1] },
  { lichen: 0.25, moss: 0.12, bright: [1, 1, 1] }
];
let upU = { value: new THREE.Vector4(1, 1, 1, 99) };
// scheggiature: dove la catena è uscita dalla corteccia, a chiazze irregolari, la corteccia manca e si vede quella interna
// ---------------------------------------------------------------- ombra della motosega sul legno, e del legno sulla motosega
// Cielo coperto: niente ombre nette, ma ogni oggetto vicino copre un pezzo di cielo. Quanto ne copre si calcola esattamente:
// per la barra è il fattore di vista di un rettangolo (formula di Lambert, lato per lato), per il corpo macchina due sfere;
// per la motosega il tronco è un cilindro. È questo che fa vedere quanto la barra è vicina alla corteccia e dove si appoggia
const SAWSH = { aoMK: { value: 0 }, sawInv: { value: new THREE.Matrix4() }, sawOn: { value: 0 }, sawQ: { value: new THREE.Vector4() }, sawC: { value: new THREE.Vector4() }, sawB0: { value: new THREE.Vector3() }, sawB1: { value: new THREE.Vector3() }, sawS1: { value: new THREE.Vector4() }, sawS2: { value: new THREE.Vector4() }, logA: { value: new THREE.Vector3() }, logD: { value: new THREE.Vector3(0, 0, 1) }, logR: { value: 0 }, suolo: { value: -99 }, terraK: { value: 0 }, legC: { value: new THREE.Vector4() } }; // terraK: legno che poggia a terra; legC: pezzo sul ceppo (x, z, raggio, quota)
const SAWSH_GLSL = `
uniform mat4 sawInv; uniform float sawOn, suolo, terraK; uniform vec4 legC; uniform vec4 sawQ, sawC, sawS1, sawS2; uniform vec3 sawB0, sawB1;
float edgeF(vec3 a, vec3 b, vec3 n) { vec3 c = cross(a, b); float l = length(c); return l < 1e-5 ? 0.0 : dot(n, c / l) * acos(clamp(dot(a, b), -1.0, 1.0)); }
float ballF(vec3 d, float r, vec3 n) { float q = dot(d, d); return clamp(dot(n, d) / sqrt(q), 0.0, 1.0) * min(1.0, r * r / q); }
float sawShade(vec3 wp, vec3 wn) {
  if (sawOn < 0.5) return 1.0;
  vec3 p = (sawInv * vec4(wp, 1.0)).xyz;
  vec3 q = abs(p - sawB0) - sawB1;
  float far = max(q.x, max(q.y, q.z));
  if (far > 0.5) return 1.0;
  vec3 n = normalize(mat3(sawInv) * wn);
  vec3 a = normalize(vec3(-0.01, 0.0, 0.0) - p), b = normalize(vec3(sawQ.x, sawQ.y, 0.0) - p), c = normalize(vec3(sawQ.x, sawQ.z, 0.0) - p), d = normalize(vec3(-0.01, sawQ.w, 0.0) - p);
  float f = abs(edgeF(a, b, n) + edgeF(b, c, n) + edgeF(c, d, n) + edgeF(d, a, n)) / 6.28319;
  // spessore della catena: visto da sotto copre una striscia larga 8 mm
  float dx = p.x - sawC.x, yl = dx * dx * (dx > 0.0 ? sawC.y : sawC.z);
  f = max(f, 0.9 * exp(-length(vec2(p.y - yl, p.z)) / 0.007) * step(-0.01, p.x) * step(p.x, sawC.w));
  float g = ballF(sawS1.xyz - p, sawS1.w, n) + ballF(sawS2.xyz - p, sawS2.w, n);
  return (1.0 - min(0.85, 1.7 * f)) * (1.0 - min(0.8, g)) * 1.0 + 0.0 * far;
}`;
const LOGSH_GLSL = `
uniform vec3 logA, logD; uniform float logR;
float logShade(vec3 wp, vec3 wn) {
  if (logR <= 0.0) return 1.0;
  vec3 v = wp - logA; v -= logD * dot(v, logD); float d = max(length(v), logR * 1.001);
  float k = logR / d, f = k * pow(clamp(0.5 - 0.5 * dot(wn, v / d), 0.0, 1.0), 1.4);
  return 1.0 - 0.75 * f * smoothstep(3.0, 1.0, d / logR);
}`;
const VN_OLD = /float vn2\(vec2 p\) \{ vec2 i = floor\(p\), f = fract\(p\); f = f \* f \* \(3\.0 - 2\.0 \* f\);\s*return mix\([^;]*;\s*\}/;
// il rumore della corteccia si legge da una piastrella di numeri a caso invece di calcolare quattro seni per punto
function shaded(m, onSaw = false) {
  const old = m.onBeforeCompile, key = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey.bind(m) : () => old.toString();
  m.onBeforeCompile = (sh, rr) => {
    old.call(m, sh, rr); Object.assign(sh.uniforms, SAWSH);
    if (onSaw) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aoM; varying float vAoM;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAoM = aoM;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + (onSaw ? '\nuniform float aoMK; varying float vAoM;' + LOGSH_GLSL : SAWSH_GLSL)).replace('#include <opaque_fragment>', `
  { vec3 wp0 = cameraPosition + inverseTransformDirection(-vViewPosition, viewMatrix) * length(vViewPosition), wn0 = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1.0 : 1.0), viewMatrix);
    ${onSaw ? '' : 'if (wp0.y < suolo) discard; /* tronco affondato nel terreno: quello che sta sotto non si vede */'}
    ${onSaw ? '' : `// legna: dove un pezzo tocca terra o il ceppo arriva meno luce
    if (terraK > 0.0) { float a = terraK * 0.55 * exp(-max(wp0.y, 0.0) / 0.040); if (legC.z > 0.0) { float d = length(wp0.xz - legC.xy) - legC.z, y = wp0.y - legC.w; if (y < 0.004 && y > -0.02 && wn0.y > 0.6) a = max(a, 0.62 * exp(-max(d, 0.0) / 0.026)); else if (y >= 0.004 && d < 0.05) a = max(a, 0.42 * exp(-y / 0.030)); } outgoingLight *= 1.0 - a; }`}
    outgoingLight *= ${onSaw ? '(vAoM > 0.99 ? 0.08 : 1.0 - aoMK * vAoM) * logShade' : 'sawShade'}(wp0, wn0); }
#include <opaque_fragment>`);
    if (VN_OLD.test(sh.fragmentShader)) { const q = sh.fragmentShader.includes('uniform sampler2D nz;'); sh.fragmentShader = sh.fragmentShader.replace(VN_OLD, q ? VN_NZ : VN_GLSL); if (!q) sh.uniforms.vnT = { value: noiseTile() }; }
  };
  m.customProgramCacheKey = () => 'ombra' + (onSaw ? 1 : 0) + key();
  return m;
}
function sawShadow() {
  saw.updateWorldMatrix(true, false);
  SAWSH.sawInv.value.copy(saw.matrixWorld).invert(); SAWSH.sawOn.value = arm.on ? 0 : 1; SAWSH.suolo.value = LOG.vertical || pz ? -99 : 0.003;
  if (LOG.vertical) { SAWSH.logA.value.set(0, 0, 0); SAWSH.logD.value.set(0, 1, 0); } else { SAWSH.logA.value.set(0, cy, crollo ? fr.z : 0); SAWSH.logD.value.set(0, -fr.s, fr.c); }
  SAWSH.logR.value = rig.isGone || fell_() ? 0 : rig.r;
}
const fell_ = () => !!(LOG.vertical && tree && tree.phase !== 'su');
const barkMat = [], treeTex = new Map();
// una foto si carica una volta sola anche se il materiale si rifà
const tex1 = (url, srgb) => { if (!treeTex.has(url)) treeTex.set(url, tex(url, srgb)); return treeTex.get(url); };
function makeBark(i, { MU, KU, UU, CU } = { MU: maskU, KU: knotU, UU: upU, CU: carU }) {
  const n = NAMES[i];
  const tv = { value: BARK[i].tileV }, nzU = { value: noiseMap() };
  const m = new THREE.MeshStandardMaterial({
    map: tex1(`tex/${n}_col.jpg`, true), normalMap: tex1(`tex/${n}_nor.jpg`), roughnessMap: tex1(`tex/${n}_rgh.jpg`),
    aoMap: tex1(`tex/${n}_ao.jpg`), roughness: 1, aoMapIntensity: 1, normalScale: new THREE.Vector2(1, 1)
  });
  const inner = { value: new THREE.Color() }, chipW = { value: BARK[i].chip }, look = BARK_LOOK[i];
  m.color.setRGB(...look.bright);
  if (look.normal) m.normalScale.set(look.normal, look.normal);
  m.userData.inner = inner;
  const knotCol = { value: new THREE.Color() };
  m.userData.knotCol = knotCol;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, MU, CU, fotoU(), { nz: nzU, tileV: tv, inner, chipW, knotCol, knots: KU.k, nKnots: KU.n, knotMap: KU.map, knotR: KU.r, resin: { value: i === 0 ? 0.7 : look.resin || 0 }, upU: UU });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lz; varying float vLz; varying vec2 vXY;' + SWEEP_GLSL)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLz = lz; vXY = position.xy; transformed.xy += leanU * sweepAt(lz);
#ifdef SLAB
transformed = slabBend(transformed);
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float rad, chipW, resin, footU; uniform vec4 upU; uniform vec3 inner, knotCol; uniform vec4 knots[48]; uniform int nKnots, nCut; uniform sampler2D knotMap; uniform vec2 knotR; varying float vLz; varying vec2 vXY; uniform float tileV; uniform vec4 fell, lineN, lineC, lineS, lineT; uniform vec3 lineK; float lineA = 0.0; vec3 lineL = vec3(0.0);' + BARK_GLSL + NOISE_GLSL + MASK_GLSL + CAR_PARS + `
${FBM_NZ}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  float chip = 0.0, rim = 0.0, th = atan(vXY.y, vXY.x);
  if (splGone(vXY, vLz)) discard;
  if (nVoid > 0 && inVoid(vec3(vXY, vLz))) discard;
  // solo i piani di taglio che ci sono davvero
  for (int k = 0; k < nCut; k++) {
    // distanza dal piano di taglio e coordinate nel piano (inclinato di phi attorno alla direzione psi)
    vec4 cp = cutP[k];
    float zr = vLz - cutZ[k], tq = -vXY.x * cp.y + vXY.y * cp.x, sq = vXY.x * cp.x + vXY.y * cp.y;
    float ds = zr * cp.z - tq * cp.w, d = abs(ds) - kh, tp = tq * cp.z + zr * cp.w;
    if (d > chipW * 2.2 + (cutD[k].w > 0.0 ? 4.0 * kh : 0.0)) continue;
    vec2 pq = sq * cp.xy + tp * vec2(-cp.y, cp.x), mk = maskAt(k, pq).rg; bool via = false;
    // ripreso dall'altra parte: il solco sta dove è passata la catena, su un piano, sull'altro o su tutti e due
    if (cutD[k].w > 0.0) {
      vec3 q = chiQui(k, pq); float e = dot(cutD[k].xyz, vec3(1.0, pq)), a = 0.0, b = 0.0;
      if (q.x > 0.5 * q.z) a = b = e; else if (q.y > 0.5 * q.z) { a = min(e, 0.0); b = max(e, 0.0); }
      d = max(a - ds, ds - b) - kh; ds -= 0.5 * (a + b); via = cutD[k].w > 1.5;
      if (d > chipW * 2.2) continue;
    }
    // qui la catena non è passata: la corteccia è intera
    if (mk.r < 0.5 && mk.g < 0.5) { if (via && d < 0.0) discard; continue; }
    // dentro il solco la corteccia non c'è più
    if (d < 0.0) { if (mk.r >= 0.5 || via) discard; continue; }
    // più scheggiature dove la catena esce dalla corteccia: dal lato del corpo macchina (x < 0) e sotto
    // e dove le placche sporgono (chiare nella foto); il bordo è rotto a pezzetti di 2-4 mm
    float side = 0.45 + 0.5 * max(0.0, -cos(th)) + 0.5 * max(0.0, -sin(th)), u = th * rad;
    float sd = step(0.0, ds) * 7.0 + cutZ[k] * 53.0, pla = textureLod(map, vMapUv * vec2(1.0, tileV), 2.5).g;
    float w = chipW * 0.75 * side * smoothstep(0.40, 0.80, vn2(vec2(u / 0.011, sd)) * 0.75 + pla * 0.45) * (0.35 + 1.0 * vn2(vec2(u / 0.0042, sd + 3.0)));
    float dd = d + (vn2(vec2(u, vLz) / 0.0022 + sd) - 0.5) * 0.0030, c = (1.0 - smoothstep(w - 0.0008, w, dd)) * step(0.0008, w);
    if (c > chip) { chip = c; rim = smoothstep(w - 0.0032, w - 0.0008, dd); }
  }`)
      .replace('#include <map_fragment>', `
  vec3 BP = fell.z > 0.5 ? vec3(vXY.x * fell.y - vXY.y * fell.x, -vXY.x * fell.x - vXY.y * fell.y, fell.w - vLz) : vec3(vXY, vLz);
  th = atan(BP.y, BP.x); vec2 BUV = vMapUv * tileV; vec3 BPS = BP + carS.z * vec3(7.3, 5.1, 9.7);` + barkMap + CAR_BASE + `
  diffuseColor.rgb *= mix(vec3(1.0), upU.xyz, smoothstep(upU.w, upU.w + 4.0, BP.z));
  // piede della pianta: verso terra più scuro e umido
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.42, 0.40, 0.31), footU * (1.0 - smoothstep(-0.02, 0.26, BP.z + 0.12 * (fbm2(vec2(th * rad, BP.z) * 7.0 + 4.0) - 0.5))));
  // nodi. Oltre il tratto disegnato il fusto si ripete a specchio
  float km = mod(abs(cu.y), 2.0), kz = carR.x + (km > 1.0 ? 2.0 - km : km) / carR.y, knot = 0.0, collar = 0.0;
  vec4 kIx = nKnots > 0 ? texture2D(knotMap, vec2(cu.x + 0.5, (kz - knotR.x) * knotR.y)) * 255.0 : vec4(0.0);
  for (int j = 0; j < 4; j++) {
    int i = int(kIx[j] + 0.5) - 1;
    if (i < 0) break;
    vec4 k = knots[i];
    float dt = cu.x * 6.2831853 - k.x; dt -= 6.2831853 * floor(dt / 6.2831853 + 0.5);
    vec2 q = vec2(dt * rad, kz - k.y);
    if (k.w >= 100.0) {` + CAR_NODO + `
      continue;
    }
    // ramo segato a filo: legno di testa del ramo (anelli, midollo scuro) con il colletto di corteccia attorno
    q.y *= 0.85; float kr = k.z / 1.35, d = length(q) / kr;
    if (d > 1.35) continue;
    float wob = 1.0 + 0.12 * (vn2(q / kr * 3.0 + k.x * 9.0) - 0.5);
    if (d < wob) {
      float rings = 0.88 + 0.12 * sin(length(q) / 0.0011 + vn2(q * 900.0) * 2.0);
      vec3 c = knotCol * rings * mix(0.45, 1.0, smoothstep(0.08, 0.22, d)) * (0.85 + 0.25 * vn2(q * 2500.0)) * (1.05 - 0.3 * d * d);
      // orlo di resina rappresa (abete) e corteccia che rientra sul bordo
      c = mix(c, vec3(0.45, 0.42, 0.34), resin * smoothstep(0.76, 0.88, d / wob) * (1.0 - smoothstep(0.92, 1.0, d / wob)) * (0.5 + 0.5 * vn2(q * 1800.0)));
      // crepe radiali da essiccazione
      float ang = atan(q.y, q.x);
      c *= 1.0 - 0.6 * smoothstep(0.92, 0.99, vn1(ang * 2.2 + k.x * 31.0)) * smoothstep(0.25, 0.5, d);
      diffuseColor.rgb = c; cPen.z *= 0.3; lum = 0.12;
    } else collar = max(collar, 1.0 - smoothstep(wob, 1.35, d));
  }
  diffuseColor.rgb *= 1.0 - 0.35 * collar;` + CAR_SOPRA + `
  // dentro: corteccia interna; sul bordo il gradino della corteccia fa ombra
  // (lo strato interno si sfalda a scagliette lungo il tronco: toni diversi da una all'altra, più scuro verso fuori)
  chip *= 1.0 - cnu;
  if (chip > 0.0) {
    vec2 ip = vec2(th * rad, vLz); float la = vn2(ip * vec2(420.0, 130.0) + 5.0), lb = vn2(ip * vec2(1500.0, 420.0));
    vec3 ic = mix(inner, vec3(dot(inner, vec3(0.3, 0.55, 0.15))), 0.25) * (0.34 + 0.42 * la + 0.30 * lb) * (1.0 - 0.55 * rim);
    diffuseColor.rgb = mix(diffuseColor.rgb, ic, chip);
  }
  // riga di taglio: dove il piano della barra incontra la corteccia. Larga almeno un pixel e mezzo anche da lontano
  if (lineC.w > 0.0) {
    float ld = dot(vXY, lineN.xy) + (vLz - lineN.w) * lineN.z, aw = fwidth(ld), lw = max(0.0024, lineK.z * aw), ph = fract(atan(vXY.y, vXY.x) * rad / 0.045);
    lineA = (1.0 - smoothstep(lw, lw + aw, abs(ld))) * smoothstep(0.0, 0.06, 0.33 - abs(ph - 0.5));
    if (lineS.w > 0.5) { float q = dot(vXY, lineS.xy) - lineS.z, aq = fwidth(q); lineA = max(lineA, (1.0 - smoothstep(max(0.0024, lineK.z * aq), max(0.0024, lineK.z * aq) + aq, abs(q))) * step(abs(ld), 0.026)); }
    if (lineK.y != 0.0) lineA *= mix(0.3, 1.0, smoothstep(-0.002, 0.002, (vLz - lineK.x) * lineK.y));
    // più grosso della barra: in azzurro la parte da finire dall'altro lato (lineT: verso del centro e coseno di mezza ampiezza)
    lineL = lineC.rgb; if (lineT.w > 0.5) lineL = mix(lineL, vec3(0.0, 0.3, 1.0), smoothstep(lineT.z - 0.004, lineT.z + 0.004, dot(normalize(vXY), lineT.xy)));
    lineA *= lineC.w; diffuseColor.rgb = mix(diffuseColor.rgb, lineL, 0.9 * lineA);
  }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += lineL * lineA * 0.34;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(cRuv < 0.0 ? roughnessFactor : cRuv, 0.85, chip);')
      .replace('#include <normal_fragment_maps>', carNorm(barkNormal()) + '\n  normal = normalize(mix(normal, nonPerturbedNormal, chip * 0.85));')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  ' + CAR_SPEC);
  };
  return m;
}
function dispData(im) {
  const c = document.createElement('canvas');
  c.width = im.width;
  c.height = im.height;
  const g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data, a = new Float32Array(c.width * c.height);
  for (let i = 0; i < a.length; i++) a[i] = d[i * 4] / 255;
  return { w: c.width, h: c.height, a };
}
// Le foto di una specie si scaricano solo quando la si sceglie. La sezione del legno (anelli, durame) è simulata, senza segni
// di sega: quelli li mette legno.js nel verso vero della barra
const disp = [], endIm = [], loading = [], fuU = [];
setAniso(maxAniso); carAniso(maxAniso);
function loadSpecies(k) {
  if (loading[k]) return loading[k];
  const n = NAMES[k], f = (s) => image(`tex/${s}`), U = woodFaceU(k, 0.15);
  return (loading[k] = Promise.all([f(n + '_dsp.png'), f(n + '_sez.jpg'), f(n + '_col.jpg'), f(n + '_nor.jpg'), f(n + '_rgh.jpg'), f(n + '_ao.jpg'), f('taglio_testa.jpg'), f('taglio_fianco.jpg'), f(U.corT.value.userData.url)]).then(([d, e]) => {
    disp[k] = dispData(d); endIm[k] = e;
    barkMat[k] = shaded(makeBark(k));
  }).catch((e) => { loading[k] = null; throw e; }));
}
const steel = new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 1, roughness: 0.38 });
// maglie della catena: acciaio brunito e unto, quasi nero come nel video a 20.000 fps; i denti sono cromati
const chainSteel = new THREE.MeshStandardMaterial({ color: 0x4a4d51, metalness: 1, roughness: 0.34, transparent: true });
const darkSteel = new THREE.MeshStandardMaterial({ color: 0x3a3c3f, metalness: 0.8, roughness: 0.5 });

// ---------------------------------------------------------------- facce dei tagli (vedi legno.js)
const woodFaceU = (k, r, more = {}) => legnoU({ k, name: NAMES[k], r, ring: BARK[k].ring, rel: BARK[k].relief, inner: BARK[k].inner, ...more });
// contorno del fusto nel piano del taglio, per lo shader (vedi carattere.js); fusto abbattuto: girato e capovolto. Si calcola una volta per piano
function shapeU(U, zw, slot = null) {
  U.shp.value.set(0, 0, 0, pz ? -1 : 1); U.shA.value = pz ? pz.a0 : 0; if (!logShape.tab) return;
  metti(U, ctrOf(zw, slot)); U.sezR.value.set(...logShape.sez);
}
function ctrOf(zw, slot) {
  const tilt = slot && slot.tilted, E = tilt && slot.E, h = pz ? pz.h0 - zw : zw, key = tilt ? [slot.z, slot.psi, slot.phi].join() : h.toFixed(4) + (pz ? 'p' : '');
  let c = logShape.ctr.get(key);
  if (!c) logShape.ctr.set(key, c = contorno(logShape, tilt ? (t) => { const q = (E[6] * Math.cos(t) + E[7] * Math.sin(t)) * rad / E[8]; return zw - q * forma(logShape, t, zw - q); } : () => h, knotBump));
  return c;
}
// nodi presi dal taglio, per la fisica: gli stessi che si vedono sulla faccia
function nodiDi(slot) {
  if (!logShape.tab || !logShape.sez) return null;
  const R = pz ? slot.rs || (slot.rs = pzR(slot.z)) : rad;
  return durezza(ctrOf(slot.z - logOff, slot), slot, R, 1 - BARK[kind].ring / R, logShape.sez.slice(2), pz ? pz.a0 : null);
}
// testata vecchia: quella del tronco abbattuto da giorni e dei pali del cavalletto
const faceCache = new Map();
function faceMaterial(kind, r, zw = null, eta = 1) {
  const key = kind + ':' + r + (eta < 1 ? ':f' : '') + (zw == null ? '' : ':' + logShape.id + ':' + (zw - logOff).toFixed(3));
  let m = faceCache.get(key);
  if (!m) {
    const U = { ...woodFaceU(kind, r, { a: 0.31 + 0.17 * (kind % 4) }), rad: { value: r }, shp: { value: new THREE.Vector4() }, shA: { value: 0 } };
    U.sem.value = (r * 37.7 + kind * 0.37 + (eta < 1 ? 7.31 * (zw || 0) : 0) % 1 + 1) % 1; U.eta.value = eta;
    m = new THREE.MeshStandardMaterial({ roughness: 0.9 }); m.userData.U = U; m.defines = { VECCHIO: 1 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP; varying float vUp, vLato; varying vec3 vAx, vAy;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xy; vLato = normal.z; vAx = normalize(normalMatrix * vec3(1.0, 0.0, 0.0)); vAy = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));\n' + LEGNO_VERT);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float rad; varying vec2 vP; varying vec3 vAx, vAy;' + LEGNO_GLSL)
        .replace('#include <map_fragment>', 'vec2 vH = vP; float aperto = 0.25, fondo = 1.0;' + LEGNO_MAIN + '\n  diffuseColor.rgb = wood;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = wrg;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(normal - (vAx * wsl.x + vAy * wsl.y) * 0.9);')
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  ' + LEGNO_SPEC);
    };
    shaded(m); faceCache.set(key, m);
  }
  if (zw != null) shapeU(m.userData.U, zw - logOff);
  // le testate dei tronchi di prima non servono più
  if (faceCache.size > 24) { const [k0, m0] = faceCache.entries().next().value; m0.dispose(); faceCache.delete(k0); }
  return m;
}
// faccia fresca del piano di taglio slot. wall: parete del solco ancora aperto (si vede solo dove la catena ha tolto
// il legno); altrimenti faccia di un pezzo staccato, con la zona strappata dove il legno ha ceduto
// parte: 0 faccia intera; 1 o 2 il pezzo che sta sul primo o sul secondo piano, col segno della faccia (vedi scarto.js)
function freshMaterial(kind, r, slot, wall = false, piece = false, lim = null, parte = 0) {
  const MU = maskU, key = kind + ':' + r + ':' + slot.atlas + ':' + wall + ':' + piece + ':' + (lim || '') + ':' + parte;
  slot.fm = slot.fm || {};
  if (slot.fm[key]) return slot.fm[key];
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const U = { ...woodFaceU(kind, r, { tilt: slot.tilted && Math.abs(Math.sin(slot.phi)) > 0.3, chipTint: chipTintOf(kind) }), row: { value: slot.atlas }, wall: { value: wall ? 1 : 0 }, posa: { value: piece ? 0.2 : 1 }, due: { value: new THREE.Vector4(...(parte ? slot.due : [0, 0, 0]), parte) }, zl: { value: new THREE.Vector2(...(lim || [-99, 99])) }, shp: { value: new THREE.Vector4() }, shA: { value: 0 },
    // orientamento del piano nello spazio del fusto, e quota locale del piano nella geometria
    pl: { value: slot.tilted ? new THREE.Vector4(Math.cos(slot.psi), Math.sin(slot.psi), Math.cos(slot.phi), Math.sin(slot.phi)) : new THREE.Vector4(1, 0, 1, 0) }, z0: { value: slot.z }, zs: { value: slot.tilted || piece ? 0 : slot.z } };
  U.sem.value = Math.abs(slot.z * 97.3) % 1; shapeU(U, slot.z - logOff, slot);
  if (piece) U.nVoid = { value: 0 };
  // fusto che si assottiglia: raggio in quel punto
  if (slot.rs) { U.rad = { value: slot.rs }; const q = U.corK.value, f = r / slot.rs; q.y = 1 - (1 - q.y) * f; q.z = 1 + (q.z - 1) * f; }
  m.userData.row = U.row;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, MU, U, { suolo: SAWSH.suolo });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vP; varying float vZo, vUp; varying vec3 vAx, vAy;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xy; vZo = position.z; vAx = normalize(normalMatrix * vec3(1.0, 0.0, 0.0)); vAy = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));\n' + LEGNO_VERT);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float rad, row, wall, posa, z0, zs, suolo; uniform vec2 zl; uniform vec4 pl, due; varying vec2 vP; varying float vZo; varying vec3 vAx, vAy;` + LEGNO_GLSL + MASK_GLSL)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  int lay = int(row + 0.5); float gradK = 1.0;
  vec4 mk = maskAt(lay, vP);
  if (wall > 0.5 && mk.r < 0.5 || cameraPosition.y - dot(viewMatrix[1].xyz, vViewPosition) < suolo) discard; // suolo: la parte affondata nel terreno non si vede
  if (due.w != 0.0) {
    vec3 q = chiQui(lay, vP); float e = dot(due.xyz, vec3(1.0, vP)) * due.w, s2 = q.z > 0.0 ? (q.x + (e < 0.0 ? q.y : 0.0)) / q.z : 0.0;
    if (abs(due.w) < 1.5 ? s2 > 0.5 : s2 <= 0.5) discard;
    gradK = piede(lay, vP, due.xyz, sign(due.w), abs(due.w) > 1.5);
  }
  // punto nello spazio del fusto: H orizzontale, quota, normale del piano
  float sq = vP.x * pl.x + vP.y * pl.y, tq = -vP.x * pl.y + vP.y * pl.x, off = vZo - zs;
  vec3 pn = vec3(pl.y * pl.w, -pl.x * pl.w, pl.z);
  vec2 vH = sq * pl.xy + tq * pl.z * vec2(-pl.y, pl.x);
  vec3 p3 = vec3(vH, z0 + tq * pl.w) + pn * off;
  if (p3.z < zl.x || p3.z > zl.y || splGone(vH, z0 + off)) discard;
  float open = 0.0, apex = 1.0;
  if (nVoid > 0) {
    if (inVoid(p3)) discard;
    // faccia di una tacca aperta: davanti non c'è più l'altra parete ma l'aria
    if (inVoid(p3 - pn * sign(off) * 4.0 * kh)) open = 1.0;
    for (int i = 0; i < 4; i++) if (i < nVoid) apex = min(apex, max(abs(dot(voidA[i].xyz, p3) - voidA[i].w), abs(dot(voidB[i].xyz, p3) - voidB[i].w)));
  }`)
      .replace('#include <map_fragment>', `float aperto = posa * max(1.0 - wall, open), fondo = open > 0.5 ? apex : 1.0;` + LEGNO_MAIN + `
  diffuseColor.rgb = wood;
  diffuseColor.rgb *= gradK;
  // dentro il solco aperto arriva poca luce
  diffuseColor.rgb *= 1.0 - 0.35 * wall * (1.0 - open);
  // in fondo alla tacca arriva meno luce
  diffuseColor.rgb *= 1.0 - 0.4 * open * (1.0 - smoothstep(0.0, 0.05, apex));
  // la faccia inclinata guarda in basso: la illumina soprattutto la luce rimandata dal legno chiaro del piano sotto
  diffuseColor.rgb *= 1.0 + 1.5 * open * abs(pl.w) * (1.0 - 0.6 * smoothstep(0.04, 0.16, apex));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = wrg;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(normal - vAx * wsl.x - vAy * wsl.y);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  ' + LEGNO_SPEC);
  };
  slot.fm[key] = m;
  return m;
}
// fibre strappate alla fine del taglio, o dalla cerniera quando la pianta va giù (vedi strappo in legno.js)
function splinters(slot, parent, y0, z0, dir, side) {
  let s = Math.floor((slot.z + 7) * 1e5) + side * 7919;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  // solo nel legno: la corteccia non si sfibra così
  const rW = (slot.rs || rig.r) - BARK[kind].ring - 0.003, cells = [];
  for (let k = 0; k < slot.cut.length; k++) if (slot.cut[k] === 2) {
    const x = -slot.G + ((k % slot.N) + 0.5) * slot.hc, y = -slot.G + (Math.floor(k / slot.N) + 0.5) * slot.hc;
    if (Math.hypot(x, y) < rW) cells.push([x, y]);
  }
  if (!cells.length) return;
  // appena strappato il legno è più chiaro e carico di quello segato
  const w = woodColor(kind), col = new THREE.Color(w.r * 1.7, w.g * 1.6, w.b * 1.36);
  parent.add(...strappo({ cells, ok: (x, y) => { const k = slot.index(x, y); return k >= 0 && slot.cut[k] === 2 && Math.hypot(x, y) < rW; }, hinge: !!slot.hinge, lunghe: !!slot.fold, dir, hd: tree ? tree.d : [1, 0], rnd, y0, z0, col, hc: slot.hc,
    dz: slot.sec ? (x, y) => { const k = slot.index(x, y); return k >= 0 && slot.sec[k] === 2 ? slot.scarto(x, y) : 0; } : null }));
}
// ---------------------------------------------------------------- tronco: forma irregolare e corteccia in rilievo
function sampleDisp(kind, u, v) {
  const d = disp[kind], x = ((u % 1) + 1) % 1 * (d.w - 1), y = ((v % 1) + 1) % 1 * (d.h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, x1 = (x0 + 1) % d.w, y1 = (y0 + 1) % d.h;
  const a = d.a;
  return (a[y0 * d.w + x0] * (1 - fx) + a[y0 * d.w + x1] * fx) * (1 - fy) + (a[y1 * d.w + x0] * (1 - fx) + a[y1 * d.w + x1] * fx) * fy;
}
// Nodi: dove c'erano i rami, tagliati a filo durante la sramatura, resta la cicatrice (legno di testa del ramo) con un
// colletto di corteccia rigonfio attorno. Abete: palchi di 4-6 rami ogni 35-55 cm (crescita annua in altezza), rami di
// 2-4 cm; faggio: poche cicatrici piatte; quercia: pochi nodi larghi e rigonfi (stime da foto di tronchi sramati).
let logShape = { nodi: [], ctr: new Map(), id: 0 }, tronchi = 0;
const KNOTS = [
  { whorl: [0.35, 0.55], per: [4, 6], r: [0.010, 0.019], h: [0.004, 0.009] },
  { every: 1.2, r: [0.008, 0.016], h: [0.0015, 0.003] },
  { every: 0.9, r: [0.016, 0.03], h: [0.007, 0.014] },
  { whorl: [0.4, 0.65], per: [3, 5], r: [0.012, 0.021], h: [0.004, 0.01] },
  { every: 1.0, r: [0.012, 0.024], h: [0.005, 0.01] },
  { every: 1.2, r: [0.01, 0.02], h: [0.004, 0.008] },
  { every: 1.0, r: [0.01, 0.02], h: [0.004, 0.008] },
  { every: 1.2, r: [0.012, 0.024], h: [0.002, 0.005] },
  { every: 0.9, r: [0.008, 0.018], h: [0.002, 0.005] },
  { every: 0.4, r: [0.008, 0.017], h: [0.003, 0.008] },
  { every: 1.1, r: [0.010, 0.022], h: [0.003, 0.007] },
  { every: 1.1, r: [0.010, 0.022], h: [0.004, 0.010] }
];
function makeKnots(k, z0, z1, R) {
  const K = KNOTS[k], out = [], u = (a) => a[0] + (a[1] - a[0]) * R(), L = z1 - z0;
  if (K.whorl) for (let z = z0 + R() * 0.3; z < z0 + L; z += u(K.whorl)) {
    const n = Math.round(u(K.per)), ph = R() * 6.283;
    for (let i = 0; i < n; i++) out.push({ th: (ph + i * 6.283 / n + (R() - 0.5) * 0.5 + 6.283) % 6.283, z: z + (R() - 0.5) * 0.04, r: u(K.r), h: u(K.h) });
  } else for (let n = Math.round(L / K.every * (0.6 + 0.8 * R())), i = 0; i < n; i++) out.push({ th: R() * 6.283, z: z0 + R() * L, r: u(K.r), h: u(K.h) });
  return out;
}
// carattere di una pianta o di un tronco dal suo seme
function charOf(k, r, seme, z0, z1, V) {
  const R = dado(seme), w = endIm[k] ? woodColor(k) : { r: 0.7, g: 0.5, b: 0.3 }, C = carattere({ kind: k, r, z0, z1, vert: V, bark: BARK[k].ring, rep: barkRep(k, r), rand: R, nodi: makeKnots(k, z0, z1, R), nord: V ? Math.atan2(NORTH[1], NORTH[0]) : null, fresco: [w.r * 0.70, w.g * 0.66, w.b * 0.60] });
  // gli anelli non sono mai centrati: il midollo sta un po' da una parte, di più nei fusti ovali
  const e = 0.05 + 2.2 * C.a2 * R() + 0.10 * R(), f = R() * 6.283, g = R() * 6.283; C.sez = [Math.cos(g), Math.sin(g), e * Math.cos(f), e * Math.sin(f)]; C.seme = seme; return C;
}
// Un tronco nuovo, col suo carattere estratto a caso (carattere.js). Ogni pianta del bosco ha il suo seme: quella che si vede è quella che si taglia
function nuovoTronco() {
  const V = LOG.vertical, a = V && bosco ? bosco.active : null, seme = a && a.seed && a.kind === kind && a.d === diameter ? a.seed : window.__seme || 1 + Math.floor(rand() * 1e6);
  if (a) a.seed = seme;
  if (!logShape.resta) for (const c of logShape.ctr.values()) c.t.dispose();
  const [z0, z1] = V ? TREE_Z : [LOG.start - 0.2, LOG.end + 0.2];
  logShape = pronta(charOf(kind, rad, seme, z0, z1, V)); Object.assign(logShape, { id: ++tronchi, seme, ctr: new Map(), righe: new Map() });
  disegna(renderer, logShape, carU);
}
const TREE_Z = [-0.2, 5.4]; // tratto di fusto disegnato (m da terra); sopra si ripete a specchio
// colletto del nodo: rigonfiamento liscio fino a 2,2 raggi del ramo
const knotBump = (th, z) => collare(logShape, th, z);
// raggio del fusto rispetto a quello medio, senza le placche della corteccia; punto della foto della corteccia (ogni tronco ne usa un pezzo
// suo, con la fibra che gira); placche (m), dove la corteccia c'è. C: carattere del tronco
const radiusOf = (C, th, z) => forma(C, th, z) + (collare(C, th, z) + altezza(C, th, z)) / C.r;
const uOf = (C, th, z) => th / 6.283185307 * C.rep + C.u0 + C.tw * z, vOf = (C, z) => (z + 5) / BARK[C.kind].tileV + C.v0;
const platesOf = (C, th, z) => BARK[C.kind].relief * (sampleDisp(C.kind, uOf(C, th, z), vOf(C, z)) - 0.75) * conCorteccia(C, th, z);
// lo stesso per il tronco che si taglia. log falso: pali e tronchetti
const radiusAt = (th, z, log = true) => log ? radiusOf(logShape, th, z) : 1 + 0.012 * Math.cos(2 * th + 1) + 0.006 * Math.cos(3 * th);
const barkU = (th, zm) => uOf(logShape, th, zm), barkV = (k, zm) => vOf(logShape, zm), plates = (k, th, zm) => platesOf(logShape, th, zm);
// La pianta più vicina a chi cammina ha la stessa corteccia di quella che si taglia: mappe, nodi, ferite e monconi suoi (vedi Bosco.near)
const near = { MU: newMaskU(), KU: newKnotU(), UU: { value: new THREE.Vector4(1, 1, 1, 99) }, CU: newCarU(), mats: [] };
function nearTree(t, top) {
  const k = t.kind, r = t.d / 200, C = pronta(charOf(k, r, t.seed, ...TREE_Z, true)), u = BARK_LOOK[k].up, o = { C, ok: false }, w = woodColor(k);
  disegna(renderer, C, near.CU, 'dopo', true).then(() => { o.ok = true; }); near.CU.carF.value = top;
  near.MU.rad.value = r; near.MU.footU.value = 1; near.MU.leanU.value.set(...t.lean); if (u) near.UU.value.set(u[0], u[1], u[2], u[3] * heightOf(t.d)); else near.UU.value.set(1, 1, 1, 99);
  knotGrid(C, near.KU); const m = near.mats[k] || (near.mats[k] = shaded(makeBark(k, near))); barkCols(m, k);
  return Object.assign(o, { mat: m, r: (a, h) => r * radiusOf(C, a, h), p: (a, h) => platesOf(C, a, h), m: (a, h) => spessoreMuschio(C, a, h), u: (a, h) => uOf(C, a, h), v: (h) => vOf(C, h),
    stubs: () => { const L = C.nodi.filter((n) => n.t === 2 && n.z > 0.1); return L.length ? monconi(C, L.map((n) => ({ ...n, a: n.th, y: n.z, R: o.r(n.th, n.z) + o.p(n.th, n.z) })), 1, [w.r, w.g, w.b]) : null; } });
}
// il muschio ha il suo spessore, solo per gli occhi: vicino ai tagli si assottiglia, perché le facce arrivano alla corteccia
const nearCut = (cuts, x, y, z) => { let d = 1; for (const c of cuts) d = Math.min(d, c.E ? Math.abs(c.E[6] * x + c.E[7] * y + c.E[8] * (z - c.z)) : Math.abs(z - c)); const t = clamp2((d - KH) / 0.022, 0, 1); return t * t * (3 - 2 * t); };
// corteccia di un tratto di tronco. log: 1 tronco che si taglia (righe fisse lungo il legno, calcolate una volta sola), 2 fusto sopra il
// tratto che si taglia, 0 pali. cuts: quote e piani dove c'è un taglio (nel legno)
function sideGeometry(kind, r, z0, z1, zOff = 0, log = 1, scale = null, cuts = [], [o0, o1] = []) {
  const N = log === 1 ? (mobile ? 128 : 208) : log ? 96 : 48, rows = [], pos = [], uv = [], idx = [], lz = [], off = zOff + logOff;
  if (log === 1) { const s = mobile ? 0.011 : 0.008, a = z0 - off, b = z1 - off; rows.push(a); for (let j = Math.ceil((a - logShape.z0) / s + 0.35); logShape.z0 + j * s < b - 0.35 * s; j++) rows.push(j); rows.push(b); rows.s = s; }
  else if (log) { for (let z = z0; z < z1 - 0.01; z += z < 4.2 ? 0.022 : 0.12) rows.push(z); rows.push(z1); }
  else for (let j = 0, M = Math.max(2, Math.ceil((z1 - z0) / 0.03)); j <= M; j++) rows.push(z0 + (z1 - z0) * j / M);
  const row = (zm) => { const q = new Float32Array(2 * (N + 1)); for (let i = 0; i <= N; i++) { const th = 6.283185307 * (i % N) / N; q[i] = r * radiusAt(th, zm) + plates(kind, th, zm); q[N + 1 + i] = spessoreMuschio(logShape, th, zm); } return q; };
  rows.forEach((v, j) => {
    const own = log === 1 && j && j < rows.length - 1, zt = log !== 1 ? v : own ? logShape.z0 + v * rows.s : v, z = log === 1 ? zt + off : v, k = scale ? scale(z) : 1;
    let q = null; if (log) { q = own && logShape.righe.get(v); if (!q) { q = row(zt); if (own) logShape.righe.set(v, q); } }
    for (let i = 0; i <= N; i++) {
      const th = 6.283185307 * i / N, c = Math.cos(th), s = Math.sin(th); let rr = q ? q[i] : r * radiusAt(th, z, false) + BARK[kind].relief * (sampleDisp(kind, i / N * barkRep(kind, r), (z + 5) / BARK[kind].tileV) - 0.75);
      if (q && q[N + 1 + i] > 0) rr += q[N + 1 + i] * (log === 1 ? nearCut(cuts, rr * c, rr * s, zt) : 1); rr *= k;
      const e = !j && o0 ? o0(th) : j === rows.length - 1 && o1 ? o1(th) : 0;
      pos.push(rr * c, rr * s, z + e); lz.push((log ? zt : z) + e);
      if (log) uv.push(barkU(th, zt), barkV(kind, zt)); else uv.push(i / N * barkRep(kind, r), (z + 5) / BARK[kind].tileV);
      if (j && i < N) { const b = j * (N + 1) + i, a = b - N - 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('lz', new THREE.Float32BufferAttribute(lz, 1));
  g.setIndex(idx); g.userData.N = N;
  g.computeVertexNormals(); seam(g, N, rows.length);
  return g;
}
// la cucitura fra il primo e l'ultimo lato: stesse normali
function seam(g, N, rows) {
  const n = g.attributes.normal, v = new THREE.Vector3();
  for (let j = 0; j < rows; j++) { const a = j * (N + 1), b = a + N; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); }
}
function capGeometry(kind, r, z, dir, zOff = 0, log = true) {
  const N = log ? (mobile ? 128 : 208) : 48, pos = [0, 0, z], uv = [0.5, 0.5], idx = [];
  for (let i = 0; i <= N; i++) {
    const th = Math.PI * 2 * i / N, rr = r * radiusAt(th, z - zOff - logOff, log) + BARK[kind].relief * 0.1;
    pos.push(rr * Math.cos(th), rr * Math.sin(th), z);
    uv.push(0.5 + 0.5 * Math.cos(th), 0.5 + 0.5 * Math.sin(th) * dir);
  }
  for (let i = 1; i <= N; i++) dir > 0 ? idx.push(0, i, i + 1) : idx.push(0, i + 1, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// parete di un taglio inclinato, nelle coordinate del suo piano (z = distanza dal piano): ellisse con il profilo vero;
// gli anelli della foto sono proiettati lungo l'asse del fusto, quindi si allungano nel verso della pendenza
function tiltedCap(kind, r, slot, off, dir) {
  const N = mobile ? 160 : 240, pos = [0, 0, off], uv = [0.5, 0.5], idx = [], E = slot.E;
  for (let i = 0; i <= N; i++) {
    const th = Math.PI * 2 * i / N, c = Math.cos(th), sn = Math.sin(th), hx = E[0] * c + E[3] * sn, hy = E[1] * c + E[4] * sn, k = Math.hypot(hx, hy), t = Math.atan2(hy, hx);
    let R0 = r;
    for (let q = 0; q < 2; q++) R0 = r * radiusAt((t + 2 * Math.PI) % (2 * Math.PI), slot.z + (E[2] * c + E[5] * sn) * R0 / k) + BARK[kind].relief * 0.1;
    // la parete sta a mezzo solco dal piano: su un piano inclinato si sposta anche di lato, e deve arrivare alla corteccia
    let s = R0 / k;
    for (let q = 0; q < 3; q++) s += (R0 - Math.hypot(s * hx + off * E[6], s * hy + off * E[7])) / k;
    pos.push(c * s, sn * s, off);
    uv.push(0.5 + 0.5 * hx / k, 0.5 + 0.5 * hy / k);
  }
  for (let i = 1; i <= N; i++) dir > 0 ? idx.push(0, i, i + 1) : idx.push(0, i + 1, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const planeMatrix = (E, z, m = new THREE.Matrix4()) => m.set(E[0], E[3], E[6], 0, E[1], E[4], E[7], 0, E[2], E[5], E[8], z, 0, 0, 0, 1);
function onPlane(o, slot) { planeMatrix(slot.E, slot.z).decompose(o.position, o.quaternion, o.scale); return o; }
// Cuneo della tacca staccato: corteccia fra i due piani e le due facce fresche, nello spazio del fusto
const wedgeBark = [];
function wedgeMesh(v) {
  const g = new THREE.Group(), N = 220, M = 12, prof = profile(kind, rad), pos = [], uv = [], lz = [], idx = [], ra = [], rb = [];
  const hz = (P, x, y) => (P[3] - P[0] * x - P[1] * y) / P[2], ka = KH / v.A[2], kb = KH / v.B[2];
  const t00 = Math.atan2(v.d[1], v.d[0]), half = Math.acos(clamp2(v.t0 / rad, -1, 1)) * 1.02;
  for (let i = 0; i <= N; i++) {
    const th = t00 - half + 2 * half * i / N, t = (th % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), c = Math.cos(th), sn = Math.sin(th);
    let zl = 0, zh = 0, rl = rad, rh = rad;
    for (let q = 0; q < 3; q++) { zl = hz(v.A, rl * c, rl * sn) + ka; zh = hz(v.B, rh * c, rh * sn) - kb; if (zh < zl) zl = zh = (zl + zh) / 2; rl = prof(t, zl); rh = prof(t, zh); }
    ra.push([rl * c, rl * sn, zl]); rb.push([rh * c, rh * sn, zh]);
    for (let j = 0; j <= M; j++) {
      const z = zl + (zh - zl) * j / M, rr = prof(t, z);
      pos.push(rr * c, rr * sn, z); uv.push(barkU(th, z), barkV(kind, z)); lz.push(z);
      if (i < N && j < M) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  bg.setAttribute('lz', new THREE.Float32BufferAttribute(lz, 1));
  bg.setIndex(idx);
  bg.computeVertexNormals();
  if (!wedgeBark[kind]) {
    const src = barkMat[kind], m = wedgeBark[kind] = src.clone();
    m.onBeforeCompile = (sh) => { src.onBeforeCompile(sh); Object.assign(sh.uniforms, { nVoid: { value: 0 }, cutZ: { value: new Float32Array(MAXS).fill(99) }, lineC: { value: new THREE.Vector4() } }); }; // la riga di taglio sta sul fusto, non sul cuneo caduto
    m.customProgramCacheKey = () => 'cuneo' + kind;
  }
  g.add(new THREE.Mesh(bg, wedgeBark[kind]));
  for (const [ring, slot, dir, off] of [[ra, v.a, -1, KH], [rb, v.b, 1, -KH]]) {
    // coordinate nel piano del taglio: E trasposta per (p - origine)
    const E = slot.E, P = ring.map(([x, y, z]) => { z -= slot.z; return [E[0] * x + E[1] * y + E[2] * z, E[3] * x + E[4] * y + E[5] * z]; }), q = [0, 0], fp = [], fu = [], fi = [];
    for (const a of P) { q[0] += a[0] / P.length; q[1] += a[1] / P.length; }
    for (const a of [q, ...P]) {
      const hx = E[0] * a[0] + E[3] * a[1], hy = E[1] * a[0] + E[4] * a[1];
      fp.push(a[0], a[1], off); fu.push(0.5 + 0.5 * hx / rad, 0.5 + 0.5 * hy / rad);
    }
    for (let i = 1; i <= P.length; i++) { const n = i === P.length ? 1 : i + 1; dir > 0 ? fi.push(0, i, n) : fi.push(0, n, i); }
    const f = new THREE.BufferGeometry();
    f.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3));
    f.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2));
    f.setIndex(fi);
    f.computeVertexNormals();
    g.add(onPlane(new THREE.Mesh(f, freshMaterial(kind, rad, slot, false, true)), slot));
  }
  // una fetta (non un cuneo intero) ha anche un bordo interno, dove finiva la tacca di prima
  if (rb[0][2] - ra[0][2] > 0.002) {
    const f = new THREE.BufferGeometry(), w = woodColor(kind);
    f.setAttribute('position', new THREE.Float32BufferAttribute([ra[0], ra[N], rb[N], ra[0], rb[N], rb[0]].flat(), 3));
    f.computeVertexNormals();
    g.add(new THREE.Mesh(f, new THREE.MeshStandardMaterial({ color: w, roughness: 0.95, side: THREE.DoubleSide })));
  }
  return g;
}

// ---------------------------------------------------------------- cavalletto a X (pali di abete)
// misure dei cavalletti veri: larghi 71-73 cm, tronco da 30 cm appoggiato a 62 cm da terra (in commercio 60-69), così la motosega
// si tiene con le braccia distese in basso; prima il tronco stava 14 cm più su, all'altezza dello stomaco
const SB = { alpha: 38 * Math.PI / 180, cross: 0.46, up: 0.5, rp: 0.04, frames: SCENES.cavalletto.supports };
const poleMat = (b) => { const m = new THREE.MeshStandardMaterial({ map: b.map, normalMap: b.normalMap, roughnessMap: b.roughnessMap, aoMap: b.aoMap, roughness: 1 }); m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n  reflectedLight.indirectSpecular *= 0.3; reflectedLight.directSpecular *= 0.3;'); }; return m; };
const sawbuck = new THREE.Group();
scene.add(sawbuck);
function buildSawbuck() {
  sawbuck.clear();
  // corteccia senza scheggiature: i pali del cavalletto non sono tagliati
  const k = 0, b = barkMat[k], mat = poleMat(b);
  for (const z of SB.frames) for (const s of [-1, 1]) {
    // gamba: retta che passa per l'incrocio, inclinata di alpha, dal terreno a 0,42 m sopra l'incrocio
    const L1 = SB.cross / Math.cos(SB.alpha), L2 = SB.up, L = L1 + L2;
    const g = sideGeometry(k, SB.rp, -L1, L2, 0, 0);
    const leg = new THREE.Mesh(g, mat);
    leg.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(leg);
    holder.rotation.z = s * SB.alpha;
    holder.position.set(0, SB.cross, z + s * 0.045);
    for (const [zz, d] of [[-L1, -1], [L2, 1]]) {
      const cap = new THREE.Mesh(capGeometry(k, SB.rp, zz, d, 0, 0), faceMaterial(k, SB.rp));
      cap.rotation.x = -Math.PI / 2;
      holder.add(cap);
    }
    sawbuck.add(holder);
  }
  // traverse basse fra i due telai
  for (const s of [-1, 1]) {
    const L = SB.frames[1] - SB.frames[0] + 0.2;
    const g = sideGeometry(k, 0.03, -L / 2, L / 2, 0, 0);
    const m = new THREE.Mesh(g, mat);
    m.position.set(s * (SB.cross - 0.25) * Math.tan(SB.alpha), 0.25, (SB.frames[0] + SB.frames[1]) / 2);
    sawbuck.add(m);
  }
  sawbuck.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
}
// scena a terra: due tronchetti d'abete (diametro 16 cm, lunghi 90 cm) di traverso sotto il tronco
const sleepers = new THREE.Group();
scene.add(sleepers);
function buildSleepers() {
  sleepers.clear();
  const k = 0, b = barkMat[k], mat = poleMat(b);
  const R = SCENES.terra.sleeper / 2;
  for (const [n, z] of SCENES.terra.supports.entries()) {
    const holder = new THREE.Group();
    holder.add(new THREE.Mesh(sideGeometry(k, R, -0.45, 0.45, 0, 0), mat));
    for (const [zz, d] of [[-0.45, -1], [0.45, 1]]) holder.add(new THREE.Mesh(capGeometry(k, R, zz, d, 0, 0), faceMaterial(k, R)));
    holder.rotation.y = Math.PI / 2 + (n ? 0.12 : -0.09);
    holder.position.set(0.05, R, z);
    sleepers.add(holder);
  }
  sleepers.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
}

// ---------------------------------------------------------------- motosega (motosega.js): barra, catena e corpo di quella scelta
// Sistema della motosega: x dai ramponi verso la punta, y dalla linea di taglio in su, z verso il lato frizione. barG: lo stesso,
// ma con y = 0 sull'asse della barra
const saw = new THREE.Group(), barG = new THREE.Group();
frameG.add(saw); saw.add(barG);
// denti cromati e lucidi, il resto acciaio con un velo d'olio
const cutterChrome = new THREE.MeshStandardMaterial({ color: 0xe2e5e8, metalness: 1, roughness: 0.16, transparent: true });
const moto = new Motosega(barG, { shaded, tex, ver, materiali: { catena: chainSteel, denti: cutterChrome, acciaio: steel, buio: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 1 }), ramponi: new THREE.MeshStandardMaterial({ color: 0x9a9b9a, metalness: 0.85, roughness: 0.46 }) } });
moto.monta(motoId);

// ---------------------------------------------------------------- l'operatore (operatore.js): chi tiene la motosega
// Col telefono come motosega resta nascosto.
// I suoi file (circa 1,5 MB) si scaricano dopo l'avvio
const oper = new Operatore(scene), tools = new Attrezzi(scene, oper); tools.tiro = new Tiro(tools, scene);
let operOn = true, operV = 0;
try { operOn = localStorage.getItem('taglio3d.operatore') !== 'no'; } catch { /* niente memoria */ }
// altezza da terra dei ramponi fra cui chi taglia arriva con tutte e due le mani sulle impugnature (m)
// (m da terra) in basso la linea di taglio, in alto le mani: mai sopra le spalle. armTop: quota della linea di taglio con la barra inclinata di a
const ARMS = [0.10, 1.38, 1.46], armTop = (a) => Math.min(ARMS[1] + 0.1 * Math.sin(a) - 0.2 * Math.cos(a), ARMS[2] + 0.4 * Math.sin(a) - 0.085 * Math.cos(a));
const operHere = () => operOn && oper.ready && !arm.on && !((LOG.vertical || pz) && (woodOn || moving || vacant));
let operLoad = null;
function loadOper() {
  if (operLoad) return operLoad;
  const L = new THREE.TextureLoader(), tx = (u, s) => new Promise((ok, no) => L.load(mobile ? u : u.replace(/(op_giacca_\w+)\.jpg/, '$1_2k.jpg'), (t) => { t.flipY = false; if (s) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; ok(t); }, undefined, no));
  return operLoad = oper.load((u) => fetch(ver(u)).then((r) => { if (!r.ok) throw new Error(u); return r.json(); }), tx).then(async () => {
    // i programmi della scheda grafica si preparano prima, così non c'è uno scatto quando compare
    oper.ready = false; oper.group.visible = true; tools.axe.visible = true; try { await renderer.compileAsync(oper.group, camera, scene); await renderer.compileAsync(tools.axe, camera, scene); } catch { /* si preparano al primo disegno */ } oper.group.visible = tools.axe.visible = false; oper.ready = true; oper.snap();
  }).catch((e) => { console.warn('operatore', e); operLoad = null; });
}
// Ritirata quando la pianta parte (ritirata.js). La motosega della fisica resta al ceppo: si sposta solo quella disegnata. Appena si
// riprende il comando chi taglia è di nuovo al ceppo
let flee = null, shoveTh = null; const cadV = { y: 0, p: 0, z: 1, tap: null }; // cadV: di quanto si è girata col dito la visuale della caduta
let uomo = null; const passag = new Passaggio(); // uomo: chi taglia, colpito dalla pianta (colpito.js)
 // shoveTh: inclinazione della pianta quando si comincia a spingerla
const flL = new THREE.Matrix4(), flG = new THREE.Vector3();
function startFlee(T, D = T.d) { // D: dove cade davvero
  if (lav && lav.win.falls(T)) { camWant = true; return; } // è al verricello, lontano dal ceppo
  shoveTh = null; if (!oper.on || flee || uomo || !LOG.vertical || window.__immobile) return;
  if (window.__fugaA) D = turned(D, window.__fugaA); // prove automatiche: lo manda sotto la pianta
  finger.id = finger.tip = finger.T = null; finger.gas = 0; // la visuale si allontana: il dito che premeva non deve trascinare la motosega
  barG.updateWorldMatrix(true, false);
  const A = bosco && bosco.active;
  const tool = tools.grab(barG.matrixWorld);
  if (tool) camSide = -T.d[0] * tool.pose[1] - T.d[1] * tool.pose[0] >= 0 ? 1 : -1; // la telecamera dalla parte dove scappa
  flee = new Ritirata(oper, { tool, M: barG.matrixWorld, d: [D[0], -D[1]], r: rad, trees: bosco ? bosco.trees.filter((t) => t !== A).map((t) => [t.x - A.x, t.z - A.z]) : [] }); flee.T = T;
  // la telecamera sta di lato quanto basta perché chi guarda la caduta resti a un terzo dell'immagine e non copra la pianta a terra
  Object.assign(cadV, { y: 0, p: 0, z: 1 });
  const port = camera.aspect < 1, back = port ? 9.5 : 7, d = [T.d[0], -T.d[1]], E = flee.end(), q = [E[0] * d[0] + E[1] * d[1], (E[1] * d[0] - E[0] * d[1]) * -camSide]; let bc = 9;
  for (let y = 3.6; y <= 9.6; y += 0.2) { const c = Math.abs(Math.atan2(q[1] - y, q[0] + back) - Math.atan2(-y, back + 5.5) - (port ? 0.15 : 0.26)) + 0.02 * Math.abs(y - (port ? 6.5 : 8)); if (c < bc) { bc = c; flee.side = y; } }
}
// la pianta si muove ancora: chi taglia non torna al ceppo, qualunque cosa si tocchi
const cade = () => !!tree && !['su', 'fermo'].includes(tree.phase);
// toccando un comando, o l'immagine a pianta ferma, si torna al ceppo
function tornaCeppo() { if (cade()) return false; camWant = false; if (flee) flee.basta = true; return true; }
function fleeTick(dt) {
  const f = flee, T = tree;
  if (!f) {
    // spinta con la stanga o alzata coi cunei: appena si muove davvero chi spinge se ne va
    if (shoveTh != null && T && Math.abs(T.th - shoveTh) > 0.07 && (camWant || tools.busy)) { camWant = true; startFlee(T); }
    return;
  }
  if (!T || f.T !== T || f.basta || !operHere() || T.poised) { flee = null; oper.snap(); oper.u.fade.value = oper.u.near.value = 0; return; }
  // la cima mentre viene giù; alla fine si volta verso dove è caduta
  const D = T.d, q = T.at(0, Math.max(1, (TREE.H - T.hb) * 0.6)); flG.set(T.org[0] + D[0] * q[0], Math.max(0.5, q[1]), -(T.org[1] + D[1] * q[0]));
  f.tick(dt, [D[0] * 4, -D[1] * 4], flG);
  if (f.tool) { tools.run(dt, f, f); if (f.saw) drawSaw(f.saw); } else drawSaw(f.M);
}
// motosega disegnata altrove da dove sta quella della fisica (M: sistema della scansione nel mondo)
// Nel secondo taglio la motosega sta sul piano di quello, un po' storto rispetto al primo (vedi Slot.sfasa): piccola rotazione attorno al centro del taglio
const storto = { k: 0, D: null, P: new THREE.Matrix4(), R: new THREE.Matrix4(), X: new THREE.Vector3(), Y: new THREE.Vector3(), Z: new THREE.Vector3() };
function stortaTick(dt) {
  const w = storto, s = rig.slot, on = !!(s && s.due && !trav && rig.lato2(s) === 2 && rig.inLog()); w.k += ((on ? 1 : 0) - w.k) * (1 - Math.exp(-dt * (on ? 9 : 5))); if (on) w.D = s.due; if (w.k < 0.004 || !w.D) return;
  const [d, a, b] = w.D, k = w.k; if (LOG.vertical) planeMatrix(FLAT3, rig.z, w.P); else w.P.makeRotationX(fr.th).setPosition(0, fr.y, fr.z);
  w.Z.set(-a * k, -b * k, 1).normalize(); w.X.set(1, 0, a * k).addScaledVector(w.Z, 0).normalize(); w.Y.crossVectors(w.Z, w.X).normalize(); w.R.makeBasis(w.X, w.Y, w.Z).setPosition(0, 0, d * k);
  saw.updateMatrix(); flL.copy(w.P).multiply(w.R).multiply(w.P.invert()).multiply(saw.matrix).decompose(saw.position, saw.quaternion, saw.scale);
}
const FLAT3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
function drawSaw(M) { flL.copy(barG.matrix).invert().premultiply(M).premultiply(sawL.copy(saw.parent.matrixWorld).invert()).decompose(saw.position, saw.quaternion, saw.scale); }
// Colpo d'accetta dato da chi taglia. Torna false se non c'è nessuno a darlo (operatore nascosto): allora vale subito
function strike(kind, spots, hit, more) {
  if (!oper.on || flee || !LOG.vertical || !spots.length) return false;
  barG.updateWorldMatrix(true, false);
  const A = bosco && bosco.active, avoid = [[0, 0, rad * 1.4]]; if (bosco) for (const t of bosco.trees) if (t !== A && Math.hypot(t.x - A.x, t.z - A.z) < 4) avoid.push([t.x - A.x, t.z - A.z, 0.25]);
  return tools.blow(kind, { spots, hit, avoid, M: barG.matrixWorld.clone(), inWood: rig.inLog(), r: rad, vert: true, ...more });
}
// ---- la pianta che cade addosso a chi taglia (colpito.js)
const piantaCade = () => ({ asse: lav.x.axis, h0: tree.hb, H: TREE.H, r: trunkR, chioma: crownL, c0: TREE.crown0 });
function urtoUomo(dt) {
  if (!tree || !lav || !['cerniera', 'libera', 'spacco', 'sedia'].includes(tree.phase)) { if (!uomo) passag.P = null; return; }
  const o = piantaCade(); passag.segui(dt, o); if (bosco && passag.P) bosco.sotto.schiaccia(passag.P, o, (x, z) => bosco.back(x, z), bosco.active); if (uomo || !oper.on || !oper.live || !oper.H.Pelvis) return; const u = passag.tocca(oper, o); if (u) colpisci(u);
}
function colpisci(u) {
  const T = tree, D = new THREE.Vector3(T.d[0], 0, -T.d[1]), P = oper.H.Pelvis, v0 = flee ? [flee.w[0] * flee.v, flee.w[1] * flee.v] : [0, 0], L = new THREE.Vector3().subVectors(P, u.da).setY(0); L.addScaledVector(D, -L.dot(D));
  // esce di lato: dalla parte dove già sta, o dove stava andando
  if (L.length() < 0.06) { L.set(-D.z, 0, D.x); if (L.x * v0[0] + L.z * v0[1] < 0) L.negate(); } L.normalize();
  const v = u.vel.clone().clampLength(0, 8).multiplyScalar(u.chi === 'fusto' ? 0.55 : 0.5).addScaledVector(L, (u.chi === 'fusto' ? 0.55 : 0.25) * Math.min(u.v, 7)); v.y = Math.max(v.y, -3.5);
  const m = new Manichino(oper, v0); m.colpo(u.dove, v, 0.6, u.chi === 'fusto' ? 0.3 : 0.55); barG.updateWorldMatrix(true, false);
  const a = Math.abs(angOf([T.d[0], -T.d[1]], [P.x, P.z])), giro = Math.abs(angOf(T.notch || T.d0, T.d));
  uomo = { m, acc: flee && flee.tool ? new Volata(tools.axeM, v.clone().multiplyScalar(0.4), 0.03, true) : null, sega: flee && flee.tool ? null : new Volata(flee ? flee.M : barG.matrixWorld, v.clone().multiplyScalar(0.4), oper.base[1]), t: 0, lato: L, chi: u.chi, v: u.v, dist: Math.hypot(P.x, P.z), perche: T.hung ? 'sedia' : giro > 25 ? 'giro' : a < 70 ? 'davanti' : 'vicino', gr: Math.round(giro) };
  finger.id = finger.tip = finger.T = null; finger.gas = 0; if (auto) stop(); setGas(0); dropSticks(); tools.clear(); flee = null; camWant = true; camSpot = null;
  if (acceso) { acceso = false; rig.off = true; avvSuono('leva'); } thud(1.6); boom(1.1); crack(0.6, 420); haptics.aBody = 120; if (haptics.colpo) haptics.colpo(420); shake = 1; doneMsg = 'La pianta lo ha preso'; status(doneMsg); hintHold = 3;
}
let shake = 0;
function uomoTick(dt) {
  const U = uomo, P = oper.H.Pelvis; U.t += dt; U.m.passo(dt, passag.P ? passag.vicini(P, piantaCade()) : [], U.lato); oper.disteso((k) => U.m.at(k), dt, { cam: camera.position, look: camera.position }); if (U.sega) drawSaw(U.sega.passo(dt)); tools.axe.visible = !!U.acc; if (U.acc) { tools.axeM.copy(U.acc.passo(dt)); tools.axe.matrixWorldNeedsUpdate = true; }
  if (!U.detto && U.t > 2.2) { U.detto = true; colpitoDice(); }
}
function colpitoDice() {
  const U = uomo, q = decimal(U.dist), T = { sedia: 'Il fusto si \u00E8 spaccato per lungo e il piede \u00E8 scattato indietro, verso di lui.', giro: 'La pianta \u00E8 andata a ' + U.gr + '\u00B0 dalla tacca, dalla parte dove lui stava scappando.', davanti: 'Era dalla parte dove la pianta cade, a ' + q + ' m dal ceppo.', vicino: 'Era ancora vicino alla pianta, a ' + q + ' m dal ceppo.' }[U.perche];
  $('#colpito p').textContent = (U.chi === 'fusto' ? 'Il fusto' : 'La chioma') + ' lo ha preso a ' + decimal(U.v) + ' m/s. ' + T; $('#colpito i').textContent = 'Dal vero \u00E8 l\u2019incidente pi\u00F9 grave del bosco. La via di fuga si sceglie prima di tagliare: 45\u00B0 all\u2019indietro rispetto alla caduta, almeno 6 metri, guardando la pianta.'; $('#colpito').hidden = false;
}
function uomoVia() { if (!uomo) return; uomo = null; shake = 0; $('#colpito').hidden = true; oper.snap(); camWant = false; if (rig) rig.off = !acceso; }
$('#colpR').onclick = () => toolCut(() => { uomoVia(); reset(); }); $('#colpC').onclick = () => toolCut(uomoVia);
// mondo dalle coordinate del fusto (x, y di traverso, z in alto)
const fromLog = (x, y, z) => new THREE.Vector3(x, z, -y);
function operTick(dt, look) {
  const on = operHere();
  // compare sfumando, senza saltare fuori all'improvviso
  if (on !== oper.on) { oper.on = on; oper.snap(); oper.u.fade.value = oper.u.near.value = 0; }
  operV += ((on ? 1 : 0) - operV) * Math.min(1, dt * 3);
  SAWSH.aoMK.value = on ? oper.u.near.value : 0;
  if (!on) { oper.group.visible = tools.axe.visible = false; if (tools.busy) tools.clear(); return; }
  if (uomo) { uomoTick(dt); return; }
  // prese e posture sono nel sistema della scansione (barG): il corpo macchina è disegnato lì, 5 cm sopra la linea di taglio
  barG.updateWorldMatrix(true, false);
  const J = flee ? null : tools.tick(dt, barG.matrixWorld), A = J || flee || !tree ? null : tools.lean(dt, LOG.vertical && tree.phase === 'su' && tree.help > 0 && rig.inLog(), rad, [tree.d0[0], -tree.d0[1]]);
  if (J && J.saw) { drawSaw(J.saw); barG.updateWorldMatrix(true, false); }
  if (J && J.vert) oper.update(dt, barG, { freno: freno.fa ? freno.mano : null, vert: true, trunk: J.trunk, pose: J.pose, hands: J.hands, rigid: true, gaze: J.gaze, piedi: J.piedi, torci: J.torci, anca: J.anca, gas: rig.thEff || 0, cam: camera.position, look: camera.position });
  else if (LOG.vertical && trav && trav.T && trav.ph === 'va') { const T = trav.T; oper.update(dt, barG, { freno: freno.fa ? freno.mano : null, vert: true, trunk: { x: 0, z: 0, r: rad }, rigid: true, pose: T.P, passi: T.passi, gaze: T.gaze, gas: rig.thEff || 0, cam: camera.position, look: camera.position }); }
  else if (LOG.vertical) oper.update(dt, barG, { freno: freno.fa ? freno.mano : null, vert: true, trunk: { x: 0, z: 0, r: rad }, flee: !!flee, meta: meta(), pose: J ? J.pose : flee && flee.P, aim: J && J.aim, hands: J ? J.hands : flee ? flee.hands : A, rigid: !!(J && J.pose || flee), passi: flee ? flee.passi : J && J.passi || null, evita: J && J.evita || null, piedi: J && J.piedi || null, gaze: J ? J.gaze : flee && flee.gaze, gas: rig.thEff || 0, cam: camera.position, look: flee || J ? camera.position : look });
  else if (trav && trav.T && trav.ph === 'va') { const T = trav.T; oper.update(dt, barG, { ...ramiTerra(), freno: freno.fa ? freno.mano : null, rigid: true, pose: T.P, passi: T.passi, polo: T.polo, gaze: T.gaze, r: T.r, lato: trav.lato, gas: rig.thEff || 0, cam: camera.position, look: camera.position }); }
  else oper.update(dt, barG, { ...ramiTerra(), freno: freno.fa ? freno.mano : null, meta: meta(), pose: J && J.pose, hands: J && J.hands, gaze: J && J.gaze, r: pz ? rig.r : rad, lato: LOG.lato, wall: muroPiedi(), gas: rig.thEff || 0, cam: camera.position, look });
  tools.after(flee && flee.tool, dt, camera.position); if (zeppe.length) zeppeTick(dt);
}

// ---------------------------------------------------------------- stato e tronco
let diameter = 30, kind = 0, rig, rad, cy, fall = 0, phase = 0, revision = 0, throttle = 0, zTarget = 0.25;
let sforzoT = 0; // da quanto il motore è sotto la coppia massima a gas aperto (s): mentre prende giri all'inizio del taglio non è uno sforzo da segnalare
const aOrecchio = () => rig.contact ? clamp2(0.85 * rig.ear, 0.15, 0.85) : 0.45; // spinta del taglio automatico (parte di OP.Fmax)
let autoPush = 0.45, autoTip = 0, autoM = null, autoLT = 0, autoFermo = 0, autoVolte = 0, tiltWas = false, elapsed = 0, previous = null, auto = false, autoLift = false, space = false, held = false, aTarget = 0, autoP = 0;
// scena: 'cavalletto' o 'terra'. pieces: pezzi caduti (corpo rigido e gruppo 3D)
let sceneName = 'cavalletto', pieces = [], doneMsg = '', kerfClock = 0;
// tronco a terra diviso (crollo.js): le parti si siedono e restano inclinate. fr: dove passa l'asse del tronco sotto la motosega (y, z) e quanto è
// inclinato lì (th, col coseno c e il seno s). onLog: dal piano della barra (x da chi taglia verso il tronco, y dall'asse, dz verso la frizione) al
// mondo; logDir: lo stesso per una direzione. Se chi taglia è dall'altra parte (LOG.lato -1) x e dz vanno al contrario
let crollo = null; const fr = { th: 0, c: 1, s: 0, y: 0, z: 0 };
const logDir = (x, y, dz, out) => { dz *= LOG.lato; return out.set(LOG.lato * x, y * fr.c - dz * fr.s, y * fr.s + dz * fr.c); };
const onLog = (x, y, dz, out) => { logDir(x, y, dz, out); if (crollo) { out.y += fr.y; out.z += fr.z; } else { out.y += cy; out.z += rig.z; } return out; };
// tronco che scorre sul cavalletto dopo ogni taglio: logOff = quanto è avanzato (m); il legno (corteccia, nodi, tagli)
// ha coordinate z - logOff. slidePending: tempo che resta prima di farlo scorrere; slide: scorrimento in corso
let logOff = 0, slidePending = null, slide = null, stallT = 0, psiTarget = 0;
// tronco coricato: di quanto è girata la vista attorno al taglio (0 da una parte, mezzo giro dall'altra: vedi traversa.js)
let latoA = 0;
// pianta: inclinazione voluta del piano della barra, fase del taglio automatico, distanza dall'asse del fondo della tacca
let leanSel = 0, gara = null; // gara: prove.js
function setLean(x, y) { leanV = [x, y]; maskU.leanU.value.set(LOG.vertical ? x : 0, LOG.vertical ? y : 0); }
let lav = null; const flexV = [0, 0]; // attrezzi usati col dito (lavoro.js); quanto la fune piega la pianta intera
let tree = null, leanV = [0, 0], camAuto = 0, camWant = false, camHigh = 0, camSide = 1, fallTime = 0;
let incTarget = 0, step3 = null, pivotT = 0.09, pivotN = 0, wedgeClock = 0;
const logs = new THREE.Group();
frameG.add(logs);
const cut = $('#cut'), hint = $('#hint'), tip = hint.textContent;
// Messaggi: una riga in alto. Uno nuovo si vede per qualche secondo, poi resta solo la "i"; quelli che seguono il taglio
// (cambiano solo i numeri) restano finché servono, quelli di pericolo sempre. Toccandolo si legge per intero
let incWas = false; // l'angolo lo comanda il telefono
let hintKey = '', hintT = 0, hintWarn = false, hintLive = false;
// gli stessi consigli, detti con le dita
const fingerSay = (m) => /^Joystick sinistro/.test(m) ? 'Un dito sull\u2019impugnatura muove la motosega \u00B7 un altro sulla barra gira la punta \u00B7 appoggia e premi per tagliare: il gas resta al massimo finch\u00E9 tieni il dito' + (LOG.vertical ? ' \u00B7 TIENI: altezza e angolo' : '')
  : /^Catena ferma: dai gas/.test(m) ? 'Appoggiata: premi col dito oltre il legno e il taglio parte'
  : /^Barra nel taglio, catena ferma/.test(m) ? m.replace(/^Barra nel taglio, catena ferma \u00B7 Per uscire joystick sinistro/, 'Barra nel taglio: premi per continuare \u00B7 per uscire tirala')
  : /^Rami tagliati/.test(m) ? m.replace('col gas aperto spostati', 'spostati')
  : m.replace(/joystick sinistro in avanti/i, 'trascinala in avanti').replace(/joystick sinistro/i, 'trascinala').replace('(joystick destro in gi\u00F9)', '(un dito sulla barra, in gi\u00F9)').replace('(joystick destro)', '(un dito sulla barra)').replace('joystick destro', 'un dito sulla barra');
const status = (m, warn = false) => {
  // col telefono in mano gli stessi consigli, ma detti con i suoi movimenti
  if (arm.on) m = /^Joystick sinistro/.test(m) ? (hand.kind === 'ar' ? 'Tieni premuto GAS e muovi il telefono come la motosega' + (LOG.vertical ? ' \u00B7 piegalo di lato per inclinare la barra' : '') : 'Gira il telefono per girare la punta \u00B7 joystick: sposta la motosega')
    : m.replace(/porta INCLINA a 60\u00B0/, 'piega il telefono di lato di 60\u00B0').replace('INCLINA in piano', 'il telefono dritto').replace('tocca LATO per passare di l\u00E0', 'passa dalla parte opposta').replace('porta ATTORNO', 'girati').replace(/ALTEZZA 2 cm/, 'alzati 2 cm');
  else if (finger.on) m = fingerSay(m);
  if (!arm.on && incWas) m = m.replace(/porta INCLINA a 60\u00B0/, 'piega il telefono a destra di 60\u00B0').replace('INCLINA in piano', 'il telefono dritto');
  if (hint.textContent !== m) hint.textContent = m;
  const k = m.replace(/[\d,]+/g, '#');
  if (k !== hintKey) { hintKey = k; hintT = 0; hint.classList.remove('min', 'full'); }
  if (warn !== hintWarn) { hintWarn = warn; hint.classList.toggle('warn', warn); if (warn) hint.classList.add('full'); else hint.classList.remove('full'); }
};
// pianta tagliata che non cade: il messaggio resta finché non la si tira giù
function treeStop() {
  const T = tree;
  if (!T || woodOn || !LOG.vertical) return '';
  if (T.pull && T.phase !== 'fermo') return 'Il verricello tira via il piede: stai lontano';
  if (T.poised) return 'In bilico sul ceppo: tocca Spingi la pianta' + (operOn ? ' · Con Usa la spingi tu, con la stanga' : '');
  if (!T.lodged) return '';
  const hd = T.urti && T.urti.holder;
  return 'Impigliata' + (hd ? ' in ' + SPECIE[hd.tree.kind].toLowerCase() + ' a ' + Math.round(hd.dist) + ' m' : '') + ': tocca Usa il ' + (lav ? lav.win.meglio() : 'verricello');
}
function hintTick(dt, live) {
  if (hintLive && !live) hintT = Math.max(0, hintT - 2);
  hintLive = live;
  hintT = live || hintWarn ? 0 : hintT + dt;
  const full = hint.classList.contains('full');
  if (!hintWarn && hintT > (full ? 9 : 5) && !hint.classList.contains('min')) { hint.classList.remove('full'); hint.classList.add('min'); }
}
hint.onclick = () => { const f = !hint.classList.contains('full'); hint.classList.remove('min'); hint.classList.toggle('full', f); hintT = 0; };
// distanza dell'asse dagli appoggi, in media: quanto sporge il tronco nelle direzioni dirs
function seat(dirs) {
  const f = profile(kind, rad); let s = 0;
  for (const z of LOG.supports) for (const d of dirs) { let m = 0; for (let i = -20; i <= 20; i++) m = Math.max(m, f((d + i * 0.04 + 12.566370614) % 6.283185307, z) * Math.cos(i * 0.04)); s += m; }
  return s / LOG.supports.length / dirs.length;
}
function cradleY(r) { return SB.cross + (r + SB.rp) / Math.sin(SB.alpha); }
// profilo vero del tronco (lo stesso della mesh): ovalità, lobi e rilievo della corteccia
function profile(k, r) {
  // z del mondo; il legno ha le sue coordinate (z - logOff), che restano attaccate al tronco quando scorre
  const f = (th, z) => { const zm = z - logOff; return r * radiusAt(th, zm) + plates(k, th, zm); }; f.chiave = () => logShape.id * 64 + logOff; return f;
}
// tratti di tronco ancora al loro posto, divisi dai tagli completati
function segmentsOf() {
  const cuts = rig.cuts.filter((c) => (c.sep || c.split) && !c.tilted).map((c) => c.z).sort((a, b) => a - b);
  const bounds = [LOG.start, ...cuts.flatMap((z) => [z - KH, z + KH]), LOG.end], out = [];
  for (let i = 0; i < bounds.length; i += 2) {
    const z0 = bounds[i], z1 = bounds[i + 1];
    if (z1 - z0 < 1e-3 || rig.gone.some(([a, b]) => z0 >= a - 1e-6 && z1 <= b + 1e-6)) continue;
    out.push({ z0, z1, slot0: rig.cuts.find((c) => (c.sep || c.split) && !c.tilted && Math.abs(c.z + KH - z0) < 1e-6), slot1: rig.cuts.find((c) => (c.sep || c.split) && !c.tilted && Math.abs(c.z - KH - z1) < 1e-6) });
  }
  return out;
}
// appena un taglio si stacca: ogni tratto resta sugli appoggi, si inclina sull'unico appoggio o cade
function settleSegments() {
  if (LOG.scene === 'terra') return crolloSettle();
  const segs = segmentsOf(), fates = segs.map((s) => {
    const sup = LOG.supports.filter((z) => z > s.z0 + 0.02 && z < s.z1 - 0.02), { zc } = segMass(rig, s.z0, s.z1);
    if (!sup.length) return { fate: 'fall' };
    if (sup.length > 1 || Math.abs(zc - sup[0]) < 0.02) return { fate: 'static' };
    return { fate: 'tip', dir: Math.sign(zc - sup[0]) };
  });
  let fell = false;
  segs.forEach((s, i) => {
    if (fates[i].fate !== 'fall' && fates[i].fate !== 'tip') return;
    const { m } = segMass(rig, s.z0, s.z1), body = new Body(m, profile(kind, rad), s.z0, s.z1, cy);
    rig.gone.push([s.z0, s.z1]);
    const group = new THREE.Group();
    scene.add(group);
    const piece = { body, group, z0: s.z0, z1: s.z1, zRef: (s.z0 + s.z1) / 2, off: logOff };
    { const sl = rig.slot, f = sl && sl.fold; if (f && (s.slot0 === sl || s.slot1 === sl)) { body.fold([0, cy + f.y, sl.z], f.t, f.M, f.A); crack(0.25, 1700); } }
    buildSegment(s, group, 0, -piece.zRef, true);
    group.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
    pieces.push(piece);
    dust.release(new THREE.Vector3(), s.z0, s.z1);
    fell = true;
  });
  return fell;
}
// a terra: i tratti lunghi si siedono e restano lì da tagliare ancora, quelli corti si staccano e rotolano
function crolloSettle() {
  const segs = segmentsOf().map((s) => ({ ...s, ...segMass(rig, s.z0, s.z1) })), min = Math.max(0.3, 1.5 * rad) - 1e-3;
  if (!crollo) { crollo = new Crollo({ r: rad, rs: cy - LOG.sleeper, cy, z: SCENES.terra.supports }); crollo.dividi([{ z0: LOG.start, z1: LOG.end, ...segMass({ ...rig, cuts: [] }, LOG.start, LOG.end) }]); crollo.assesta(); LOG.dig = 0.02; }
  for (const s of segs) {
    if (s.z1 - s.z0 >= min) continue;
    const a = crollo.asta((s.z0 + s.z1) / 2), body = new Body(s.m, profile(kind, rad), s.z0, s.z1, cy), W = (h, z) => crollo.punto(a, h, z), group = new THREE.Group(), piece = { body, group, z0: s.z0, z1: s.z1, zRef: (s.z0 + s.z1) / 2, r: rad, off: logOff };
    { const [y, z] = W(body.c[1], body.c[2]); body.x = [body.c[0], y, z]; body.q = [Math.sin(a.th / 2), 0, 0, Math.cos(a.th / 2)]; }
    rig.gone.push([s.z0, s.z1]); scene.add(group);
    { const sl = rig.slot, f = sl && sl.fold; if (f && (s.slot0 === sl || s.slot1 === sl)) { const [y, z] = W(f.y, sl.z); body.fold([0, y, z], f.t, f.M, f.A); crack(0.25, 1700); } }
    buildSegment(s, group, 0, -piece.zRef, true);
    group.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
    pieces.push(piece);
  }
  crollo.dividi(segs.filter((s) => s.z1 - s.z0 >= min)); crollo.lento = true; for (const z of zeppe) if (z.slot.wedge) crollo.spessore(z.slot.z - KH, z.d * 0.18);
  for (const s of segs) dust.release(new THREE.Vector3(), s.z0, s.z1);
  crollo.taglio = rig.slot.z; crollo.cr = 0; crollo.poi = null; crollo.nuovo = true;
  return true;
}
// dove conviene tagliare dopo: a 45 cm dal capo seduto a terra del tratto più lungo, lontano dai tronchetti
function crolloPosto() {
  const C = crollo, L = C.aste.filter((a) => a.z1 - a.z0 > 0.7).sort((p, q) => (q.z1 - q.z0) - (p.z1 - p.z0) || Math.abs(p.z1 - C.taglio) - Math.abs(q.z1 - C.taglio))[0];
  if (!L) { doneMsg = 'Tronco fatto a pezzi · Ricomincia per averne un altro'; status(doneMsg); hintHold = 6; return; }
  const giu = L.th > 0, q = Math.max(0.45, 1.7 * rad), z = giu ? L.z1 - q : L.z0 + q, v = LOG.supports.find((w) => Math.abs(w - z) < LOG.keep + 0.03);
  C.poi = clamp2(v == null ? z : v + (giu ? 1 : -1) * (LOG.keep + 0.03), L.z0 + 0.12, L.z1 - 0.12);
}
const crolloG = (g) => { const a = g.userData.asta; g.position.set(0, a.y, a.z); g.rotation.x = a.th; };
// a ogni immagine: le parti si muovono, i tronchetti rotolano, la motosega resta dov'era. Poi appoggi e inclinazione sotto la motosega
function crolloTick(dt) {
  if (!crollo) { fr.th = fr.s = 0; fr.c = 1; fr.y = cy; fr.z = rig.z; return; }
  const C = crollo, era = fr.y, moto = C.tick(dt);
  if (moto || C.nuovo) {
    if (moto && C.t > 0.4) for (const p of pieces) if (p.body.asleep) { p.body.asleep = false; p.body.still = 0; } // chi si muove li può spingere
    C.nuovo = false; for (let a; a = C.ribaltata();) crolloLibera(a);
    // i trucioli posati sul tronco non restano a mezz'aria mentre scende
    if (!moto || (C.rl = (C.rl || 0) - dt) < 0) { C.rl = 0.08; for (const a of C.aste) if (!moto || Math.hypot(a.vy, a.vz) + Math.abs(a.om) > 0.01) dust.release(new THREE.Vector3(), a.z0, a.z1); }
    for (const g of logs.children) if (g.userData.asta) crolloG(g);
    C.rulli.forEach((R, j) => { const g = sleepers.children[j]; g.position.z = R.z; for (const m of g.children) m.rotation.z = (R.z - R.z0) / C.rt; });
    if (C.t < 0.55 && (C.cr -= dt) < 0) { C.cr = 0.07 + 0.1 * Math.random(); crack(0.14, 900 + 1100 * Math.random()); haptics.aBody = Math.max(haptics.aBody, 5); }
    for (const [k, v, m] of C.ev.splice(0)) if (k === 'tonfo') { thud(Math.min(2.2, 0.55 * v * Math.sqrt(m / 40))); noise(0.3, 'lowpass', 240, 0.8, Math.min(0.8, 0.22 * v * Math.sqrt(m / 60)), 0.16); haptics.aBody = 30; }
      else if (k === 'fermo') crolloFermo();
  }
  // dove passa l'asse sotto la motosega. Nel solco aperto fra due parti: a metà, dritta
  let a = C.asta(rig.z), th, y, z; const S = C.aste;
  if (a) { th = a.th; [y, z] = C.punto(a, 0, rig.z); } else if (!S.length) { th = 0; y = fr.y; z = rig.z; } else {
    let i = S.findIndex((q) => q.z0 > rig.z); if (i < 0) i = S.length; const A = S[i - 1], B = S[i], p = A && C.punto(A, 0, A.z1), q = B && C.punto(B, 0, B.z0);
    if (A && B && B.z0 - A.z1 < 0.02) { y = (p[0] + q[0]) / 2; z = (p[1] + q[1]) / 2; th = (A.th + B.th) / 2; } else { const Q = !B || A && rig.z - A.z1 < B.z0 - rig.z ? A : B; th = Q.th; [y, z] = C.punto(Q, 0, rig.z); }
  }
  const dentro = rig.inLog() || rig.touch, k = moto || dentro ? 1 : 1 - Math.exp(-dt * 9);
  fr.y += (y - fr.y) * k; fr.z = z; fr.th += dentro && !moto ? th - fr.th : clamp2(th - fr.th, -0.9 * dt, 0.9 * dt); fr.c = Math.cos(fr.th); fr.s = Math.sin(fr.th);
  cy = fr.y; LOG.cy = fr.y / fr.c;
  // mentre le parti scendono la motosega resta alla sua altezza da terra; la barra nel taglio non può uscire in alto, dove i bordi si toccano
  let dy = moto ? era - fr.y : 0; const su = rad - SAW.barH - 0.006; if (!a && rig.y < rad - 0.03 && rig.x > -rad - SAW.noseX - SAW.noseR && rig.x < rad && rig.y + dy > su) dy = Math.min(dy, su - rig.y);
  if (Math.abs(dy) > 1e-6) { rig.y += dy; if (rig.q && dy < 0 && rig.q[1] > 0) rig.q[1] = 0; if (!arm.on) rig.A = null; rig.place(rig.frame()); }
  // sotto le parti sedute c'è subito il terreno
  if (rig.soil && rig.v > 6) { C.suolo = (C.suolo || 0) + dt; if (C.suolo > 0.35 && hintHold <= 0) { doneMsg = 'La catena tocca terra e perde il filo: \u00E8 al ' + filoPc() + '%'; status(doneMsg); hintHold = 3; } } else C.suolo = 0;
  if (C.fermo && C.poi != null && !trav && !rig.inLog() && !rig.touch && !fingerHeld()) { const p = C.poi; C.poi = null; setDepth(p); }
}
// tratto che si ribalta (sporgeva più di metà oltre il tronchetto): da qui in poi rotola come gli altri pezzi, con la velocità che aveva
function crolloLibera(a) {
  const g = logs.children.find((q) => q.userData.asta === a), body = new Body(a.m, profile(kind, rad), a.z0, a.z1, cy), [y, z] = crollo.punto(a, body.c[1], body.c[2]);
  body.x = [body.c[0], y, z]; body.q = [Math.sin(a.th / 2), 0, 0, Math.cos(a.th / 2)]; body.v = [0, a.vy, a.vz]; body.w = [a.om, 0, 0];
  crollo.togli(a); rig.gone.push([a.z0, a.z1]); if (!g) return; logs.remove(g); scene.add(g); g.userData.asta = null; pieces.push({ body, group: g, z0: a.z0, z1: a.z1, zRef: a.zc, r: rad, off: logOff });
}
// ferme: dove poggiano (per la barra che si stringe) e dove conviene tagliare adesso, sul tratto più lungo
function crolloFermo() {
  const C = crollo; LOG.rests = []; LOG.supports = [];
  for (const a of C.aste) { for (const [z] of a.N) LOG.rests.push(z); for (const R of C.rulli) { const lz = (C.rt - a.y) * -a.s + (R.z - a.z) * a.c + a.zc; if (lz > a.z0 && lz < a.z1) LOG.supports.push(lz); } }
  LOG.lying = (z) => { const a = C.asta(z); return !!a && C.steso(a); };
  if (Math.abs(zTarget - C.taglio) < 0.03) crolloPosto();
  for (const a of C.aste) dust.release(new THREE.Vector3(), a.z0, a.z1);
  revision++;
}
// mesh di un tratto di tronco: corteccia, facce (vecchie alle estremità, fresche ai tagli) e solchi aperti
// parete di un taglio dalla parte del cuneo caduto: lì non c'è più legno
const facesAir = (slot, dir) => rig.voids.some((v) => (v.a === slot && dir < 0) || (v.b === slot && dir > 0));
// quote e piani dei tagli che toccano un tratto, nelle coordinate del legno
const cutsIn = (s) => [s.z0 - logOff, s.z1 - logOff, ...rig.cuts.filter((c) => c.tilted || (c.z > s.z0 && c.z < s.z1)).map((c) => c.tilted ? { E: c.E, z: c.z - logOff } : c.z - logOff)];
// monconi dei rami spezzati in un tratto (vedi carattere.js): dove passa un taglio li porta via la catena. toZ: dalla quota del legno a quella
// del disegno; map: [angolo del legno] -> angolo del disegno; rAt: raggio alla quota del legno
function stubs(parent, s, oy, toZ, cuts, map = (t) => t, rAt = () => rad, z0 = s.z0 - logOff, z1 = s.z1 - logOff, su = 1) {
  const w = woodColor(kind), L = logShape.nodi.filter((n) => n.t === 2 && n.z > z0 && n.z < z1 && nearCut(cuts, rAt(n.z) * Math.cos(n.th), rAt(n.z) * Math.sin(n.th), n.z) > Math.min(0.9, n.r / 0.03)); if (!L.length) return null;
  const m = monconi(logShape, L.map((n) => ({ ...n, a: map(n.th), y: toZ(n.z), R: rAt(n.z) * radiusAt(n.th, n.z) + plates(kind, n.th, n.z) })), su, [w.r, w.g, w.b]); m.position.y = oy; m.userData.monconi = true; parent.add(m); return m;
}
// memoria della scheda grafica: geometrie e, per gli oggetti ripetuti (fasci di fibre), anche le loro posizioni
function freeGeo(g) { g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && o.geometry !== fascioGeo) o.geometry.dispose(); }); }
// Una faccia di un taglio. Se è stato ripreso dall'altra parte sta su due piani (vedi scarto.js): due pezzi e, nei tratti staccati, il gradino fra i due.
// g: la faccia intera sul primo piano, dir: +1 quella di sotto, -1 quella di sopra
function faccia(parent, g, slot, dir, y, wall = false) {
  const D = slot.due, out = [];
  for (const q of D ? [1, 2] : [0]) {
    const c = new THREE.Mesh(D ? corone(g.clone(), q === 2 ? D : null) : g, freshMaterial(kind, rad, slot, wall, false, null, q * dir)); c.position.y = y; parent.add(c); out.push(c);
    if (D) { ritaglia(c.geometry, slot, q, dir); if (wall) (slot.pareti || (slot.pareti = [])).push([c, q, dir]); }
  }
  if (D) { g.dispose(); if (!wall) { const p = [], n = []; g.computeBoundingBox(); strisceGr(slot, bordoGr(slot, dir, dentroDi(slot)), g.boundingBox.min.z, p, n); if (p.length) { const m = new THREE.Mesh(geoGr(p, n), gradinoMat); m.position.y = y; m.userData.gradino = true; parent.add(m); } } }
  return out;
}
// dove c'è legno nel piano di un taglio (anche i due bordi, di mezza cella)
const dentroDi = (slot) => { const R = pz ? (t) => rig.prof(t, slot.z) : (t) => rad * radiusAt(t, slot.z - logOff) + BARK[kind].relief * 0.1; return (x, y) => { const t = Math.atan2(y, x); return Math.hypot(x, y) < R(t < 0 ? t + 6.283185307 : t); }; };
// dove finisce la corteccia di un tratto, sotto e sopra: con due tagli sfasati non è tutta alla stessa quota (vedi orlo in scarto.js)
const orli = (s, R) => [s.slot0 && s.slot0.due ? orlo(s.slot0, -1, R) : null, s.slot1 && s.slot1.due ? orlo(s.slot1, 1, R) : null];
function buildSegment(s, parent, oy, oz, moving = false) {
  const k = kind, r = rad, mat = barkMat[k];
  const cuts = cutsIn(s), side = new THREE.Mesh(sideGeometry(k, r, s.z0 + oz, s.z1 + oz, oz, 1, null, cuts, orli(s, r)), mat);
  side.position.y = oy;
  parent.add(side); stubs(parent, s, oy, (z) => z + logOff + oz, cuts);
  for (const [z, dir, slot] of [[s.z0, -1, s.slot0], [s.z1, 1, s.slot1]]) {
    const g = capGeometry(k, r, z + oz, dir, oz);
    if (slot) faccia(parent, g, slot, dir, oy); else { const c = new THREE.Mesh(g, faceMaterial(k, r, z)); c.position.y = oy; c.userData.top = LOG.vertical && z > LOG.end - 1e-6; parent.add(c); }
    if (slot && slot.torn > 0) splinters(slot, parent, oy, z + oz, dir, dir > 0 ? 1 : 0);
  }
  // solchi non ancora completati dentro questo tratto: le due pareti e il fondo del taglio
  for (const slot of rig.cuts) {
    if (slot.tilted) {
      // i tagli inclinati si disegnano una volta sola, col tratto in cima. Finito il taglio di abbattimento, quel che sta sotto
      // (l'ultimo pezzo della faccia inclinata, fino al fondo della tacca) resta sul ceppo
      const F = tree && tree.slot && !tree.slot.tilted ? tree.slot.z : null, top = s.z1 > LOG.end - 1e-6, stump = F != null && Math.abs(s.z1 - F + KH) < 1e-6;
      if (!top && !stump) continue;
      const zl = F == null ? null : stump ? [-99, F - KH] : [F + KH, 99], holder = onPlane(new THREE.Group(), slot);
      for (const dir of [-1, 1]) { const c = new THREE.Mesh(tiltedCap(k, r, slot, -dir * KH, dir), freshMaterial(k, r, slot, true, false, zl)); c.userData.air = facesAir(slot, dir); holder.add(c); }
      const fl = new THREE.Mesh(new THREE.BufferGeometry(), kerfFloorMat);
      fl.userData.zl = zl; fl.userData.twin = slot.floor; slot.floor = fl;
      fl.frustumCulled = false;
      holder.add(fl);
      parent.add(holder);
      slot.floorVer = -1;
      continue;
    }
    if (slot.sep || slot.z <= s.z0 || slot.z >= s.z1) continue;
    for (const dir of [-1, 1]) {
      for (const w of faccia(parent, capGeometry(k, r, slot.z + oz - dir * KH, dir, oz), slot, dir, oy, true)) w.userData.air = facesAir(slot, dir);
    }
    const g = new THREE.BufferGeometry();
    const floor = new THREE.Mesh(g, kerfFloorMat);
    floor.position.set(0, oy, slot.z + oz);
    floor.frustumCulled = false;
    parent.add(floor);
    slot.floor = floor;
    slot.floorVer = -1; slot.turno = null;
    if (moving) kerfFloor(slot);
  }
}
// fondo del solco: il contorno fra legno intero e legno tolto (marching squares sulla mappa), alto quanto il solco
// (i denti lo grattano lungo le fibre: striature fitte e disuguali da una parete all'altra, in ombra; colore della specie)
const kerfFloorMat = new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 1, side: THREE.DoubleSide });
kerfFloorMat.onBeforeCompile = (sh) => {
  sh.uniforms.vnT = { value: noiseTile() }; sh.uniforms.khF = maskU.kh;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = vec3(position.x * -normal.y + position.y * normal.x, position.z, dot(position.xy, normal.xy));');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; uniform float khF;' + VN_GLSL).replace('#include <map_fragment>', `
  float k1 = vn2(vec2(vQ.x / 0.0007, vQ.y / 0.009)), k2 = vn2(vec2(vQ.x / 0.0026 + 9.0, vQ.y / 0.014)), k3 = vn2(vec2(vQ.x / 0.012, vQ.z / 0.006 + 4.0));
  diffuseColor.rgb *= (0.50 + 0.50 * k1) * (0.72 + 0.48 * k2) * (0.80 + 0.35 * k3) * mix(0.62, 1.0, smoothstep(0.0, 0.0016, khF - abs(vQ.y)));`)
    .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + vec3((k1 - 0.5) * 0.5 + (k2 - 0.5) * 0.5, 0.0, 0.0));');
};
// gradino fra due tagli che non combaciano: legno spaccato lungo la fibra, chiaro e a fili, non segato
const gradinoMat = new THREE.MeshStandardMaterial({ color: 0xc9a878, roughness: 0.92, side: THREE.DoubleSide });
gradinoMat.onBeforeCompile = (sh) => {
  sh.uniforms.vnT = { value: noiseTile() };
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = vec3(position.x * -normal.y + position.y * normal.x, position.z, dot(position.xy, normal.xy));');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;' + VN_GLSL).replace('#include <map_fragment>', `
  float k1 = vn2(vec2(vQ.x / 0.0005, vQ.y / 0.022)), k2 = vn2(vec2(vQ.x / 0.0019 + 9.0, vQ.y / 0.035)), k3 = vn2(vec2(vQ.x / 0.011, vQ.z / 0.006 + 4.0));
  diffuseColor.rgb *= (0.66 + 0.42 * k1) * (0.78 + 0.34 * k2) * (0.86 + 0.24 * k3);`)
    .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + vec3((k1 - 0.5) * 0.7 + (k2 - 0.5) * 0.6, 0.0, 0.0));');
};
function kerfFloor(slot) {
  if (!slot.floor || slot.floorVer === slot.ver) return;
  slot.floorVer = slot.ver;
  const D = slot.due && slot.sec, [K0, K1] = [-KH, KH];
  // le pareti sui due piani e i gradini si rifanno mentre il taglio va avanti, uno per volta: tutti insieme si sentirebbe sul telefono
  if (D && slot.pareti) {
    const T = slot.pareti, n = T.length + 2, k0 = slot.turno == null ? 0 : slot.turno % n, k1 = slot.turno == null ? n : k0 + 1; slot.turno = k1 % n;
    for (let k = k0; k < k1; k++) if (k < T.length) ritaglia(T[k][0].geometry, slot, T[k][1], T[k][2]); else { const dir = k - T.length ? -1 : 1, p = [], m = []; strisceGr(slot, bordoGr(slot, dir, dentroDi(slot)), -dir * KH, p, m); (slot.gradini || (slot.gradini = {}))[dir] = [p, m]; }
  }
  const { N, G, hc, cut, inside, E } = slot, at = (i, j) => i >= 0 && j >= 0 && i < N && j < N ? i * N + j : -1;
  const solid = (i, j) => { const k = at(i, j); return k >= 0 && inside[k] === 1 && cut[k] === 0; };
  const kerf = (i, j) => { const k = at(i, j); return k >= 0 && cut[k] === 1; };
  const X = (j) => -G + (j + 0.5) * hc, S = [];
  // verso della parete in quel punto: dalla parte dove c'è meno legno, su una finestra di 1 cm (il contorno fa gradini di una cella)
  const facing = (i, j) => { let x = 0, y = 0; for (let a = -2; a <= 3; a++) for (let b = -2; b <= 3; b++) if (solid(i + a, j + b)) { x -= b - 0.5; y -= a - 0.5; } const l = Math.hypot(x, y); return l > 1e-6 ? [x / l, y / l] : null; };
  for (let i = -1; i < N; i++) for (let j = -1; j < N; j++) {
    const a = solid(i, j), b = solid(i, j + 1), c = solid(i + 1, j + 1), d = solid(i + 1, j);
    const idx = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
    if (idx === 0 || idx === 15) continue;
    // solo dove dall'altra parte c'è il solco (non l'aria fuori dal tronco: lì c'è già la corteccia)
    if (!(kerf(i, j) || kerf(i, j + 1) || kerf(i + 1, j + 1) || kerf(i + 1, j))) continue;
    const x0 = X(j), y0 = X(i), h = hc / 2, n = facing(i, j); let q0 = 0, q1 = 0;
    if (D) { const e = slot.scarto(x0 + h, y0 + h); q0 = 1; q1 = -1; for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]]) if (kerf(a, b)) { const c = D[at(a, b)]; q0 = Math.min(q0, c === 1 ? 0 : c === 2 ? e : Math.min(0, e)); q1 = Math.max(q1, c === 1 ? 0 : c === 2 ? e : Math.max(0, e)); } }
    const B = [x0 + h, y0], R = [x0 + hc, y0 + h], T = [x0 + h, y0 + hc], L = [x0, y0 + h];
    const e = { 1: [L, B], 2: [B, R], 3: [L, R], 4: [R, T], 5: [L, T, B, R], 6: [B, T], 7: [L, T], 8: [T, L], 9: [T, B], 10: [B, L, R, T], 11: [T, R], 12: [R, L], 13: [R, B], 14: [B, L] }[idx];
    for (let q = 0; q < e.length; q += 2) S.push([...e[q], ...e[q + 1], n, K0 + q0, K1 + q1]);
  }
  for (let f = slot.floor; f; f = f.userData.twin) {
    const pos = [], nor = [], zl = f.userData.zl;
    for (let [ax, ay, bx, by, n, K0, K1] of S) {
      // la faccia davanti è quella verso l'aria
      if (n && n[0] * (by - ay) + n[1] * (ax - bx) < 0) [ax, ay, bx, by] = [bx, by, ax, ay];
      if (zl) { const z = (E[2] * (ax + bx) + E[5] * (ay + by)) / 2 + slot.z; if (z < zl[0] || z > zl[1]) continue; }
      pos.push(ax, ay, K0, bx, by, K0, bx, by, K1, ax, ay, K0, bx, by, K1, ax, ay, K1);
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = n ? n[0] : (by - ay) / l, ny = n ? n[1] : (ax - bx) / l; for (let q = 0; q < 6; q++) nor.push(nx, ny, 0);
    }
    if (D && slot.gradini) for (const [p, n] of Object.values(slot.gradini)) for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    f.geometry.dispose(); f.geometry = g;
  }
}
// ---------------------------------------------------------------- pianta in piedi: fusto alto e chioma
// Sopra la zona della fisica (fino a 1,6 m) il fusto continua fino alla cima con la stessa corteccia, rastremato fino a
// ~1/12 del diametro alla base (abete), con monconi di rami secchi sotto la chioma. La chioma parte a ~8 m: palchi ogni
// ~45 cm di 5 rami che si accorciano verso la cima (cono), coperti di rametti appiattiti. Per faggio e quercia rami più
// lunghi e radi con ciuffi di foglie. La fisica della caduta è in fall.js.
// Altezza secondo il diametro alla base (ordini di grandezza da bosco: 20 cm -> 15 m, 30 -> 20, 40 -> 24, 50 -> 27).
// c0: dove comincia la chioma (parte dell'altezza); L: rami più corti e più lunghi (m, per una pianta di 20 m), taper:
// quanto si assottiglia il fusto fino in cima. Forme stimate da piante di bosco
const TREE = { H: 20, crown0: 8 };
// pianta che si sta tagliando (raggio del fusto e lunghezza dei rami: vedi chioma.js)
const cur = () => ({ kind, r: rad, H: TREE.H, c0: TREE.crown0 });
const trunkR = (h) => trunkAt(cur(), h), crownL = (h) => crownAt(cur(), h);
const treeG = new THREE.Group();
// parte che cade: il fusto sopra il taglio di abbattimento (fallLog) e la pianta (treeG)
const fallG = new THREE.Group(), fallLog = new THREE.Group();
fallG.matrixAutoUpdate = false;
fallG.add(treeG, fallLog);
frameG.add(fallG);
// Rami e aghi: mentre la pianta cade restano indietro (l'aria li piega, di più verso la punta del ramo e in alto) e
// quando arrivano a terra si schiacciano sul terreno invece di attraversarlo
let lagU = { value: new THREE.Vector3() };
function flexible(m, needles, bend = 0) {
  const MU = maskU, LU = lagU;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.lag = LU;
    sh.uniforms.leanU = MU.leanU;
    if (needles) luceFoglie(sh); // la luce entra nella chioma da fuori e da sopra, non secondo il verso della singola carta
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 lag;' + SWEEP_GLSL)
      .replace('#include <project_vertex>', `vec4 lp = instanceMatrix * vec4(transformed, 1.0), wp;
  lp.z -= ${bend.toFixed(3)} * length(instanceMatrix[0].xyz) * position.x * (1.0 - position.x);
  float rr = length(lp.xy);
  lp.xy += leanU * sweepAt(lp.z);
  wp = modelMatrix * lp;
  wp.xyz -= lag * rr * rr * 0.05 * clamp(lp.z / 10.0, 0.0, 2.0);
  ${needles ? 'vec4 h4 = fract(sin(vec4(0.0, 1.7, 3.1, 4.9) + dot(instanceMatrix[3].xyz, vec3(12.9, 78.2, 37.7))) * 43758.5); float hh = mix(mix(h4.x, h4.y, uv.x), mix(h4.z, h4.w, uv.x), uv.y);' : 'float hh = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9, 78.2, 37.7))) * 43758.5);'}
  ${needles ? 'if (wp.y < 0.25) wp.y = 0.02 + 0.23 * exp((wp.y - 0.25) * 1.6) * (0.4 + 0.6 * hh);'
    // legno: ogni ramo si schiaccia a terra tutto intero, senza spezzare la sua superficie; all'attacco segue il fusto
    : 'if (wp.y < 0.25) { float dy = 0.25 - wp.y; wp.y = max(0.004, mix(wp.y, 0.02 + 0.23 * exp(-1.6 * dy) * mix(1.0, 0.4 + 0.6 * hh, smoothstep(0.0, 0.5, dy)), smoothstep(0.0, 0.3, position.x)' + (bend ? '' : ' * 0.0') + ')); }'}
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => 'flex' + (needles ? 1 : 0) + bend;
  return m;
}
function buildTree() {
  freeGeo(treeG);
  treeG.clear();
  if (!LOG.vertical) return;
  const o = cur(), flat = isBroad(kind) || kind === 3, P = treeParts(o, 11 + kind);
  const trunk = new THREE.Mesh(sideGeometry(kind, rad, LOG.end - 0.002, o.H, 0, 2, (z) => trunkR(z) / rad), barkMat[kind]);
  trunk.castShadow = trunk.receiveShadow = true;
  trunk.renderOrder = 3;
  treeG.add(trunk, stubMesh(P, flexible(new THREE.MeshStandardMaterial({ color: 0x8a7862, roughness: 0.95 }))),
    branchMesh(P, flexible(new THREE.MeshPhysicalMaterial({ color: branchColor(kind), roughness: 1, specularIntensity: 0.3 }), false, flat ? 0 : 0.45)),
    cardMesh(P, flexible(new THREE.MeshBasicMaterial({ map: sprayTexture(kind), alphaTest: 0.42, side: THREE.DoubleSide }), true)));
  for (const m of treeG.children) if (m !== trunk) m.frustumCulled = false;
}
// ---------------------------------------------------------------- bosco: piante attorno fra cui scegliere (bosco.js)
let bosco = null, woodOn = false, woodK = 0, woodPick = null, moving = false, foot = null;
const SPECIE = [...$('#species').options].map((o) => o.textContent);
// chiamata a ogni reset: prepara il bosco la prima volta e aggiorna la pianta da tagliare
function forest() {
  if (bosco) bosco.root.visible = LOG.vertical || !!pz;
  if (foot) foot.visible = LOG.vertical;
  if (!LOG.vertical) { showWood(false); return; }
  if (!bosco) {
    bosco = new Bosco({ tex, mobile, rand, bark: (k) => ({ map: tex1(`tex/${NAMES[k]}_lc.webp`, true), normalMap: tex1(`tex/${NAMES[k]}_ln.webp`),
      normalScale: new THREE.Vector2(1, 1).multiplyScalar(BARK_LOOK[k].normal || 1), color: new THREE.Color().setRGB(...BARK_LOOK[k].bright) }), intera, look: (k) => BARK_LOOK[k], rep: barkRep, tileV: (k) => BARK[k].tileV, relief: (k) => BARK[k].relief, disp: (k, u, v) => disp[k] ? sampleDisp(k, u, v) : 0.75, car: (k, r, seme) => charOf(k, r, seme, ...TREE_Z, true), vicina: nearTree });
    scene.add(bosco.root);
    Promise.all([loadFern(tex).catch(() => null), caricaErbe(tex).catch(() => null)]).then(([f, e]) => { bosco.fern = f; bosco.sotto.erbe = e; bosco.scatter(); });
    plant({ kind, d: diameter, lean: leanV, seed: logShape.seme });
  }
  Object.assign(bosco.active, { kind, d: diameter, lean: [...leanV], down: null }); bosco.ceppi(diameter >= 60); usaCorteccia(kind); bosco.vecchi(leggeraOk); if (!pz) { bosco.sotto.rialza(bosco.active); if (bosco.solcoDi === bosco.active) { bosco.solcoDi = null; bosco.solco.pulisci(); bosco.lett.rimetti(); } }
  cable.visible = false;
  startScout();
  // le vicine che oscillavano tornano dritte
  for (const t of bosco.trees) if (t.g && t.state === 'su') t.g.children[0].quaternion.copy(quU);
  if (foot) { frameG.remove(foot); foot.geometry.dispose(); }
  frameG.add(foot = bosco.flare(kind, rad, { mat: barkMat[kind], r: (a, h) => rad * radiusAt(a, h), p: (a, h) => plates(kind, a, h), m: (a, h) => spessoreMuschio(logShape, a, h), u: barkU, v: (h) => barkV(kind, h) }, 1, 0, logShape));
  foot.castShadow = foot.receiveShadow = true; foot.renderOrder = 3;
}
// Le piante attorno usano cortecce leggere (~550 punti per metro, 150 KB per specie): così nel bosco ci possono stare tutte le specie insieme.
// Quella intera serve per la pianta che si taglia e per la più vicina a chi guarda
const leggera = [], leggere = [], leggeraOk = (k) => !!leggere[k];
const loadLeggera = (k) => leggera[k] || (leggera[k] = Promise.all([image(`tex/${NAMES[k]}_lc.webp`), image(`tex/${NAMES[k]}_ln.webp`)]).then(() => { leggere[k] = true; }).catch((e) => { leggera[k] = null; throw e; }));
// Una corteccia intera occupa fino a 60 MB nella scheda grafica: se ne tengono poche, le usate per ultime (le altre si ricaricano da sole se servono)
const usoC = [];
function usaCorteccia(k) {
  if (usoC[0] === k) return; const i = usoC.indexOf(k); if (i > 0) usoC.splice(i, 1); usoC.unshift(k);
  for (const q of usoC.splice(mobile ? 3 : 8)) for (const s of ['col', 'nor', 'rgh', 'ao']) { const t = treeTex.get(`tex/${NAMES[q]}_${s}.jpg`); if (t) t.dispose(); }
}
// chi cammina nel bosco e scosta le piante giovani: chi taglia, o chi guarda mentre sceglie la pianta
const chiPassa = () => woodK > 0.5 ? camera.position : oper.on && oper.live && oper.H.Pelvis ? oper.H.Pelvis : null;
// c'è la corteccia intera della specie k? Se no la chiede: la prossima volta ci sarà
function intera(k) { if (barkMat[k]) { usaCorteccia(k); return true; } loadSpecies(k).catch(() => {}); return false; }
// Bosco nuovo attorno a questa pianta: sette specie diverse dalla sua, più un'altra della sua e una qualsiasi. Si costruisce una pianta alla volta, dalla più vicina
function plant(first, posto) {
  const k = NAMES.map((_, q) => q).filter((q) => q !== first.kind); for (let i = k.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [k[i], k[j]] = [k[j], k[i]]; }
  k.length = 7; k.push(k[Math.floor(rand() * 7)]); k.splice(Math.floor(rand() * 9), 0, first.kind); k.unshift(first.kind);
  bosco.create(first, k, posto);
  bosco.go(bosco.trees[0]);
  const B = bosco, trees = B.trees, ordine = [...new Set([...trees].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).map((t) => t.kind))];
  // intanto lo schermo si vela, così non si vedono le piante comparire
  const velo = $('#fade').classList; if (!posto) velo.add('on'); const via = setTimeout(() => velo.remove('on'), 7000);
  (async () => { for (const q of ordine) { try { await loadLeggera(q); } catch { continue; } if (B.trees !== trees) return; B.fill((w) => w === q); await new Promise((ok) => setTimeout(ok)); } clearTimeout(via); if (!moving) velo.remove('on'); })();
}
const leanOf = (t) => Math.hypot(...t.lean) * 180 / Math.PI;
// valore di LATO dalla parte in cui pende la pianta che si taglia
const leanSide = () => Math.round((Math.atan2(-leanV[0], leanV[1]) * 180 / Math.PI + 360) % 360);
function leanText() {
  const g = Math.hypot(...leanV) * 180 / Math.PI;
  return g < 1.5 ? 'Pianta quasi dritta: scegli tu con ATTORNO dove farla cadere' : 'La pianta pende di ' + Math.round(g) + '\u00B0 dalla parte di ATTORNO ' + leanSide() + '\u00B0: ' + (g > 7 ? 'l\u00EC il fusto pu\u00F2 spaccarsi, dalla parte opposta serve il cuneo' : 'da quella parte cade pi\u00F9 facilmente');
}
const treeText = (t) => Math.round(heightOf(t.d)) + ' m di altezza \u00B7 ' + (leanOf(t) < 1.5 ? 'quasi dritta' : 'pende di ' + Math.round(leanOf(t)) + '\u00B0') + (t.d > diametri().at(-1) ? ' \u00B7 ci vuole la motosega ' + MOTO[ORDINE.find((q) => DIAM.pianta[q].at(-1) >= t.d) || 'grande'].nome.toLowerCase() : t.d / 100 > SAW.noseX + SAW.noseR + 0.05 ? ' \u00B7 si taglia dai due lati' : '');
// oltre due volte la barra i due tagli non si incontrano in mezzo
const troppo = (d) => d / 100 > 1.97 * (SAW.noseX + SAW.noseR), TROPPO = 'Troppo grossa: ci vuole una motosega pi\u00F9 grande (menu)';
function pickTree(t) {
  woodPick = t;
  $('#wcard').hidden = !t;
  walk.far = !!t && t !== walk.near;
  if (!t) return;
  const S = t.sosta, metri = (v) => v.toFixed(1).replace('.', ',') + ' m';
  $('#wgo').textContent = S ? 'Torna a lavorarla' : woodOn && t === walk.near ? 'Taglia questa' : t === bosco.active ? 'Taglia questa' : 'Vai a questa pianta';
  $('#wno').style.display = woodOn && t === walk.near ? 'none' : '';
  $('#wcard strong').textContent = SPECIE[t.kind] + ' \u00B7 ' + t.d + ' cm' + (S ? ' \u00B7 a terra' : '');
  $('#wcard span').textContent = S ? (S.resta ? S.resta + (S.resta === 1 ? ' ramo' : ' rami') + ' da tagliare' : 'Gi\u00E0 sramata') + (S.fusto > 0.5 ? ' \u00B7 restano ' + metri(S.fusto) + ' di fusto' : '') + (S.tagliati ? ' \u00B7 ' + S.tagliati + (S.tagliati === 1 ? ' pezzo fatto' : ' pezzi fatti') : '') : treeText(t);
}
function showWood(on) {
  if (woodOn === on || on && trav) return;
  if (on) avvVia();
  woodOn = on;
  dropSticks();
  closePanels();
  $('#stickL').previousElementSibling.textContent = on ? 'CAMMINA' : 'MUOVI \u00B7 GAS';
  document.body.classList.toggle('wood', on);
  $('#wbar').hidden = !on; $('#wclose').hidden = vacant;
  if (!on) $('#tags').replaceChildren();
  else {
    stop();
    walk.near = null; startWalk();
    $('#tags').replaceChildren(...bosco.trees.filter((t) => t.state === 'su' || t.sosta).map((t) => {
      const b = document.createElement('button');
      b.textContent = SPECIE[t.kind] + ' ' + t.d + (t.sosta ? ' a terra' : ''); b.className = t.sosta ? 'giu' : t === bosco.active ? 'on' : '';
      b.onclick = () => t === bosco.active && !t.sosta ? showWood(false) : pickTree(t);
      b.tree = t;
      return b;
    }));
    hintHold = 0;
  }
  pickTree(null);
  onResize();
}
// etichette sopra le piante, nella vista del bosco
const tagV = new THREE.Vector3();
function woodTags() {
  if (!woodOn) return;
  camera.updateMatrixWorld();
  const free = woodK > 0.9, rows = [], tagTop = $('#hint').getBoundingClientRect().bottom + 15;
  // le più vicine per prime; se due etichette si coprono, quella dietro sale di una riga
  for (const b of [...$('#tags').children].sort((p, q) => (p.dist || 0) - (q.dist || 0))) {
    const t = b.tree, w = sweep(3.2), G = t.sosta && t.logs[1];
    if (G) tagV.set((G.a[0] * 0.65 + G.b[0] * 0.35) + bosco.g.position.x, 1.25, (G.a[1] * 0.65 + G.b[1] * 0.35) + bosco.g.position.z).project(camera); // sul fusto a terra
    else tagV.set(t.x + bosco.g.position.x + t.lean[0] * w, 3.2, t.z + bosco.g.position.z - t.lean[1] * w).project(camera);
    b.hidden = !free || t.state !== 'su' && !G || t.down || t === walk.near || (1 - tagV.y) / 2 * vh() < tagTop || tagV.z > 1 || Math.abs(tagV.x) > 1.1;
    b.dist = tagV.z;
    if (b.hidden) continue;
    const w2 = (b.w2 = b.w2 || b.offsetWidth / 2) + 3, x = clamp2((tagV.x + 1) / 2 * vw(), w2, vw() - w2);
    let y = (1 - tagV.y) / 2 * vh(), n = 0, h;
    while (n++ < 12 && (h = rows.find(([x2, w3, y2]) => Math.abs(x - x2) < w2 + w3 && Math.abs(y - y2) < 30))) y = h[2] - 30.5;
    rows.push([x, w2, y]);
    b.style.transform = `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
}
// Vista del bosco: si cammina fra le piante con gli occhi a 1,65 m da terra. Joystick sinistro: avanti, indietro e di lato
// rispetto a dove si guarda, fino a 2 m/s (passo svelto); pad della visuale (o un dito sull'immagine): ci si guarda attorno
const woodP = new THREE.Vector3(), woodL = new THREE.Vector3(), walk = { p: [0, 0], yaw: 0, pitch: 0, v: [0, 0], step: 0 };
const lookBy = (dx, dy) => { walk.yaw += dx * 0.0062; walk.pitch = clamp2(walk.pitch - dy * 0.0048, -0.75, 1.25); };
function startWalk() {
  // si parte da dove sta chi taglia, qualche passo indietro, guardando la pianta
  bosco.active.down = tree && tree.phase !== 'su' ? logsOf(tree) : null;
  const a = bosco.active, dx = camera.position.x, dz = camera.position.z, l = Math.hypot(dx, dz) || 1;
  walk.p = bosco.block([a.x + dx / l * 4.2, a.z + dz / l * 4.2]); walk.v = [0, 0];
  walk.yaw = Math.atan2(a.x - walk.p[0], walk.p[1] - a.z); walk.pitch = 0.1;
}
function walkTick(dt) {
  const L = sticks.stickL, kx = keyAxis('D', 'A') + Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')), ky = keyAxis('W', 'S') + Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown'));
  let x = clamp2(curve(L.x) + kx, -1, 1), y = clamp2(curve(L.y) + ky, -1, 1);
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  // avanti = verso dove si guarda
  const f = [Math.sin(walk.yaw), -Math.cos(walk.yaw)], V = 2, vx = V * (f[0] * y - f[1] * x), vz = V * (f[1] * y + f[0] * x), k = Math.min(1, dt * 7);
  walk.v[0] += (vx - walk.v[0]) * k; walk.v[1] += (vz - walk.v[1]) * k;
  walk.p[0] += walk.v[0] * dt; walk.p[1] += walk.v[1] * dt;
  bosco.block(walk.p);
  walk.step += Math.hypot(...walk.v) * dt;
  // scheda della pianta che si ha davanti; una scelta con l'etichetta resta finché ci si muove verso un'altra
  const t = bosco.facing(walk.p, f);
  if (t !== walk.near) { walk.near = t; if (t) pickTree(t); else if (!walk.far) pickTree(null); }
}
function woodCam(dt, center) {
  woodK += ((woodOn ? 1 : 0) - woodK) * Math.min(1, dt * 3.5);
  if (woodK < 0.002) woodK = 0;
  if (!bosco || !LOG.vertical) { sky.position.x = sky.position.z = 0; if (pz) bosco.mid.value.set(0, 0); saw.visible = true; return; }
  const k = woodK * woodK * (3 - 2 * woodK), g = bosco.g.position;
  if (woodOn && !moving) walkTick(dt);
  // la motosega la si porta con sé: nella vista del bosco non resta appesa in aria accanto alla pianta
  saw.visible = woodK < 0.5;
  if (k) {
    const c = Math.cos(walk.pitch);
    woodP.set(walk.p[0] + g.x, 1.65 + 0.018 * Math.sin(walk.step * 8.4), walk.p[1] + g.z);
    woodL.set(Math.sin(walk.yaw) * c, Math.sin(walk.pitch), -Math.cos(walk.yaw) * c).add(woodP);
    camera.position.lerp(woodP, k);
    camera.lookAt(center.lerp(woodL, k));
  }
  // la foto a 360° è giusta vista dal suo centro: in gran parte segue chi cammina, così gli alberi lontani non si deformano
  sky.position.x = bosco.mid.value.x = woodP.x * 0.75 * k + g.x * 0.25 * k; sky.position.z = bosco.mid.value.y = woodP.z * 0.75 * k + g.z * 0.25 * k;
}
// una pianta intaccata non si lascia in piedi
const halfCut = () => tree ? tree.phase !== 'fermo' || tree.lodged : rig.voids.length > 0 || rig.cuts.some((c) => c.p > 0.03);
async function goTree(t) {
  if (!t || moving) return;
  if (t.sosta) return tornaPz(t);
  if (t === bosco.active && !vacant) { showWood(false); return; }
  if (!vacant && halfCut()) { showWood(false); doneMsg = tree && tree.lodged ? 'Una pianta impigliata non si lascia cos\u00EC: prima tirala gi\u00F9 col verricello' : 'Una pianta gi\u00E0 intaccata non si lascia in piedi: abbattila, o tocca Ricomincia'; status(doneMsg); hintHold = 5; return; }
  moving = true;
  stop();
  $('#fade').classList.add('on');
  await new Promise((ok) => setTimeout(ok, 270));
  try { await loadSpecies(t.kind); } catch { $('#fade').classList.remove('on'); moving = false; status('Non riesco a scaricare questo albero: controlla la connessione'); hintHold = 4; return; }
  if (canPz()) { await parcheggia(); sceneName = 'pianta'; zTarget = 0.4; } else if (tree && tree.phase === 'fermo') { bosco.active.logs = logsOf(tree); bosco.leave(freezeTree()); }
  vacant = false; bosco.go(t);
  kind = t.kind; $('#species').selectedIndex = kind;
  pickDiameter(t.d);
  leanSel = 4;
  showWood(false); woodK = 0;
  reset();
  $('#leanOwn').hidden = false; $('#leanOwn').textContent = leanOf(t) < 1.5 ? 'Quasi dritta' : 'Sua: ' + Math.round(leanOf(t)) + '\u00B0'; $('#lean').selectedIndex = 4;
  bosco.fill(leggeraOk);
  hintHold = 0; status(leanText() + pathText());
  $('#fade').classList.remove('on');
  moving = false;
}
// La pianta abbattuta resta com'è: ceppo, fusto, chioma, cunei della tacca. Passano al bosco le mesh vere con i loro
// materiali; per la prossima pianta si fanno materiali e mappe dei tagli nuovi
function freezeTree() {
  maskU.lineC.value.w = 0;
  const root = new THREE.Group(), a = new THREE.Group(), st = new THREE.Group(), fl = new THREE.Group();
  a.rotation.x = -Math.PI / 2; root.add(a);
  st.add(...logs.children);
  if (foot) { st.add(foot); foot = null; }
  if (slabG.visible) st.add(...slabG.children);
  fl.matrixAutoUpdate = false; fl.matrix.copy(fallG.matrix);
  fl.add(...treeG.children, ...fallLog.children);
  a.add(st, fl);
  // da lontano basta meno: un anello del fusto ogni 5, una foglia ogni 3 ma più grande
  for (const o of fl.children) {
    if (!o.isMesh) continue;
    if (o.isInstancedMesh && o.count > 1500) {
      const n = Math.floor(o.count / 3), M = new THREE.Matrix4(), S = new THREE.Vector3(1.6, 1.6, 1.6), C = new THREE.Color();
      for (let i = 0; i < n; i++) { o.getMatrixAt(3 * i, M); o.setMatrixAt(i, M.scale(S)); o.getColorAt(3 * i, C); o.setColorAt(i, C); }
      if (o.userData.br) o.userData.br = o.userData.br.filter((_, i) => i % 3 === 0).slice(0, n);
      o.count = n; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true;
    }
    const g = o.geometry, N = g.userData.N || 48, rows = g.attributes.lz && g.index ? g.attributes.lz.count / (N + 1) : 0;
    if (rows > 100 && g.index.count === (rows - 1) * N * 6) {
      const ix = [];
      for (let j = 0; j < rows - 1; j += 4) for (let i = 0; i < N; i += 2) { const p = j * (N + 1) + i, q = Math.min(rows - 1, j + 4) * (N + 1) + i; ix.push(p, p + 2, q, q, p + 2, q + 2); }
      g.setIndex(ix);
    }
    if (o.isInstancedMesh) o.computeBoundingSphere(); else g.computeBoundingSphere();
    // la curva di una pianta che pende la fa lo shader: la sfera per l'inquadratura va allargata
    (o.isInstancedMesh ? o : g).boundingSphere.radius += Math.hypot(...leanV) * TREE.H + 1;
    o.frustumCulled = true;
  }
  if (shade.visible) { const m = new THREE.Mesh(shade.geometry.clone(), shade.material); m.renderOrder = 0; m.frustumCulled = false; a.add(m); root.userData.ombra = m; }
  for (const p of pieces) root.add(p.group);
  pieces = [];
  if (tree.phase === 'fermo') lagU.value.set(0, 0, 0);
  // schegge della cerniera: si vedono solo da vicino. Corteccia intera: metà dei punti nei due sensi
  root.userData.near = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry === fascioGeo || o.userData.fili) return root.userData.near.push(o);
    const g = o.geometry, N = mobile ? 128 : 208, rows = g.attributes.lz && g.index ? g.attributes.lz.count / (N + 1) : 0;
    if (rows < 8 || rows % 1 || g.index.count !== (rows - 1) * N * 6) return;
    const ix = [];
    for (let j = 0; j < rows - 1; j += 2) for (let i = 0; i < N; i += 2) { const p = j * (N + 1) + i, q = Math.min(rows - 1, j + 2) * (N + 1) + i; ix.push(p, p + 2, q, q, p + 2, q + 2); }
    g.setIndex(ix);
  });
  // segatura attorno al ceppo: il mucchio di trucioli vero si azzera con la pianta nuova
  root.add(sawdustPatch(rad));
  const oldTex = maskTex;
  // muschio, ferite e macchie di questa pianta restano sue, a metà nitidezza
  const oldCar = carU; disegna(renderer, logShape, oldCar, false, true); logShape.resta = true;
  root.userData.free = () => { if (oldTex) oldTex.dispose(); libera(oldCar); };
  newMaps();
  return root;
}
function newMaps() {
  maskTex = null; maskData = null; maskN = 0;
  maskU = newMaskU(); knotU = newKnotU(); carU = newCarU(); upU = { value: new THREE.Vector4(1, 1, 1, 99) }; lagU = { value: new THREE.Vector3() };
  slabBark.length = wedgeBark.length = 0;
  barkMat.forEach((m, k) => { if (m) barkMat[k] = makeBark(k); });
}
function sawdustPatch(r) {
  const m = chipPatch(r, dust.pile.tint.value);
  m.position.y = 0.002; m.rotation.y = rand() * 6.283;
  return m;
}
$('#wood').onclick = async () => {
  if (moving) return;
  if (!pz) return showWood(true);
  moving = true; stop(); $('#fade').classList.add('on');
  await new Promise((ok) => setTimeout(ok, 270));
  sostaPz(); emptySpot(); moving = false;
  showWood(true); woodK = 0.99;
  $('#fade').classList.remove('on');
};
$('#wclose').onclick = () => showWood(false);
$('#wno').onclick = () => pickTree(null);
$('#wgo').onclick = () => { const t = woodPick; pickTree(null); goTree(t); };
$('#wnew').onclick = async () => {
  if (moving) return;
  moving = true; $('#fade').classList.add('on');
  await new Promise((ok) => setTimeout(ok, 270));
  // si riparte da una pianta di specie già scaricata
  const ks = barkMat.map((m, k) => m ? k : -1).filter((k) => k >= 0), f = bosco.pick(ks, [20, 25, 30, 35, 40, 45, 50]);
  plant(f);
  kind = f.kind; $('#species').selectedIndex = kind; pickDiameter(f.d); leanSel = 4;
  showWood(false); reset();
  $('#leanOwn').hidden = false; $('#leanOwn').textContent = leanOf(f) < 1.5 ? 'Quasi dritta' : 'Sua: ' + Math.round(leanOf(f)) + '\u00B0'; $('#lean').selectedIndex = 4;
  $('#fade').classList.remove('on'); moving = false;
  showWood(true); woodK = 0.95;
};
// si può toccare una pianta anche dalla vista normale
{
  const cv = renderer.domElement, ray = new THREE.Raycaster(), p = new THREE.Vector2();
  let d0 = null;
  cv.addEventListener('pointerdown', (e) => { d0 = [e.clientX, e.clientY, performance.now()]; });
  cv.addEventListener('pointerup', (e) => {
    if (!d0 || !bosco || !LOG.vertical || moving || gara.p || Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) > 10 || performance.now() - d0[2] > 500) return;
    ray.setFromCamera(p.set(e.clientX / vw() * 2 - 1, 1 - e.clientY / vh() * 2), camera);
    pickTree(bosco.hit(ray.ray));
  });
}
// Scorrimento del tronco sul cavalletto, come quando lo si tira in avanti a mano: avanza della lunghezza del pezzo
// caduto, così la motosega, rimasta al suo posto, taglia un altro pezzo uguale. Lo fa solo con la barra fuori dal legno.
// Il baricentro del tronco deve restare dietro l'appoggio anteriore (5 cm di margine), altrimenti si ribalterebbe; la
// coda deve restare sull'appoggio posteriore. Scorre a ~0,4 m/s, accelerando e frenando.
function slideLog() {
  const [A, B] = LOG.supports, E0 = SCENES.cavalletto.end;
  const seg = segmentsOf().find((s) => s.z0 < A && s.z1 > B);
  if (!seg) return;
  const want = E0 - seg.z1;
  if (want < 0.01) return;
  const { zc } = segMass(rig, seg.z0, seg.z1), L = Math.min(want, B - 0.05 - zc, A - 0.03 - seg.z0);
  if (L < 0.02) {
    doneMsg = 'Il tronco non pu\u00F2 pi\u00F9 avanzare: il baricentro passerebbe oltre l\u2019appoggio anteriore e si ribalterebbe \u00B7 Sposta la motosega con Posizione';
    status(doneMsg);
    hintHold = 5;
    return;
  }
  LOG.start += L; LOG.end += L;
  for (const c of rig.cuts) c.z += L;
  rig.gone = rig.gone.map(([a, b]) => [a + L, b + L]);
  logOff += L;
  buildLog();
  logs.position.z = -L;
  slide = { L, t: 0, T: Math.max(0.5, L / 0.4), off: -L };
  doneMsg = L < want - 0.005 ? 'Il tronco avanza di ' + Math.round(L * 100) + ' cm: di pi\u00F9 si sbilancerebbe oltre l\u2019appoggio anteriore' : 'Tronco avanzato di ' + Math.round(L * 100) + ' cm';
  status(doneMsg);
  hintHold = 3;
}
// quanto legno è stato tolto nei tagli non ancora finiti (per capire se si è cominciato un taglio nuovo)
function openCut() { return rig.cuts.reduce((a, c) => a + (c.sep ? 0 : c.p), 0); }
// la barra occupa la sezione del tronco nel piano della motosega (con 3 mm di margine)? Allora non lo si può far
// scorrere: il legno le arriverebbe addosso. I ramponi appoggiati al tronco invece non danno fastidio: il tronco
// scivola sotto di loro
function barInSection() {
  for (const w of rig.W) {
    let t = Math.atan2(w.y, LOG.lato * w.x);
    if (t < 0) t += 2 * Math.PI;
    if (Math.hypot(w.x, w.y) < rig.prof(t, rig.z) + 0.003) return true;
  }
  return false;
}
function stepSlide(dt) {
  const P = slidePending;
  if (P && !slide && !trav) {
    // se nel frattempo si comincia un altro taglio, il tronco resta dov'è
    if (openCut() > P.cut0 + 0.005) slidePending = null;
    // il pezzo si sta ancora piegando o sta cadendo davanti al tronco: si aspetta che si tolga di mezzo
    else if (pieces.some(({ body: b }) => b.hinge || !b.asleep && b.x[1] > cy - 1.7 * rad)) P.t = Math.max(P.t, 0.8);
    else if ((P.t -= dt) <= 0) {
      if (!barInSection()) { slidePending = null; slideLog(); }
      else if ((P.wait += dt) > 1.5 && !hintHold) { doneMsg = 'Togli la barra dalla sezione del tronco (in su o in gi\u00F9): poi il tronco avanza'; status(doneMsg); }
    }
  }
  if (!slide) return;
  slide.t += dt;
  const x = Math.min(1, slide.t / slide.T), off = -slide.L * (1 - x * x * (3 - 2 * x));
  dust.shiftOnLog(off - slide.off);
  slide.off = off;
  logs.position.z = off;
  if (x >= 1) { logs.position.z = 0; slide = null; showDepth(); }
}
// Su alcune schede grafiche dei telefoni i triangoli scartati del tutto dallo shader coprono lo stesso quello che c'è
// dietro (dove manca la corteccia si vedrebbe lo sfondo al posto del legno). Quindi: la corteccia caduta coi cunei, o
// andata con una parte del fusto spaccato, si toglie davvero dalla geometria; e il legno si disegna in ordine: prima le
// facce che si vedono, poi quelle affacciate su un cuneo caduto, per ultima la corteccia
function dropTriangles(m, gone) {
  const g = m && m.geometry, lz = g && g.attributes.lz;
  if (!lz || !g.index) return;
  const p = g.attributes.position, src = g.index.array, out = [], n = lz.count, f = new Uint8Array(n);
  let any = false;
  for (let i = 0; i < n; i++) if (gone(p.getX(i), p.getY(i), lz.getX(i))) { f[i] = 1; any = true; }
  if (!any) return;
  for (let i = 0; i < src.length; i += 3) if (!(f[src[i]] && f[src[i + 1]] && f[src[i + 2]])) out.push(src[i], src[i + 1], src[i + 2]);
  g.setIndex(out);
}
// un triangolo si toglie solo se i suoi vertici stanno tutti nello stesso cuneo
const prune = (m) => { if (LOG.vertical) for (const v of rig.voids) dropTriangles(m, (x, y, z) => inVoid(v, x, y, z)); };
function drawOrder(g) {
  g.traverse((o) => {
    if (!o.isMesh) return;
    if (o.geometry.attributes.lz && !o.userData.split) { o.renderOrder = 3; prune(o); }
    else o.renderOrder = o.userData.air ? 2 : 1;
  });
}
// Fusto diviso da un taglio inclinato: ogni mesh si taglia davvero sul piano (nello spazio del fusto). keep 1: resta la
// parte sopra (cade con la pianta), -1: quella sotto (ceppo)
const cutM = new THREE.Matrix4();
function clipMesh(o, root, P, keep) {
  const g = o.geometry, names = Object.keys(g.attributes), A = names.map((n) => g.attributes[n]), pos = g.attributes.position;
  if (!pos || o.isInstancedMesh) return;
  o.updateWorldMatrix(true, false);
  const M = cutM.copy(root.matrixWorld).invert().multiply(o.matrixWorld).elements, n = pos.count, D = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    D[i] = keep * (P[0] * (M[0] * x + M[4] * y + M[8] * z + M[12]) + P[1] * (M[1] * x + M[5] * y + M[9] * z + M[13]) + P[2] * (M[2] * x + M[6] * y + M[10] * z + M[14]) - P[3]);
  }
  const src = g.index ? g.index.array : null, m = src ? src.length : n, idx = [], add = names.map(() => []), at = new Map();
  let extra = 0;
  const mid = (i, j) => {
    if (i > j) [i, j] = [j, i];
    const key = i * n + j;
    if (at.has(key)) return at.get(key);
    const t = D[i] / (D[i] - D[j]);
    A.forEach((a, q) => { for (let c = 0; c < a.itemSize; c++) { const u = a.array[i * a.itemSize + c]; add[q].push(u + (a.array[j * a.itemSize + c] - u) * t); } });
    at.set(key, n + extra);
    return n + extra++;
  };
  for (let k = 0; k < m; k += 3) {
    const t = src ? [src[k], src[k + 1], src[k + 2]] : [k, k + 1, k + 2], out = [];
    for (let q = 0; q < 3; q++) {
      const a = t[q], b = t[(q + 1) % 3];
      if (D[a] >= 0) out.push(a);
      if (D[a] >= 0 !== D[b] >= 0) out.push(mid(a, b));
    }
    for (let q = 2; q < out.length; q++) idx.push(out[0], out[q - 1], out[q]);
  }
  const h = new THREE.BufferGeometry();
  names.forEach((nm, q) => { const a = A[q], arr = new a.array.constructor(a.array.length + add[q].length); arr.set(a.array); arr.set(add[q], a.array.length); h.setAttribute(nm, new THREE.BufferAttribute(arr, a.itemSize, a.normalized)); });
  h.setIndex(idx);
  if (g !== fascioGeo) g.dispose();
  o.geometry = h;
}
const slantCut = () => tree && tree.slot && tree.slot.tilted ? tree.slot : null;
function buildSlant(segs) {
  const P = slantCut().plane;
  // il tratto che contiene il piano si disegna due volte, una per parte. In cima ci sono anche tutti i tagli inclinati
  const part = (root, keep) => {
    for (const s of rig.cuts) s.floor = null;
    for (const s of segs) buildSegment(s, root, cy, 0, true);
    for (const s of rig.cuts) { kerfFloor(s); s.floor = null; }
    const list = []; root.traverse((o) => o.isMesh && list.push(o));
    for (const o of list) clipMesh(o, root, P, keep);
  };
  part(logs, -1);
  if (!tree.felled) part(fallLog, 1);
}
function buildLog() {
  freeGeo(logs);
  logs.clear();
  // la parte che cade si ridisegna finché è attaccata; caduta, resta com'è
  if (!tree || !tree.felled) { freeGeo(fallLog); fallLog.clear(); }
  for (const s of rig.cuts) s.floor = s.pareti = null;
  if (pz && !pz.footGone) pz.butt.removeFromParent();
  syncMasks();
  if (pz) { pzBuild(); logs.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true)); drawOrder(logs); return; }
  const segs = segmentsOf();
  if (slantCut()) buildSlant(segs);
  else if (crollo) for (const s of segs) { const a = crollo.asta((s.z0 + s.z1) / 2); if (!a) continue; const g = new THREE.Group(); g.userData.asta = a; crolloG(g); logs.add(g); buildSegment(s, g, 0, -a.zc); }
  else for (const s of segs) buildSegment(s, tree && tree.slot && s.z0 > tree.hb - 0.01 ? fallLog : logs, cy, 0);
  logs.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
  fallLog.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
  drawOrder(logs); drawOrder(fallLog);
}
// fondi dei solchi aperti (al massimo 8 volte al secondo: la mappa cambia a ogni passaggio della catena)
function updateKerfs(dt) {
  syncMasks();
  kerfClock += dt;
  if (kerfClock < (maskN > 400 ? 0.2 : 0.12)) return;
  kerfClock = 0;
  for (const s of rig.cuts) if (!s.sep) kerfFloor(s);
}
// colore dei trucioli rispetto a quelli d'abete della piastrella
function chipTintOf(k) { if (!endIm[0]) return new THREE.Color(1, 1, 1); const a = dryWood(0), b = dryWood(k); return new THREE.Color(b.r / a.r, b.g / a.g, b.b / a.b); }
// legno rotto o ridotto a trucioli: asciutto e senza cavità, più chiaro e meno carico della faccia segata (vedi scripts/sezioni.py)
function dryWood(k) { const c = woodColor(k), f = (v) => (v / 0.93) ** (1 / 1.3); return new THREE.Color(f(c.r), f(c.g), f(c.b)); }
function woodColor(k) {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const g = c.getContext('2d');
  g.drawImage(endIm[k], 256, 256, 512, 512, 0, 0, 8, 8);
  const d = g.getImageData(0, 0, 8, 8).data;
  let r = 0, gg = 0, b = 0;
  for (let i = 0; i < 64; i++) { r += d[i * 4]; gg += d[i * 4 + 1]; b += d[i * 4 + 2]; }
  return new THREE.Color().setRGB(r / 64 / 255, gg / 64 / 255, b / 64 / 255, THREE.SRGBColorSpace);
}
function clearPieces() {
  for (const p of pieces) { freeGeo(p.group); scene.remove(p.group); }
  pieces = [];
}
function barkCols(m, k) { const w = woodColor(k); m.userData.knotCol.value.setRGB(w.r * 0.355, w.g * 0.31, w.b * 0.24); m.userData.inner.value.setRGB(...BARK[k].inner.map((v) => v / 255), THREE.SRGBColorSpace); }
// colori e nodi del legno per i materiali
function woodUniforms() {
  if (!carU.carA.value) disegna(renderer, logShape, carU, false);
  knotGrid(logShape, knotU);
  // legno dei nodi: quello della testata vecchia, più scuro e ingrigito
  // il legno dei rami è più denso e resinoso: bruno-rossiccio scuro
  HINGE = cernieraDi(kind);
  barkCols(barkMat[kind], kind);
  { const w = woodColor(kind); kerfFloorMat.color.setRGB(w.r * 0.90, w.g * 0.79, w.b * 0.66); gradinoMat.color.setRGB(w.r * 0.86, w.g * 0.74, w.b * 0.60); }
  // la segatura delle altre specie ha il colore del loro legno in proporzione a quella d'abete
  dust.reset(dust.wood = chipTintOf(kind));
  // trucioli di corteccia: la corteccia è circa 2·spessore/raggio della sezione
  dust.barkFrac = clamp2(2 * BARK[kind].ring / rad, 0, 0.3);
  dust.barkCol.setRGB(...[[0.13, 0.085, 0.055], [0.11, 0.105, 0.095], [0.075, 0.058, 0.04], [0.14, 0.075, 0.045], [0.11, 0.085, 0.06], [0.17, 0.15, 0.11], [0.1, 0.07, 0.05], [0.24, 0.22, 0.18], [0.3, 0.25, 0.2], [0.14, 0.09, 0.065], [0.16, 0.14, 0.12], [0.12, 0.105, 0.085]][kind]);
}
// comandi e sfondo secondo la scena
function sceneUi() {
  const V = LOG.vertical;
  sky.geometry = V || pz ? skyNear : skyFar; sky.renderOrder = V || pz ? 9 : -5; // nel bosco il cielo si disegna per ultimo, solo dove resta scoperto
  sawbuck.visible = sceneName === 'cavalletto';
  sleepers.visible = sceneName === 'terra';
  $('#incl').hidden = $('#side').hidden = $('#diLaC').hidden = $('#leanL').hidden = !V;
  $('#wood').hidden = !V && !pz;
  $('#drive small').textContent = V ? 'ALTEZZA' : pz ? 'PEZZO' : 'POSIZIONE';
  document.body.classList.toggle('su', V); $('#stickRL').textContent = V ? 'PUNTA' : 'INCLINA'; liftLabel();
  $('#stickL').previousElementSibling.textContent = 'MUOVI \u00B7 GAS';
  { const st = sticks.stickR; st.vert = !V; st.horz = V; st.el.classList.toggle('vert', !V); st.el.classList.toggle('horz', V); quarter = 0; }
  $('#scene').textContent = { terra: 'Tronco a terra', cavalletto: 'Tronco sul cavalletto', pianta: 'Pianta in piedi', pezzi: 'Pianta abbattuta', legna: 'Legna da spaccare' }[sceneName];
  tabText(); motoUi(); latoUi(true); sraUi();
}
let viewScene = '';
function reset() {
  if (leg) legVia();
  if (gara && gara.p && !gara.caricando) gara.leave(); // cambiando pianta o scena la prova finisce
  // si ricomincia da capo: anche la pianta fatta a pezzi torna in piedi
  if (pz) {
    const t = pz.t; sraVia(); for (const o of [pz.crown, pz.butt, pz.terra]) { o.removeFromParent(); o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); }
    for (const m of pz.patches) { m.removeFromParent(); m.geometry.dispose(); }
    bosco.drop(t); t.state = 'su'; t.logs = t.sosta = null; pz = null; maskU.fell.value.set(0, 0, 0, 0);
    if (sceneName === 'pezzi') { sceneName = 'pianta'; zTarget = 0.4; }
    bosco.place(-bosco.active.x, -bosco.active.z); turnSky(0);
  } else if (vacant && !moving && sceneName === 'pianta') { bosco.drop(bosco.active); Object.assign(bosco.active, { state: 'su', logs: null, sosta: null }); }
  if (avv && avv.on) { avv.chiudi(); yaw = avvV.y; pitch = avvV.p; zoom = avvV.z; }
  clearMiss(); nearTried = false; halfWarn = null; alarmT = soilT = 0;
  vacant = false; logs.visible = fallG.visible = true; solidPrev = null; solidWas = 0;
  setScene(sceneName === 'legna' ? 'cavalletto' : sceneName);
  if (viewScene !== sceneName) { viewScene = sceneName; goView(angle, true); }
  logOff = 0; slidePending = slide = null; logs.position.z = 0;
  // il diametro deve andare bene per la motosega: con la pianta scelta nel bosco si prende quella adatta, altrimenti si cambia tronco
  { const D = diametri(), top = D[D.length - 1]; if (LOG.vertical && diameter > top) { const id = ORDINE.find((q) => DIAM.pianta[q][DIAM.pianta[q].length - 1] >= diameter) || 'grande'; if (id !== motoId) { prendi(id); doneMsg = 'Diametro ' + diameter + ' cm: ho preso la motosega ' + MOTO[id].nome.toLowerCase(); } } else if (!LOG.vertical && !D.includes(diameter)) pickDiameter(D.reduce((a, d) => Math.abs(d - diameter) < Math.abs(a - diameter) ? d : a)); }
  rad = diameter / 200;
  TREE.H = heightOf(diameter); TREE.crown0 = SHAPE[kind].c0 * TREE.H;
  { const u = BARK_LOOK[kind].up; if (u && LOG.vertical) upU.value.set(u[0], u[1], u[2], u[3] * TREE.H); else upU.value.set(1, 1, 1, 99); }
  nuovoTronco();
  latoA = 0; trav = null; crollo = null; fr.th = fr.s = 0; fr.c = 1; LOG.rests = null; LOG.lying = null; for (const [j, z] of SCENES.terra.supports.entries()) { const g = sleepers.children[j]; if (g) { g.position.z = z; for (const m of g.children) m.rotation.z = 0; } }
  // a terra il tronco poggia sui tronchetti; sul cavalletto nella forcella della X. Non è tondo: conta quanto sporge verso gli appoggi
  cy = sceneName === 'terra' ? LOG.sleeper + seat([-Math.PI / 2]) : LOG.vertical ? 0 : cradleY(seat([-SB.alpha, Math.PI + SB.alpha]));
  frameG.rotation.x = LOG.vertical ? -Math.PI / 2 : 0;
  LOG.cy = cy;
  zTarget = clamp2(zTarget, zMin(), zMax());
  rig = new Saw(diameter, kind, profile(kind, rad), zTarget, rad * logShape.max + 0.004, rad * logShape.min - BARK[kind].ring - 0.004); rig.nodi = nodiDi; reachZ = null; freno.poni(false); if (!acceso) { rig.off = true; rig.ne = 0; }
  // pianta: chi taglia parte dal lato psi = 0, barra parallela al fusto e accanto a lui
  tree = flee = shoveTh = camSpot = null; if (uomo) { uomo = null; shake = 0; $('#colpito').hidden = true; oper.snap(); } if (lav) lav.reset(); tools.clear(); clearZeppe(); camAuto = camHigh = 0; camWant = false; fallTime = 0;
  // Pendenza della pianta, dal menu PENDE (0 dritta, con fino a 1° a caso; 1 in avanti, cioè verso il lato da cui parte
  // chi taglia; 2 indietro; 3 di lato). leanV: pendenza della parte alta del fusto nello spazio del fusto
  {
    const a = rand() * 6.283, b = rand() * Math.PI / 180, D = Math.PI / 180, sd = rand() < 0.5 ? -1 : 1;
    const m = [[0, 0], [0, 17], [0, -5], [12 * sd, 0]][leanSel];
    // 4: la pendenza che la pianta ha nel bosco
    if (leanSel === 4 && bosco && LOG.vertical) setLean(...bosco.active.lean);
    else setLean(m ? m[0] * D + Math.cos(a) * b : 0, m ? m[1] * D + Math.sin(a) * b : 0);
  }
  forest();
  slabG.visible = false; maskU.splB.value.set(0, 0, 0, 0); maskU.spl.value.set(0, 0, 0, 0); rig.treeN = 0;
  fallG.matrix.identity(); fallG.matrixWorldNeedsUpdate = true;
  fibres.visible = false; wedgeG.visible = false; shade.visible = false; lagU.value.set(0, 0, 0);
  latoMio = false; liberaT = 0; psiTarget = 0; incTarget = 0; fianco = 1; step3 = null; pivotT = rad * 0.6; pivotN = 0; pivotT2 = -1;
  $('#inc').value = 0; $('#incLbl').textContent = 'in piano';
  if ($('#psi')) { $('#psi').value = 0; $('#sideLbl').textContent = '0\u00B0'; }
  revision++;
  maskAtlas(rig.N, rig.G);
  maskU.rad.value = rad; maskU.footU.value = LOG.vertical ? 1 : 0;
  buildTree();
  sceneUi();
  doneMsg = '';
  fall = elapsed = 0;
  aTarget = 0;
  setGas(0);
  throttle = 0;
  clearPieces();
  woodUniforms();
  stop();
  status(tip);
  buildLog();
  setDepth(zTarget);
  onResize(); // il pannello dei comandi cambia altezza con la scena
  if (sceneName === 'legna') { legApri(); return; }
  if (!LOG.vertical && !passante()) viewSay = ['La parte azzurra si taglia dall\u2019altro lato, col tasto LATO', 5, 1]; else if (LOG.vertical) { Object.assign(grande, { giu: 0, dila: false, colpo: false }); if (troppo(200 * rad)) viewSay = [TROPPO, 6, 1]; else if (grossa() && acceso) viewSay = ['Pi\u00F9 grossa della barra: si finisce dall\u2019altro lato', 6, 1]; else if (viewSay && viewSay[2]) viewSay = null; } else if (viewSay && viewSay[2]) viewSay = null; // tronco più grosso della barra
}
// ---------------------------------------------------------------- fusto abbattuto da fare a pezzi
// Il fusto a terra diventa un tronco vero della fisica, lungo l'asse z del mondo: piede verso +z, cima verso -z. A girarsi è il
// bosco (e la luce), così motosega, segatura e pezzi restano nel sistema di sempre. Il fusto è quello della pianta: stessa
// corteccia, stesso rilievo, si assottiglia allo stesso modo; il piede col bordo della tacca e i rami restano le mesh vere.
// Quote: h lungo la pianta (da terra, quando era in piedi) = pz.h0 - zw, con zw = z - logOff.
// Appoggi: il piede (la parte più grossa) tocca terra e la cima sta sui rami; in mezzo il fusto resta sospeso di qualche
// centimetro e si flette. I pezzi oltre 2,6 m restano lì e si possono tagliare ancora, quelli più corti si staccano e rotolano.
// pz è dichiarato con le altre variabili di stato
const pzH = (z) => pz.h0 - (z - logOff), pzR = (z) => trunkR(clamp2(pzH(z), 0, TREE.H));
const pzTh = (th) => { const t = (pz.a0 - th) % 6.283185307; return t < 0 ? t + 6.283185307 : t; };
function pzProf(k) {
  const f = (th, z) => { const h = pzH(z), t = pzTh(th); return trunkR(clamp2(h, 0, TREE.H)) * radiusAt(t, h) + plates(k, t, h); }; f.chiave = () => logShape.id * 64 + logOff; return f;
}
function pzSide(z0, z1, oz, cuts = [], [o0, o1] = []) {
  const N = mobile ? 96 : 160, k = kind, rows = [], pos = [], uv = [], lz = [], ix = [];
  // rilievo fitto vicino alla motosega, più rado lontano (lì basta la foto)
  for (let z = z0; z < z1 - 1e-6; z += Math.min(z1 - z, sra ? 0.055 : Math.abs(z - zTarget) < 0.75 ? (mobile ? 0.014 : 0.01) : 0.07)) rows.push(z);
  rows.push(z1);
  rows.forEach((z, j) => {
    const h = pzH(z), r0 = trunkR(clamp2(h, 0, TREE.H)), v = barkV(k, h), n = nearCut(cuts, 0, 0, z - logOff);
    for (let i = 0; i <= N; i++) {
      const t = 6.283185307 * i / N, u = barkU(t, h), q = r0 * radiusAt(t, h) + plates(k, t, h) + n * spessoreMuschio(logShape, t, h), a = pz.a0 - t;
      const e = !j && o0 ? o0(a) : j === rows.length - 1 && o1 ? o1(a) : 0;
      pos.push(q * Math.cos(a), q * Math.sin(a), z + e + oz); uv.push(u, v); lz.push(z + e - logOff);
      if (j && i < N) { const c = j * (N + 1) + i, d = c - N - 1; ix.push(d, c, d + 1, c, c + 1, d + 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('lz', new THREE.Float32BufferAttribute(lz, 1));
  g.setIndex(ix); g.computeVertexNormals(); bosco.seam(g, N, rows.length);
  return g;
}
function pzCap(z, dir, oz) {
  const N = mobile ? 96 : 160, pos = [0, 0, z + oz], uv = [0.5, 0.5], ix = [], f = rig ? rig.prof : pzProf(kind);
  for (let i = 0; i <= N; i++) {
    const a = 6.283185307 * i / N, q = f(a, z) + BARK[kind].relief * 0.1, t = pzTh(a);
    pos.push(q * Math.cos(a), q * Math.sin(a), z + oz); uv.push(0.5 + 0.5 * Math.cos(t), 0.5 + 0.5 * Math.sin(t));
    if (i) dir > 0 ? ix.push(0, i, i + 1) : ix.push(0, i + 1, i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  return g;
}
// un tratto di fusto con tagli, facce e, se è quello del piede, la mesh vera del piede
function pzSegment(s, parent, oz, moving) {
  const cuts = cutsIn(s), side = new THREE.Mesh(pzSide(s.z0, s.z1, oz, cuts, orli(s, pzR(s.z0 / 2 + s.z1 / 2))), barkMat[kind]);
  parent.add(side);
  // monconi: quote lungo la pianta (h), quindi al contrario
  { const h1 = pzH(s.z0), h0 = pzH(s.z1); stubs(parent, s, 0, (h) => pz.h0 - h + logOff + oz, cuts.map((c) => pz.h0 - c), (t) => pz.a0 - t, (h) => trunkR(clamp2(h, 0, TREE.H)), h0, h1, -1); }
  for (const [z, dir, slot] of [[s.z0, -1, s.slot0], [s.z1, 1, s.slot1]]) {
    if (!slot && dir > 0) { pz.butt.position.set(0, 0, logOff + oz); parent.add(pz.butt); continue; }
    if (slot) slot.rs = slot.rs || pzR(slot.z);
    if (slot) faccia(parent, pzCap(z, dir, oz), slot, dir, 0); else parent.add(new THREE.Mesh(pzCap(z, dir, oz), faceMaterial(kind, rad, z)));
    if (slot && slot.torn > 0) splinters(slot, parent, 0, z + oz, dir, dir > 0 ? 1 : 0);
  }
  for (const slot of rig.cuts) {
    if (slot.sep || slot.z <= s.z0 || slot.z >= s.z1) continue;
    slot.rs = slot.rs || pzR(slot.z);
    for (const dir of [-1, 1]) faccia(parent, pzCap(slot.z - dir * KH, dir, oz), slot, dir, 0, true);
    const floor = slot.floor = new THREE.Mesh(new THREE.BufferGeometry(), kerfFloorMat);
    floor.position.set(0, 0, slot.z + oz); floor.frustumCulled = false; parent.add(floor); slot.floorVer = -1; slot.turno = null;
    if (moving) kerfFloor(slot);
  }
}
// altezza dell'asse del fusto da terra alla quota z del tratto s
function pzAxis(s, z) {
  const re = pzR(s.z1) + 0.004;
  if (s.z0 >= pz.zC || s.z1 <= pz.zC) return Math.max(re, pzR(z));
  return Math.max(pzR(z) + 0.002, z <= pz.zC ? pz.hC : re + (pz.hC - re) * (s.z1 - z) / (s.z1 - pz.zC));
}
const pzSeg = (z) => { const S = segmentsOf(); return S.find((s) => z > s.z0 && z < s.z1) || S.sort((a, b) => Math.min(Math.abs(a.z0 - z), Math.abs(a.z1 - z)) - Math.min(Math.abs(b.z0 - z), Math.abs(b.z1 - z)))[0]; };
// quanto resta fra la quota scelta e l'estremità libera (verso il piede), piede compreso
function pzLen(z = zTarget) { const e = segmentAt(rig, z)[1]; return e - z - KH + (e > LOG.end - 1e-6 ? pz.foot : 0); }
// Il fusto gira di fi attorno al suo asse (verso chi taglia): numeri, rami e segni subito; la maglia della corteccia si gira com'è e si rifà alla prossima occasione
function pzGira(fi) {
  const m = new THREE.Matrix4().makeRotationZ(fi), c = Math.cos(fi), s = Math.sin(fi); for (const h of pz.crown.children) if (!h.matrixAutoUpdate) { h.matrix.premultiply(m); h.matrixWorldNeedsUpdate = true; } pz.crown.rotation.z = 0; pz.Q.premultiply(m); pz.R3.gira(m); pz.a0 += fi; pz.giro = (pz.giro || 0) + fi; for (const b of pz.br) { const x = b.c; b.c = x * c - b.s * s; b.s = x * s + b.s * c; } pzGiraV(0);
}
// di quanto è girato adesso, in più, il fusto disegnato
function pzGiraV(fi) { for (const g of logs.children) if (g.userData.seg) g.rotation.z = (pz.giro || 0) + fi; pz.crown.rotation.z = fi; }
function pzBuild() {
  if (pz.giro) { const m = new THREE.Matrix4().makeRotationZ(pz.giro); for (const h of pz.butt.children) if (!h.matrixAutoUpdate) { h.matrix.premultiply(m); h.matrixWorldNeedsUpdate = true; } pz.giro = 0; }
  logs.position.set(0, 0, 0);
  for (const s of segmentsOf()) { const g = new THREE.Group(); g.userData.seg = s; logs.add(g); pzSegment(s, g, 0, false); }
  pzPlace(0);
  pz.builtAt = zTarget;
}
// a ogni immagine: altezza del fusto (scende piano dopo che un pezzo si è staccato) e raggio sotto la motosega
function pzPlace(dt) {
  const k = dt ? Math.min(1, dt * 7) : 1, s = pzSeg(rig.z); if (!s) return;
  const y = pzAxis(s, clamp2(rig.z, s.z0, s.z1)); cy += (y - cy) * k; LOG.cy = cy;
  for (const g of logs.children) {
    const q = g.userData.seg; if (!q) continue;
    const here = q.z0 <= rig.z && q.z1 >= rig.z || q.z0 === s.z0, t = here ? cy : pzAxis(q, (q.z0 + q.z1) / 2);
    g.position.y = g.userData.y == null || !dt ? t : g.position.y + (t - g.position.y) * k; g.userData.y = 1;
    if (q.z0 < pz.zC && q.z1 > pz.zC) pz.crown.position.y = g.position.y;
  }
  pz.crown.position.z = pz.terra.position.z = logOff; if (pz.S) pz.terra.position.x = pz.S.G.gx;
}
const barOut = () => !rig.inLog() && !rig.touch;
function pzTick(dt) {
  if (barOut()) rig.setR(pzR(clamp2(rig.z, LOG.start, LOG.end)));
  pzPlace(dt);
  const Fl = pzLimb(dt), G = pz.S.G; G.ram.Fc = 0; sraRami(dt); rig.fuori = Fl + G.ram.Fc; if (G.trucioli.length) { const k = dust.knotFrac; sraTrucioli(dt, G); dust.knotFrac = k; }
  if (rig.soil && rig.v > 6) { pz.soil += dt; if (pz.soil > 0.35 && hintHold <= 0) { doneMsg = 'La catena tocca terra e perde il filo (' + filoPc() + '%): fermati prima e finisci dall\u2019alto'; status(doneMsg); hintHold = 3; } }
  else pz.soil = Math.max(0, pz.soil - dt);
  // dopo un taglio finito ci si sposta di un altro pezzo uguale, appena la barra è fuori
  if (pz.next != null && (pz.wait -= dt) < 0 && barOut() && rig.y > rig.r + 0.01) {
    const z = pz.next; pz.next = null;
    if (z > LOG.start + 0.3) setDepth(z);
  }
  // la segatura si calcola attorno all'origine: quando ci si allontana di oltre un metro, tutto il resto scorre indietro
  if (trav) return;
  if (Math.abs(rig.z) > 1.05 && barOut() && Math.abs(rig.z - zTarget) < 0.02) pzShift(-rig.z);
  else if (Math.abs(zTarget - pz.builtAt) > 0.55 && Math.abs(rig.z - zTarget) < 0.02 && barOut()) buildLog();
}

const pzScia = (m) => { if (m) { scene.add(m); bosco.g.updateMatrixWorld(true); bosco.g.attach(m); pz.patches.push(m); } };
function pzShift(D) {
  // la segatura resta dov'è caduta: quella ormai lontana diventa una superficie ferma sul terreno. Prima spariva e al suo posto compariva un mucchio generico, un metro dopo
  const scia = dust.scorre(0, D);
  LOG.start += D; LOG.end += D; pz.zC += D; logOff += D;
  for (const c of rig.cuts) c.z += D;
  rig.gone = rig.gone.map(([a, b]) => [a + D, b + D]);
  rig.z += D; zTarget += D; pz.builtAt += D; oper.shift(D); for (const z of zeppe) { z.z += D; setZeppa(z); } if (pz.next != null) pz.next += D; pz.zp += D;
  for (const p of pieces) { p.body.x[2] += D; p.group.position.z += D; }
  const g = bosco.g.position; bosco.place(g.x, g.z + D, bosco.g.rotation.y); pzScia(scia);
  if (arm.on) { arm.base = null; if (arm.cam) arm.cam.p.z += D; }
  pzSupports(); if (sra) { logs.position.z += D; for (const g of logs.children) if (g.userData.seg) { g.userData.seg.z0 += D; g.userData.seg.z1 += D; } } else buildLog();
}
// rami: la catena in moto che passa dove il ramo esce dal fusto lo taglia (semplificato: senza sforzo del motore). Si può farlo
// anche spostandosi lungo il fusto col gas aperto, come nella sramatura vera
// Restituisce la forza che i rami ancora attaccati fanno sulla catena (N): si segano, non spariscono al primo tocco
function pzLimb(dt) {
  const z0 = pz.zp, z1 = rig.z; pz.zp = z1; let Fl = 0;
  if (rig.v < 6) return 0;
  const F = rig.frame(), lo = Math.min(z0, z1) - 0.025, hi = Math.max(z0, z1) + 0.025, L = SAW.noseX + SAW.noseR + 0.01;
  for (const b of pz.br) {
    if (b.off || b.z + logOff - 0.4 > hi || b.z + logOff + 0.4 < lo) continue;
    for (let t = 0.01; t < 0.3; t += 0.02) {
      const z = b.z + logOff - b.slope * t; if (z < lo || z > hi) continue;
      const q = b.r + t, dx = LOG.lato * q * b.c - F.ox, dy = q * b.s - F.oy, x = dx * F.c + dy * F.s, y = -dx * F.s + dy * F.c;
      if (x < 0.02 || x > L || y < -0.012 || y > SAW.barH + 0.012) continue;
      const R = b.ramo.r, d = 0.16 * Math.min(1, rig.v / 12) * dt, w = 2 * Math.sqrt(Math.max(1e-6, R * R - ((b.tg || 0) - R) ** 2)), M = pz.S.G.M; b.tg = (b.tg || 0) + d; Fl += 28 * w / 0.02; if (M) pz.S.G.trucioli.push({ b: b.ramo, vol: d * w * SAW.kerf, d: 4e-4, M, x, y, tx: 1, ty: 0 }); if (b.tg < 1.85 * R) break;
      b.ramo.t = t; pz.S.G.stacca(b.ramo, null, rig.v); if (b.stub) { b.off = true; break; }
      crack(0.18, 1600); haptics.aBody = 22;
      doneMsg = 'Rami tagliati: ' + pz.limbs + ' \u00B7 col gas aperto spostati lungo il fusto per toglierne altri'; status(doneMsg); hintHold = 1.5;
      break;
    }
  }
  return Fl;
}
const NOWHERE = new THREE.Matrix4().makeScale(0, 0, 0);
// un taglio finito: i tratti corti si staccano come pezzi, gli altri restano fermi
function pzSettle(slot) {
  let fell = false;
  for (const s of segmentsOf()) {
    const L = s.z1 - s.z0;
    if (L > 2.6 || (s.z0 < pz.zC && s.z1 > pz.zC)) continue;
    const { m } = segMass(rig, s.z0, s.z1), body = new Body(m, rig.prof, s.z0, s.z1, cy), group = new THREE.Group(), zRef = (s.z0 + s.z1) / 2, off = logOff;
    rig.gone.push([s.z0, s.z1]);
    scene.add(group);
    pzSegment(s, group, -zRef, true);
    if (!s.slot1) pz.footGone = true;
    // i rami rimasti su quel pezzo se ne vanno con lui
    const mine = pz.br.filter((b) => !b.off && b.z + off > s.z0 && b.z + off < s.z1), ms = takeBranches(pz.brM, pz.cardM, mine.filter((b) => !b.stub).map((b) => b.i));
    ms.push(...pz.R3.secchiDi(mine.filter((b) => b.stub).map((b) => b.i))); for (const b of mine) { b.off = b.ramo.via = true; if (b.stub) pz.R3.via(b.ramo); }
    { const f = pz.R3.tagli(s.z0 - off, s.z1 - off); if (f.length) { const h = new THREE.Group(); h.position.z = off - zRef; h.add(...f); group.add(h); } }
    if (ms.length) { const h = new THREE.Group(); h.matrixAutoUpdate = false; h.matrix.copy(pz.Q).premultiply(new THREE.Matrix4().makeTranslation(0, 0, off - zRef)); h.add(...ms); group.add(h); }
    group.traverse((o) => o.isMesh && !o.isInstancedMesh && (o.castShadow = o.receiveShadow = true));
    group.position.set(0, cy, zRef);
    pieces.push({ body, group, z0: s.z0, z1: s.z1, zRef, rr: [pzR(s.z0), pzR(s.z1)], L: L + (s.slot1 ? 0 : pz.foot), r: (pzR(s.z0) + pzR(s.z1)) / 2, off, piede: !s.slot1 });
    dust.release(new THREE.Vector3(), s.z0, s.z1);
    fell = true;
  }
  const len = pz.len = pz.cutLen || 1, e = slot.z - KH;
  pz.count++;
  pz.next = e - KH - len; pz.wait = 1.1;
  pzSupports();
  return fell;
}
function pzSupports() {
  const e = segmentsOf().find((s) => s.z0 < pz.zC && s.z1 > pz.zC);
  LOG.supports = e ? [pz.zC, e.z1 - 0.06] : [];
  LOG.lying = (z) => !e || z < e.z0 || z > e.z1;
}
// si può fare a pezzi: pianta ferma a terra, intera
const canPz = () => LOG.vertical && tree && tree.phase === 'fermo' && !tree.lodged && !tree.chair && !tree.hung;
// Nella chioma il fusto non tocca terra: lo tengono su i rami di sotto, piegati ad arco. Un ramo verde regge finché le fibre non si allungano oltre il 2%, cioè fino a
// un raggio di curva di circa 50 volte il suo raggio alla base: l'altezza libera che ne viene è poco più di metà (stima)
function sospeso(P) { const r = raggiRami(cur(), P.branches, 11 + kind), n = Math.max(1, Math.round(r.length * 0.4)); let m = 0; for (let i = 0; i < n; i++) m += r[i] / n; return clamp2(28 * m, 0.12, 0.5); }
async function startPz() {
  if (moving || !canPz()) return;
  moving = true; stop(); closePanels();
  $('#fade').classList.add('on');
  await new Promise((ok) => setTimeout(ok, 270));
  await pzPrepara();
  $('#fade').classList.remove('on'); moving = false; if (sraResta().length) sraApri();
}
async function pzPrepara() {
  // chi taglia si era allontanato: ora torna al fusto (se restava 'in ritirata' teneva il gas chiuso e il taglio automatico non partiva)
  flee = null; camSpot = null;
  const T = tree, t = bosco.active, l = Math.hypot(T.d[0], T.d[1]) || 1, d = [T.d[0] / l, T.d[1] / l], H = TREE.H, MU = maskU, up = upU.value.clone();
  // il piede vero (faccia del taglio, fibre strappate, bordo della tacca) finisce poco sopra la tacca
  let top = T.slot && T.slot.tilted ? T.slot.z + rad * 1.05 * T.slant : T.hb;
  for (const v of rig.voids) for (let i = 0; i < 36; i++) { const x = rad * Math.cos(i * 0.1745), y = rad * Math.sin(i * 0.1745); if (x * v.d[0] + y * v.d[1] < v.t0) continue; top = Math.max(top, (v.A[3] - v.A[0] * x - v.A[1] * y) / v.A[2], (v.B[3] - v.B[0] * x - v.B[1] * y) / v.B[2]); }
  const hE = Math.min(1.55, top + 0.05), hC = TREE.crown0 + 0.3 * (H - TREE.crown0), pC = T.at(0, hC - T.hb), pE = T.at(0, hE - T.hb);
  // se il piede è rimasto sopra il ceppo, il fusto si tira avanti quanto basta per posarlo a terra
  const al = T.org[0] * d[0] + T.org[1] * d[1], tip = al + Math.min(T.at(-rad, T.foot(-rad))[0], T.at(rad, T.foot(rad))[0]), ahead = Math.abs(T.org[0] * d[1] - T.org[1] * d[0]) < 2.2 * rad ? Math.max(0, 1.15 * rad + 0.05 - tip) : 0;
  const X = t.x + T.org[0] + d[0] * (pE[0] + ahead), Z = t.z - T.org[1] - d[1] * (pE[0] + ahead);
  const [trunkM, stubM, brM, cardM] = treeG.children, own = [...fallLog.children], parts = treeParts(cur(), 11 + kind);
  t.logs = logsOf(T);
  bosco.leave(freezeTree());
  MU.leanU.value.set(0, 0);
  trunkM.removeFromParent(); trunkM.geometry.dispose();
  pz = { h0: hE + 0.35, a0: Math.atan2(d[1], d[0]) - Math.PI / 2, foot: hE - T.hb, hC: Math.max(clamp2(pC[1], trunkR(hC) + 0.01, 0.6), trunkR(hC) + sospeso(parts)), zC: 0.35 - (hC - hE), t, crown: new THREE.Group(), butt: new THREE.Group(), stubM, brM, cardM, br: [], patches: [], limbs: 0, count: 0, soil: 0, next: null, wait: 0, zp: 0, builtAt: 0, full: false,
    Q: new THREE.Matrix4().set(d[1], -d[0], 0, 0, -d[0], -d[1], 0, 0, 0, 0, -1, hE + 0.35, 0, 0, 0, 1) };
  const rotti = parts.branches.map((_, i) => { brM.getMatrixAt(i, flL); return Math.hypot(flL.elements[0], flL.elements[1], flL.elements[2]); }); await sraTex(kind);
  // rami e piede dal sistema della pianta a quello del fusto coricato
  const hold = (g, list) => { const h = new THREE.Group(); h.matrixAutoUpdate = false; h.matrix.copy(pz.Q); if (list.length) h.add(...list); g.add(h); };
  for (const m of own) if (m.isMesh && !m.isInstancedMesh) {
    m.geometry.computeBoundingBox();
    if (m.geometry.boundingBox.min.z + m.position.z > hE - 0.01) { m.userData.no = true; continue; }
    dropTriangles(m, (x, y, z) => z > hE);
  }
  // monconi: al piede restano quelli sotto hE, gli altri li disegna il fusto
  { const g = new THREE.Group(), z0 = Math.min(...own.filter((m) => m.isMesh && !m.isInstancedMesh && !m.userData.no).map((m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox.min.z + m.position.z; }), hE); for (const m of own) if (m.userData.monconi) m.userData.no = true; const q = stubs(g, null, 0, (z) => z, [z0], undefined, undefined, z0, hE); if (q) own.push(q); }
  hold(pz.butt, own.filter((m) => !m.userData.no));
  own.forEach((m) => m.userData.no && m.removeFromParent());
  scene.add(pz.crown); for (const o of [stubM, brM, cardM]) { o.removeFromParent(); o.geometry.dispose(); o.dispose(); }
  const toC = (ph) => { const c = Math.cos(ph), s = Math.sin(ph); return [d[1] * c - d[0] * s, -d[0] * c - d[1] * s]; };
  parts.branches.forEach(([h, ph, slope, L, rr], i) => { const [c, s] = toC(ph); pz.br.push({ i, z: pz.h0 - h, c, s, slope, L, r: rr, off: h < hE }); });
  parts.stubs.forEach(([h, ph, L, w], i) => { const [c, s] = toC(ph); pz.br.push({ i, z: pz.h0 - h, c, s, slope: 0, L, r: parts.rAt(h), stub: true, off: h < hE }); });
  sraVesti(parts, rotti, hE); hold(pz.crown, [pz.stubM, pz.brM, pz.cardM]); pz.crown.add(...pz.R3.tronco); pz.terra.add(...pz.R3.terra); scene.add(pz.terra);
  // il fusto diventa il tronco della fisica
  sceneName = 'pezzi'; setScene(sceneName); solidPrev = null; solidWas = 0;
  tree = camSpot = null; if (lav) lav.reset(); tools.clear(); clearZeppe(); camAuto = camHigh = 0; camWant = false; logOff = 0; slidePending = slide = null; crollo = null;
  LOG.start = 0.35 - (H - 0.2 - hE); LOG.end = 0.35; LOG.rAt = pzR; LOG.lying = () => false; LOG.supports = [pz.zC, 0.29];
  frameG.rotation.x = 0; fallG.matrix.identity(); fallG.matrixWorldNeedsUpdate = true;
  zTarget = 0.35 + pz.foot - 1; rig = new Saw(2 * rad * 100, kind, pzProf(kind), zTarget, rad * logShape.max + 0.004, rad * logShape.min - BARK[kind].ring - 0.004); rig.nodi = nodiDi; freno.poni(false);
  rig.setR(pzR(zTarget)); rig.y = rig.r + 0.09; cy = LOG.cy = pzAxis({ z0: LOG.start, z1: LOG.end }, zTarget);
  setLean(0, 0); psiTarget = 0; giroZ = 0; incTarget = 0; fianco = 1; step3 = null; aTarget = 0; elapsed = 0; throttle = 0;
  maskAtlas(rig.N, rig.G);
  maskU.rad.value = rad; maskU.footU.value = 1; maskU.fell.value.set(d[0], d[1], 1, pz.h0); upU.value.copy(up);
  woodUniforms();
  // il bosco gira attorno al fusto
  const f = Math.atan2(d[0], d[1]), c = Math.cos(f), s = Math.sin(f);
  bosco.place(-(X * c + Z * s), 0.35 - (-X * s + Z * c), f);
  turnSky(f);
  fibres.visible = wedgeG.visible = shade.visible = slabG.visible = false;
  // felci schiacciate dal fusto o in mezzo ai piedi
  bosco.clearFern(0, LOG.start, LOG.end + 0.6, 1.15); bosco.togliOld((c) => { const [x, z] = bosco.at(c.x, c.z); return Math.abs(x) < 1.05 + c.d / 200 && z > LOG.start - 1 && z < LOG.end + 1; });
  sraPronta(); pz.R3.aTerra(new THREE.Matrix4().makeTranslation(0, pz.hC, 0).multiply(pz.Q)); sceneUi();
  buildLog(); setDepth(zTarget); onResize();
  farC.k = farC.vk = nearC.k = nearC.vk = 0; farC.jump = false; goView(angle, true); // la vista lontana della caduta non deve spostare quella nuova
  doneMsg = 'Scegli la lunghezza del pezzo col bottone a destra, poi taglia dall\u2019alto \u00B7 i rami si tolgono passandoci la catena'; status(doneMsg); hintHold = 6;
}
// ---------------------------------------------------------------- sramatura della pianta a terra (srama.js, rami.js, rami3d.js, srama-corpo.js)
// pz.S: i rami in numeri e chi li taglia, per tutto il lavoro sul fusto a terra; sra è lo stesso oggetto finché si srama, null quando si taglia a pezzi
let sra = null; const sraM = new THREE.Matrix4(), sraV = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()), sraQ = [0, 1, 2].map(() => new THREE.Quaternion()), sraK = new THREE.Matrix4(), sraW = new THREE.Matrix4(), sraTx = {};
async function sraTex(k) {
  const L = (u, c) => sraTx[u] || (sraTx[u] = new Promise((ok) => { const t = texLoader.load(u, () => ok(t), undefined, () => ok(null)); if (c) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = u.includes('ramo_') ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = Math.min(4, maxAniso); }));
  const [col, nor, fo] = await Promise.all([L('tex/ramo_col.jpg', true), L('tex/ramo_nor.jpg'), k === 0 ? L('tex/rametti.webp', true) : null]); sraTx.pronte = { col, nor, foglie: fo || sprayTexture(k) };
}
const sraY = () => cy, sraR = (z) => trunkR(clamp2(pz.h0 - z, 0, TREE.H));
// rami in numeri e disegnati da vicino, dagli stessi della pianta in piedi. lung: quanto è lungo adesso ognuno (quelli spezzati nella caduta sono monconi)
function sraVesti(P, lung, hE) {
  const o = cur(), sp = species[kind], seme = 11 + kind, B = [], rg = raggiRami(o, P.branches, seme); P.branches.forEach(([h, , sl, L, rr], i) => {
    const q = pz.br[i], f = clamp2((o.H - h) / (o.H - o.c0), 0, 1), slope = pendenza(kind, sl, f), rotto = lung[i] < 0.3 * L * Math.hypot(1, sl); q.slope = slope; B.push(q.ramo = Object.assign(new Ramo({ i, z: pz.h0 - h, th: Math.atan2(q.c, q.s), slope, s0: curva(kind, slope, f)[0], L: rotto ? 0.12 * L + 0.1 : L, r: rg[i], R: rr }, sp, kind), { j: B.length, f, rotto, via: q.off || lung[i] < 1e-6, q })); if (lung[i] < 1e-6) q.off = true;
  });
  P.stubs.forEach(([h, , L, w], i) => { const q = pz.br[P.branches.length + i]; B.push(q.ramo = Object.assign(new Ramo({ i, z: pz.h0 - h, th: Math.atan2(q.c, q.s), slope: 0, L, r: w, R: q.r, stub: true }, sp, kind), { j: B.length, f: 1, via: q.off, q })); });
  pz.R3 = new Rami3D(P, B, kind, sraTx.pronte, seme); pz.rami = B; pz.brM = pz.R3.legno; pz.cardM = pz.R3.foglie; pz.stubM = pz.R3.secchi; pz.terra = new THREE.Group(); for (const q of pz.br) if (q.off) q.stub ? pz.R3.via(q.ramo) : dropBranch(pz.brM, pz.cardM, q.i);
}
// il fusto è pronto: fisica dei rami. fine: dove il fusto è più sottile di 7 cm, il cimale che si lascia
function sraPronta() {
  let fine = LOG.end - logOff; while (fine > LOG.start - logOff + 1 && sraR(fine) > 0.036) fine -= 0.05; const G = new Sramatura({ R: sraR, y: sraY, z0: fine, z1: LOG.end - logOff, rami: pz.rami, F: 100, massa: 8 });
  pz.S = { G, corpo: new Corpo(oper), auto: false, gas: 0, tempo: 1, t: 0, kg: 0, tot: pz.rami.filter((b) => !b.via && !b.stub && b.z > fine).length, fine, dito: null, coda: [], tap: null, occhio: null, scelte: 0, fermo: 0, strisciato: false, liberi: [], lt: 0, cam: null, v: 0, camZ: 0, giri: 0, detto: 0, ombre: [], sotto: pz.rami.filter((b) => !b.via && !b.stub && Math.abs(b.th) > 1.9) }; for (const b of pz.S.sotto) b.reg = b.r ** 4 / Math.max(0.5, b.L);
}
// rami ancora da tagliare; i monconi secchi verso il ceppo li toglie Srama da solo, ma non contano
const sraResta = () => pz && pz.S ? pz.S.G.restano(true).filter((b) => !b.stub) : [];
// altezza dell'asse del fusto dove si lavora: la tengono su i rami di sotto ancora attaccati fra 2,5 m indietro e 1,5 avanti
function sraAlto(z) {
  const S = pz.S, R = sraR(z), basso = R + (S.giri ? 0.035 : 0.012); if (S.giri) return basso; const s = pzSeg(z + logOff), y = s ? pzAxis(s, clamp2(z + logOff, s.z0, s.z1)) : basso; if (z + logOff > pz.zC + 1.5) return y; let a = 0, n = 0; for (const b of S.sotto) if (b.z > z - 1.5 && b.z < z + 2.5) { n += b.reg; if (!b.via) a += b.reg; } return Math.max(basso, basso + (pz.hC - trunkR(TREE.crown0)) * Math.cbrt(n ? a / n : 0));
}
function sraApri(dice = true) {
  Object.assign(fSra, { t: 0, n: 0, s: 0, k: 0, peggio: 0 });
  if (sra || !pz || !pz.S || trav || moving) return; const S = pz.S, G = S.G, L = G.restano(true); if (!L.length) return; if (arm.on) stopArm(); stop(); setGas(0); throttle = 0; closePanels(); if (LOG.lato < 0) { LOG.lato = 1; latoA = 0; }
  const z1 = pzSeg(pz.zC); G.x.F = MOTO[motoId].F; G.x.massa = MOTO[motoId].massa; Object.assign(G, new Sramatura(G.x), { rami: pz.rami, tagliati: G.tagliati, ram: G.ram, gx: G.gx }); const vivi = G.restano().length ? G.restano() : L, veri = vivi.filter((b) => !b.stub), primo = Math.max(...(veri.length ? veri : vivi).map((b) => b.z)); // si comincia davanti ai primi rami verdi, non ai monconi secchi
  S.zMax = (z1 ? z1.z1 : LOG.end) - logOff; G.x.z1 = S.zMax; G.zona = 0; G.q = G.Q = 0.85; G.z = G.zt = Math.min(S.zMax, primo + G.avanti(0) + 0.35); S.auto = S.gas = false; S.dito = S.tap = S.occhio = null; S.coda = []; G.scelti = null; S.fermo = 0; S.corpo.piedi = null; sra = S; if (!tocco) tocco = new Tocco(scene, (v) => toPx(v), sraY); dropSticks(); S.cam = S.cam || { y: 0, p: 0, z: 1, v: 0 }; S.camZ = G.z; S.primo = true;
  buildLog(); pzShift(-(G.z + logOff)); cy = sraAlto(G.z); oper.snap(); document.body.classList.add('sra'); sceneUi(); sraUi(); if (dice) { doneMsg = sraResta().length + ' rami da tagliare'; status(doneMsg); hintHold = 3; }
}
function sraChiudi() {
  if (!sra || sra.gt) return; const S = sra, G = S.G; sraSpegni(); S.su = null; S.riparti = false; if (freno.on) { freno.poni(false); rig.brake = rig.brakeM = false; } S.auto = false; S.gas = false; setGas(0); throttle = 0; sra = null; document.body.classList.remove('sra'); logs.position.z = 0; const z = clamp2(pz.count ? pzEnd() + 0.02 - (pz.len || 1) : logOff + 0.35 + pz.foot - 1, LOG.start + 0.4, LOG.end - 0.02);
  rig.contact = rig.touch = false; rig.Fc = 0; rig.a = rig.st = rig.kd = 0; rig.A = null; rig.q = [0, 0, 0]; rig.z = zTarget = z; rig.setR(pzR(z)); rig.x = -rig.r - rig.gapX; rig.y = rig.r + 0.09; pz.zp = z; pz.hC = G.restano(true).length ? pz.hC : trunkR(TREE.crown0) + 0.03; pzShift(-z); cy = LOG.cy = pzAxis(pzSeg(rig.z), rig.z); buildLog(); setDepth(rig.z); oper.snap(); sceneUi(); sraUi(); goView(angle, true);
}
// si smette di sramare: via i segni sui rami, la finestra fra le foglie, la riga in basso e il joystick della visuale
function sraSpegni() { const S = pz && pz.S; if (S) { S.coda = []; S.G.scelti = null; S.dito = S.tap = S.occhio = null; } if (tocco) tocco.spegni(); BUCO.value.w = 0; dropSticks(); for (const k of ['#giraC', '#sraC']) $(k).classList.remove('vai'); $('#stickL').previousElementSibling.textContent = 'MUOVI \u00B7 GAS'; $('#guida').textContent = ''; }
function sraVia() { if (sra) { sraSpegni(); if (sra.gt && gfune) gfune.chiudi(); sra.gt = sra.su = null; if (gtro) gtro.via(); sra = null; document.body.classList.remove('sra'); } sraUi(); }
const sraMondo = (M, out) => { const k = M.O, X = M.X, Y = M.Y, Z = M.Z; return out.set(X[0], Y[0], Z[0], k[0], X[1], Y[1], Z[1], k[1], X[2], Y[2], Z[2], k[2] + logOff, 0, 0, 0, 1); };
// spostamento rigido che porta l'attacco del ramo da P0 a p con la rotazione q
const sraRigido = (P0, q, p) => sraK.makeRotationFromQuaternion(q).multiply(sraW.makeTranslation(-P0[0], -P0[1], -P0[2])).premultiply(sraW.makeTranslation(p[0], p[1], p[2]));
const sraLibera = (b) => pz.R3.liberi.get(b.i) || pz.R3.libera(b, sraW.makeTranslation(-pz.S.G.gx, cy, 0).multiply(pz.Q).clone());
// rami che si piegano sul taglio, cadono, si posano; rumori e segni sul legno
function sraRami(dt) {
  const G = pz.S.G, R3 = pz.R3;
  for (const e of G.ev.splice(0)) {
    const b = e.b || e.c && e.c.b, k = b ? clamp2(b.m / 2, 0.1, 1.6) : 1;
    if (e.t === 'stacca') {
      b.q.off = true; if (b.stub) R3.via(b); else e.c.o = sraLibera(b); const D = b.D, A = [Math.sin(b.th) * b.R, Math.cos(b.th) * b.R, b.z], r = b.r * 1.02 * colletto(b.moncone + 0.08 * b.R); R3.facce(b, [A[0], A[1] + cy, A[2]], D, b.E1, b.E2, e.n, b.moncone, r, b.base, G.gx); R3.abbassa(b, cy);
      const c = e.c; c.C0 = b.C; c.q = new THREE.Quaternion(); if (b.fi) { const l = Math.hypot(D[0], D[2]) || 1; c.q.setFromAxisAngle(sraV[0].set(-D[2] / l, 0, D[0] / l), b.fi); } c.d0 = c.dir(); const C = b.C, f = -C[2]; c.N = new THREE.Vector3(-C[0] * f, -C[1] * f, -1 - C[2] * f).normalize().applyQuaternion(c.q);
      pz.S.kg += b.m; pz.limbs++; if (sra) { sra.ultimo = b; sra.detto = 1.6; } noise(0.6, 'bandpass', 2600 + 900 * Math.random(), 0.6, 0.05 + 0.09 * k, 0.4);
      if (b.r > 0.012 && (b.lato === undefined || b.fi)) crack(0.12 + 0.16 * k, 1300);
    } else if (e.t === 'spezza') { crack(0.35, 1500); haptics.aBody = 18; }
    else if (e.t === 'tonfo') { const v = Math.min(1, e.v / 5); noise(0.5, 'bandpass', 3000, 0.5, 0.1 * k * v, 0.3); noise(0.3, 'lowpass', 260, 0.7, 0.35 * k * v, 0.16); }
    else if (e.t === 'contraccolpo') { rig.brake = true; brakeT = 0; haptics.aBody = 60; haptics.colpo && haptics.colpo(40); if (sra) { viewSay = ['Contraccolpo: il quarto superiore della punta ha preso un ramo \u00B7 freno della catena inserito', 3, 1]; } }
    else if (e.t === 'mozza') { // la catena ha tagliato in due un ramo a terra
      const c = e.c, d = e.d; d.o = R3.mozza(c.o, c.P0, c.C0, e.q); d.C0 = c.C0; d.P0 = c.P0.map((x, i) => x + c.C0[i] * e.q); d.q = c.q.clone(); d.N = c.N.clone(); d.d0 = c.d0.slice(); d.giu = c.giu; G.ram.posti--; crack(0.12 + 0.12 * k, 1500);
    }
  }
  // il taglio di traverso si apre: il ramo si piega prima di staccarsi
  if (sra) for (const b of G.vicini(0.9)) if (b.fi && !b.stub) { const o = sraLibera(b), l = Math.hypot(b.D[0], b.D[2]) || 1, P = [Math.sin(b.th) * b.R - G.gx, cy + Math.cos(b.th) * b.R, b.z]; R3.muovi(o, sraRigido(P, sraQ[0].setFromAxisAngle(sraV[0].set(-b.D[2] / l, 0, b.D[0] / l), b.fi), P)); }
  // chi taglia, la motosega e il fusto che rotola spostano i rami che toccano: gambe di lato, suola in giù
  const corpi = []; if (oper.on && oper.live) oper.capsules((a, b, ra, rb, k) => { if (Math.min(a.y, b.y) > 0.8) return; const w = k === 'polpaccio' ? 0.72 : 1; corpi.push({ k: k === 'piede' ? k : 'gamba', a: [a.x - G.gx, a.y, a.z - logOff], u: [(b.x - a.x) * w, (b.y - a.y) * w, (b.z - a.z) * w], r: Math.min(0.085, rb) }); });
  // facendo la pianta a pezzi la motosega la muove la fisica del taglio: qui si legge dov'è (sistema del fusto, y dalla linea di taglio)
  const sega = sra ? !sra.gt && !sra.su : saw.visible && !trav && !avv.on; if (!sra && sega) { const e = barG.matrixWorld.elements, Y0 = G.Y0; G.M = { O: [e[12] - Y0 * e[4], e[13] - Y0 * e[5], e[14] - Y0 * e[6] - logOff], X: [e[0], e[1], e[2]], Y: [e[4], e[5], e[6]], Z: [e[8], e[9], e[10]] }; }
  if (!corpi.length && !G.ram.vivi.length && !(sega && G.M.O[1] < 0.9)) return; const primi = new Set(G.ram.vivi); G.cadono(dt, corpi, sega ? rig.v : null, !!(sra && sra.gt && Math.abs(sra.gt.N.om) > 1e-3)); for (const c of G.ram.vivi) primi.add(c);
  for (const c of primi) {
    if (!c.q) continue; const d = c.dir(), q = sraQ[0].setFromUnitVectors(sraV[0].fromArray(c.d0), sraV[1].fromArray(d)); c.q.premultiply(q); c.N.applyQuaternion(q); c.d0 = d;
    // il ventaglio dei rametti, a terra, si mette in piano
    if (c.toc) { const h = sraV[2].set(-d[2], 0, d[0]).normalize(), s = c.N.y < 0 ? -1 : 1, a = Math.asin(clamp2(c.N.dot(h) * s, -1, 1)), w = clamp2(-a * 6, -5, 5) * Math.min(dt, 0.05) * s; sraQ[1].setFromAxisAngle(sraV[3].fromArray(d), w * (sraV[4].crossVectors(sraV[3], c.N).dot(h) > 0 ? 1 : -1)); c.q.premultiply(sraQ[1]); c.N.applyQuaternion(sraQ[1]); }
    if (c.toc || c.dorme) c.giu = Math.min(1, (c.giu || 0) + dt * 2.5); if (c.o) pz.R3.muovi(c.o, sraRigido(c.P0, c.q.normalize(), c.base()), c.giu);
  }
}
// ---- comandi: si tocca un ramo e chi srama va a tagliarlo (tocco.js); strisciando il dito se ne scelgono più d'uno, e li taglia uno dopo l'altro. La motosega si può anche
// prendere per l'impugnatura e trascinare. Il joystick VISTA, due dita, o un dito dove non c'è niente da toccare girano la visuale
let tocco = null;
const sraSega = (x, y) => { const M = sra.G.M; return toPx(sraV[0].set(M.O[0] + M.X[0] * x + M.Y[0] * y, M.O[1] + M.X[1] * x + M.Y[1] * y, M.O[2] + M.X[2] * x + M.Y[2] * y + logOff)); };
// ax, ay: verso del fusto sullo schermo; m: pixel per metro lungo il fusto; q: pixel di lato che fa l'impugnatura passando dal lato lontano a sopra, e da sopra al lato vicino:
// trascinandola la motosega fa la stessa strada del dito
function sraPx() {
  const G = sra.G, y = cy + sraR(G.z), z = G.z + logOff - 0.2, a = toPx(sraV[0].set(0, y, z)), b = toPx(sraV[1].set(0, y, z - 0.3)), x = (b[0] - a[0]) / 0.3, w = (b[1] - a[1]) / 0.3, l = Math.hypot(x, w) || 1, ax = x / l, ay = w / l;
  const o = [0, 1, 2].map((n) => { const M = G.posa(n, 0.5, G.z, 0), p = toPx(sraV[1].set(M.O[0] - M.X[0] * 0.2 + M.Y[0] * 0.07, M.O[1] - M.X[1] * 0.2 + M.Y[1] * 0.07, M.O[2] - M.X[2] * 0.2 + M.Y[2] * 0.07 + logOff)); return p[1] * ax - p[0] * ay; }); return { ax, ay, m: Math.max(l, 110), q: [Math.max(46, Math.abs(o[1] - o[0])), Math.max(46, Math.abs(o[2] - o[1]))] };
}
const sraDita = new Map();
const sraDue = () => { const [a, b] = [...sraDita.values()]; return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) } : null; };
// smette quello che stava facendo da solo: tutto, o i rami scelti
function sraSmette() { const S = sra, G = S.G; S.auto = false; S.coda = []; G.scelti = null; G.auto = null; G.tieni = false; G.ampia(null); G.zt = G.z; G.Q = G.tr ? G.tr.a + G.tr.q1 : G.zona + G.q; sraUi(); }
function sraScegli(b) {
  const S = sra; if (!b || b.via || S.coda.includes(b)) return false; if (S.G.basso(b)) { viewSay = ['Quel ramo \u00E8 sotto il fusto: prima taglia gli altri, poi si gira il fusto', 3]; return false; }
  if (S.auto) sraSmette(); b.salta = false; S.coda.push(b); S.scelte++; S.fermo = 0; haptics.tick(); if (!acceso) viewSay = ['Motore spento: tocca Accendi, poi lo taglia', 3]; return true;
}
const sraLascia = (L) => { const S = sra; if (!L.length) return; S.coda = S.coda.filter((b) => !L.includes(b)); if (!S.coda.length) sraSmette(); };
const sraTrova = (x, y, R) => tocco ? tocco.trova(x, y, R, pz.rami, sra.G.z, logOff) : null;
function sraGiu(e) {
  closePanels(); if (viewGo) viewGo = null; sraDita.set(e.pointerId, { x: e.clientX, y: e.clientY }); const S = sra, id = e.pointerId, x = e.clientX, y = e.clientY;
  if (S.gt || S.su) { const g = S.gt; if (sraDita.size === 1) { if (g && sraTira()) { if (g.solo) { g.solo = false; S.riparti = false; sraUi(); } g.dito = { id, b: g.fune ? gfune.f.a || 0 : g.N.b }; } } else { if (g) g.dito = null; S.due = sraDue(); } return; }
  if (sraDita.size > 1) { if (S.tap && Date.now() - S.tap.t0 < 350) sraLascia(S.tap.nuovi); S.tap = S.dito = S.occhio = null; S.due = sraDue(); return; } // era l'inizio di un gesto a due dita: quello che il primo ha toccato non conta
  const T = e.button === 2 ? null : sraTrova(x, y, 42), h = sraSega(-0.2, 0.07), dm = Math.min(Math.hypot(x - h[0], y - h[1]) - 14, segPx(x, y, sraSega(-0.34, 0.08), sraSega(0, 0.05)));
  if (S.auto) { S.occhio = { id, b: T && T.b, x, y, t0: Date.now() }; return; } // mentre fa da solo un dito gira la visuale; un tocco su un ramo riprende il comando
  if (e.button !== 2 && dm < 24 && (!T || dm < T.d + 4)) { sraSmette(); const G = S.G; S.dito = { id, x, y, Q: Math.min(G.tr ? G.tr.a + G.tr.q1 : G.zona + G.q, 3.6), z: G.z, t: 0 }; haptics.tick(); }
  else if (T) { const gia = S.coda.includes(T.b); S.tap = { id, x, y, t0: Date.now(), nuovi: [], gia: gia ? T.b : null, mosso: 0 }; if (sraScegli(T.b)) S.tap.nuovi.push(T.b); }
  else S.occhio = { id, x, y, t0: Date.now() };
}
function sraMuovi(e) {
  const p = sraDita.get(e.pointerId); if (!p) return; const x0 = p.x, y0 = p.y, dx = e.clientX - x0, dy = e.clientY - y0; p.x = e.clientX; p.y = e.clientY; const S = sra, C = S.cam;
  if (sraDita.size === 2 && S.due) { const n = sraDue(); C.z = clamp2(C.z * S.due.d / n.d, 0.45, 1.9); C.y -= (n.x - S.due.x) * 0.008; C.p = clamp2(C.p + (n.y - S.due.y) * 0.006, -0.95, 0.6); S.due = n; return; }
  if (S.gt) { if (S.gt.dito && S.gt.dito.id === e.pointerId) sraLeva(dx, dy); return; }
  if (S.occhio && S.occhio.id === e.pointerId) { const o = S.occhio; if (!o.va && Math.hypot(p.x - o.x, p.y - o.y) < 9) return; o.va = true; C.y -= dx * 0.008; C.p = clamp2(C.p + dy * 0.006, -0.95, 0.6); return; }
  if (S.tap && S.tap.id === e.pointerId) { // il dito striscia: sceglie i rami su cui passa
    const T = S.tap; T.mosso += Math.hypot(dx, dy); if (T.mosso < 12) return; const n = Math.min(8, Math.ceil(Math.hypot(dx, dy) / 14)); for (let i = 1; i <= n; i++) { const q = sraTrova(x0 + dx * i / n, y0 + dy * i / n, 24); if (q && !q.b.stub && !S.G.basso(q.b) && sraScegli(q.b)) { T.nuovi.push(q.b); S.strisciato = true; } } return;
  }
  const f = S.dito; if (!f || f.id !== e.pointerId) return; const J = sraPx(), su = dx * J.ax + dy * J.ay, la = -dx * J.ay + dy * J.ax; f.Q -= la / J.q[f.Q < 1 ? 0 : 1] * (J.ay < 0 ? 1 : -1); f.z -= su / J.m; f.mosso = 0.7; f.lat = (f.lat || 0) * 0.8 + Math.abs(la); f.lon = (f.lon || 0) * 0.8 + Math.abs(su);
}
function sraSu(e) {
  sraDita.delete(e.pointerId); const S = sra; if (!S) return; if (S.gt && S.gt.dito && S.gt.dito.id === e.pointerId) S.gt.dito = null; if (S.dito && S.dito.id === e.pointerId) S.dito = null; S.due = null;
  if (S.tap && S.tap.id === e.pointerId) { const T = S.tap; S.tap = null; if (T.gia && T.mosso < 12 && !T.gia.via) sraLascia([T.gia]); } // un tocco su un ramo già scelto lo toglie
  if (S.occhio && S.occhio.id === e.pointerId) { const o = S.occhio; S.occhio = null; if (o.b && !o.va && S.auto && e.type === 'pointerup') sraScegli(o.b); }
}
function sraComandi(dt) {
  const S = sra, G = S.G, f = S.dito, k = keyAxis('W', 'S'), h = keyAxis('A', 'D'), cap = 2 + G.arco()[2].r, qui = () => { G.Q = G.tr ? G.tr.a + G.tr.q1 : G.zona + G.q; G.zt = G.z; }; if ((k || h) && (S.auto || S.coda.length)) sraSmette();
  if (S.auto) { if (!acceso || rig.brake) { qui(); return 0; } const g = G.daSolo(dt); if (g == null) return sraFinita(); return g; } // col freno inserito si sta fermi
  if (S.coda.length) { // i rami toccati, dal piede verso la cima
    S.fermo = 0; if (!acceso || rig.brake) { qui(); return 0; } G.scelti = S.coda; const g = G.daSolo(dt), no = g == null ? S.coda.filter((b) => !b.via) : null; S.coda = S.coda.filter((b) => !b.via); if (g != null && (S.coda.length || G.tr)) return g;
    S.coda = []; G.scelti = null; G.auto = null; G.tieni = false; G.ampia(null); qui(); if (no && no.length) viewSay = ['Da qui la barra non ci arriva: lo taglia dopo aver girato il fusto', 3]; sraUi(); return 0;
  }
  if (k || h) { G.zt = clamp2(G.z - k * 0.35, G.x.z0, S.zMax); G.spingi(h * 0.35); if (!h) G.Q = G.zona + G.q; return h || G.presso(0.12) ? 1 : 0; }
  if (!f) { G.Q = G.tr ? G.tr.a + G.tr.q1 : G.zona + G.q; if (S.fu) { S.fu = false; G.zt = G.z; } S.fermo += dt; return gasB.id != null || space ? 1 : 0; }
  // il dito non corre via: oltre un tanto la barra non lo segue e quello che avanza si perde
  S.fermo = 0; S.fu = true; const qa = G.tr ? G.tr.a + G.tr.q1 : G.zona + G.q; f.Q = clamp2(clamp2(f.Q, qa - 1.1, qa + 1.1), 0, cap); f.z = clamp2(clamp2(f.z, G.z - 0.45, G.z + 0.45), G.x.z0, S.zMax); G.Q = f.Q; G.zt = f.z; f.mosso = (f.mosso || 0) - dt;
  // muovendo di lato, la barra si mette da sola alla distanza giusta dal palco che ha davanti (al massimo una spanna)
  if (f.lat > 1.6 * (f.lon || 0) && f.mosso > 0.4) { const a = G.avanti(G.tr ? G.tr.a : G.zona); let m = 0.11, d = 0; for (const b of G.vicini(0.6)) { const e = b.z + a - f.z; if (Math.abs(e) < m && !b.salta) { m = Math.abs(e); d = e; } } f.z += d * (1 - Math.exp(-dt * 7)); }
  if (G.presso(0.2) || f.mosso > 0 && f.lat > 1.5 && G.presso(0.5)) f.gas = 0.5; return gasB.id != null || (f.gas = (f.gas || 0) - dt) > 0 ? 1 : 0;
}
// segni sui rami, e la riga in basso che dice la prossima cosa da fare
function sraSegni(dt) {
  const S = sra, G = S.G, fermo = S.gt || S.su || S.auto || moving; if ((S.lt -= dt) <= 0) { S.lt = 0.12; const V = fermo || S.dito ? [] : pz.rami.filter((b) => !b.via && !b.stub && !G.basso(b) && b.z > S.fine && G.z - b.z > -0.35 && G.z - b.z < 2.6).sort((a, b) => b.z - a.z), a0 = V.length ? Math.max(1.45, G.z - V[0].z + 0.45) : 0; S.liberi = V.filter((b) => G.z - b.z < a0); S.primo = S.coda.length ? null : S.liberi.filter((b) => b.z > V[0].z - 0.12).sort((a, b) => Math.abs(a.th - 0.9) - Math.abs(b.th - 0.9))[0] || null; }
  const v = S.coda.length ? 0.5 : fermo || S.dito ? 0 : 1; S.segno = (S.segno || 0) + (v - (S.segno || 0)) * (1 - Math.exp(-dt / 0.12)); tocco.tick(dt, { scelti: S.coda, liberi: S.liberi, primo: S.primo, forte: S.segno, off: logOff, W: vw(), H: vh() });
  let t = ''; if (S.gt) { const g = S.gt; if (sraTira() && !g.solo && !g.dito && gasB.id == null && !g.N.fatto) t = 'Tieni premuto TIRA: il fusto gira'; } else if (fermo) ; else if (!acceso) t = 'Motore spento: tocca Accendi'; else if (S.coda.length || S.dito || S.tap) t = S.scelte && S.scelte < 3 && !S.strisciato && S.coda.length ? 'Striscia il dito su pi\u00F9 rami: li taglia uno dopo l\u2019altro' : '';
  else { const L = sraResta(); t = !L.length ? 'Pianta sramata: tocca Fai a pezzi' : !L.some((b) => !G.basso(b)) ? 'Restano ' + L.length + ' rami sotto il fusto: tocca Gira' : S.scelte < 4 || S.fermo > 9 ? 'Tocca un ramo: va l\u00EC e lo taglia' : ''; }
  const el = $('#guida'); if (el.textContent !== t) { el.textContent = t; sraUi(); $('#giraC').classList.toggle('vai', t.endsWith('Gira')); $('#sraC').classList.toggle('vai', t.endsWith('Fai a pezzi')); }
}
function sraFinita() {
  const S = sra, L = sraResta(); S.auto = false; if (S.giri < 3 && L.some((b) => S.G.basso(b))) { S.riparti = true; sraGira(); return 0; }
  S.G.salti = 0; const n = pz.limbs; doneMsg = L.length ? 'Restano ' + L.length + ' rami: finiscili col dito' : 'Pianta sramata: ' + n + ' rami, ' + Math.round(S.kg) + ' kg di ramaglia in ' + (S.t < 90 ? Math.round(S.t) + ' s' : decimal(S.t / 60) + ' minuti') + ' \u00B7 il cimale sotto i 7 cm si lascia'; status(doneMsg); hintHold = 8; sraUi(); return 0;
}
// ---- mezzo giro del fusto col giratronchi: i rami di sotto passano di lato e sopra. Quanto pesa è in giro.js, i gesti di chi lo fa in giratronchi.js
// S.gt: { N: numeri, z: dove morde (quota del fusto), ph: 'freno' (inserisce il freno), 'via' (tutto il resto, vedi gtro.ph), solo: tira da solo, dito: leva col dito }
let gtro = null, gfune = null;
// massa del tratto dove si lavora, e della parte che sta sui rami (la chioma)
function sraMassa(z) {
  const s = pzSeg(z + logOff), a = s.z0 - logOff, e = s.z1 - logOff, rho = species[kind].rho, cro = pz.h0 - TREE.crown0; let M = 0, Mc = 0; for (let q = a; q < e; q += 0.1) { const k = rho * Math.PI * sraR(q) ** 2 * 0.1; M += k; if (q < cro) Mc += k; }
  for (const b of pz.rami) if (!b.via && b.z > a && b.z < e) { M += b.m; Mc += b.m; } return [M, Mc];
}
// dove morde il gancio: subito prima della chioma, dalla parte del piede; se il fusto finisce lì, nel posto più libero fra i palchi
function sraPosto(L) {
  const a = sra.zMax - 0.45, z1 = Math.max(...L.map((b) => b.z)) + 0.55; if (z1 <= a) return z1; const V = pz.rami.filter((b) => !b.via).map((b) => b.z); let z = a, m = -1; for (let q = a; q > a - 5; q -= 0.08) { const d = V.reduce((t, w) => Math.min(t, Math.abs(w - q)), 0.5) - 0.03 * (a - q); if (d > m) { m = d; z = q; } } return z;
}
function sraGira() {
  const S = sra; if (!S || moving || S.gt || S.su) return; const G = S.G, L = sraResta(); if (!L.length) return; if (G.restano().filter((b) => !b.stub).length > 6) { doneMsg = 'Prima taglia i rami di fianco e sopra: così il fusto non si gira'; status(doneMsg); hintHold = 3; return; }
  const solo = !!S.riparti; stop(); setGas(0); S.gas = 0; S.riparti = solo; closePanels(); G.tr = null; G.Q = G.zona + G.q; G.zt = G.z;
  const z = sraPosto(L); pzShift(-(z + logOff)); const R = sraR(z), s = pzSeg(z + logOff), [M, Mc] = sraMassa(z), N = new Girata({ rami: pz.rami.filter((b) => b.z > s.z0 - logOff && b.z < s.z1 - logOff), resta: L, M, Mc, R, h0: sraAlto(z), hb: R + 0.035 });
  const pesa = N.massimo() > 0.97 * GT.F, FF = pesa ? GiroFune.serve(N, R) : 0; if (pesa && !gfune) gfune = new GiroFune({ oper, tools, scene, R, alberi: sraAlberi, cy: () => cy, quota: (y) => { cy = LOG.cy = y; }, rotola: sraRotola, fade: (f) => toolCut(f), presa: (k) => { noise(0.03, 'bandpass', 2300 - 500 * k, 2.4, 0.3 + 0.35 * k, 0.011); noise(0.1, 'bandpass', 640 - 120 * k, 5, 0.35 + 0.75 * k, 0.03 + 0.03 * k); thud(0.12 + 0.3 * k); haptics.tick(); }, motore: (on, load) => { winM.to = on; winM.load = load; } });
  const legato = pesa && gfune.scegli(FF); if (pesa && !legato || !operHere() || !oper.live) { toolCut(() => { if (sra === S && pz) { S.gt = { N, z, pesa }; N.fi = N.meta(); sraGirato(true); } }); return; }
  if (!gtro) gtro = new Giratronchi({ oper, tools, scene, R, cy: () => cy, quota: (y) => { cy = LOG.cy = y; }, rotola: sraRotola, colpo: () => { noise(0.05, 'bandpass', 900, 1.4, 0.3, 0.02); thud(0.25); } });
  if (gfune) gfune.x.R = R; gtro.x.R = R; S.gt = { N, z, M, ph: 'freno', solo, fune: pesa ? { F: FF, d: Math.hypot(legato.x, legato.z), tf: FF > 0.8 * 9810, ceppo: !legato.su } : null, dito: null, sotto: N.tutti.concat(N.rami.filter((b) => !N.tutti.includes(b))), fi: 0, y: cy }; sraUi();
}
// alberi e ceppi attorno, nel mondo: a cosa si può legare il verricello
function sraAlberi() { const L = [], add = (t, d, h, su) => { const [x, z] = bosco.at(t.x, t.z); L.push({ x, z, d: d / 100, r: d / 200, h, su }); }; for (const t of bosco.trees) if (t !== pz.t) { if (t.state === 'su' && !t.down) add(t, t.d, 9, true); else if (t.state === 'giu') add(t, t.d, 0.36, false); } for (const c of bosco.old || []) if (!c.rotto) add(c, c.d, c.h, false); return L; }
// il fusto rotola verso chi tira: resta fermo lui (è l'origine di tutto) e scorre il bosco
function sraRotola(d) { sra.G.gx += d; { const S = sra; S.rx = (S.rx || 0) + d; if (Math.abs(S.rx) > 0.02) { S.scia = [S.rx]; S.rx = 0; } } pz.terra.position.x = sra.G.gx; const g = bosco.g.position; bosco.place(g.x + d, g.z, bosco.g.rotation.y); for (const p of pieces) { p.body.x[0] += d; p.group.position.x += d; }
  // l'ombra lunga del fusto sta nel terreno: il terreno scorre, lei resta sotto il fusto
  if (sra.scia) { const m = dust.scorre(sra.scia[0], 0); sra.scia = null; pzScia(m); }
  const o = pz.t.relic && pz.t.relic.userData.ombra; if (o) o.position.add(sraV[0].set(-d, 0, 0).applyQuaternion(o.parent.getWorldQuaternion(sraQ[0]).invert())); }
// quello che sta sotto l'orologio: fusto e rami girati come sono adesso
function sraMostra(forza) {
  const g = sra.gt, N = g.N; if (!forza && Math.abs(N.fi - g.fi) < 0.004 && Math.abs(cy - g.y) < 0.004) return; g.fi = N.fi; g.y = cy; pzGiraV(N.fi); if (N.fi) for (const b of g.sotto) if (b.rott) { const t = b.th; b.th = t - N.fi; sra.G.versi(b); b.th = t; }
  pz.R3.aTerra(sraW.makeRotationZ(N.fi).setPosition(0, cy, 0).multiply(pz.Q).clone(), g.sotto);
}
function sraGiroTick(dt) {
  const S = sra, g = S.gt, N = g.N, A = gtro; g.t = (g.t || 0) + dt; throttle = Math.max(0, throttle - dt * 8); { const n = Math.max(1, Math.ceil(dt * 480 - 0.05)), h = dt / n; for (let i = 0; i < n; i++) { rig.drive(h, throttle, 0); phase += rig.v * h; } } S.G.Fc = 0;
  if (g.ph === 'freno') {
    if (!g.f) { g.f = true; if (!freno.on && !freno.fa) freno.metti(() => { rig.brake = rig.brakeM = true; brakeT = 0; }); } if (!freno.on || freno.fa) return; g.ph = 'via'; barG.updateWorldMatrix(true, false);
    const T = []; for (let q = Math.floor((sra.fine + logOff) / 1.5) * 1.5; q < LOG.end; q += 1.5) T.push({ z0: q, z1: q + 1.5, y0: cy, y1: cy, ra: sraR(q - logOff), rb: sraR(q + 1.5 - logOff) }); A.comincia(N, { M: barG.matrixWorld, tronchi: T, barra: SAW.noseX + SAW.noseR, muro: A.x.R + 0.1, fune: !!g.fune, alza: sraAlza, lento: (x, z) => 1 - 0.42 * clamp2(S.G.ram.h(x - S.G.gx, z - logOff) / 0.2, 0, 1) }); sraUi();
  }
  const ph = A.ph; if (ph === 'cammina') { const y = sraAlto(clamp2(oper.p[1] - logOff, S.fine, S.zMax)); cy += clamp2(y - cy, -0.5 * dt, 0.5 * dt); LOG.cy = cy; } else if (ph !== 'tira' && !N.fi) { cy += clamp2(N.y - cy, -0.5 * dt, 0.5 * dt); LOG.cy = cy; }
  const F = g.fune ? gfune : null, tira = g.solo || gasB.id != null || space; if (F && F.ph) { const s = F.t.ph, p = F.tira; g.out = F.tick(dt, barG.matrixWorld, g.dito ? g.dito.b : null, tira || !F.tf && !!g.dito); g.tools = true; if (s !== F.t.ph || p !== F.tira) sraUi(); if (F.ph === 'finito') { const q = Float64Array.from(F.qg); A.alSega(F.Mg, q); F.chiudi(); g.tools = false; g.out = A.tick(0, null, false); sraUi(); } }
  else { g.out = A.tick(dt, g.dito ? g.dito.b : null, tira); if (A.ph !== ph) { sraUi(); if (A.ph === 'posa') haptics.tick(); } if (F && A.ph === 'pronto' && !F.ph) { if (!F.comincia(N, A.Mg.clone(), Float64Array.from(A.qg))) { N.fi = N.meta(); sraGirato(true); return; } sraUi(); } }
  for (const e of N.ev.splice(0)) {
    if (e.t === 'morde') { noise(0.04, 'bandpass', 1500, 1.8, 0.35, 0.015); haptics.tick(); }
    else if (e.t === 'parte') { noise(0.7, 'bandpass', 1900, 0.6, 0.22, 0.5); noise(0.5, 'lowpass', 180, 0.8, 0.5 * Math.min(1.5, g.M / 900), 0.35); }
    else if (e.t === 'ramo') { e.b.rott = true; crack(0.25 + Math.min(0.7, e.b.r * 22), 1500 - Math.min(700, e.b.r * 24000)); haptics.aBody = Math.max(haptics.aBody, 14); }
    else if (e.t === 'atterra') { thud(Math.min(2.2, 0.5 + e.v * g.M / 700)); noise(0.6, 'lowpass', 200, 0.7, Math.min(1, 0.25 + e.v * 0.6), 0.4); haptics.aBody = 24; }
  }
  // rami e terra che scricchiolano mentre rotola
  g.fr = (g.fr || 0) + Math.abs(N.om) * dt; if (g.fr > 0.09) { g.fr = 0; noise(0.22, 'bandpass', 1500 + 1800 * Math.random(), 0.7, 0.05 + 0.1 * Math.min(1, Math.abs(N.om)), 0.14); }
  sraMostra(); if ((F ? F.tira : A.ph === 'tira') && !g.solo && N.fatto && !g.dito && Math.abs(N.om) < 0.03) { if ((g.fine = (g.fine || 0) + dt) > 0.9) (F || A).basta(); } else g.fine = 0; if (A.ph === 'finito') sraGirato();
}
// girato: i rami di sotto adesso sono a portata; si riprende la motosega e si ricomincia dal primo
function sraGirato(subito = false) {
  const S = sra, g = S.gt, N = g.N, G = S.G; for (const b of g.sotto || []) if (b.rott) N.rotti = (N.rotti || 0) + 1; if (subito) { sraRotola(N.hb * N.fi); cy = LOG.cy = N.hb; } G.ruota(N.fi); pzGira(N.fi); S.giri++; S.gt = null; if (gfune) gfune.chiudi(); if (gtro) subito || g.fune ? gtro.via() : gtro.lascia(pz.terra, G.gx, logOff); pz.R3.aTerra(sraW.makeTranslation(0, cy, 0).multiply(pz.Q).clone(), pz.rami.filter((b) => !b.via && !b.stub));
  const L = sraResta(), z = L.length ? Math.max(...L.map((b) => b.z)) : G.z; G.zona = 0; G.q = G.Q = 0.85; G.tr = null; G.auto = null; G.rov = 0; G.vz = 0; G.z = G.zt = Math.min(S.zMax, z + G.avanti(0) + 0.35); G.M = G.adesso(); S.corpo.piedi = null; S.corpo.z = null; S.camZ = G.z;
  doneMsg = g.pesa ? 'Per un uomo solo \u00E8 troppo: alla leva servirebbero ' + Math.round(N.massimo() / 98.1) * 10 + ' kg. Il fusto si gira col verricello' : 'Fusto girato di ' + Math.round(N.fi * 57.3) + '\u00B0 col giratronchi' + (N.corse ? ' in ' + N.corse + (N.corse === 1 ? ' tirata' : ' tirate') : '') + ': i rami di sotto ora sono a portata'; status(doneMsg); hintHold = 5;
  if (subito) { oper.snap(); thud(1.2); if (S.riparti) { S.riparti = false; S.auto = true; } } else S.su = { t: 0, T: 1.25, M: gtro.Mg.clone() }; sraUi();
}
// sta tirando, col giratronchi o con la fune? E c'è qualcosa da saltare?
const sraTira = () => !!(sra && sra.gt) && (sra.gt.fune && gfune && gfune.ph ? gfune.tira : !!gtro && gtro.ph === 'tira'), sraSalta = () => sra.gt.ph !== 'freno' && (sra.gt.fune && gfune && gfune.ph ? true : gtro.ph === 'cammina');
// leva col dito: si trascina lungo l'arco che fa sullo schermo
function sraLeva(dx, dy) { const g = sra.gt, N = g.N, f = g.dito; if (g.fune) { f.b = clamp2(f.b - dy / 170 * (LV.max - LV.min), LV.min, LV.max); return; } const P = (b) => { const m = presaGT(b, gtro.x.R).mani; return toPx(sraV[0].set((m[0][0] + m[1][0]) / 2, cy + (m[0][1] + m[1][1]) / 2, 0)); }, a = P(N.b), c = P(N.b + 0.05), ux = (c[0] - a[0]) / 0.05, uy = (c[1] - a[1]) / 0.05, l2 = Math.max(60 ** 2, ux * ux + uy * uy); f.b = clamp2(clamp2(f.b + (dx * ux + dy * uy) / l2, N.b - 0.5, N.b + 0.5), N.b1, N.b0); }
function sraUi() {
  if (sra) { const t = $('#stickL').previousElementSibling; if (t.textContent !== 'VISTA') t.textContent = 'VISTA'; }
  { const t = $('#gasB').firstChild, v = sra && sra.gt ? 'TIRA' : 'GAS'; if (t.data !== v) t.data = v; } // col giratronchi, il verricello o il tirfor in mano lo stesso tasto tira
  const on = !!pz && !!pz.S, c = $('#sraC'), g = $('#giraC'), t = $('#temC'); c.hidden = !on || !sra && !sraResta().length; c.querySelector('b').textContent = sra ? 'Fai a pezzi' : 'Srama'; const gt = sra && sra.gt; if (gt) c.hidden = true; g.hidden = !sra || !!gt || !!sra.su || !sraResta().some((b) => sra.G.basso(b)) || sraResta().filter((b) => !sra.G.basso(b)).length > 6; t.hidden = !sra || !sra.auto && !(gt && gt.solo); if (sra) t.querySelector('b').textContent = '\u00D7' + sra.tempo; cut.textContent = label(); cut.classList.toggle('active', !!(sra && sra.auto));
}
$('#sraC button').onclick = () => { closePanels(); sra ? toolCut(sraChiudi) : toolCut(() => sraApri()); };
$('#giraC button').onclick = () => { closePanels(); sraGira(); };
$('#temC button').onclick = () => { if (leg) { leg.tempo = leg.tempo > 1 ? 1 : 3; legUi(); return; } if (sra) { sra.tempo = sra.tempo > 1 ? 1 : 3; sraUi(); } };
const sraTrucioli = (dt, G = sra.G) => {
  const T = G.trucioli, S = new Map(); for (const t of T) { const o = S.get(t.b) || { vol: 0, d: 0 }; o.vol += t.vol; o.d += t.vol * t.d; o.t = t; S.set(t.b, o); } T.length = 0; dust.knotFrac = 0.35;
  for (const o of S.values()) { const { M, x, y, tx, ty } = o.t; sprayExit.set(M.O[0] + M.X[0] * x + M.Y[0] * y, M.O[1] + M.X[1] * x + M.Y[1] * y, M.O[2] + M.X[2] * x + M.Y[2] * y + logOff); sprayDir.set(M.X[0] * tx + M.Y[0] * ty, M.X[1] * tx + M.Y[1] * ty, M.X[2] * tx + M.Y[2] * ty); sprayAx.set(...M.Z); dust.emit(o.vol, o.d / Math.max(o.vol, 1e-12), species[kind].rho * 1.3, sprayExit, sprayDir, rig.v, sprayAx, dt); }
};
function sraFrame(dt, now) {
  const S = sra, G = S.G, giri = S.auto || S.gt && S.gt.solo ? S.tempo : 1; let gas = 0;
  if (S.gt) brakeT = 0; else if (rig.brake) { brakeT += dt; if ((!rig.brakeM || S.auto || S.coda.length) && brakeT > 0.8 && !G.kd && !freno.fa) freno.togli(freeBrake); } else brakeT = 0;
  for (let g = 0; g < giri && sra === S; g++) {
    if (S.gt) { S.t += dt; sraGiroTick(dt); if (sra !== S) return; sraRami(dt); frenoTick(dt); if (giri > 1 && g < giri - 1) sraCorpo(dt); continue; }
    if (S.su) { S.t += dt; if ((S.su.t += dt) >= S.su.T && !S.su.f) { S.su.f = true; freno.togli(() => { freeBrake(); if (S.riparti) { S.riparti = false; S.auto = true; } sraUi(); }); } if (S.su.f && !freno.fa) S.su = null; }
    gas = S.su ? 0 : sraComandi(dt); if (!acceso || rig.brake) gas = 0; throttle += clamp2((gas ? 1 : 0) - throttle, -dt * 8, dt * 8);
    // a orecchio: se il motore scende sotto i 9.500 giri si alleggerisce la mano, e sotto i 5.600 si smette di spingere finché la catena non riprende. Con la barra libera
    // il motore non c'entra: la motosega si sposta anche al minimo
    const n = Math.max(1, Math.ceil(dt * 480 - 0.05)), h = dt / n; for (let i = 0; i < n; i++) { rig.drive(h, throttle, G.Fc + G.ram.Fc); const e = G.tocca || G.Fc0 > 5 ? clamp2((rig.ne - 5600) / 3900, 0, 1) : 1; S.ear = (S.ear ?? 1) + (e - (S.ear ?? 1)) * Math.min(1, h * 14); G.passo(h, rig.v, S.ear); phase += rig.v * h; }
    if (gas || G.Fc > 1) S.t += dt; cy += clamp2(sraAlto(G.z) - cy, -0.9 * dt, 0.6 * dt); LOG.cy = cy; sraRami(dt); sraTrucioli(dt); frenoTick(dt); if (giri > 1 && g < giri - 1) sraCorpo(dt);
  }
  if (sra !== S) return;
  // il mondo scorre perché chi taglia resti vicino all'origine
  if (!S.gt && Math.abs(G.z + logOff) > 1.05) pzShift(-(G.z + logOff));
  const zS = G.z + logOff, R = sraR(G.z), M = G.M, fermo = rig.off || rig.brake; rig.z = zTarget = zS; rig.setR(R); rig.x = M.O[0]; rig.y = M.O[1] - cy; rig.a = M.ang; rig.contact = G.Fc > 1; rig.touch = !!G.tocca; rig.Fc = G.Fc; rig.push = G.spinta; rig.contactBody = false; elapsed = S.t;
  for (const g of logs.children) if (g.userData.seg) g.position.y = cy; pz.crown.position.y = cy; pz.crown.position.z = pz.terra.position.z = logOff; pz.terra.position.x = pz.S.G.gx;
  sraCorpo(dt, true); if (rig.off && rig.ne > 0) rig.ne = Math.max(0, rig.ne - dt * (900 + 3.2 * rig.ne)); moto.gira(phase, clamp2((rig.v / 120 / moto.dls - 0.6) / 1.6, 0, 1));
  dust.step(dt, { log: { cy, r: R, z0: LOG.start, z1: LOG.end, zCut: 9, zc: 0, sl: 0 }, body: oper.solid(), saw: { x: 0, y: -9, z: 0, a: 0, l: 1, box: SAW_BOX } });
  barG.updateWorldMatrix(true, false); fumo.tick(dt, barG.matrixWorld, MOTO[motoId], rig.ne, rig.thEff || 0, smokeOut, [cy, R, false, LOG.start, LOG.end]); updateAudio(dt); trembling(dt);
  { const w = oper.on && oper.wrist ? oper.wrist.R : saw.position; haptics.update(dt, rig.ne, rig.Te || 0, rig.off || S.gt && S.gt.out && !['cammina', 'posaS'].includes(gtro.ph) ? -2 : rig.brake ? -1 : rig.ne < 4200 ? 0 : rig.contact ? 2 : 1, w.x + w.z, w.y, now); if (!rig.contact && !rig.brake) haptics.aBody = Math.min(haptics.aBody, 6); }
  bosco.tick(Math.min(dt, 0.05), chiPassa()); sraDati(dt, gas); sraVista(dt); if (sra) sraSegni(dt); bosco.near(camera.position); camera.updateMatrixWorld(); bosco.guarda(camera); if (window.__blind) return;
  sawShadow(); if (shadowMoved(dt)) renderContactShadow(); camera.updateMatrixWorld(); dust.light(camera, renderer.domElement.height); renderer.render(scene, camera);
}
// rami a terra sotto i piedi: quota della suola, e quanto alzare il piede per passarci sopra
// anche facendo la pianta a pezzi si cammina sui rami rimasti a terra
const ramiTerra = () => pz && pz.S ? { suola: sraSuola, ostacolo: sraAlza } : null;
const sraSuola = (x, z, d) => pz.S.G.ram.suola(x - pz.S.G.gx, z - logOff, d), sraAlza = (x0, z0, x1, z1) => { const g = pz.S.G.gx; return pz.S.G.ram.ostacolo(x0 - g, z0 - logOff, x1 - g, z1 - logOff); };
// motosega e chi la tiene
function sraCorpo(dt) {
  if (sra.gt && sra.gt.out) { // col giratronchi in mano, o mentre ci va: la postura è già scritta istante per istante
    const o = sra.gt.out, A = gtro; drawSaw(o.saw); saw.updateMatrixWorld(true); barG.updateWorldMatrix(true, false); const G1 = o.gaze || sra.gaze || (sra.gaze = { ahead: new THREE.Vector3(), top: new THREE.Vector3(), k: 0, on: 0 }); if (!o.gaze) { G1.ahead.lerp(A.look, G1.on < 0.05 ? 1 : 1 - Math.exp(-dt * 7)); G1.top.copy(G1.ahead); G1.on = Math.min(1, G1.on + dt * 4); }
    oper.on = true; SAWSH.aoMK.value = oper.u.near.value; oper.update(dt, barG, { suola: sraSuola, ostacolo: sraAlza, rigid: true, pose: o.pose, anca: o.anca || 0, hands: o.hands, passi: o.passi, piedi: o.piedi, gaze: G1, wall: A.x.R + 0.1, lato: 1, r: A.x.R, gas: 0, aim: o.aim || null, vert: !!sra.gt.tools, cam: camera.position, look: camera.position }); if (sra.gt.tools) tools.after(null, dt, camera.position); return;
  }
  const S = sra, G = S.G, zS = G.z + logOff, R = sraR(G.z), C = S.corpo; sraMondo(G.M, sraM); sraM.decompose(saw.position, saw.quaternion, saw.scale); if (S.su && S.su.t < S.su.T) { saw.updateMatrixWorld(true); barG.updateWorldMatrix(true, false); drawSaw(lerpM(S.su.M, barG.matrixWorld.clone(), smo(clamp2(S.su.t / S.su.T, 0, 1)), sraK)); } saw.position.x += tremor.x; saw.position.y += tremor.y; saw.position.z += tremor.x * 0.6; saw.updateMatrixWorld(true); barG.updateWorldMatrix(true, false);
  const on = operHere(); if (on !== oper.on) { oper.on = on; oper.snap(); oper.u.fade.value = oper.u.near.value = 0; } SAWSH.aoMK.value = on ? oper.u.near.value : 0; if (!on) { oper.group.visible = tools.axe.visible = false; return; }
  const w = S.w || (S.w = [1, 0, 0, 0]), m = [0, 0, 0, 0], ix = (n, r) => n === 1 && r ? 3 : n; let g0 = 0, g1 = 0, kg = 0; if (G.tr) { const k = G.tr.k * G.tr.k * (3 - 2 * G.tr.k); m[ix(G.tr.da, G.tr.r0)] += 1 - k; m[ix(G.tr.a, G.tr.r1)] += k; g0 = sraGiro(G.tr.da, G.tr.q0); g1 = sraGiro(G.tr.a, G.tr.q1); if (Math.abs(G.tr.da - G.tr.a) > 1) kg = k; else g0 += (g1 - g0) * k; } else { m[ix(G.zona, G.rov)] = 1; g0 = sraGiro(G.zona, G.q); } for (let i = 0; i < 4; i++) w[i] = m[i];
  // motosega rovesciata: le mani cambiano presa mentre gira; se la sinistra serve al freno torna al suo posto
  C.kr = m[3]; C.kl = freno.fa ? Math.max(0, (C.kl || 0) - dt / 0.22) : C.kr > (C.kl || 0) ? Math.min(C.kr, (C.kl || 0) + dt / 0.2) : C.kr; { const r = G.tr ? G.tr.r1 || G.tr.r0 : G.zona === 1 && G.rov; C.kp = clamp2((C.kp || 0) + (r ? 1 : -1) * dt / 0.45, 0, 1); }
  // chi taglia sa dove sta andando: il corpo si prepara un po' prima delle mani
  { const a = clamp2(G.Q, 0, 2.999), v = kg ? 0 : clamp2(sraGiro(Math.floor(a), a % 1) - g0, -0.45, 0.45); S.gb = (S.gb || 0) + (v - (S.gb || 0)) * (1 - Math.exp(-dt / 0.12)); g0 = clamp2(g0 + S.gb, 0, 3.6); }
  // piedi piantati finché si lavora allo stesso posto; poi un passo per piede, dritti dove serviranno; se c'è da andare lontano cammina
  const dove = Math.abs(G.zt - G.z) > 0.12 ? G.zt : G.z, dz = C.z == null ? 0 : dove - C.z; if (Math.abs(dz) > 0.95 || !C.piedi && Math.abs(G.zt - G.z) > 0.4) { C.piedi = null; C.z = G.z; } else if (!C.piedi || Math.abs(dz) > 0.42) { C.z = dove + 0.12 * Math.sign(dz); C.piedi = C.posto(C.z, R); }
  const P = C.piedi, piedi = P && { L: { ...P.L, z: P.L.z + logOff }, R: { ...P.R, z: P.R.z + logOff } };
  oper.update(dt, barG, { suola: sraSuola, ostacolo: sraAlza, freno: freno.fa ? freno.mano : null, hands: C.mani(barG.matrixWorld, C.kr, C.kl, G.tr ? G.tr.r1 ? G.tr.q1 : G.tr.q0 : G.q), segue: true, pose: C.posa(barG.matrixWorld, w, R, cy, zS, C.piedi ? C.z + logOff : zS, G, g0, g1, kg), piedi, fianco: -(R + 0.075), wall: R + 0.13, lato: 1, r: R, gas: rig.thEff || 0, cam: camera.position, look: camera.position });
}
// numeri e consigli
function sraDati(dt, gas) {
  const S = sra, G = S.G; hudT += dt; if (hudT > 0.1) { hudT = 0; const L = sraResta().length, p = S.tot ? 1 - L / S.tot : 1; $('#bar').value = p; $('#pct').textContent = S.tot - L + '/' + S.tot + ' rami'; $('#depth').textContent = Math.round(rig.ne / 100) * 100 + ' giri'; $('#rate').textContent = decimal(rig.v); $('#time').textContent = decimal(S.t); if (cut.textContent !== label()) sraUi(); }
  S.detto -= dt; const zn = G.tr ? G.tr.a : G.zona;
  if (S.gt) { sraDatiG(dt); return; }
  if (viewSay) { status(viewSay[0], viewSay[2]); if ((viewSay[1] -= dt) <= 0) viewSay = null; }
  else if (S.su) status(S.su.f ? 'Toglie il freno della catena' : 'Riprende la motosega');
  else if (!acceso) status('Motore spento: tocca Accendi');
  else if (rig.brake) status('Freno della catena inserito: lo toglie e riparte');
  else if (S.dito && G.tocca && G.tocca.fermo && G.spinta > 30) status('La barra preme su un ramo a catena ferma: dai gas');
  else if (S.dito && G.urto && G.urtato) status('Un ramo ferma il corpo della motosega: tira indietro e taglialo');
  else if (S.detto > 0 && S.ultimo) { const b = S.ultimo; status(b.stub ? 'Moncone secco tagliato' : 'Ramo da ' + decimal(200 * b.r) + ' cm, ' + decimal(b.m) + ' kg \u00B7 ne restano ' + sraResta().length); }
  else if (rig.contact && rig.bog) status('Motore sotto sforzo: spingi meno');
  else if (hintHold > 0) hintHold -= dt;
  hintTick(dt, rig.contact);
}
// mentre gira il fusto: che cosa fa, quanto tira, quanto manca
function sraDatiG(dt) {
  const S = sra, g = S.gt, N = g.N, ph = g.ph === 'freno' ? 'freno' : gtro.ph, gr = Math.round(N.fi * 57.3), kg = Math.round(N.kg / 5) * 5; g.kg = (g.kg || 0) + (N.kg - (g.kg || 0)) * Math.min(1, dt * 6); if (ph === 'tira') { $('#pct').textContent = Math.round(100 * Math.min(1, N.fi / N.serve[0])) + '%'; $('#bar').value = Math.min(1, N.fi / N.serve[0]); $('#depth').textContent = Math.round(g.kg) + ' kg'; }
  if (viewSay) { status(viewSay[0], viewSay[2]); if ((viewSay[1] -= dt) <= 0) viewSay = null; return; }
  if (g.fune && ph !== 'freno' && ph !== 'cammina' && ph !== 'posaS' && ph !== 'alSega') { const F = gfune, t = F.t.ph, ch = g.fune.tf ? 'tirfor' : 'verricello', T = Math.round(F.f ? F.f.T / 98.1 : 0) * 10, d = decimal(g.fune.d); $('#depth').textContent = T + ' kg'; $('#pct').textContent = Math.round(100 * Math.min(1, N.fi / N.serve[0])) + '%'; $('#bar').value = Math.min(1, N.fi / N.serve[0]);
    if (!F.tira) status(t === 'torna1' ? 'Fatto: torna alla motosega' : t === 'vaPianta' || t === 'lega' ? 'Avvolge la fune tre o quattro volte attorno al fusto' : 'Porta il ' + ch + ' a un ' + (g.fune.ceppo ? 'ceppo' : 'albero') + ' a ' + d + ' m e lo monta'); else if (N.fatto) status('Girato di ' + gr + '\u00B0: tutti i rami rimasti sono a portata'); else if (F.f.recupera) status('Il fusto \u00E8 andato avanti da solo: apre le ganasce e riprende a mano la fune lenta'); else if (F.tf ? g.dito || g.solo || gasB.id != null : g.dito || g.solo || gasB.id != null || space) status('Fune a ' + T + ' kg' + (F.tf ? ', ' + Math.round(N.kg) + ' alla leva' : '') + ' \u00B7 fusto girato di ' + gr + '\u00B0 su ' + Math.round(N.serve[0] * 57.3)); else status(F.tf ? 'Trascina su e gi\u00F9: muovi la leva del tirfor, il fusto rotola verso di lui' : 'Tieni premuto: il verricello tira e il fusto rotola verso di lui'); return; }
  const ora = { freno: g.fune ? 'Troppo pesante per un uomo: alla leva servirebbero ' + Math.round(N.massimo() / 98.1) * 10 + ' kg. Lo gira col ' + (g.fune.tf ? 'tirfor' : 'verricello') : 'Restano ' + N.tutti.length + ' rami sotto il fusto: mette il freno e va a prendere il giratronchi', cammina: g.fune ? 'Torna indietro: il fusto pesa ' + Math.round(g.M / 50) * 50 + ' kg, serve la fune' : 'Torna indietro a prendere il giratronchi', alSega: 'Riprende la motosega', posaS: 'Posa la motosega in disparte, col freno inserito', prende: 'Prende il giratronchi', aggancia: 'Il gancio morde la corteccia dalla parte lontana', posa: 'Fatto: i rami di sotto sono a portata', riprende: 'Riprende la motosega' }[ph];
  if (ora) status(ora); else if (N.duro > 0.5) status('Non si muove: tira con tutto il peso, ' + Math.round(N.kg) + ' kg, ma non basta'); else if (N.fatto) status('Girato di ' + gr + '\u00B0: tutti i rami rimasti sono a portata' + (g.dito ? ' \u00B7 lascia la leva' : '')); else if (N.preso) status('Tira ' + (kg ? kg + ' kg' : 'piano') + ' \u00B7 fusto girato di ' + gr + '\u00B0 su ' + Math.round(N.serve[0] * 57.3)); else if (g.solo) status('Riporta su la leva: il gancio striscia e riprende pi\u00F9 in l\u00E0');
  else status(N.b < N.b1 + 0.12 ? 'Riporta la leva verso il fusto: il gancio striscia e riprende pi\u00F9 in l\u00E0' : 'Trascina la leva verso di lui, a sinistra e in gi\u00F9: il fusto gira');
}
// vista mentre lavora con la fune: lo segue quando cammina; mentre tira, da dietro di lui verso il fusto che gli rotola incontro
function sraVistaF(F, port) {
  const w = F.w, P = oper.p, q = F.t.ph; if (q === 'vaPianta' || q === 'lega') return [-(F.x.R + 0.5), 0.75, 0.05, port ? 0.35 : 0.2, 0.16, port ? 2.9 : 3.3]; if (q !== 'tira' && q !== 'monta' && q !== 'prende') { const y = P[3] / 57.3, a = -w.Cf.x, b = -w.Cf.z; return [P[0] + 0.5 * a, port ? 0.85 : 0.95, P[1] + 0.5 * b, Math.atan2(-a + 0.9 * Math.abs(b) + 0.35, 1.1), 0.2, port ? 2.9 : 3.3]; }
  const l = w.lato || 1; return [w.Cp.x + 1.5 * w.Cf.x, port ? 0.8 : 0.85, w.Cp.z + 1.5 * w.Cf.z, Math.atan2(-w.Cf.x - 0.3 * w.Cs.x, -w.Cf.z - 0.3 * w.Cs.z), port ? 0.24 : 0.2, port ? 4.3 : 4.6];
}
// vista: di tre quarti e dall'alto, dalla parte lontana: si vedono la barra, l'attacco del ramo e i trucioli su tutti e tre i lati del fusto (provate dodici immagini); da dietro la
// spalla; da sopra; da vicino. Resta ferma: la gira solo chi guarda
const SRAV = [[0.8, 0.8, 2.05], [0.15, 0.85, 2.3], [0.1, 1.28, 2.4], [0.05, 0.72, 1.25]];
function sraVista(dt) {
  const S = sra, C = S.cam, port = camera.aspect < 1, V = SRAV[C.v], g = C.g || (C.g = V.slice()), k = 1 - Math.exp(-dt * 6); for (let i = 0; i < 3; i++) g[i] += (V[i] - g[i]) * k; const zG = S.G.z; S.camZ += (zG - S.camZ) * (1 - Math.exp(-dt * 3.2)); if (Math.abs(zG - S.camZ) > 1.5) S.camZ = zG;
  // joystick VISTA: di lato gira attorno a chi srama, in su sale
  { const L = sticks.stickL; if (L.id != null) { C.y += L.x * Math.abs(L.x) * 2.1 * dt; C.p = clamp2(C.p + L.y * Math.abs(L.y) * 1.5 * dt, -0.95, 0.6); } }
  // mentre gira il fusto: dalla parte del piede, si vede chi tira e il fusto di testa
  const A = S.gt && S.gt.out ? gtro : null, w = S.vw = clamp2((S.vw || 0) + (A ? 1 : -1) * dt / 0.9, 0, 1), kw = smo(w), vg = S.vg || (S.vg = [0, 0, 0, 0.2, 0.2, 4]); if (A) { const F = S.gt.fune && gfune.ph ? gfune : null, va = !F && A.ph === 'cammina', R = A.x.R, T = F ? sraVistaF(F, port) : va ? [oper.p[0] * 0.8, port ? 0.8 : 0.92, oper.p[1], 0.12, 0.2, port ? 2.9 : 3.3] : [-(R + (port ? 0.5 : 0.62)), port ? 0.72 : 0.86, 0.1, port ? 0.12 : -0.05, 0.12, port ? 2.75 : 3.3], q = w < 0.02 ? 1 : 1 - Math.exp(-dt * 2.6); for (let i = 0; i < 6; i++) vg[i] += (T[i] - vg[i]) * (va && i === 2 && w > 0.02 ? 1 - Math.exp(-dt * 5) : q); }
  const m1 = (a, b) => a + (b - a) * kw, y = m1(g[0], vg[3]) + C.y, p = clamp2(m1(g[1], vg[4]) + C.p, 0.04, 1.45), d = m1(g[2] * (port ? 1.12 : 1) + 1.6 * Math.max(0, sraR(S.camZ) - 0.2), vg[5]) * C.z, c = sraV[0].set(m1(C.v ? port ? -0.06 : -0.1 : -0.2, vg[0]), m1(cy + (port ? 0.16 : 0.12), vg[1]), m1(S.camZ + logOff - (C.v === 3 ? 0.12 : 0.24), vg[2])); camera.position.set(c.x + d * Math.cos(p) * Math.sin(y), Math.max(0.2, c.y + d * Math.sin(p)), c.z + d * Math.cos(p) * Math.cos(y)); camera.lookAt(c);
  if (camFix) { camera.position.fromArray(camFix, 0); camera.lookAt(camFix[3], camFix[4], camFix[5]); } camera.updateMatrixWorld(); bosco.unblock(camera.position, c);
  // finestra fra le foglie, attorno alla barra
  { const q = sraSega(0.2, 0), M = S.G.M, w = sraV[0].set(M.O[0] + M.X[0] * 0.2, M.O[1] + M.X[1] * 0.2, M.O[2] + M.X[2] * 0.2 + logOff), D = -w.applyMatrix4(camera.matrixWorldInverse).z, pr = renderer.getPixelRatio(); if (S.gt || S.su || D < 0.4) BUCO.value.w = 0; else BUCO.value.set(q[0] * pr, (vh() - q[1]) * pr, 0.46 * vh() * pr / (2 * Math.tan(camera.fov * Math.PI / 360) * D), D - 0.22); }
  const lv = sraTira() && !S.gt.solo && !S.gt.dito, on = lv || !S.gt && !S.su && !S.auto && !S.dito && !S.coda.length && !moving && S.G.vivi > 0, el = $('#fing'); if (el.hidden === on) el.hidden = !on; $('#fingT').hidden = true; if (on) { const M = S.G.M, o = lv && S.gt.fune ? toPx(sraV[1].copy(oper.wrist.L).lerp(oper.wrist.R, 0.5)) : lv ? (([a, b]) => toPx(sraV[1].set((a[0] + b[0]) / 2, cy + (a[1] + b[1]) / 2, 0)))(presaGT(S.gt.N.b, gtro.x.R).mani) : sraSega(-0.2, 0.07), t = `translate(${clamp2(o[0], 30, vw() - 30).toFixed(0)}px,${clamp2(o[1], 90, vh() - 40).toFixed(0)}px)`; if (el.dataset.t !== t) { el.dataset.t = t; el.style.transform = t; } }
}
// ---------------------------------------------------------------- legna da spaccare (legna.js: scena e gesti; spacco.js: numeri)
// Comandi: l'accetta si trascina col dito (in su la alza, di lato sposta dove batte, giù di scatto è il colpo), il tondo si gira trascinandolo, il resto dello schermo
// gira la visuale. COLPO: tenuto premuto alza, lasciato colpisce. leg: { cam, dita, alza, leva, ... }
const LEGK = 1.2; // l'obiettivo quando si spacca
let legna = null, leg = null, legB = null; const legV = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()), LEGV = [[0.96, 0.24, 1.72, -0.34, 0.80], [-0.86, 0.56, 1.62, -0.24, 0.76], [0.9, 1.12, 1.15, -0.06, 0.70], [1.08, 0.36, 0.92, -0.03, 0.62]];
function legCeppo(r, h, s = 1) {
  // un ceppo vero non è un cilindro: gobbe, piede che si allarga verso le radici, orlo di sopra smussato dai colpi
  const G = new THREE.Group(), g = new THREE.Group(), m = shaded(poleMat(barkMat[kind])), gobbe = (a) => 1 + 0.040 * Math.cos(2 * a + s) + 0.030 * Math.cos(3 * a + 2.3 * s) + 0.016 * Math.cos(5 * a + 4.1 * s), S = sideGeometry(kind, r, 0, h, 0, 0), C = capGeometry(kind, r, h, 1, 0, false), orlo = (a) => 0.006 + 0.010 * Math.max(0, Math.sin(3 * a + s) * Math.sin(7 * a + 2 * s));
  m.normalScale.copy(barkMat[kind].normalScale); m.color.copy(barkMat[kind].color);
  for (const q of [S, C]) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x), k = gobbe(a) * (1 + 0.16 * Math.max(0, 0.5 + 0.5 * Math.cos(4 * a + s)) * Math.exp(-z / 0.07)); let e = 0; if (q === S && z > h - 0.02) e = orlo(a) * ((z - h + 0.02) / 0.02) ** 2; else if (q === C && Math.hypot(x, y) > 0.5 * r) e = orlo(a); p.setXYZ(i, x * k * (1 - e / r), y * k * (1 - e / r), z); } q.computeVertexNormals(); }
  seam(S, S.userData.N, S.attributes.position.count / (S.userData.N + 1)); g.rotation.x = -Math.PI / 2; g.add(new THREE.Mesh(S, m), new THREE.Mesh(C, faceMaterial(kind, r))); G.add(g); return G;
}
// quote del legno: per un tronco z lungo l'asse, per una pianta abbattuta h dal piede, com'era in piedi. Così corteccia, nodi e anelli dei tondi sono quelli veri
const legR = (z) => pz ? trunkR(clamp2(z, 0, TREE.H)) : rad, legGiro = (t) => ((t % 6.283185307) + 6.283185307) % 6.283185307;
// oltre il tratto disegnato il fusto si ripete a specchio, coi suoi nodi
function legNodi(a, b) { const C = logShape, out = []; for (const n of C.nodi) for (let k = 0; k < 8; k++) { const d = n.z - C.z0, z = C.z0 + (k % 2 ? (k + 1) * C.L - d : k * C.L + d); if (z > b) break; if (z > a) out.push({ ...n, z }); } return out; }
const legTes = new Map();
function legTestata(z) {
  const k = logShape.id + ':' + z.toFixed(4) + 'l'; let m = legTes.get(k); if (m) return m; const r = legR(z) + z * 1e-7; m = faceMaterial(kind, r, null, 0.22); faceCache.delete(kind + ':' + r + ':f'); legTes.set(k, m);
  const U = m.userData.U; U.sem.value = Math.abs(z * 7.31 + 0.13) % 1; U.shp.value.set(0, 0, 0, 1); U.shA.value = 0; let c = logShape.ctr.get(k); if (!c) logShape.ctr.set(k, c = contorno(logShape, () => z, knotBump)); metti(U, c); U.sezR.value.set(...logShape.sez); return m;
}
const legKg = (p) => { const r = p.r || rad; return Math.PI * r * r * (p.z1 - p.z0) * species[kind].rho; };
// pezzi già tagliati che stanno sul ceppo e che un uomo alza da solo; quello del piede, col bordo della tacca, no
const legTagliati = () => sra || LOG.vertical || leg || sceneName === 'legna' ? [] : pieces.filter((p) => p.off != null && !p.piede && p.z1 - p.z0 > 0.17 && p.z1 - p.z0 < 0.56 && (p.r || rad) < 0.27 && legKg(p) < 70);
function legApri(usa = null) {
  if (!legna) legna = new Legna({ oper, tools, scene, mobile, specie: () => species[kind], kind: () => kind, raggio: legR, seme: () => logShape.seme, nodi: legNodi, forma: (th, z) => forma(logShape, th, z), fibra: (z) => Math.atan((logShape.giro || 0) * legR(z)),
    R: (th, z) => { const t = legGiro(th); return legR(z) * radiusAt(t, z) + plates(kind, t, z) + spessoreMuschio(logShape, t, z); }, uv: (th, z) => [barkU(th, z), barkV(kind, z)], corteccia: () => barkMat[kind], testata: legTestata, spaccatoU: (z) => { const U = woodFaceU(kind, legR(z)); U.sezR.value.set(...logShape.sez); return U; }, shaded,
    ceppo: legCeppo, colore: () => woodColor(kind), coloreC: () => dust.barkCol, suono: legSuono, tocco: (ms) => haptics.colpo(ms), esito: legEsito, dopo: (l) => l.avanti(), pronta: () => legUi() });
  leg = { cam: { v: legB ? legB.v : 0, y: 0, p: 0, z: 1 }, dita: new Map(), alza: 0, leva: null, t: 0, tasto: null, detto: 0, tempo: legB ? legB.tempo : 1, da: null }; stop(); setGas(0); closePanels();
  // si nasconde quello che c'era: tronco, appoggi, pezzi, motosega. Dal bosco si passa nella radura
  const via = [logs, fallG, saw, sawbuck, sleepers, ...pieces.map((p) => p.group), ...zeppe.map((z) => z.o)]; if (pz) via.push(pz.crown, pz.terra, bosco.root, dust.pile.mesh, dust.rest, ...pz.patches); const D = leg.da = { via: via.filter((o) => o && o.visible), usa, giro: sky.rotation.y - 2.35, fell: maskU.fell.value.clone(), torna: !!usa }; for (const o of D.via) o.visible = false; if (pz) { sky.geometry = skyFar; sky.renderOrder = -5; turnSky(0); maskU.fell.value.set(0, 0, 0, 0); }
  legna.apri(usa ? { tagli: usa.map((p) => pz ? { z0: pz.h0 - p.z1 + p.off, L: p.z1 - p.z0 } : { z0: p.z0 - p.off, L: p.z1 - p.z0 }) } : { z0: LOG.start - logOff, z1: LOG.end - logOff }); { const q = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x35e06a, transparent: true, opacity: 0.92, side: THREE.DoubleSide, toneMapped: false, depthWrite: false })); q.renderOrder = 4; q.frustumCulled = false; legna.g.add(q); leg.riga = q; }
  document.body.classList.add('leg'); legUi(); legCalda(); csAge = 9; oper.snap(); fumo.via(); hintHold = 0; doneMsg = ''; SAWSH.terraK.value = 1;
}
// il materiale delle facce spaccate si vede solo al primo colpo andato a segno: programma e immagine si preparano prima, se no proprio lì il telefono si ferma
function legCalda() {
  const m = legna.tondi[0] && legna.tondi[0].tondo.mat; if (!m || legCalda.fatto) return; legCalda.fatto = true; const g = new THREE.BufferGeometry(), f = (n, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(new Array(3 * k).fill(0), k)); f('position', 3); f('normal', 3); f('uv', 2); f('fu', 2); f('tt', 1); const q = new THREE.Mesh(g, m);
  renderer.compileAsync(q, camera, scene).catch(() => {}); const t = m.userData.U.fibT.value; let n = 0; const via = () => { if (t.image && t.image.width) renderer.initTexture(t); else if (n++ < 40) setTimeout(via, 250); }; via();
}
// si torna dov'era: i pezzi spaccati non ci sono più
function legVia() {
  if (!leg) return; const D = leg.da; SAWSH.terraK.value = SAWSH.legC.value.z = 0; legB = { v: leg.cam.v, tempo: leg.tempo }; leg.riga.geometry.dispose(); leg.riga.material.dispose(); leg.riga.removeFromParent(); const fatti = legna.tondi.filter((l) => l !== legna.su && !legna.attesa.includes(l)).map((l) => l.tondo.i); leg = null; legna.chiudi(); for (const q of legTes.values()) q.dispose(); legTes.clear(); for (const o of D.via) o.visible = true; saw.visible = true;
  if (pz) { sky.geometry = skyNear; sky.renderOrder = 9; turnSky(D.giro); maskU.fell.value.copy(D.fell); } if (D.usa) for (const i of fatti) { const p = D.usa[i], k = pieces.indexOf(p); if (k >= 0) { pieces.splice(k, 1); freeGeo(p.group); scene.remove(p.group); } }
  document.body.classList.remove('leg'); oper.snap(); $('#gasB').firstChild.data = 'GAS'; $('#gasB i').textContent = 'tieni premuto'; $('#gasB').classList.remove('spento'); $('#stickL').previousElementSibling.textContent = 'MUOVI \u00B7 GAS'; for (const k of ['misC', 'temC', 'legC']) $('#' + k).hidden = true; csAge = 9; hintHold = 0; doneMsg = ''; cut.textContent = label();
}
// tasto LEGNA: compare quando ci sono tondi già tagliati; da lì si torna al tronco
$('#legC button').onclick = () => { if (leg) { if (leg.da.torna) toolCut(() => leg && legVia()); return; } const L = legTagliati(); if (!L.length || auto || moving || trav || avv && avv.on) return; closePanels(); toolCut(() => { if (!leg && !sra) legApri(L.slice(-9)); }); };
let legCt = 0, legDetto = false; function legChip(dt) { if ((legCt += dt) < 0.4) return; legCt = 0; const n = auto || arm.on || trav ? 0 : legTagliati().length, c = $('#legC'); if (c.hidden === n > 0) c.hidden = !(n > 0); if (n) { const b = c.querySelector('b'), t = 'Spacca ' + Math.min(9, n); if (b.textContent !== t) b.textContent = t; if (!legDetto && n > 1 && hintHold <= 0 && !rig.contact) { legDetto = true; doneMsg = 'I tondi tagliati si possono spaccare con l\u2019accetta: tasto LEGNA'; status(doneMsg); hintHold = 4; } } }
function legSuono(k, v = 1) {
  if (!audible || !actx) return; const r = () => 0.85 + 0.3 * Math.random();
  if (k === 'spacca') { noise(0.05, 'bandpass', 1150 * r(), 1.6, 1.1 * v, 0.022); crack(0.9 * v, 1700); noise(0.12, 'bandpass', 560 * r(), 3, 0.8 * v, 0.05, 0.012); thud(0.5 * v); }
  else if (k === 'pianta') { noise(0.05, 'bandpass', 820 * r(), 2.6, 1.1 * v, 0.03); noise(0.09, 'bandpass', 330 * r(), 4, 0.7 * v, 0.05); thud(0.6 * v); }
  else if (k === 'ceppo') { noise(0.06, 'bandpass', 420 * r(), 4, 0.7 * v, 0.04); thud(0.45 * v); }
  else if (k === 'scivola') { noise(0.06, 'bandpass', 2300 * r(), 1.3, 0.5, 0.03); noise(0.08, 'bandpass', 520, 3, 0.4, 0.04, 0.05); }
  else if (k === 'scricchia') noise(0.10, 'bandpass', 1250 * r(), 7, 0.28 * v, 0.05); else if (k === 'esce') { noise(0.05, 'bandpass', 950 * r(), 2, 0.4 * v, 0.03); noise(0.05, 'bandpass', 2600, 2, 0.12 * v, 0.02); }
  else if (k === 'posa') { noise(0.06, 'bandpass', 380 * r(), 3, 0.55 * v, 0.04); thud(0.4 * v); } else if (k === 'terra') { noise(0.12, 'lowpass', 230, 0.8, 0.6 * v, 0.07); noise(0.05, 'bandpass', 640 * r(), 4, 0.25 * v, 0.03); thud(0.35 * v); }
  else if (k === 'legno') noise(0.05, 'bandpass', 900 * r(), 6, 0.6 * v, 0.022); else if (k === 'sibilo') noise(0.3, 'bandpass', 380 + 120 * v, 0.9, 0.10 * v, 0.12, 0.10);
}
const legNum = (n, a, b) => n + ' ' + (n === 1 ? a : b);
function legEsito(r, L) {
  const kg = decimal(L.kg), v = decimal(r.v); leg.v = r.v; if (r.esito === 'spaccato') doneMsg = r.pezzi.every((p) => p.A < TAGLIE[L.taglia].A) ? 'Spaccato: ' + legNum(L.fatti.length, 'pezzo pronto', 'pezzi pronti') + ', ' + kg + ' kg' : 'Spaccato con un colpo da ' + v + ' m/s'; else if (r.esito === 'incastrata') doneMsg = 'Accetta incastrata' + (r.crepa.nodi > 0.12 * r.crepa.chiaro ? ' nel nodo' : '') + ': trascinala in su e in gi\u00F9 per liberarla'; else if (r.esito === 'crepa') doneMsg = 'Si \u00E8 aperta una crepa: ribatti nello stesso punto'; else doneMsg = 'Colpo sull\u2019orlo: il filo \u00E8 scivolato via';
  status(doneMsg); hintHold = r.esito === 'spaccato' ? 1.6 : 3; leg.alza = 0; if (leg.dito && leg.dito.tipo === 'accetta') leg.dito.fatto = true; legUi();
}
function legUi() {
  if (!leg) return; const g = $('#gasB'), L = legna, fermo = L.ph === 'mira', lib = L.ph === 'dentro' && L.presa; g.firstChild.data = lib ? 'LIBERA' : 'COLPO'; $('#gasB i').textContent = lib ? 'tocca pi\u00F9 volte' : 'tieni, poi lascia'; g.classList.toggle('spento', !fermo && !lib); $('#stickL').previousElementSibling.textContent = 'VISTA'; const m = $('#misC'), t = $('#temC'); m.hidden = t.hidden = false; $('#legC').hidden = !leg.da.torna; $('#legC b').textContent = 'Torna'; m.querySelector('b').textContent = TAGLIE[L.taglia].nome; t.querySelector('b').textContent = '\u00D7' + leg.tempo; if (cut.textContent !== label()) cut.textContent = label();
  $('#pct').textContent = legNum(L.fatti.length, 'pezzo', 'pezzi'); $('#depth').textContent = Math.round(L.kg) + ' kg'; $('#rate').textContent = leg.v ? decimal(leg.v) : '0,0'; $('#bar').value = L.tondi && L.tondi.length ? 1 - (L.attesa.length + (L.su ? L.su.pz.A / L.tondi[0].pz.A : 0)) / L.tondi.length : 0;
}
const legLabel = () => ['affonda', 'pianta', 'va', 'porta', 'riprende'].includes(legna.ph) ? 'Salta' : legna.ph === 'finito' ? leg.da.torna ? 'Torna al tronco' : 'Altri tondi' : leg.auto ? 'Ferma' : 'Spacca da solo';
function legCut() { const L = legna; if (L.ph === 'finito') { toolCut(() => leg && (leg.da.torna ? legVia() : reset())); return; } if (['affonda', 'pianta', 'va', 'porta', 'riprende'].includes(L.ph) && !leg.auto) { L.salta(); legUi(); return; } leg.auto = !leg.auto; leg.alza = 0; legUi(); }
$('#misC button').onclick = () => { if (!leg) return; closePanels(); legna.taglia = (legna.taglia + 1) % TAGLIE.length; doneMsg = 'Pezzi ' + TAGLIE[legna.taglia].nome + ': si spacca finch\u00E9 la sezione \u00E8 sotto ' + Math.round(TAGLIE[legna.taglia].A * 1e4) + ' cm\u00B2'; status(doneMsg); hintHold = 2.5; legUi(); };
// colpo col tasto: tenuto alza, lasciato colpisce; se l'accetta è incastrata ogni tocco è una spinta sul manico
function legTasto(giu, id) {
  const L = legna; if (giu) { leg.auto = false; if (L.ph === 'dentro' && L.presa) { leg.spinta = (leg.spinta || 0) > 0 ? -1 : 1; leg.spT = 0.22; haptics.tick(); return true; } if (L.ph !== 'mira') return false; leg.tasto = id; haptics.tick(); return true; }
  if (leg.tasto !== id) return true; leg.tasto = null; if (L.ph === 'mira') { if (L.r1 > 0.3) L.colpisci(5.5 + 4.4 * L.r1); leg.alza = 0; } legUi(); return true;
}
// ---- dita sullo schermo
const legDue = () => { const [a, b] = [...leg.dita.values()]; return a && b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) } : null; };
const legM = (h) => { const e = legna.T.elements; return toPx(legV[0].set(e[12] + e[0] * h, e[13] + e[1] * h, e[14] + e[2] * h)); };
// distanza (px) dal tondo sul ceppo: 0 se il dito ci sta sopra
function legTondo(x, y) { const L = legna; if (!L.su) return 1e9; const a = toPx(legV[1].set(0, L.top, 0)), b = toPx(legV[2].set(0, CEPPO.h, 0)); return Math.max(0, segPx(x, y, a, b) - legRpx()); }
function legRpx() { const L = legna; if (!L.su) return 60; const a = toPx(legV[1].set(0, L.top, 0)), q = toPx(legV[3].set(0, L.top, 0).addScaledVector(legV[4].setFromMatrixColumn(camera.matrixWorld, 0), Math.sqrt(L.su.pz.A / Math.PI) * 1.05)); return Math.max(24, Math.hypot(q[0] - a[0], q[1] - a[1])); }
function legGiu(e) {
  closePanels(); const S = leg, L = legna, id = e.pointerId, x = e.clientX, y = e.clientY; S.dita.set(id, { x, y }); if (S.dita.size > 1) { S.due = legDue(); S.dito = null; if (S.tasto == null) S.alza = 0; S.leva = null; return; }
  const da = segPx(x, y, legM(0), legM(0.8)), h = legM(0.8), dt = legTondo(x, y), lib = L.ph === 'dentro' && L.presa; let tipo = 'vista'; if (e.button !== 2 && (L.ph === 'mira' || lib)) { if (da < 30 && !(dt === 0 && da > 16)) tipo = 'accetta'; else if (dt < 14 && !lib) tipo = 'tondo'; else if (Math.hypot(x - h[0], y - h[1]) < 46 || da < 44) tipo = 'accetta'; }
  if (S.auto && tipo !== 'vista') { S.auto = false; legUi(); } S.dito = { id, tipo, x, y, x0: x, y0: y, r0: L.r1, m0: [...L.mira], g0: L.su ? L.su.giro : 0, R: legRpx(), vy: 0, t: performance.now() }; if (tipo !== 'vista') haptics.tick();
}
// velocità dell'accetta (m/s) da quella del dito (px/ms)
const legV0 = (v) => 5.5 + 4.9 * clamp2((v - 0.4) / 1.8, 0, 1);
function legMuovi(e) {
  const S = leg, p = S.dita.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; const C = S.cam, L = legna, f = S.dito;
  if (S.dita.size === 2 && S.due) { const n = legDue(); C.z = clamp2(C.z * S.due.d / n.d, 0.45, 2.2); C.y -= (n.x - S.due.x) * 0.008; C.p = clamp2(C.p + (n.y - S.due.y) * 0.006, -0.9, 0.9); S.due = n; return; } if (!f || f.id !== e.pointerId) return;
  const t = performance.now(), h = Math.max(4, t - f.t); f.t = t; f.vy += (dy / h - f.vy) * Math.min(1, h / 28);
  if (f.tipo === 'vista') { C.y -= dx * 0.008; C.p = clamp2(C.p + dy * 0.006, -0.9, 0.9); return; }
  if (f.tipo === 'tondo') { if (L.su && L.ph === 'mira') { L.su.giro = f.g0 + (p.x - f.x0) / f.R; L.metti(L.su, L.su.giro); } return; }
  if (L.ph === 'dentro' && L.presa) { S.leva = clamp2(-(p.y - f.y0) / 46, -1, 1); return; } if (f.fatto) { L.spingi(legV0(f.vy)); return; } if (L.ph !== 'mira') return;
  // in su la alza: la corsa del dito è lunga quanto quella della testa sullo schermo
  const corsa = Math.max(120, Math.min(240, 0.30 * vh())); S.alza = clamp2(f.r0 + (f.y0 - p.y) / corsa, 0, 1);
  // di lato sposta dove batte
  const a = toPx(legV[1].set(L.mira[0], L.top, L.mira[1])), b = toPx(legV[2].set(L.mira[0], L.top, L.mira[1] + 0.05)), J = [(b[0] - a[0]) / 0.05, (b[1] - a[1]) / 0.05], j2 = Math.max(80 * 80, J[0] * J[0] + J[1] * J[1]); if (Math.abs(p.x - f.x0) > 8) f.lato = true; if (f.lato && S.alza < 0.5) { const lim = L.su ? 0.42 * Math.sqrt(L.su.pz.A) : 0.1; L.mira = [L.mira[0], clamp2(L.mira[1] + dx * J[0] / j2, -lim, lim)]; }
  // giù di scatto: il colpo parte con la velocità del dito
  if (L.r1 > 0.3 && f.vy > 0.5 && L.colpisci(legV0(f.vy))) { f.fatto = true; S.alza = 0; }
}
function legSu(e) { if (!leg) return; leg.dita.delete(e.pointerId); leg.due = null; const f = leg.dito; if (f && f.id === e.pointerId) { leg.dito = null; leg.leva = null; if (leg.tasto == null) leg.alza = 0; } }
// ---- un fotogramma
function legFrame(dt, now) {
  const S = leg, L = legna; S.t += dt; maskU.lineC.value.w = 0; const giri = S.auto ? S.tempo : L.ph === 'mira' || L.ph === 'cala' || L.ph === 'dentro' ? 1 : S.tempo;
  for (let g = 0; g < giri && leg === S; g++) {
    if (S.spT > 0) { S.spT -= dt; S.leva = S.spinta; if (S.spT <= 0) S.leva = null; } if (S.tasto != null) S.alza = Math.min(1, S.alza + dt / 0.62);
    if (S.auto && L.ph === 'mira' && L.t > 0.35) { S.alza = 1; if (L.r1 > 0.975) { L.colpisci(8.8 + 0.8 * Math.random()); S.alza = 0; } }
    const ph = L.ph, o = L.tick(dt, { alza: S.alza, leva: S.leva, auto: S.auto }); if (ph !== L.ph) { legUi(); if (L.ph === 'finito') { doneMsg = 'Finito: ' + legNum(L.fatti.length, 'pezzo', 'pezzi') + ', ' + Math.round(L.kg) + ' kg di ' + SPECIE[kind].toLowerCase() + ' in ' + L.colpi + ' colpi'; status(doneMsg); hintHold = 9; S.auto = false; } }
    const on = operOn && oper.ready; if (on !== oper.on) { oper.on = on; oper.snap(); oper.u.fade.value = oper.u.near.value = 1; } if (on) oper.update(dt, barG, { rigid: true, pose: o.pose, anca: o.anca, hands: o.hands, gaze: o.gaze, gas: 0, r: 0.1, lato: 1, cam: camera.position, look: camera.position }); else oper.group.visible = false; tools.axe.visible = false;
  }
  if (leg !== S) return; rig.ne = Math.max(0, rig.ne - dt * (900 + 3.2 * rig.ne)); updateAudio(dt); legRiga(); legDati(dt); legVista(dt); if (window.__blind) return;
  SAWSH.sawOn.value = 0; SAWSH.logR.value = 0; SAWSH.suolo.value = 0.001; if (L.su) SAWSH.legC.value.set(L.su.c.x[0], L.su.c.x[2], Math.sqrt(L.su.pz.A / Math.PI), CEPPO.h); else SAWSH.legC.value.z = 0; legOmbre(dt); camera.updateMatrixWorld(); dust.light(camera, renderer.domElement.height); renderer.render(scene, camera);
}
// riga dove correrà la crepa, sulla testa del tondo: verde se basta un colpo, gialla se ne servono due, rossa se di più o se si prende l'orlo
function legRiga() {
  const m = leg.riga, L = legna, su = L.ph === 'mira' && L.su && !leg.auto && L.r1 < 0.98; m.visible = !!su; if (!su) return; const f = leg.pr = L.previsione(), k = [L.su.giro.toFixed(3), L.mira[1].toFixed(4), L.su.pz.colpi, L.su.pz.A].join(); m.material.color.setHex(f.fuori ? 0xff3b30 : f.colpi <= 1 ? 0x35e06a : f.colpi === 2 ? 0xffc53d : 0xff5a36); if (k === leg.rk) return; leg.rk = k; const P = [], I = [], K = f.corda || [-0.1, 0.1], w = 0.0024, l = L.su, n = [-f.u[1], f.u[0]]; for (let t = K[0]; t < K[1] - 0.002; t += 0.02) { const e = Math.min(K[1], t + 0.012), b = P.length / 3; for (const [q, s] of [[t, -w], [t, w], [e, -w], [e, w]]) P.push(...l.c.punto(f.c[0] + f.u[0] * q + n[0] * s, l.pz.L + 0.0016, f.c[1] + f.u[1] * q + n[1] * s)); I.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
  m.geometry.dispose(); m.geometry = new THREE.BufferGeometry(); m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); m.geometry.setIndex(I);
}
function legDati(dt) {
  const S = leg, L = legna; hudT += dt; if (hudT > 0.15) { hudT = 0; legUi(); } if (viewSay) { status(viewSay[0], viewSay[2]); if ((viewSay[1] -= dt) <= 0) viewSay = null; return; } if (hintHold > 0) { hintHold -= dt; return; }
  if (L.ph === 'mira') { const f = S.pr || L.previsione(); if (!f) return; const n = f.nodi ? ' \u00B7 c\u2019\u00E8 un nodo: gira il tondo' : ''; status(L.r1 > 0.3 ? L.r1 > 0.9 ? 'Gi\u00F9 di scatto!' : 'Ancora pi\u00F9 su, poi gi\u00F9 di scatto' : f.fuori ? 'Cos\u00EC prende l\u2019orlo: sposta l\u2019accetta verso il centro' : (f.colpi === 1 ? 'Basta un colpo buono' : 'Servono circa ' + f.colpi + ' colpi') + n + ' \u00B7 trascina l\u2019accetta in su'); }
  else if (L.ph === 'dentro' && L.presa) status('Incastrata: trascina il manico in su e in gi\u00F9'); else if (L.ph === 'va') status(L.preso && L.attesa.includes(L.preso) ? 'Prende un altro tondo' : 'Riprende il pezzo ancora grosso'); else if (L.ph === 'porta') status('Lo rimette in piedi sul ceppo'); else if (L.ph === 'riprende') status('Riprende l\u2019accetta');
}
function legVista(dt) {
  lente(LEGK); const S = leg, C = S.cam, port = camera.aspect < 1, V = LEGV[C.v], g = C.g || (C.g = V.slice()), k = 1 - Math.exp(-dt * 6); for (let i = 0; i < 5; i++) g[i] += (i ? V[i] - g[i] : Math.atan2(Math.sin(V[0] - g[0]), Math.cos(V[0] - g[0]))) * k;
  { const J = sticks.stickL; if (J.id != null) { C.y += J.x * Math.abs(J.x) * 2.1 * dt; C.p = clamp2(C.p + J.y * Math.abs(J.y) * 1.5 * dt, -0.9, 0.9); } }
  // quando va a prendere i pezzi la vista si allarga e gli va un po' dietro
  const via = ['pianta', 'va', 'porta', 'riprende', 'finito'].includes(legna.ph), P = legna.q, w = S.w = clamp2((S.w || 0) + (via ? 1 : -1) * dt / (C.v < 2 ? 0.9 : 1.4), 0, 1), kw = w * w * (3 - 2 * w), al = Math.max(0, legna.r1 - 0.3) / 0.7; S.up = (S.up || 0) + (al - (S.up || 0)) * k; const px = S.px = (S.px || 0) + (clamp2(P[0] + 1.1, -0.9, 1.1) - (S.px || 0)) * (1 - Math.exp(-dt * 2.5)), pz2 = S.pz = (S.pz || 0) + (clamp2(P[1], -1.4, 1.4) - (S.pz || 0)) * (1 - Math.exp(-dt * 2.5));
  const c = legV[0].set(g[3] + 0.45 * kw * px - 0.18 * kw, g[4] - (port ? 0 : 0.085 * g[2]) + 0.30 * S.up * (C.v < 2 ? 1 : 0), 0.45 * kw * pz2), y = S.yaw = g[0] + C.y, p = clamp2(g[1] + C.p, 0.03, 1.5), d = g[2] * (port ? 1 : 1.25) * C.z * (1 + (C.v < 2 ? 0.3 : 1.1) * kw + (C.v < 2 ? 0.24 : 0) * S.up);
  camera.position.set(c.x + d * Math.cos(p) * Math.sin(y), Math.max(0.12, c.y + d * Math.sin(p)), c.z + d * Math.cos(p) * Math.cos(y)); camera.lookAt(c); if (camFix) { camera.position.fromArray(camFix, 0); camera.lookAt(camFix[3], camFix[4], camFix[5]); } camera.updateMatrixWorld();
  const el = $('#fing'), on = !S.auto && !S.dito && S.tasto == null && (legna.ph === 'mira' && legna.r1 < 0.05 || legna.ph === 'dentro' && legna.presa); if (el.hidden === on) el.hidden = !on; $('#fingT').hidden = true; if (on) { const o = legM(0.30), t = `translate(${clamp2(o[0], 30, vw() - 30).toFixed(0)}px,${clamp2(o[1], port ? 90 : 34, vh() - 40).toFixed(0)}px)`; if (el.dataset.t !== t) { el.dataset.t = t; el.style.transform = t; } }
}
// ombre a terra: ceppi, tondi, pezzi e chi spacca
function legOmbre() {
  SHADE.shMap.value = rtShadow.texture; SHADE.shK.value = 0.85; SHADE.shL.value = 1; SHADE.shD.value = 1; shadowPlane.material.color.setScalar(0); shadow2.visible = false; ombra.clear(); if (oper.on) oper.capsules((a, b, ra, rb) => ombra.add(a, b, ra, rb));
  // un oggetto in piedi copre poca luce attorno a sé, ma proprio dove tocca il terreno resta una riga scura
  const L = legna, su = (x, z, r, h) => { ombra.add(oA.set(x, 0, z), oB.set(x, h, z), -r); ombra.add(oA.set(x - 1e-3, 0.03, z), oB.set(x + 1e-3, 0.03, z), r + 0.012); }; su(CEPPO.x, CEPPO.z, CEPPO.r, L.su ? L.top : CEPPO.h); { const C = L.mondo.appoggi[1]; su(C.x, C.z, C.r, C.h); } const V = L.mondo.corpi.slice().sort((a, b) => a.x[0] ** 2 + a.x[2] ** 2 - b.x[0] ** 2 - b.x[2] ** 2); if (L.preso && L.preso.c.tenuto) V.unshift(L.preso.c);
  for (const c of V) { const a = c.asse(), h = c.p.L / 2, r = Math.sqrt(c.p.A / Math.PI); if (Math.abs(a[1]) > 0.97 && c.x[1] < h + 0.02) { su(c.x[0], c.x[2], r, c.p.L); continue; } ombra.add(oA.set(c.x[0] - a[0] * h, Math.max(0.01, c.x[1] - a[1] * h), c.x[2] - a[2] * h), oB.set(c.x[0] + a[0] * h, Math.max(0.01, c.x[1] + a[1] * h), c.x[2] + a[2] * h), -r); } ombra.draw(renderer, rtShadow, shadowGroup.position.x, shadowGroup.position.z, CS.w / 2);
}
window.__agg = () => agg; window.__pezzi = () => pieces; window.__proj = (x, y, z) => toPx(new THREE.Vector3(x, y, z)); window.__leg = () => leg; window.__legna = () => legna; window.__legGiu = (x, y, id = 1) => legGiu({ pointerId: id, clientX: x, clientY: y, button: 0 }); window.__legMuovi = (x, y, id = 1) => legMuovi({ pointerId: id, clientX: x, clientY: y }); window.__legSu = (id = 1) => legSu({ pointerId: id, type: 'pointerup' }); window.__legCut = () => legCut(); window.__legTasto = (g) => legTasto(g, 99); window.__legM = (h) => legM(h);
window.__punto = punto; window.__uomo = () => uomo; window.__trav = () => trav; window.__flee = () => flee; window.__gtro = () => gtro; window.__gfune = () => gfune; window.__sra = () => sra; window.__sraApri = () => sraApri(); window.__sraChiudi = () => sraChiudi(); window.__sraGira = () => sraGira();
function turnSky(f) { sky.rotation.y = 2.35 + f; scene.environmentRotation.y = sky.rotation.y; skyTurn(f); }
// Si lascia il fusto a terra: resta nel bosco com'è, con i rami da togliere, i tagli cominciati e i pezzi, e ci si può tornare quando si vuole. Le maglie vere passano al
// gruppo della pianta; fisica, mappe, materiali e misure si mettono da parte in t.sosta. Prima si perdeva tutto: una pianta lasciata non si poteva più sramare né tagliare
function sostaPz() {
  const resta = sraResta().length; sraVia(); fumo.via();
  const t = pz.t, root = t.relic, W = [], maglie = [];
  const put = (z0, z1, r0, r1, y) => { const [ax, az] = bosco.back(0, z1), [bx, bz] = bosco.back(0, z0); W.push({ r: r1, rb: r0, a: [ax, az, y], b: [bx, bz, y] }); };
  for (const g of logs.children) if (g.userData.seg) { const q = g.userData.seg; put(q.z0, q.z1, pzR(q.z0), pzR(q.z1), g.position.y); } const fusto = W.length ? pzEnd() - LOG.start : 0;
  for (const p of pieces) { const a = p.body.toWorld([0, 0, p.z1]), b = p.body.toWorld([0, 0, p.z0]), [ax, az] = bosco.back(a[0], a[2]), [bx, bz] = bosco.back(b[0], b[2]); W.push({ r: p.r, rb: p.r, a: [ax, az, a[1]], b: [bx, bz, b[1]] }); }
  t.logs = [t.logs[0], ...W]; scene.updateMatrixWorld(true);
  { const q = dust.stacca(); if (q) { scene.add(q); pz.patches.push(q); } }
  for (const o of [...logs.children, ...pieces.map((p) => p.group), pz.crown, pz.terra, ...pz.patches]) { maglie.push({ o, p: o.parent, a: o.matrixAutoUpdate, x: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), M: o.matrix.clone() }); root.attach(o); }
  const g = bosco.g, libero = root.userData.free, S = t.sosta = { pz, rig, kind, diameter, rad, H: TREE.H, c0: TREE.crown0, logShape, maskU, maskData, maskTex, maskN, knotU, carU, upU, lagU, slab: [...slabBark], wed: [...wedgeBark], mat: [...barkMat], cy, logOff, zTarget, pieces, maglie, libero, moto: motoId,
    LOG: { start: LOG.start, end: LOG.end, rAt: LOG.rAt, lying: LOG.lying, supports: LOG.supports, lato: LOG.lato, cy: LOG.cy }, latoA, elapsed, x: g.position.x, z: g.position.z, f: g.rotation.y, resta, fusto, tagliati: pz.count };
  // da lontano bastano le mappe a metà nitidezza
  disegna(renderer, logShape, carU, false, true); logShape.resta = true; root.userData.free = () => { libero(); if (S.maskTex) S.maskTex.dispose(); libera(S.carU); };
  pieces = []; newMaps(); pz = null;
  bosco.place(-bosco.active.x, -bosco.active.z); turnSky(0);
}
// prima di andare altrove la pianta a terra si mette da parte. false: non c'è niente da mettere da parte
async function parcheggia() { if (!pz) { if (!canPz()) return false; await pzPrepara(); } sostaPz(); return true; }
// si riprende il lavoro sulla pianta t, com'era
function riprendiPz(t) {
  const S = t.sosta; t.sosta = null; if (gara && gara.p) gara.leave();
  tree = flee = shoveTh = camSpot = null; if (lav) lav.reset(); tools.clear(); clearZeppe(); clearPieces(); clearMiss(); { const q = dust.stacca(); if (q) q.geometry.dispose(); }
  for (const g of [treeG, fallLog, logs]) { freeGeo(g); g.clear(); } if (slabG.children.length) { freeGeo(slabG); slabG.clear(); } if (foot) { frameG.remove(foot); foot.geometry.dispose(); foot = null; }
  if (!logShape.resta) for (const c of logShape.ctr.values()) c.t.dispose(); if (maskTex) maskTex.dispose(); libera(carU);
  bosco.go(t); ({ kind, diameter, rad, logShape, maskU, maskData, maskTex, maskN, knotU, carU, upU, lagU, rig, cy, logOff, zTarget, pieces, latoA, elapsed } = S); TREE.H = S.H; TREE.crown0 = S.c0; pz = S.pz;
  slabBark.length = wedgeBark.length = 0; slabBark.push(...S.slab); wedgeBark.push(...S.wed); barkMat.forEach((q, k) => { if (S.mat[k]) barkMat[k] = S.mat[k]; else if (q) barkMat[k] = makeBark(k); });
  sceneName = 'pezzi'; setScene(sceneName); Object.assign(LOG, S.LOG); solidPrev = null; solidWas = 0; camAuto = camHigh = 0; camWant = false; slidePending = slide = null; crollo = null; trav = null; vacant = false; logs.visible = fallG.visible = true; auto = false;
  frameG.rotation.x = 0; fallG.matrix.identity(); fallG.matrixWorldNeedsUpdate = true; setLean(0, 0); psiTarget = 0; giroZ = 0; incTarget = 0; fianco = 1; step3 = null; aTarget = 0; throttle = 0; setGas(0);
  bosco.place(S.x, S.z, S.f); turnSky(S.f); fibres.visible = wedgeG.visible = shade.visible = slabG.visible = false; saw.visible = true; sky.position.x = sky.position.z = 0; bosco.mid.value.set(0, 0);
  for (const q of S.maglie) { const o = q.o; if (q.p === logs) continue; o.removeFromParent(); (q.p || scene).add(o); o.matrixAutoUpdate = q.a; o.position.copy(q.x); o.quaternion.copy(q.q); o.scale.copy(q.s); o.matrix.copy(q.M); o.matrixWorldNeedsUpdate = true; }
  pz.butt.removeFromParent(); for (const q of S.maglie) if (q.p === logs) { freeGeo(q.o); q.o.removeFromParent(); } t.relic.userData.free = S.libero; t.logs = [t.logs[0]];
  logShape.resta = false; disegna(renderer, logShape, carU, false); woodUniforms(); usaCorteccia(kind); if (S.moto !== motoId) rig.cambia(); if (!acceso) { rig.off = true; rig.ne = 0; } else rig.off = false; freno.poni(false); rig.brake = rig.brakeM = false; rig.contact = rig.touch = false; rig.v = rig.Fc = 0;
  $('#species').selectedIndex = kind; pickDiameter(diameter); oper.snap(); bosco.fill(leggeraOk); viewScene = sceneName; sceneUi(); pzSupports(); buildLog(); setDepth(zTarget); onResize(); farC.k = farC.vk = nearC.k = nearC.vk = 0; farC.jump = false; goView(angle, true);
}
async function tornaPz(t) {
  if (moving || !t || !t.sosta) return; if (!pz && !vacant && halfCut() && !canPz()) { showWood(false); doneMsg = tree && tree.lodged ? 'Una pianta impigliata non si lascia cos\u00EC: prima tirala gi\u00F9 col verricello' : 'Una pianta gi\u00E0 intaccata non si lascia in piedi: abbattila, o tocca Ricomincia'; status(doneMsg); hintHold = 5; return; }
  moving = true; stop(); closePanels(); $('#fade').classList.add('on'); await new Promise((ok) => setTimeout(ok, 270));
  try { await loadSpecies(t.sosta.kind); } catch { $('#fade').classList.remove('on'); moving = false; status('Non riesco a scaricare questo albero: controlla la connessione'); hintHold = 4; return; }
  await parcheggia(); showWood(false); woodK = 0; riprendiPz(t);
  const n = sraResta().length; doneMsg = n ? 'Di nuovo alla pianta a terra: ' + n + ' rami da tagliare' : 'Di nuovo alla pianta a terra: scegli la lunghezza del pezzo e taglia'; status(doneMsg); hintHold = 4;
  $('#fade').classList.remove('on'); moving = false; if (n) sraApri(false);
}
// il posto della pianta già tagliata: si può solo camminare e sceglierne un'altra
function emptySpot() {
  const t = bosco.active;
  sceneName = 'pianta'; zTarget = 0.4; reset();
  t.state = 'giu'; rig.gone.push([-9, 99]); logs.visible = fallG.visible = false; if (foot) foot.visible = false; scout.done = true; scout.best = null; vacant = true;
}
const zMin = () => LOG.vertical ? (incTarget ? 0.12 : 0.25) : LOG.start + 0.03, // con la barra inclinata si scende sotto il taglio in piano
  zMax = () => LOG.vertical ? 1.2 : pz ? pzEnd() : LOG.end - 0.01;

// ---------------------------------------------------------------- la motosega non attraversa quello che c'è attorno
// Fusto a terra, ceppi, piante vicine, pezzi staccati e terreno sono solidi per barra e corpo macchina: capsule nello spazio
// del mondo (asse a-b, raggi ra-rb). Il tronco che si sta tagliando invece lo tratta la fisica del taglio
function solids() {
  const out = [], P = LOG.vertical ? planeWorld(rig.x, rig.y, 0, new THREE.Vector3()) : onLog(rig.x, rig.y, 0, new THREE.Vector3());
  const add = (a, b, ra, rb, what) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l2 = dx * dx + dy * dy + dz * dz || 1e-9, k = clamp2(((P.x - a[0]) * dx + (P.y - a[1]) * dy + (P.z - a[2]) * dz) / l2, 0, 1);
    if (Math.hypot(P.x - a[0] - dx * k, P.y - a[1] - dy * k, P.z - a[2] - dz * k) < Math.max(ra, rb) + 0.75) out.push({ a, d: [dx, dy, dz], l2, ra, rb, what });
  };
  if (LOG.vertical && tree && tree.slot && tree.phase === 'fermo') {
    // il fusto abbattuto, a tratti (col suo assottigliarsi)
    const T = tree, w = (l) => { const p = T.at(0, l); return [T.org[0] + T.d[0] * p[0], p[1], -(T.org[1] + T.d[1] * p[0])]; }, L = TREE.H - T.hb;
    for (let l = 0; l < L * 0.95; l += L / 8) add(w(l), w(Math.min(L * 0.95, l + L / 8)), trunkR(T.hb + l), trunkR(T.hb + Math.min(L * 0.95, l + L / 8)), 'mio');
  }
  if (bosco && bosco.root.visible) for (const t of bosco.trees) {
    if (t === bosco.active && t.state === 'su') continue;
    const [x, z] = bosco.at(t.x, t.z), r = t.d / 200;
    if (t.state === 'su') { if (Math.hypot(x - P.x, z - P.z) < 3) add([x, -0.2, z], [x, 3, z], r * 1.05, r * 1.05, 'vicina'); continue; }
    if (t.logs) t.logs.forEach((g, i) => {
      if (!i) return add([x, -0.2, z], [x, g.a[2] + g.r, z], g.r, g.r, 'ceppo');
      if (pz && t === pz.t) return;
      const a = bosco.at(g.a[0], g.a[1]), b = bosco.at(g.b[0], g.b[1]);
      add([a[0], g.a[2], a[1]], [b[0], g.b[2], b[1]], g.r, g.rb ?? 0.15 * g.r, 'vecchio');
    });
  }
  if (pz || crollo) for (const p of pieces) add(p.body.toWorld([0, 0, p.z0]), p.body.toWorld([0, 0, p.z1]), pzRaw(p, 0), pzRaw(p, 1), 'pezzo');
  return out;
}
const pzRaw = (p, i) => p.rr ? p.rr[i] : p.r;
// punti della motosega nel suo sistema: i due lati e la punta della barra, e il contorno del corpo macchina
let SOLID_PTS = [];
const sv = new THREE.Vector3(), ax1 = new THREE.Vector3(), ax2 = new THREE.Vector3();
let solidPrev = null, solidWas = 0;
function deepest(S) {
  const F = rig.frame(), V = LOG.vertical; let best = 0, n = null, what = '';
  for (const [px, py] of SOLID_PTS) {
    const X = F.ox + px * F.c - py * F.s, Y = F.oy + px * F.s + py * F.c;
    if (V) planeWorld(X, Y, 0, sv); else onLog(X, Y, 0, sv);
    if (V && -sv.y > best) { best = -sv.y; n = [0, 1, 0]; what = 'terra'; }
    for (const c of S) {
      const rx = sv.x - c.a[0], ry = sv.y - c.a[1], rz = sv.z - c.a[2], k = (rx * c.d[0] + ry * c.d[1] + rz * c.d[2]) / c.l2;
      if (k < 0 || k > 1) continue;
      const qx = rx - c.d[0] * k, qy = ry - c.d[1] * k, qz = rz - c.d[2] * k, l = Math.hypot(qx, qy, qz), pen = c.ra + (c.rb - c.ra) * k - l;
      if (pen > best) { best = pen; n = l > 1e-6 ? [qx / l, qy / l, qz / l] : [0, 1, 0]; what = c.what; }
    }
  }
  return { pen: best, n, what };
}
const poseOf = () => [rig.x, rig.y, rig.a, rig.z, rig.phi, rig.E, rig.st, LOG.psi];
let soilT = 0, alarm = '', alarmT = 0;
// avviso che si vede anche mentre si taglia
const warn = (m, t) => { alarm = m; alarmT = t; };
function keepOut() {
  const S = solids();
  let hit = S.length || LOG.vertical ? deepest(S) : { pen: 0 };
  const first = hit;
  if (hit.pen > 0.002) {
    // si scosta lungo il piano della barra, dalla parte più corta; se non basta (per esempio scendendo di quota sopra un
    // fusto) la motosega resta dov'era
    if (LOG.vertical) { planeDir(1, 0, 0, ax1); planeDir(0, 1, 0, ax2); } else { logDir(1, 0, 0, ax1); logDir(0, 1, 0, ax2); }
    const x0 = rig.x, y0 = rig.y;
    for (let i = 0; i < 8 && hit.pen > 0.002; i++) {
      const u = hit.n[0] * ax1.x + hit.n[1] * ax1.y + hit.n[2] * ax1.z, v = hit.n[0] * ax2.x + hit.n[1] * ax2.y + hit.n[2] * ax2.z, m = u * u + v * v;
      if (m < 0.05) break;
      rig.x += u * hit.pen / m; rig.y += v * hit.pen / m;
      hit = deepest(S);
    }
    const moved = Math.hypot(rig.x - x0, rig.y - y0);
    if ((hit.pen > 0.004 || moved > 0.09) && solidPrev && solidWas < 0.004) {
      const [x, y, a, z, ph, E, st, psi] = solidPrev;
      Object.assign(rig, { x, y, a, z, phi: ph, E, st });
      if (LOG.vertical && psi !== LOG.psi) { LOG.psi = psiTarget = psi; $('#psi').value = Math.round((((psi * 180 / Math.PI) % 360) + 360) % 360); $('#sideLbl').textContent = $('#psi').value + '\u00B0'; }
      hit = { pen: 0 };
    } else if (hit.pen > 0.004) { rig.x = x0 + (rig.x - x0) * 0.3; rig.y = y0 + (rig.y - y0) * 0.3; } // era già dentro (gli è caduto addosso): esce un po' alla volta
    if (rig.q) rig.q = [0, 0, 0];
    if (!arm.on) rig.A = null;
    rig.place(rig.frame());
    if (hintHold <= 0 && first.what !== 'terra' && (throttle > 0.3 || first.pen > 0.01)) {
      doneMsg = { mio: canPz() ? 'Il fusto a terra: tocca Fai a pezzi per tagliarlo' : 'La motosega tocca il fusto a terra', vicina: 'La motosega tocca una pianta vicina: per tagliarla scegli Bosco', ceppo: 'La motosega tocca un ceppo', vecchio: 'La motosega tocca un fusto gi\u00E0 a terra', pezzo: 'La motosega tocca un pezzo gi\u00E0 tagliato' }[first.what];
      if (doneMsg) { status(doneMsg); hintHold = 2; }
    }
  }
  // taglio inclinato troppo basso: la barra arriva a terra prima di finire
  soilT = LOG.vertical && rig.phi && first.what === 'terra' && throttle > 0.3 ? Math.min(60, soilT + 4) : Math.max(0, soilT - 1);
  if (soilT > 40) warn('La motosega tocca terra: con questa inclinazione alza ALTEZZA o riduci l\u2019angolo', 1.5);
  if (first.what === 'terra' && rig.v > 1) { suoloL = 0; for (const w of rig.W) if (planeWorld(w.x, w.y, 0, sprayExit).y < 0.004) suoloL += 0.004; }
  solidWas = hit.pen;
  if (hit.pen < 0.004) solidPrev = poseOf();
}

// ---------------------------------------------------------------- filo della catena (filo.js): ogni motosega ha il suo, ricordato sul telefono
const fili = {}; let denti = null, usura = 1, filoV = -1, filoT = 0, filoDetto = 0, suoloL = 0, suoloT = 0, suoloS = 0;
try { usura = localStorage.getItem('taglio3d.usura') === 'veloce' ? 10 : 1; } catch { /* niente memoria */ }
function filoDi(id) {
  if (!fili[id]) { let d = null; try { d = JSON.parse(localStorage.getItem('taglio3d.filo.' + id)); } catch { /* niente memoria */ } fili[id] = new Filo(MOTO[id].fis, d); fili[id].salvato = fili[id].v; }
  return fili[id];
}
function filoSalva() { filoT = 0; for (const id in fili) { const f = fili[id]; if (f.salvato === f.v) continue; f.salvato = f.v; try { localStorage.setItem('taglio3d.filo.' + id, JSON.stringify(f.scrive())); } catch { /* niente memoria */ } } }
addEventListener('pagehide', filoSalva); document.addEventListener('visibilitychange', () => { if (document.hidden) filoSalva(); });
const filoPc = () => Math.round(100 * denti.stato().filo);
// a ogni immagine, dopo la fisica: quanto si è consumata in questo tratto e che cosa ne vede la fisica
function filoTick(dt) {
  if (denti !== fili[motoId] || !denti) { denti = filoDi(motoId); filoV = -1; }
  if (!window.__catenaFerma) {
    let vol = 0; for (const o of rig.chips.values()) vol += o.vol;
    if (vol > 0) denti.legno(vol / SAW.kerf, species[kind].rho12, 1 + (species[kind].nodo - 1) * (rig.knotV || 0), usura);
    // con la pianta in piedi: il tratto di catena che sfiora il terreno
    let terra = rig.soil ? rig.soilL : 0; if (LOG.vertical && suoloL > 0 && rig.v > 1) terra = suoloL; suoloL = 0;
    if (terra > 0 && rig.v > 6) { suoloT += dt; if ((suoloS -= dt) <= 0) { suoloS = 0.07; noise(0.11, 'bandpass', 500 + 500 * Math.random(), 0.8, 0.16 + 0.12 * Math.random(), 0.05); } if (suoloT > 0.3 && !pz && !crollo) { suoloT = -2.5; warn('La catena tocca terra e perde il filo: \u00E8 al ' + filoPc() + '%', 2.5); } } else suoloT = 0;
    if (terra > 0 && rig.v > 1 && denti.terra(rig.v * dt, terra)) { noise(0.06, 'bandpass', 5400, 7, 0.5, 0.02); noise(0.03, 'highpass', 6500, 0.8, 0.25, 0.01, 0.01); haptics.colpo(70); warn('Sasso! La catena ha perso il filo: \u00E8 al ' + filoPc() + '%', 3); }
  }
  if (denti.v !== filoV) { filoV = denti.v; denti.fisica(SAW); dust.filo = denti.stato().filo; }
  if ((filoT += dt) > 5) filoSalva();
  // detto una volta ogni tanto, mentre taglia
  filoDetto = Math.max(0, filoDetto - dt); if (rig.contact && filoDetto <= 0 && hintHold <= 0) {
    const S = denti.stato(); if (S.filo < 0.62) { filoDetto = 14; if (aff) aff.prepara().catch(() => {}); warn('Catena consumata (' + filoPc() + '%): fa polvere invece di trucioli e va piano \u00B7 tocca \u00ABfilo\u00BB in alto per affilarla', 3.5); }
    else if (Math.abs(S.tira) > 0.3) { filoDetto = 14; warn('Il taglio tira a ' + (S.tira > 0 ? 'destra' : 'sinistra') + ': i denti dall\u2019altra parte hanno meno filo', 3.5); }
  }
}

// ---------------------------------------------------------------- segatura (fisica e resa in sawdust.js)
const dust = new Sawdust(scene, mobile), fumo = new Fumo(scene);
// ingombro del corpo macchina nel sistema della motosega (dalla scansione): qui i trucioli vengono deviati
let SAW_BOX = [];
const sprayExit = new THREE.Vector3(), sprayDir = new THREE.Vector3(), sprayAx = new THREE.Vector3(0, 0, 1), sprayUp = new THREE.Vector3(0, 1, 0);
// pianta in piedi: dal piano della barra (x, y, distanza dal piano) al fusto e poi al mondo: (x, y, z) -> (x, z, -y)
function planeDir(x, y, n, out) {
  const E = rig.E;
  return out.set(E[0] * x + E[3] * y + E[6] * n, E[2] * x + E[5] * y + E[8] * n, -(E[1] * x + E[4] * y + E[7] * n));
}
function planeWorld(x, y, n, out) { planeDir(x, y, n, out); out.y += rig.z; return out; }
// i trucioli viaggiano con la catena finché la catena esce dal legno: lì vengono lanciati nella sua direzione
function spray(dt) {
  dust.knotFrac = rig.knotV || 0;
  for (const [e, o] of rig.chips) {
    const w = rig.W[e];
    if (LOG.vertical) { planeWorld(w.x, w.y, 0, sprayExit); planeDir(w.tx, w.ty, 0, sprayDir); planeDir(0, 0, 1, sprayUp); }
    else { onLog(w.x, w.y, 0, sprayExit); logDir(w.tx, w.ty, 0, sprayDir); logDir(0, 0, 1, sprayAx); }
    dust.emit(o.vol, o.d / Math.max(o.vol, 1e-12), species[kind].rho, sprayExit, sprayDir, rig.v, LOG.vertical ? sprayUp : sprayAx, dt);
  }
  // catena senza filo: il legno strisciato si scalda e fuma
  if (rig.striscia > 450 && rig.contact) {
    // un po' esce coi trucioli, un po' sale dal solco, lungo la barra
    if (!LOG.vertical && !pz && Math.random() < 0.45) { const x = (Math.random() - 0.5) * 1.3 * rad; onLog(x, Math.sqrt(rad * rad - x * x), 0, sprayExit); sprayDir.set(0, 1, 0); }
    fumo.legno(sprayExit, sprayDir, 6e-2 * (rig.striscia - 450) / 1e3 * dt);
  }
  rig.chips.clear();
}
// ostacoli per i pezzi che cadono: tratti di tronco fermi, pali del cavalletto o tronchetti, altri pezzi
const overP = (P, x, y, z) => P[0] * x + P[1] * y + P[2] * z - P[3];
function world() {
  if (LOG.vertical) return { solid: ([wx, wy, wz]) => {
    // fusto (o ceppo) senza i cunei tolti: la via d'uscita più corta è il fondo della tacca, la faccia inclinata o la corteccia
    const x = wx, y = -wz, z = wy, h = Math.hypot(x, y);
    if (h >= rad || (slantCut() ? overP(slantCut().plane, x, y, z) > 0 : z > (tree && tree.phase !== 'su' ? tree.hb : 3)) || rig.voids.some((v) => inVoid(v, x, y, z))) return null;
    let pen = rad - h, n = h > 1e-9 ? [x / h, 0, -y / h] : [1, 0, 0];
    for (const v of rig.voids) {
      const dA = v.A[3] - v.A[0] * x - v.A[1] * y - v.A[2] * z, dB = v.B[0] * x + v.B[1] * y + v.B[2] * z - v.B[3];
      if (dA > 0 && dA < pen) { pen = dA; n = [v.A[0], v.A[2], -v.A[1]]; }
      if (dB > 0 && dB < pen) { pen = dB; n = [-v.B[0], -v.B[2], v.B[1]]; }
    }
    return { pen, n };
  } };
  const poles = [], statics = [];
  for (const s of segmentsOf()) {
    // fusto che si assottiglia: tratti di un metro, ognuno col suo raggio (solo quelli vicini)
    if (pz) { for (let z = Math.max(s.z0, -3); z < Math.min(s.z1, 3); z += 1) { const e = Math.min(z + 1, s.z1, 3); statics.push({ z0: z, z1: e, R: pzR((z + e) / 2), cy: pzAxis(s, (z + e) / 2) }); } }
    else if (crollo) { const a = crollo.asta((s.z0 + s.z1) / 2), n = Math.max(1, Math.round((s.z1 - s.z0) / 0.3)); if (a) for (let i = 0; i < n; i++) { const p = crollo.punto(a, 0, s.z0 + (s.z1 - s.z0) * i / n), q = crollo.punto(a, 0, s.z0 + (s.z1 - s.z0) * (i + 1) / n); statics.push({ z0: p[1], z1: q[1], R: rad * 1.01, cy: (p[0] + q[0]) / 2, y0: p[0], y1: q[0] }); } }
    else statics.push({ z0: s.z0, z1: s.z1, R: rad * 1.01, cy });
  }
  if (pz) return { statics, poles, bodies: pieces.map((p) => p.body) };
  if (LOG.scene === 'terra') {
    const R = LOG.sleeper / 2;
    for (const [n, z] of (crollo ? crollo.rulli.map((q) => q.z) : LOG.supports).entries()) {
      const d = Math.PI / 2 + (n ? 0.12 : -0.09), dx = Math.sin(d) * 0.45, dz = Math.cos(d) * 0.45;
      poles.push({ a: [0.05 - dx, R, z - dz], b: [0.05 + dx, R, z + dz], r: R });
    }
  } else for (const z of SB.frames) for (const s of [-1, 1]) {
    const L1 = SB.cross / Math.cos(SB.alpha), L2 = SB.up, ux = -Math.sin(s * SB.alpha), uy = Math.cos(s * SB.alpha);
    poles.push({ a: [-ux * L1, SB.cross - uy * L1, z + s * 0.045], b: [ux * L2, SB.cross + uy * L2, z + s * 0.045], r: SB.rp });
  }
  return { statics, poles, bodies: pieces.map((p) => p.body) };
}


// ---------------------------------------------------------------- suono: scoppi veri di una Stihl, al ritmo della fisica
// Registrazione CC0 di una Stihl professionale (ivolipa, Freesound n. 345992), ritagliata ciclo per ciclo in cinque
// gruppi: minimo, rilascio del gas, gas a vuoto, taglio, spunto in aria (motore-worklet.js); il motore seduto nel legno
// viene da un'altra motosega (Stefan021, Freesound n. 431741, CC0). I livelli sono quelli
// misurati dalla DLG sulla 044 C all'orecchio dell'operatore: minimo 83 dB(A), pieno gas nel legno 103, a vuoto 105.
let bass = null;
let actx = null, audible = false, engine = null, master = null, cutMix = 0, woodMix = 0;
const BANKS = ['minimo', 'rilascio', 'vuoto', 'taglio', 'spunto', 'sforzo'];
async function startAudio() {
  actx = new (window.AudioContext || window.webkitAudioContext)();
  master = actx.createGain();
  master.gain.value = 0;
  master.connect(actx.destination);
  const [meta, bin] = await Promise.all([fetch(ver('motore.json')).then((r) => r.json()), fetch(ver('motore.wav')).then((r) => r.arrayBuffer()), actx.audioWorklet.addModule(ver('js/motore-worklet.js'))]);
  // motore.wav: PCM 16 bit mono a 22.050 Hz con intestazione standard di 44 byte; i campioni si leggono così come sono
  // (decodeAudioData li ricampionerebbe e i segni dei cicli non tornerebbero più)
  const q = new Int16Array(bin, 44), audio = new Float32Array(q.length), sc = meta.scale / 32767;
  for (let i = 0; i < q.length; i++) audio[i] = q[i] * sc;
  const banks = BANKS.map((n) => {
    const b = meta.banks[n], r = Float32Array.from(b.r), ord = Int32Array.from(r.keys()).sort((i, j) => r[i] - r[j]);
    return { m: Int32Array.from(b.m), p: Float32Array.from(b.p), r, j: Float32Array.from(b.j), s: Int16Array.from(b.s), ord, rs: Float32Array.from(ord, (i) => r[i]), g: b.g };
  });
  engine = new AudioWorkletNode(actx, 'motore', { numberOfInputs: 0, outputChannelCount: [1] });
  audioData = { type: 'dati', audio, sr: meta.sr, banks }; engine.port.postMessage(audioData);
  if (noBuzz) {
    // altoparlante del telefono: sotto i ~200 Hz non si sente nulla, il corpo del suono sta fra 200 e 500 Hz
    bass = actx.createBiquadFilter(); bass.type = 'peaking'; bass.frequency.value = 300; bass.Q.value = 0.7; bass.gain.value = 0;
    const lim = actx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8;
    engine.connect(bass).connect(lim).connect(master);
  } else engine.connect(master);
}
const ss = (a, b, x) => { const t = clamp2((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function updateAudio(dt) {
  if (!actx || !engine) return;
  master.gain.setTargetAtTime(audible ? 0.9 : 0, actx.currentTime, 0.05);
  // pesi dei gruppi di scoppi, dalla fisica: farfalla aperta (f), carico del motore (coppia erogata sul massimo) e
  // catena che asporta legno. Farfalla chiusa: minimo sotto ~4.000 giri, sopra il "rilascio". Farfalla aperta: a vuoto
  // se il motore gira libero, sotto sforzo quando la coppia sale (nel legno o mentre accelera in aria). Nel legno sotto
  // i ~6.500 giri il motore è seduto (catena lenta o ferma, frizione che slitta): lì suona il gruppo "sforzo".
  const n = rig.ne, q0 = 9500 / SAW.nP, nq = n * q0, f = rig.thEff || 0, L = clamp2((rig.Te || 0) / SAW.Tpk, 0, 1);
  const cutting = rig.contact && rig.v > 1 ? clamp2(rig.Fc / 40, 0, 1) : 0;
  cutMix += (cutting - cutMix) * Math.min(1, dt * 12);
  woodMix += ((rig.touch ? 1 : 0) - woodMix) * Math.min(1, dt * 8);
  const idle = 1 - ss(3800, 5500, n), wl = ss(0.25, 0.85, L), lug = (1 - ss(5600, 7200, nq)) * woodMix, rest = f * wl * (1 - lug);
  const w = [(1 - f) * idle, (1 - f) * (1 - idle), f * (1 - wl), rest * cutMix, rest * (1 - cutMix), f * wl * lug];
  // Il minimo si sente: nel video vero ("$1,600 Chainsaw", fine di un taglio) sta 15 dB sotto il taglio e poi la registrazione lo alza ancora; qui
  // stava 24 dB sotto e dal telefono sembrava che il motore si fosse spento. Sale in mezzo secondo, come fanno la videocamera e l'orecchio
  const qm = w[0] > 0.5 ? 1 : 0; minG += (qm - minG) * Math.min(1, dt * (qm ? 2.2 : 14)); w[0] *= 10 ** (MINIMO * minG);
  if (bass) bass.gain.setTargetAtTime(9 * L * woodMix, actx.currentTime, 0.08);
  // andando al verricello la motosega resta a terra spenta; il motore del verricello è un piccolo quattro tempi
  sawV += ((lav && lav.win.away() ? 0 : 1) - sawV) * Math.min(1, dt * 3); engine.port.postMessage({ type: 'stato', rpm: n, w, rq: n * (1 + (q0 - 1) * ss(4000, 7000, n)), vol: sawV * MOTO[motoId].volume * (rig.off && !(avv.on && avv.voce > 0) ? rig.ne > 500 && !avv.on ? 0.6 : 0 : 1), k: MOTO[motoId].suono });
  const q = winM; q.on += (q.to - q.on) * Math.min(1, dt * 6); if (!q.node && q.to > 0 && audioData) { q.node = new AudioWorkletNode(actx, 'motore', { numberOfInputs: 0, outputChannelCount: [1] }); q.node.port.postMessage(audioData); const f = actx.createBiquadFilter(), g = actx.createGain(); f.type = 'lowpass'; f.frequency.value = 2100; g.gain.value = 0.6; q.node.connect(f).connect(g).connect(master); }
  if (q.node) { const r = Math.max(0, (q.on - 0.25) / 0.75); q.node.port.postMessage({ type: 'stato', rpm: 1750 + 1500 * r * (1 - 0.22 * q.load), w: [1 - 0.55 * r * q.load, 0, 0, 0, 0, 0.55 * r * q.load], vol: Math.min(1, q.on * 2.2) * (0.5 + 0.5 * r) }); }
}
const winM = { on: 0, to: 0, load: 0, node: null }, MINIMO = 1; let sawV = 1, audioData = null, minG = 1; // MINIMO: 1 = +10 dB
$('#audio').onclick = async () => {
  if (!actx) await startAudio();
  actx.resume();
  audible = !audible;
  $('#waves').setAttribute('d', audible ? 'M16 9Q19 12 16 15M19 6Q25 12 19 18' : 'M16 10L21 15M21 10L16 15');
};
function thud(k = 1) {
  if (!audible || !actx) return;
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(40, t + 0.22);
  g.gain.setValueAtTime(Math.min(0.5, 0.25 * k), t);
  g.gain.exponentialRampToValueAtTime(1e-4, t + 0.3);
  o.connect(g);
  g.connect(actx.destination);
  o.start();
  o.stop(t + 0.32);
}

// Suoni della caduta: sintetizzati (rumore filtrato), non registrazioni
let noiseB = null, wind = null;
function noise(dur, type, f, q, gain, decay, dopo = 0) {
  if (!audible || !actx) return;
  if (!noiseB) { noiseB = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const n = actx.createBufferSource(), b = actx.createBiquadFilter(), g = actx.createGain(), t = actx.currentTime + dopo;
  n.buffer = noiseB; b.type = type; b.frequency.value = f; b.Q.value = q;
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(1e-4, t + decay);
  n.connect(b).connect(g).connect(actx.destination);
  n.start(t, Math.random()); n.stop(t + dur);
}
const crack = (k, f) => { noise(0.2, 'bandpass', f * (0.8 + 0.4 * Math.random()), 1.5, 0.7 * Math.min(1.3, k), 0.03 + 0.05 * k); };
const knock = () => { noise(0.2, 'bandpass', 1300, 4, 0.9, 0.07); thud(0.4); };
const boom = (k) => { thud(2 * k); noise(1.6, 'lowpass', 160, 0.7, 1.2 * k, 1.3); noise(1.4, 'bandpass', 2600, 0.5, 0.25 * k, 1.1); };
// fruscio della chioma nell'aria, più forte quanto più va veloce
function whoosh(om) {
  if (!audible || !actx) return;
  if (!wind) {
    if (!noiseB) noise(0.01, 'lowpass', 100, 1, 1e-3, 0.01);
    const n = actx.createBufferSource(), b = actx.createBiquadFilter(), g = actx.createGain();
    n.buffer = noiseB; n.loop = true; b.type = 'bandpass'; b.frequency.value = 900; b.Q.value = 0.4; g.gain.value = 0;
    n.connect(b).connect(g).connect(actx.destination); n.start();
    wind = { b, g };
  }
  wind.g.gain.setTargetAtTime(Math.min(0.5, 0.35 * om * om), actx.currentTime, 0.1);
  wind.b.frequency.setTargetAtTime(500 + 900 * om, actx.currentTime, 0.1);
}

// ---------------------------------------------------------------- vibrazione e giroscopio (sensori.js)
const haptics = new Haptics(), gyro = new Gyro(), hand = new Hand();
hand.check().then(() => { if (!$('#sensp').hidden) sensUI(); });
let gyroMsg = '';
function sensUI() {
  const v = $('#vibOn'), g = $('#gyroOn'), z = $('#gyroZero');
  v.textContent = haptics.on ? 'S\u00EC' : 'No'; v.classList.toggle('on', haptics.on); v.disabled = !haptics.ok;
  const vi = $('#vibIdle');
  vi.textContent = haptics.idle ? 'S\u00EC' : 'No'; vi.classList.toggle('on', haptics.idle && haptics.on); vi.disabled = !haptics.on;
  g.textContent = !gyro.on ? 'No' : gyro.mode === 'punta' ? 'Punta' : 'Angolo'; g.classList.toggle('on', gyro.on); g.disabled = !gyro.ok;
  $('#gyroInfo').textContent = !gyro.on ? 'coi joystick: il telefono muove la punta oppure l\u2019angolo della tacca. Tocca per cambiare' : gyro.mode === 'punta' ? 'inclina il telefono in avanti o indietro per muovere la punta' : 'pianta in piedi: telefono dritto = taglio in piano, piegalo a destra per aumentare l\u2019angolo. Nel legno resta bloccato';
  z.hidden = gyro.mode === 'angolo'; $('#gyroRow').hidden = !gyro.on;
  $('#armInfo').textContent = framed ? 'funziona aprendo il simulatore da solo, in Chrome: qui il browser blocca fotocamera e sensori' : hand.ar ? 'muovi e gira il telefono come se avessi in mano la motosega. Usa la fotocamera per capire dove si trova: serve luce e un po\u2019 di spazio' : hand.rot ? 'qui si possono seguire solo le rotazioni; gli spostamenti restano sul joystick. Per averli tutti apri la pagina in Chrome' : 'questo dispositivo non ha i sensori adatti';
  $('#armOn').disabled = !hand.ar && !hand.rot;
  $('#sharp').textContent = sharp ? 'Alta' : 'Auto'; $('#sharp').classList.toggle('on', sharp);
  $('#sensNote').textContent = framed
    ? 'Dentro la pagina di Claude il browser blocca vibrazione e sensori di movimento: funzionano aprendo il simulatore da solo (per esempio da GitHub Pages) o nell\u2019app.'
    : (!haptics.ok ? noBuzz ? 'Su iPhone e iPad i siti non possono far vibrare il telefono, con nessun browser: qui lo sforzo si vede e si sente di pi\u00F9. ' : 'Questo dispositivo non ha la vibrazione. ' : '') + (!gyro.ok ? 'Questo browser non d\u00E0 l\u2019orientamento del telefono. ' : '') + gyroMsg;
  sensState();
}
function sensState() {
  const el = $('#gyroState');
  if (!gyro.on) { el.textContent = 'tieni il telefono come preferisci e tocca Azzera'; return; }
  if (gyro.mode === 'angolo') { el.textContent = performance.now() - gyro.got > 1500 ? 'nessun dato dal sensore di orientamento' : !gyro.rollOk ? 'telefono troppo piatto: tienilo pi\u00F9 dritto' : 'telefono a ' + Math.round(gyro.roll * 180 / Math.PI) + '\u00B0' + (LOG.vertical ? ' \u00B7 motosega a ' + Math.round(rig.phi * 180 / Math.PI) + '\u00B0' : ' \u00B7 serve la pianta in piedi'); return; }
  if (!gyro.valid) { el.textContent = performance.now() - gyro.got > 1500 ? 'nessun dato dal sensore di orientamento' : 'telefono troppo piatto: tienilo pi\u00F9 dritto'; return; }
  const d = Math.round(gyro.fwd * 180 / Math.PI);
  el.textContent = 'telefono ' + (d > 0 ? 'in avanti ' + d + '\u00B0' : d < 0 ? 'indietro ' + -d + '\u00B0' : 'dritto') + ' \u00B7 punta ' + (rig.a >= 0 ? '+' : '') + Math.round(rig.a * 180 / Math.PI) + '\u00B0';
}
$('#menuB').onclick = () => { if (arm.on) return stopArm(); const p = $('#sensp'); closePanels('menu'); p.hidden = !p.hidden; sensUI(); accUi(); catUi(); };
const operUi = () => { $('#operOn').textContent = operOn ? 'S\u00EC' : 'No'; $('#operOn').classList.toggle('on', operOn); };
operUi();
$('#operOn').onclick = () => { operOn = !operOn; try { localStorage.setItem('taglio3d.operatore', operOn ? 'si' : 'no'); } catch { /* niente memoria */ } operUi(); if (operOn) loadOper(); };
$('#vibOn').onclick = () => { haptics.set(!haptics.on); if (haptics.on) navigator.vibrate(40); sensUI(); };
$('#vibIdle').onclick = () => { haptics.setIdle(!haptics.idle); sensUI(); };
$('#sharp').onclick = () => { sharp = !sharp; try { localStorage.setItem('nitidezza', sharp ? 'alta' : 'auto'); } catch {} sharpBg(); onResize(); sensUI(); };
async function setGyro(mode) {
  gyroMsg = '';
  if (mode === 'no') gyro.disable();
  else {
    if (!gyro.on) {
      const k = await gyro.enable();
      if (k === 'negato') { gyroMsg = 'Permesso per i sensori di movimento negato: si pu\u00F2 riattivare dalle impostazioni del browser.'; return sensUI(); }
      if (k !== 'ok') return sensUI();
    }
    gyro.mode = mode; gyro.recenter(); gyro.seen = gyro.got = performance.now();
  }
  try { localStorage.setItem('taglio3d.giro', mode); } catch { /* niente memoria */ }
  sensUI();
}
// No, Angolo, Punta: a giro
$('#gyroOn').onclick = () => setGyro(!gyro.on ? 'angolo' : gyro.mode === 'angolo' ? 'punta' : 'no');
// la scelta resta la volta dopo (su iPhone no: lì il permesso si dà solo con un tocco)
try { const m = localStorage.getItem('taglio3d.giro'); if (m && m !== 'no' && gyro.ok) setTimeout(() => setGyro(m).then(() => { gyroMsg = ''; }), 0); } catch { /* niente memoria */ }
$('#gyroZero').onclick = () => gyro.recenter();

// ---------------------------------------------------------------- il telefono come motosega (mano.js)
// Il telefono è l'impugnatura posteriore: la barra esce da dietro lo schermo, 40 cm più avanti. Spostarlo sposta la
// motosega, uno a uno; girarlo a destra e a sinistra gira la punta; con la pianta in piedi piegarlo di lato inclina il
// piano della barra (INCLINA), col tronco orizzontale abbassarlo e alzarlo abbassa e alza la punta. Nel legno la
// motosega non può seguire la mano: la distanza fra le due è la spinta, fino a 120 N (physics.js, u.A).
// "Tieni per riposizionarti": la motosega resta ferma mentre si riportano le braccia in una posizione comoda
let ARM = 0.4;
const arm = { on: false, gas: false, free: false, base: null, look: 0, yaw: 0, cam: null };
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
async function startArm() {
  if (arm.on || moving) return; if (sra) { closePanels(); doneMsg = 'Per sramare si usa il dito: di lato gira la barra attorno al fusto, in su va avanti'; status(doneMsg); hintHold = 4; return; }
  if (woodOn) showWood(false);
  closePanels(); stop();
  $('#armOn').disabled = true;
  const k = await hand.start(document.body, () => { if (performance.now() - winT > 120) step(performance.now()); }, stopArm);
  $('#armOn').disabled = false;
  if (k !== 'ar' && k !== 'rot') { gyroMsg = k; $('#sensp').hidden = false; sensUI(); return; }
  gyro.disable();
  Object.assign(arm, { on: true, gas: false, free: false, base: null, elev0: null, cam: null });
  document.body.classList.add('arm', k); $('#arm').hidden = false; dropSticks();
  if (!sharp && dens > 2) { dens = 2; }
  onResize();
  doneMsg = k === 'ar' ? 'Muovi piano il telefono: sto capendo dove si trova' : 'Solo rotazioni: gira il telefono per girare la punta, sposta la motosega col joystick' + (hand.why ? ' \u00B7 la realt\u00E0 aumentata non \u00E8 partita: ' + hand.why : '');
  status(doneMsg); hintHold = 4;
}
function stopArm() {
  if (arm.on) try { const m = localStorage.getItem('taglio3d.giro'); if (m && m !== 'no') setGyro(m); } catch { /* niente memoria */ }
  if (!arm.on) return;
  arm.on = arm.gas = arm.free = false;
  hand.stop();
  document.body.classList.remove('arm', 'ar', 'rot'); $('#arm').hidden = true; cut.classList.remove('need');
  aTarget = rig.a - (LOG.psi || 0); rig.A = null;
  onResize(); hintHold = 0;
}
$('#armOn').onclick = startArm;
for (const [id, k] of [['armGas', 'gas'], ['armFree', 'free']]) {
  const b = $('#' + id);
  b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); arm[k] = true; b.classList.add('on'); e.preventDefault(); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { arm[k] = false; b.classList.remove('on'); };
}
// posizione dell'impugnatura nel sistema del fusto (pianta: x, y in piano, z in su) o del tronco (x avanti, y su, z lungo)
function sawHandle() {
  if (!LOG.vertical) return [rig.x - ARM * Math.cos(rig.a), rig.y - ARM * Math.sin(rig.a), rig.z];
  const w = planeWorld(rig.x - ARM * Math.cos(rig.a), rig.y - ARM * Math.sin(rig.a), 0, new THREE.Vector3());
  return [w.x, -w.z, w.y];
}
function armTick(dt, u) {
  const { p, q } = hand.pose();
  arm.aim = null;
  if (hand.kind === 'ar') u.jx = u.jy = 0;
  if (!q || (hand.kind === 'ar' && hand.lost)) { arm.base = null; if (hand.kind === 'ar' && hintHold <= 0) { status('Non riesco a seguire il telefono: muovilo piano e inquadra una zona illuminata, con qualche oggetto'); hintHold = 1; } return; }
  const f = dir(q, [0, 0, -1]), r = dir(q, [1, 0, 0]), flat = Math.hypot(f[0], f[2]);
  // telefono quasi piatto (schermo verso l'alto): il verso si legge dall'alto dello schermo
  const g = flat > 0.35 ? f : dir(q, [0, 1, 0]), head = Math.atan2(-g[2], g[0]), elev = Math.asin(clamp2(f[1], -1, 1));
  if (arm.elev0 == null) arm.elev0 = elev;
  arm.look = elev - arm.elev0;
  if (arm.free) { arm.base = null; return; }
  u.Tm = 150; u.Fa = 1200;
  if (!arm.base) { arm.blend = 1; arm.base = { off: (LOG.vertical ? rig.a : 0) - head, p, h: sawHandle(), z: zTarget }; }
  const B = arm.base, c = Math.cos(B.off), s = Math.sin(B.off);
  // spostamento del telefono, girato come la motosega: X, Y sul terreno e Z in su
  const d = p && B.p ? [p[0] - B.p[0], -(p[2] - B.p[2]), p[1] - B.p[1]] : [0, 0, 0], X = c * d[0] - s * d[1], Y = s * d[0] + c * d[1];
  const inside = rig.inLog();
  if (!LOG.vertical) {
    const a = clamp2(elev - arm.elev0, -ARC, ARC);
    aTarget = u.aT = a;
    // lungo il tronco: vicino a un taglio già aperto ci si aggancia
    if (p && !inside) {
      let z = B.h[2] - LOG.lato * Y; const o = rig.cuts.find((k) => !k.sep && Math.abs(k.z - z) < 0.02);
      if (o) z = o.z;
      if (Math.abs(z - zTarget) > 0.001) setDepth(z); u.zT = zTarget;
    }
    if (p) armHold(u, [B.h[0] + X + ARM * Math.cos(a), B.h[1] + d[2] + ARM * Math.sin(a)]);
    arm.aim = { yaw: wrapA(head + B.off), h: [B.h[0] + X, B.h[1] + d[2], B.h[2] - LOG.lato * Y] };
    return;
  }
  const A = rig.a + wrapA(head + B.off - rig.a), roll = -Math.asin(clamp2(r[1], -1, 1));
  if (!inside) {
    // piano della barra: verso e inclinazione del telefono, a passi di 5°; vicino a un taglio già cominciato prende i suoi
    const near = (rig.cuts.filter((k) => !k.sep && Math.abs(k.z - rig.z) < 0.35)), same = near.find((k) => Math.abs(wrapA(k.psi - A)) < 0.21), st5 = Math.PI / 36;
    const psi = same ? same.psi : Math.round(A / st5) * st5, tl = near.find((k) => k.tilted && Math.abs(k.phi - roll) < 0.14);
    const inc = clamp2(Math.abs(roll) < 0.13 ? 0 : tl ? tl.phi : Math.abs(roll) > 0.9 ? Math.sign(roll) * INC0 : Math.round(roll / st5) * st5, -INC0, INC0);
    if (Math.abs(wrapA(psi - LOG.psi)) > 1e-3) armPlane(psi);
    if (Math.abs(inc - incTarget) > 1e-3) setInc(inc);
  }
  arm.aim = { yaw: A, h: [B.h[0] + X, B.h[1] + Y, B.h[2] + d[2]] };
  aTarget = A - LOG.psi; u.aT = clamp2(A, LOG.psi + rig.st - ARC, LOG.psi + rig.st + ARC); u.phi = incTarget;
  if (!p) return;
  const T = [B.h[0] + X + ARM * Math.cos(A), B.h[1] + Y + ARM * Math.sin(A), B.h[2] + d[2]], E = rig.E;
  if (!inside) {
    // quota del piano che passa per il telefono; vicino a un taglio in piano già fatto ci si aggancia
    let z = T[2] + (E[6] * T[0] + E[7] * T[1]) / E[8] + fianco * pivotT * Math.tan(incTarget);
    const o = rig.cuts.find((k) => !k.sep && !k.tilted && Math.abs(k.z - z) < (incTarget ? 0.055 : 0.022));
    if (o) z = o.z;
    if (Math.abs(z - zTarget) > 0.001) setDepth(z);
    u.zT = axisHeight();
  }
  const w = T[2] - rig.z;
  armHold(u, [E[0] * T[0] + E[1] * T[1] + E[2] * w, E[3] * T[0] + E[4] * T[1] + E[5] * w]);
}
// Spinta delle mani col telefono: cresce con la distanza fra telefono e motosega, fino a 120 N (90 N con la parte di sopra
// della barra). La trazione della catena sul telefono non si sente, quindi a contrastarla lungo la barra ci pensa il
// simulatore, come fa chi taglia col peso del corpo (fino a ~160 N, stima): con la parte di sotto la catena pianta i
// ramponi nel fusto e il taglio si fermerebbe; con quella di sopra spinge fuori la motosega, e più la spinge meno si preme
function armHold(u, A) {
  const c = Math.cos(rig.a), s = Math.sin(rig.a), dx = A[0] - rig.x, dy = A[1] - rig.y, al = dx * c + dy * s, la = dy * c - dx * s;
  const low = rig.contactBody && al < 0.14, top = !rig.contactBody && rig.contact && la > 0.01;
  u.A = A;
  if (!low && !top) return;
  const FL = (top ? 90 * (1 - clamp2((al - 0.03) / 0.1, 0, 0.8)) : 120) * Math.tanh(la / 0.12), FA = top ? 160 * Math.tanh(al / 0.05) : -Math.min(160, 1.2 * Math.abs(FL) + 15), F = Math.hypot(FA, FL), L = 0.2;
  u.Fh = F / Math.tanh(L / 0.12); u.FL = Math.abs(FL);
  u.A = [rig.x + L * (FA * c - FL * s) / F, rig.y + L * (FA * s + FL * c) / F];
}
// cambia il verso del piano della barra (LATO) tenendo ferma la motosega
function armPlane(psi) {
  const w = planeWorld(rig.x, rig.y, 0, new THREE.Vector3()), d = wrapA(psi - LOG.psi), P = [w.x, -w.z, w.y - rig.z];
  LOG.psi = psiTarget = psi; rig.st = clamp2(rig.a - psi, -ARC, ARC) === rig.a - psi ? 0 : rig.st - d;
  if (rig.phi) { rig.setPhi(rig.phi); const E = rig.E; rig.x = E[0] * P[0] + E[1] * P[1] + E[2] * P[2]; rig.y = E[3] * P[0] + E[4] * P[1] + E[5] * P[2]; rig.A = null; }
  const g = ((Math.round(psi * 180 / Math.PI) % 360) + 360) % 360;
  $('#psi').value = g; $('#sideLbl').textContent = g + '\u00B0';
}
// si guarda da dietro l'impugnatura, dove sta la testa di chi taglia: la vista segue il telefono
const armP = new THREE.Vector3(), armL = new THREE.Vector3();
// La vista è quella del telefono, non della motosega: gira e si sposta subito con lui, senza altri filtri; la motosega le
// arriva dietro col suo peso, e nel legno resta dov'è. Solo quando si riprende la motosega (o il telefono ritrova la
// posizione) i due punti di vista si raccordano in ~0,25 s
function armCam(dt, center) {
  const V = LOG.vertical, m = arm.aim;
  if (m) {
    const s0 = sawHandle(), far = Math.hypot(m.h[0] - s0[0], m.h[1] - s0[1], m.h[2] - s0[2]), k = far > 0.45 ? 0.45 / far : 1, h = m.h.map((v, i) => s0[i] + (v - s0[i]) * k);
    const wx = Math.cos(m.yaw), wz = -Math.sin(m.yaw), el = clamp2(-0.62 + arm.look, -1.35, 1.1);
    armP.set(h[0] - 0.42 * wx, (V ? h[2] : cy + h[1]) + 0.52, (V ? -h[1] : h[2]) - 0.42 * wz);
    armP.y = Math.max(0.45, armP.y);
    armL.set(wx * Math.cos(el), Math.sin(el), wz * Math.cos(el));
    // col tronco orizzontale la barra sta in verticale: la testa sta un po' a sinistra, fuori dal piano di taglio
    if (!V) { armP.set(armP.x + 0.42 * wz, armP.y, armP.z - 0.42 * wx); armL.set(armL.x - 0.42 * wz, armL.y, armL.z + 0.42 * wx).normalize(); if (LOG.lato < 0) { armP.x *= -1; armP.z = 2 * h[2] - armP.z; armL.x *= -1; armL.z *= -1; } }
    if (!arm.cam) arm.cam = { p: armP.clone(), l: armL.clone(), dp: new THREE.Vector3(), dl: new THREE.Vector3() };
    const C = arm.cam;
    if (arm.blend === 1) { C.dp.copy(C.p).sub(armP); C.dl.copy(C.l).sub(armL); arm.blend = 0.999; }
    arm.blend = Math.max(0, arm.blend - dt / 0.25);
    const b = arm.blend * arm.blend * (3 - 2 * arm.blend);
    C.p.copy(armP).addScaledVector(C.dp, b); C.l.copy(armL).addScaledVector(C.dl, b).normalize();
  }
  if (!arm.cam) return;
  camera.position.copy(arm.cam.p); camera.lookAt(center.copy(arm.cam.p).add(arm.cam.l));
}

// ---------------------------------------------------------------- comandi
// Joystick sinistro: sposta la motosega in ogni direzione del piano di taglio (avanti e indietro lungo la barra, su e
// giù e in diagonale); entro 10° da un asse si aggancia all'asse, così il taglio dritto resta facile anche se il dito
// devia un po'. In aria la muove (fino a 0,5 m/s), nel legno spinge (fino a 120 N) e la spinta resta finché lo tieni.
// Il gas è pieno finché lo tocchi e torna al minimo quando lo lasci. Joystick destro: solo su e giù, inclina la punta;
// in aria la gira, nel legno fa leva (30 N m a fondo corsa). Il pad sotto l'immagine muove la visuale: un dito ruota,
// due dita ingrandiscono e spostano, doppio tocco ripristina. Lungo il tronco: barra "Posizione" in basso.
// Sul computer: i joystick si trascinano col mouse; nel pad trascinare ruota, col tasto destro (o Maiusc) sposta, la
// rotella ingrandisce. Tastiera: W/S su e giù, A/D indietro e avanti, Q/E (o frecce su/giù) punta, Z/X lungo il tronco.
const keys = new Set();
const ARC = 60 * Math.PI / 180;
// stato dei due joystick: dito che li tiene, uscita da -1 a 1 (x verso destra dello schermo, y verso l'alto)
const sticks = {}, NOSTICK = { id: null, x: 0, y: 0 };
// lascia i joystick anche se il dito è ancora sopra (quando cambia quello che comandano)
function dropSticks() { for (const st of Object.values(sticks)) { st.id = null; st.x = st.y = 0; st.el.classList.remove('on'); st.knob.style.transform = ''; } }
for (const [id, vert] of [['stickL', false], ['stickR', true]]) {
  const el = $('#' + id), knob = el.querySelector('i');
  // vert: solo su e giù; horz: solo destra e sinistra (joystick destro con la pianta in piedi)
  const st = sticks[id] = { el, knob, vert, horz: false, id: null, x: 0, y: 0 };
  const upd = (e) => {
    const b = el.getBoundingClientRect(), R = (st.vert ? b.height : b.width) / 2 - knob.offsetHeight / 2;
    let dx = (e.clientX - b.left - b.width / 2) / R, dy = -(e.clientY - b.top - b.height / 2) / R;
    if (st.vert) dx = 0;
    if (st.horz) dy = 0;
    // corsa dentro il cerchio; vicino agli assi (entro 10°) la direzione si aggancia all'asse, poi fino a 45° si apre
    // in modo continuo (10-45° del dito diventano 0-45°), senza salti
    const m = Math.min(1, Math.hypot(dx, dy));
    if (!st.vert && !st.horz && m > 1e-6) {
      const t = Math.atan2(dy, dx), q = Math.round(t / (Math.PI / 2)) * (Math.PI / 2), d = t - q, ad = Math.abs(d), snap = 10 * Math.PI / 180;
      const t2 = q + Math.sign(d) * Math.max(0, ad - snap) * (Math.PI / 4) / (Math.PI / 4 - snap);
      dx = m * Math.cos(t2); dy = m * Math.sin(t2);
    }
    st.x = clamp2(dx, -1, 1);
    st.y = clamp2(dy, -1, 1);
    knob.style.transform = `translate(${(st.x * R).toFixed(1)}px,${(-st.y * R).toFixed(1)}px)`;
  };
  el.onpointerdown = (e) => {
    if (st.id != null) return;
    st.id = e.pointerId;
    el.setPointerCapture(e.pointerId);
    el.classList.add('on');
    if (auto) stop();
    upd(e);
    e.preventDefault();
  };
  el.onpointermove = (e) => { if (e.pointerId === st.id) upd(e); };
  el.onpointerup = el.onpointercancel = el.onlostpointercapture = (e) => {
    if (e.pointerId !== st.id) return;
    st.id = null; st.x = st.y = 0;
    el.classList.remove('on');
    knob.style.transform = '';
  };
}
// risposta dei joystick: più fine vicino al centro (metà corsa = 38% della spinta o della velocità)
// velocità con cui la punta gira dentro il legno a joystick pieno, uguale dai due lati (rad/s: ~29°/s, quella con cui l'abete si
// lascia tagliare a piena leva)
const TURN = 0.5;
const curve = (v) => Math.sign(v) * Math.pow(Math.max(0, Math.abs(v) - 0.06) / 0.94, 1.4);
// joystick sinistro (spinta): più dolce nella prima metà, così le spinte leggere (tuffo, ~20-50 N) si dosano bene:
// a metà corsa ~26 N, a tre quarti ~62 N, a fondo 120 N
// Tirare fuori la barra non è una spinta da dosare: la risposta è quasi proporzionale alla corsa
// In aria: la velocità voluta, ~0,9 m/s a fondo e ~0,2 a metà corsa (chi taglia porta la motosega verso il segno senza
// fretta). A dosare la spinta ci pensa curveL, nel legno
const curveAir = (v) => 0.75 * Math.pow(clamp2((v - 0.06) / 0.94, 0, 1), 2);
const TURN_AIR = 2.1; // rad/s
const curveOut = (v) => Math.pow(Math.max(0, v - 0.06) / 0.94, 1.1);
let pulling = false;
// ---- peso e motore che si vedono: l'appoggio sul legno (colpo, scossa) e il tremolio del motore. Dove il telefono non può
// vibrare (iPhone) il tremolio e i bassi sono più forti, così lo sforzo si vede e si sente
const noBuzz = typeof navigator.vibrate !== 'function' && navigator.maxTouchPoints > 0;
let jolt = 0, joltT = 9, caught = false, finito = null, finitoAuto = false; // finito: secondi dal distacco, mentre il taglio automatico riporta su la motosega
function touchDown() {
  if (!rig.hit) return;
  const v = rig.hit; rig.hit = 0;
  if (joltT < 0.25) return;
  jolt = Math.min(1, v / 0.6); joltT = 0; haptics.aBody = Math.max(haptics.aBody, 30 * jolt);
  thud(0.7 * jolt); noise(0.12, 'bandpass', 420, 1.2, 0.5 * jolt, 0.08);
}
const tremor = new THREE.Vector3();
// Nodo sotto la catena: nodoV è la parte dello sforzo che viene dal legno più duro. Quando la barra lo incontra si sente un colpetto, dentro
// la motosega trema di più e la vibrazione va a scatti, quando ne esce un altro colpetto. Giri e suono li cambia da solo il motore
let nodoV = 0, nodoIn = false;
function nodoTick(dt) {
  const k = rig.contact && rig.v > 1 ? rig.knot || 0 : 0; nodoV += (k - nodoV) * Math.min(1, dt / (k > nodoV ? 0.05 : 0.12));
  if (!nodoIn && nodoV > 0.2) { nodoIn = true; haptics.aBody = Math.max(haptics.aBody, 22); } else if (nodoIn && nodoV < 0.08) { nodoIn = false; if (rig.contact) haptics.aBody = Math.max(haptics.aBody, 14); }
  haptics.rough = nodoIn ? clamp2(nodoV / 0.6, 0.3, 1) : 0;
}
function trembling(dt) {
  joltT += dt;
  const L = clamp2((rig.Te || 0) / SAW.Tpk, 0, 1), on = rig.ne > 500 ? 1 : 0, cutting = rig.touch && rig.v > 1;
  // ampiezza (m): al minimo 0,25 mm, gas a vuoto 0,35, sotto sforzo fino a 0,9
  const a = on * (cutting ? 4e-4 + 5e-4 * L + 6e-4 * nodoV : rig.ne > 4200 ? 3.5e-4 : 2.5e-4) * (noBuzz ? (cutting ? 3.5 : 2) : 1);
  const d = -0.006 * jolt * Math.exp(-joltT / 0.05) * Math.sin(joltT * 60);
  tremor.set((Math.random() - 0.5) * 2 * a, (Math.random() - 0.5) * 2 * a + d, (Math.random() - 0.5) * 6 * a);
}
const curveL = (v) => Math.sign(v) * Math.pow(Math.max(0, Math.abs(v) - 0.06) / 0.94, 2);
// verso sullo schermo dell'asse x del piano di taglio (+1 se andando verso x crescenti si va a destra)
let xSign = 1;
function screenX() {
  const c = Math.cos(rig.a) * 0.2, s2 = Math.sin(rig.a) * 0.2, V = () => new THREE.Vector3();
  const a = (LOG.vertical ? planeWorld(rig.x, rig.y, 0, V()) : onLog(rig.x, rig.y, 0, V())).project(camera);
  const b = (LOG.vertical ? planeWorld(rig.x + c, rig.y + s2, 0, V()) : onLog(rig.x + 0.2, rig.y, 0, V())).project(camera);
  const d = (b.x - a.x) * vw();
  if (Math.abs(d) > 4) xSign = d > 0 ? 1 : -1;
  return xSign;
}
// Pianta in piedi: la barra è in piano, quindi lo stick si muove sul terreno come lo si vede: su = lontano da chi guarda,
// destra = a destra. Gli assi restano quelli della motosega (lungo la barra e di lato): si sceglie a quale quarto di
// giro corrispondono. 0: la barra punta lontano da chi guarda, 1: a destra, 2: verso chi guarda, 3: a sinistra. Si
// cambia solo quando la vista è girata di oltre 55° e mai mentre si tiene uno stick o un tasto
let quarter = 0;
// direzione della barra (dal motore alla punta) come appare a terra sullo schermo: [a destra, in su]
function barOnScreen() {
  const a = rig.a + SAW.axis;
  if (!LOG.vertical) return [Math.cos(a) * screenX(), Math.sin(a)];
  const f = planeDir(Math.cos(a), Math.sin(a), 0, new THREE.Vector3()), r = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), n = Math.hypot(r.x, r.z) || 1, l = Math.hypot(f.x, f.z) || 1;
  return [(f.x * r.x + f.z * r.z) / n / l, (f.x * r.z - f.z * r.x) / n / l];
}
// verso del joystick che tira fuori la motosega, in parole
function outWord() { const [x, y] = barOnScreen(); return Math.abs(y) >= Math.abs(x) ? (y > 0 ? 'in basso' : 'in alto') : x > 0 ? 'a sinistra' : 'a destra'; }
function screenQuarter(free) {
  if (!free) return quarter;
  const f = planeDir(Math.cos(rig.a), Math.sin(rig.a), 0, new THREE.Vector3()), r = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  // destra della telecamera (r) e direzione che si allontana, sul terreno
  const ang = Math.atan2(f.x * r.x + f.z * r.z, f.x * r.z - f.z * r.x), q = quarter * Math.PI / 2, d = Math.atan2(Math.sin(ang - q), Math.cos(ang - q));
  if (Math.abs(d) > 55 * Math.PI / 180) quarter = ((Math.round(ang / (Math.PI / 2)) % 4) + 4) % 4;
  return quarter;
}
// Verso del joystick destro con la pianta in piedi: a destra la punta va a destra come la si vede. Il verso si sceglie quando
// cambia la visuale, non mentre si gira la barra: così, tenendo o ripremendo dalla stessa parte, la barra continua a girare
// nello stesso senso anche quando passa davanti a chi guarda
let turnS = -1, turnV = null;
function turnSign() {
  const e = camera.matrixWorld.elements, v = Math.atan2(e[8], e[10]);
  if (turnV == null || Math.abs(Math.atan2(Math.sin(v - turnV), Math.cos(v - turnV))) > 0.6) { turnV = v; turnS = quarter === 2 ? 1 : -1; }
  return turnS * segno(rig.phi);
}
let hintHold = 0;
function showGas() {}
function showTilt() {}
function setGas() {}
// posizione lungo il tronco: lunghezza del pezzo che resta dalla parte libera
function setDepth(z) {
  zTarget = clamp2(z, zMin(), zMax());
  $('#pos').value = Math.round((pz ? Math.sqrt((pzEnd() - zTarget) / (pzEnd() - zMin())) : (zTarget - zMin()) / (zMax() - zMin())) * 1000);
  showDepth();
}
function showDepth() {
  if (!rig) return;
  const [, ze] = segmentAt(rig, zTarget), t = LOG.vertical ? Math.round(zTarget * 100) + ' cm' : Math.max(0, Math.round((ze - zTarget - KH) * 100)) + ' cm';
  $('#load').textContent = pz ? Math.max(0, Math.round(pzLen() * 100)) + ' cm' : t;
  if (pz) $('#drive small').textContent = 'PEZZO \u00D8' + Math.round(200 * pzR(zTarget));
}
// fusto abbattuto: il cursore dà la lunghezza del pezzo a partire dall'estremità libera, più fine per i pezzi corti
const pzEnd = () => { const S = segmentsOf(); return S.length ? S.reduce((a, s) => Math.max(a, s.z1), -99) - 0.02 : LOG.end - 0.02; };
$('#pos').oninput = (e) => { if (trav) return setDepth(rig.z); const v = e.target.value / 1000; if (pz) pz.next = null; zTarget = pz ? pzEnd() - v * v * (pzEnd() - zMin()) : zMin() + (zMax() - zMin()) * v; showDepth(); };
$('#inc').oninput = (e) => { if (auto) stop(); if (incWas) { setGyro('no'); doneMsg = 'Angolo dal cursore: per tornare al telefono, Menu, Giroscopio'; status(doneMsg); hintHold = 3; } setInc(Math.abs(e.target.value) < 8 ? 0 : e.target.value * fianco * Math.PI / 180); }; // verso destra è sempre la tacca, da qualunque fianco si lavori
// Girare attorno alla pianta di più di 35 gradi si fa a piedi, come con LATO: si alza, le gira attorno con la motosega davanti alle cosce e si rimette giù. Prima il corpo ci
// scivolava e le passava attraverso. Mentre si trascina ATTORNO le orme a terra dicono dove si metterà; parte quando si lascia il cursore
const GIRO_PIEDI = 0.6, aPiedi = () => LOG.vertical && oper.on && oper.live && !arm.on && !tools.busy && !flee && !moving;
let psiAnte = null, psiAnteT = 0, orme = null;
$('#psi').oninput = (e) => { latoMio = true; const a = e.target.value * Math.PI / 180; $('#sideLbl').textContent = e.target.value + '\u00B0'; if (aPiedi() && !rig.inLog() && Math.abs(wrapA(a - LOG.psi)) > GIRO_PIEDI) { psiAnte = a; psiAnteT = 0; psiTarget = LOG.psi; } else { psiAnte = null; psiTarget = a; } };
$('#psi').onchange = () => { if (psiAnte != null) { psiTarget = psiAnte; psiAnte = null; } };
function ormeTick(dt) {
  const on = psiAnte != null && LOG.vertical && !trav && !woodOn; if (on && (psiAnteT += dt) > 1.6) { psiTarget = psiAnte; psiAnte = null; } // lasciato senza che il browser lo dica
  if (!on && (!orme || !orme.visible)) return; if (!orme) {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(66, 84, 44, 78, 0.06, 0, 7); g.fill(); g.beginPath(); g.ellipse(62, 206, 33, 44, 0, 0, 7); g.fill(); g.fillRect(36, 120, 56, 70); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 7; for (let y = 24; y < 250; y += 17) { g.beginPath(); g.moveTo(14, y + 6); g.lineTo(64, y - 4); g.lineTo(114, y + 6); g.stroke(); } g.fillRect(20, 160, 90, 9);
    const t = new THREE.CanvasTexture(c), m = new THREE.MeshBasicMaterial({ map: t, color: 0xffa63a, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }), q = new THREE.PlaneGeometry(0.125, 0.31).rotateX(-Math.PI / 2).rotateY(Math.PI).translate(0, 0, -0.07); orme = new THREE.Group(); for (const s of [1, -1]) { const o = new THREE.Mesh(q, m); o.scale.x = s; o.renderOrder = 4; orme.add(o); } scene.add(orme);
  }
  orme.visible = on; if (!on) return; const D = { psi: psiAnte, f: fianco, inc: incTarget }, env = { vert: true, trunk: { x: 0, z: 0, r: rad } }, E = oper.env, q = oper.goal(sawAtP(D), env, new Float64Array(16)); oper.env = env; 'LR'.split('').forEach((s, i) => { const f = oper.footGoal(s, {}, q); orme.children[i].position.set(f.x, 0.012, f.z); orme.children[i].rotation.y = f.d * RADI; }); oper.env = E; orme.children[0].material.opacity = 0.72 + 0.2 * Math.sin(performance.now() / 180);
}
// Angolo col telefono (menu, Giroscopio: Angolo): il telefono dritto è il taglio in piano, piegato a destra l'angolo cresce
// grado per grado fino a 60°, a sinistra si chiude. A 0, 30, 45 e 60° c'è una tacca che lo trattiene. Con la barra nel legno
// l'angolo resta quello; quando esce la motosega raggiunge il telefono con calma, senza salti
const SNAP = [0, 30, 45, 60];
let snapAt = null, incFree = 0;
function gyroInc(dt, inWood) {
  const on = gyro.on && gyro.mode === 'angolo' && LOG.vertical && !arm.on && !woodOn && !moving, small = $('#incl small');
  const lock = on && inWood;
  if (on !== incWas || lock !== gyroInc.lock) { incWas = on; gyroInc.lock = lock; small.textContent = lock ? 'BLOCCATO' : on ? 'TELEFONO' : 'INCLINA'; }
  if (!on) { snapAt = null; return; }
  if (inWood) {
    // entrando, vale l'angolo a cui si trova la barra
    { const f = segno(rig.phi) < 0 ? rig.phi - Math.PI : rig.phi; if (Math.abs(f - incTarget) > 0.004) setInc(f); }
    incFree = 0; return;
  }
  // appena fuori dal legno aspetta un attimo, per non ributtare la barra contro il fusto
  if ((incFree += dt) < 0.35 || auto || autoLift || !gyro.rollOk || (tree && tree.phase !== 'su')) return;
  const d = clamp2(gyro.roll * 180 / Math.PI, -60, 60), a = Math.abs(d), sg = d < 0 ? -1 : 1;
  // vicino al piano la presa è larga: sotto gli 8° il taglio è in piano
  const hit = SNAP.find((v) => Math.abs(a - v) < (v === 0 ? (snapAt === 0 ? 9 : 8) : snapAt === v * sg ? 4.5 : 3));
  const at = hit == null ? null : hit * sg || 0;
  if (at !== snapAt) { if (at != null) haptics.tick(); snapAt = at; }
  const want = (at ?? Math.round(d)) * Math.PI / 180;
  if (Math.abs(want - incTarget) > 1e-4) setInc(incTarget + clamp2(want - incTarget, -1.4 * dt, 1.4 * dt));
}
// INCLINA passa dall'altra parte (rovescia): la motosega gira attorno alla barra in poco più di mezzo secondo, di fianco al fusto e scostandosi un po'
let capo = null; const capoA = new THREE.Vector3(), capoB = new THREE.Vector3(), capoQ = new THREE.Quaternion(), capoR = new THREE.Quaternion(), capoS = new THREE.Vector3(), capoM = new THREE.Matrix4();
function capovolgi() {
  if (!LOG.vertical || trav || !rig || segno(phiDi(incTarget)) === segno(rig.phi)) return false; if (rig.inLog() || rig.touch) return true;
  barG.updateWorldMatrix(true, false); capo = { M: barG.matrixWorld.clone(), t: 0 }; const D = { psi: LOG.psi, f: fianco, inc: incTarget }, [x, y] = pronteP(D);
  rig.phi = phiDi(D.inc); rig.E = planeBasis(D.psi, rig.phi); Object.assign(rig, { x, y, a: D.psi, st: 0, z: quotaP(D), A: null, q: [0, 0, 0], vphi: 0, vz: 0, giro: null, aTgt: D.psi, slot: null }); aTarget = 0; rig.place(rig.frame()); solidPrev = null; solidWas = 0;
  if (finger.id != null) fingerAnchor(); if (finger.tip) tipAnchor(); if (finger.hold || finger.lift) holdHere(); finger.T = null; return false;
}
function capoTick(dt) {
  if (!capo) return; capo.t += dt / 0.7; const k = smo(clamp2(capo.t, 0, 1)); barG.updateWorldMatrix(true, false); barG.matrixWorld.decompose(capoB, capoR, capoS); capo.M.decompose(capoA, capoQ, capoS); capoA.lerp(capoB, k); const l = Math.hypot(capoA.x, capoA.z) || 1, o = 0.14 * Math.sin(Math.PI * k); capoA.x += capoA.x / l * o; capoA.z += capoA.z / l * o;
  drawSaw(capoM.compose(capoA, capoQ.slerp(capoR, k), capoS)); if (capo.t >= 1) capo = null;
}
function setInc(a) {
  incTarget = a;
  const d = Math.round(a * 180 / Math.PI);
  $('#inc').value = d * fianco;
  $('#incLbl').textContent = d === 0 ? 'in piano' : Math.abs(d) + '\u00B0 ' + (d > 0 ? '\u2198' : '\u2197');
  if (LOG.vertical) setDepth(zTarget); // i limiti dell'altezza cambiano con l'inclinazione
}
// ---------------------------------------------------------------- pianta in piedi: tacca direzionale
// Direzione del lato da cui la barra entra (a sinistra di chi taglia) e distanza dall'asse della linea di taglio
// fianco: da che parte del fusto lavora la barra, visto da chi taglia. 1: a sinistra, e taglia la catena di sotto venendo verso destra. -1: a destra, e taglia quella
// di sopra, che spinge la motosega verso chi la tiene: così, dalla parte opposta della pianta, si riprende lo stesso taglio senza capovolgere la motosega
// (Husqvarna: si può segare anche con la catena che spinge, restando dove si è fatta la tacca)
let fianco = 1;
const sideDir = () => [-Math.sin(LOG.psi) * fianco, Math.cos(LOG.psi) * fianco];
const lat0 = () => (-rig.x * Math.sin(LOG.psi) + rig.y * Math.cos(LOG.psi)) * Math.cos(rig.phi);
// Inclinazione della motosega per il cursore INCLINA. Quando il piano sale verso la destra di chi taglia (cursore verso sinistra) la motosega non si tiene a testa in giù: la
// si gira dall'altra parte, quasi diritta (vedi mappa in physics.js)
const rovescia = (inc) => LOG.vertical && !arm.on && inc < -0.45, phiDi = (inc) => rovescia(inc) ? inc + Math.PI : inc, segno = (phi) => Math.cos(phi) < 0 ? -1 : 1;
// verso in cui la motosega si allontana dal fusto nel suo piano (1 o -1), e se a tagliare è la catena di sotto
const versoFuori = (f = fianco, phi = rig.phi) => f * segno(phi);
const latOf = () => fianco * (lat0() + (versoFuori() > 0 ? 0 : SAW.barH * Math.cos(rig.phi)));
// a mano: la barra portata dall'altro fianco del fusto lavora da lì
function fiancoTick() { if (rig.inLog() || rig.touch) return; const l = lat0() + SAW.barH / 2 * Math.cos(rig.phi); if (Math.abs(l) > 0.55 * rad && Math.sign(l) !== fianco) { fianco = Math.sign(l); fondoTick(); $('#inc').value = Math.round(incTarget * DEG) * fianco; } }
const notchOf = () => rig.voids[rig.voids.length - 1] || null;
// Profondità della tacca: 1/5 del diametro (linee guida della Provincia di Bolzano); cerniera: 1/10 (OSHA)
const NOTCH = 0.2, INC0 = 60 * Math.PI / 180;
// Cerniera da lasciare, in diametri: un decimo. Nel legno verde molto più forte degli altri (robinia) una cerniera così terrebbe su la pianta anche coi cunei:
// si lascia più sottile, quanto basta per reggere come in un frassino
let HINGE = 0.1;
const cernieraDi = (k) => 0.1 * Math.min(1, Math.sqrt(27.5e6 / species[k].sc));
const baseCut = () => { const d = sideDir(); return rig.cuts.find((c) => !c.tilted && c.cutIn > 0 && Math.abs(c.z - zTarget) < 0.013 && !rig.voids.some((v) => v.d[0] * d[0] + v.d[1] * d[1] > 0.7)); };
// Il piano inclinato passa per il fondo del taglio in piano (o, se non c'è ancora, per la profondità consigliata), alla
// quota ALTEZZA: girando la barra i due tagli si incontrano lì
function axisHeight() { return incTarget ? zTarget - fianco * pivotT * Math.tan(incTarget) : zTarget; }
// fondo del taglio in piano da questo lato. Se la barra non arriva fino in fondo il legno rimasto all'altro capo non conta: vale dove il taglio è arrivato
function fondoTick(b = rig.cuts.find((c) => !c.tilted && c.cutIn > 0 && Math.abs(c.z - zTarget) < 0.013)) {
  const d = sideDir(), g = b && grossa(), f = b && !g && b.front(d); let t = f && f.t1 < rad * 0.95 ? f.t1 : null; if (g) { const q = strisce(b, d); if (q.n > 0.25 * q.tutte) t = q.t; }
  pivotT = t != null && t < rad * 0.95 ? t : rad * (1 - 2 * NOTCH);
}
// la pianta è più larga della barra, e di parecchio: ci vogliono tacca e taglio dai due lati
const grossa = () => LOG.vertical && !pz && 2 * rad > SAW.noseX + SAW.noseR + 0.05;
// Taglio diviso in strisce larghe 1 cm nel verso d: fin dove è arrivato (t: mediana delle strisce tagliate), quante sono, e su quante c'è ancora corteccia
function strisce(c, d) {
  const k = c.ver + '/' + d[0].toFixed(3) + '/' + d[1].toFixed(3) + '/' + c.area0, o = c.str; if (o && o.k === k) return o.v; const v = striscie(c, d); c.str = { k, v }; return v;
}
function striscie(c, d) {
  const by = Math.max(0.01, 2 * c.hc), m = Math.ceil(c.G / by) * 2, F = new Float64Array(m).fill(-9), O = new Float64Array(m).fill(-9); for (let k = 0; k < c.inside.length; k++) { if (!c.inside[k]) continue; const p = c.at(k), i = Math.floor((p[1] * d[0] - p[0] * d[1]) / by + m / 2); if (i < 0 || i >= m) continue; const t = p[0] * d[0] + p[1] * d[1]; if (t > O[i]) O[i] = t; if (!c.cut[k] && t > F[i]) F[i] = t; }
  const T = []; let tutte = 0; for (let i = 0; i < m; i++) if (O[i] > rad * (1 - 2 * NOTCH)) { tutte++; if (F[i] > -9 && O[i] - F[i] > 0.012) T.push(F[i]); } T.sort((a, b) => a - b); return { t: T.length ? T[T.length >> 1] : rad, n: T.length, tutte };
}
// una decina di volte al secondo: fondo della tacca, distacco del cuneo
function notchTick(dt) {
  wedgeClock += dt;
  if (wedgeClock < 0.1) return;
  wedgeClock = 0;
  // fondo del taglio in piano da questo lato (anche con la tacca già fatta, per allargarla)
  const b = rig.cuts.find((c) => !c.tilted && c.cutIn > 0 && Math.abs(c.z - zTarget) < 0.013);
  if (!rig.inLog()) fondoTick(b);
  const ver = rig.cuts.reduce((a, c) => a + c.ver, 0);
  if (ver === pivotN) return;
  pivotN = ver;
  if (tree && tree.felled) { rig.near = null; return; }
  const v = rig.wedge();
  nearTried = false;
  if (!v) { cut.textContent = label(); return; }
  let kg = 0;
  for (const p of v.pieces) {
    const body = wedgeBody(p, profile(kind, rad), rad, species[kind].rho), group = new THREE.Group(), inner = wedgeMesh(p);
    if (!(body.m > 0.02)) continue;
    kg += body.m;
    inner.rotation.x = -Math.PI / 2;
    group.add(inner);
    group.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true));
    scene.add(group);
    pieces.push({ body, group, zRef: 0 });
  }
  // quella direzione è libera? lo dice la prova di caduta
  if (scout) { scout.T = null; scout.check = [...v.d]; }
  // tacca cambiata dopo aver cominciato il taglio di abbattimento: la cerniera si misura dal fondo nuovo
  if (tree && tree.phase === 'su' && v.d[0] * tree.d0[0] + v.d[1] * tree.d0[1] > 0.95) Object.assign(tree, { t0: v.t0, h: v.h, close: closeOf(v) });
  prune(treeG.children[0]);
  buildLog();
  doneMsg = v.pieces[0] === v ? 'Il cuneo della tacca si \u00E8 staccato (' + decimal(kg) + ' kg)' : 'Un\u2019altra fetta della tacca si \u00E8 staccata' + (kg ? ' (' + decimal(kg) + ' kg)' : '');
  status(doneMsg);
  hintHold = 3;
}
// ---------------------------------------------------------------- togliere il cuneo rimasto attaccato
// Nel fondo della tacca resta spesso una striscia di legno. Forza sul bordo del cuneo che la spezza: rig.near.F (flessione,
// vedi physics.js). Un colpo d'accetta sul bordo vale ~3 kN; la barra infilata nel taglio a catena ferma fa da leva: ~300 N
// sull'impugnatura con ~40 cm di braccio, 120 N m (stime)
const KNOCK = 3000, PRY = 120;
let nearTried = false, pryT = 0, missT = 0, halfWarn = null, sitWarn = false;
const missG = new THREE.Group(), missMat = new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.6, depthTest: false, depthWrite: false });
frameG.add(missG);
const wedgeHeld = () => LOG.vertical && !pz && !woodOn && !moving && !(tree && tree.felled) && rig.near && rig.near.done > 0.55 ? rig.near : null;
const canKnock1 = () => !!wedgeHeld() && !rig.deep(), canKnock = () => !auto && !nearTried && canKnock1();
function pullWedge(how) {
  const N = wedgeHeld();
  if (!N) return;
  if (how === 'barra' ? N.M <= PRY : N.F <= KNOCK) {
    rig.snap(N); clearMiss();
    crack(0.5, 1200); if (how !== 'barra') knock(); haptics.aBody = 25;
    return;
  }
  // troppo legno: si vede dov'è
  const w = N.rest.reduce((a, b) => b.miss > a.miss ? b : a), cm = decimal(Math.max(0.1, w.miss * 100)) + ' cm';
  showMiss(N);
  doneMsg = 'Ancora attaccato: ' + (w.slot.tilted ? 'al taglio inclinato' : 'al taglio in piano') + ' mancano ' + cm + ' (in arancione)' + (how === 'barra' && N.F <= KNOCK ? ' \u00B7 Con la barra non cede: esci e tocca Togli il cuneo' : ' \u00B7 Taglia ancora l\u00EC');
  status(doneMsg); hintHold = 6;
  if (how !== 'barra' || N.F > KNOCK) nearTried = true;
  cut.textContent = label();
}
function clearMiss() { missG.traverse((o) => o.geometry && o.geometry.dispose()); missG.clear(); missT = 0; }
// il legno ancora da tagliare, a strisce spesse 2 cm, visibile attraverso il fusto
function showMiss(N) {
  clearMiss(); missT = 6;
  for (const { slot, cells } of N.rest) {
    const { N: n, G, hc } = slot, pos = [], H = 0.01, has = new Set(cells);
    for (const k of cells) {
      if (k % n && has.has(k - 1)) continue;
      let e = k; while ((e + 1) % n && has.has(e + 1)) e++;
      const x0 = -G + (k % n) * hc, x1 = -G + (e % n + 1) * hc, y0 = -G + Math.floor(k / n) * hc, y1 = y0 + hc;
      const q = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      q([x0, y0, H], [x1, y0, H], [x1, y1, H], [x0, y1, H]);
      q([x0, y1, -H], [x0, y1, H], [x0, y0, H], [x0, y0, -H]); q([x1, y0, -H], [x1, y0, H], [x1, y1, H], [x1, y1, -H]);
      if (!has.has(k - n)) q([x0, y0, -H], [x1, y0, -H], [x1, y0, H], [x0, y0, H]);
      if (!has.has(k + n)) q([x1, y1, -H], [x0, y1, -H], [x0, y1, H], [x1, y1, H]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const m = onPlane(new THREE.Mesh(g, missMat), slot); m.renderOrder = 50; m.frustumCulled = false; missG.add(m);
  }
}
// dove si batte per far saltare il cuneo della tacca: alle due estremità, di fianco al fusto, spingendo di traverso
function knockSpots() {
  const N = wedgeHeld(), d = N.d, out = [];
  for (const q of [1, -1]) for (let az = 85; az > 10; az -= 5) {
    const c = Math.cos(az * Math.PI / 180) * rad, k = Math.sin(az * Math.PI / 180) * rad * q, x = d[0] * c - d[1] * k, y = d[1] * c + d[0] * k; let n = 0, sum = 0;
    for (let z = 0.02; z < 1.7; z += 0.01) if (inVoid(N, x * 0.93, y * 0.93, z)) { n++; sum += z; }
    if (n > 1) { out.push({ W: fromLog(x, y, sum / n), D: new THREE.Vector3(d[1] * q, 0, d[0] * q) }); break; }
  }
  return out;
}
// il dito è sul cuneo? Primo punto della corteccia sotto il dito, nello spazio del fusto
const wRay = new THREE.Raycaster(), wP = new THREE.Vector2(), wO = new THREE.Vector3(), wD = new THREE.Vector3();
function onWedge(e) {
  const N = wedgeHeld();
  if (!N || rig.deep()) return false;
  wRay.setFromCamera(wP.set(e.clientX / vw() * 2 - 1, 1 - e.clientY / vh() * 2), camera);
  frameG.worldToLocal(wO.copy(wRay.ray.origin)); frameG.worldToLocal(wD.copy(wRay.ray.origin).add(wRay.ray.direction)).sub(wO);
  const a = wD.x ** 2 + wD.y ** 2, b = wO.x * wD.x + wO.y * wD.y, c = wO.x ** 2 + wO.y ** 2 - rad * rad, q = b * b - a * c;
  if (q < 0 || a < 1e-9) return false;
  const t = (-b - Math.sqrt(q)) / a, x = wO.x + wD.x * t, y = wO.y + wD.y * t, z = wO.z + wD.z * t;
  return t > 0 && x * N.d[0] + y * N.d[1] > N.t0 && inVoid(N, x, y, z);
}
// mentre chi taglia lavora con un attrezzo un tocco sulla motosega (com'è disegnata) gliela fa riprendere; altrove si gira la vista
const toolTouch = (e) => {
  if (!tools.busy) return false;
  const q = toPx(new THREE.Vector3(-0.2, 0.07, -0.08).applyMatrix4(barG.matrixWorld)); if (Math.hypot(e.clientX - q[0], e.clientY - q[1]) < Math.max(48, 0.2 * planePx().up)) tools.cancel();
  return true;
};
const wedgeLoose = () => { const N = wedgeHeld(); return !!N && N.F <= KNOCK; };
function wedgeTick(dt, tilt) {
  if (missT > 0) { missT -= dt; missMat.opacity = Math.min(1, missT) * (0.45 + 0.25 * Math.sin(missT * 7)); if (missT <= 0) clearMiss(); }
  // leva con la barra: catena ferma, barra in uno dei due tagli, joystick destro tenuto di lato
  const N = wedgeHeld(), pry = N && !auto && rig.deep() && (rig.slot === N.a || rig.slot === N.b) && rig.v < 1 && Math.abs(tilt) > 0.6;
  if (!pry) pryT = 0;
  else if (pryT >= 0 && (pryT += dt) > 0.5) { pryT = -1; pullWedge('barra'); }
  // taglio inclinato quasi passante: il legno rimasto deve tenere il peso che spinge lungo il taglio (vedi physics.js)
  if (LOG.vertical && !pz && !rig.treeW && rig.slot && rig.slot.tilted && rig.slot.p > 0.8) rig.treeW = makeTree({ h: rig.slot.z, t0: rad * 0.95, close: 0.02, d: [1, 0] }, rig.slot.z).m * 9.81;
  // la pianta sta per sedersi sulla barra
  if (tree && tree.phase === 'su' && tree.sits && !auto && rig.slot === tree.cut && rig.inLog() && !rig.stuck) {
    if (!sitWarn) haptics.aBody = 25;
    sitWarn = true; warn('La pianta sta per sedersi sulla barra: ' + (canWedge() ? 'tocca Batti il cuneo' : 'tirala fuori adesso, joystick sinistro ' + outWord()), 0.5);
  } else if (!tree || !tree.sits) sitWarn = false;
  // oltre metà fusto senza tacca
  const sl = rig.slot;
  if (LOG.vertical && !pz && !auto && !tree && sl && !sl.sep && sl.p > 0.5 && halfWarn !== sl && !rig.voids.length) {
    halfWarn = sl; haptics.aBody = 25;
    warn('Oltre met\u00E0 fusto: per la tacca bastavano ' + decimal(200 * rad * NOTCH) + ' cm \u00B7 Se continui la pianta cade dove pende', 4);
  }
}
// Taglio di abbattimento: il taglio in piano vicino al fondo della tacca che lascia la cerniera più sottile
function backCut() {
  const v = notchOf();
  if (!v) return null;
  let best = null;
  for (const c of rig.cuts) {
    if (c.tilted || c.z < v.h - 0.03 || c.z > v.h + 0.15 || !c.cutIn) continue;
    const q = section(c, v.d, v.t0);
    if (q.open < 4e-4) continue;
    if (!best || q.t < best.q.t) best = { slot: c, q };
  }
  return best && best.q.t < rad * 1.45 ? best : null;
}
const hinge = () => tree && !tree.felled && rig.slot === tree.cut ? tree.t : null;
// ---------------------------------------------------------------- caduta (fisica in fall.js)
const closeOf = (v) => v.close ?? Math.atan(Math.abs(v.A[0] * v.d[0] + v.A[1] * v.d[1]) / v.A[2]) + Math.atan(Math.abs(v.B[0] * v.d[0] + v.B[1] * v.d[1]) / v.B[2]);
function makeTree(v, z, cutK = 0) {
  // la fessura si ferma ai nodi: a 2,5-4,5 m dal taglio, a caso (stima da foto di fusti spaccati)
  return new TreeFall({ r: rad, H: TREE.H, hb: z, h: v.h, kind, sp: species[kind], rAt: trunkR, crown: crownL, cutK, kerf: 2 * KH, barT: SAW.bar - 3e-4, stop: 2.5 + 2 * rand(),
    lean: leanV[0] * v.d[0] + leanV[1] * v.d[1], side: -leanV[0] * v.d[1] + leanV[1] * v.d[0], t0: v.t0, close: closeOf(v) });
}
function newTree(v, cutSlot, cutK = 0) {
  // piano inclinato: la quota è quella del taglio sotto il perno
  tree = makeTree(v, cutSlot.z + cutK * v.t0, cutK);
  Object.assign(tree, { d: v.d, d0: v.d, cut: cutSlot, slot: null, felled: false, org: [0, 0], roll: new THREE.Quaternion() });
  const f = lav && lav.win.rope; if (f && f.L0 > 0 && !f.back) tree.fune = f; // la fune del verricello è già legata
}
// la pianta si divide dal ceppo (solo nel disegno, finché la cerniera tiene)
function splitTree() {
  tree.slot = tree.cut;
  tree.cut.split = true;
  if (tree.cut.tilted) fib = [];
  else { tree.cut.hinge = true; if (tree.cut.sec) { tree.cut.etichetta(); tree.cut.ver++; } makeFibres(tree.cut); }
  buildLog();
}
// bordo posteriore della barra dentro il taglio di abbattimento, lungo la direzione della tacca (null se è fuori)
function barBack() {
  if (!tree || rig.slot !== tree.cut || !rig.inLog()) return null;
  let q = null;
  for (const w of rig.W) if (Math.hypot(w.x, w.y) < rad) { const a = w.x * tree.d0[0] + w.y * tree.d0[1]; if (q == null || a < q) q = a; }
  return q;
}
const roomBack = () => { const b = barBack(); return b == null ? 1 : Math.max(0, rad + b); };
const turned = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
// ---------------------------------------------------------------- urti con le piante vicine (fisica in urti.js)
// vicine in piedi, più quello che c'è già a terra, visti dalla pianta che cade
function around(drawn) {
  const me = bosco.active, near = [], logs = [];
  for (const t of bosco.trees) {
    if (t === me) continue;
    const x = t.x - me.x, y = me.z - t.z, l = Math.hypot(x, y);
    for (const q of t.logs || []) logs.push({ r: q.r, a: [q.a[0] - me.x, me.z - q.a[1], q.a[2]], b: [q.b[0] - me.x, me.z - q.b[1], q.b[2]] });
    if (t.state !== 'su' || (drawn && !t.g) || l > TREE.H + 3) continue;
    const o = { kind: t.kind, r: t.d / 200, H: heightOf(t.d), c0: SHAPE[t.kind].c0 * heightOf(t.d) };
    if (!t.parts) t.parts = { kind: t.kind, branches: treeParts(o, t.seed).branches };
    const N = neighbour({ x, y }, o, t.parts, t.lean, species[t.kind]);
    N.tree = t; N.dist = l;
    if (t.lost) for (const b of N.br) if (t.lost.has(b.i)) b.broken = true;
    near.push(N);
  }
  return [near, logs];
}
function startUrti(T) {
  const own = cur(), [near, logs] = around(true);
  T.urti = new Urti(T, near, { P: treeParts(own, 11 + kind), o: own, lean: leanV }, logs);
  T.near = near;
}
const quN = new THREE.Quaternion(), quU = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), axN = new THREE.Vector3();
function drawNear(T, dt) {
  const U = T.urti;
  for (const [e, k, N, b] of U.events) {
    if (e === 'ramo') {
      if (rand() < 0.45) crack(0.2 + 0.12 * k, 900 + 900 * rand());
      const t = N && N.tree, G = t ? t.g.children[0] : treeG, i = t ? 3 : 2;
      breakBranch(G.children[i], G.children[i + 1], b.i);
      if (t) (t.lost = t.lost || new Set()).add(b.i);
      const p = t ? N.at(b.p) : U.world(b.p);
      bosco.litter(p[0] + bosco.active.x, p[2], bosco.active.z - p[1], t ? t.kind : kind, b.L);
    } else if (e === 'urto') { thud(Math.min(2, k / 2500)); crack(0.5, 500); haptics.aBody = 25; }
    else if (e === 'cima') crack(0.7, 1300);
    else if (e === 'sradica') { crack(1.2, 260); boom(0.5); bosco.plate(N.tree, N.e); doneMsg = SPECIE[N.tree.kind] + (/a$/.test(SPECIE[N.tree.kind]) ? ' vicina investita' : ' vicino investito') + ': le radici cedono'; status(doneMsg); hintHold = 2; }
    else if (e === 'terra2') { boom(Math.min(1.4, k / 4)); haptics.aBody = 40; }
  }
  U.events.length = 0;
  if (T.phase === 'fermo') U.idle(dt);
  for (const N of T.near) {
    const a = Math.hypot(N.al[0], N.al[1]), I = N.tree.g && N.tree.g.children[0];
    if (!I) continue;
    if (a > 1e-5) I.quaternion.copy(quN.setFromAxisAngle(axN.set(-N.al[1] / a, 0, -N.al[0] / a), a)).multiply(quU); else I.quaternion.copy(quU);
    if (N.phase === 'giu' && N.tree.state === 'su') fallen(N);
  }
  // cavo del verricello
  cable.visible = !!(T.pull && T.pull.x != null); // senza operatore: con lui la fune è quella vera (tiro.js)
  if (cable.visible) {
    const p = U.world([0, 0, 0.3]), q = cable.geometry.attributes.position;
    q.setXYZ(0, p[0], p[2], -p[1]); q.setXYZ(1, p[0] - T.d[0] * 16, 0.5, -(p[1] - T.d[1] * 16)); q.needsUpdate = true;
  }
}
const cable = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: 0x9aa0a4 }));
cable.frustumCulled = false; cable.visible = false;
scene.add(cable);
// una vicina sradicata resta a terra: per le prossime piante è un ostacolo
function fallen(N) {
  const t = N.tree, w = (p) => [p[0] + bosco.active.x, bosco.active.z - p[1], p[2]];
  t.state = 'giu';
  const a = N.at([0, 0, 0.3]), b = N.at([0, 0, N.o.H * 0.9]);
  t.logs = [{ r: t.d / 200, a: w([a[0], a[1], Math.max(0.1, a[2])]), b: w([b[0], b[1], 0.1]) }];
}
// ceppo e fusto della pianta abbattuta, nelle coordinate del bosco
function logsOf(T) {
  const me = bosco.active, w = (l) => { const p = T.at(0, l); return [me.x + T.org[0] + T.d[0] * p[0], me.z - T.org[1] - T.d[1] * p[0], Math.max(0.05, p[1])]; };
  return [{ r: rad, a: [me.x, me.z, T.hb - rad], b: [me.x, me.z, T.hb - rad] }, { r: rad, a: w(0), b: w((TREE.H - T.hb) * 0.9) }];
}
// Da che parte farla cadere: la pagina prova davvero la caduta, con la stessa fisica e la cerniera giusta (1/10), a passi
// di 15°, cominciando dalle direzioni dove il fusto passa più lontano dalle vicine. Buona: arriva a terra senza restare impigliata né sradicare nessuno e spezzando meno di 15 rami
const dirOf = (deg) => [-Math.sin(deg * Math.PI / 180), Math.cos(deg * Math.PI / 180)];
let scout = null;
function clearance(d) { return corridor(d) + 8 * (d[0] * leanV[0] + d[1] * leanV[1]); }
// quanto passa lontano dalle vicine il fusto che cade nel verso d (m)
function corridor(d) {
  let c = 9;
  for (const t of bosco.trees) {
    if (t === bosco.active || t.state !== 'su') continue;
    const x = t.x - bosco.active.x, y = bosco.active.z - t.z, s = x * d[0] + y * d[1];
    if (s > 0.5 && s < 0.8 * TREE.H) c = Math.min(c, Math.abs(-x * d[1] + y * d[0]) - 0.05 * s);
  }
  return c;
}
function startScout() {
  scout = gara && gara.p ? { list: [], best: null, done: true, T: null, check: null, win: null, seen: {} } : { list: Array.from({ length: 24 }, (_, i) => 15 * i).map((a) => [a, clearance(dirOf(a))]).sort((a, b) => b[1] - a[1]).map((v) => v[0]), best: null, done: false, T: null, check: null, win: null, seen: {} };
}
// Per il verricello: prova le direzioni date (gradi di LATO) una dopo l'altra, finché una è libera. Le prove già fatte si ricordano
function seekFall(list) {
  if (!scout) startScout();
  return scout.win = { list: list.slice(), best: null, done: !list.length, seen: scout.seen };
}
// Le prove le fa un altro filo (prova-worker.js); se il browser non lo permette le fa la pagina, a pezzetti di 4 ms per immagine
let filo = null, filoOk = false; const aspetta = new Map();
function apriFilo() {
  if (filo !== null) return; filo = false;
  try {
    const w = new Worker(new URL(ver('./prova-worker.js'), import.meta.url), { type: 'module' }), via = () => { filo = false; filoOk = false; w.terminate(); for (const P of aspetta.values()) P.solo = true; aspetta.clear(); };
    w.onmessage = ({ data: q }) => { if (q.pronto) { filoOk = true; return; } const P = aspetta.get(q.id); if (!P) return; aspetta.delete(q.id); if (q.guasto) P.solo = true; else P.esito = q.esito; };
    w.onerror = (e) => { e.preventDefault(); via(); }; w.onmessageerror = via; filo = w; setTimeout(() => { if (!filoOk && filo) via(); }, 8000);
  } catch { filo = false; }
}
let provaN = 0;
// prova di caduta nel verso d; esito quando è pronta
class ProvaD {
  constructor(d, tirata) {
    const me = bosco.active, o = cur(), logs = [], near = [], chi = this.chi = []; const T = makeTree({ d, h: 0.4, t0: rad * 0.6, close: Math.PI / 3 }, 0.42);
    for (const t of bosco.trees) {
      if (t === me) continue; const x = t.x - me.x, y = me.z - t.z, l = Math.hypot(x, y), H = heightOf(t.d);
      for (const q of t.logs || []) logs.push({ r: q.r, a: [q.a[0] - me.x, me.z - q.a[1], q.a[2]], b: [q.b[0] - me.x, me.z - q.b[1], q.b[2]] });
      if (t.state !== 'su' || l > TREE.H + 3) continue; near.push({ x, y, o: { kind: t.kind, r: t.d / 200, H, c0: SHAPE[t.kind].c0 * H }, seme: t.seed, lean: [t.lean[0], t.lean[1]], sp: species[t.kind], persi: t.lost ? [...t.lost] : null }); chi.push([t, l]);
    }
    this.m = { o, seme: 11 + kind, d, lean: [leanV[0], leanV[1]], hb: 0.42, sp: species[kind], t: { h: 0.4, t0: rad * 0.6, close: T.close, kerf: T.kerf, stop: T.stop, spess: 2 * rad * HINGE, largo: 1.9 * rad }, near, logs, tirata: !!tirata };
    this.esito = null; apriFilo(); if (filo) { this.id = ++provaN; aspetta.set(this.id, this); filo.postMessage({ id: this.id, m: this.m }); } else this.solo = true;
  }
  // va avanti, se la fa la pagina. Vero quando è finita
  finita(ms) {
    if (this.esito || !this.solo) return !!this.esito; const t0 = performance.now(); if (!this.P) { this.P = new Prova(this.m); return false; }
    while (performance.now() - t0 < ms) if (this.P.step()) { this.esito = this.P.esito; break; } return !!this.esito;
  }
}
function scoutTick() {
  const S = scout, W = S && S.win && !S.win.done ? S.win : null;
  if (!S || (S.done && !S.check && !W) || (tree && tree.phase !== 'su') || (rig.contact && !filo)) return;
  if (!S.T) {
    if (W && !S.check) { // già provata?
      const a = W.list[0], q = S.seen[a]; if (q) { if (q.ok) W.best = a; else W.list.shift(); W.done = q.ok || !W.list.length; return; }
    }
    S.job = S.check ? 'nota' : W ? 'fune' : 'giro'; S.d = S.check || dirOf(W ? W.list[0] : S.list[0]); S.a = W ? W.list[0] : S.list[0]; S.T = new ProvaD(S.d, S.job === 'fune' || S.job === 'nota' && !!lav && !!lav.win.rope && lav.win.rope.L0 > 0 && !lav.win.rope.back); return;
  }
  const P = S.T; if (!P.finita(4)) return;
  S.T = null; const { down, up, broke, hd } = P.esito, chi = hd >= 0 ? P.chi[hd] : null, quale = chi ? SPECIE[chi[0].kind].toLowerCase() + ' ' + chi[0].d + ' a ' + Math.round(chi[1]) + ' m' : '';
  if (S.job === 'nota') {
    S.check = null;
    if (!down && chi) { doneMsg = 'Attento: di l\u00E0 resterebbe impigliata in ' + quale + (S.best ? ' \u00B7 Ricomincia e prova ATTORNO ' + S.best.a + '\u00B0' : ''); status(doneMsg); hintHold = 7; }
    else if (up) { doneMsg = 'Attento: di l\u00E0 butterebbe gi\u00F9 anche una pianta vicina'; status(doneMsg); hintHold = 7; }
    return;
  }
  const ok = down && !up && broke < 15;
  if (S.job === 'fune') { S.seen[S.a] = { ok, why: ok ? '' : up ? 'butterebbe gi\u00F9 anche una pianta vicina' : !down && chi ? 'resterebbe impigliata in ' + quale : down ? 'spezzerebbe molti rami alle vicine' : 'non cadrebbe' }; return; }
  S.list.shift(); if (ok) S.seen[S.a] = { ok: true, why: '' };
  if (down && !up && (!S.best || broke < S.best.broke)) S.best = { a: S.a, broke };
  if (!S.list.length || (S.best && S.best.broke < 15)) S.done = true;
}
function pathText() {
  if (!scout || gara && gara.p) return ''; // in una prova la via libera è verso il paletto
  if (scout.best && scout.done) return ' \u00B7 Via libera provata: ATTORNO ' + scout.best.a + '\u00B0' + (scout.best.broke >= 15 ? ' (spezzando molti rami)' : '');
  return scout.done ? ' \u00B7 Da qui non c\u2019\u00E8 una via libera: comincia da una pianta sul bordo' : ' \u00B7 Cerco una via libera\u2026';
}
function treeTick(dt) {
  if (tree && tree.phase !== 'su') { rig.treeN = 0; moveTree(dt); return; }
  if (pivotT2 !== pivotN) {
    pivotT2 = pivotN;
    const b = backCut();
    if (b) {
      if (!tree) newTree(notchOf(), b.slot);
      if (tree.cut === b.slot || !tree.slot) {
        tree.cut = b.slot;
        if (!tree.slot) tree.hb = b.slot.z;
        tree.hinge(b.q.t, b.q.w, { S2: b.q.S2, S3: b.q.S3, slope: b.q.slope, strapA: b.q.strapA, strapQ: b.q.strapQ });
        if (tree.slot) makeFibres(tree.cut);
      }
    }
  }
  if (tree) moveTree(dt);
}
// quota più bassa del taglio nel fusto
function lowest(sl) {
  let z = 9;
  for (let k = 0; k < sl.inside.length; k += 3) if (sl.inside[k]) z = Math.min(z, sl.at(k)[2]);
  return z;
}
// Tagliata tutta, senza cerniera (o senza tacca): la pianta va dove pende, senza niente che la guidi
function dropTree(sl, why) {
  alarmT = soilT = 0;
  let x = leanV[0], y = leanV[1];
  if (tree) { const k = tree.th * tree.Lc / tree.gc; x += k * tree.d0[0]; y += k * tree.d0[1]; }
  if (tree && tree.fune && tree.fune.T > 100) { const F = tree.towF(tree.tieAt()), k = (tree.fune.h - tree.hb) / (tree.m * 9.81 * tree.gc), d = tree.d; x += k * (F[0] * d[0] - F[1] * d[1]); y += k * (F[0] * d[1] + F[1] * d[0]); } // la fune tira dalla sua parte
  const l = Math.hypot(x, y) || 1e-9, d0 = tree ? tree.d0 : null, wedge = tree ? tree.wedge : 0, slot = tree ? tree.slot : null;
  // taglio inclinato: pendenza del piano (verso monte). Se è ripido il fusto scivola giù lungo il taglio e la cima resta
  // indietro, quindi di solito cade verso monte; quando pende molto a valle va di là. Lo dice una prova veloce
  const E = sl.E, grad = sl.tilted ? [-E[6] / E[8], -E[7] / E[8]] : [0, 0], g = Math.hypot(...grad), base = { h: sl.z, t0: rad * 0.95, close: 0.02 };
  let d1 = [x / l, y / l], k = grad[0] * d1[0] + grad[1] * d1[1];
  if (g > 0.45) {
    d1 = [grad[0] / g, grad[1] / g]; k = g;
    const P = makeTree({ ...base, d: d1 }, sl.z + g * base.t0, g);
    P.hinge(0, 0); P.th = P.th0 = P.lean * 0; P.release();
    for (let i = 0; i < 480 && Math.abs(P.th) < 0.25; i++) P.step(1 / 60);
    if (P.th < 0) { d1 = [-d1[0], -d1[1]]; k = -g; }
  }
  newTree({ ...base, d: d1 }, sl, k);
  Object.assign(tree, { blind: why, notch: d0, wedge, slot, slant: g });
  tree.hinge(0, 0);
  if (tree.slides()) {
    tree.go(); tree.om = 0;
    if (bosco) startUrti(tree);
    splitTree(); tree.release();
    crack(0.5, 500);
    return;
  }
  // col baricentro ancora sopra il ceppo resterebbe in bilico: la fa partire una spinta di vento, giusto quanto basta
  const T = tree, need = (T.pivot - T.qc) / T.Lc;
  if (need > 0) T.om = 1.1 * need * Math.sqrt(T.m * 9.81 * T.Lc / T.Ih);
  tree.go();
}
// Il piede che striscia per terra scava un solco (solco.js) e raschia: dove sta il bordo più basso del taglio e quanto è largo dove entra nel terreno
const striscia = { x: 0, z: 0, v: 0, on: false, L: 0 };
function segnaSolco(T, dt) {
  if (!bosco || !dt) return; const S = bosco.solco, P = striscia, a = T.at(T.r, T.foot(T.r)), b = T.at(-T.r, T.foot(-T.r)), q = a[1] < b[1] ? a : b, d = T.d;
  if (T.X == null || q[1] > 0.03 || T.th > 1.38 || T.hung) { if (P.on) S.stacca(); P.on = false; raschio(0); return; }
  const s = Math.sin(T.th), c = Math.cos(T.th), h = Math.max(-q[1], 0.025), r0 = T.r - h / Math.max(s, 0.05), w = r0 > 0 ? Math.sqrt(T.r * T.r - r0 * r0) : T.r, in2 = clamp2(0.5 * (h * c / Math.max(s, 0.05) - h * s / Math.max(c, 0.1)), 0, T.r * c);
  const t = q[0] - in2, X = T.org[0] + d[0] * t, Z = -(T.org[1] + d[1] * t), g = P.on ? Math.hypot(X - P.x, Z - P.z) : 0; P.v += (g / dt - P.v) * Math.min(1, dt * 8); P.x = X; P.z = Z; P.on = true;
  bosco.solcoDi = bosco.active; S.segna(...bosco.back(X, Z), clamp2(w, 0.06, 0.34)); S.ombra(X, Z, T.r, d[0], -d[1], c / Math.max(s, 0.1)); raschio(P.v, T.m);
  // ogni tanto un rametto o una radice sotto il piede si spezza, e la terra cede a scatti
  P.L += g; if (P.L > 0.22) { P.L = -0.25 * rand(); crack(0.1 + 0.14 * rand(), 900 + 1200 * rand()); haptics.aBody = Math.max(haptics.aBody, 5 + 6 * rand()); }
}
// legno che raschia la terra: fruscio basso più foglie, forte quanto va veloce
let rasch = null;
function raschio(v, m = 400) {
  if (!audible || !actx) return; const on = v > 0.015; if (!rasch) { if (!on) return; noise(0.01, 'lowpass', 100, 1, 1e-4, 0.01); const n = actx.createBufferSource(), a = actx.createBiquadFilter(), b = actx.createBiquadFilter(), ga = actx.createGain(), gb = actx.createGain(); n.buffer = noiseB; n.loop = true; a.type = 'lowpass'; a.frequency.value = 240; a.Q.value = 0.8; b.type = 'bandpass'; b.frequency.value = 2400; b.Q.value = 0.5; ga.gain.value = gb.gain.value = 0; n.connect(a).connect(ga).connect(actx.destination); n.connect(b).connect(gb).connect(actx.destination); n.start(); rasch = { ga, gb }; }
  const k = Math.min(1, v / 0.45), u = k * (0.75 + 0.5 * Math.random()), t = actx.currentTime; rasch.ga.gain.setTargetAtTime(on ? 0.95 * u * Math.min(1.3, 0.5 + m / 1200) : 0, t, 0.06); rasch.gb.gain.setTargetAtTime(on ? 0.075 * u : 0, t, 0.05);
}
const fallM = new THREE.Matrix4(), fallQ = new THREE.Quaternion(), fallAx = new THREE.Vector3(), fallP = new THREE.Vector3(), fallT = new THREE.Matrix4(), fallS = new THREE.Quaternion();
const angOf = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) * 180 / Math.PI;
const sideName = (a) => a > 0 ? 'a sinistra' : 'a destra';
function moveTree(dt) {
  if (tree.phase === 'su' && tree.t < 1.5e-3 && !tree.strapA) dropTree(tree.cut, 'cerniera');
  const T = tree;
  if (T.phase === 'su' && T.t > 0.8 * rad && !T.wedged && !T.cu.list.length && !T.strapA && T.load(0) < 0 && !T.pole && !T.sw) return;
  const was = T.phase, held = T.held;
  if (bosco && T.phase === 'cerniera' && !T.urti) startUrti(T);
  T.step(dt, barBack());
  rig.treeN = T.phase === 'su' ? T.barN : 0;
  if (T.phase === 'su' && T.held && !held) { doneMsg = 'Il lembo dietro tiene ferma la pianta: con calma porta la cerniera a misura, poi taglia il lembo da dietro'; status(doneMsg); hintHold = 3; }
  if (!T.slot && (Math.abs(T.th) > 0.002 || T.phase !== 'su')) splitTree();
  if (T.events.some((e) => e[0] === 'traverso')) { crack(1.2, 700); return dropTree(T.cut, 'fune'); }
  for (const [e, k] of T.events) {
    gara.event(e, k, T);
    if (e === 'cuneo') knock();
    else if (e === 'siede') { const v = clamp2(k / 0.6, 0, 1); if (v > 0.08) { thud(0.5 * v); crack(0.25 * v, 420); haptics.aBody = 6 + 22 * v; } } // dondolando torna a sedersi sul taglio
    else if (e === 'scivola') { crack(0.6, 500); thud(0.8); doneMsg = 'Il piede scivola gi\u00F9 dal ceppo'; status(doneMsg); hintHold = 3; }
    else if (e === 'lembo') crack(0.8, 900);
    else if (e === 'parte' || e === 'spacco') {
      camWant = true; camSide = Math.sin(LOG.psi) * T.d[0] * -1 + Math.cos(LOG.psi) * T.d[1] >= 0 ? 1 : -1;
      startFlee(T, e === 'parte' ? turned(T.d, T.turn || 0) : T.d);
      if (e === 'parte') { crack(0.5, 500); T.d = turned(T.d, T.turn || 0); doneMsg = T.blind === 'fune' ? 'La fune tira di traverso: la cerniera si strappa da un lato e la pianta va dove la tira' : T.blind === 'cerniera' ? 'Cerniera tagliata tutta: la pianta cade dove vuole lei' : lav && lav.win.w && T.fune && lav.win.away() ? 'La pianta parte: molla la fune e guardala' : T.slides() ? 'Tagliata tutta in pendenza: il fusto scivola gi\u00F9 dal ceppo, stai lontano' : 'La pianta parte: togli la barra e allontan\u00E0ti di lato'; }
      else {
        crack(1.3, 600); crack(1.2, 1500); haptics.aBody = 40;
        doneMsg = T.fune && T.fune.T > 300 ? 'Il fusto si spacca! ' + (T.qc > T.t0 ? 'La pianta pende gi\u00E0 in avanti e la' : 'La') + ' fune tirava ' + Math.round(T.fune.T / 98.1) * 10 + ' kg col legno rimasto ancora spesso ' + decimal(k * 100) + ' cm: ' + (T.qc > T.t0 ? 'da questa parte la fune va lasciata lenta' : 'prima poco tiro, il resto dopo la cerniera') : 'Il fusto si spacca! La pianta tira in avanti e il legno rimasto (' + decimal(k * 100) + ' cm) \u00E8 troppo spesso per piegarsi';
        makeSlab();
        T.felled = true;
        rig.gone.push([T.hb + KH, LOG.end]);
      }
      status(doneMsg); hintHold = 3;
    }
    else if (e === 'fessura') { crack(0.9, 700 + 900 * rand()); }
    else if (e === 'schianto') { slabRows(); crack(1.3, 500); crack(1.1, 1300); thud(1.5); haptics.aBody = 60; }
    else if (e === 'lato') { crack(0.9, 1000); doneMsg = T.urti && T.urti.near.some((N) => Math.hypot(...N.al) > 0.004) ? 'La chioma tocca una vicina, che la spinge ' + sideName(k) : 'La cerniera non regge pi\u00F9 di traverso: la pianta scappa ' + sideName(k); status(doneMsg); hintHold = 3; }
    else if (e === 'fibre') crack(0.35 + 2 * k, 1400);
    else if (e === 'chiusa') crack(0.9, 700);
    else if (e === 'strappo') {
      crack(1.2, 900); crack(1, 1800);
      T.cut.torn = 1;
      if (!T.cut.sep) T.cut.tear();
      buildLog();
      T.felled = true;
      if (T.slot && T.slot.tilted) rig.above = T.slot.plane; else rig.gone.push([T.hb + KH, LOG.end]);
    } else if (e === 'ramo') { if (rand() < 0.5) crack(0.25 + 0.1 * k, 1100 + 900 * rand()); }
    else if (e === 'terra') { boom(Math.min(1.6, k / 4)); haptics.aBody = 60; if (T.hung || T.th > 1.2) doneMsg = T.hung ? 'La cima tocca terra, il fusto resta appeso alla lamina' : 'La pianta \u00E8 a terra'; }
  }
  T.events.length = 0;
  if (T.loose) looseTree(T);
  if (T.urti) drawNear(T, dt);
  if (T.phase !== 'su' && T.phase !== 'fermo') fallTime += dt;
  if (was !== 'fermo' && T.phase === 'fermo') {
    const from = T.notch || T.d0, a = angOf(from, T.d), deg = Math.abs(a), kg = Math.round(T.m) + ' kg';
    const dir = deg < 1 ? 'nella direzione della tacca' : 'a ' + decimal(deg) + '\u00B0 ' + sideName(a) + ' della direzione della tacca';
    doneMsg = 'Pianta a terra ' + dir + ' in ' + decimal(fallTime) + ' s \u00B7 ' + kg + (deg > 6 && T.urti && T.urti.broke > 3 ? ' \u00B7 Deviata dalle piante che ha toccato' : deg > 6 ? ' \u00B7 Pendeva di lato: serve una cerniera intera, pi\u00F9 spessa dalla parte opposta' : '') + ' \u00B7 Ora puoi farla a pezzi';
    const hd = T.urti && T.urti.holder;
    if (T.near && T.near.some((N) => N.phase !== 'su')) doneMsg += ' \u00B7 Ha sradicato una vicina';
    if (T.slant > 0.1 && T.blind) doneMsg = 'Taglio inclinato di ' + Math.round(Math.atan(T.slant) * 180 / Math.PI) + '\u00B0 passato da parte a parte: ' + (T.slides() ? 'il fusto \u00E8 scivolato gi\u00F9 dal ceppo' : 'la pianta \u00E8 caduta dove pendeva') + ' \u00B7 Per la tacca fermati a 1/5 del diametro \u00B7 Ora puoi farla a pezzi';
    if (T.lodged) doneMsg = 'Impigliata' + (hd ? ' in ' + SPECIE[hd.tree.kind].toLowerCase() + ' ' + hd.tree.d + ' a ' + Math.round(hd.dist) + ' m' : '') + ', ferma a ' + Math.round(T.th * 180 / Math.PI) + '\u00B0 \u00B7 Non andarci sotto e non tagliare la pianta che la regge: tira via il piede col ' + (lav ? lav.win.meglio() : 'verricello');
    else if (T.slant > 0.1 && T.blind) { /* gi\u00E0 detto */ }
    else if (T.blind === 'tacca') doneMsg = 'Senza tacca la pianta \u00E8 caduta dove pendeva: serve la tacca per decidere la direzione \u00B7 Ricomincia';
    else if (T.blind === 'cerniera') doneMsg = 'Senza cerniera niente guida la pianta: \u00E8 caduta a ' + Math.round(deg) + '\u00B0 dalla tacca, dove pendeva \u00B7 Lascia sempre 1/10 del diametro \u00B7 Ricomincia';
    if (T.chair) doneMsg = 'Fusto spaccato per ' + decimal(T.c) + ' m (\u00ABbarber chair\u00BB): il piede \u00E8 scattato indietro a ' + decimal(T.kick || 0) + ' m/s, ora \u00E8 a ' + decimal(T.at(-rad, 0)[1]) + ' m da terra \u00B7 Se pende in avanti entra di punta e lascia un lembo dietro \u00B7 Ricomincia';
    if (T.blind === 'fune' && !T.lodged) doneMsg = 'La fune tirava di traverso e la cerniera si \u00E8 strappata: la pianta \u00E8 caduta a ' + Math.round(deg) + '\u00B0 dalla tacca \u00B7 Ancorati nel verso della tacca, o usa la carrucola';
    if (lav) doneMsg += lav.win.after();
    status(doneMsg); hintHold = 9;
  }
  if (!T.slot) return;
  // rotazione attorno all'asse orizzontale di traverso alla caduta, poi quella di lato e la posizione del piede
  const d = T.d, p = T.at(0, 0);
  fallQ.setFromAxisAngle(fallAx.set(-d[1], d[0], 0), T.th);
  if (T.sg) fallQ.multiply(fallS.setFromAxisAngle(fallAx.set(d[0], d[1], 0), -T.sg));
  fallQ.multiply(T.roll);
  fallM.compose(fallP.set(T.org[0] + d[0] * p[0], T.org[1] + d[1] * p[0], p[1]), fallQ, ONE).multiply(fallT.makeTranslation(0, 0, -T.hb));
  fallG.matrix.copy(fallM);
  fallG.matrixWorldNeedsUpdate = true;
  urtoUomo(dt);
  segnaSolco(T, dt);
  const c = Math.cos(T.th), sn = Math.sin(T.th), om = T.phase === 'fermo' ? 0 : T.om;
  lagU.value.lerp(new THREE.Vector3(d[0] * c, -sn, -d[1] * c).multiplyScalar(om), Math.min(1, dt * 6));
  whoosh(om);
  updateShade();
  updateFibres(dt);
  if (slabG.visible && T.phase === 'spacco') slabRows();
  if (slabG.visible) { maskU.spl.value.w = T.hb + T.c; maskU.splB.value.set(T.hb, T.pivot, T.ths, T.c); }
  // cunei di plastica (14 x 5 cm, alti 2,5 cm): entrano dal bordo dietro finché riempiono il solco più l'apertura
  wedgeG.visible = T.wedged && T.wedge > -0.004;
  if (wedgeG.visible) {
    const depth = Math.min(0.14, (T.wedge + 2 * KH) / 0.18), w0 = cuneoV(); { // ogni paio poggia sulla faccia di sopra di quello sotto, che sale verso fuori di 9 gradi
      let X = 0, Z = 0; for (let n = 1; n < 3; n++) { const q = pila(T.wedge, n), g = 0.163 * (n - 1), x = -(0.14 - q), l = (x - X) / Math.cos(g), z = Z - l * Math.sin(g) + (0.002 - 0.164 * l) * Math.cos(g); for (const o of [wedgeG.children[2 * n], wedgeG.children[2 * n + 1]]) { o.visible = q > 0.004 && wedgeG.children[1].visible; o.position.x = x; o.position.z = z; o.rotation.y = g + 0.163; } X = x; Z = z; } }
    wedgeG.position.set(-w0[0] * (rad - depth), -w0[1] * (rad - depth), T.hb - KH + (T.cut.due ? T.cut.alza(-w0[0] * (rad - 0.03), -w0[1] * (rad - 0.03)) : 0));
    wedgeG.rotation.z = Math.atan2(w0[1], w0[0]);
  }
}
// La cerniera ha ceduto: da qui la pianta cade nel piano verticale in cui sta davvero il fusto (con la deviazione di
// lato). Si cambia piano senza che nulla si sposti: stesso piede, stessa rotazione
function looseTree(T) {
  T.loose = false;
  if (!T.sg) return;
  const s = Math.sin(T.sg), c = Math.cos(T.sg), st = Math.sin(T.th), a = Math.atan2(s, c * st), d1 = T.d, d2 = turned(d1, a), p = T.at(0, 0);
  const q1 = new THREE.Quaternion().setFromAxisAngle(fallAx.set(-d1[1], d1[0], 0), T.th).multiply(fallS.setFromAxisAngle(fallAx.set(d1[0], d1[1], 0), -T.sg));
  const th = Math.acos(c * Math.cos(T.th));
  T.roll.setFromAxisAngle(fallAx.set(-d2[1], d2[0], 0), th).invert().multiply(q1);
  T.th = th; T.sg = 0; T.d = d2;
  const n = T.at(0, 0);
  T.Z += p[1] - n[1];
  T.org = [d1[0] * p[0] - d2[0] * n[0], d1[1] * p[0] - d2[1] * n[0]];
}
// ---------------------------------------------------------------- fusto spaccato
// La lamina davanti resta sul ceppo e si piega ad arco (nello shader); il resto del fusto se ne va con la pianta. Le due
// facce della fessura sono legno strappato lungo le fibre
const slabG = new THREE.Group();
frameG.add(slabG);
const slabBark = [];
let tornTex = null;
function tornTexture() {
  if (tornTex) return tornTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024;
  const g = c.getContext('2d'); g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, 256, 1024);
  let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2600; i++) {
    const x = r() * 256, y = r() * 1100 - 40, L = 30 + 260 * r() * r(), k = 120 + 135 * r();
    g.strokeStyle = `rgba(${k},${k * 0.97 | 0},${k * 0.92 | 0},${0.25 + 0.4 * r()})`; g.lineWidth = 0.6 + 2.2 * r() * r();
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 5, y + L / 2, x + (r() - 0.5) * 5, y + L); g.stroke();
  }
  // gradini dove la fessura è saltata da un anello all'altro
  for (let i = 0; i < 26; i++) { const x = r() * 256, y = r() * 900, L = 80 + 300 * r(); g.strokeStyle = 'rgba(70,58,44,0.55)'; g.lineWidth = 1 + 1.6 * r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + L); g.stroke(); }
  tornTex = new THREE.CanvasTexture(c); tornTex.colorSpace = THREE.SRGBColorSpace; tornTex.wrapS = tornTex.wrapT = THREE.RepeatWrapping; tornTex.anisotropy = 4;
  return tornTex;
}
function makeSlab() {
  const MU = maskU;
  const T = tree, d = T.d, z0 = T.hb, z1 = T.hb + T.stop, qs = T.qs;
  freeGeo(slabG); slabG.clear();
  for (const o of [...fallLog.children]) if (o.userData.split) { o.geometry.dispose(); fallLog.remove(o); }
  maskU.spl.value.set(d[0], d[1], qs, z0 + T.c); maskU.splB.value.set(z0, T.pivot, 0, T.c);
  if (!slabBark[kind]) {
    const src = barkMat[kind], m = slabBark[kind] = src.clone();
    m.defines = { ...(src.defines || {}), SLAB: '' };
    m.onBeforeCompile = (sh) => { src.onBeforeCompile(sh); Object.assign(sh.uniforms, { nVoid: { value: 0 } }); };
    m.customProgramCacheKey = () => 'lamina' + kind;
  }
  const add = (g, m, parent) => { const o = new THREE.Mesh(g, m); o.renderOrder = 1; o.frustumCulled = false; o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  add(sideGeometry(kind, rad, z0, Math.min(1.6, z1)), slabBark[kind], slabG);
  if (z1 > 1.6) add(sideGeometry(kind, rad, 1.598, z1, 0, 2, (z) => trunkR(z) / rad), slabBark[kind], slabG);
  // faccia strappata: striscia alla distanza qs dall'asse, larga come la corda, un po' ondulata lungo le fibre
  const NX = 24, NZ = 90, pos = [], uv = [], lz = [], ix = [], wob = (x, z) => 0.0035 * (Math.sin(x * 55 + z * 1.7) + 0.6 * Math.sin(x * 140 - z * 3.1) + 0.5 * Math.sin(x * 23 + z * 6));
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
    const z = z0 + (z1 - z0) * j / NZ, r = trunkR(z) * 0.985, w = Math.sqrt(Math.max(1e-6, r * r - qs * qs)), y = w * (2 * i / NX - 1), q = qs + wob(y, z) * (i === 0 || i === NX ? 0 : 1);
    pos.push(d[0] * q - d[1] * y, d[1] * q + d[0] * y, z); uv.push(y / 0.12, z / 0.9); lz.push(z);
    if (i < NX && j < NZ) { const a = j * (NX + 1) + i; ix.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1); }
  }
  const w = dryWood(kind), col = new THREE.Color(w.r * 2.3, w.g * 2.05, w.b * 1.7);
  for (const slab of [true, false]) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('lz', new THREE.Float32BufferAttribute(lz, 1));
    g.setIndex(ix); g.computeVertexNormals();
    const m = new THREE.MeshPhysicalMaterial({ map: tornTexture(), bumpMap: tornTexture(), bumpScale: 2, color: col, roughness: 1, specularIntensity: 0.2, side: THREE.DoubleSide });
    if (slab) m.defines.SLAB = '';
    m.onBeforeCompile = (sh) => {
      sh.uniforms.leanU = MU.leanU; sh.uniforms.spl = MU.spl; sh.uniforms.splB = MU.splB;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float lz; varying float vLz;' + SWEEP_GLSL)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLz = lz; transformed.xy += leanU * sweepAt(lz);\n#ifdef SLAB\ntransformed = slabBend(transformed);\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 spl; varying float vLz;' + RAG_GLSL)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (vLz > spl.w - rag(vMapUv.x * 0.12)) discard;');
    };
    m.customProgramCacheKey = () => 'strappo' + (slab ? 1 : 0);
    const o = add(g, m, slab ? slabG : fallLog); o.userData.split = true;
  }
  // dischi interni del fusto (fine del tratto della fisica): dentro la fessura si vedrebbero
  fallLog.traverse((o) => { if (o.userData.top) o.visible = false; });
  // corteccia della lamina: solo quella davanti alla fessura
  for (const o of slabG.children) if (!o.userData.split) dropTriangles(o, (x, y) => x * d[0] + y * d[1] < qs);
  slabG.visible = true;
  slabRows();
}
// la fessura sale: si disegna solo quanto serve (vedi dropTriangles)
function slabRows() {
  const T = tree, d = T.d, zt = T.hb + T.c;
  slabG.traverse(cutRows); fallLog.traverse((o) => o.userData.split && cutRows(o));
  function cutRows(o) {
    if (!o.isMesh) return;
    const lz = o.geometry.attributes.lz, ix = o.geometry.index;
    // le righe sono in ordine di quota: si tengono i triangoli che cominciano sotto la cima della fessura
    let a = 0, b = ix.count / 3;
    while (a < b) { const m = (a + b) >> 1; if (Math.min(lz.getX(ix.getX(3 * m)), lz.getX(ix.getX(3 * m + 1)), lz.getX(ix.getX(3 * m + 2))) < zt) a = m + 1; else b = m; }
    o.geometry.setDrawRange(0, 3 * a);
  }
  // corteccia rimasta sul ceppo: via dal fusto che se ne va (30 cm sotto la cima ci sono i denti dello strappo)
  if (zt - 0.3 > (T.cutTo || 0) + 0.2 || T.phase !== 'spacco') {
    T.cutTo = zt - 0.3;
    const gone = (x, y, z) => x * d[0] + y * d[1] > T.qs && z > T.hb && z < T.cutTo;
    dropTriangles(treeG.children[0], gone);
    for (const o of fallLog.children) if (!o.userData.split) dropTriangles(o, gone);
  }
}
const ONE = new THREE.Vector3(1, 1, 1);
// ombra morbida della pianta che si avvicina al terreno (cielo coperto): larga e tenue da lontano, stretta e scura al
// contatto; quota di cielo coperta da un cilindro di raggio r alto h sul terreno ~ (2/pi)·asin(r/(r+h))
const SHN = 40;
const shade = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false }));
{
  const ix = [];
  for (let i = 0; i < SHN; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j; ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
  shade.geometry.setIndex(ix);
  shade.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SHN + 1) * 15), 3));
  shade.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array((SHN + 1) * 20), 4));
  shade.material.side = THREE.DoubleSide;
  shade.frustumCulled = false; shade.renderOrder = 1; shade.visible = false;
  frameG.add(shade);
}
const cl01 = (x) => Math.max(0, Math.min(1, x));
function updateShade() {
  const T = tree, d = T.d, P = shade.geometry.attributes.position, C = shade.geometry.attributes.color;
  shade.visible = T.th > 0.3;
  if (!shade.visible) return;
  for (let i = 0; i <= SHN; i++) {
    const l = (TREE.H - T.hb) * 0.999 * i / SHN, p = T.at(T.bend(l), l), sy = l * Math.sin(T.sg) + T.side * sweep(T.hb + l), z = T.hb + l, r = trunkR(z), b = crownL(z), h = Math.max(0.01, p[1] - r);
    const A = Math.min(0.75, 0.64 * Math.asin(r / (r + h)) + (b ? 0.75 * Math.min(1, b / (b + 0.8 * h)) : 0)) * (i === SHN ? 0 : cl01((Math.abs(p[0]) - 1.2) / 0.8)), w = Math.max(b * 0.9, r + 0.6 * h) + 0.1;
    for (let j = 0; j < 5; j++) {
      const u = (j - 2) / 2, k = i * 5 + j;
      P.setXYZ(k, T.org[0] + d[0] * p[0] - d[1] * (w * u + sy), T.org[1] + d[1] * p[0] + d[0] * (w * u + sy), 0.006);
      C.setXYZW(k, 0.012, 0.012, 0.008, A * [0, 0.7, 1, 0.7, 0][j]);
    }
  }
  P.needsUpdate = C.needsUpdate = true;
}
let pivotT2 = -1;
const wedgeG = new THREE.Group();
{
  // cuneo di plastica: spigoli smussati, denti di traverso sopra e sotto perché non torni indietro, testa segnata dai colpi
  const L = 0.14, h = 0.025, w = 0.025, P = [], C = [], NX = 56, ring = [], quad = (a, b, c, d) => { for (const v of [a, b, c, a, c, d]) { P.push(v[0], v[1], v[2]); C.push(v[3], v[3], v[3]); } };
  for (let i = 0; i <= NX; i++) {
    const t = i / NX, x = -L * t, z = 0.002 + (h - 0.002) * t, d = t > 0.12 && t < 0.62 ? 0.0009 * ((i % 4) / 3) : 0, c = Math.min(0.0022, 0.4 * z), k = t > 0.985 ? 1.18 : t > 0.12 && t < 0.62 && i % 4 === 0 ? 0.72 : 0.94 + 0.08 * Math.sin(i * 7.3), e = t === 1 ? 0.0012 : 0;
    ring.push([[x, -w + e, c, k], [x, -w + c + e, d * 0.5 + e, k], [x, w - c - e, d * 0.5 + e, k], [x, w - e, c, k], [x, w - e, z - c, k], [x, w - c - e, z - d - e, k], [x, -w + c + e, z - d - e, k], [x, -w + e, z - c, k]]);
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < 8; j++) quad(ring[i][j], ring[i][(j + 1) % 8], ring[i + 1][(j + 1) % 8], ring[i + 1][j]);
  for (const [r, f] of [[ring[0], 0], [ring[NX], 1]]) for (let j = 1; j < 7; j++) { const a = [r[0], r[j], r[j + 1]].map((v) => [v[0], v[1], v[2], f ? 1.12 : 0.8]); for (const v of f ? a : a.reverse()) { P.push(v[0], v[1], v[2]); C.push(v[3], v[3], v[3]); } }
  const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ng.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); ng.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xe8480c, roughness: 0.5, vertexColors: true, side: THREE.DoubleSide });
  // quando i primi due sono tutti dentro se ne mettono altri due sopra, e altri due ancora
  for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(ng, m); o.position.y = i % 2 ? 0.045 : -0.045; o.castShadow = true; o.visible = i < 2; wedgeG.add(o); }
  { const o = tools.cuneo = new THREE.Mesh(ng, m); o.castShadow = true; o.frustumCulled = o.matrixAutoUpdate = o.visible = false; scene.add(o); } // quello che chi taglia ha in mano
  wedgeG.visible = false;
  frameG.add(wedgeG);
}
// fibre della cerniera: fasci che si piegano fra il ceppo e il fusto e si strappano quando si allungano troppo
const FN = 130, FS = 5;
const fibres = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xd9b380, roughness: 0.85, side: THREE.DoubleSide }));
fibres.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FN * FS * 36), 3));
fibres.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(FN * FS * 36), 3));
fibres.frustumCulled = false; fibres.visible = false;
frameG.add(fibres);
let fib = [];
function makeFibres(slot) {
  const cells = [];
  for (let k = 0; k < slot.inside.length; k++) if (slot.inside[k] && !slot.cut[k]) cells.push(k);
  fib = [];
  const w = dryWood(kind);
  fibres.material.color.setRGB(w.r * 1.1, w.g * 1.1, w.b * 1.1);
  for (let i = 0; i < FN && cells.length; i++) { const c = cells[Math.floor(rand() * cells.length)], p = slot.at(c); fib.push({ dz: slot.sec && slot.sec[c] === 2 ? slot.scarto(p[0], p[1]) : 0, x: p[0], y: p[1], a: rand() * 3.14, w: 0.003 + 0.004 * rand(), lim: 0.004 + 0.012 * rand() ** 2, on: true }); }
}
function updateFibres() {
  const T = tree, show = T.phase === 'su' || T.phase === 'cerniera';
  fibres.visible = show && fib.length > 0;
  if (!show) return;
  const P = fibres.geometry.attributes.position.array, V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 0, 1).applyQuaternion(fallQ), zb = T.hb - KH - 0.002, zt = T.hb + KH + 0.002;
  let o = 0;
  for (const f of fib) {
    if (!f.on) continue;
    const a = V(f.x, f.y, zb + f.dz), b = V(f.x, f.y, zt + f.dz).applyMatrix4(fallM), L = a.distanceTo(b);
    if (L - (zt - zb) > f.lim * (0.5 + 1.5 * T.fib)) { f.on = false; continue; }
    const m = Math.max(L, zt - zb), t1 = V(0, 0, m), t2 = up.clone().multiplyScalar(m), s1 = V(Math.cos(f.a) * f.w, Math.sin(f.a) * f.w, 0), s2 = V(-Math.sin(f.a) * f.w * 0.5, Math.cos(f.a) * f.w * 0.5, 0);
    let prev = null;
    for (let i = 0; i <= FS; i++) {
      const u = i / FS, u2 = u * u, u3 = u2 * u;
      const c = V(0, 0, 0).addScaledVector(a, 2 * u3 - 3 * u2 + 1).addScaledVector(t1, u3 - 2 * u2 + u).addScaledVector(b, -2 * u3 + 3 * u2).addScaledVector(t2, u3 - u2);
      if (prev) for (const s1x of [s1, s2]) for (const [q, sg] of [[prev, 1], [c, 1], [prev, -1], [prev, -1], [c, 1], [c, -1]]) { P[o++] = q.x + sg * s1x.x; P[o++] = q.y + sg * s1x.y; P[o++] = q.z; }
      prev = c;
    }
  }
  const g = fibres.geometry;
  g.setDrawRange(0, o / 3);
  g.attributes.position.needsUpdate = true;
  g.computeVertexNormals();
}
// Si può battere il cuneo: con la barra fuori quando la cerniera è quasi a misura (o prima, se la pianta pende indietro);
// con la barra nel taglio, solo se la pianta pende indietro e dietro la barra ci sono almeno 5,5 cm
const canWedge = () => {
  if (gara && gara.forbid('cunei')) return false;
  if (!LOG.vertical || !tree || tree.phase !== 'su' || tree.strapA) return false;
  const back = tree.load(0) < 0 && (tree.qc < -0.05 || rig.stuck || tree.sits);
  if (rig.inLog()) return back && rig.slot === tree.cut && roomBack() > 0.055;
  return tree.t <= 0.16 * 2 * rad || (back && rad + tree.t0 - tree.t > 0.06);
};
// il cuneo non può entrare oltre la barra
const roomFull = () => tree.cu.list.length ? tree.cu.list.length > 3 && tree.cu.tops().every((w) => tree.cu.full(w)) : tree.wedge >= Math.min(tree.wmax, roomBack() * 0.18 - tree.kerf) - 1e-4;
// Cunei messi col dito: il tasto e il taglio automatico battono quelli, a turno. Finiti di entrare ne aggiunge uno dove serve
function hitPlaced(until) {
  const T = tree, C = T.cu; let w = lav.next();
  const full = () => !w || C.full(w);
  if (full()) { const b = C.list.length < 4 && lav.best(); if (b) { lav.insert(b.a); w = lav.next(); } }
  if (full()) { doneMsg = 'I cunei sono tutti dentro: assottiglia un po\u2019 la cerniera'; status(doneMsg); hintHold = 2; return 0; }
  const hit = (v = forza(C.N)) => { if (tree !== T || T.phase !== 'su' || !w) return 0; w.room = Math.max(w.d, w.under ? w.room : lav.room(w.a, w).room); const r = C.drive(T, w, v, 1); T.events.push(['cuneo', r.dd]); w = lav.next(); return r.dd; };
  if (strike('cuneo', [{ W: lav.tail(w), D: lav.D(w.n) }], hit, { until: until && (() => until() || full()), wait: until ? 0.05 : 1, where: () => lav.tail(w || C.list[0]), place: null, v: () => forza(C.N) })) return 1;
  return hit();
}
// until: continua a battere finché non torna vero (taglio automatico)
function hitWedge(until) {
  if (tree.cu.list.length) return hitPlaced(until);
  if (strike('cuneo', [{ W: wedgeTail(), D: new THREE.Vector3(cuneoV()[0], 0, -cuneoV()[1]) }], hitNow, { pair: true, until, wait: until ? 0.05 : 1, where: wedgeTail, place: tree.wedged ? null : putWedges, v: () => forza(tree ? tree.wedgeN : 0) })) return 1;
  return hitNow();
}
// verso in cui entrano i due cunei messi da soli (fall.js, wa)
const cuneoV = () => { const T = tree, w = T.notch || T.d0, c = Math.cos(T.wa || 0), s = Math.sin(T.wa || 0); return [w[0] * c - w[1] * s, w[1] * c + w[0] * s]; };
// di quanto è entrato il secondo paio (n 1) o il terzo (n 2), messi sopra al primo
const pila = (w, n) => clamp2((w + 2 * KH - 0.0245 * n) / 0.18, 0, 0.14);
// dorso dei cunei (in mezzo fra i due)
function wedgeTail() {
  const T = tree, w = cuneoV(), depth = Math.min(0.14, ((T.wedged ? T.wedge : Math.min(0, T.th * T.lw)) + 2 * KH) / 0.18), n = T.wedged ? pila(T.wedge, 2) > 0.004 ? 2 : pila(T.wedge, 1) > 0.004 ? 1 : 0 : 0, a = -(rad - (n ? pila(T.wedge, n) : depth) + 0.14);
  return fromLog(w[0] * a, w[1] * a, T.hb - KH + 0.0125 + 0.024 * n);
}
// infilati a mano, uno accanto all'altro, finché riempiono il solco
function putWedges(n = 2) {
  if (!tree) return;
  if (!tree.wedged) { tree.wedged = true; tree.wedge = Math.min(0, tree.th * tree.lw); }
  wedgeG.children[1].visible = n > 1;
}
// Una pianta grossa e dritta vuole decine di colpi. Dopo una dozzina, se ne mancano ancora tanti, si stacca come in un video montato: i colpi si contano tutti, uno per
// uno, con la stessa fisica, e gli ultimi si vedono
function staccoCunei() {
  const T = tree; T.stacco = true; toolCut(() => {
    if (tree !== T || T.phase !== 'su' || rig.inLog()) return; let n = 0, top = T.wedgeN; while (n < 400 && T.phase === 'su' && T.wedge < T.wmax - 1e-3) { const a = T.wedge; T.hit(1, forza(T.wedgeN)); n++; for (let j = 0; j < 10 && T.phase === 'su'; j++) T.static(0.06, null); top = Math.max(top, T.wedgeN); if (T.wedgeN < 0.45 * top || T.wedge - a < 1e-6) break; }
    T.events.length = 0; if (T.phase === 'su') viewSay = ['Altri ' + n + ' colpi: la pianta è ' + leanNow(), 4];
  });
}
function hitNow(v = forza(tree ? tree.wedgeN : 0)) {
  if (!tree || tree.phase !== 'su') return 0;
  wedgeG.children[1].visible = true;
  const k = tree.hit(roomBack(), v); if (auto && grossa() && (tree.colpi = (tree.colpi || 0) + 1) > 11 && !tree.stacco && !rig.inLog()) staccoCunei();
  if (k < 1e-5) { doneMsg = rig.inLog() ? 'Il cuneo tocca la barra: per sollevare di pi\u00F9 togli la barra' : 'Il cuneo \u00E8 tutto dentro: assottiglia un po\u2019 la cerniera'; status(doneMsg); hintHold = 2; }
  return k;
}
// Taglio automatico della pianta: taglio in piano, taglio inclinato, cuneo via, giro dietro, abbattimento fino alla
// cerniera. Ogni fase guida le mani come farebbe il joystick; si ferma appena si tocca un comando
// Taglio auto con la motosega dall'altra parte del fusto o con la barra girata: prima la si toglie dal legno, poi la si
// porta al punto di partenza (di fianco, barra dritta) facendo il giro largo attorno alla pianta. Torna true quando è a posto
let carry = null;
function carryHome(dt, u, along, lat) {
  const r = rad, psi = LOG.psi, rel = Math.atan2(Math.sin(rig.a - psi), Math.cos(rig.a - psi));
  if (!carry) {
    if (Math.abs(rel) < 0.3 && (rig.inLog() || lat > r)) return true;
    carry = { s: -1, t: 0 };
  }
  const C = carry;
  u.aT = rig.a; u.soft = true;
  if (C.s < 0) {
    if (rig.inLog() && (C.t += dt) < 6) { u.jx = -1; return false; }
    const h = [-(r + 0.03), r + 0.15], c = Math.cos(psi), q = Math.sin(psi), hx = h[0] * c - h[1] * q, hy = h[0] * q + h[1] * c, f0 = Math.atan2(rig.y, rig.x), f1 = Math.atan2(hy, hx);
    const near = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    Object.assign(C, { s: 0, f0, df: near(f1 - f0), r0: Math.hypot(rig.x, rig.y), r1: Math.hypot(hx, hy), a0: rig.a, da: near(psi - rig.a), R: r + 0.8 });
    rig.st = near(rig.a - psi); C.st0 = rig.st;
  }
  C.s = Math.min(1, C.s + dt / 1.8);
  const e = (a, b) => { const t = clamp2((C.s - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, k = e(0.2, 0.8), f = C.f0 + C.df * k, R0 = Math.max(C.R, C.r0), rr = C.r0 + (R0 - C.r0) * e(0, 0.25) + (C.r1 - R0) * e(0.75, 1);
  rig.x = rr * Math.cos(f); rig.y = rr * Math.sin(f); rig.a = C.a0 + C.da * k; rig.st = C.st0 * (1 - k); rig.A = null; rig.aTgt = u.aT = rig.a;
  if (C.s < 1) return false;
  rig.a = u.aT = psi; rig.st = 0; carry = null;
  return true;
}
// Taglio auto su una pianta ancora intera, se LATO non è stato toccato: chi taglia va prima dove la prova di caduta ha trovato via libera, invece di farla
// cadere dalla parte in cui si trova, addosso a una vicina
let latoMio = false, liberaT = 0;
function viaLibera(dt, u) {
  if (window.__lato0 || latoMio || rig.cuts.length || leanSel > 0 && leanSel < 4 || gara && gara.p || lav.win.rope || arm.on || !scout) return false;
  const via = () => { latoMio = true; return false; }, aspetta = () => { Object.assign(u, { aT: LOG.psi, jx: 0, jy: 0, live: 0, soft: true }); aTarget = 0; return true; };
  if (!scout.done) { if ((liberaT += dt) > 14) return via(); status('Cerco dove farla cadere senza che si impigli\u2026'); hintHold = 0.3; return aspetta(); }
  if (!scout.best) return via(); const a = scout.best.a * RADI; if (Math.abs(wrapA(a - LOG.psi)) < 0.02) return via(); if (rig.inLog()) return via();
  if (Math.abs(wrapA(a - psiTarget)) > 1e-3) { psiTarget = a; $('#psi').value = scout.best.a; $('#sideLbl').textContent = scout.best.a + '\u00B0'; doneMsg = 'Via libera a ATTORNO ' + scout.best.a + '\u00B0: ci va e la fa cadere di l\u00E0'; status(doneMsg); hintHold = 4; }
  return aspetta();
}
// Legno duro (robinia) e catena a tutto gas: la catena tira i ramponi sul fusto con 100 N e l'attrito regge tutta la spinta di lato. Se il taglio non va
// più avanti chi taglia trattiene quella trazione (u.tira) finché i ramponi si staccano, e riprende
let fermoT = 0, fermoP = 0;
function trattiene(dt) { const p = rig.slot ? rig.slot.cutIn : 0; if (!rig.bodyT || p < fermoP || p > fermoP + 30) { fermoP = p; fermoT = 0; } else fermoT += dt; return fermoT > 0.8; }
function treeAuto(dt, u) {
  if (!step3 && viaLibera(dt, u)) return;
  if (!step3 && fianco < 0 && !grossa()) fianco = 1;
  if (grossa() && (!step3 || step3[0] === 'g' && step3 !== 'giro' && step3 !== 'gira')) { if (!step3 && troppo(200 * rad)) { doneMsg = TROPPO; status(doneMsg); hintHold = 6; stop(); return; } if (!step3) { step3 = 'g'; Object.assign(grande, { volte: 0, prima: '', t: null, giu: 0, dila: false, colpo: false }); if (rig.inLog() ? !(Math.abs(wrapA(rig.a - LOG.psi)) < 0.3) : latOf() < rad) { step3 = null; fianco = 1; const c = Math.cos(LOG.psi), q = Math.sin(LOG.psi); if (!carryHome(dt, u, rig.x * c + rig.y * q, latOf())) return; step3 = 'g'; } } return grossaAuto(dt, u); }
  const v = notchOf(), r = rad, tn = r * (1 - 2 * NOTCH), lat = latOf(), c = Math.cos(LOG.psi), sn = Math.sin(LOG.psi), along = rig.x * c + rig.y * sn;
  const d = sideDir(), facing = v ? v.d[0] * d[0] + v.d[1] * d[1] : 0;
  Object.assign(u, { aT: LOG.psi, jx: 0, jy: 0, soft: false });
  aTarget = 0;
  if (tree && tree.phase !== 'su') { if (rig.inLog() || lat < r + 0.15) { u.jy = fianco; u.soft = true; } else stop(); return; }
  if (tools.busy || rig.brake) { u.soft = true; if (rig.brake) Object.assign(u, { jx: 0, jy: 0, live: 0 }); return; } // sta battendo il cuneo o togliendo il freno: la motosega aspetta
  if (!step3 && !carryHome(dt, u, along, lat)) return;
  if (!step3) {
    const b = baseCut(), f = b && b.front(d);
    step3 = v ? 'giro' : f && f.t1 < tn + 0.01 ? 'sopra' : 'sotto';
    if (v && facing < -0.98) step3 = canWedge() ? 'fine' : 'dietro';
  }
  // coi cunei dietro la barra non può uscire all'indietro, ci passerebbe sopra: si sfila lungo se stessa
  const cunei = tree && rig.slot === tree.cut && (tree.wedged || tree.cu.list.length);
  const out = () => { if (cunei && rig.inLog()) { u.jx = -1; u.soft = true; return false; } if (rig.inLog() || lat < r + 0.025) { u.jy = fianco; u.soft = true; return false; } return true; };
  // posizione di partenza: barra di fianco al fusto, ramponi appena dietro
  const ready2 = (inc) => {
    if (Math.abs(incTarget - inc) > 1e-3) { if (!out()) return false; setInc(inc); }
    if (rig.contact || (rig.slot && rig.slot.p > 0 && rig.inLog())) return true;
    if (Math.abs(rig.phi - inc) > 1e-3 || Math.abs(rig.z - axisHeight()) > 0.004) return out() && false;
    const e = -r - 0.03 - along;
    if (Math.abs(e) > 0.02 && lat > r + 0.02) { u.jx = clamp2(e * 6, -0.8, 0.8); return false; }
    return true;
  };
  const cutDown = () => {
    autoPush = aOrecchio();
    // con i ramponi appoggiati si tiene un po' indietro la motosega, altrimenti l'attrito sulla corteccia regge la spinta
    u.jx = rig.bodyT > 0 ? -0.4 : 0; u.tira = trattiene(dt);
    u.jy = rig.v > 0.85 * SAW.vMax || rig.contact ? -autoPush : 0;
  };
  if (step3 === 'sotto') { if (ready2(0)) { if (lat <= tn) step3 = 'sopra'; else cutDown(); } }
  else if (step3 === 'sopra') { if (v) step3 = 'giro'; else if (ready2(INC0)) { if (lat < pivotT - 0.02) { stop(); return; } cutDown(); } }
  else if (step3 === 'giro') {
    if (!out()) return;
    if (incTarget) setInc(0);
    if (Math.abs(rig.phi) > 1e-3) return;
    const want = Math.atan2(v.d[0], -v.d[1]), e = Math.atan2(Math.sin(want - LOG.psi), Math.cos(want - LOG.psi));
    if (Math.abs(e) < 0.01) {
      setDepth(v.h + 0.02);
      // se pende tanto in avanti si entra di punta dietro la cerniera e si lascia un lembo, altrimenti si taglia da dietro
      // (la fune del verricello tesa conta come una pendenza in più)
      const Q = makeTree(v, v.h + 0.02), f = lav.win.rope; if (f && f.L0 > 0 && !f.back) Object.assign(Q, { d: v.d, org: [0, 0], fune: f });
      step3 = Q.risky && !window.__rozzo ? 'arretra' : longTree() ? 'angolo' : 'dietro';
      return;
    }
    psiTarget = LOG.psi + (aPiedi() ? e : clamp2(e, -0.6, 0.6));
    const deg = Math.round(((psiTarget * 180 / Math.PI) % 360 + 360) % 360);
    $('#psi').value = deg; $('#sideLbl').textContent = deg + '\u00B0';
  } else if (step3 === 'dietro') {
    if (Math.abs(zTarget - v.h - 0.02) > 0.012 && !rig.inLog()) setDepth(v.h + 0.02);
    if (!ready2(0)) return;
    // pianta seduta indietro: appena dietro la barra c'è posto, un colpo di cuneo ogni 0,7 s tiene aperto il taglio
    autoWedge += dt;
    if (tree && !tree.strapA && !window.__rozzo && autoWedge > 0.7 && rig.inLog() && (tree.th < -0.002 || tree.barN > 0) && roomBack() > 0.055) { autoWedge = 0; if (hitWedge(() => !tree || tree.phase !== 'su' || tree.th > 0.0015 && !(tree.barN > 0) || roomFull()) > 1e-5) { status('Pende indietro: batto il cuneo mentre taglio, cos\u00EC non si siede sulla barra'); hintHold = 1; } }
    if (tree && tree.strapA && tree.t > 0.7 * r) { cutDown(); return; }
    if (lat <= -v.t0 + 2 * r * HINGE || (tree && !tree.strapA && rig.slot === tree.cut && tree.t <= 2 * r * HINGE)) step3 = 'fine'; else cutDown();
  } else if (step3 === 'angolo' || step3 === 'ritorno') {
    // Pianta più larga della barra (50 cm contro 43): il legno che la punta non raggiunge, sul lato lontano, si taglia
    // prima, girando di 45° attorno al fusto e fermandosi all'estremità della cerniera
    const back = Math.atan2(v.d[0], -v.d[1]), want = step3 === 'angolo' ? back - Math.PI / 4 : back, e = Math.atan2(Math.sin(want - LOG.psi), Math.cos(want - LOG.psi));
    if (step3 !== autoSaid) { autoSaid = step3; if (step3 === 'angolo') { doneMsg = tree && tree.strapA ? 'La punta non arriva in fondo: taglio il resto del lembo girato di 45\u00B0' : 'La barra \u00E8 pi\u00F9 corta del diametro: prima taglio il lato lontano, girato di 45\u00B0'; status(doneMsg); hintHold = 3; } }
    if (Math.abs(e) > 0.01) {
      if (!out()) return;
      psiTarget = LOG.psi + (aPiedi() ? e : clamp2(e, -0.6, 0.6));
      const deg = Math.round(((psiTarget * 180 / Math.PI) % 360 + 360) % 360);
      $('#psi').value = deg; $('#sideLbl').textContent = deg + '\u00B0';
      return;
    }
    if (step3 === 'ritorno') { step3 = tree && tree.strapA ? 'gira' : 'dietro'; return; }
    if (Math.abs(zTarget - v.h - 0.02) > 0.012 && !rig.inLog()) setDepth(v.h + 0.02);
    if (!ready2(0)) return;
    const s0 = -(v.t0 - 2 * r * HINGE), stopAt = (s0 + Math.sqrt(r * r - s0 * s0)) * Math.SQRT1_2 + 0.004;
    if (lat <= stopAt) step3 = 'ritorno'; else cutDown();
  } else if (AUTO_PUNTA.includes(step3)) {
    // Taglio di punta con lembo (il video "Plunge Cut & Trigger"): barra di fianco, il lato di sotto a filo della
    // cerniera; entra con la punta (un po' più dietro, dove la corteccia è di fronte e non morde col quarto superiore
    // del puntale), assottiglia la cerniera, poi taglia verso dietro lasciando un lembo, esce, e da
    // dietro taglia il lembo
    const nose = SAW.noseX + SAW.noseR, L = -v.t0 + 2 * r * HINGE, hi = Math.max(L + 0.004, 0.1 * r - SAW.barH / 2), top = r - 2 * r * 0.12 - SAW.barH, x0 = -r - nose - 0.03, A0 = 0.63, xs = -r - nose * Math.cos(A0) - 0.03, turn = rig.a - LOG.psi;
    const push = () => autoPush = aOrecchio();
    const say = (t) => { if (step3 !== autoSaid) { autoSaid = step3; doneMsg = t; status(t); hintHold = 2.5; } };
    u.soft = true;
    if (step3 === 'arretra') {
      say('Pende forte in avanti: tagliando da dietro il fusto si spaccherebbe. Entro di punta e lascio un lembo');
      // barra girata di 36° con la punta verso di te: il puntale tocca con la parte bassa
      const e = xs - along, side = hi - nose * Math.sin(A0) - lat;
      if (rig.inLog()) u.jx = -1;
      else if (lat > r + 0.02 && along > x0 + 0.01) u.jx = clamp2((x0 - along) * 6, -1, 1);
      else if (lat > -r - 0.02 && along > xs + 0.02) u.jy = 1;
      else {
        u.aT = LOG.psi + A0;
        // di lato e in avanti insieme: la barra è girata, e correggendo una misura per volta ogni passo rovinava l'altra (28 s fermi in aria)
        const vl = clamp2(side * 8, -1, 1), va = Math.abs(side) < 0.03 ? clamp2(e * 6, -1, 1) : 0;
        if (Math.abs(side) > 0.003 || Math.abs(e) > 0.004) { u.jx = Math.cos(turn) * va + Math.sin(turn) * vl; u.jy = Math.cos(turn) * vl - Math.sin(turn) * va; }
        else if (Math.abs(rig.z - axisHeight()) < 0.004 && Math.abs(turn - A0) < 0.02) step3 = 'punta';
      }
    } else if (step3 === 'punta') {
      // appena il puntale è dentro di 4 cm si raddrizza la barra negli 8 cm successivi, tenendo la punta sulla sua linea
      const tip = along + nose * Math.cos(turn) + r;
      Object.assign(u, { soft: false, aT: LOG.psi + A0 * clamp2(1 - (tip - 0.04) / 0.08, 0, 1), jx: rig.contact ? (tip < 0.14 ? 0.37 : 0.3) : rig.v > 0.85 * SAW.vMax ? 0.05 : 0, jy: clamp2((hi - nose * Math.sin(turn) - lat) * 6, -0.3, 0.3) });
      if (along > -r - 0.045 || rig.contactBody) step3 = 'cerniera';
    } else if (step3 === 'cerniera') { { const mid = lat + Math.max(0, -along) * Math.sin(turn); if (tree ? tree.t <= 2 * r * HINGE || mid <= L - 0.014 : mid <= L) step3 = 'verso'; else cutDown(); } } // la barra premuta si gira di qualche grado: contano la cerniera misurata e dove passa la barra all'asse del fusto (mid), non dove sta il corpo macchina
    else if (step3 === 'verso') { say('Cerniera a misura: taglio verso dietro e lascio il lembo che tiene la pianta'); Object.assign(u, { soft: false, jx: rig.bodyT > 0 ? -0.4 : 0, jy: push() }); if (lat >= top) step3 = 'libera'; }
    else if (step3 === 'libera') { u.jy = -0.4; if (lat < top - 0.012) step3 = 'esce'; }
    else if (step3 === 'esce') { u.jx = -1; if (along < x0 + 0.02) step3 = longTree() ? 'altro' : 'gira'; }
    // pianta più larga della barra: il legno che la punta non ha raggiunto si taglia entrando di punta dall'altro lato.
    // Da lì la cerniera è dalla parte di sopra della barra (lat cambia segno) e davanti al puntale c'è già il taglio
    else if (step3 === 'altro') {
      say('La barra è più corta del diametro: entro di punta anche dall’altro lato');
      const want = Math.atan2(v.d[0], -v.d[1]) + Math.PI, e = Math.atan2(Math.sin(want - LOG.psi), Math.cos(want - LOG.psi)), mid = -(L + top + SAW.barH) / 2 - SAW.barH / 2;
      if (rig.inLog()) u.jx = -1;
      else if (Math.abs(e) > 0.01) {
        if (lat < r + 0.025) { u.jy = 1; u.soft = true; return; }
        psiTarget = LOG.psi + (aPiedi() ? e : clamp2(e, -0.6, 0.6));
        const deg = Math.round(((psiTarget * 180 / Math.PI) % 360 + 360) % 360);
        $('#psi').value = deg; $('#sideLbl').textContent = deg + '\u00B0';
      } else if (along > x0 + 0.01) { if (lat < r + 0.02) u.jy = 1; else u.jx = clamp2((x0 - along) * 6, -1, 1); }
      else if (Math.abs(mid - lat) > 0.004) u.jy = clamp2((mid - lat) * 8, -1, 1);
      else if (Math.abs(rig.z - axisHeight()) < 0.004) step3 = 'punta2';
    } else if (step3 === 'punta2') {
      Object.assign(u, { soft: false, jx: rig.contact ? 0.37 : rig.v > 0.85 * SAW.vMax ? 0.05 : 0 });
      if (along + nose + r > 0.13) step3 = 'sopra2';
    } else if (step3 === 'sopra2') { Object.assign(u, { soft: false, jx: 0, jy: push() }); if ((tree && tree.t <= 2 * r * HINGE + 0.004) || lat >= -L - SAW.barH + 0.02) step3 = 'sotto2'; }
    else if (step3 === 'sotto2') { u.soft = false; cutDown(); if ((lat <= -top - SAW.barH && (!tree || tree.strapA < 0.023)) || lat <= -top - SAW.barH - 0.015) step3 = 'esce2'; }
    else if (step3 === 'esce2') { u.jx = -1; if (along < x0 + 0.02) step3 = 'ritorno'; }
    else if (step3 === 'gira') { say('Ora taglio il lembo da dietro: la pianta parte subito'); if (lat < r + 0.03) u.jy = 1; else step3 = 'lembo'; }
    else if (step3 === 'lembo') { if (longTree() && lat < r * 0.76 - 0.02) step3 = 'angolo'; else if (ready2(0)) cutDown(); }
  } else if (out()) {
    // cerniera giusta: se la pianta non parte da sola, un colpo di cuneo ogni 0,7 s
    autoWedge += dt;
    if (tree && tree.fune && tree.phase === 'su' && canWedge()) { stop(); return; } // c'è la fune: la tira giù il verricello
    if (canWedge() && autoWedge > 0.7) { autoWedge = 0; hitWedge(() => !canWedge() || tree.wedge >= tree.wmax - 1e-4); status('Cerniera di ' + decimal(tree.t * 100) + ' cm: batto i cunei finch\u00E9 la pianta parte'); hintHold = 1; }
    if (tree && tree.phase === 'su' && tree.wedge >= tree.wmax - 1e-4) { doneMsg = tree.load(tree.th) < 0 ? 'Pende troppo indietro, i cunei non bastano: tocca Usa il ' + lav.win.meglio() : 'Cunei tutti dentro e non parte: ' + (lav.win.manca ? 'tocca Usa il ' + lav.win.meglio() + ', o ' : '') + 'assottiglia la cerniera'; status(doneMsg); hintHold = 8; stop(); }
    else if (!canWedge()) stop();
  }
}
// ---------------------------------------------------------------- pianta più grossa della barra, da sola
// Fino a due volte la barra si abbatte dai due lati (Regione Valle d'Aosta, "ventaglio tirato con controllo"; Husqvarna, "turn around"): prima la tacca, finita dal capo
// opposto; poi il taglio di abbattimento dalla parte in cui lavora la catena che tira, fino alla cerniera; i cunei; e girando dietro alla pianta l'altra parte
const grande = { volte: 0, prima: '', giu: 0, dila: false, colpo: false };
// Quanto legno resta nel taglio s dalla parte d, più lontano dall'asse di t, di quello a cui la barra arriva dal posto D (m²; tutto: anche quello a cui non arriva)
function resta(s, D, d, t) {
  if (!s) return { qui: 9, tutto: 9 }; const b = [Math.cos(D.psi), Math.sin(D.psi)], L = SAW.noseX - 0.06, a = s.hc * s.hc; let qui = 0, tutto = 0;
  for (let k = 0; k < s.inside.length; k++) { if (!s.inside[k] || s.cut[k]) continue; const p = s.at(k), w = p[0] * d[0] + p[1] * d[1]; if (w < t) continue; tutto += a; if (p[0] * b[0] + p[1] * b[1] < -Math.sqrt(Math.max(0, rad * rad - w * w)) + L) qui += a; } return { qui, tutto };
}
// i conti per i messaggi si rifanno al massimo cinque volte al secondo: il taglio cambia a ogni immagine
const fresco = (o, ok) => { const t = performance.now(); if (ok || t - (o.t ?? -1e9) < 200 && t >= o.t) return true; o.t = t; return false; };
// A mano, su una pianta più grossa della barra: che cosa manca (k) e se da qui la barra ci arriva o bisogna passare di là (la)
const mancaK = { k: '', J: null };
function mancaP() {
  const v = notchOf(), k = [rig.cuts.reduce((a, c) => a + c.ver, 0), LOG.psi.toFixed(2), fianco, rig.voids.length, zTarget.toFixed(3), incTarget.toFixed(1), tree ? tree.phase : ''].join(); if (fresco(mancaK, mancaK.k === k)) return mancaK.J; mancaK.k = k; mancaK.J = null;
  if (!v) { if (!baseCut()) return null; const J = lavoroG(); return mancaK.J = J && { k: J.k, la: !J.qui }; }
  const s = tree && tree.phase === 'su' && tree.cut; if (!s || cernieraP() == null) return null; const d = [-v.d[0], -v.d[1]], q = resta(s, { psi: LOG.psi, f: fianco }, d, -v.t0 + 2 * rad * HINGE + 0.008);
  return mancaK.J = q.qui > 2.5e-3 ? { k: 'dietro', la: false } : q.tutto - q.qui > 2.5e-3 ? { k: 'dietro', la: true } : null;
}
// cerniera misurata solo dove la barra è arrivata: dall'altro capo c'è ancora tutto il legno
const cernK = { ver: -1, s: null, h: null };
function cernieraP() {
  const v = notchOf(), s = tree && tree.cut; if (!v || !s || s.tilted) return tree ? tree.t : null; if (cernK.s === s && fresco(cernK, cernK.ver === s.ver)) return cernK.h; const q = strisce(s, [-v.d[0], -v.d[1]]); Object.assign(cernK, { s, ver: s.ver, h: q.n > 1 ? q.t + v.t0 : tree.t }); return cernK.h;
}
const obliK = { ver: -1, s: null, g: null };
function obliquoP() { const s = rig.slot; if (obliK.s === s && fresco(obliK, obliK.ver === s.ver)) return obliK.g; const q = strisce(s, sideDir()); Object.assign(obliK, { s, ver: s.ver, g: q.n > 1 ? q.t - pivotT : null }); return obliK.g; }
const LA = ': esci, poi LATO, Passa di l\u00E0', MEZZO = 'in mezzo resta legno, avanti coi ramponi';
// spingendo di lato la punta resta indietro rispetto al corpo macchina: finché non la si gira il taglio lì è meno profondo
const puntaDietro = () => versoFuori() * Math.sin(wrapA(rig.a - LOG.psi)) * SAW.noseX * Math.abs(Math.cos(rig.phi)), mezzo = () => puntaDietro() > 0.015 ? 'la punta \u00E8 indietro, girala verso il fusto' : MEZZO;
// parte della corteccia che da qui la barra non raggiunge e che è ancora da tagliare, per la riga in due colori
const arcoK = { k: '', a: null };
function arcoP() {
  if (!grossa()) return null; const v = notchOf(), s = rig.slot || rig.cuts.find((c) => Math.abs(c.z - rig.z) < 0.012 && Math.abs(c.E[6] - rig.E[6] * segno(rig.phi)) + Math.abs(c.E[7] - rig.E[7] * segno(rig.phi)) < 0.03) || null, k = [LOG.psi.toFixed(2), fianco, rig.voids.length, s ? s.ver : 0, s ? s.z : 0].join(); if (arcoK.k === k) return arcoK.a; arcoK.k = k; arcoK.a = null;
  const d = sideDir(), opp = v && v.d[0] * d[0] + v.d[1] * d[1] < -0.7, t = opp ? -v.t0 + 2 * rad * HINGE : rad * (1 - 2 * NOTCH), b = [Math.cos(LOG.psi), Math.sin(LOG.psi)], L = SAW.noseX - 0.02, n = 120, F = [], Ei = s && s.E;
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n, x = rad * Math.cos(a), y = rad * Math.sin(a), w = x * d[0] + y * d[1]; let f = w > t && x * b[0] + y * b[1] > -Math.sqrt(Math.max(0, rad * rad - w * w)) + L; if (f && s) { const X = 0.9 * x, Y = 0.9 * y, h = -(Ei[6] * X + Ei[7] * Y) / Ei[8], u = Ei[0] * X + Ei[1] * Y + Ei[2] * h, q = Ei[3] * X + Ei[4] * Y + Ei[5] * h, c = s.index(u, q); f = c >= 0 && s.inside[c] === 1 && s.cut[c] === 0; } F.push(f); }
  let best = 0, at = 0; for (let i = 0; i < n; i++) { if (!F[i] || F[(i + n - 1) % n]) continue; let l = 0; while (l < n && F[(i + l) % n]) l++; if (l > best) { best = l; at = i; } }
  if (best < 3) return null; const c = 2 * Math.PI * (at + (best - 1) / 2) / n; return arcoK.a = [Math.cos(c), Math.sin(c), Math.cos(Math.PI * best / n)];
}
// i lavori della tacca e del taglio di abbattimento, in ordine: { k: che cosa, D: da dove }; il primo non ancora finito
function lavoroG() {
  const v = notchOf(), qui = { psi: LOG.psi, f: fianco }, di = { psi: LOG.psi + Math.PI, f: -fianco }, L = [];
  if (!v) {
    const d = sideDir(), F = baseCut(), G = grande, k2 = (rad / 0.5) ** 2, t = (F ? Math.min(pivotT, rad * (1 - 2 * NOTCH) + 0.004) : rad * (1 - 2 * NOTCH)) - 0.004 * G.giu, S = rig.cuts.find((c) => c.tilted && c.cutIn > 0 && !rig.voids.some((q) => q.a === c || q.b === c) && (c.E[6] * d[0] + c.E[7] * d[1]) < -0.5);
    for (const [k, D] of [['piano', qui], ['obliquo', qui], ['obliquo', di], ['piano', di]]) { // le briciole lasciate dalla prima parte non contano finché dall'altra non è finita: poi si fa preciso
      const fine = G.giu > 0 || (D === qui) === G.dila, q = resta(k === 'piano' ? F : S, D, d, t + (fine ? 0.002 : 0.007 * Math.sqrt(rad / 0.5))); if (q.qui > (fine ? 2e-4 : 2e-3 * k2)) L.push({ k, qui: D === qui, D: { ...D, inc: k === 'piano' ? 0 : D.f * INC0 } }); } return L.find((j) => j.qui && Math.abs(j.D.inc - incTarget) < 0.05) || L[0] || null; // prima quello che si fa senza cambiare inclinazione
  }
  const psi = Math.atan2(v.d[0], -v.d[1]), d = [-v.d[0], -v.d[1]], s = tree && tree.cut || rig.cuts.find((c) => !c.tilted && Math.abs(c.z - v.h - 0.02) < 0.013 && c.cutIn > 0), t = -v.t0 + 2 * rad * HINGE + 0.008;
  if (tree && !tree.strapA && tree.t <= 2 * rad * HINGE * 1.03) return { k: 'fine' };
  for (const D of [{ psi, f: 1, inc: 0 }, { psi: psi + Math.PI, f: -1, inc: 0 }]) if (resta(s, D, d, t).qui > 2.5e-3) return { k: 'dietro', D }; return { k: 'fine' };
}
function grossaAuto(dt, u) {
  const v = notchOf(), r = rad, lat = latOf(), c = Math.cos(LOG.psi), sn = Math.sin(LOG.psi), along = rig.x * c + rig.y * sn, tn = r * (1 - 2 * NOTCH), dentro = rig.inLog() || rig.touch, vf = versoFuori(), storta = vf * Math.sin(wrapA(rig.a - LOG.psi)), punta = lat + storta * SAW.noseX * Math.abs(Math.cos(rig.phi));
  Object.assign(u, { aT: LOG.psi, jx: 0, jy: 0, soft: false, live: 0.6 }); aTarget = 0;
  const cunei = tree && rig.slot === tree.cut && (tree.wedged || tree.cu.list.length), fuori = () => { if (cunei && rig.deep()) { u.jx = -1; u.soft = true; return false; } if (dentro || lat < r + 0.025) { u.jy = vf; u.soft = true; return false; } return true; };
  if (capo) return;
  if (tree && tree.phase !== 'su') { if (dentro || lat < r + 0.15) { u.jy = vf; u.soft = true; } else stop(); return; }
  if (tools.busy || rig.brake) { u.soft = true; if (rig.brake) Object.assign(u, { jx: 0, jy: 0, live: 0 }); return; }
  if (step3 === 'g') { // che cosa manca, e da dove
    if (!dentro) { const J = lavoroG(); grande.J = J; if (!J) { // i due tagli sono fatti e il cuneo della tacca tiene ancora per poco: un colpo d'accetta, o si va ancora un po' più a fondo
        if (!grande.colpo && canKnock1() && wedgeLoose() && strike('tacca', knockSpots(), () => pullWedge('tasto'), { wait: 0.3 })) { grande.colpo = true; return; }
        if (grande.giu < 4) { grande.giu++; grande.colpo = false; grande.prima = ''; return; } doneMsg = 'Tacca tagliata: se il cuneo non si stacca tocca Togli il cuneo'; status(doneMsg); hintHold = 5; stop(); return; }
      if (J.k === 'fine') { step3 = 'fine'; return; }
      const e = Math.abs(wrapA(J.D.psi - LOG.psi)), chi = J.k + (v ? 1 : 0) + J.D.f + Math.round(wrapA(J.D.psi) * 10); if (chi === grande.prima && ++grande.volte > 2) { doneMsg = 'Resta legno a cui non arrivo: finiscilo tu da un altro lato'; status(doneMsg); hintHold = 6; stop(); return; } if (chi !== grande.prima) { grande.prima = chi; grande.volte = 0; }
      if (v && J.k === 'dietro' && J.D.f > 0 && !tree) { const Q = makeTree(v, v.h + 0.02), f = lav.win.rope; if (f && f.L0 > 0 && !f.back) Object.assign(Q, { d: v.d, org: [0, 0], fune: f }); if (Q.risky && !window.__rozzo) { zTarget = v.h + 0.02; if (e > 0.05 || J.D.f !== fianco) { passaP(J.D, 'auto', 'arretra'); if (!trav) stop(); } else step3 = 'arretra'; return; } }
      if (v && J.k === 'dietro') zTarget = v.h + 0.02;
      if (e > 0.05 || J.D.f !== fianco) { doneMsg = v ? J.D.f > 0 ? 'Tacca fatta: ora il taglio di abbattimento, da dietro' : 'Da qui la punta non arriva: gira dietro la pianta e finisce dall\u2019altra parte' : 'La barra non arriva in fondo alla tacca: la finisce dall\u2019altra parte'; status(doneMsg); hintHold = 4; passaP(J.D, 'auto', 'g'); if (!trav) stop(); return; }
      step3 = 'g:' + J.k; } else fuori();
    return;
  }
  const k = step3.slice(2), inc = k === 'obliquo' ? fianco * INC0 : 0;
  // al punto di partenza: barra di fianco al fusto, ramponi appena dietro, all'altezza giusta
  if (Math.abs(incTarget - inc) > 1e-3) { if (fuori()) setInc(inc); return; }
  if (!rig.contact && !(rig.slot && rig.slot.p > 0 && rig.inLog())) {
    if (k === 'dietro' && Math.abs(zTarget - v.h - 0.02) > 0.012) setDepth(v.h + 0.02);
    if (Math.abs(rig.phi - phiDi(inc)) > 1e-3 || Math.abs(rig.z - axisHeight()) > 0.004) { fuori(); return; }
    const e = -r - 0.03 - along; if (Math.abs(e) > 0.02 && lat > r + 0.02) { u.jx = clamp2(e * 6, -0.8, 0.8); return; }
  }
  // taglia: ramponi a un dito dalla corteccia, seguendone la curva; con la catena di sopra la motosega viene spinta indietro e la si trattiene
  const X = -Math.sqrt(Math.max(0, r * r - Math.max(0, Math.min(lat, r)) ** 2)) * 1.015 - 0.012, meta = k === 'dietro' ? -v.t0 + 2 * r * HINGE : k === 'piano' ? (baseCut() && grande.t != null ? grande.t : tn) - 0.004 * grande.giu : pivotT - 0.004 * grande.giu;
  // la punta resta indietro di qualche grado (i polsi non bastano a spingerla dentro quanto il resto): allora preme meno e fa leva finché lo raggiunge
  autoPush = aOrecchio(); if (dentro && storta > 0.008) { autoPush *= clamp2(1 - (storta - 0.008) / 0.035, 0.3, 1); u.aT = LOG.psi - vf * Math.min(0.05, storta); u.Tm = OP.Tmax * 1.3; } u.jx = rig.bodyT > 0 ? -0.45 : lat < r ? clamp2((X - along) * 14, -0.6, 0.35) : 0; u.tira = vf > 0 && rig.bodyT > 0;
  u.jy = rig.v > 0.85 * SAW.vMax || rig.contact ? -vf * autoPush : 0;
  // i cunei appena dietro la barra c'è posto, dalla parte da cui la barra non dovrà più passare
  if (k === 'dietro' && tree && !tree.strapA && !tree.cu.list.length) { autoWedge += dt; const seduta = tree.th < -0.002 || tree.barN > 0; if (autoWedge > 0.7 && rig.inLog() && roomBack() > (tree.wedged ? 0.055 : 0.17) && (!tree.wedged || seduta)) { autoWedge = 0; if (!tree.wedged) tree.wa = fianco * cuneoLato(); const T = tree, n0 = T.wedge; hitWedge(() => !tree || tree !== T || T.phase !== 'su' || (seduta ? T.th > 0.0015 && !(T.barN > 0) : T.wedge > n0 + 0.002 || T.wedgeN > 300) || roomFull()); status(seduta ? 'Pende indietro: batte il cuneo mentre taglia, cos\u00EC non si siede sulla barra' : 'Mette i cunei appena c\u2019\u00E8 posto: tengono aperto il taglio'); hintHold = 1.5; } }
  if (Math.max(lat, dentro ? punta - 0.004 : lat) <= meta || (k === 'dietro' && tree && !tree.strapA && rig.slot === tree.cut && tree.t <= 2 * r * HINGE)) { if (k === 'piano' && !v && !grande.giu) grande.t = meta; step3 = 'g'; } else if (k !== 'dietro' && v) step3 = 'g';
}
// i cunei stanno di lato rispetto al centro del retro, dalla parte già tagliata: quando si riprende dall'altra la punta della barra non li tocca (rad)
const cuneoLato = () => clamp2(Math.asin(clamp2((SAW.noseX + SAW.noseR - rad + 0.08) / rad, 0, 0.95)), 0.4, 0.85);
// la barra passa da parte a parte?
const longTree = () => 2 * rad > SAW.noseX + SAW.noseR - 0.02;
let autoWedge = 0, autoSaid = null, autoRetry = 0;
const AUTO_PUNTA = ['arretra', 'punta', 'cerniera', 'verso', 'libera', 'esce', 'altro', 'punta2', 'sopra2', 'sotto2', 'esce2', 'gira', 'lembo'];
function stop() {
  if (sra) { sra.auto = false; sra.G.auto = null; sra.G.tieni = false; sra.dito = null; }
  step3 = null; carry = null; autoSaid = null; autoRetry = 0;
  auto = space = held = false;
  keys.clear();
  cut.classList.remove('active');
  cut.textContent = label();
}
const label = () => leg ? legLabel() : sra ? !acceso && !sra.gt ? 'Accendi' : sra.gt ? !sraTira() && sraSalta() ? 'Salta' : sra.gt.N.fatto && !sraTira() ? 'Un attimo\u2026' : sra.gt.solo ? 'Tiro io' : sraTira() && sra.gt.N.fatto ? 'Basta cos\u00EC' : 'Tira da solo' : sra.auto ? 'Ferma' : sraResta().length ? 'Srama da solo' : 'Fai a pezzi' : trav ? trav.poi === 'auto' ? 'Ferma' : 'Salta' : avv && avv.on ? avv.ph === 'via' ? 'Colpo di gas' : 'Salta' : !acceso && !moving && !(tree && tree.phase !== 'su') ? 'Accendi' : canPz() ? 'Fai a pezzi' : !auto && lav && lav.win.due ? 'Vai al ' + lav.win.kind : tree && tree.poised ? 'Spingi la pianta' : tree && tree.lodged || !auto && lav && lav.win.manca ? 'Usa il ' + lav.win.meglio() : rig.brake ? 'Sblocca freno' : rig.stuck ? (!LOG.vertical ? 'Metti un cuneo' : canWedge() ? 'Batti il cuneo' : 'Spingi la pianta') : auto ? 'Ferma' : canWedge() ? 'Batti il cuneo' : canKnock() ? 'Togli il cuneo' : 'Taglio auto';
$('#lean').onchange = (e) => { leanSel = e.target.selectedIndex; reset(); };
$('#species').onchange = async (e) => {
  const k = e.target.selectedIndex;
  if (!barkMat[k]) { status('Carico ' + e.target.options[k].textContent.toLowerCase() + '\u2026'); hintHold = 20; }
  try { await loadSpecies(k); } catch { e.target.selectedIndex = kind; status('Non riesco a scaricare questo albero: controlla la connessione'); hintHold = 4; return; }
  if (e.target.selectedIndex !== k) return; // nel frattempo ne è stato scelto un altro
  hintHold = 0; kind = k; reset();
};
function pickDiameter(d) {
  diameter = d;
  tabText(); motoUi();
}
// Cuneo di plastica nel taglio di un tronco coricato: lo mette chi taglia (due colpi col dorso dell'accetta) o, se è nascosto, compare
// già battuto. Tiene aperto il taglio finché il tronco non è diviso
const zeppe = [];
function wedgeLog(slot) {
  if (!slot || slot.wedge || LOG.vertical) return;
  const R = pz ? rig.r : rad, W = onLog(-0.02, Math.sqrt(R * R - 4e-4), LOG.lato * (slot.z - rig.z), new THREE.Vector3()), open = 2 * KH, z = { slot, o: tools.cuneo.clone(), d: open / 0.18, z: W.z, y: W.y, x: W.x, v: 0, a: 0 };
  const place = () => { z.o.visible = true; scene.add(z.o); zeppe.push(z); setZeppa(z); }, hit = (i) => { z.d += 0.009; knock(); haptics.aBody = 18; if (i) slot.wedge = true; setZeppa(z); };
  if (oper.on && tools.wedgeLog({ W, depth: z.d, place, hit })) return;
  place(); hit(0); hit(1);
}
// Ultime fibre in fondo a un tronco che tocca terra: la catena non ci arriva senza scavare. Il cuneo in cima al taglio fa leva su tutto il diametro: un
// colpo d'accetta lo spinge con ~5 kN (stima) e basta a spezzare una striscia di pochi centimetri quadrati
function spezzaFondo(slot) {
  const g = slot && !slot.sep && !slot.leva && slot.lig; if (!g || !(g.A > 0) || g.A > 0.008 || LOG.vertical || slot !== rig.slot || tools.busy) return false;
  const L = 5e3 * Math.max(0.05, rig.r - g.yc); if (1.5 * species[kind].mor * g.I / Math.max(1e-4, g.top - g.yc, g.yc - g.bot) > L) return false;
  const R = pz ? rig.r : rad, W = onLog(-0.02, Math.sqrt(R * R - 4e-4), LOG.lato * (slot.z - rig.z), new THREE.Vector3()), z0 = zeppe.find((q) => q.slot === slot), z = z0 || { slot, o: tools.cuneo.clone(), d: 2 * KH / 0.18, z: W.z, y: W.y, x: W.x, v: 0, a: 0 };
  const place = () => { if (z0) return; z.o.visible = true; scene.add(z.o); zeppe.push(z); setZeppa(z); }, hit = (i) => { z.d = Math.min(0.125, z.d + 0.007); knock(); haptics.aBody = 18; setZeppa(z); if (i) { slot.wedge = true; slot.leva = L; } };
  doneMsg = 'Batte il cuneo: le ultime fibre in fondo si spezzano'; status(doneMsg); hintHold = 3;
  if (!(oper.on && oper.live && tools.wedgeLog({ W, depth: z.d, place, hit, ribatte: !!z0, fine: true }))) { place(); hit(0); hit(1); } return true;
}
// a mano, solo dove il tronco tocca terra: tagliato quanto si può, tolta la barra
let fondoT = 0;
function fondoResto(dt) { const s = rig.slot; if (LOG.vertical || auto || trav || !s || s.sep || s.leva || s.p < 0.972 || cy - rig.r > 0.03 || !barOut() || fingerHeld() || held2 || tools.busy) { fondoT = 0; return; } if ((fondoT += dt) > 1.5) { fondoT = -3; spezzaFondo(s); } }
// spigolo sottile in giù, largo di traverso al tronco; dopo la caduta sta coricato a terra
function setZeppa(z) { const m = z.o.matrix; m.makeRotationZ(-Math.PI / 2).multiply(flL.makeTranslation(0, 0, -0.0125)); if (z.a) m.premultiply(flL.makeRotationZ(z.a)); m.setPosition(z.x, z.y - z.d * Math.cos(z.a), z.z); z.o.matrixWorldNeedsUpdate = true; }
function zeppeTick(dt) {
  for (const z of zeppe) if (z.slot.sep && z.y > 0.03) {
    // tronco a terra: resta stretto fra i bordi alti delle due parti, finché si toccano
    const S = crollo ? crollo.aste : [], i = S.findIndex((a) => Math.abs(a.z1 - z.slot.z) < 0.02), A = S[i], B = S[i + 1];
    if (!z.v && A && B && B.z0 - A.z1 < 0.02) { const h = Math.sqrt(rad * rad - z.x * z.x), p = crollo.punto(A, h, A.z1), q = crollo.punto(B, h, B.z0); if (q[1] - p[1] < 0.02) { const y = (p[0] + q[0]) / 2, w = (p[1] + q[1]) / 2; if (Math.abs(y - z.y) + Math.abs(w - z.z) > 1e-5) { z.y = y; z.z = w; setZeppa(z); } continue; } }
    z.v += 9.81 * dt; z.y = Math.max(0.026, z.y - z.v * dt); z.a = Math.min(Math.PI / 2, z.a + 5 * dt); if (z.y <= 0.026) z.a = Math.PI / 2; setZeppa(z); }
}
function clearZeppe() { for (const z of zeppe) scene.remove(z.o); zeppe.length = 0; }
// Ceppo di ancoraggio strappato dal verricello: esce con la zolla e si piega verso il tiro, d nel mondo [x, z]
const stumps = [];
function pullUp(A, d) { if (A.su || !A.ref || !A.ref.v || !bosco.oldG) return; stumps.push({ S: bosco.pullOld(A.ref), ax: new THREE.Vector3(d[1], 0, -d[0]), t: 0, d, p: null }); }
function stumpTick(dt) { for (const s of stumps) { if (s.t >= 1) continue; if (!s.p) s.p = s.S.position.clone(); s.t = Math.min(1, s.t + dt / 0.55); const k = 1 - (1 - s.t) ** 3, i = s.S.children[0]; i.quaternion.setFromAxisAngle(s.ax, 0.62 * k).multiply(quU); s.S.position.set(s.p.x + s.d[0] * 0.28 * k, 0.05 * k, s.p.z + s.d[1] * 0.28 * k); } if (stumps.length > 6) stumps.shift(); }
// stacco come in un video montato: l'immagine si scurisce un attimo e chi taglia è già al suo posto con l'attrezzo
function toolCut(fn) { const f = $('#fade'); f.classList.add('on'); setTimeout(() => { try { fn(); } finally { f.classList.remove('on'); } }, 280); }
// punto del fusto anche mentre è inclinato: q in avanti (verso la caduta), l lungo il fusto dal taglio
const treePt = (q, l) => { const T = tree, p = T.at(q, l), d = T.d, o = T.org; return fromLog(o[0] + d[0] * p[0], o[1] + d[1] * p[0], p[1]); };
let camSpot = null; // dove sta la telecamera mentre la pianta cade, se c'è chi tira col verricello
// Freno della catena: lo inserisce chi usa la motosega (tasto FRENO, rig.brakeM) o un contraccolpo (la fisica). Lo toglie sempre la sinistra
let brakeT = 0;
const freno = new Freno({ moto: () => moto, id: () => motoId, oper, tocco: () => { if (!rig.off) haptics.tick(); }, suono: (k) => {
  // clac della leva: plastica dura e nastro d'acciaio; a inserirlo è più secco e più forte
  const m = k === 'metti' ? 1 : 0.7; noise(0.035, 'bandpass', 2500, 1.6, 0.8 * m, 0.012); noise(0.08, 'bandpass', 820, 2.6, 0.75 * m, 0.03); thud(0.3 * m);
} });
function freeBrake() {
  const colpo = !rig.brakeM; rig.brake = rig.brakeM = false; rig.kmax = 0; rig.kicked = false; brakeT = 0; finger.gas = 0;
  if (fingerHeld()) fingerCatch();
  if (avv.on) return; doneMsg = colpo ? 'Freno della catena tolto: puoi riprendere' : 'Freno tolto: la catena \u00E8 libera'; status(doneMsg); hintHold = 2;
}
// mentre gira il fusto la motosega è posata a terra
const sraMani = () => !!(sra && (sra.gt || sra.su));
const frenoOccupato = () => !!trav || freno.fa || avv.on || moving || woodOn || tools.busy || !!flee || sraMani();
function frenoTasto() {
  if (frenoOccupato()) return; closePanels();
  if (freno.on) { setGas(0); stop(); freno.togli(freeBrake); return; }
  setGas(0); stop(); autoLift = false; finger.gas = 0; doneMsg = 'Mette il freno: il polso spinge in avanti il paramano'; status(doneMsg); hintHold = 1;
  freno.metti(() => { rig.brake = rig.brakeM = true; brakeT = 0; });
}
$('#frenoC button').onclick = frenoTasto;
function frenoTick(dt) {
  if (rig.brake && !freno.on && !(freno.gesto === 'metti')) freno.scatta(); // contraccolpo: la leva va in avanti da sola
  freno.tick(dt);
  const t = freno.on ? 'inserito' : 'libero', b = $('#frenoC b'); if (b.textContent !== t) { b.textContent = t; $('#frenoC').classList.toggle('su', freno.on); }
}
// ---------------------------------------------------------------- dall'altra parte del tronco (tasto LATO, traversa.js)
// Sfila la barra, freno della catena, a piedi di là (scavalca, davanti alla testata o attorno all'altro capo), e riprende lo stesso taglio.
// trav.ph: 'sfila' la fisica tira fuori la barra; 'va' cammina, e la motosega della fisica aspetta già pronta dall'altra parte
let trav = null, travW = 0, latoDice = ''; const travC = new THREE.Vector3();
// motosega disegnata (sistema della scansione) coi ramponi in (x, y) del piano di taglio e la barra inclinata di a, da una parte o dall'altra
function sawAt(x, y, a, lato) { const l0 = LOG.lato; LOG.lato = lato; const M = new THREE.Matrix4().compose(onLog(x, y, 0, new THREE.Vector3()), new THREE.Quaternion().setFromEuler(new THREE.Euler(fr.th, lato < 0 ? Math.PI : 0, a)), new THREE.Vector3(1, 1, 1)); LOG.lato = l0; return M.multiply(barG.matrix); }
const pronte = () => [-rig.r - rig.gapX, rig.r + 0.055]; // appena sopra il tronco, dove si comincia un taglio
// tratti di tronco al loro posto: capi, raggio, asse (quota da terra ai due capi)
function tratti() {
  if (crollo) return crollo.aste.map((a) => { const p = crollo.punto(a, 0, a.z0), q = crollo.punto(a, 0, a.z1); return { z0: p[1], z1: q[1], y0: p[0], y1: q[0], r: rad }; });
  return segmentsOf().map((s) => { const z0 = pz ? Math.max(s.z0, -7) : s.z0, z1 = s.z1 + (pz && !s.slot1 ? pz.foot : 0); return pz ? { z0, z1, y0: pzAxis(s, z0), y1: pzAxis(s, s.z1), r: Math.max(pzR(z0), pzR(s.z1)), ra: pzR(z0), rb: pzR(s.z1) } : { z0, z1, y0: cy, y1: cy, r: rad }; });
}
const dorso = (t, z) => t.y0 + (t.y1 - t.y0) * clamp2((z - t.z0) / (t.z1 - t.z0 || 1), 0, 1) + (pz ? pzR(clamp2(z, LOG.start, LOG.end)) : t.r); // quanto è alto lì, da terra
// quello che c'è a terra attorno e che chi cammina evita: c è la distanza comoda, m la minima
function ingombri() {
  const O = [], cap = (a, b, r, c = 0.34, m = 0.2) => O.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r, c, m });
  for (const p of pieces) { const a = p.body.toWorld([0, 0, p.z0]), b = p.body.toWorld([0, 0, p.z1]); cap([a[0], a[2]], [b[0], b[2]], Math.max(pzRaw(p, 0), pzRaw(p, 1)) || rad); }
  if (LOG.scene === 'cavalletto') O.push({ x0: -0.6, x1: 0.6, z0: SB.frames[0] - 0.12, z1: SB.frames[1] + 0.12, c: 0.3, m: 0.1 });
  if (LOG.scene === 'terra') for (const z of crollo ? crollo.rulli.map((q) => q.z) : LOG.supports) cap([-0.42, z], [0.5, z], 0.08, 0.16, 0);
  if (pz) {
    for (const t of bosco.trees) { if (t.state === 'su') { const [x, z] = bosco.at(t.x, t.z); cap([x, z], [x, z], t.d / 200, 0.42, 0.25); } else if (t.logs) t.logs.forEach((g, i) => { if (!i) { const [x, z] = bosco.at(t.x, t.z); cap([x, z], [x, z], g.r); } else if (t !== pz.t) cap(bosco.at(g.a[0], g.a[1]), bosco.at(g.b[0], g.b[1]), g.r); }); }
    for (const b of pz.br) if (!b.off && !b.stub) { const z = b.z + logOff; if (Math.abs(z - rig.z) < 3) cap([b.r * b.c, z], [(b.r + b.L * 0.8) * b.c, z - b.slope * b.L * 0.8], 0.08, 0.28, 0); }
  }
  return O.filter((o) => o.x0 != null || Math.min(Math.hypot(o.ax, o.az - rig.z), Math.hypot(o.bx, o.bz - rig.z)) < 6);
}
// Le strade per passare di là da dove sta adesso: { scavalca, davanti, attorno }, ognuna con la linea da seguire e i secondi, o null; no: perché no
function vie() {
  const L = LOG.lato, A = [oper.p[0], oper.p[1]], T = tratti(), r = pz ? rig.r : rad, z = rig.z, [px, py] = pronte(), M = sawAt(px, py, 0, -L), q = oper.goal(M, { lato: -L, r }, new Float64Array(16)), B = [q[0], q[1]], V = { M, q, scavalca: null, davanti: null, attorno: null, no: {} }; if (!T.length) return V;
  const O = ingombri(), zA = Math.min(...T.map((t) => t.z0)), zB = Math.max(...T.map((t) => t.z1)), rM = Math.max(...T.map((t) => t.r)), W = rM + 2.3, top = Math.max(...T.filter((t) => t.z1 > z - 2.5 && t.z0 < z + 2.5).map((t) => Math.max(dorso(t, t.z0), dorso(t, t.z1))));
  // la barra portata di traverso sporge a sinistra: col tronco alto da quella parte si sta più larghi
  const C = oper.carry, tip = Math.abs(_tip.set(SAW.noseX + SAW.noseR, 0, 0).applyQuaternion(C.rot).x + C.pos.x) + 0.08, muri = (c, m) => T.map((t) => ({ x0: -t.r, x1: t.r, z0: t.z0, z1: t.z1, c, m }));
  const giri = []; for (const e of [1, -1]) {
    if (pz && e < 0) continue; const capo = e > 0 ? zB : zA; // dalla parte della chioma non si passa
    const c = top > 0.5 ? L * e > 0 ? Math.max(0.4, tip) : 0.42 : 0.36, R = { x0: -W, x1: W, z0: e > 0 ? Math.min(A[1], B[1], z) - 0.9 : capo - 1.9, z1: e > 0 ? capo + 1.9 : Math.max(A[1], B[1], z) + 0.9 };
    const o = [...muri(c, 0.22), ...O], a = strada(A, B, [...o, { x0: -0.05, x1: 0.05, z0: e > 0 ? -60 : zB, z1: e > 0 ? zA : 60, c: 0.3, m: 0.2 }], R); if (a) giri.push({ a, e, o, t: new Linea(a).tempo() });
  }
  giri.sort((a, b) => a.t - b.t); V.davanti = giri[0] || null; V.attorno = giri[1] || null; if (!V.davanti) V.no.davanti = 'La strada davanti alla testata è ingombra'; if (!V.attorno) V.no.attorno = pz ? 'Dall\u2019altro capo c\u2019è la chioma: non si passa' : 'Da quella parte la strada è ingombra';
  // scavalcare: accanto al taglio, dove il tronco è basso, sorretto e senza niente dove si mettono i piedi
  if (LOG.scene === 'cavalletto') V.no.scavalca = 'Sul cavalletto il tronco è troppo alto da scavalcare';
  else {
    let best = null, alto = 0; for (const d of [-0.45, 0.45, -0.6, 0.6, -0.8, 0.8, -1.05, 1.05]) {
      const zc = z + d, t = T.find((k) => zc > k.z0 + 0.25 && zc < k.z1 - 0.25 && k.z1 - k.z0 > 0.9); if (!t) continue; const h = dorso(t, zc), rc = pz ? pzR(zc) : rad; if (h > TRA.alto) { alto = h; continue; }
      const via = [-davantiA(rc, h), rc + 0.35, rc + 0.55].every((x) => O.every((o) => lontano(o, L * x, zc) > o.m - 0.02)); if (!via) continue; const c = Math.abs(zc - A[1]) + Math.abs(zc - B[1]) + 0.3 * Math.abs(d); if (!best || c < best.c) best = { c, zc, r: rc, alto: h };
    }
    if (best) { const R = { x0: -W, x1: W, z0: Math.min(A[1], B[1], best.zc) - 1.2, z1: Math.max(A[1], B[1], best.zc) + 1.2 }, muro = { x0: -0.05, x1: 0.05, z0: -60, z1: 60, c: 0.1, m: 0.05 }, o = [...muri(0.25, 0.12), ...O], K = [...o, muro], a = strada(A, [-L * davantiA(best.r, best.alto), best.zc], K, R), b = strada([L * (best.r + 0.5), best.zc], B, K, R); if (a && b) V.scavalca = { ...best, a, b, o, t: new Linea(a).tempo() + new Linea(b).tempo() + 2.6 }; }
    if (!V.scavalca) V.no.scavalca = alto ? 'Troppo alto da scavalcare: ' + Math.round(alto * 100) + ' cm da terra' : 'Qui non c\u2019è posto per scavalcarlo';
  }
  return V;
}
const _tip = new THREE.Vector3(), VIE = ['scavalca', 'davanti', 'attorno'], VIA = { scavalca: 'Scavalca il tronco', davanti: 'Passa davanti alla testata', attorno: 'Gira attorno al tronco' };
const migliore = (V) => V.scavalca ? 'scavalca' : VIE.find((k) => V[k]) || null;
// il tronco sotto la motosega si scavalca? (per la scritta sul tasto, senza cercare la strada)
function basso() { if (LOG.vertical || LOG.scene === 'cavalletto' || !rig) return false; const t = tratti().find((k) => rig.z > k.z0 - 0.02 && rig.z < k.z1 + 0.02); return !!t && dorso(t, rig.z) <= TRA.alto; }
const latoNo = () => avv.on ? 'Prima finisci di accendere la motosega' : aff.on || affApre ? 'Prima finisci di affilare la catena' : rig.stuck ? 'La barra è pizzicata: prima metti un cuneo nel taglio' : slide || slidePending || crollo && !crollo.fermo ? 'Aspetta che il tronco sia fermo' : tools.busy || moving || motoBusy ? 'Un momento: finisce quello che sta facendo' : '';
// comincia a passare di là. via: strada voluta (null: la sceglie lui); poi: 'auto' se di là continua il taglio automatico
function passa(via = null, poi = null) {
  if (LOG.vertical || !rig || woodOn) return false;
  if (trav) { cambiaVia(via); return false; }
  const no = latoNo(); if (no) { doneMsg = no; status(no); hintHold = 2.5; return false; }
  stop(); setGas(0); autoLift = false; finger.gas = 0; finger.id = finger.tip = finger.lift = finger.T = null; dropSticks(); finito = null; throttle = 0; slidePending = null;
  if (!oper.on || !oper.live || arm.on) { toolCut(() => { if (LOG.vertical || trav) return; trav = { ph: 'va', lato: -LOG.lato, poi, mio: false, giro: latoA }; diLa(); }); return true; }
  trav = { ph: 'sfila', via, poi, t: 0, T: null, V: null, lato: -LOG.lato, mio: false, giro: latoA, verso: 1, girato: false }; $('#latoC').classList.add('open'); latoUi(true); return true;
}
// è fuori dal legno, e può alzarsi o arretrare senza toccarlo?
const barraFuori = () => woodGap() > 0.03 && (rig.y > rig.r + 0.02 || rig.x + (SAW.noseX + SAW.noseR) * Math.cos(rig.a) < -rig.r - 0.02);
function cambiaVia(via) {
  const t = trav; if (!t || !via || t.via === via && t.T) return; if (t.ph === 'sfila') { t.via = via; latoUi(true); return; }
  if (!t.T || !t.T.scelta) return; const V = vie(); if (!V[via]) { doneMsg = V.no[via]; status(doneMsg); hintHold = 2.5; return; } parti(V, via);
}
// quanto i piedi stanno dal centro del tronco mentre si taglia (m)
const muroPiedi = () => LOG.scene === 'cavalletto' ? 0.4 : (pz ? rig.r : rad) + 0.06;
function parti(V, via) {
  const t = trav, w = V[via], era = t.T; t.V = V; t.via = via; barG.updateWorldMatrix(true, false);
  t.T = new Traversa(oper, { M: barG.matrixWorld, lato: LOG.lato, r: w.r || rad, alto: w.alto || 0, via, a: w.a, b: w.b, zc: w.zc, ost: w.o, muro: muroPiedi(), tronchi: tratti(), barra: SAW.noseX + SAW.noseR, era, arrivo: () => V });
  t.verso = w.e ? LOG.lato * w.e : 1; t.dice = VIA[via] + (acceso ? ', col freno della catena inserito' : ''); latoUi(true);
}
// ---------------------------------------------------------------- dall'altra parte di una pianta in piedi
// Posto di lavoro attorno al fusto: { psi: da dove taglia, f: fianco, inc: inclinazione della barra }. Di là (altroLato) la barra sta nello stesso piano, dallo stesso
// fianco della pianta, ma ci entra dal capo opposto
const altroLato = () => ({ psi: LOG.psi + Math.PI, f: -fianco, inc: -incTarget });
const quotaP = (D) => D.inc ? zTarget - D.f * pivotT * Math.tan(D.inc) : zTarget;
// pronta: barra di fianco al fusto, ramponi appena dietro (nel piano di taglio)
const pronteP = (D) => { const R = rad * logShape.max, al = -R - 0.03, phi = phiDi(D.inc), la = D.f * (R + 0.05) / Math.cos(phi) - (versoFuori(D.f, phi) > 0 ? 0 : SAW.barH), c = Math.cos(D.psi), s = Math.sin(D.psi); return [al * c - la * s, al * s + la * c]; };
const sawAtP = (D) => { const [x, y] = pronteP(D); frameG.updateWorldMatrix(true, false); return planeMatrix(planeBasis(D.psi, phiDi(D.inc)), quotaP(D), new THREE.Matrix4()).premultiply(frameG.matrixWorld).multiply(new THREE.Matrix4().makeRotationZ(D.psi).setPosition(x, y, 0)).multiply(barG.matrix); };
// quello che chi gira attorno alla pianta deve evitare
function ingombriP() {
  const O = [], add = (a, b, r, c = 0.4, m = 0.2) => { if (Math.min(Math.hypot(a[0], a[1]), Math.hypot(b[0], b[1]), lontano({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r: 0 }, 0, 0)) < 5) O.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r, c, m }); };
  if (bosco) for (const t of bosco.trees) { if (t === bosco.active && t.state === 'su') continue; const [x, z] = bosco.at(t.x, t.z), r = t.d / 200; if (t.state === 'su') add([x, z], [x, z], r); else if (t.logs) t.logs.forEach((g) => add(bosco.at(g.a[0], g.a[1]), bosco.at(g.b[0], g.b[1]), g.r)); }
  for (const p of pieces) { const w = p.body.toWorld([0, 0, 0]); add([w[0], w[2]], [w[0], w[2]], Math.min(0.3, 0.45 * rad), 0.3, 0.12); }
  return O;
}
// la motosega di M alzata e arretrata, barra sempre in avanti: chi la porta è in piedi, e la barra è (quasi) tutta davanti al fusto. Di fianco a sinistra basta poco,
// perché la barra gli gira da quella parte; dall'altro fianco dev'essere uscita del tutto
function inPiedi(M, f, env) { const Mh = M.clone(), e = Mh.elements, h = f < 0 ? SAW.noseX + SAW.noseR + 0.02 : 0.3, l = Math.hypot(e[0], e[2]) || 1; e[12] -= e[0] / l * h; e[14] -= e[2] / l * h; const y = Math.max(e[13], 0.92); e[13] = Math.max(y, 1.06); const q = oper.goal(Mh, env, new Float64Array(16)); e[13] = y; return { M: Mh, q }; } // (sotto il metro la tabella delle posture lo vuole accovacciato)
const fitta = (a, b) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.08)); return Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
// la strada fino al posto D: dietro la pianta, mai davanti se può già cadere (cioè dalla parte della tacca, quando la tacca è aperta)
function vieP(D) {
  barG.updateWorldMatrix(true, false); const M = sawAtP(D), env = { vert: true, trunk: { x: 0, z: 0, r: rad } }, q = oper.goal(M, env, new Float64Array(16)), S0 = inPiedi(barG.matrixWorld, fianco, env), S1 = inPiedi(M, D.f, env), P0 = [oper.p[0], oper.p[1]], A = [S0.q[0], S0.q[1]], B = [S1.q[0], S1.q[1]], P1 = [q[0], q[1]], V = { M, q, Mh: S1.M, qh: S1.q, via0: S0, via: null }, C = oper.carry, tip = Math.abs(_tip.set(SAW.noseX + SAW.noseR, 0, 0).applyQuaternion(C.rot).x + C.pos.x) + 0.1, O = ingombriP(), W = rad + 3, v = notchOf(), L = [];
  for (const e of [1, -1]) { // e: da che parte passa (1: col fusto alla sua sinistra)
    const a0 = Math.atan2(A[1], A[0]), a1 = Math.atan2(B[1], B[0]), da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), g = e > 0 ? (da <= 0 ? da : da - 2 * Math.PI) : (da >= 0 ? da : da + 2 * Math.PI), corto = Math.abs(da) < 0.6; if (corto && Math.abs(g) > 0.61) continue;
    // muro dalla parte dove non deve passare
    const am = a0 + g / 2 + Math.PI, w = [Math.cos(am), Math.sin(am)], o = [{ ax: 0, az: 0, bx: 0, bz: 0, r: rad, c: e > 0 ? Math.max(0.62, tip) : 0.62, m: 0.34 }, ...O], K = corto ? o : [...o, { ax: w[0] * rad, az: w[1] * rad, bx: w[0] * 30, bz: w[1] * 30, r: 0.05, c: 0.3, m: 0.2 }];
    if (v && !corto) { const mx = Math.cos(a0 + g / 2), mz = Math.sin(a0 + g / 2); if (mx * v.d[0] - mz * v.d[1] > 0.1) continue; } // davanti alla tacca non si passa
    const a = strada(A, B, K, { x0: -W, x1: W, z0: -W, z1: W }); if (!a) continue; const p0 = fitta(P0, A), p1 = fitta(B, P1), P = [...p0, ...a.slice(1), ...p1.slice(1)], l = new Linea(P); L.push({ a: P, o, e, g, sA: Math.hypot(A[0] - P0[0], A[1] - P0[1]), sB: Math.hypot(P1[0] - B[0], P1[1] - B[1]), t: l.tempo() });
  }
  L.sort((p, q) => p.t - q.t); V.via = L[0] || null; return V;
}
const latoNoP = () => avv.on ? 'Prima finisci di accendere la motosega' : aff.on || affApre ? 'Prima finisci di affilare la catena' : rig.stuck ? 'La barra è pizzicata: prima batti il cuneo o spingi la pianta' : tree && tree.phase !== 'su' || flee ? 'La pianta sta cadendo' : tools.busy || moving || motoBusy || slide ? 'Un momento: finisce quello che sta facendo' : '';
// va a piedi al posto D e lì riprende. poi: 'auto' se continua il taglio automatico, da passo
function passaP(D, poi = null, passo = null) {
  if (!LOG.vertical || !rig || woodOn || pz || trav) return false; const no = latoNoP(); if (no) { doneMsg = no; status(no); hintHold = 2.5; return false; }
  stop(); setGas(0); autoLift = false; finger.gas = 0; finger.id = finger.tip = finger.lift = finger.T = null; dropSticks(); finito = null; throttle = 0; psiTarget = LOG.psi; const t = { ph: 'sfila', D, poi, passo, t: 0, T: null, mio: false, girato: false, psi0: LOG.psi, psiC: LOG.psi };
  if (!oper.on || !oper.live || arm.on) { toolCut(() => { if (!LOG.vertical || trav) return; if (!D.giro && !notchOf()) grande.dila = !grande.dila; trav = { ...t, ph: 'va' }; diLa(); }); return true; }
  if (!D.giro && !notchOf()) grande.dila = !grande.dila; trav = t; latoPUi(); return true;
}
// la barra è fuori dal legno e può allontanarsi senza toccarlo?
const barraFuoriP = () => !rig.deep() && !rig.touch && woodGap() > 0.02;
function travUP(dt, u) {
  const t = trav; t.t += dt; if (freno.fa) return; const c = Math.cos(LOG.psi), s = Math.sin(LOG.psi), al = rig.x * c + rig.y * s, chiusa = tree && (tree.wedged || tree.cu.list.length) || latOf() < 0.3 * rad;
  if (barraFuoriP()) {
    const V = vieP(t.D), w = V.via; if (!w) { doneMsg = 'Non trovo una strada libera attorno alla pianta'; status(doneMsg); hintHold = 4; trav = null; latoPUi(); return; }
    t.ph = 'va'; barG.updateWorldMatrix(true, false); const g = -w.g; t.giro = Math.atan2(Math.sin(t.D.psi - t.psi0), Math.cos(t.D.psi - t.psi0)); if (Math.abs(g) > 0.9 && Math.sign(t.giro || g) !== Math.sign(g)) t.giro += 2 * Math.PI * Math.sign(g); else if (Math.abs(t.giro) > 3.1) t.giro = Math.PI * Math.sign(g);
    t.T = new Traversa(oper, { M: barG.matrixWorld, r: rad, via: 'pianta', a: w.a, ost: w.o, barra: SAW.noseX + SAW.noseR, corpo: SAW_BOX, pianta: { x: 0, z: 0, r: rad }, via0: V.via0, sA: w.sA, sB: w.sB, arrivo: () => V });
    t.dice = 'Gira attorno alla pianta' + (acceso ? ', col freno della catena inserito' : ''); if (acceso && !freno.on) { t.mio = true; freno.metti(() => { rig.brake = rig.brakeM = true; brakeT = 0; }); } return;
  }
  if (t.t > 8) { doneMsg = 'La barra non si sfila: tirala fuori tu, poi tocca di nuovo LATO'; status(doneMsg); hintHold = 4; trav = null; latoPUi(); return; }
  // dentro il taglio di abbattimento, o coi cunei dietro, esce lungo sé stessa; dalla tacca esce di fianco
  if (rig.deep() && chiusa) { u.jx = -1; u.live = 0.55; } else { u.jy = versoFuori(); u.live = 0.6; } if (rig.incassata() > 0.02) t.dice = 'Sfila la barra dal taglio';
}
function giraP(D) {
  LOG.psi = psiTarget = D.psi = wrapA(D.psi); fianco = D.f; const v = Math.round((D.psi * DEG + 360) % 360) % 360; $('#psi').value = v; $('#sideLbl').textContent = v + '\u00B0'; incTarget = D.inc; const g = Math.round(D.inc * DEG); $('#inc').value = g * fianco; $('#incLbl').textContent = g === 0 ? 'in piano' : Math.abs(g) + '\u00B0 ' + (g > 0 ? '\u2198' : '\u2197'); setDepth(zTarget);
  const [x, y] = pronteP(D); rig.phi = phiDi(D.inc); rig.E = planeBasis(D.psi, rig.phi); Object.assign(rig, { x, y, a: D.psi, st: 0, z: quotaP(D), A: null, q: [0, 0, 0], kd: 0, kw: 0, bodyT: 0, lift: 1, giro: null, vphi: 0, vz: 0, aTgt: D.psi }); giroZ = 0; psiV = 0; aTarget = 0; rig.slot = null; rig.place(rig.frame());
  finger.T = finger.hold = finger.still = finger.zc = null; finger.park = finger.wait = finger.path = 0; solidPrev = null; solidWas = 0; if (arm.on) arm.base = null;
}
// comandi della fisica mentre si passa: prima si sfila la barra dritta lungo sé stessa, poi la motosega sta ferma
function travU(dt, u) {
  const t = trav; if (!t) return; if (t.D) { Object.assign(u, { jx: 0, jy: 0, th: 0, live: 0, wT: 0, aT: rig.a, zT: rig.z, phi: rig.phi, soft: true }); u.trk = null; u.bore = false; if (t.ph === 'sfila') travUP(dt, u); return; } Object.assign(u, { jx: 0, jy: 0, th: 0, live: 0, wT: 0, aT: rig.a, zT: rig.z }); u.trk = null; u.bore = false; if (t.ph !== 'sfila') { u.aT = 0; return; }
  if (freno.fa) return; t.t += dt; if (barraFuori()) { // la mano sul freno prima finisce il suo gesto
    const alta = rig.y > rig.r + 0.02, V = t.vie && !alta ? t.vie : (t.vie = vie()), via = t.via && V[t.via] ? t.via : migliore(V); if (t.via && !V[t.via]) { doneMsg = V.no[t.via]; status(doneMsg); hintHold = 3; }
    if (via === 'scavalca' && !alta) { u.jy = 1; u.live = 0.6; return; } // a metà taglio: prima la alza sopra il tronco, poi va avanti
    if (!via) { doneMsg = 'Non trovo una strada libera per passare di là'; status(doneMsg); hintHold = 4; trav = null; latoUi(); return; }
    t.ph = 'va'; parti(V, via); if (acceso && !freno.on) { t.mio = true; freno.metti(() => { rig.brake = rig.brakeM = true; brakeT = 0; }); } return;
  }
  if (t.t > 6) { doneMsg = 'La barra non si sfila: tirala fuori tu, poi tocca di nuovo LATO'; status(doneMsg); hintHold = 4; trav = null; latoUi(); return; }
  // dentro un taglio, o di fianco e sotto al tronco: indietro lungo la barra; appoggiata sopra: su
  if (rig.incassata() > 0.004 || rig.y < rig.r - 0.02) { u.jx = -1; u.live = 0.55; } else { u.jy = 1; u.live = 0.6; } if (rig.incassata() > 0.02) t.dice = 'Sfila la barra dal taglio';
}
function travTick(dt) {
  const t = trav; if (!t || t.ph !== 'va' || !t.T) return; if (!operHere() || !oper.live) return diLa();
  if (freno.gesto === 'metti' && freno.t < 0.3 && t.T.t === 0 && Math.max(oper.feet.L.up, oper.feet.R.up) < 0.012) return; // prima il freno, poi si parte
  t.T.tick(dt); drawSaw(t.T.M); const k = t.T.k; if (t.D) { t.psiC = t.psi0 + t.giro * smo(clamp2((k - 0.05) / 0.9, 0, 1)); if (!t.girato && k > 0.5) { t.girato = true; giraP(t.D); } if (t.T.done) diLa(); return; } latoA = t.giro + t.verso * Math.PI * smo(clamp2((k - 0.06) / 0.88, 0, 1));
  if (!t.girato && k > 0.5) { t.girato = true; giraLato(t.lato); latoUi(true); } if (t.T.done) diLa();
}
// la motosega della fisica passa dall'altra parte, pronta sopra il tronco: il solco è lo stesso, visto di là
function giraLato(l) { LOG.lato = l; const [x, y] = pronte(); Object.assign(rig, { x, y, a: 0, A: null, q: [0, 0, 0], kd: 0, kw: 0, bodyT: 0, lift: 1, giro: null }); aTarget = 0; reachZ = null; rig.place(rig.frame()); finger.T = finger.hold = finger.still = null; finger.park = finger.wait = finger.path = 0; solidPrev = null; solidWas = 0; if (arm.on) arm.base = null; }
// arrivato (o saltato): toglie il freno e riprende
const dettoLa = () => rig.slot && rig.slot.p > 0.004 && !rig.slot.sep ? 'Dall\u2019altra parte: riprende lo stesso taglio' : 'Dall\u2019altra parte del tronco';
function diLa() {
  const t = trav; if (!t) return; if (t.D) return diLaP(); if (!t.girato) giraLato(t.lato); trav = null; latoA = t.lato < 0 ? Math.PI : 0; $('#latoC').classList.remove('open'); latoUi(); const via = () => { if (t.poi === 'auto' && !auto && !trav) { auto = true; cut.classList.toggle('active', true); cut.textContent = 'Ferma'; } };
  if (t.mio && freno.on && !freno.fa) freno.togli(() => { freeBrake(); doneMsg = dettoLa(); status(doneMsg); hintHold = 2; via(); }); else { doneMsg = dettoLa(); status(doneMsg); hintHold = 2; via(); }
}
function diLaP() {
  const t = trav; if (!t.girato) giraP(t.D); trav = null; latoPUi(); const via = () => { if (t.poi === 'auto' && !auto && !trav) { auto = true; step3 = t.passo; cut.classList.toggle('active', true); cut.textContent = 'Ferma'; } };
  const dice = () => { doneMsg = (rig.cuts.find((c) => Math.abs(c.z - rig.z) < 0.01 && Math.abs(c.E[6] - rig.E[6]) + Math.abs(c.E[7] - rig.E[7]) < 0.03) ? 'Riprende lo stesso taglio' : 'Pronto') + (versoFuori() < 0 && t.poi !== 'auto' ? ' \u00B7 qui taglia la catena di sopra' : ''); status(doneMsg); hintHold = 4; };
  if (t.mio && freno.on && !freno.fa) freno.togli(() => { freeBrake(); dice(); via(); }); else { dice(); via(); }
}
function saltaLato() {
  if (!trav) return; toolCut(() => { if (!trav) return; const mio = trav.mio; trav.ph = 'va'; trav.mio = false; diLa(); oper.snap(); if (mio) { freno.poni(false); freeBrake(); if (!LOG.vertical) { doneMsg = dettoLa(); status(doneMsg); } } });
}
// A mano, su un tronco grosso: quando il taglio non va più avanti dice che cosa manca, se la barra ci arriva abbassando la punta o se bisogna passare di là
const fermoV = { t: 0, p: 0, z: 0, m: '' };
function mancaDice(dt) {
  const s = rig.slot, f = fermoV; if (LOG.vertical && !grossa() || auto || trav || tools.busy || !s || s.sep || s.p < 0.12 || rig.isGone || arm.on) { f.t = 0; f.m = ''; f.p = s ? s.p : 0; return ''; }
  if (s.p > f.p + 0.0015 || Math.abs(s.z - f.z) > 0.01) { f.t = 0; f.p = s.p; f.z = s.z; f.m = ''; return ''; } if ((f.t += dt) < 1.4 || f.m) return f.t < 1.4 ? '' : f.m;
  if (LOG.vertical) { const m = mancaP(); if (m && m.la) return f.m = m.k === 'dietro' ? 'Qui basta: un cuneo dietro, poi LATO, Passa di l\u00E0' : 'Qui la barra non arriva oltre' + LA; f.t = 0.6; return ''; }
  const M = manca(); if (!M || M.la + M.qui - M.piano < 0.03 * M.tutto) { f.t = 0.6; return ''; } if (M.piano > 0.04 * M.tutto && rig.y > -0.75 * rig.r) { f.t = 0.2; return ''; } // c'è ancora da scendere con la barra in piano
  return f.m = M.qui > 0.05 * M.tutto ? 'Abbassa la punta, o tocca LATO e finisci dall\u2019altra parte' : 'Da qui la barra non arriva: tocca LATO e finisci di l\u00E0';
}
// tasto LATO: la strada che farebbe; toccandolo parte, e finché è vicino si può cambiarla
let latoK = '', latoT = 0;
function latoUi(apri) {
  const c = $('#latoC'), v = !LOG.vertical; if (c.hidden === v) c.hidden = !v; if (!v) return; const via = trav ? trav.via || (trav.V ? migliore(trav.V) : null) : null, b = trav ? { scavalca: 'Scavalca', davanti: 'Davanti', attorno: 'Attorno' }[via] || '\u2026' : basso() ? 'Scavalca' : 'Passa';
  const k = [b, !!trav, via].join(); if (k !== latoK || apri) { latoK = k; $('#latoC button b').textContent = b; c.classList.toggle('su', !!trav); for (const e of c.querySelectorAll('.vie button')) { const x = e.dataset.v; e.classList.toggle('on', x === via); e.disabled = !!(trav && trav.V && !trav.V[x]) || LOG.scene === 'cavalletto' && x === 'scavalca' || !!pz && x === 'attorno'; } }
  if (trav && trav.ph === 'va' && trav.T && !trav.T.scelta) c.classList.remove('open');
}
// pianta in piedi: un tasto suo (LATO, Passa di là) porta chi taglia dall'altra parte a riprendere lo stesso taglio; ATTORNO è il cursore coi gradi
// Con la tacca aperta, e finché non ci si è già, porta al posto per il taglio di abbattimento: dietro, in piano, 2 cm sopra il fondo
const dietroP = () => { const v = notchOf(), d = sideDir(); return v && !(tree && (tree.phase !== 'su' || tree.felled)) && v.d[0] * d[0] + v.d[1] * d[1] > -0.7 ? { psi: Math.atan2(v.d[0], -v.d[1]), f: 1, inc: 0 } : null; };
function latoPUi() { const b = $('#diLa'), q = b.querySelector('b'), t = trav && trav.D, l = t ? 'Ci va\u2026' : dietroP() ? 'Vai dietro' : 'Passa di l\u00E0'; if (q.textContent !== l) q.textContent = l; $('#diLaC').classList.toggle('su', !!t); b.disabled = !!t; $('#psi').disabled = !!t; if (t) closePanels(); }
$('#diLa').onclick = () => { closePanels(); const D = dietroP(), v = notchOf(); if (!D) { passaP(altroLato()); return; } const z = zTarget; zTarget = v.h + 0.02; if (!passaP(D)) zTarget = z; };
$('#latoC > button').onclick = () => { if (trav) { $('#latoC').classList.toggle('open'); return; } closePanels($('#latoC')); passa(); };
for (const e of document.querySelectorAll('#latoC .vie button')) e.onclick = () => { if (trav) cambiaVia(e.dataset.v); else { closePanels($('#latoC')); passa(e.dataset.v); } };
cut.onclick = () => {
  if (uomo) return; if (leg) return legCut();
  if (sra && sra.gt) { const g = sra.gt, F = g.fune && gfune && gfune.ph ? gfune : null; if (!sraTira() && sraSalta()) { if (F) F.salta(); else gtro.salta(); } else if (!g.solo && sraTira() && g.N.fatto) (F || gtro).basta(); else if (sraTira() || !g.N.fatto) { g.solo = !g.solo; g.dito = null; if (!g.solo) sra.riparti = false; } sraUi(); return; }
  if (sra && sra.su) return;
  if (sra && acceso) { if (!sraResta().length) { toolCut(sraChiudi); return; } const va = !sra.auto; sraSmette(); sra.auto = va; sra.dito = sra.tap = null; if (sra.auto) for (const b of pz.rami) { b.salta = false; b.prove = 0; } sraUi(); return; }
  if (trav) { if (trav.poi === 'auto') { trav.poi = null; cut.textContent = label(); } else saltaLato(); return; }
  if (avv.on) { if (avv.ph === 'via') avv.gas(); else avv.salta(); return; }
  if (!acceso && !moving && !(tree && tree.phase !== 'su')) return accendi();
  // freno catena: si sblocca tirando indietro la protezione, a gas rilasciato
  if (rig.brake) { setGas(0); if (!freno.fa) freno.togli(freeBrake); return stop(); }
  // barra pizzicata in un tronco: un cuneo battuto nel taglio, dall'alto, lo riapre
  // pianta: si batte il cuneo dietro la barra o, se non c'è posto, si spinge il fusto quel tanto che basta per uscire
  if (canPz()) return startPz();
  if (rig.stuck && LOG.vertical) { if (canWedge()) hitWedge(); else { tree.help = 0.7; knock(); } return stop(); }
  if (rig.stuck) { wedgeLog(rig.slot); return stop(); }
  if (!auto && lav.win.due) { stop(); lav.show(); lav.pick(lav.win.kind); return; }
  if (!auto && !rig.stuck && oper.on && bosco && lav.win.manca && lav.win.auto()) { stop(); return; } // pende indietro e i cunei non bastano
  if (tree && tree.lodged) {
    stop(); shoveTh = null; if (oper.on && bosco && lav.win.auto()) return; // chi taglia sceglie l'ancoraggio, monta il verricello e tira
    tree.winch(); camWant = true; doneMsg = 'Il verricello sposta il piede di lato e lo tira indietro: stai lontano, fuori dalla linea del cavo'; status(doneMsg); hintHold = 4; startFlee(tree); return;
  }
  if (tree && tree.poised) {
    stop(); shoveTh = tree.th; const T = tree;
    if (oper.on && T.heavy) {
      camWant = false; const w = T.d; doneMsg = 'Troppo pesante per la stanga: la alza coi cunei da dietro'; status(doneMsg); hintHold = 4; if (!T.wedged) T.wedge = 0;
      if (strike('cuneo', [{ W: wedgeTail(), D: new THREE.Vector3(w[0], 0, -w[1]) }], (v) => { if (tree === T && T.phase !== 'fermo') T.lift(v); }, { v: () => forza(T.need / (1.9 * T.r)), pair: true, wait: 3, where: wedgeTail, place: T.wedged ? null : putWedges, until: () => tree !== T || T.th > T.pushTo || T.wedge >= T.wmax - 1e-4 })) return;
    } else if (oper.on) return toolCut(() => {
      if (tree !== T || !T.poised) return; camWant = true; flee = camSpot = null; barG.updateWorldMatrix(true, false); doneMsg = 'La spinge con la stanga, da dietro'; status(doneMsg); hintHold = 4;
      tools.push({ D: new THREE.Vector3(T.d[0], 0, -T.d[1]), M: barG.matrixWorld.clone(), where: (h) => treePt(-rad * 0.93, h - T.hb), start: () => T.shove(), over: () => tree !== T || !camWant || !(T.push > 0) && (T.poised || T.phase === 'fermo') });
    });
    T.shove(); camWant = true; knock(); doneMsg = T.hard ? 'Troppo pesante per la stanga: la alzo coi cunei da dietro' : 'La spingo con la stanga, da dietro'; status(doneMsg); hintHold = 4; return;
  }
  if (!auto && canWedge()) { hitWedge(); return; }
  if (canKnock()) { if (!strike('tacca', knockSpots(), () => pullWedge('tasto'), { wait: 0.3 })) pullWedge('tasto'); return; }
  if (!auto && tree && tree.phase !== 'su') return;
  if (!auto && tree && tree.cu.list.length && !rig.inLog()) { // con la barra fuori, per rientrare dal retro passerebbe sui cunei
    if (tree.cu.who && tree.cu.N > 60) { doneMsg = 'I cunei reggono la pianta e la barra ci passerebbe sopra: rientra tu di fianco, fra i cunei e la cerniera'; status(doneMsg); hintHold = 5; return; }
    tree.cu.list = []; doneMsg = 'Tolgo i cunei per rientrare col taglio'; status(doneMsg); hintHold = 3;
  }
  if (gara.on && !window.__autoProva) { doneMsg = 'In una prova tagli tu: il taglio automatico è spento'; status(doneMsg); hintHold = 3; return; }
  // tronco a terra diviso: con la barra nel vuoto fra due parti non c'è niente da tagliare, prima ci si sposta
  if (!auto && crollo && !crollo.asta(rig.z)) { if (crollo.fermo && crollo.poi == null) crolloPosto(); if (crollo.poi != null || !crollo.fermo) { doneMsg = 'Un momento: si sposta sul pezzo pi\u00F9 lungo'; status(doneMsg); hintHold = 2; } return; }
  auto = !auto; autoVolte = autoTip = 0; autoM = null;
  cut.classList.toggle('active', auto);
  cut.textContent = auto ? 'Ferma' : 'Taglio auto';
};
lav = new Lavoro({
  tree: () => tree, tools, group: frameG, wedge: tools.cuneo, get KH() { return KH; }, fromLog, toPx: (v) => toPx(v), ppm: () => planePx().up, port: () => camera.aspect < 1, H: () => TREE.H,
  tree0: () => LOG.vertical && !pz && !woodOn && !moving && !vacant && !arm.on && !flee && !auto && (tree && (tree.poised || tree.lodged) || camAuto < 0.3 && (!tree || tree.phase === 'su')),
  on: () => operOn, wedgeTime: () => canWedge(), ready: () => oper.on && oper.ready && oper.live, brake: () => freno.fa || rig.brake && !rig.brakeM, stop: () => { setGas(0); stop(); }, panels: () => closePanels(), press: () => cut.onclick(),
  // orlo del fusto all'angolo a, e quanto sporge la corteccia
  rimR: (a, z) => rad * radiusAt(a, z), relief: () => 0.4 * BARK[kind].relief,
  chain: () => rig.v || 0, bar: () => tree && rig.slot === tree.cut && rig.inLog() ? rig.W : null, barKey: () => tree && rig.slot === tree.cut && rig.inLog() ? [rig.x, rig.y, rig.a].map((v) => v.toFixed(3)).join() : '',
  // chi taglia lascia la motosega (a terra, o nel taglio se è lì): dove sta e cosa deve evitare camminando
  place: () => { barG.updateWorldMatrix(true, false); const A = bosco && bosco.active, avoid = [[0, 0, rad * 1.4]]; if (bosco) for (const t of bosco.trees) if (t !== A && Math.hypot(t.x - A.x, t.z - A.z) < 4) avoid.push([t.x - A.x, t.z - A.z, 0.25]); return { M: barG.matrixWorld.clone(), inWood: rig.inLog(), avoid, r: rad }; },
  forbid: (t) => gara ? gara.forbid(t) : null, // attrezzi esclusi da una prova (prove.js)
  // stanga (stanga.js): asse del fusto a quella quota, nel mondo, com'è adesso (inclinato e flesso); da che inclinazione si guarda se parte
  axis: (h) => { const q = sweep(h), v = maskU.leanU.value; return new THREE.Vector3(v.x * q, v.y * q, h).applyMatrix4(lav.x.frame()); }, watch: (th) => { shoveTh = th; }, went: () => { camWant = true; }, // da che inclinazione si guarda se parte; partita: visuale lontana e chi spinge scappa
  // verricello (verricello.js)
  rad: () => rad, trunkR: (h) => trunkR(h), lean: () => leanV, sweep, E: () => species[kind].E, crown: () => { let m = 0; for (let h = 2; h < TREE.H; h += 1) m = Math.max(m, crownL(h)); return m; }, cam: () => camera.position, said: () => doneMsg,
  wish: () => { const v = notchOf(); return v ? v.d : gara.p ? gara.d : scout && scout.done && scout.best && !(leanSel > 0 && leanSel < 4) && !rig.cuts.some((c) => c.p > 0.02) && Math.abs(psiTarget) < 0.01 ? dirOf(scout.best.a) : sideDir(); },
  seek: (L) => seekFall(L), seeking: (q) => !!scout && scout.win === q, gap: (d) => corridor(d),
  keep: (L) => { if (bosco) bosco.keep = L; }, // questi fusti restano sempre visibili: ci sono legati verricello e carrucola
  tell: (m) => { doneMsg = m; status(m); hintHold = 3.5; },
  cutCam: () => { farC.jump = true; },
  cade: () => camWant,
  calm: () => { camWant = false; camSpot = null; if (flee) { flee = null; oper.snap(); oper.u.fade.value = oper.u.near.value = 0; } },
  fresh: () => !rig.cuts.some((c) => c.p > 0.02) && !rig.voids.length,
  // porta LATO nel verso d, se non è già stato tagliato niente. Vero se è cambiato
  side: (d) => { if (rig.cuts.some((c) => c.p > 0.02) || rig.voids.length) return false; const a = Math.atan2(-d[0], d[1]), e = Math.atan2(Math.sin(a - psiTarget), Math.cos(a - psiTarget)), v = Math.round(((a * 180 / Math.PI) % 360 + 360) % 360) % 360; if (Math.abs(e) < 0.05) return false; $('#psi').value = v; psiTarget += e; $('#sideLbl').textContent = v + '\u00B0'; return true; },
  model: (d) => { const T = makeTree({ d, h: 0.4, t0: rad * 0.6, close: Math.PI / 3 }, 0.42); Object.assign(T, { d, d0: d, org: [0, 0] }); T.hinge(2 * rad * HINGE, 1.9 * rad); return T; },
  anchors: (lontani) => { const A = bosco.active, L = [], add = (t, d, h, su) => L.push({ x: t.x - A.x, y: A.z - t.z, d: d / 100, r: d / 200, h, su, u: ((t.x * 37.7 + t.z * 91.3) % 1 + 1) % 1, ref: t }); for (const t of bosco.trees) if (t !== A) { if (t.state === 'su' && !t.down) add(t, t.d, 9, true); else if (t.state === 'giu') add(t, t.d, 0.36, false); } for (const c of bosco.old || []) if (!c.rotto && (lontani || !c.lontano)) add(c, c.d, c.h, false); return L; },
  // sistema del fusto (x, y, z in alto) nel mondo: fermo finché è intero, poi si inclina e cade con lui
  frame: () => { frameG.updateWorldMatrix(true, false); return tree && tree.slot ? fallT.multiplyMatrices(frameG.matrixWorld, fallG.matrix) : frameG.matrixWorld; },
  top: () => { if (!tree || tree.phase === 'su') return fromLog(0, 0, 6.5); const p = tree.at(0, (TREE.H - tree.hb) * 0.55), d = tree.d, o = tree.org; return fromLog(o[0] + d[0] * p[0], o[1] + d[1] * p[0], Math.max(0.4, p[1])); },
  flexed: () => flexV, flexTo: (v, k = 1) => { flexV[0] += (v[0] - flexV[0]) * k; flexV[1] += (v[1] - flexV[1]) * k; if (LOG.vertical && !pz) maskU.leanU.value.set(leanV[0] + flexV[0], leanV[1] + flexV[1]); },
  fade: (f) => toolCut(() => { f(); farC.jump = true; }), motor: (on, load) => { winM.to = on; winM.load = load; }, crack: () => crack(1.2, 380), pullUp: (A, d) => pullUp(A, [d.x, d.z]),
  tap: () => { noise(0.05, 'bandpass', 900, 3, 0.35, 0.03); haptics.tick(); },
  // ganasce del tirfor che mordono la fune, a ogni cambio di verso della leva: ferro su ferro, più sordo e più forte sotto carico; col tiro alto la fune scricchiola
  ganasce: (k) => { noise(0.03, 'bandpass', 2300 - 500 * k, 2.4, 0.3 + 0.35 * k, 0.011); noise(0.1, 'bandpass', 640 - 120 * k, 5, 0.35 + 0.75 * k, 0.03 + 0.03 * k); if (k > 0.3) noise(0.12, 'bandpass', 380 + 260 * Math.random(), 11, 0.5 * k, 0.07, 0.12 + 0.2 * Math.random()); thud(0.12 + 0.3 * k); haptics.tick(); }, tick: () => haptics.tick(), buzz: (n) => { haptics.aBody = n; }, thud: (k) => thud(k),
  // il suono sale man mano che il cuneo stringe
  hit: (v, q) => { const k = clamp2(v * q / 5.6, 0.25, 1.4), n = tree ? tree.cu.N : 0; noise(0.2, 'bandpass', 1150 + 500 * Math.min(1, n / 12000), 4, 0.9 * k, 0.07); thud(0.4 * k); haptics.aBody = 12 + 16 * k; },
  orbit: (dx, dy) => { yaw -= dx * 0.008; pitch = clamp2(pitch + dy * 0.006, 0.02, 1.3); }, zoomBy: (k) => { zoom = clamp2(zoom * k, 0.45, 1.8); }, yaw: () => { camera.updateMatrixWorld(); const e = camera.matrixWorld.elements; return Math.atan2(e[8], e[10]); }
});
// Prove (prove.js): una situazione preparata, un paletto da centrare, un voto
// Pianta o.kind, o.d, o.lean con un bosco nuovo attorno; o.ok(x, z): lì si può mettere una vicina; o.dir: verso che deve restare libero
async function situazione(o) {
  if (moving) return false; moving = true; stop(); closePanels(); $('#fade').classList.add('on'); await new Promise((ok) => setTimeout(ok, 270)); let ok = true;
  try { await loadSpecies(o.kind); } catch { ok = false; status('Non riesco a scaricare questo albero: controlla la connessione'); hintHold = 4; }
  if (ok) {
    if (woodOn) showWood(false); if (pz) { leavePz(); emptySpot(); } sceneName = 'pianta'; zTarget = 0.4; if (!bosco) reset();
    kind = o.kind; $('#species').selectedIndex = kind; pickDiameter(o.d); leanSel = 4; plant({ kind, d: o.d, lean: o.lean }, o.ok); reset(); woodK = 0; if (!acceso) accendiSubito(); // in una prova la motosega è già in moto
    const g = leanOf(bosco.active); $('#leanOwn').hidden = false; $('#leanOwn').textContent = g < 1.5 ? 'Quasi dritta' : 'Sua: ' + Math.round(g) + '\u00B0'; $('#lean').selectedIndex = 4;
    // si prova la caduta verso il paletto, con la stessa fisica: le vicine che la fermerebbero si tolgono
    const t0 = performance.now(); for (let i = 0; i < 4 && performance.now() - t0 < 4000; i++) { const P = new ProvaD(o.dir), chi = P.chi; while (!P.finita(6) && performance.now() - t0 < 4000) await new Promise((f) => setTimeout(f, 25)); if (!P.esito || P.esito.down && !P.esito.up || P.esito.hd < 0) break; const t = chi[P.esito.hd][0]; bosco.drop(t); bosco.trees.splice(bosco.trees.indexOf(t), 1); }
    hintHold = 0;
  }
  $('#fade').classList.remove('on'); moving = false; return ok;
}
gara = new Prove({
  scene, load: situazione, panels: () => closePanels(), stop: () => { setGas(0); stop(); }, say: (m, s) => { doneMsg = m; status(m); hintHold = s; }, left: () => { if (!tree && bosco) startScout(); hintHold = 0; doneMsg = tree && tree.phase === 'fermo' ? 'Prova finita: puoi farla a pezzi o scegliere un\u2019altra pianta' : ''; },
  height: (d) => heightOf(d), H: () => TREE.H, rad: () => rad, trunkR: (h) => trunkR(h), notch: () => notchOf(), closeOf: (v) => closeOf(v), dir: () => sideDir(), psi: () => psiTarget, turn: (a) => { psiTarget = a; const v = Math.round(((a / RADI) % 360 + 360) % 360) % 360; $('#psi').value = v; $('#sideLbl').textContent = v + '\u00B0'; }, tick: () => haptics.tick(), rig: () => rig, tree: () => tree, frame: () => lav.x.frame(), guide: () => lav.guide, port: () => camera.aspect < 1,
  camera: () => camera, toPx: (v) => toPx(v), busy: () => tools.busy || lav.open || camAuto > 0.05, crack: () => { crack(0.7, 1000); thud(0.4); }, broken: () => tree && tree.near ? tree.near.filter((N) => N.phase !== 'su').length : 0, danger: () => !!lav.win.w && (lav.win.crushed() || !!lav.win.danger)
});
// pannelli che si aprono sopra l'immagine: tendina in basso, cursori sul bordo, menu. Uno alla volta; si chiudono toccando
// l'immagine e appena si comincia a tagliare
function closePanels(but) {
  if (but !== 'drawer') $('#drawer').classList.remove('open');
  if (but !== 'menu') $('#sensp').hidden = true;
  document.querySelectorAll('.chip.open').forEach((c) => c !== but && c.classList.remove('open'));
}
function tabText() { $('#tab').textContent = SPECIE[kind] + ' ' + diameter; }
$('#tab').onclick = () => { closePanels('drawer'); catUi(); $('#drawer').classList.add('open'); preMoto(); };
{
  // la linguetta si tira anche col dito: in su apre, in giù chiude
  let y0 = null;
  for (const [el, k] of [[$('#tab'), -1], [$('#drawer'), 1]]) {
    el.addEventListener('pointerdown', (e) => { y0 = e.clientY; });
    el.addEventListener('pointerup', (e) => { if (y0 != null && (e.clientY - y0) * k > 36) { closePanels(); if (k < 0) { $('#drawer').classList.add('open'); preMoto(); } } y0 = null; });
  }
  $('#grip').onclick = () => closePanels();
  $('#tab').addEventListener('pointerdown', (e) => $('#tab').setPointerCapture(e.pointerId));
}
document.querySelectorAll('.chip').forEach((c) => {
  let t = 0; if (!c.querySelector('input')) return;
  c.querySelector('button').onclick = () => { if (c.id === 'side' && gara.free) return gara.aim(true); closePanels(c); c.classList.toggle('open'); clearTimeout(t); t = setTimeout(() => c.classList.remove('open'), 6000); };
  const f = c.querySelector('input');
  // dopo aver scelto il cursore si richiude da solo
  f.addEventListener('pointerdown', () => clearTimeout(t));
  f.addEventListener('change', () => { clearTimeout(t); t = setTimeout(() => c.classList.remove('open'), 1600); });
});
$('#reset').onclick = () => { closePanels(); if (gara.p) gara.again(); else reset(); };
$('#scene').onclick = async () => {
  if (moving) return; const via = { cavalletto: 'terra', terra: 'pianta', pianta: 'legna', legna: 'cavalletto', pezzi: 'cavalletto' }[sceneName], poi = () => { sceneName = via; zTarget = { cavalletto: 0.25, terra: 0, pianta: 0.4, legna: 0.25 }[via]; reset(); };
  // la pianta a terra non si perde: si mette da parte, e tornando nel bosco si riprende
  if (pz || canPz()) { moving = true; $('#fade').classList.add('on'); await new Promise((ok) => setTimeout(ok, 270)); if (leg) legVia(); await parcheggia(); moving = false; poi(); $('#fade').classList.remove('on'); return; }
  const A = bosco && bosco.active; if (via === 'pianta' && A && A.state === 'giu') {
    if (A.sosta) { vacant = true; return tornaPz(A); }
    kind = A.kind; $('#species').selectedIndex = kind; pickDiameter(A.d); moving = true; emptySpot(); moving = false; showWood(true); woodK = 0.99; return;
  }
  poi();
};
onkeydown = (e) => {
  if (aff && aff.on) { if (e.code === 'Escape') affEsce(); return; }
  if (e.target.tagName === 'SELECT' && e.code !== 'Space') return;
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) cut.onclick(); }
  if (e.code.startsWith('Arrow')) e.preventDefault();
  if (e.code === 'KeyG' && !e.repeat && gasB.id == null && (acceso || avv.on)) { gasB.id = 'g'; $('#gasB').classList.add('on'); if (avv.on) avv.premi(true); } // gas dalla tastiera
  keys.add(e.code);
};
const gasVia = () => { if (leg) legTasto(false, gasB.id); gasB.id = null; $('#gasB').classList.remove('on'); if (avv.on) avv.premi(false); };
onkeyup = (e) => { keys.delete(e.code); if (e.code === 'KeyG' && gasB.id === 'g') gasVia(); };
onblur = () => { stop(); if (gasB.id != null) gasVia(); for (const st of Object.values(sticks)) st.el.onpointercancel({ pointerId: st.id }); };
document.addEventListener('visibilitychange', () => document.hidden && onblur());
const axisK = (n, a, b) => clamp2(n + Number(keys.has('Key' + a)) - Number(keys.has('Key' + b)), -1, 1);
const keyAxis = (a, b) => Number(keys.has('Key' + a)) - Number(keys.has('Key' + b));

// ---------------------------------------------------------------- telecamera
let yaw = 0.62, pitch = 0.3, zoom = 1, angle = 0;
// Viste (giro, altezza, distanza, prima persona). Tronco coricato: di fronte a chi taglia, di fianco da vicino, dall'alto, in prima persona;
// pianta in piedi: dietro a chi taglia, di fianco, dall'alto, in prima persona. La prima persona sta una spanna a destra degli occhi: da
// lì la barra non è di taglio, si vede dove entra e il dito la può guidare
const views = [[0.62, 0.3, 1], [1.25, 0.14, 0.72], [0.2, 0.8, 1.1], [-0.95, 0.66, 0.9, 1]], viewsV = [views[0], views[1], views[2], [0.42, 0.74, 0.9, 1]];
const viewNow = (i = angle) => (LOG.vertical ? viewsV : views)[i];
// Da una vista all'altra ci si va girando, in mezzo secondo: prima l'immagine saltava. persona: quanto si è in prima persona (0-1)
let viewGo = null, persona = 0, viewSay = null;
function goView(i, snap = false) {
  angle = i; const v = viewNow(), w = Math.atan2(Math.sin(v[0] - yaw), Math.cos(v[0] - yaw));
  viewGo = { a: [yaw, pitch, zoom, panX, panY, persona], b: [yaw + w, v[1], v[2], 0, 0, v[3] || 0], t: snap ? 1 : 0 }; if (snap) viewTick(0);
}
function viewTick(dt) {
  const g = viewGo; if (!g) return; g.t = Math.min(1, g.t + dt / 0.55); const k = g.t * g.t * (3 - 2 * g.t);
  [yaw, pitch, zoom, panX, panY, persona] = g.a.map((x, n) => x + (g.b[n] - x) * k); if (g.t >= 1) { yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); viewGo = null; }
}
const canvas = renderer.domElement;
// spostamento dell'inquadratura (metri, nel piano dello schermo) fatto col pad
let panX = 0, panY = 0;
// si passa alla vista dopo, dal menu o dal tasto in alto; la scelta resta anche riaprendo la pagina
$('#cam').onclick = $('#camB').onclick = () => {
  if (leg) { const C = leg.cam; C.v = (C.v + 1) % LEGV.length; C.y = C.p = 0; C.z = 1; viewSay = ['Visuale ' + ['di fronte', 'dalle spalle', 'dall\u2019alto', 'da vicino'][C.v] + ' \u00B7 il joystick VISTA la gira', 2]; return; }
  if (sra) { const C = sra.cam; C.v = (C.v + 1) % SRAV.length; C.y = C.p = 0; C.z = 1; viewSay = ['Visuale ' + ['di tre quarti', 'da dietro la spalla', 'dall\u2019alto', 'da vicino'][C.v] + ' \u00B7 il joystick VISTA la gira', 2]; return; }
  if (!tornaCeppo()) return; goView((angle + 1) % views.length); viewSay = ['Visuale ' + [LOG.vertical ? 'alle spalle di chi taglia' : 'di fronte a chi taglia', 'di fianco, da vicino', 'dall\u2019alto', LOG.vertical && camera.aspect > 1 ? 'da sopra la spalla' : 'in prima persona'][angle], 1.5];
  try { localStorage.setItem('taglio3d.vista', angle); } catch {}
};
try { const v = Number(localStorage.getItem('taglio3d.vista')); if (v > 0 && v < views.length) angle = v; } catch {}
// pad della visuale: come il touchpad di un portatile
{
  const vp = canvas, pts = new Map();
  let lastTap = 0, two = null;
  const pair = () => {
    const [p, q] = [...pts.values()];
    return { cx: (p.x + q.x) / 2, cy: (p.y + q.y) / 2, d: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)) };
  };
  const panBy = (dx, dy) => {
    const k = fitDist * zoom * 1.3 / Math.max(vw(), vh());
    panX = clamp2(panX - dx * k, -1.2, 1.2);
    panY = clamp2(panY + dy * k, -0.8, 0.8);
  };
  let grab = null;
  vp.onpointerdown = (e) => {
    vp.setPointerCapture(e.pointerId);
    if (aff.on) { aff.giu(e); e.preventDefault(); return; }
    if (sra) { sraGiu(e); e.preventDefault(); return; }
    if (leg) { legGiu(e); e.preventDefault(); return; }
    if (avv.giu(e, pts.size)) { closePanels(); e.preventDefault(); return; } // cordino d'avviamento
    if (lav.down(e)) { e.preventDefault(); return; } // un attrezzo in mano: il dito è suo
    if (onSaw(e)) { fingerGrab(e); closePanels(); e.preventDefault(); return; }
    if (finger.id != null) { const q = onBar(e); if (q) { tipGrab(e, q); e.preventDefault(); return; } }
    if (!pts.size && onWedge(e)) { grab = { id: e.pointerId, x: e.clientX, y: e.clientY }; closePanels(); e.preventDefault(); return; }
    if (!pts.size) { const q = onBar(e); if (q) { tipGrab(e, q); closePanels(); e.preventDefault(); return; } }
    // durante la caduta (e a pianta ferma, se si trascina) il dito gira la visuale della caduta; un tocco a pianta ferma riporta al ceppo
    if (camWant && camAuto > 0.05 && tree && LOG.vertical) cadV.tap = pts.size ? null : { id: e.pointerId, x: e.clientX, y: e.clientY }; else { cadV.tap = null; camWant = false; }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey });
    closePanels();
    two = pts.size === 2 ? pair() : null;
    const now = performance.now();
    if (pts.size === 1 && now - lastTap < 300 && !woodOn && !avv.on) goView(angle); else if (viewGo && viewGo.t > 0.05) viewGo = null;
    lastTap = now;
    e.preventDefault();
  };
  vp.oncontextmenu = (e) => e.preventDefault();
  vp.onpointermove = (e) => {
    if (aff.on) { for (const q of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) aff.muovi(q); aff.muovi(e); return; }
    if (sra) { sraMuovi(e); return; }
    if (leg) { legMuovi(e); return; }
    if (avv.muovi(e)) { if (avv.dito) { pts.delete(e.pointerId); two = null; } else { const p = pts.get(e.pointerId); if (p) { p.x = e.clientX; p.y = e.clientY; } } return; } // uno strappo cominciato lontano dalla manopola non gira la visuale
    if (lav.move(e)) return;
    if (grab && grab.id === e.pointerId) { if (Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 24) { grab = null; pullWedge('dito'); } return; }
    if (finger.id === e.pointerId) { finger.x = e.clientX; finger.y = e.clientY; return; }
    if (finger.tip && finger.tip.id === e.pointerId) { finger.tip.x = e.clientX; finger.tip.y = e.clientY; return; }
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (camWant && camAuto > 0.05 && tree && LOG.vertical) {
      if (cadV.tap && Math.hypot(e.clientX - cadV.tap.x, e.clientY - cadV.tap.y) > 9) cadV.tap = null; if (pts.size === 2 && two) { const n = pair(); cadV.z = clamp2(cadV.z * two.d / n.d, 0.35, 1.8); two = n; } else if (!cadV.tap) { cadV.y -= dx * 0.006; cadV.p = clamp2(cadV.p + dy * 0.004, -0.5, 1.1); }
      return;
    }
    if (pts.size === 1) {
      if (woodOn) lookBy(dx, dy);
      else if (p.pan) panBy(dx, dy);
      else { yaw -= dx * 0.008; pitch = clamp2(pitch + dy * 0.006, 0.02, 1.3); }
    } else if (pts.size === 2 && two && !woodOn) {
      viewGo = null;
      // due dita: la distanza ingrandisce, il centro sposta
      const n = pair();
      zoom = clamp2(zoom * two.d / n.d, 0.45, 1.8);
      panBy(n.cx - two.cx, n.cy - two.cy);
      two = n;
    }
  };
  vp.onpointerup = vp.onpointercancel = vp.onlostpointercapture = (e) => {
    if (aff.on) { aff.alza(e); return; }
    if (sra || sraDita.has(e.pointerId)) { sraSu(e); return; }
    if (leg) { legSu(e); return; }
    if (avv.su(e)) return;
    if (lav.up(e)) return;
    if (grab && grab.id === e.pointerId) { grab = null; if (e.type === 'pointerup') pullWedge('dito'); return; }
    if (finger.id === e.pointerId) { fingerDrop(); return; }
    if (finger.tip && finger.tip.id === e.pointerId) { tipDrop(); return; }
    if (!pts.delete(e.pointerId)) return;
    if (cadV.tap && cadV.tap.id === e.pointerId) { cadV.tap = null; if (e.type === 'pointerup' && !uomo) tornaCeppo(); }
    two = pts.size === 2 ? pair() : null;
  };
  vp.onwheel = (e) => { e.preventDefault(); if (aff.on) return aff.rotella(e.deltaY); if (sra) { sra.cam.z = clamp2(sra.cam.z * Math.exp(e.deltaY * 1e-3), 0.45, 1.9); return; } zoom = clamp2(zoom * Math.exp(e.deltaY * 1e-3), 0.45, 1.8); };
}
function onResize() {
  readSize();
  renderer.setPixelRatio(Math.min(devicePixelRatio, aff && aff.on ? affDen : sharp ? (mobile ? 2.6 : 2.5) : DENS[dens]));
  renderer.setSize(vw(), vh(), false);
  camera.aspect = vw() / vh();
  // obiettivo da telefono: campo orizzontale di almeno 60° anche in verticale
  LENTE.t = camera.aspect >= 1 ? Math.tan(Math.PI / 8) : Math.tan(26 * Math.PI / 180) / camera.aspect; LENTE.k = 0; lente(1);
  // in verticale il centro dell'inquadratura va a metà fra la riga in alto e i joystick, e la distanza si sceglie perché la
  // scena ci stia (dalle gambe del cavalletto alla motosega sopra il tronco: ~1,2 m)
  if (camera.aspect < 1) {
    const top = 78, bottom = vh() - 118, frac = Math.max(0.25, (bottom - top) / vh());
    camera.setViewOffset(vw(), vh(), 0, vh() / 2 - (top + bottom) / 2, vw(), vh());
    fitDist = Math.max(1.15, 0.62 / (LENTE.t * frac));
  } else {
    camera.clearViewOffset();
    fitDist = vh() < 520 ? 1.85 : 2.1;
  }
  camera.updateProjectionMatrix(); if (aff) aff.ridim();
}
let fitDist = 2.1, pivotV = 0.09;
// Prospettiva. Le viste sono pensate col campo largo di qui sopra (tangente di mezzo campo t), che da un metro e mezzo ingrossa ciò che è
// vicino: la testa di chi taglia veniva un terzo più grande dei piedi. Per ultimo la telecamera arretra di k volte dal punto che guarda e
// l'obiettivo si stringe di altrettanto: lì l'inquadratura resta uguale, ma le proporzioni sono quelle viste da 3 metri, come in un video.
// Con la pianta in piedi meno, perché si veda il bosco dietro. In prima persona, camminando nel bosco, mentre la pianta cade, col verricello e
// col telefono in mano resta il campo largo (k = 1). Numeri: tangente di mezzo campo voluta, telefono in verticale e in orizzontale
const LENTE = { t: 1, k: 0, coricato: [0.48, 0.31], pianta: [0.68, 0.345] };
const smo = (x) => x * x * (3 - 2 * x);
function lente(k) { if (Math.abs(k - LENTE.k) < 1e-5) return; LENTE.k = k; camera.fov = 2 * Math.atan(LENTE.t / k) * 180 / Math.PI; camera.updateProjectionMatrix(); }
function arretra(center, w) {
  const K = window.__KV || clamp2(LENTE.t / LENTE[LOG.vertical ? 'pianta' : 'coricato'][camera.aspect < 1 ? 0 : 1], 1, 1.95), p = camera.position; let k = 1 + (K - 1) * w;
  // radura: non oltre il bordo del terreno, dove la foto sale in verticale
  if (!LOG.vertical && !pz) while (k > 1.02 && Math.hypot(center.x + (p.x - center.x) * k, center.z + (p.z - center.z) * k) > 4.9) k = 1 + (k - 1) * 0.94 - 0.002;
  k = Math.max(1, k); lente(k); if (k > 1) { p.sub(center).multiplyScalar(k).add(center); p.y = Math.max(0.15, p.y); camera.lookAt(center); }
}
// Nitidezza: punti disegnati per punto della pagina. Automatica: si parte da 1,6 sul telefono (1,3 con le schede grafiche più
// lente, 1,75 sul computer); se per 4 s le immagini arrivano tutte in tempo si sale. Se rallentano (meno di ~42 al secondo)
// prima si disegnano meno trucioli in volo, a parità di volume, poi si scende di un livello (l'ultimo solo sotto le 30), e a un
// livello che è andato lento non si torna più. Alta: sempre quella dello schermo (fino a 2,6)
const DENS = [0.85, 1.05, 1.3, 1.6, 1.75, 2.1, 2.6];
let dens = slowGpu ? 2 : mobile ? 3 : 4, densTop = mobile ? 6 : 5, sharp = false, frameMs = 25, slowT = 0, fastT = 0;
const dens0 = dens;
try { sharp = localStorage.getItem('nitidezza') === 'alta'; } catch {}
// fluidità da leggere in fondo al menu: adesso e mentre taglia (medie sugli ultimi secondi)
let fAll = 16.7, fCut = 0, fT = 0;
const fSra = { t: 0, n: 0, s: 0, k: 0, peggio: 0 }; // mentre si srama, dentro la chioma: tutto il lavoro, e il secondo più lento
function fluid(ms) {
  if (ms > 1500 || ms <= 0) return;
  fAll += (ms - fAll) * 0.03;
  if (sra) { fSra.t += ms; fSra.n++; fSra.s += ms; if (++fSra.k && fSra.s > 1000) { fSra.peggio = Math.max(fSra.peggio, fSra.s / fSra.k); fSra.s = fSra.k = 0; } }
  if (rig.contact && rig.v > 1) fCut = fCut ? fCut + (ms - fCut) * 0.03 : ms;
  if ($('#sensp').hidden || (fT += ms) < 500) return;
  fT = 0; $('#fps').textContent = 'immagini al secondo: ' + Math.round(1e3 / fAll) + (fCut ? ' \u00B7 mentre taglia ' + Math.round(1e3 / fCut) : '') + (fSra.peggio ? ' \u00B7 mentre srama ' + Math.round(1e3 * fSra.n / fSra.t) + ' (minimo ' + Math.round(1e3 / fSra.peggio) + ')' : '') + ' \u00B7 nitidezza ' + decimal(renderer.getPixelRatio());
}
function watchSpeed(ms) {
  if (ms > 400 || navigator.webdriver || sharp) return;
  frameMs += (ms - frameMs) * 0.05;
  const busy = dust.airborne > 1200, late = frameMs > 24;
  if (busy) dust.load = clamp2(dust.load + (late ? -0.25 : frameMs < 18.5 ? 0.05 : 0) * ms / 1e3, 0.45, 1);
  slowT = frameMs > (dens > 1 ? 24 : 34) && !(busy && dust.load > 0.46) ? slowT + ms : 0;
  fastT = frameMs < 17.6 ? fastT + ms : 0;
  const d = slowT > 1800 ? -1 : fastT > 4000 && dens < densTop && DENS[dens] < devicePixelRatio ? 1 : 0;
  if (!d || dens + d < 0) return;
  if (d < 0) densTop = dens - 1;
  dens += d; slowT = fastT = 0; frameMs = 25; onResize();
}
// sfondo a 360° più definito (6K): solo con la nitidezza alta, perché occupa il doppio della memoria della scheda grafica
let bg6 = !mobile;
function sharpBg() {
  if (bg6 || !sharp || renderer.capabilities.maxTextureSize < 8192) return;
  bg6 = true;
  texLoader.load('tex/bg6k.jpg', (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    const m = sky.material, old = m.map; m.map = t; old.dispose();
  }, undefined, () => { bg6 = false; });
}
onresize = onResize;
// qualunque cosa cambi misura (pannello, dati, schermo) i comandi si risistemano
{ let k = '', t = 0; const key = () => [vw(), vh()].join();
  const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => { const q = key(); if (q !== k) { k = q; onResize(); } }, 60); });
  for (const e of [document.documentElement, document.body]) ro.observe(e); }

// messaggi della tacca: profondità, quanto manca all'incontro dei due tagli, cerniera
function toolHint() { const J = tools.job, k = J.kind; if (k === 'avvia') return $('#hint').textContent; if (k === 'mano' || k === 'stanga' && lav.tool === 'stanga') return lav.hint(); return k === 'zeppa' && J.o.fine ? 'Batte il cuneo: le ultime fibre in fondo si spezzano' : k === 'zeppa' ? 'Mette un cuneo nel taglio, cos\u00EC il tronco non stringe la barra' : k === 'stanga' ? 'Spinge la pianta con la stanga, da dietro' : k === 'verricello' ? (tree && tree.pull ? 'Il verricello sposta il piede e lo tira via' : doneMsg) : (k === 'tacca' ? 'Fa saltare il cuneo' : J.o.place && ['posa', 'va', 'mette'].includes(J.ph) ? 'Infila i cunei nel taglio' : tree && tree.wedged && J.hits ? 'Pianta ' + leanNow() : 'Batte i cunei con l\u2019accetta') + (auto ? '' : ' \u00B7 Tocca la motosega per riprenderla'); }
const leanNow = () => tree.th < -0.0009 ? 'ancora indietro di ' + decimal(-tree.th * 180 / Math.PI) + '\u00B0' : 'sollevata di ' + decimal(Math.max(0, tree.th) * 180 / Math.PI) + '\u00B0';
function treeHint() {
  if (tools.busy) return toolHint();
  const push = ' \u00B7 spinta ' + Math.round(rig.push / 5) * 5 + ' N', cm = (v) => decimal(Math.max(0, v) * 100) + ' cm';
  if (rig.slot && rig.slot.tilted) {
    let g = rig.gap; if (g != null && grossa()) { g = obliquoP(); if (g != null && g < -0.012 && !auto) return 'Fermati: l\u2019inclinato \u00E8 gi\u00E0 oltre il fondo'; if (g != null && g < 0.004 && !auto) { const m = mancaP(); if (!m || m.la || m.k === 'piano') return 'Inclinato fatto: esci' + (!m ? ', il cuneo si stacca o toglilo tu' : m.la ? ', poi LATO, Passa di l\u00E0' : ' e riporta INCLINA in piano'); return 'Basta cos\u00EC: ' + mezzo(); } } // quanto manca dove la barra arriva, non all'altro capo
    return g != null ? 'Taglio inclinato: mancano ' + cm(g) + push : 'Taglio inclinato' + push;
  }
  if (tree && tree.phase !== 'su') return doneMsg;
  const h = hinge() == null ? null : grossa() ? cernieraP() : hinge();
  if (h != null && auto && (step3 === 'punta' || step3 === 'punta2')) return 'Taglio di punta dietro la cerniera: entra piano, con la parte bassa del puntale' + push;
  if (h != null && auto && (step3 === 'verso' || step3 === 'lembo')) return step3 === 'verso' ? 'Taglio verso dietro: resta un lembo di ' + Math.round(tree.strapA * 1e4) + ' cm\u00B2 che tiene la pianta' : 'Taglio il lembo da dietro \u00B7 cerniera ' + cm(h) + push;
  if (h != null && grossa() && !auto && h < 2 * rad * HINGE * 1.06 && h > 2 * rad * HINGE * 0.9) { const m = mancaP(); if (m && m.la) return 'Cerniera giusta qui: un cuneo dietro, poi LATO, Passa di l\u00E0'; }
  if (h != null) return h < 2 * rad * HINGE * 0.98 ? 'Cerniera di soli ' + cm(h) + ': fermati, va lasciato 1/' + Math.round(1 / HINGE) + ' del diametro (' + cm(2 * rad * HINGE) + ')' : 'Cerniera ' + cm(h) + ', fermati a ' + cm(2 * rad * HINGE) + push;
  const dep = rad - latOf(), fondo = Math.max(2 * rad * NOTCH, rad - pivotT); if (grossa() && !auto && dep >= fondo - 0.002 && dep < rad) {
    if (dep > fondo + 0.02) return 'Fermati: ' + cm(dep) + ', la tacca \u00E8 gi\u00E0 troppo profonda';
    const m = mancaP(); if (m && m.la) return 'Basta cos\u00EC, la barra non arriva oltre' + LA; if (m && m.k === 'piano') return 'Basta cos\u00EC: ' + mezzo(); if (!m && baseCut() && rig.slot && !rig.slot.tilted && !notchOf()) return 'Tacca tagliata: esci, il cuneo si stacca o toglilo tu';}
  const mira = grossa() ? fondo : 2 * rad * NOTCH, fatto = grossa() && rig.cuts.some((c) => c.tilted && c.cutIn > 0 && !rig.voids.some((v) => v.a === c || v.b === c));
  return dep >= mira - 0.002 && dep < rad ? 'Tacca profonda ' + cm(dep) + ': basta cos\u00EC' + (fatto ? ', togli la barra' : ' (1/5 del diametro). Togli la barra e porta INCLINA a 60\u00B0') : 'Tacca: ' + cm(dep) + ' di ' + cm(mira) + push;
}
function nextHint() {
  if (tools.busy) return toolHint();
  if (rig.inLog()) return null;
  if (tree && tree.phase !== 'su') return doneMsg;
  { const f = lav.win.sawHint(); if (f) return f; }
  if (canWedge()) return tree.cu.list.length ? 'Cunei dentro: la pianta \u00E8 ' + leanNow() + ' \u00B7 Batti ancora, col tasto o con l\u2019accetta' : tree.wedge ? 'Cuneo dentro: la pianta \u00E8 ' + leanNow() + (tree.wedge >= tree.wmax - 1e-4 ? tree.load(tree.th) < 0 && tree.th > 0.02 ? ' \u00B7 Pende troppo indietro: tocca Usa il ' + lav.win.meglio() : ' \u00B7 Non parte: ' + (lav.win.manca ? 'tocca Usa il ' + lav.win.meglio() + ', o ' : '') + 'assottiglia un po\u2019 la cerniera' : ' \u00B7 Batti ancora') : 'Cerniera di ' + decimal(tree.t * 100) + ' cm: batti il cuneo, o mettilo tu col dito da ATTREZZI';
  const v = notchOf(), b = baseCut();
  { const g = gara.hint(); if (g) return g; }
  if (!rig.cuts.length && LOG.vertical && bosco) { const g = lav.win.prima; return ((g ? 'Pende indietro di ' + Math.round(g) + '\u00B0: lega prima la fune (ATTREZZI), poi la tacca' : leanSel === 4 || !leanSel ? leanText() : '') + pathText()).replace(/^ \u00B7 /, ''); }
  if (!rig.cuts.length && leanSel) return ['', 'La pianta pende dalla parte di ATTORNO 0\u00B0: con la tacca l\u00EC, tagliando da dietro il fusto pu\u00F2 spaccarsi', 'La pianta pende dalla parte opposta a ATTORNO 0\u00B0: per farla cadere di qua servir\u00E0 il cuneo', 'La pianta pende di lato: la cerniera deve restare intera'][leanSel];
  if (grossa() && !auto && v && tree && tree.cut) { const m = mancaP(); if (m && !m.la) return 'Taglia quel che resta, fino alla cerniera di ' + decimal(200 * rad * HINGE) + ' cm'; if (m) return (tree.cu.list.length || tree.wedged ? 'Qui la barra non arriva oltre: ' : 'Qui basta: un cuneo dietro, poi ') + 'LATO, Passa di l\u00E0'; }
  if (tree && tree.strapA) return 'Il lembo dietro tiene la pianta: controlla la cerniera (' + decimal(tree.t * 100) + ' cm), poi taglia il lembo da dietro';
  if (grossa() && !auto) { // più grossa della barra: si gira attorno al fusto
    const m = mancaP(); if (m && m.la) return 'Qui la barra non arriva oltre: LATO, Passa di l\u00E0';
    if (!v && b && rad - pivotT > rad * NOTCH) {
      const ob = Math.abs(incTarget) > 0.5; if (!m) return 'Tacca tagliata: se il cuneo resta, tocca Togli il cuneo';
      return m.k === 'piano' ? ob ? 'Riporta INCLINA in piano: quel taglio non \u00E8 finito' : 'Finisci il taglio in piano, fino alle stanghette' : ob ? 'Ora il taglio inclinato: scendi finch\u00E9 incontra quello in piano' : 'Taglio in piano fatto: porta INCLINA a 60\u00B0 per chiudere la tacca';
    }
  }
  { const L = lineSay(); if (L) return L; }
  if (v && !dietroP() && !arm.on && tree && tree.cut && tree.cut.cutIn > 0 && Math.abs(tree.cut.z - rig.z) < 0.012) return 'Taglio di abbattimento: riprendilo fino alla cerniera, ' + decimal(200 * rad * HINGE) + ' cm';
  if (v && dietroP() && oper.on && !arm.on) return 'Tacca fatta: tocca LATO, Vai dietro';
  if (v) { const d = sideDir(); return v.d[0] * d[0] + v.d[1] * d[1] < -0.7 ? Math.abs(zTarget - v.h - 0.02) < 0.012 && Math.abs(incTarget) < 0.05 ? 'Altezza giusta: taglia fino alla cerniera, ' + decimal(200 * rad * HINGE) + ' cm' : 'Dietro la tacca: ALTEZZA 2 cm sopra il fondo, poi taglia fino alla cerniera' : 'Tacca fatta: tocca LATO per passare di l\u00E0 e INCLINA in piano per il taglio di abbattimento'; }
  { const N = wedgeHeld(); if (N && N.F <= KNOCK) return 'Il cuneo \u00E8 attaccato per poco: trascinalo fuori col dito o tocca Togli il cuneo'; }
  if (b && rad - pivotT > rad * NOTCH) return Math.abs(incTarget) > 12 * RADI && agg.P ? 'Agganciato al fondo del primo taglio: spingi, si ferma da solo dove si incontrano' : Math.abs(incTarget) > 0.5 ? 'Ora il taglio inclinato: scendi finch\u00E9 incontra quello in piano' : agg.on && finger.on ? 'Taglio in piano fatto: con TIENI vai di lato per inclinare, poi spingi: si aggancia da solo al fondo' : 'Taglio in piano fatto: porta INCLINA a 60\u00B0 per chiudere la tacca';
  return null;
}
// ---------------------------------------------------------------- ciclo
const decimal = (n) => n.toFixed(1).replace('.', ',');
const sawM = new THREE.Matrix4(), sawL = new THREE.Matrix4();
// ---------------------------------------------------------------- riga di taglio (menu, Riga di taglio)
// Tratteggiata sulla corteccia: dove passerà la barra con l'altezza, il lato e l'inclinazione di adesso. Per la tacca il colore dice se il
// taglio inclinato incontra il fondo di quello in piano: verde entro pochi millimetri, gialla se manca poco (2 cm), rossa se no. Per il
// taglio di abbattimento conta l'altezza sul fondo della tacca (da 1 a 5 cm) e che sia in piano e dalla parte opposta. Le stanghette ai
// lati sono il fine corsa: un quinto del diametro per la tacca, la cerniera (un decimo) per l'abbattimento
const LINE = { verde: new THREE.Color('#2fe066'), gialla: new THREE.Color('#ffd21f'), rossa: new THREE.Color('#ff3b26') };
const cutLine = { on: true, t: 9, st: null, a: 0, col: new THREE.Color() };
try { cutLine.on = localStorage.getItem('taglio3d.riga') !== 'no'; } catch { /* niente memoria */ }
const DEG = 180 / Math.PI, RADI = Math.PI / 180, cmOf = (m) => decimal(Math.max(0.1, Math.abs(m) * 100)) + ' cm';
// quale taglio in piano, da questo lato, può chiudere la tacca (a qualunque altezza)
const flatHere = (d) => rig.cuts.filter((c) => !c.tilted && c.cutIn > 0 && !rig.voids.some((v) => (v.a === c || v.b === c) && v.d[0] * d[0] + v.d[1] * d[1] > 0.7)).map((c) => ({ c, f: frontLine(c, d) })).filter((q) => q.f && q.f.t1 < rad * 0.96).sort((p, q) => Math.abs(p.c.z - zTarget) - Math.abs(q.c.z - zTarget))[0] || null;
// retta del fondo di un taglio in piano: verso e distanza dall'asse. È il verso, entro 36 gradi da d, in cui il legno rimasto sporge meno
function frontLine(c, d) {
  if (grossa()) { const q = strisce(c, d); return q.n > 0.25 * q.tutte ? { d, t1: q.t, a0: 0, a: 0 } : null; }
  const o = c.fline, a0 = Math.atan2(d[1], d[0]); if (o && o.ver === c.ver && Math.abs(wrapA(o.a - a0)) < 40 * RADI && Math.abs(wrapA(o.a0 - a0)) < 1 * RADI) return o.t1 == null ? null : o;
  const at = (a) => { const f = c.front([Math.cos(a), Math.sin(a)]); return f ? f.t1 : 9; }; let b = a0, tb = at(a0);
  if (tb < rad * 0.96) { for (const st of [12, 6, 3, 1.5]) for (const q of st === 12 ? [-3, -2, -1, 1, 2, 3] : [-1, 1]) { const a = b + q * st * RADI, t = at(a); if (Math.abs(wrapA(a - a0)) < 40 * RADI && t < tb - 1e-4) { tb = t; b = a; } } }
  c.fline = { ver: c.ver, a0, a: b, d: [Math.cos(b), Math.sin(b)], t1: tb > 8 ? null : tb }; return tb > 8 ? null : c.fline;
}
function lineState() {
  if (!rig || tools.busy || woodOn || moving || vacant || flee || rig.slot && rig.slot.sep) return null;
  if (!LOG.vertical) return trav || rig.isGone ? null : { c: rig.nearSupport && !rig.inLog() ? 'rossa' : 'verde', say: null, la: arcoLa() };
  if (trav || tree && tree.phase !== 'su') return null;
  const d = sideDir(), E = rig.E, ph = Math.asin(clamp2(Math.hypot(E[6], E[7]), 0, 1)), v = notchOf(), W = ['verde', 'gialla', 'rossa'], flat = ph < 3 * RADI;
  if (v) {
    const k = v.d[0] * d[0] + v.d[1] * d[1]; if (k > 0.7) return { c: 'verde', say: null }; // si allarga la tacca
    // abbattimento: in piano, dalla parte opposta, poco sopra il fondo della tacca
    const up = rig.z - v.h, off = Math.acos(clamp2(-k, -1, 1)) * DEG, a = up > 0.0095 && up < 0.0505 ? 0 : up > -0.0005 && up < 0.08 ? 1 : 2, b = off < 6 ? 0 : off < 15 ? 1 : 2, c = flat ? 0 : ph < 10 * RADI ? 1 : 2, q = Math.max(a, b, c);
    const say = !q ? null : c === q ? 'riporta INCLINA in piano per l\u2019abbattimento' : b === q ? 'tocca LATO per passare di l\u00E0, mancano ' + Math.round(off) + '\u00B0' : up < 0.02 ? 'alza di ' + cmOf(0.02 - up) + ', sopra il fondo della tacca' : 'abbassa di ' + cmOf(up - 0.02) + ', verso il fondo della tacca';
    return { c: W[q], say, stop: b < 2 ? [d[0], d[1], -v.t0 + 2 * rad * HINGE] : null };
  }
  const F = flatHere(d), deep = rad * (1 - 2 * NOTCH);
  if (flat) return { c: 'verde', say: null, stop: [d[0], d[1], deep] };
  if (!F) return { c: 'verde', say: null, ghost: true };
  // dove i due piani si incontrano: retta orizzontale alla distanza t dall'asse, nel verso u (dalla parte di chi taglia)
  const l = Math.hypot(E[6], E[7]); let u = [E[6] / l, E[7] / l], t = E[8] * (rig.z - F.c.z) / l; if (u[0] * d[0] + u[1] * d[1] < 0) { u = [-u[0], -u[1]]; t = -t; }
  const g = F.f.d, co = clamp2(u[0] * g[0] + u[1] * g[1], -1, 1), si = Math.sqrt(1 - co * co), w = Math.sqrt(Math.max(0, rad * rad - F.f.t1 ** 2)) * 0.9, e0 = t - F.f.t1 * co, lo = e0 - w * si, hi = e0 + w * si, twist = Math.acos(co) * DEG;
  // lo < 0: il taglio in piano finisce prima dell'incontro (il cuneo resta attaccato); hi > 0: va oltre (indebolisce la cerniera)
  const m = lo > -0.004 && hi < 0.010 ? 0 : lo > -0.020 && hi < 0.025 ? 1 : 2, a = ph > 38 * RADI ? 0 : ph > 24 * RADI ? 1 : 2, q = Math.max(m, a), rise = Math.sign(E[8]) * l / Math.abs(E[8]) * Math.sign(E[6] * d[0] + E[7] * d[1]);
  const dz = (F.f.t1 * co - t) * rise; // quanto spostare la barra in altezza perché l'incontro cada sul fondo
  const say = !q ? null : m === q ? (twist > 5 ? 'porta ATTORNO a ' + Math.round((Math.atan2(-g[0], g[1]) * DEG + 360) % 360) + '\u00B0, come il taglio in piano' : (dz > 0 ? 'alza' : 'abbassa') + ' di ' + cmOf(dz) + ' e i due tagli si incontrano') : 'tacca troppo stretta, inclina almeno a 40\u00B0';
  return { c: W[q], say, clip: [F.c.z, Math.sign(-rise) || 1], miss: e0, stop: [g[0], g[1], F.f.t1] };
}
// ---------------------------------------------------------------- tacca: i due tagli si incontrano (menu, Aiuto tacca)
// Fatto il primo taglio, in piano o inclinato, il secondo si aggancia al suo fondo: la barra va da sola alla quota giusta per l'inclinazione scelta e chi taglia si mette
// nello stesso verso, anche quando il primo è venuto storto di qualche grado. Con l'inclinato, alzare la motosega vuol dire entrare più in alto sulla corteccia: cambia l'angolo,
// e il piano passa sempre per il fondo. Nel legno, negli ultimi 3 cm, raddrizza la barra
// sulla linea del fondo e lì si ferma: è quello che fa chi, finendo il secondo, guarda dentro il primo taglio. Anche il taglio di abbattimento si aggancia, 2 cm sopra il fondo
const agg = { on: true, via: false, k: '', P: null, Z: null, fine: 0, al: 0, px: null, py: 0 };
try { agg.on = localStorage.getItem('taglio3d.aggancio') !== 'no'; } catch { /* niente memoria */ }
// un taglio inclinato già fatto da questo lato, non ancora chiuso: retta del suo fondo e quota lì
function tiltHere(d) {
  for (const c of rig.cuts) {
    if (!c.tilted || !(c.cutIn > 0) || rig.voids.some((v) => (v.a === c || v.b === c) && v.d[0] * d[0] + v.d[1] * d[1] > 0.7)) continue; const n = c.plane, l = Math.hypot(n[0], n[1]); if (Math.abs(n[0] * d[0] + n[1] * d[1]) < 0.7 * l) continue;
    const f = frontLine(c, d); if (f && f.t1 < rad * 0.96) return { c, f, z: (n[3] - (n[0] * f.d[0] + n[1] * f.d[1]) * f.t1) / n[2] };
  } return null;
}
// quello che il prossimo taglio deve incontrare: { z: quota, g: verso, t1: distanza dall'asse, c: taglio già fatto, ab: taglio di abbattimento }
function daIncontrare() {
  const d = sideDir(), v = notchOf(); if (v) { const k = v.d[0] * d[0] + v.d[1] * d[1]; return k < -0.7 && Math.abs(incTarget) < 0.05 ? { z: v.h + 0.02, g: [-v.d[0], -v.d[1]], t1: null, c: null, ab: true } : null; }
  if (Math.abs(incTarget) > 12 * RADI) { const F = flatHere(d); return F && { z: F.c.z, g: F.f.d, t1: F.f.t1, c: F.c }; } const T = tiltHere(d); return T && { z: T.z, g: T.f.d, t1: T.f.t1, c: T.c };
}
const aggPuo = () => agg.on && rig && LOG.vertical && !pz && !auto && !autoLift && !arm.on && !woodOn && !moving && !trav && !flee && !uomo && !(tree && tree.phase !== 'su');
function aggTick() {
  const A = agg; if (!aggPuo()) { A.P = null; return; } const P = A.P = daIncontrare(), k = !P ? '' : P.ab ? 'ab' : 'c' + rig.cuts.indexOf(P.c); if (k !== A.k) { A.k = k; A.via = false; A.fine = 0; }
  if (!P || rig.inLog() || rig.touch || rig.contactBody || tools.busy) return; if (!A.via && !(finger.lift && finger.lift.my) && Math.abs(P.z - zTarget) > 2e-4) { if (P.t1 != null && Math.abs(incTarget) > 12 * RADI || Math.abs(P.z - zTarget) < (P.ab ? 0.035 : 0.12)) setDepth(P.z); else A.via = true; }
  const d = sideDir(), tw = Math.atan2(d[0] * P.g[1] - d[1] * P.g[0], d[0] * P.g[0] + d[1] * P.g[1]); if (!A.via && Math.abs(tw) > 0.6 * RADI && Math.abs(tw) < (P.ab ? 12 : 30) * RADI && Math.abs(psiTarget - LOG.psi) < 1e-3) { psiTarget = LOG.psi + tw; const g = Math.round((psiTarget * DEG + 720) % 360) % 360; $('#psi').value = g; $('#sideLbl').textContent = g + '\u00B0'; }
}
// Pianta in piedi: la spinta del dito (x, y, nel piano della barra) fa scendere la motosega perpendicolare alla barra, com'è girata. Prima, con la barra storta anche solo di 5
// gradi, l'impugnatura cercava di stare sotto il dito scivolando lungo la barra, e la motosega si sfilava dal taglio a mezzo metro al secondo. Lungo la barra va solo se si tira o si
// spinge proprio da quella parte. Nel secondo taglio della tacca non passa il fondo del primo (max: di quanto può ancora scendere). lungo: dove la si vuole lungo la barra (m)
function aggFrena(x, y, max = 9, lungo = 0) {
  const Z = agg.Z, c = Math.cos(rig.a), s = Math.sin(rig.a), q = versoFuori(), n = Z ? Z.n : [-s * q, c * q], k = -s * n[0] + c * n[1], v = x * n[0] + y * n[1], w = x * c + y * s; if (v >= 0 || Math.abs(k) < 0.3 || Math.abs(w) >= 0.8 * Math.abs(v)) return null;
  const f = -Math.min(-v, max) / k; return [lungo * c - f * s, lungo * s + f * c];
}
// Le mani tengono la motosega dov'è lungo la barra, contro la catena che la tira o la spinge. Nel secondo taglio avanza da sola finché i ramponi toccano, perché la punta arrivi
// anche all'altro capo; coi ramponi sulla corteccia arretra piano, per seguire la curva del fusto
function aggLungo(dt) {
  const A = agg, c = Math.cos(rig.a), s = Math.sin(rig.a); A.al = A.px == null ? 0 : A.al - (rig.x - A.px) * c - (rig.y - A.py) * s; A.px = rig.x; A.py = rig.y;
  if (rig.contactBody) A.al = Math.min(A.al, 0) - 0.06 * dt; else if (A.Z) A.al += 0.1 * dt; return A.al = clamp2(A.al, -0.02, 0.02);
}
// Quota voluta col dito (l: TIENI premuto). Col taglio inclinato agganciato, alzando si entra più in alto sulla corteccia e l'angolo cresce: piede del triangolo è la
// profondità del primo taglio. Negli altri casi, vicino a quella giusta ci resta attaccata
function aggInc(dz, inc0) { const P = agg.P, dep = Math.max(0.03, rad * logShape.max - P.t1), a = Math.abs(inc0); return Math.sign(inc0) * clamp2(Math.atan(Math.max(0, Math.tan(a) + dz / dep)), 20 * RADI, 60 * RADI); }
function aggZ(z) { const A = agg, P = A.P; if (!P) return z; if (P.t1 != null && Math.abs(incTarget) > 12 * RADI) { A.via = false; return P.z; } const q = Math.abs(z - P.z) < (P.ab ? 0.025 : 0.055); if (q && A.via !== false || q && Math.abs(zTarget - P.z) > 1e-3) haptics.tick(); A.via = !q; return q ? P.z : z; }
// Secondo taglio in corso: quanto manca (m) ai due capi della barra dentro il fusto per arrivare sul fondo del primo (m: al più vicino); n: verso in cui il legno finisce;
// par: angolo della barra parallela al fondo; l: quanto è lungo il tratto di barra nel legno
function aggFondo() {
  const P = agg.P; if (!P || !P.c || !rig.inLog() || rig.slot === P.c) return null; const E = rig.E, nx = E[0] * P.g[0] + E[1] * P.g[1], ny = E[3] * P.g[0] + E[4] * P.g[1], l = Math.hypot(nx, ny); if (l < 0.2) return null;
  const n = [nx / l, ny / l], s1 = P.t1 / l - 0.0015 - agg.fine, F = rig.frame(), yb = versoFuori() > 0 ? 0 : SAW.barH, L = SAW.noseX + SAW.noseR; let a = null, b = null, s0 = 0, s2 = 0;
  for (let i = 0; i <= 30; i++) { const s = L * i / 30, x = F.ox + s * F.c - yb * F.s, y = F.oy + s * F.s + yb * F.c, wx = x * E[0] + y * E[3], wy = x * E[1] + y * E[4]; if (wx * wx + wy * wy > rad * rad) continue; b = x * n[0] + y * n[1] - s1; s2 = s; if (a == null) { a = b; s0 = s; } }
  if (a == null) return null; const t = Math.atan2(n[1], n[0]) + Math.PI / 2 - rig.a; return { n, a, b, m: Math.min(a, b), l: s2 - s0, par: rig.a + t - Math.PI * Math.round(t / Math.PI) };
}
const lineUi = () => { $('#lineOn').textContent = cutLine.on ? 'S\u00EC' : 'No'; $('#lineOn').classList.toggle('on', cutLine.on); };
$('#lineOn').onclick = () => { cutLine.on = !cutLine.on; cutLine.t = 9; try { localStorage.setItem('taglio3d.riga', cutLine.on ? 'si' : 'no'); } catch { /* niente memoria */ } lineUi(); };
lineUi();
const aggUi = () => { $('#aggOn').textContent = agg.on ? 'S\u00EC' : 'No'; $('#aggOn').classList.toggle('on', agg.on); };
$('#aggOn').onclick = () => { agg.on = !agg.on; agg.via = false; try { localStorage.setItem('taglio3d.aggancio', agg.on ? 'si' : 'no'); } catch { /* niente memoria */ } aggUi(); };
aggUi();
const lineSay = () => { const L = cutLine.on && cutLine.st; return L && L.say && L.c !== 'verde' ? 'Riga ' + L.c + ': ' + L.say : null; };
function lineTick(dt) {
  const w = cutLine, M = maskU; w.t += dt; if (w.t > 0.09) { w.t = 0; w.st = w.on ? lineState() : null; if (w.st && LOG.vertical) w.st.la = arcoP(); }
  const L = w.st; w.a += ((L ? L.ghost ? 0.75 : 1 : 0) - w.a) * Math.min(1, dt * 9); if (w.a < 0.02 && !L) { M.lineC.value.w = 0; return; }
  if (L) {
    w.col.lerp(LINE[L.c], M.lineC.value.w > 0.02 ? Math.min(1, dt * 10) : 1); const E = rig.E, D = rig.slot && rig.slot.due && rig.lato2() === 2 ? rig.slot.due : null; if (D) M.lineN.value.set(-D[1], -D[2], 1, rig.z - logOff + D[0]); else M.lineN.value.set(E[6], E[7], E[8], rig.z - logOff);
    if (L.stop) M.lineS.value.set(L.stop[0], L.stop[1], L.stop[2], 1); else M.lineS.value.w = 0; if (L.la) M.lineT.value.set(L.la[0], L.la[1], L.la[2], 1); else M.lineT.value.w = 0; if (L.clip) { M.lineK.value.x = L.clip[0] - logOff; M.lineK.value.y = L.clip[1]; } else M.lineK.value.y = 0; M.lineK.value.z = 0.35 + 0.6 * renderer.getPixelRatio();
  }
  M.lineC.value.set(w.col.r, w.col.g, w.col.b, w.a);
}
// ---------------------------------------------------------------- dito sulla motosega (menu, Comandi: Dito)
// Un dito tiene l'impugnatura: il punto toccato resta sotto il dito, senza ritardo (vedi OP.trk in physics.js). Un secondo dito
// sulla barra la gira attorno al primo: come tenerla con due mani. Quando la catena taglia, la distanza fra dito e motosega è la
// spinta (a 50 pixel tutta la forza) e quella fra il secondo dito e la barra è la leva.
const finger = { on: false, id: null, x: 0, y: 0, ox: 0, oy: 0, tip: null, lift: null, tilt: 0, pry: 0, gas: 0, gap: 9, block: 0, T: null, aT: 0, hold: null, park: 0, wait: 0, path: 0, still: null, zc: null };
// punti che si prendono (sistema della motosega): impugnatura posteriore, corpo, impugnatura anteriore; e la barra
const GRIP = [0, 1, 2].map(() => new THREE.Vector3());
let BAR_A = 0.1, BAR_B = 0.45, BAR_Y = 0.045, BAR_T = 0.4;
// Tutto quello che cambia quando si prende un'altra motosega. Dopo ci vuole un reset(): la fisica del taglio riparte da capo
function misure() {
  const m = MOTO[motoId], d = DATI[motoId], Y = d.Y0, L = SAW.noseX + SAW.noseR, b = d.box, P = d.perc, o = m.ombra;
  SOLID_PTS = [[L, SAW.barH / 2]]; for (let x = 0.03; x < L - 0.02; x += 0.05) SOLID_PTS.push([x, 0], [x, SAW.barH]); SOLID_PTS = SOLID_PTS.concat(SAW.hull.filter((_, i) => i % 3 === 0));
  SAW_BOX = [b[0], 0, b[1], b[4], b[2], b[5]]; ARM = -m.presa[0][0];
  m.presa.forEach((q, i) => GRIP[i].set(q[0], q[1] + Y, q[2])); BAR_B = SAW.noseX + 0.02; BAR_T = SAW.noseX - 0.01; BAR_Y = Y; BAR_A = Math.min(0.1, 0.25 * BAR_B);
  SAW_CAPS = [...o.caps, [[0, Y, 0], [SAW.noseX, Y, 0], 0.75 * Y]];
  SAWSH.sawQ.value.set(L, Y - 0.8 * SAW.noseR, Y + 0.8 * SAW.noseR, 2 * Y - 0.004); SAWSH.sawC.value.set(P.xa, 0.5 / P.Rf, 0.5 / P.Rr, SAW.noseX + 0.02);
  SAWSH.sawB0.value.set((b[0] + L) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2); SAWSH.sawB1.value.set((L - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2); SAWSH.sawS1.value.fromArray(o.s1); SAWSH.sawS2.value.fromArray(o.s2);
  oper.presa(d.TL, d.TR, m.base, motoId); maskU.kh.value = KH; vibraMoto(m);
  corpoMoto(d.hull, b, P.xS, SAW.kerf, SAW.dMax); fumo.moto(L, Y + 0.003, [b[0], b[1] - Y, b[2]], [0, 0.09, b[5]]);
}
// quanto sporge dalla parte della punta il legno ancora sotto la linea di taglio (m dall'asse): serve al taglio automatico
let reachZ = null; const reachV = new Float32Array(24);
function logReach(z, y) {
  const key = z + 7 * logOff + 100 * LOG.lato;
  if (reachZ !== key) { reachZ = key; for (let i = 0; i < 24; i++) { const t = (i - 15) / 15 * Math.PI / 2; reachV[i] = rig.prof((LOG.lato < 0 ? Math.PI - t : t + 6.283185307) % 6.283185307, z); } }
  let m = -9; for (let i = 0; i < 24; i++) { const t = (i - 15) / 15 * Math.PI / 2; if (reachV[i] * Math.sin(t) < y + 0.004) m = Math.max(m, reachV[i] * Math.cos(t)); } return m;
}
// Fin dove arriva la barra da questa parte del tronco. Per ogni inclinazione che le mani le danno (60 gradi per parte) la motosega si spinge avanti
// finché il corpo macchina tocca la corteccia; da lì la barra copre un tratto lungo quanto sporge. U: quanto avanti va la punta, per la linea che dista v
// dal centro (contata nel verso della barra); -9 dove la motosega non può stare, sotto terra o più in alto delle mani
const PORT = { k: '', A: [], m: null }, PN = 48;
function portata() {
  const r = rig.r, k = [r.toFixed(3), motoId, LOG.scene, cy.toFixed(2)].join(); if (PORT.k === k) return PORT; PORT.k = k; PORT.A = []; PORT.m = null; const L = SAW.noseX + SAW.noseR - 0.005, H = SAW.hull.filter((_, i) => i % 2 === 0);
  for (let i = -6; i <= 6; i++) {
    const a = i * Math.PI / 18, c = Math.cos(a), q = Math.sin(a), U = new Float32Array(PN + 1); for (let j = 0; j <= PN; j++) {
      const v = 1.15 * r * (2 * j / PN - 1); let u = 9; for (const [hx, hy] of H) { const e = v + hy; if (Math.abs(e) < r) u = Math.min(u, -Math.sqrt(r * r - e * e) - hx); } if (u > 8) u = -L; let ok = u * q + v * c < armTop(a) - cy; for (const [hx, hy] of H) if ((u + hx) * q + (v + hy) * c < -cy) ok = false; U[j] = ok ? u + L : -9;
    } PORT.A.push({ a, c, s: q, U });
  }
  return PORT;
}
// punta più avanti possibile sulla linea v con l'inclinazione i (6: barra in piano)
const portaU = (i, v) => { const A = PORT.A[i].U, x = clamp2((v / (1.15 * rig.r) + 1) / 2 * PN, 0, PN), j = Math.min(PN - 1, Math.floor(x)), f = x - j; return Math.min(A[j], A[j + 1]) < -8 ? Math.max(f < 0.5 ? A[j] : A[j + 1], -9) : A[j] + (A[j + 1] - A[j]) * f; };
// ci arriva, nel punto (X, Y) del piano visto da chi taglia? solo: con una sola inclinazione
function arriva(X, Y, solo = -1) { for (let i = solo < 0 ? 0 : solo; i < (solo < 0 ? PORT.A.length : solo + 1); i++) { const A = PORT.A[i], t = X * A.c + Y * A.s, v = Y * A.c - X * A.s; if (t <= portaU(i, v) || t <= portaU(i, v - SAW.barH)) return true; } return false; }
// quanto avanti può andare la motosega (x dei ramponi) con la barra in piano alla quota y, prima di toccare la corteccia vera, coi suoi bozzi
function finoA(y) {
  let u = 9; for (let i = 0; i < SAW.hull.length; i += 2) { const [hx, hy] = SAW.hull[i], Y = y + hy; let R = rig.r; for (let k = 0; k < 2; k++) { if (Math.abs(Y) >= R) break; let t = Math.atan2(Y, -LOG.lato * Math.sqrt(R * R - Y * Y)); if (t < 0) t += 6.283185307; R = rig.prof(t, rig.z); } if (Math.abs(Y) < R) u = Math.min(u, -Math.sqrt(R * R - Y * Y) - hx); } return u;
}
// la barra in piano passa il tronco da parte a parte?
const passante = () => { portata(); return portaU(6, 0) > rig.r + 0.004; };
// Legno ancora da tagliare nel piano di adesso (m²): qui, quello a cui la barra arriva da questa parte (piano: con la barra in piano); la, quello che
// resta all'altra. Una cella ogni tre in tutti e due i versi
function manca() {
  portata(); const c = rig.slot, N = c ? c.N : 0, q = Math.floor(N / 3); if (!c || c.sep) return null; const k = [LOG.lato, N].join(); if (!PORT.m || PORT.m.k !== k) { const M = new Uint8Array(q * q); for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) { const x = -c.G + (3 * j + 1.5) * c.hc, y = -c.G + (3 * i + 1.5) * c.hc; M[i * q + j] = (arriva(LOG.lato * x, y) ? 1 : 0) + (arriva(LOG.lato * x, y, 6) ? 2 : 0); } PORT.m = { k, M }; }
  const M = PORT.m.M, A = 9 * c.hc * c.hc; let qui = 0, piano = 0, la = 0; for (let i = 0; i < q; i++) for (let j = 0; j < q; j++) { const e = (3 * i + 1) * N + 3 * j + 1; if (!c.inside[e] || c.cut[e]) continue; const m = M[i * q + j]; if (m & 1) qui += A; else la += A; if (m & 2) piano += A; } return { qui, piano, la, tutto: c.area0 * c.hc * c.hc };
}
// parte della corteccia che da qui non si raggiunge e che è ancora da tagliare: verso del centro e coseno di mezza ampiezza, per la riga
function arcoLa() {
  portata(); const c = rig.slot && !rig.slot.sep ? rig.slot : null, k = [PORT.k, LOG.lato, c ? c.ver : 0, rig.z.toFixed(3)].join(); if (cutLine.ak === k) return cutLine.arco; cutLine.ak = k; const n = 90, r = rig.r, F = []; for (let i = 0; i < n; i++) { const t = 2 * Math.PI * i / n, x = Math.cos(t), y = Math.sin(t); let v = !arriva(LOG.lato * x * r * 0.985, y * r * 0.985); if (v && c) { const e = c.index(x * r * 0.9, y * r * 0.9); v = e >= 0 && c.inside[e] === 1 && c.cut[e] === 0; } F.push(v); }
  let best = 0, at = 0; for (let i = 0; i < n; i++) { if (!F[i] || F[(i + n - 1) % n]) continue; let l = 0; while (l < n && F[(i + l) % n]) l++; if (l > best) { best = l; at = i; } } if (best < 4) return cutLine.arco = null; const t = 2 * Math.PI * (at + (best - 1) / 2) / n; return cutLine.arco = [Math.cos(t), Math.sin(t), Math.cos(Math.PI * best / n)];
}
// Diametri che hanno senso con ogni motosega. I più grossi, a terra (e il 30 della piccola sul cavalletto), la barra non li passa da parte a parte: si
// tagliano dai due lati. Sul cavalletto oltre i 40 cm un tronco così lungo pesa troppo
const DIAM = { cavalletto: { piccola: [10, 15, 20, 25, 30], media: [20, 30, 40], grande: [30, 40] }, terra: { piccola: [15, 20, 25, 30, 40], media: [20, 30, 40, 50, 70], grande: [40, 50, 60, 80, 100] }, pianta: { piccola: [20, 25, 30, 40], media: [20, 30, 40, 50, 70], grande: [30, 40, 50, 60, 80, 100] } };
const DIAML = [20, 25, 30, 35, 40, 50], diametri = () => sceneName === 'legna' ? DIAML : DIAM[LOG.vertical || pz ? 'pianta' : sceneName][motoId];
function prendi(id) {
  if (id === motoId && moto.id === id) return; motoId = id; try { localStorage.setItem('taglio3d.motosega', id); } catch { /* niente memoria */ }
  setSaw(MOTO[id], DATI[id], percorso(id)); moto.monta(id).catch(() => { status('Non riesco a scaricare questa motosega: controlla la connessione'); hintHold = 4; }); misure(); fumo.via(); fumo.freddo(); if (accMano) acceso = false;
}
function motoUi() {
  document.querySelectorAll('#motos button').forEach((b) => b.classList.toggle('on', b.dataset.m === motoId));
  const D = diametri(), box = $('#dia'); if (box.dataset.k !== D.join()) { box.dataset.k = D.join(); box.replaceChildren(...D.map((d) => { const b = document.createElement('button'); b.textContent = d; b.onclick = () => { pickDiameter(d); reset(); }; return b; })); }
  [...box.children].forEach((b) => b.classList.toggle('on', +b.textContent === diameter));
}
// cambiando motosega lo schermo si oscura finché il modello nuovo non c'è: non si vede mai una barra senza motore. Con la pianta in piedi
// cambia anche la pianta, se è troppo grossa per quella scelta
document.querySelectorAll('#motos button').forEach((b) => b.onclick = () => {
  const id = b.dataset.m; if (id === motoId || moving || motoBusy) return;
  // pianta a terra: si posa una motosega e si prende l'altra (per sramare si usa quella piccola), il lavoro fatto resta
  if (sraMani()) { closePanels(); doneMsg = 'Finisci di girare il fusto, poi cambi motosega'; status(doneMsg); hintHold = 3; return; }
  if (pz && (trav || !sra && (rig.deep() || rig.stuck))) { closePanels(); doneMsg = 'Togli la barra dal legno, poi cambi motosega'; status(doneMsg); hintHold = 3; return; }
  motoBusy = true; $('#fade').classList.add('on');
  setTimeout(async () => {
    if (pz) {
      const S = !!sra; try { closePanels(); stop(); if (S) sraChiudi(); prendi(id); await Promise.race([moto.pronta, new Promise((ok) => setTimeout(ok, 8000))]); if (!acceso) { rig.off = true; rig.ne = 0; } rig.cambia(); freno.poni(false); setDepth(rig.z); buildLog(); oper.snap(); motoUi(); if (S) sraApri(false); } finally { motoBusy = false; $('#fade').classList.remove('on'); }
      const m = MOTO[motoId]; viewSay = [m.modello + ': ' + decimal(m.fis.pMax / 1e3) + ' kW, barra da ' + m.cm + ' cm, ' + decimal(m.massa) + ' kg', 4]; return;
    }
    try { stop(); prendi(id); const D = diametri(); if (!D.includes(diameter)) pickDiameter(D.reduce((a, d) => Math.abs(d - diameter) < Math.abs(a - diameter) ? d : a)); reset(); await Promise.race([moto.pronta, new Promise((ok) => setTimeout(ok, 8000))]); } finally { motoBusy = false; $('#fade').classList.remove('on'); }
    const m = MOTO[motoId]; viewSay = [m.modello + ': ' + decimal(m.fis.pMax / 1e3) + ' kW, barra da ' + m.cm + ' cm, ' + decimal(m.massa) + ' kg', 4];
  }, 260);
});
let motoBusy = false, motoPre = false;
// aprendo la tendina si scaricano in anticipo i file delle altre due, così il cambio è quasi immediato
function preMoto() { if (motoPre || navigator.connection && navigator.connection.saveData) return; motoPre = true; for (const id of ORDINE) if (id !== motoId) for (const f of [`model/moto_${id}.bin`, `tex/moto_${id}.jpg`, `tex/moto_${id}_n.jpg`, `tex/moto_${id}_b.jpg`]) fetch(f.endsWith('.bin') ? ver(f) : f, { priority: 'low' }).then((r) => r.blob()).catch(() => { motoPre = false; }); }
// punto del fumo finito dentro il legno o sotto terra: lo rimette sulla superficie e dice da che parte (normale)
const smN = [0, 0, 0];
function smokeOut(p, r) {
  if (p.y < 0.01 + r) { p.y = 0.01 + r; smN[0] = smN[2] = 0; smN[1] = 1; return smN; }
  const v = LOG.vertical, R = (pz ? rig.r : rad) + r, a = p.x, b = v ? p.z : p.y - cy + (p.z - fr.z) * fr.s, q = Math.hypot(a, b);
  if (q >= R || q < 1e-4 || (v ? p.y > (tree && tree.phase !== 'su' ? tree.hb : TREE.H) : p.z < LOG.start || p.z > LOG.end)) return null;
  smN[0] = a / q; smN[1] = v ? 0 : b / q; smN[2] = v ? b / q : 0; p.x += smN[0] * (R - q); p.y += smN[1] * (R - q); p.z += smN[2] * (R - q); return smN;
}
// ---------------------------------------------------------------- accendere la motosega (avviamento.js, cordino.js)
// Dove la posa: accanto al tronco, che gli resta alle spalle; w è verso dove guarda (e da dove lo si vede), c il punto a terra fra le due impugnature
function avvPosto() {
  if (LOG.vertical) { const p = oper.on && oper.live ? [oper.p[0], oper.p[1]] : [-Math.cos(LOG.psi || 0), Math.sin(LOG.psi || 0)], l = Math.hypot(p[0], p[1]) || 1, w = new THREE.Vector3(p[0] / l, 0, p[1] / l), q = rad + 1.3; return { c: { x: w.x * q, z: w.z * q }, w, trunk: { x: 0, z: 0, r: rad } }; }
  return { c: { x: -LOG.lato * Math.max(1.5, rad + 1.15), z: rig.z }, w: new THREE.Vector3(-LOG.lato, 0, 0) };
}
let avvAudio = null;
function avvSuono(k, v = 1, dopo = 0) {
  if (!audible || !actx) return;
  if (k === 'giro') { noise(0.09, 'lowpass', 210 + 160 * v, 1.1, 0.55 * v, 0.06, dopo); noise(0.02, 'bandpass', 2400, 3, 0.07 * v, 0.012, dopo); }
  else if (k === 'fine') { noise(0.05, 'bandpass', 1500, 2, 0.35, 0.03); thud(0.4); }
  else if (k === 'riposo') noise(0.04, 'bandpass', 1900, 2.5, 0.22 * v, 0.02, dopo);
  else if (k === 'leva') noise(0.03, 'bandpass', 2900, 4, 0.2, 0.012);
  else if (k === 'valvola') { noise(0.025, 'bandpass', 2100, 3, 0.14, 0.01); noise(0.06, 'highpass', 3800, 0.8, 0.05, 0.03, 0.012); }
  else if (k === 'filo') { // cordino che scorre sulla puleggia e dentini del trascinatore
    if (!avvAudio) { if (v < 0.05) return; noise(0.001, 'lowpass', 100, 1, 0.0001, 0.001); const n = actx.createBufferSource(), b = actx.createBiquadFilter(), g = actx.createGain(); n.buffer = noiseB; n.loop = true; b.type = 'bandpass'; b.Q.value = 0.9; g.gain.value = 0; n.connect(b).connect(g).connect(master); n.start(); avvAudio = { b, g }; }
    avvAudio.b.frequency.setTargetAtTime(700 + 800 * Math.min(3, v), actx.currentTime, 0.02); avvAudio.g.gain.setTargetAtTime(Math.min(0.075, 0.028 * v), actx.currentTime, 0.02);
  }
}
avv = new Avviamento({ tools, oper, scene, barG, moto: () => moto, scheda: () => MOTO[motoId], posto: avvPosto, toPx: (v) => toPx(v), status: (t) => { status(t); hintHold = 0; }, suono: avvSuono, tocco: (ms) => haptics.colpo(ms), fumo, finito: () => avvFine(),
  freno: { on: () => freno.on, fa: () => freno.fa, metti: () => freno.metti(() => { rig.brake = rig.brakeM = true; }), togli: () => freno.togli(freeBrake) } });
tools.avvio = avv;
// ---- affilare la catena (affila.js): si apre sopra tutto il resto, che intanto sta fermo
let affAudio = null, affPrima = false, affApre = false, affDen = mobile ? 2.3 : 2, affMs = 16, affT = 0;
function affSuono(k, v = 1) {
  if (!audible || !actx) return;
  if (k === 'tocca') noise(0.02, 'bandpass', 3400, 5, 0.1, 0.008); else if (k === 'maglia') { noise(0.02, 'bandpass', 2500, 5, 0.16, 0.008); noise(0.03, 'bandpass', 900, 3, 0.1, 0.012); } else if (k === 'fatto') noise(0.05, 'bandpass', 5200, 12, 0.12, 0.03);
  else if (k === 'lima') { // raschio: fruscio acceso e spento dai denti della lima che passano (quasi due per mm), con la barra che risuona
    if (!affAudio) { if (v < 0.03) return; noise(0.001, 'lowpass', 100, 1, 0.0001, 0.001); const n = actx.createBufferSource(), am = actx.createGain(), o = actx.createOscillator(), og = actx.createGain(), b = actx.createBiquadFilter(), c = actx.createBiquadFilter(), cg = actx.createGain(), g = actx.createGain(); n.buffer = noiseB; n.loop = true; am.gain.value = 0.55; o.type = 'sawtooth'; o.frequency.value = 400; og.gain.value = 0.45; o.connect(og).connect(am.gain); b.type = 'bandpass'; b.Q.value = 0.7; c.type = 'bandpass'; c.frequency.value = 1180; c.Q.value = 9; cg.gain.value = 0.9; g.gain.value = 0; n.connect(am); am.connect(b).connect(g); am.connect(c).connect(cg).connect(g); g.connect(master); n.start(); o.start(); affAudio = { o, b, g }; }
    const t = actx.currentTime; affAudio.o.frequency.setTargetAtTime(120 + 1500 * v, t, 0.02); affAudio.b.frequency.setTargetAtTime(2100 + 2600 * Math.min(1.2, v), t, 0.02); affAudio.g.gain.setTargetAtTime(v > 0.02 ? 0.13 + 0.3 * Math.min(1, v) : 0, t, v > 0.02 ? 0.012 : 0.03);
  }
}
aff = new Affilatura({ renderer, ambiente: () => ({ luce: scene.environment, giro: scene.environmentRotation.y }), ver, tex: (u, c) => { const t = tex(u, c); t.flipY = false; return t; }, scheda: () => MOTO[motoId], id: () => motoId, filo: () => filoDi(motoId), status: (t, w) => status(t, w), suono: affSuono, tocco: (ms) => haptics.colpo(ms), cambio: (fn) => toolCut(fn), misura: () => [vw(), vh()], nitido: () => onResize(), salva: () => filoSalva(),
  pannello: { riga: $('#affG'), dove: $('#affT b'), quanto: $('#affT em'), tacche: $('#affR'), auto: $('#affAuto'), fine: $('#affEsci') } });
const affNo = () => sra ? sra.auto || freno.fa || sraMani() ? 'Finisci quello che stai facendo, poi affili la catena' : '' : trav ? 'Aspetta che sia dall’altra parte' : avv.on ? 'Prima finisci di accendere la motosega' : woodOn ? 'Torna alla motosega, poi affili la catena' : flee || moving || tree && !['su', 'fermo'].includes(tree.phase) ? 'Aspetta che la pianta sia ferma' : freno.fa || tools.busy || auto ? 'Finisci quello che stai facendo, poi affili la catena' : rig.inLog() ? 'Togli la barra dal legno, poi affili la catena' : '';
function affila() {
  if (aff.on || affApre || !rig) return; closePanels(); if (arm.on) stopArm(); const no = affNo(); if (no) { doneMsg = no; status(no); hintHold = 3; return; }
  affApre = true; affDen = clamp2(renderer.getPixelRatio() * 1.25, 1.4, mobile ? 2.3 : 2); affMs = 20; affT = 0; affPrima = acceso; stop(); setGas(0); if (acceso) { acceso = false; rig.off = true; avvSuono('leva'); } finger.id = finger.tip = finger.T = null; doneMsg = 'Motore spento: stringe la barra nella morsa e prende la lima'; status(doneMsg); hintHold = 4;
  { const f = filoDi(motoId); if (f.stato().corto < 4) { f.nuova(); doneMsg = 'Denti sotto i 4 mm: quella catena \u00E8 finita, monta la nuova'; status(doneMsg); } }
  aff.scalda().then(() => toolCut(() => { affApre = false; aff.apri(); })).catch(() => { affApre = false; if (affPrima) accendiSubito(); doneMsg = 'La lima non si \u00E8 caricata: controlla la rete e riprova'; status(doneMsg); hintHold = 4; });
}
function affEsce() {
  if (!aff.on) return; toolCut(() => { if (!aff.on) return; aff.chiudi(); filoSalva(); filoV = -1; filoDetto = 6; if (affPrima) accendiSubito(); const S = denti.stato(), [d, l] = S.lati, fatto = [d - aff.lati0[0], l - aff.lati0[1]], a = d > l, solo = Math.abs(d - l) > 0.08 && Math.min(...fatto) < 0.04 && Math.max(...fatto) > 0.04; doneMsg = 'Filo della catena al ' + Math.round(100 * S.filo) + '%' + (solo ? ', ma hai affilato solo il lato ' + (a ? 'destro' : 'sinistro') : '') + (Math.abs(d - l) > 0.08 ? ': il taglio tirer\u00E0 a ' + (a ? 'destra' : 'sinistra') : ''); status(doneMsg); hintHold = 4; });
}
$('#affAuto').onclick = () => aff.auto(); $('#affEsci').onclick = affEsce; $('#affB').onclick = affila; $('#stats .fl').onclick = () => { if (!aff.on) affila(); };
$('#usuB').onclick = () => { usura = usura > 1 ? 1 : 10; try { localStorage.setItem('taglio3d.usura', usura > 1 ? 'veloce' : 'vera'); } catch { /* niente memoria */ } catUi(); };
$('#usaB').onclick = () => { filoDi(motoId).consuma(); closePanels(); filoV = -1; doneMsg = 'Catena consumata, filo al ' + Math.round(100 * filoDi(motoId).stato().filo) + '%: prova a tagliare, poi affilala'; status(doneMsg); hintHold = 5; };
function catUi() { $('#usuB').textContent = usura > 1 ? '10 volte' : 'Vero'; $('#usuB').classList.toggle('on', usura > 1); const f = rig ? Math.round(100 * filoDi(motoId).stato().filo) : 100; $('#affB i').textContent = 'filo al ' + f + '%'; }
function affFrame(dt) {
  // se le immagini sono meno di 32 al secondo per un secondo e mezzo, si disegna con meno punti
  affMs += (dt * 1e3 - affMs) * 0.06; affT = affMs > 31 && dt < 0.1 ? affT + dt : 0; if (affT > 1.5 && affDen > 1.25) { affT = 0; affMs = 24; affDen = Math.max(1.25, affDen * 0.8); onResize(); }
  aff.tick(dt); rig.ne = Math.max(0, rig.ne - dt * (900 + 3.2 * rig.ne)); updateAudio(dt); if (aff.on) aff.disegna();
}
// motore acceso subito, senza cordino
function accendiSubito() { acceso = true; if (rig) { rig.off = false; rig.ne = SAW.nIdle; if (rig.brakeM && !(sra && sra.gt)) { rig.brake = rig.brakeM = false; freno.poni(false); } } fumo.film = Math.max(fumo.film, 0.03); }
function accendi() {
  if (acceso || avv.on || motoBusy || trav) return; if (pz || arm.on || woodOn || moving || !moto.maniglia) return accendiSubito();
  setGas(0); stop(); closePanels(); toolCut(() => { if (acceso || moving || avv.on) return; tools.drop(); finger.id = finger.tip = finger.T = null; Object.assign(avvV, { y: yaw, p: pitch, z: zoom, x: panX, h: panY }); avv.apri(clamp2(1 - fumo.cold, 0, 1)); drawSaw(avv.saw); barG.updateWorldMatrix(true, false); if (oper.on && oper.live) { tools.job = { kind: 'avvia', ph: 'avvia', t: 0 }; const J = avv.corpo(0); oper.place(J.pose, { vert: true, piedi: J.piedi }); } });
}
// si va altrove mentre sta accendendo (bosco, un'altra pianta): la motosega torna com'era, spenta, col cordino a posto
function avvVia() { if (!avv || !avv.on) return; avv.chiudi(); tools.drop(); oper.snap(); if (freno.on) { freno.poni(false); rig.brake = rig.brakeM = false; } yaw = avvV.y; pitch = avvV.p; zoom = avvV.z; panX = avvV.x; panY = avvV.h; avvSuono('filo', 0); }
// partita (o saltata): la riprende in mano, al minimo, dove stava
function avvFine() {
  toolCut(() => { if (!avv.on) return; avv.chiudi(); tools.drop(); oper.snap(); accendiSubito(); yaw = avvV.y; pitch = avvV.p; zoom = avvV.z; panX = avvV.x; panY = avvV.h; avvSuono('filo', 0); doneMsg = 'Motore acceso, al minimo'; status(doneMsg); hintHold = 2; });
}
// quanto è girato in fretta l'albero nello strappo (giri al punto morto) e quanto serve perché la candela faccia scintilla
function avvGauge() { const b = $('#avvG'); if (!avv.on) return; const w = clamp2(avv.scatto / SCINTILLA * 0.36, 0, 1), k = (w * 100).toFixed(0); if (b.dataset.k !== k) { b.dataset.k = k; b.children[0].style.width = w * 100 + '%'; b.children[0].style.background = avv.scatto >= SCINTILLA ? '#6fdc6f' : '#ffb453'; b.children[1].style.left = '36%'; } }
$('#accOn').onclick = () => { accMano = !accMano; try { localStorage.setItem('taglio3d.accensione', accMano ? 'cordino' : 'auto'); } catch { /* niente memoria */ } if (!accMano && !acceso && !avv.on) accendiSubito(); accUi(); };
$('#motOff').onclick = () => { if (avv.on) return; if (acceso) { stop(); setGas(0); acceso = false; rig.off = true; avv.leva2 && avv.motore(clamp2(1 - fumo.cold, 0, 1)); avvSuono('leva'); closePanels(); doneMsg = 'Motore spento'; status(doneMsg); hintHold = 2; } else { closePanels(); accendi(); } accUi(); };
function accUi() { $('#accOn').textContent = accMano ? 'Cordino' : 'Automatica'; $('#accOn').classList.toggle('on', accMano); $('#motOff').textContent = acceso ? 'Spegni' : 'Accendi'; }
const fV = [0, 1, 2, 3].map(() => new THREE.Vector3()), fA = [0, 1, 2, 3].map(() => new THREE.Vector3());
const toPx = (v) => { v.project(camera); return [(v.x + 1) / 2 * vw(), (1 - v.y) / 2 * vh(), v.z]; };
const fingerFree = () => finger.on && !arm.on && !woodOn && !moving && !trav && !(avv && avv.on);
const fingerHeld = () => finger.id != null || finger.tip != null;
// punto della motosega nel piano della barra e nel mondo, dalla fisica: senza il tremolio del motore
const sawXY = (g) => { const F = rig.frame(); return [F.ox + g.x * F.c - g.y * F.s, F.oy + g.x * F.s + g.y * F.c]; };
const sawPt = (g, out) => { const [x, y] = sawXY(g); return LOG.vertical ? planeWorld(x, y, g.z, out) : onLog(x, y, g.z, out); };
const gripPx = (k = 1) => toPx(sawPt(GRIP[k], fV[0]));
const barPt = (x) => ({ x, y: BAR_Y, z: 0 });
function planePx() {
  // pixel per metro lungo i due assi del piano della barra e in verticale, dov'è la motosega
  const L = 0.05, o = sawPt(GRIP[1], fV[0]), X = (LOG.vertical ? planeDir : logDir)(L, 0, 0, fV[1]), Y = (LOG.vertical ? planeDir : logDir)(0, L, 0, fV[2]);
  X.add(o); Y.add(o); fV[3].copy(o); fV[3].y += L;
  const O = toPx(o), a = toPx(X), b = toPx(Y), c = toPx(fV[3]);
  return { o: O, ax: (a[0] - O[0]) / L, ay: (a[1] - O[1]) / L, bx: (b[0] - O[0]) / L, by: (b[1] - O[1]) / L, up: Math.hypot(c[0] - O[0], c[1] - O[1]) / L };
}
// Spostamento nel piano della barra che porta il punto g esattamente sotto (sx, sy): quattro correzioni di Newton con minimi
// quadrati smorzati, perché quando il piano si vede di taglio un pixel varrebbe decine di centimetri
function planeAim(J, sx, sy, g) {
  const o = sawPt(g, fA[0]), X = (LOG.vertical ? planeDir : logDir)(1, 0, 0, fA[1]), Y = (LOG.vertical ? planeDir : logDir)(0, 1, 0, fA[2]);
  const lam = (0.16 * J.up) ** 2, A = J.ax * J.ax + J.ay * J.ay + lam, B = J.ax * J.bx + J.ay * J.by, C = J.bx * J.bx + J.by * J.by + lam, det = A * C - B * B;
  let dx = 0, dy = 0;
  for (let it = 0; it < 4; it++) {
    const P = toPx(fA[3].copy(o).addScaledVector(X, dx).addScaledVector(Y, dy)), ex = sx - P[0], ey = sy - P[1], p = J.ax * ex + J.ay * ey, q = J.bx * ex + J.by * ey;
    dx += (C * p - B * q) / det; dy += (A * q - B * p) / det;
  }
  return [dx, dy];
}
// Quando il piano della barra si vede quasi di taglio il punto sotto il dito non dice più dove andare: un pixel varrebbe decine di
// centimetri e la motosega scappava. Il piano sullo schermo è quasi una riga: lungo la riga la motosega resta sotto il dito, di traverso si
// sposta in proporzione, al massimo 3 volte più del dito (inversa ai valori singolari, col più piccolo limitato). null se il piano si vede bene
function flatView(J) {
  const E = (J.ax + J.by) / 2, F = (J.ax - J.by) / 2, G = (J.ay + J.bx) / 2, H = (J.ay - J.bx) / 2, Q = Math.hypot(E, H), P = Math.hypot(F, G), s1 = Q + P, s2 = Q - P, lim = (LOG.vertical ? 0.3 : 0.36) * J.up;
  if (Math.abs(s2) >= lim) return null;
  const a1 = Math.atan2(G, F), a2 = Math.atan2(H, E), t = (a2 - a1) / 2, f = (a2 + a1) / 2, ct = Math.cos(t), st = Math.sin(t), cf = Math.cos(f), sf = Math.sin(f); let k = Math.sign(s2) || 1;
  // proprio di taglio: in su (o a destra) vuol dire lontano da chi guarda
  if (Math.abs(s2) < 0.03 * s1) { const w = (LOG.vertical ? planeDir : logDir)(st, ct, 0, fA[3]); k = Math.sign(w.dot(camera.getWorldDirection(fA[2])) * (Math.abs(cf) > Math.abs(sf) ? -cf : -sf)) || 1; }
  const p = 1 / Math.max(s1, lim), q = k / lim;
  return [ct * p * cf - st * q * sf, ct * p * sf + st * q * cf, -st * p * cf - ct * q * sf, -st * p * sf + ct * q * cf];
}
const flatMove = (F, dx, dy) => [F[0] * dx + F[1] * dy, F[2] * dx + F[3] * dy];
// distanza (pixel) di un tocco da una spezzata sullo schermo, e a che punto cade
function nearPath(e, P) {
  let best = 1e9, at = 0;
  for (let k = 0; k + 1 < P.length; k++) {
    const [x0, y0] = P[k], dx = P[k + 1][0] - x0, dy = P[k + 1][1] - y0, t = clamp2(((e.clientX - x0) * dx + (e.clientY - y0) * dy) / (dx * dx + dy * dy || 1), 0, 1), d = Math.hypot(e.clientX - x0 - t * dx, e.clientY - y0 - t * dy);
    if (d < best) { best = d; at = (k + t) / (P.length - 1); }
  }
  return [best, at];
}
function onSaw(e) {
  if (!fingerFree() || finger.id != null || camAuto > 0.05 || toolTouch(e)) return false; // da lontano si vede la caduta: il tocco riporta la vista, non prende la motosega
  // da vicino la motosega riempie lo schermo: si prende solo lungo le impugnature, il resto serve a girare la vista
  return nearPath(e, GRIP.map((_, k) => gripPx(k)))[0] < clamp2(0.12 * planePx().up, 44, 54);
}
// il dito è sulla barra? Con la mano già sull'impugnatura basta esserci vicino; da solo il tocco dev'essere più preciso, per non
// rubare spazio alla visuale. Restituisce il punto preso (metri dai ramponi)
function onBar(e) {
  if (!fingerFree() || finger.tip || finger.lift || camAuto > 0.05 || tools.busy) return 0;
  // da solo si prende solo il cerchio vicino alla punta
  if (finger.id == null) { const o = toPx(sawPt(barPt(BAR_T), fV[0])); return Math.hypot(e.clientX - o[0], e.clientY - o[1]) < 38 ? BAR_T : 0; }
  const [d, t] = nearPath(e, [BAR_A, (BAR_A + BAR_B) / 2, BAR_B].map((x) => toPx(sawPt(barPt(x), fV[0]))));
  return d < clamp2(0.13 * planePx().up, 46, 64) ? clamp2(BAR_A + (BAR_B - BAR_A) * t, 0.16, BAR_B) : 0;
}
// distanza della barra dalla corteccia; un ramo da tagliare a portata di barra (fusto a terra)
// dove la si vuole portare: quanto manca alla motosega, nel mondo (d) e come angolo (a). Nel legno niente: lì comanda il taglio
const metaV = { d: new THREE.Vector3(), a: 0 }, vuole = [0, 0]; // vuole: velocità chiesta col joystick (o quella che ha), nel piano della barra
function meta() {
  const m = metaV, T = finger.T; m.d.set(0, 0, 0); m.a = 0; if (tools.job || flee || trav && trav.ph === 'va' || arm.on || moving || !rig) return null;
  if (T && (fingerHeld() || finger.lift) && !rig.touch && !rig.contactBody) { const x = T[0] - rig.x, y = T[1] - rig.y; (LOG.vertical ? planeDir : logDir)(x, y, 0, m.d); m.a = clamp2(finger.aT - rig.a, -1, 1); }
  else if (!rig.touch && !rig.contactBody) { const x = vuole[0] * 0.22, y = vuole[1] * 0.22; (LOG.vertical ? planeDir : logDir)(x, y, 0, m.d); }
  if (!rig.inLog()) { const z = clamp2((LOG.vertical ? axisHeight() + giroZ : zTarget) - rig.z, -0.6, 0.6); if (LOG.vertical) m.d.y += z; else m.d.z += z; }
  return m;
}
// Le braccia sono lunghe quello che sono: oltre, la motosega va solo alla velocità di chi la porta. Vincoli sulla velocità nel piano della barra
const braL = [];
function bracci() {
  if (!oper.on || !oper.live || !oper.bra || tools.job || flee || trav && trav.ph === 'va' || arm.on || moving || (avv && avv.on)) return null;
  const X = (LOG.vertical ? planeDir : logDir)(1, 0, 0, fA[0]), Y = (LOG.vertical ? planeDir : logDir)(0, 1, 0, fA[1]), c = Math.cos(rig.a), s = Math.sin(rig.a); braL.length = 0;
  for (const b of oper.bra) { const x = b.e.dot(X), y = b.e.dot(Y), g = b.k < 0 ? null : GRIP[b.k]; braL.push({ x, y, s: b.k < 0 ? 1 : b.s, z: LOG.vertical ? b.e.y : b.e.z, m: g ? -x * (g.x * s + g.y * c) + y * (g.x * c - g.y * s) : 0, c: Math.max(0, b.c) }); }
  return braL;
}
let gapAt = null;
function woodGap() { let d = 9; for (const w of rig.W) { const e = rig.radial(w.x, w.y) - rig.r; if (e < d) { d = e; gapAt = w; } } return d; }
// la barra va incontro al legno di punta (entro 60 gradi)? Vale per il punto più vicino trovato qui sopra
// la barra si sta avvicinando al legno perché la si gira (TIENI o secondo dito), non perché la si sposta: chi gira la punta sul legno vuole tagliare
// (solo se la gira lui: spostandola in fretta la punta oscilla da sé di un grado o due, e bastava quello ad aprire il gas)
function turnsIn(v) { const w = gapAt, l = w ? Math.hypot(w.x, w.y) || 1 : 1; return !!w && (w.x * (w.y - rig.y) - w.y * (w.x - rig.x)) / l * rig.q[2] > 0.5 * v; }
function tipFirst() { const w = gapAt, g = rig.a + SAW.axis; return !!w && -(Math.cos(g) * w.x + Math.sin(g) * w.y) > 0.5 * Math.hypot(w.x, w.y) && w.nx * Math.cos(g) + w.ny * Math.sin(g) > 0.5; }
// il dito spinge verso il legno? Contano i punti che toccano, con lo spostamento e la rotazione che il dito vorrebbe. Alzandola in fretta dal
// tronco il dito è avanti lo stesso, ma non si sta premendo: niente gas
function pushIn() {
  const T = finger.T; if (!T) return true;
  const X = T[0] - rig.x, Y = T[1] - rig.y, a = Math.sin(finger.aT - rig.a), F = rig.frame();
  for (const w of rig.W) if (w.con) { const dx = X - (w.y - F.oy) * a, dy = Y + (w.x - F.ox) * a, n = dx * w.nx + dy * w.ny; if (n > 0.004 && n > 0.15 * Math.hypot(dx, dy)) return true; }
  return rig.contactBody && rig.bn ? -(X * rig.bn[0] + Y * rig.bn[1]) > 0.3 * Math.hypot(X, Y) : false;
}
function limbNear() {
  if (!pz) return false;
  const F = rig.frame();
  for (const b of pz.br) {
    if (b.off || Math.abs(b.z + logOff - rig.z) > 0.45) continue;
    for (let t = 0.01; t < 0.3; t += 0.04) {
      if (Math.abs(b.z + logOff - b.slope * t - rig.z) > 0.05) continue;
      const q = b.r + t, dx = LOG.lato * q * b.c - F.ox, dy = q * b.s - F.oy, x = dx * F.c + dy * F.s, y = -dx * F.s + dy * F.c;
      if (x > -0.02 && x < SAW.noseX + SAW.noseR + 0.05 && y > -0.07 && y < SAW.barH + 0.07) return true;
    }
  }
  return false;
}
function fingerAnchor() { const o = gripPx(); finger.ox = finger.x - o[0]; finger.oy = finger.y - o[1]; finger.T = null; finger.flat = flatView(planePx()); finger.g0 = sawXY(GRIP[1]); finger.x0 = finger.x; finger.y0 = finger.y; }
function tipAnchor() { const q = finger.tip, o = toPx(sawPt(barPt(q.s), fV[0])); q.ox = q.x - o[0]; q.oy = q.y - o[1]; q.flat = flatView(planePx()); q.b0 = sawXY(barPt(q.s)); q.x0 = q.x; q.y0 = q.y; }
function holdHere() { finger.hold = sawXY(GRIP[1]); rig.giro = null; }
function fingerGrab(e) {
  if (!finger.tip && !finger.lift) finger.gas = 0; // se la tengono già l'altro dito o il tasto il gas resta com'è
  finger.id = e.pointerId; finger.x = e.clientX; finger.y = e.clientY;
  fingerAnchor(); finger.gap = 0;
  if (finger.lift) liftFrom();
  if (auto) stop();
  camWant = false; haptics.tick();
}
function tipGrab(e, s) {
  finger.tip = { id: e.pointerId, x: e.clientX, y: e.clientY, ox: 0, oy: 0, s, a0: rig.a };
  tipAnchor(); holdHere(); finger.gap = 0;
  if (auto) stop();
  camWant = false; haptics.tick();
}
// un dito lascia: l'altro continua a tenere la motosega dov'è
function fingerDrop() { finger.id = null; finger.T = null; holdHere(); if (finger.lift) liftFrom(); }
function tipDrop() { finger.tip = null; if (finger.id != null) fingerAnchor(); }
// taglio finito: chi taglia si aspetta il vuoto e trattiene la motosega. Riparte da lì, senza rincorrere il dito che premeva
// gas: per quanto resta aperto, se il dito è ancora giù. A taglio finito il motore, senza più legno, sale di giri: chi taglia lascia il
// grilletto dopo sei decimi, poi scende da solo al minimo. Prima si chiudeva nell'istante del distacco e il rumore cadeva di colpo
function fingerCatch(gas = 0) { if (finger.id != null) fingerAnchor(); if (finger.tip) tipAnchor(); holdHere(); finger.gas = acceso ? gas : 0; finger.block = 0; }
const gasB = { id: null };
// tasto in basso a destra tenuto premuto: il dito alza, abbassa e inclina invece di spostare. Funziona anche trascinando
// il tasto stesso, con un dito solo
function liftFrom() { const l = finger.lift, f = finger.id != null; l.x = f ? finger.x : l.bx; l.y = f ? finger.y : l.by; l.z = zTarget; l.inc = incTarget; l.a = rig.a - (LOG.psi || 0); l.at = null; l.my = false; holdHere(); }
{
  // GAS: tenuto premuto apre il gas anche in aria, a vuoto; col freno inserito il motore sale e la frizione slitta. Appena accesa è il colpetto di gas
  const g = $('#gasB'), via = (e) => { if (gasB.id === e.pointerId) gasVia(); };
  g.onpointerdown = (e) => { e.preventDefault(); if (gasB.id != null) return; if (leg) { if (legTasto(true, e.pointerId)) { g.setPointerCapture(e.pointerId); gasB.id = e.pointerId; g.classList.add('on'); closePanels(); } return; } if (!acceso && !avv.on) { doneMsg = 'Motore spento: prima tocca Accendi'; status(doneMsg); hintHold = 2; return; } g.setPointerCapture(e.pointerId); gasB.id = e.pointerId; g.classList.add('on'); haptics.tick(); closePanels(); if (avv.on) avv.premi(true); };
  g.onpointerup = g.onpointercancel = g.onlostpointercapture = via; g.oncontextmenu = (e) => e.preventDefault();
  const b = $('#lift');
  b.onpointerdown = (e) => { if (finger.lift) return; b.setPointerCapture(e.pointerId); if (auto) stop(); finger.lift = { id: e.pointerId, bx: e.clientX, by: e.clientY }; liftFrom(); b.classList.add('on'); haptics.tick(); e.preventDefault(); };
  b.onpointermove = (e) => { const l = finger.lift; if (l && l.id === e.pointerId) { l.bx = e.clientX; l.by = e.clientY; } };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = (e) => { const l = finger.lift; if (!l || l.id !== e.pointerId) return; finger.lift = null; b.classList.remove('on'); if (finger.id != null) fingerAnchor(); if (finger.tip) tipAnchor(); };
}
// Restituisce la spinta voluta nel piano della barra { x, y, m } e il bersaglio esatto della motosega (trk); finger.tilt è la leva
// sulla punta quando la catena taglia. null: la motosega non la tiene nessuno
function fingerTick(dt, inWood) {
  const f = finger;
  f.tilt = f.pry = 0;
  if (!fingerFree()) { f.id = f.tip = null; f.T = null; f.park = f.wait = f.path = 0; return null; }
  const l = f.lift, psi = LOG.psi || 0, g = GRIP[1], jr = LOG.vertical && sticks.stickR.id != null ? curve(sticks.stickR.x) * turnSign() : 0; // jr: joystick della punta
  if (!l && f.id == null && !f.tip) return parkTick(dt);
  f.park = f.wait = f.path = 0; f.still = null;
  // inclinando la barra il piano gira e la motosega si scosta per restare alla stessa distanza dal fusto: il punto dove la si tiene va con lei
  if (rig.giro) { const [a, b] = rig.giro; rig.giro = null; if (f.hold) { f.hold[0] += a; f.hold[1] += b; } }
  // la vista sta girando: la motosega resta dov'è, non insegue il dito
  if (viewGo || persMove) { if (f.id != null) fingerAnchor(); if (f.tip) tipAnchor(); }
  // con la catena in moto contro il legno comandano spinta e leva; altrimenti la motosega segue le dita esattamente
  const J = planePx(), free = !(rig.v > 1 && (rig.touch || rig.contactBody)), G0 = sawXY(g);
  // il corpo è scivolato lungo la corteccia: l'impugnatura è arretrata sotto il dito
  if (rig.slipA > 0) { const c = Math.cos(rig.a) * rig.slipA, q = Math.sin(rig.a) * rig.slipA; if (f.id != null) { f.ox += c * J.ax + q * J.bx; f.oy += c * J.ay + q * J.by; f.g0[0] -= c; f.g0[1] -= q; if (f.T) { f.T[0] -= c; f.T[1] -= q; } } rig.slipA = 0; }
  // finito di entrare di punta: le dita ripartono da dove sta la motosega; se si vuole tagliare di lato resta solo quello scarto
  if (rig.regrab != null) {
    const g1 = rig.a + SAW.axis, k = rig.regrab; rig.regrab = null;
    if (f.id != null) { fingerAnchor(); const px = -Math.sin(g1) * k, py = Math.cos(g1) * k; f.ox -= px * J.ax + py * J.bx; f.oy -= px * J.ay + py * J.by; f.g0[0] += px; f.g0[1] += py; }
    if (f.tip) tipAnchor(); holdHere();
  }
  let aWant = aTarget + psi, two = false, sx = f.x - f.ox, sy = f.y - f.oy, G = null;
  if (l) {
    const h = f.id != null, dx = (h ? f.x : l.bx) - l.x, dy = (h ? f.y : l.by) - l.y;
    if (LOG.vertical) {
      if (rig.incassata() > 0.006) { if (Math.hypot(dx, dy) > 12 && hintHold <= 0) { status('La barra \u00E8 nel taglio: tirala fuori, poi cambi altezza e angolo'); hintHold = 1.5; } }
      else {
        if (Math.abs(dy) > 6) l.my = true;
        if (l.my) { const z = aggZ(l.z - (dy - clamp2(dy, -6, 6)) / Math.max(60, J.up)); if (Math.abs(z - zTarget) > 5e-4) setDepth(z); }
        // di lato: angolo della barra, mezzo grado per pixel, con le tacche a 0, 30, 45 e 60°. Col secondo taglio della tacca anche in su e in giù
        const su = agg.P && agg.P.t1 != null && l.my && !incWas && Math.abs(incTarget) > 12 * RADI ? -(dy - clamp2(dy, -6, 6)) / Math.max(60, J.up) : 0;
        if ((Math.abs(dx) > 24 || su) && !incWas) {
          const q0 = clamp2(l.inc * fianco * 180 / Math.PI + (Math.abs(dx) > 24 ? (dx - 24 * Math.sign(dx)) * 0.5 : 0), -60, 60), q = su && Math.abs(q0) > 12 ? aggInc(su, q0 * RADI) * DEG : q0, a = Math.abs(q), hit = SNAP.find((v) => Math.abs(a - v) < (v ? 3 : 8)), v = (hit == null ? Math.round(q) : hit * Math.sign(q)) || 0;
          if (hit != null && hit !== l.at) haptics.tick();
          l.at = hit;
          if (Math.abs(v * fianco * Math.PI / 180 - incTarget) > 1e-4) setInc(v * fianco * Math.PI / 180);
        }
      }
    } else {
      // tronco coricato: il dito tiene l'impugnatura, quindi abbassandola la punta sale e alzandola scende, mezzo grado per
      // pixel; dove la barra taglia lo scarto è la leva
      const e = dy - clamp2(dy, -6, 6);
      if (e) l.my = true;
      if (l.my) aWant = l.a + e * 0.5 * Math.PI / 180;
    }
    G = f.hold;
  } else {
    if (f.id != null) { if (f.flat) { const [x, y] = flatMove(f.flat, f.x - f.x0, f.y - f.y0); G = [f.g0[0] + x, f.g0[1] + y]; } else { const [x, y] = planeAim(J, sx, sy, g); G = [G0[0] + x, G0[1] + y]; } } else G = f.hold;
    if (f.tip) {
      // direzione della barra: dall'impugnatura al punto del piano che sta sotto il secondo dito
      const b = barPt(f.tip.s), q = f.tip, B0 = q.flat ? q.b0 : sawXY(b), [x, y] = q.flat ? flatMove(q.flat, q.x - q.x0, q.y - q.y0) : planeAim(J, q.x - q.ox, q.y - q.oy, b);
      const P = free ? G : G0, a = Math.atan2(B0[1] + y - P[1], B0[0] + x - P[0]) - Math.atan2(b.y - g.y, b.x - g.x);
      aWant = rig.a + Math.atan2(Math.sin(a - rig.a), Math.cos(a - rig.a)); two = true;
      f.arm = Math.hypot(b.x - g.x, b.y - g.y);
    }
  }
  if (jr && !free && !two) aWant = rig.a + jr * 0.15;
  const mid = rig.st || 0;
  aWant = psi + clamp2(aWant - psi, mid - ARC, mid + ARC);
  const err = aWant - rig.a, turn = two || !!(l && l.my && !LOG.vertical) || !!jr && !free;
  if (turn) {
    // tutta la leva a ~9° di scarto (una cinquantina di pixel alla punta, come la spinta)
    if (!free) { f.tilt = clamp2(err / 0.15, -1, 1); if (Math.abs(f.tilt) < 0.08) f.tilt = 0; }
    else if (two) f.pry = clamp2(err / 0.22, -1, 1);
  }
  if (free && turn) aTarget = aWant - psi;
  // quanto le dita sono oltre: misurato sul bersaglio di prima, quindi solo quello che il legno non lascia fare
  f.block = f.T ? Math.hypot(f.T[0] - rig.x, f.T[1] - rig.y) * J.up : 0;
  if (f.T && turn) f.block = Math.max(f.block, Math.abs(Math.sin(f.aT - rig.a)) * (two ? f.arm : SAW.noseX - g.x) * J.up);
  // origine della motosega (ramponi) perché l'impugnatura stia in G con la barra già girata
  const a1 = free ? rig.a + clamp2((free ? aWant : rig.a) - rig.a, -9 * dt, 9 * dt) : rig.a, c = Math.cos(a1), s = Math.sin(a1);
  const T = [G[0] - (g.x * c - g.y * s), G[1] - (g.x * s + g.y * c)], P = f.T || [rig.x, rig.y], pa = f.T ? f.aT : rig.a;
  // non più in alto e non più in basso di dove arrivano le braccia
  if (oper.on && !LOG.vertical) T[1] = clamp2(T[1], (pz || crollo ? 0 : ARMS[0]) - cy, armTop(a1) - cy);
  // pianta in piedi: non più lontano dal fusto di dove chi taglia può volerla
  if (LOG.vertical) { const q = Math.hypot(T[0], T[1]), m = rad + 1.2; if (q > m) { T[0] *= m / q; T[1] *= m / q; } }
  let x = l ? 0 : G[0] - G0[0], y = l ? 0 : G[1] - G0[1]; const d0 = Math.hypot(x, y);
  if (LOG.vertical && !free && !l && d0 > 0) {
    const Z = agg.Z, q = aggFrena(T[0] - rig.x, T[1] - rig.y, Z ? Math.max(0, Z.m) : 9, aggLungo(dt)); if (q) { T[0] = rig.x + q[0]; T[1] = rig.y + q[1]; } else agg.px = null; const e = aggFrena(x, y, !Z || Z.m > 0.0004 ? 9 : 0); if (e) [x, y] = e;
  } else agg.px = null;
  f.T = T; f.aT = aWant;
  const d = f.id == null ? 0 : Math.hypot(x, y);
  // cuneo quasi staccato e catena ferma: girare la barra col secondo dito fa leva e lo butta fuori. Il gas resta chiuso, a meno
  // di spingere forte
  if (two && LOG.vertical && free && wedgeLoose()) { f.pry = clamp2((rig.a - f.tip.a0) / 0.14, -1, 1); f.block = Math.max(0, d * J.up - 26); }
  return { x: d > 1e-6 ? x / d : 0, y: d > 1e-6 ? y / d : 0, m: Math.min(1, d * J.up / 50), trk: { x0: P[0], y0: P[1], x1: T[0], y1: T[1], vx: (T[0] - P[0]) / dt, vy: (T[1] - P[1]) / dt, a0: jr && !free ? rig.a : Math.abs(aWant - pa) < 0.6 ? pa : rig.a, a1: aWant, w: jr && !free ? jr * TURN : Math.abs(aWant - pa) < 0.6 ? (aWant - pa) / dt : 0, two, turn, s: 1 } };
}
// Lasciata, la motosega non resta sospesa a mezz'aria: chi taglia la appoggia sul tronco, come alla fine del video "$1,600
// Chainsaw". Sopra il legno scende dritta; se è di lato o è rimasta sotto ce la riporta girandogli attorno; per spostarsi lungo il
// tronco la solleva appena. Se il pezzo è appena caduto la tiene pronta sopra, finché il tronco non avanza
function parkTick(dt) {
  const f = finger;
  if (LOG.vertical || auto || autoLift || rig.stuck || rig.brake || keys.size) { f.park = f.wait = f.path = 0; f.still = null; f.T = null; return null; }
  f.T = null;
  const r = rig.r, top = r + 0.06, home = -r - rig.gapX, a = aTarget, stay = () => {
    f.park = 0; f.pv = null; if (!f.still) f.still = [rig.x, rig.y];
    return { x: 0, y: 0, m: 0, trk: { x0: f.still[0], y0: f.still[1], x1: f.still[0], y1: f.still[1], vx: 0, vy: 0, a0: a, a1: a, w: 0, s: 1 } };
  };
  if ((f.wait += dt) < 0.2 || slide) return stay();
  const deep = rig.deep(), open = rig.isGone || (rig.slot && rig.slot.sep);
  let vx = 0, vy = 0;
  // tenuta solo per la punta (corpo lontano dal tronco): si rimette ben appoggiata
  if (!f.path && !open && rig.x < -r - 0.17 && rig.y > 0 && !(rig.slot && rig.slot.p > 0.03) && (rig.touch || rig.contactBody)) f.path = 2;
  // con una barra lunga, sotto il tronco il dorso della barra può toccarlo da sotto: anche allora va sfilata
  const under = rig.y + SAW.barH < 0 && !(rig.slot && rig.slot.p > 0.03), far = -r - SAW.noseX - SAW.noseR - 0.07;
  if (!f.path && !open && (under || !deep && !rig.touch) && !rig.contactBody) {
    // c'è legno sotto la barra o sotto il corpo? E sopra?
    const F = rig.frame(); let over = false, below = false;
    const look = (X, Y) => { if (Math.abs(X) < r * 0.92 && Y > 0) over = true; if (Math.abs(X) < r + 0.02 && Y < 0) below = true; };
    for (const w of rig.W) look(w.x, w.y);
    for (let i = 0; i < SAW.hull.length; i += 3) { const [px, py] = SAW.hull[i]; look(F.ox + px * F.c - py * F.s, F.oy + px * F.s + py * F.c); }
    if (!over) f.path = below ? 1 : 2;
  }
  // tronco a terra appena diviso: in alto il taglio è chiuso, la barra si sfila all'indietro
  if (!f.path && crollo && open && !crollo.asta(rig.z) && rig.y + SAW.barH < r + 0.02 && rig.x > far) f.path = 1;
  if (f.path === 1) { if (rig.x > far) vx = -1; else f.path = 2; }
  if (f.path === 2) { if (rig.y < top) vy = 1; else f.path = 3; }
  if (f.path === 3) { if (Math.abs(rig.x - home) > 0.012) vx = Math.sign(home - rig.x); else f.path = 0; }
  if (!f.path && !vx && !vy) {
    if (open) { if (rig.y < top - 0.004) vy = 1; else return stay(); }
    // cursore POSIZIONE: esce dal taglio (se è aperto in alto), si sposta lungo il tronco e si riappoggia
    else if (Math.abs(zTarget - rig.z) > 0.002) { if (rig.inLog() && !rig.W.some((w) => w.con && w.ny > 0.3)) vy = 1; else return stay(); }
    else if (rig.touch || rig.contactBody || rig.low) return stay();
    else if (rig.v > 1 && woodGap() < 0.03) return stay(); // si posa a catena ferma
    else vy = -0.6;
  }
  f.still = null;
  f.park = Math.min(0.7, f.park + 2 * dt);
  // arrivando dove deve girare rallenta, così non lo supera; agli angoli del giro la velocità cambia direzione con 5 m/s², non di colpo
  const v = f.path === 3 ? Math.min(f.park, 0.08 + 5 * Math.abs(rig.x - home)) : f.park, pv = f.pv || (f.pv = [0, 0]);
  { const dx = vx * v - pv[0], dy = vy * v - pv[1], d = Math.hypot(dx, dy), k = d > 5 * dt ? 5 * dt / d : 1; pv[0] += dx * k; pv[1] += dy * k; vx = pv[0]; vy = pv[1]; }
  return { x: 0, y: 0, m: 0, trk: { x0: rig.x, y0: rig.y, x1: rig.x + vx * dt, y1: rig.y + vy * dt, vx, vy, a0: a, a1: a, w: 0, s: 1 } };
}
function setFinger(on, say) {
  finger.on = on; finger.id = finger.tip = finger.lift = finger.T = finger.still = finger.zc = null; finger.park = finger.wait = finger.path = 0;
  document.body.classList.toggle('dito', on);
  $('#fingOn').textContent = on ? 'Dito' : 'Joystick';
  $('#fingOn').classList.toggle('on', on);
  dropSticks(); liftLabel();
  if (say) { doneMsg = on ? LOG.vertical ? 'Un dito sull\u2019impugnatura muove la motosega, il joystick a destra gira la punta' : 'Un dito sull\u2019impugnatura muove la motosega, un altro sulla barra gira la punta' : tip; status(doneMsg); hintHold = 4; }
  try { localStorage.setItem('taglio3d.comandi', on ? 'dito' : 'joystick'); } catch { /* niente memoria */ }
}
function liftLabel() { $('#lift').innerHTML = LOG.vertical ? 'TIENI<br>alza \u2195 inclina \u2194' : 'TIENI<br>punta \u2195'; }
$('#fingOn').onclick = () => setFinger(!finger.on, true);
try { if (localStorage.getItem('taglio3d.comandi') === 'dito') setTimeout(() => setFinger(true), 0); } catch { /* niente memoria */ }
// cerchi che mostrano dove prendere la motosega: impugnatura e barra
function fingerRing() {
  { const c = $('#cord'), on = avv.on && avv.ph === 'pronto' && !avv.dito && avv.c.s < 0.03; if (c.hidden === on) c.hidden = !on; if (on && c.classList.contains('poi') === avv.mai) c.classList.toggle('poi', !avv.mai); { const v = avv.on && avv.partita; if (document.body.classList.contains('va') !== v) document.body.classList.toggle('va', v); } if (on) { const o = toPx(avv.manopola()), t = `translate(${clamp2(o[0], 40, vw() - 40).toFixed(0)}px,${clamp2(o[1], 90, vh() - 60).toFixed(0)}px)`; if (c.dataset.t !== t) { c.dataset.t = t; c.style.transform = t; } } avvGauge(); }
  const on = fingerFree() && !auto && !tools.busy && camAuto < 0.05, el = $('#fing'), et = $('#fingT'), a = on && finger.id == null, b = on && !LOG.vertical && !finger.tip && !finger.lift && !(rig.deep() && (rig.v > 1 || rig.slot && rig.slot.p > 0.03));
  if (el.hidden === a) el.hidden = !a;
  if (et.hidden === b) et.hidden = !b;
  const put = (e, o) => { const t = `translate(${clamp2(o[0], 30, vw() - 30).toFixed(0)}px,${clamp2(o[1], 90, vh() - 40).toFixed(0)}px)`; if (e.dataset.t !== t) { e.dataset.t = t; e.style.transform = t; } };
  if (a) put(el, gripPx(2));
  if (b) put(et, toPx(sawPt(barPt(BAR_T), fV[0])));
}
// La vista sta ferma mentre si tiene la motosega e anche dopo averla lasciata. Si sposta solo se la motosega sta per uscire
// dall'inquadratura
function fingerView(dt) {
  if (!fingerFree() || fingerHeld() || finger.lift || auto || camAuto > 0.05 || farC.k > 0.01 || travW > 0.02 || tools.busy) return;
  const J = planePx(), o = J.o, k = 1 - Math.exp(-dt * 3.5), port = camera.aspect < 1;
  const ex = o[0] < 44 ? o[0] - 44 : o[0] > vw() - 90 ? o[0] - vw() + 90 : 0, hi = 112, lo = vh() - (port ? 190 : 90), ey = o[1] < hi ? o[1] - hi : o[1] > lo ? o[1] - lo : 0;
  if (ex) panX = clamp2(panX + ex / J.up * k, -1.2, 1.2);
  if (ey) panY = clamp2(panY - ey / J.up * k, -0.8, 0.8);
}
let workV = 0, persV = 0, persMove = false, clipV = 0.62; const persC = new THREE.Vector3(), persP = { x: 0, y: 0 };
// Chi batte cunei e accetta si guarda dal suo fianco, dalla parte dove gira l'accetta, come nel video dell'abete: la vista gira da sola il
// meno possibile, inquadra uomo e cuneo, e torna com'era quando lui torna alla motosega. a: giro, k: quanto conta l'inquadratura
const workC = { a: 0, va: 0, k: 0, vk: 0, to: 0, J: null, c: new THREE.Vector3() };
function workCam(dt, az, center) {
  const w = workC, J = LOG.vertical ? tools.job : null, S = J && J.o && J.o.vert && (!J.man || J.mode === 'accetta') ? J.S : null, wr = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  if (S && w.J !== S) {
    const a0 = Math.atan2(-S.D.x, -S.D.z), g = Math.sin(Math.atan2(S.x, S.z) - a0) > 0 ? 1 : -1;
    w.J = S; w.to = wr(a0 + g * clamp2(wr(az - a0) * g, -0.5, 0.7) - az); w.c.set(S.x * 0.5, 0.28 + 0.53 * S.ph, S.z * 0.5);
  }
  if (!S) w.J = null;
  const on = S && !['torna', 'riprende', 'svelto'].includes(J.ph) ? 1 : 0, h = Math.min(dt, 0.05);
  w.va += ((on * w.to - w.a) * 10 - w.va * 6.3) * h; w.a += w.va * h; w.vk += ((on - w.k) * 10 - w.vk * 6.3) * h; w.k += w.vk * h;
  if (!S && Math.abs(w.a) + Math.abs(w.k) < 0.003) w.a = w.k = w.va = w.vk = 0;
  if (w.k > 0) { const y = az + w.a, t = w.c.clone(); t.x += panX * Math.cos(y) - panY * Math.sin(pitch) * Math.sin(y); t.y += panY * Math.cos(pitch); t.z += -panX * Math.sin(y) - panY * Math.sin(pitch) * Math.cos(y); center.lerp(t, clamp2(w.k, 0, 1)); }
  return w.a;
}
// mentre si mettono i cunei: da vicino, sul taglio. Restituisce centro, giro, altezza e distanza passando con calma da una vista all'altra
// obiettivo più lungo, per guardare lontano (mira delle prove)
function lens(z) { if (Math.abs(camera.zoom - z) > 1e-4) { camera.zoom = z; camera.updateProjectionMatrix(); } }
const nearC = { k: 0, vk: 0, v: null, y0: 0, p0: 0, z0: 1 };
function nearCam(dt, y, p, d, center) {
  const n = nearC, t = lav.view() || gara.view(), h = Math.min(dt, 0.05), wr = (a) => Math.atan2(Math.sin(a), Math.cos(a)); if (t && n.k < 0.02) { n.v = null; n.y0 = yaw; n.p0 = pitch; n.z0 = zoom; }
  n.vk += (((t ? 1 : 0) - n.k) * 14 - n.vk * 7.5) * h; n.k = clamp2(n.k + n.vk * h, 0, 1); if (!t && n.k < 0.003) { n.k = n.vk = 0; n.v = null; lens(1); return [y, p, d]; }
  if (t) { const o = n.v || (n.v = { ...t }), e = 1 - Math.exp(-dt * 4); o.c.lerp(t.c, e); o.yaw += wr(t.yaw - o.yaw) * e; o.pitch = t.pitch; o.dist += (t.dist - o.dist) * e; o.lens = (o.lens || 1) + ((t.lens || 1) - (o.lens || 1)) * e; } if (!n.v) return [y, p, d];
  const o = n.v, k = n.k * n.k * (3 - 2 * n.k); center.lerp(o.c, k); lens(1 + ((o.lens || 1) - 1) * k); return [y + wr(o.yaw + yaw - n.y0 - y) * k, p + (clamp2(o.pitch + pitch - n.p0, 0.05, 1.3) - p) * k, d + (o.dist * zoom / n.z0 - d) * k];
}
// col verricello: la telecamera segue chi cammina e poi sta alle sue spalle, con la pianta in fondo
const farC = { k: 0, vk: 0, p: new THREE.Vector3(), l: new THREE.Vector3(), jump: false };
function farCam(dt, center) {
  const n = farC, t = LOG.vertical ? lav.win.cam() : null, h = Math.min(dt, 0.05); if (t) { if (n.k < 0.02 || n.jump) { n.p.copy(t.p); n.l.copy(t.l); } else { const e = 1 - Math.exp(-dt * 3.4); n.p.lerp(t.p, e); n.l.lerp(t.l, e); } if (n.jump) { n.k = 1; n.vk = 0; } if (camWant) camSpot = { cp: n.p, look: n.l }; } else { if (camSpot && camSpot.cp === n.p) camSpot = null; if (n.jump) n.k = n.vk = 0; } n.jump = false;
  n.vk += (((t ? 1 : 0) - n.k) * 9 - n.vk * 6) * h; n.k = clamp2(n.k + n.vk * h, 0, 1); if (!t && n.k < 0.003) { n.k = n.vk = 0; return; } const k = n.k * n.k * (3 - 2 * n.k); camera.position.lerp(n.p, k); camera.lookAt(center.lerp(n.l, k));
}
let psiV = 0, giroZ = 0, camY = 0, last = performance.now(), ready = false, camFix = null, hudT = 9, slipT = 0, bodyStopT = 0;
let winT = 0;
function frame(now) { requestAnimationFrame(frame); winT = performance.now(); step(now); }
function step(now) {
  if (!ready || now <= last) return;
  if (aff.on) { const q = Math.min(0.1, (now - last) / 1e3); last = now; affFrame(q); return; }
  watchSpeed(now - last); fluid(now - last);
  const dt = Math.min(0.1, (now - last) / 1e3);
  last = now;
  if (sra) { sraFrame(dt, now); return; }
  if (leg) { legFrame(dt, now); return; }
  legChip(dt);
  // tastiera: W/S su e giù, A/D indietro e avanti, Q/E (o frecce su/giù) punta su e giù, Z/X (o frecce) lungo il tronco
  // mentre si cammina nel bosco i comandi non muovono la motosega
  // (nemmeno mentre la pianta cade e lui si allontana, o è a terra)
  const via = woodOn || !!uomo || !!flee && cade(), kx = via ? 0 : keyAxis('D', 'A'), ky = via ? 0 : keyAxis('W', 'S');
  const ta = via ? 0 : clamp2(keyAxis('Q', 'E') + Number(keys.has('ArrowUp')) - Number(keys.has('ArrowDown')), -1, 1);
  const tz = via ? 0 : clamp2(keyAxis('X', 'Z') + Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')), -1, 1);
  // oltre il mezzo giro l'angolo della barra riparte dall'altra parte
  if (LOG.vertical && Math.abs(rig.a - LOG.psi) > Math.PI + 0.02 && !rig.inLog()) {
    const w = 2 * Math.PI * Math.sign(rig.a - LOG.psi);
    rig.a -= w; rig.st -= w; aTarget -= w; if (rig.aTgt != null) rig.aTgt -= w;
  }
  const relA = rig.a - (LOG.psi || 0), aMid = rig.st || 0, aLo = aMid - ARC, aHi = aMid + ARC;
  if (ta) aTarget = clamp2(clamp2(aTarget + ta * dt * 0.9, relA - 0.08, relA + 0.08), aLo, aHi);
  if (tz) {
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    setDepth(zTarget + tz * dt * 0.3 * (right.z >= 0 ? 1 : -1));
  }
  aggTick(); agg.Z = aggPuo() ? aggFondo() : null;
  const F1 = fingerTick(dt, rig.inLog());
  // sta battendo il cuneo: appena si tocca un comando della motosega lascia l'accetta e la riprende
  if (tools.busy) {
    const J = tools.job, use = sticks.stickL.id != null || sticks.stickR.id != null || kx || ky || ta || tz || arm.on, set = [zTarget, psiTarget, incTarget].join();
    if (!use) J.free = true; if (J.set == null) J.set = set;
    if (J.kind !== 'zeppa' && (J.kind !== 'mano' || J.mode === 'sega') && (use && J.free || set !== J.set && !auto) && !(J.kind === 'stanga' && lav.tool === 'stanga')) { if (J.kind === 'stanga') camWant = false; else tools.cancel(); }
  }
  // chi taglia si è allontanato dalla pianta che cade: torna al ceppo quando si riprende un comando (non se lo si teneva già da prima)
  if (flee) {
    const use = sticks.stickL.id != null || sticks.stickR.id != null || kx || ky || ta || tz, set = [zTarget, psiTarget].join();
    if (!use) flee.free = true; if (flee.set == null) flee.set = set;
    if (use && flee.free || set !== flee.set) tornaCeppo();
  }
  const L = via ? NOSTICK : sticks.stickL, R = via ? NOSTICK : sticks.stickR, held2 = L.id != null || fingerHeld(), tilt = R.id == null ? finger.tilt
    // pianta: destra gira la punta a destra (come la si vede); in piano, girarla a destra vuol dire abbassare l'angolo
    : LOG.vertical ? curve(R.x) * turnSign() : curve(R.y);
  // giroscopio (se attivo): il telefono inclinato in avanti o indietro dà l'inclinazione voluta della barra; il
  // joystick destro e i tasti hanno la precedenza
  const gyroTilt = gyro.on && gyro.mode === 'punta' && gyro.valid && !tilt && !ta, inWood = rig.inLog();
  gyroInc(dt, inWood && rig.deep());
  wedgeTick(dt, tilt || finger.pry);
  // lasciato il joystick la punta si ferma dove la porta la sua inerzia, senza tornare indietro
  if (tiltWas && !ta && !tilt && !gyroTilt) aTarget = clamp2(relA + (inWood || rig.touch ? 0 : rig.q[2] * Math.abs(rig.q[2]) / 52), aLo, aHi);
  tiltWas = !!(ta || tilt);
  // ultimi centimetri del secondo taglio della tacca: la barra si mette parallela al fondo del primo (prima, se è più storta)
  if (agg.Z && agg.Z.m < 0.03 + agg.Z.l * Math.abs(Math.sin(agg.Z.par - rig.a)) && !tilt && !ta) {
    // (un po' oltre, finché non è parallela: a mezzo grado le mani da sole non farebbero abbastanza leva). Se resta un filo di legno si va giù di altri 3 mm al massimo
    const Z = agg.Z, e = Z.par - rig.a; aTarget += clamp2(Z.par + clamp2(2.5 * e, -0.06, 0.06) - (LOG.psi || 0) - aTarget, -0.5 * dt, 0.5 * dt);
    if (rig.touch && rig.v > 5 && Z.m < 0.001 && Math.max(Z.a, Z.b) < 0.006) agg.fine = Math.min(0.003, agg.fine + 0.002 * dt);
  }
  // joystick sinistro: in coordinate del piano di taglio (x avanti o indietro come appare sullo schermo, y su)
  // la curva di risposta vale sulla corsa (distanza dal centro), la direzione resta quella del dito
  const mL = Math.hypot(L.x, L.y), cL = mL > 1e-6 ? curveL(mL) / mL : 0;
  let jx, jy;
  if (LOG.vertical) {
    const X = clamp2(kx + L.x * cL, -1, 1), Y = clamp2(ky + L.y * cL, -1, 1), q = screenQuarter(!held2 && !kx && !ky && R.id == null);
    [jx, jy] = [[Y, -X], [X, Y], [-Y, X], [-X, -Y]][q]; jy *= segno(rig.phi);
  } else { jx = clamp2(kx + L.x * cL * screenX(), -1, 1); jy = clamp2(ky + L.y * cL, -1, 1); }
  // Barra nel legno e joystick verso il motore (entro ~40° da come si vede la barra, o secondo i quarti di giro): chi taglia
  // vuole uscire. Si tira dritto lungo la barra: la parte di traverso la premeva contro la parete del taglio e la frenava
  {
    const X = kx + L.x, Y = ky + L.y, m = Math.min(1, Math.hypot(X, Y)), b = barOnScreen(), jm = Math.hypot(jx, jy);
    const back = m > 0.1 && (-(X * b[0] + Y * b[1]) / Math.hypot(X, Y) > 0.77 || (jm > 0 && -jx / jm > 0.85));
    pulling = back && (inWood || pulling);
    if (pulling) { jx = -curveOut(m); jy = 0; } // jx è già lungo la barra
    if (F1) {
      // dal piano della barra agli assi delle mani: jx lungo la barra, jy di lato (o in su, sul tronco coricato)
      const s0 = (LOG.psi || 0) + rig.st, ca = Math.cos(rig.a), sa = Math.sin(rig.a), D = Math.cos(rig.a - s0) || 1, k = F1.m ** 1.3, X1 = F1.x * k, Y1 = F1.y * k;
      jx = (X1 * Math.cos(s0) + Y1 * Math.sin(s0)) / D; jy = (ca * Y1 - sa * X1) / D;
      pulling = F1.m > 0.1 && inWood && -(F1.x * Math.cos(rig.a + SAW.axis) + F1.y * Math.sin(rig.a + SAW.axis)) > 0.77;
      if (pulling) { jx = -curveOut(F1.m); jy = 0; }
    } else if (agg.Z && !pulling && (jx || jy)) {
      const s0 = (LOG.psi || 0) + rig.st, ca = Math.cos(rig.a), sa = Math.sin(rig.a), D = Math.cos(rig.a - s0) || 1, X0 = jx * ca - jy * Math.sin(s0), Y0 = jx * sa + jy * Math.cos(s0), [X1, Y1] = aggFrena(X0, Y0, agg.Z.m > 0.0004 ? 9 : 0) || [X0, Y0]; jx = (X1 * Math.cos(s0) + Y1 * Math.sin(s0)) / D; jy = (ca * Y1 - sa * X1) / D;
    }
  }
  // joystick destro: in aria la punta gira fino a ~50°/s; nel legno la corsa del joystick è la leva (fino a 30 N m)
  if (tilt) {
    if (rig.touch || rig.contactBody || inWood) aTarget = clamp2(relA + tilt * 0.15, aLo, aHi);
    else aTarget = clamp2(clamp2(aTarget + tilt * dt * TURN_AIR, relA - 0.05, relA + 0.05), aLo, aHi);
  } else if (gyroTilt) {
    // in avanti la punta scende, indietro sale. In aria la barra segue l'angolo; nel legno la differenza fra telefono
    // e barra è la leva (fino a 30 N m)
    aTarget = clamp2(-gyro.fwd, aLo, aHi);
  }
  // pianta: chi taglia si sposta attorno al fusto (cursore LATO) solo con la barra fuori dal legno; la motosega gira
  // con lui attorno all'asse
  if (Math.abs(psiTarget - LOG.psi) <= 1e-4) psiV = 0;
  {
    // In ginocchio non si cammina: per un giro di più di una dozzina di gradi chi taglia si alza con la motosega (asse della barra a 62 cm), cammina e
    // la riabbassa mentre arriva. Con un dito o un joystick sulla motosega resta all'altezza scelta. giroZ: quanto l'ha alzata (m)
    const g = LOG.vertical && oper.on && oper.live ? Math.abs(Math.atan2(Math.sin(psiTarget - LOG.psi), Math.cos(psiTarget - LOG.psi))) : 0, free = finger.id == null && !finger.lift && sticks.stickL.id == null && sticks.stickR.id == null && !kx && !ky && !arm.on && !rig.inLog() && !tools.busy && !flee;
    giroZ += clamp2((free ? clamp2((g - 0.2) / 0.3, 0, 1) : 0) * Math.max(0, 0.62 - axisHeight()) - giroZ, -0.7 * dt, 0.7 * dt);
  }
  if (LOG.vertical && Math.abs(psiTarget - LOG.psi) > 1e-4) {
    if (rig.inLog()) {
      psiTarget = LOG.psi;
      $('#psi').value = Math.round(LOG.psi * 180 / Math.PI);
      $('#sideLbl').textContent = $('#psi').value + '\u00B0';
      status('Togli la barra dal fusto per spostarti attorno');
      hintHold = 2.5;
    } else if (gara.mir && aPiedi()) {
      /* finché si prende la mira resta dov'è: ci va quando ha finito */
    } else if (!trav && aPiedi() && Math.abs(wrapA(psiTarget - LOG.psi)) > GIRO_PIEDI && passaP({ psi: psiTarget, f: fianco, inc: incTarget, giro: true }, auto ? 'auto' : null, step3)) {
      /* ci va a piedi */
    } else {
      // chi taglia gira attorno al fusto camminando: il bacino va al massimo a 1,2 m/s, a 0,55 finché è ancora basso
      const vG = (0.55 + 0.65 * clamp2((oper.p[2] - 0.42) / 0.28, 0, 1)) / Math.max(0.9, Math.hypot(oper.p[0], oper.p[1]));
      const all = Math.atan2(Math.sin(psiTarget - LOG.psi), Math.cos(psiTarget - LOG.psi)), A = Math.abs(all); psiV = oper.on ? psiV + clamp2(Math.sign(all) * Math.min(1.05, vG, 9 * A, Math.sqrt(5.6 * A)) - psiV, -3.5 * dt, 3.5 * dt) : 0;
      const far = oper.on && A > 3e-3 && Math.abs(psiV * dt) < A, d = far ? psiV * dt : all, c = Math.cos(d), sn = Math.sin(d), x0 = rig.x;
      rig.x = x0 * c - rig.y * sn; rig.y = x0 * sn + rig.y * c; rig.a += d;
      if (rig.A) rig.A = [rig.A[0] * c - rig.A[1] * sn, rig.A[0] * sn + rig.A[1] * c];
      if (rig.aTgt != null) rig.aTgt += d;
      if (far) LOG.psi += d;
      else { if (rig.aTgt != null && d !== psiTarget - LOG.psi) rig.a += psiTarget - LOG.psi - d; LOG.psi = psiTarget; }
    }
  }
  // l'inclinazione voluta è rispetto a chi taglia; la fisica la vuole nel sistema del tronco
  const u = { jx, jy, aT: aTarget + (LOG.psi || 0), zT: LOG.vertical ? axisHeight() + giroZ : zTarget, phi: phiDi(incTarget), th: throttle, soft: true, wMax: inWood && (tilt || ta) ? TURN * Math.tanh(1.5 * Math.abs(tilt || ta)) / Math.tanh(1.5) : 0 };
  if (!auto && !autoLift && !arm.on) {
    u.live = kx || ky ? 0.75 : F1 ? 0 : curveAir(Math.min(1, mL));
    u.wT = rig.touch || rig.contactBody || inWood ? 0 : aTarget >= aHi && tilt > 0 || aTarget <= aLo && tilt < 0 ? 0 : (tilt || ta) * TURN_AIR;
  }
  // Taglio appena finito col joystick ancora giù: chi taglia si aspetta il vuoto e trattiene la motosega, non la lascia
  // piombare a terra. Si riprende a scendere rilasciando il joystick
  if (F1 && F1.trk && !auto && !arm.on) u.trk = F1.trk;
  u.bra = bracci();
  {
    // joystick: la velocità chiesta; da sola (si posa, taglio automatico): quella che ha
    const s0 = (LOG.psi || 0) + rig.st, m = u.trk || u.live == null ? 0 : u.live, ca = Math.cos(rig.a), sa = Math.sin(rig.a), pv = u.trk && finger.pv, q = rig.q || [0, 0];
    vuole[0] = pv ? pv[0] : m ? m * (u.jx * ca - u.jy * Math.sin(s0)) / Math.max(1e-6, Math.hypot(u.jx, u.jy)) : q[0]; vuole[1] = pv ? pv[1] : m ? m * (u.jx * sa + u.jy * Math.cos(s0)) / Math.max(1e-6, Math.hypot(u.jx, u.jy)) : q[1];
  }
  u.bore = !auto && !autoLift && !arm.on;
  if (LOG.vertical && !auto && !arm.on && Math.hypot(rig.x, rig.y) > rad + 1.2) {
    // col joystick lo stesso limite: verso l'esterno non va oltre
    const c = Math.cos(rig.a), q = Math.sin(rig.a), vx = u.jx * c - u.jy * q, vy = u.jx * q + u.jy * c, d = Math.hypot(rig.x, rig.y), o = Math.max(0, (vx * rig.x + vy * rig.y) / d), wx = vx - o * rig.x / d, wy = vy - o * rig.y / d;
    u.jx = wx * c + wy * q; u.jy = -wx * q + wy * c;
  }
  if (oper.on && !LOG.vertical && (rig.y + cy > armTop(rig.a) && u.jy > 0 || !pz && !crollo && rig.y + cy < ARMS[0] && u.jy < 0)) u.jy = 0;
  if (caught && (!held2 && !ky || u.jy > -0.1)) caught = false;
  if (caught && !LOG.vertical) { u.live *= 0.3; if (rig.y < -rig.r - 0.12) { u.jy = 0; u.jx = 0; u.live = 0; } }
  // gas: in aria il motore sta al minimo, come nel video ("$1,600 Chainsaw": tolta dal legno scende subito a ~2.800 giri). Si apre
  // premendo contro il legno o arrivandoci deciso (oltre 0,25 m/s, negli ultimi 7 cm); piano la si appoggia a catena ferma
  // e si vede dove taglierà. Di punta, o girando la barra verso il legno, è già a pieni giri a 5 cm: la punta non si appoggia a catena ferma. Una volta aperto resta
  // al massimo finché un dito (o TIENI) tiene la motosega e la barra tocca il legno, in qualunque direzione la si muova; fuori dal legno
  // si chiude dopo 0,4 s. Prima si chiudeva appena il dito smetteva di premere: girando piano la punta o entrando di punta il gas andava e veniva
  if ((fingerHeld() || finger.lift) && F1) {
    const onWood = rig.touch || rig.contactBody || rig.deep(), gap = woodGap(), press = onWood && finger.block > 9 && pushIn(), v = (finger.gap - gap) / dt;
    const arrive = !onWood && (!rig.slot && !finger.lift && gap < 0.07 && v > 0.25 || gap < 0.05 && v > 0.015 && v < 9 && (tipFirst() || (finger.lift || finger.tip) && turnsIn(v)));
    finger.gap = gap;
    finger.gas = press || arrive || limbNear() || (onWood && finger.gas > 0) ? 0.4 : Math.max(0, finger.gas - dt);
  } else if (F1 && pz && Math.abs(zTarget - rig.z) > 0.002 && limbNear()) finger.gas = 0.4; // col cursore lungo il fusto: i rami che incontra li taglia
  else finger.gas = finger.on && F1 && pz ? Math.max(0, finger.gas - dt) : 0;
  // lo stesso coi joystick: con la catena già in moto nel legno il destro da solo tiene il gas (prima, lasciato il sinistro per girare la punta, si chiudeva)
  const keepR = R.id != null && throttle > 0.3 && (rig.touch || rig.contactBody || rig.deep());
  // tasto GAS: apre e basta, senza spingere
  const tasto = (gasB.id != null || arm.on && arm.gas && rig.brakeM) && acceso && !avv.on && !tools.busy && !freno.fa && !(rig.brake && !rig.brakeM) && !flee; u.tasto = tasto && rig.brakeM;
  { const b = $('#gasB'), k = !acceso && !avv.on; if (b.dataset.k !== '' + k) { b.dataset.k = k; b.classList.toggle('spento', k); } }
  const holding = tasto || !tools.busy && !freno.fa && !rig.brakeM && ((held2 && (!fingerHeld() || finger.gas > 0)) || (!fingerHeld() && finger.gas > 0) || keepR || kx || ky || ta || auto || (autoLift || finitoAuto && finito != null) && (finito == null || finito < 0.6));
  if (finito != null && (finito += dt) > 0.6 && !autoLift) finito = null;
  if ((holding || (arm.on && arm.gas)) && !pz && document.querySelector('#drawer.open,.chip.open,#sensp:not([hidden])')) closePanels();
  throttle += clamp2((holding || (arm.on && arm.gas && !freno.fa && !rig.brakeM) ? 1 : 0) - throttle, -dt * 8, dt * 8);
  u.th = throttle; sforzoT = rig.bog && throttle > 0.8 ? sforzoT + dt : 0;
  // Chi taglia dosa la spinta a orecchio, perché il motore resti ai giri giusti (rig.ear): col taglio automatico, col dito e coi joystick.
  // Tirando fuori la barra no: lì serve la forza
  if (!pulling || auto) { u.orec = auto || autoLift ? SAW.nAuto : SAW.nMan; u.dosa = !auto && !autoLift; }
  if (arm.on) armTick(dt, u);
  // taglio della pianta spingendo solo di lato: la catena tira i ramponi contro il fusto e il taglio si fermerebbe lì;
  // chi taglia trattiene la motosega senza pensarci. Per far leva sui ramponi basta spingere anche in avanti
  // E se il corpo della motosega è di fianco al fusto (barra tutta di là), prima la tira indietro da sola
  if (LOG.vertical && !auto && !F1 && Math.abs(jx) < 0.35) clearBody(rig, u);
  // tronco coricato: premendo dritto in giù col corpo appoggiato alla corteccia, chi taglia arretra seguendo la curva del
  // tronco; senza, i ramponi restavano appesi e la barra scendeva pianissimo
  if (!LOG.vertical && !auto && !arm.on && !F1 && rig.bodyT > 0 && jy < -0.1 && Math.abs(jx) < 0.12) { u.jx = -0.5 * Math.abs(jy); u.tira = !passante(); }
  // chi taglia se ne va e si porta via la motosega: anche quella della fisica esce dal taglio, dritta lungo la barra
  if (LOG.vertical && flee && flee.t > RIT.react && !(flee.free && held2) && (rig.inLog() || rig.touch)) { Object.assign(u, { jx: -1, jy: 0, th: 0, live: 0, wT: 0 }); u.trk = null; }
  if (trav) { travU(dt, u); capo = null; } else if (LOG.vertical) { if (!auto) fiancoTick(); if (capovolgi()) u.phi = rig.phi; if (capo) { Object.assign(u, { jx: 0, jy: 0, live: 0, wT: 0, aT: rig.a, zT: rig.z, phi: rig.phi }); u.trk = null; } }
  if (window.__u) Object.assign(u, window.__u); // solo per le prove automatiche
  if (auto && (kx || ky || ta || held2 || tilt)) stop();
  // taglio automatico: barra dritta e giù appena la catena è a pieni giri. Come fa chi taglia di mestiere, la spinta
  // si regola a orecchio: cresce finché il motore scende a ~10.800 giri (vicino alla massima potenza) e cala se scende
  // di più (al massimo ~100 N). A taglio finito la motosega torna su sopra il tronco
  if (autoLift) {
    if (kx || ky || held2) autoLift = false;
    // il pezzo si sta ancora piegando: la barra resta in fondo al taglio finché cedono le ultime fibre
    else if (pieces.some((p) => p.body.hinge)) Object.assign(u, { jx: 0, jy: 0, aT: 0 });
    else if (!LOG.vertical && (rig.y < rig.r + 0.05 || rig.inLog())) Object.assign(u, { jy: 1, aT: 0 });
    else autoLift = false;
  }
  if (auto && LOG.vertical) treeAuto(dt, u);
  else if (auto) {
    aTarget = 0;
    // legno compresso in alto: prima che il taglio si chiuda sulla barra ci va un cuneo, poi si finisce
    const sl = rig.slot; if (sl && !sl.sep && !sl.wedge && !tools.busy && rig.moment > 0 && sl.p > 0.45 && rig.deep() && rig.r - (rig.y + SAW.barH) > 0.055) wedgeLog(sl);
    autoPush = aOrecchio();
    // barra appena più lunga del tronco: chi taglia tiene i ramponi contro la corteccia, così la punta esce dall'altra parte
    const reach = rig.x + SAW.noseX + SAW.noseR - logReach(rig.z, rig.y), inW = rig.contact || rig.deep(); let jx = inW ? clamp2((0.012 - reach) * 12, 0, 0.3) : 0;
    if (!jx && inW && rig.bodyT > 0) jx = -0.4 * autoPush; // il corpo tocca il tronco: arretra seguendone la curva
    // fusto a terra: il corpo della motosega arriva al terreno prima che la barra sia in fondo. Come nella realtà la si sfila fin quasi
    // alla punta e si finisce abbassando quella
    if (!inW) autoTip = 0; else if (rig.low && sl && sl.p > 0.5) { if (!autoTip) { doneMsg = 'Il corpo tocca terra: arretro e finisco con la punta'; status(doneMsg); hintHold = 2.5; } autoTip = Math.min(1, autoTip + dt * 1.5); } else if (autoTip) autoTip = Math.min(1, autoTip + dt * 1.5);
    if (autoTip) jx = clamp2((logReach(rig.z, 9) + 0.03 - SAW.noseX - SAW.noseR - rig.x) * 5, -0.5, 0.3);
    // Tronco più grosso della barra: scende col corpo macchina che segue la corteccia a un dito, finché da questa parte non c'è altro da tagliare; poi
    // passa di là e ricomincia dall'alto. In cima, dove il tronco è stretto, basta che la punta esca dall'altra parte
    const grosso = !passante(); if (grosso) {
      const L0 = SAW.noseX + SAW.noseR, w = Math.sqrt(Math.max(0, rig.r * rig.r - Math.min(rig.y, rig.r) ** 2)), giu = autoTip * (rig.low || autoTip > 0.5 ? 1 : 0), X = giu ? 0.4 * rig.r - L0 : Math.min(finoA(rig.y) - 0.01, w + 0.03 - L0);
      jx = Math.abs(rig.y - rig.r) < 0.06 || inW || rig.y < rig.r ? clamp2((X - rig.x) * 30, -1, 0.3) : 0; if (rig.bodyT > 0) jx = Math.min(jx, -0.5); u.tira = rig.bodyT > 0;
      if ((autoLT += dt) > 0.25) { autoLT = 0; autoM = manca(); }
      // finito da questa parte: resta solo quello che la barra in piano non prende. A terra, la striscia in fondo la prende la punta abbassata
      const M = autoM, altro = M && M.la + M.qui - M.piano > 2e-4, fatto = M && sl && sl.p > 0.12 && (M.piano < 3e-4 && altro || autoTip >= 1 && autoFermo > (rig.contact ? 1.1 : 0.6) || rig.y + SAW.barH < -rig.r - 0.004);
      // con la punta abbassata il taglio non va più avanti, anche se la catena striscia ancora sul legno o raspa per terra
      if (autoTip < 1 || !sl || sl.p > autoP + 5e-4) { autoFermo = 0; autoP = sl ? sl.p : 0; } else autoFermo += dt;
      if (fatto && !tools.busy && !sl.leva) { if (sl.p > 0.972 && (autoVolte || !altro) && spezzaFondo(sl)) autoFermo = 0; else if (autoVolte > 1) { doneMsg = 'Resta un po\u2019 di legno in mezzo: finiscilo con la punta'; status(doneMsg); hintHold = 5; stop(); } else { autoVolte++; autoTip = 0; autoM = null; passa(null, 'auto'); if (!trav) stop(); } }
    } else autoM = null;
    const terra = grosso && autoTip && !autoVolte && rig.soil; // da questa parte la catena non scende nella terra: il fondo lo finisce dall'altra
    Object.assign(u, { aT: (LOG.psi || 0) - (grosso ? 0.2 : 0.1) * autoTip, jx, jy: Math.abs(rig.z - zTarget) > 0.004 && !rig.inLog() ? 0 : terra ? 0.1 : rig.v > 0.85 * SAW.vMax || rig.contact ? -autoPush : 0, soft: false });
  }
  if (tools.job && tools.job.kind === 'zeppa') { Object.assign(u, { jx: 0, jy: 0, th: 0, live: 0, wT: 0 }); u.trk = null; } // ha le mani occupate: la barra resta nel taglio
  // Ultimi centimetri di un pezzo che sporge: chi taglia alleggerisce, col taglio automatico e a mano. La corda si stringe e la barra
  // correrebbe: così invece si vede il taglio che si apre
  { const sl = rig.slot, lg = !LOG.vertical && sl && !sl.sep && sl.lig; if (lg && lg.A > 0 && rig.moment < 0 && rig.contact) { const k = 0.36 + 0.64 * clamp2((lg.top - lg.bot - 0.012) / 0.045, 0, 1); u.jx *= k; u.jy *= k; } }
  held = u.jy < -0.03;
  const count = rig.cuts.length;
  let broke = false, kx0 = rig.x, ky0 = rig.y;
  // passi tutti uguali (circa 1/240 s): con un avanzo di pochi microsecondi in fondo all'immagine l'attrito sulla corteccia
  // fermava la motosega di colpo
  const nS = Math.max(1, Math.ceil(dt * 240 - 0.05)), hS = dt / nS;
  for (let iS = 0; iS < nS; iS++) {
    // di punta le mani correggono di continuo: comandi ricalcolati a ogni passo, non a ogni immagine
    if (iS && auto && (step3 === 'punta' || step3 === 'punta2') && !rig.brake) treeAuto(hS, u);
    if (u.trk) u.trk.s = (iS + 1) / nS;
    rig.tick(hS, u);
    if (rig.breakNow) broke = true;
    // la motosega in aria è veloce: gli ostacoli si controllano ogni 2 cm, non solo a fine immagine
    if ((LOG.vertical || pz || crollo) && Math.hypot(rig.x - kx0, rig.y - ky0) > 0.02) { keepOut(); kx0 = rig.x; ky0 = rig.y; }
    u.release = false;
  }
  if (LOG.vertical || pz || crollo) keepOut();
  // da leggere a schermo: solo quanto si preme nel taglio, non quanto si trattiene
  if (u.FL != null) rig.push = u.FL * rig.ear;
  phase += rig.v * dt;
  elapsed = rig.time;
  if (broke) {
    caught = !fingerHeld();
    fingerCatch(0.6); finito = 0; finitoAuto = auto;
    if (pz) pz.cutLen = pzLen(rig.slot.z);
    if (auto && LOG.scene !== 'terra') autoLift = true;
    stop();
    let msg = 'Taglio completato in ' + decimal(elapsed) + ' s';
    if (rig.torn > 0.05) msg += ' \u00B7 ultimi ' + decimal(rig.torn) + ' mm piegati e strappati';
    doneMsg = msg;
    status(msg);
    rig.time = 0;
    fall = 0;
    // sul cavalletto: caduto il pezzo, il tronco si fa scorrere in avanti (vedi slideLog). La pianta in piedi per ora
    // la pianta non è un pezzo che cade da solo: ci pensa la fisica della caduta (fall.js)
    if (LOG.vertical) {
      const sl = rig.slot;
      // un taglio inclinato che finisce sotto terra non stacca la pianta
      if (sl && (!sl.tilted || lowest(sl) > LOG.start + 0.03) && (!tree || tree.phase !== 'fermo') && !(tree && tree.felled)) {
        if (!tree || (tree.phase === 'su' && !notchOf())) dropTree(sl, 'tacca');
        else if (tree.phase === 'su') dropTree(sl, 'cerniera');
      }
    }
    else if (pz) {
      pzSettle(rig.slot);
      doneMsg = 'Pezzo n. ' + pz.count + ' staccato: ' + Math.round(pz.len * 100) + ' cm, diametro ' + Math.round(200 * rig.slot.rs || 200 * rig.r) + ' cm in ' + decimal(elapsed) + ' s'; status(doneMsg); hintHold = 3;
    }
    else if (settleSegments() && LOG.scene === 'cavalletto') slidePending = { t: 1.2, cut0: openCut(), wait: 0 };
    buildLog();
    showDepth();
  } else if (count !== rig.cuts.length || rig.cuts.some((c) => c.due && !c.dueOk && (c.dueOk = true))) buildLog();
  updateKerfs(dt);
  if (LOG.vertical) { notchTick(dt); treeTick(dt); if (stumps.length) stumpTick(dt); } lav.tick(dt); gara.tick(dt); for (let i = lav.win.rush(); i > 1; i--) { treeTick(dt); lav.win.tick(dt); } if (LOG.vertical) { if (bosco) { bosco.tick(Math.min(dt, 0.05), chiPassa()); scoutTick(); } }
  if (pz) { pzTick(dt); bosco.tick(Math.min(dt, 0.05), chiPassa()); }
  stepSlide(dt); frenoTick(dt);
  // taglio automatico: se di punta parte lo stesso un contraccolpo, si sblocca il freno, si esce e si rientra
  const riprova = rig.brake && !rig.brakeM && auto && (step3 === 'punta' || step3 === 'punta2') && autoRetry < 3;
  if (riprova && brakeT > 0.5 && Math.abs(rig.kd) < 0.03 && !freno.fa) freno.togli(() => {
    rig.brake = false; rig.kmax = 0; rig.kicked = false; brakeT = 0; if (!auto) return; autoRetry++; step3 = step3 === 'punta' ? 'arretra' : 'altro';
    doneMsg = 'Contraccolpo entrando di punta: sblocco il freno, esco e rientro con la parte bassa del puntale'; status(doneMsg); hintHold = 3;
  });
  if (rig.brake && !riprova || rig.stuck && !tools.busy) auto = false;
  // Contraccolpo passato: chi taglia riprende la motosega, tira indietro la protezione e la catena può ripartire. Prima il freno
  // restava inserito finché non si toccava il tasto e sembrava che la motosega non ripartisse più
  if (rig.brake) { brakeT += dt; if (!rig.brakeM && !riprova && brakeT > 0.7 && Math.abs(rig.kd) < 0.03 && !freno.fa) freno.togli(freeBrake); } else brakeT = 0;
  if (cut.textContent !== label()) { cut.textContent = label(); cut.classList.toggle('active', auto); }
  cut.hidden = gara.on && !auto && label() === 'Taglio auto';
  cut.classList.toggle('sec', avv.on && avv.ph !== 'via');
  if (arm.on) cut.classList.toggle('need', label() !== 'Taglio auto');
  const slot = rig.slot;
  slipT = throttle > 0.3 && rig.touch && rig.v < 1 ? slipT + dt : 0;
  stallT = held && rig.touch && rig.contactBody && rig.q && Math.abs(rig.q[1]) < 0.005 ? stallT + dt : 0;
  // dito: il corpo della motosega è arrivato contro il legno prima della barra
  bodyStopT = F1 && finger.id != null && rig.contactBody && !rig.touch && finger.block > 14 ? bodyStopT + dt : 0;
  if (avv.on) viewSay = null; // parla lui
  else if (trav && trav.dice) { viewSay = null; status(trav.dice); }
  else if (viewSay) { status(viewSay[0]); if ((viewSay[1] -= dt) <= 0) viewSay = null; }
  else if (!acceso && !woodOn && !tools.busy && !lav.open && (throttle > 0.15 || fingerHeld() && rig.touch)) status('Motore spento: tocca Accendi e tira il cordino');
  else if (!acceso && !woodOn && !tools.busy && !lav.open) { if (hintHold > 0) hintHold -= dt; else status('Motore spento: tocca Accendi per metterla in moto'); }
  else if (freno.gesto === 'togli' && freno.on && rig.brakeM) status('Riprende il paramano con le dita e lo tira verso il manico');
  else if (freno.gesto === 'metti' && !freno.on) status('Mette il freno: il polso spinge in avanti il paramano');
  else if (rig.brakeM && (gasB.id != null || arm.on && arm.gas) && acceso) status('Gas col freno inserito: catena ferma, la frizione slitta. Non insistere')
  else if (rig.brakeM && !tools.busy && !lav.open) status(held2 || tilt ? 'Freno inserito: la catena \u00E8 bloccata. Tocca ' + (arm.on ? 'Sblocca freno' : 'FRENO per toglierlo') : 'Freno della catena inserito \u00B7 tocca ' + (arm.on ? 'Sblocca freno' : 'FRENO per toglierlo'));
  else if (rig.brake && !rig.brakeM) status('Contraccolpo: la punta \u00E8 scattata in su di ' + Math.round(rig.kmax * 180 / Math.PI) + '\u00B0 \u00B7 Freno della catena inserito: lo tolgo e riparti', true);
  else if (tools.busy) status(toolHint());
  else if (lav.open) status(lav.hint());
  else if (tree && tree.phase === 'su' && tree.help > 0 && rig.inLog()) status('Pianta sollevata: tira fuori la motosega, joystick sinistro ' + outWord());
  else if (alarmT > 0 && !rig.stuck) { alarmT -= dt; status(alarm); }
  else if (rig.stuck && LOG.vertical) status('Barra pizzicata: la pianta pende indietro e si \u00E8 seduta sul taglio con ' + Math.round(rig.pinchN) + ' N \u00B7 ' + (canWedge() ? 'Batti il cuneo dietro la barra' : 'Non c\u2019\u00E8 posto per il cuneo: spingi la pianta e togli la barra'), true);
  else if (rig.stuck) status('Barra pizzicata: il legno stringe la catena con ' + Math.round(rig.pinchN) + ' N \u00B7 Metti un cuneo nel taglio e la barra si libera', true);
  else if (crollo && slot && slot.sep && crollo.fermo && rig.inLog() && !fingerHeld()) status('Le due parti sono sedute a terra: in alto il taglio è chiuso, sfila la barra all\u2019indietro');
  else if ((fondoResto(dt), latoDice = mancaDice(dt)) && !rig.brake) status(latoDice);
  else if (rig.zBlocked && !(finger.on && !fingerHeld() && finger.park > 0)) status(LOG.vertical ? 'Togli la barra dal legno per cambiare altezza o inclinazione' : 'Togli la barra dal tronco per spostarti lungo il tronco');
  else if (gasB.id != null && acceso && !rig.touch && !rig.contactBody && !rig.deep()) status('Gas a vuoto \u00B7 lascia il tasto e torna al minimo');
  else if (rig.nearSupport && rig.touch) status('Qui sotto c\u2019\u00E8 l\u2019appoggio: spostati lungo il tronco per tagliare');
  else if (!flee && rig.touch && rig.v < 1 && !rig.brake && !auto && (pulling || throttle < 0.3 && rig.slot && rig.slot.cutIn > 0 && rig.inLog())) status('Barra nel taglio, catena ferma \u00B7 Per uscire joystick sinistro ' + outWord());
  else if (!flee && rig.touch && rig.v < 1 && !rig.brake && throttle < 0.3) status('Catena ferma: dai gas prima di appoggiare la barra' + (arm.on ? '' : ' (joystick sinistro o tasto GAS)'));
  else if (bodyStopT > 0.5) status('Il corpo della motosega poggia sul ' + (LOG.vertical ? 'fusto' : 'tronco') + ': tirala un po\u2019 indietro, poi premi');
  else if (slipT > 0.4 && (rig.slip || (rig.touch && rig.v < 1))) status('Catena ferma: la frizione slitta \u00B7 Spingi meno');
  else if ((tilt < 0 || (gyroTilt && aTarget < relA - 0.03)) && rig.touch && !rig.contactBody && !rig.bog && !(finger.on && Math.abs(rig.q[2]) > 0.015)) status('Per fare leva appoggia i ramponi al tronco: joystick sinistro in avanti');
  else if (rig.bore && rig.bore.t > 0.25) status('Taglio di punta: spingi solo in avanti, altezza e angolo li tengo io' + (rig.bore.s > 0.02 ? ' \u00B7 dentro ' + Math.round(rig.bore.s * 100) + ' cm' : ''));
  else if (rig.nose && rig.push > 45 && !rig.contactBody && !(auto && step3 === 'verso')) status('Il quarto superiore del puntale morde con ' + Math.round(rig.push / 5) * 5 + ' N: rischio di contraccolpo \u00B7 Di punta spingi poco (sotto i 40 N); meglio entrare con la parte bassa del puntale, punta un po\u2019 in su');
  else if (stallT > 0.8 && rig.bodyX != null && rig.bodyX > -0.035) status('I ramponi poggiano sul tronco e reggono la spinta: ' + (LOG.vertical ? 'per proseguire fai leva (joystick destro) o spingi solo di lato' : 'per scendere fai leva (joystick destro in gi\u00F9) o smetti di spingere in avanti'));
  else if (stallT > 0.8) status('Il corpo della motosega poggia sul tronco: tirala indietro per scendere');
  else if (sforzoT > 0.6) status('Motore sotto sforzo (' + Math.round(rig.ne / 100) * 100 + ' giri/min) \u00B7 Spingi meno');
  else if (LOG.vertical && rig.contact && rig.kd <= 0.03) status(treeHint());
  else if (rig.contact && nodoIn && rig.kd <= 0.03) status('Nodo: qui il legno \u00E8 pi\u00F9 duro e la catena rallenta \u00B7 spinta ' + Math.round(rig.push / 5) * 5 + ' N');
  else if (rig.contact) status(rig.kd > 0.03 ? 'Il puntale tende a salire: tieni salda la motosega' : 'Taglio in corso \u00B7 spinta ' + Math.round(rig.push / 5) * 5 + ' N');
  else if (woodOn) status('Joystick: cammina \u00B7 trascina l\u2019immagine: guardati attorno \u00B7 avvicinati a una pianta, o tocca la sua etichetta');
  else if (treeStop() && (hintHold = Math.max(0, hintHold - dt)) <= 0) status(treeStop());
  else if (doneMsg && slot && slot.sep) status(doneMsg);
  else if (hintHold > 0) hintHold -= dt;
  else if (LOG.vertical && nextHint()) status(nextHint());
  else status(LOG.vertical ? 'Joystick sinistro: su avanti, gi\u00F9 indietro, destra e sinistra di lato \u00B7 destro: gira la punta \u00B7 LATO: passi dall\u2019altra parte \u00B7 trascina l\u2019immagine: visuale' : 'Joystick sinistro: muovi e dai gas \u00B7 destro: inclina \u00B7 trascina l\u2019immagine: visuale');
  hintTick(dt, rig.contact || rig.touch || (hintHold <= 0 && !!treeStop()));
  hudT += dt;
  if (hudT > 0.1) {
  hudT = 0; if (!trav && (latoT = (latoT + 1) % 6) === 0) { if (LOG.vertical) latoPUi(); else latoUi(); }
  $('#degrees').textContent = (Math.sin(relA) > 0.004 ? '+' : '') + Math.round(Math.atan2(Math.sin(relA), Math.cos(relA)) * 180 / Math.PI) + '\u00B0';
  $('#load').style.color = rig.zBlocked ? '#ff785a' : '#ffb453';
  $('#rate').textContent = decimal(rig.v);
  $('#time').textContent = decimal(elapsed);
  $('#depth').textContent = Math.round(rig.ne / 100) * 100 + ' giri';
  const pc = slot ? slot.p : 0;
  $('#bar').value = pc;
  $('#pct').textContent = Math.floor(pc * 100) + '%';
  if (denti) { const f = filoPc(), e = $('#filoN'); if (e.dataset.v !== '' + f) { e.dataset.v = f; e.textContent = f; e.style.color = f > 84 ? '' : f > 60 ? '#ffb453' : '#ff785a'; } }
  }
  crolloTick(dt);
  fall += dt;
  if (pieces.length) {
    const env = world();
    for (const pc2 of pieces) {
      const b = pc2.body;
      if (b.asleep) continue;
      for (let rem = dt; rem > 1e-9; rem -= 1 / 240) b.step(Math.min(rem, 1 / 240), env);
      if (b.snapped) { b.snapped = false; crack(0.6, 700); haptics.aBody = 20; }
      // mentre si piega le fibre scricchiolano: un colpetto ogni grado e mezzo, più forte quando va in fretta
      if (b.hinge && b.hinge.crack > 0.026) { b.hinge.crack = -0.012 * Math.random(); crack(0.1 + 0.18 * Math.min(1, Math.abs(b.hinge.om)), 900 + 1100 * Math.random()); haptics.aBody = Math.max(haptics.aBody, 5); }
      if (b.impact > 0) { thud(b.impact * Math.sqrt(b.m) / 10); b.impact = 0; }
      pc2.group.position.set(...b.toWorld([0, 0, pc2.zRef]));
      pc2.group.quaternion.set(b.q[0], b.q[1], b.q[2], b.q[3]);
    }
  }
  filoTick(dt); if (rig.chips.size) spray(dt);
  touchDown(); nodoTick(dt); trembling(dt);
  // motosega: sistema dei ramponi più la rotazione del contraccolpo attorno all'impugnatura posteriore
  const F = rig.frame();
  if (LOG.vertical) {
    planeMatrix(rig.E, rig.z, sawM).multiply(sawL.makeRotationZ(F.th).setPosition(F.ox, F.oy + 4e-4 * rig.speed * Math.sin(now * 0.9), 0));
    sawM.decompose(saw.position, saw.quaternion, saw.scale);
    fleeTick(dt);
    saw.position.x += tremor.x; saw.position.y += tremor.z / 6; saw.position.z += tremor.y; saw.rotateZ(tremor.z);
    if (trav) travTick(dt); else capoTick(dt);
  } else {
    saw.rotation.set(fr.th, LOG.lato < 0 ? Math.PI : 0, F.th + tremor.z);
    onLog(F.ox + tremor.x, F.oy + tremor.y, 0, saw.position);
    if (trav) travTick(dt);
  }
  stortaTick(dt); ormeTick(dt);
  // la sta accendendo: a terra, coi giri che dà il cordino
  if (avv.on) { avv.tick(dt); rig.ne = avv.ne; rig.thEff = avv.th; if (avv.on) { drawSaw(avv.saw); if (!(oper.on && oper.live)) { barG.updateWorldMatrix(true, false); avv.disegna(); } } } else if (rig.off && rig.ne > 0) rig.ne = Math.max(0, rig.ne - dt * (900 + 3.2 * rig.ne));
  // sfocatura della catena: spostamento durante l'otturatore (1/120 s) rispetto alla distanza fra due maglie
  const blur = clamp2((rig.v / 120 / moto.dls - 0.6) / 1.6, 0, 1);
  moto.gira(phase, blur);

  const [sz0, sz1] = segmentAt(rig, clamp2(rig.z, LOG.start + 1e-3, LOG.end - 1e-3));
  dust.step(dt, LOG.vertical ? {
    // pianta: fusto verticale attorno all'asse del mondo; motosega nel sistema del tronco (vedi frameG)
    log: null, trunk: { r: rad, h: tree && tree.phase !== 'su' ? tree.hb : TREE.H }, vertical: true, E: rig.E, z: rig.z, body: oper.solid(),
    saw: { x: F.ox, y: F.oy, z: 0, a: F.th, box: SAW_BOX }
  } : {
    log: { cy, r: pz ? rig.r : rad, z0: sz0 + fr.z - rig.z, z1: sz1 + fr.z - rig.z, zCut: 9, zc: fr.z, sl: fr.s / fr.c }, body: oper.solid(),
    saw: { x: saw.position.x, y: saw.position.y, z: saw.position.z, a: F.th, l: LOG.lato, box: SAW_BOX }
  });
  // fumo di scarico: esce dalla marmitta della motosega disegnata e gira attorno al legno e al terreno
  barG.updateWorldMatrix(true, false); fumo.tick(dt, barG.matrixWorld, MOTO[motoId], woodOn && !saw.visible || avv.on && !(avv.voce > 0) ? 0 : rig.ne, rig.thEff || 0, smokeOut, [cy, pz ? rig.r : rad, LOG.vertical, LOG.vertical ? -1 : LOG.start, LOG.vertical ? (tree && tree.phase !== 'su' ? tree.hb : TREE.H) : LOG.end]);
  updateAudio(dt);
  // vibrazione: motore (prova DLG) più l'accelerazione dell'impugnatura posteriore (~40 cm dietro i ramponi, 9 cm sopra)
  {
    const c = Math.cos(F.th), s2 = Math.sin(F.th);
    // al minimo: sotto i ~4.200 giri la frizione non trascina la catena; sopra, taglio se la barra tocca il legno
    const hs = rig.off && !(avv.on && avv.voce > 0 && rig.ne > 1500) ? -2 : rig.brake ? -1 : rig.ne < 4200 ? 0 : rig.touch ? 2 : 1;
    haptics.update(dt, rig.ne, rig.Te || 0, hs, F.ox + GRIP[0].x * c - GRIP[0].y * s2, F.oy + GRIP[0].x * s2 + GRIP[0].y * c, now);
    // freno inserito: dopo il colpo la mano non sente più niente, così si capisce che la catena è ferma
    if (rig.brake && brakeT > 0.2) haptics.aBody = 0;
    // portandola in giro in aria non deve ronzare a ogni partenza e fermata
    if (!rig.touch && !rig.contactBody && !rig.brake && joltT > 0.12) haptics.aBody = Math.min(haptics.aBody, 5);
  }
  if (!$('#sensp').hidden) sensState();
  // telecamera: da lontano guarda tutta la scena, avvicinandosi punta al taglio
  const port = camera.aspect < 1, near = clamp2((1 - zoom) / 0.55, 0, 1), ov = operV * operV * (3 - 2 * operV), lg = clamp2(SAW.noseX + SAW.noseR - 0.45, -0.12, 0.3) * (1 - near), gr = LOG.vertical || pz ? 0 : Math.max(0, rad - 0.2) * (1 - near), dist = fitDist * zoom * (1 + (port ? 0.34 : 0.22) * travW) * (1 + (port ? 0.12 : 0.08) * ov * (1 - near)) * (1 + (port ? 0.5 : 0.3) * lg) * (1 + 0.8 * gr); // lg: barra più lunga o più corta di quella da 45 cm; gr: tronco più grosso di 40 cm
  // il tronco che si siede non trascina giù la vista di colpo
  camY += (cy - camY) * (crollo ? 1 - Math.exp(-dt * 2.2) : 1);
  // in verticale il centro sale verso il tronco e verso il corpo macchina, così la motosega resta nella fascia libera
  const center = new THREE.Vector3((port ? -0.12 : 0.05) * (1 - near) + (port ? 0.5 : 0.25) * lg + (finger.on ? -0.19 : rig.x) * 0.2 * near, (port ? camY - 0.06 : LOG.scene === 'terra' || pz ? camY - 0.08 : camY - (vh() < 520 ? 0.06 : 0.32)) * (1 - near) + (camY + rad * 0.4) * near, pz ? 0.05 * (1 - near) : 0);
  center.y += 0.5 * gr;
  // con l'operatore la vista si allarga per farlo stare tutto, senza togliere il taglio dal centro
  if (ov) { center.x += (LOG.scene === 'cavalletto' ? 0 : 0.1) * ov * (1 - near); center.y += ((LOG.scene === 'cavalletto' ? 0.15 : pz ? 0.36 : 0.26) + (port ? (LOG.scene === 'cavalletto' ? 0.28 : 0.08) * (finger.on ? 1 : 0.5) : 0.1)) * ov * (1 - near); }
  // spostamento dal pad: lungo la destra e l'alto della telecamera (y: giro della telecamera)
  const pan = (y, k = 1) => { center.x += (panX * Math.cos(y) - panY * Math.sin(pitch) * Math.sin(y)) * k; center.y += panY * Math.cos(pitch) * k; center.z += (-panX * Math.sin(y) - panY * Math.sin(pitch) * Math.cos(y)) * k; };
  // tronco coricato: fin qui il centro è visto da chi taglia, coi ramponi all'origine; la vista gira con lui quando passa dall'altra parte
  if (!LOG.vertical) { const c = Math.cos(latoA), q = Math.sin(latoA), x = center.x, z = center.z; center.x = x * c + z * q; center.z = z * c - x * q + (pz ? rig.z : rig.z * (0.5 + 0.5 * near) + 0.12 * (1 - near)); pan(yaw + latoA); }
  // in prima persona, mentre cammina, lo si guarda da fuori: dal davanti, come nella vista normale
  const fuori = LOG.vertical ? 0 : persona * travW * travW * (3 - 2 * travW), pitV = pitch + (views[0][1] - pitch) * fuori;
  let yawC = LOG.vertical ? yaw : yaw + Math.atan2(Math.sin(views[0][0] - yaw), Math.cos(views[0][0] - yaw)) * fuori + latoA;
  // chi passa dall'altra parte: la vista si allarga e gli va dietro, a metà strada fra lui e il taglio
  { const t = trav && trav.ph === 'va' && trav.T ? trav.T : null; travW += ((t && t.S - t.sg > 0.7 - 0.62 * persona ? 1 : 0) - travW) * (1 - Math.exp(-dt * 3)); if (travW < 0.002 && !t) travW = 0; if (t && t.x != null) { if (LOG.vertical) travC.set(t.x * 0.64, 0.84, t.z * 0.64); else travC.set(t.x * 0.76, 0.86 + 0.25 * rad, rig.z + (t.z - rig.z) * 0.76); } if (travW && !LOG.vertical) center.lerp(travC, travW * travW * (3 - 2 * travW)); }
  pivotV += (pivotT - pivotV) * Math.min(1, dt * 4);
  if (LOG.vertical) {
    // pianta: la telecamera sta dietro e un po' a destra di chi taglia (lato psi) e guarda la motosega e il fusto
    const ps = trav && trav.psiC != null ? trav.psiC : LOG.psi || 0, zr = rig.z + fianco * pivotV * Math.tan(rig.phi);
    let mx, my, zv = zr;
    if (finger.on && !arm.on) {
      // col dito la vista non segue la motosega: guarda un punto fisso fra il fusto e chi taglia. In altezza la segue solo se si
      // allontana di oltre 20 cm, e mai mentre la si tiene
      const cp = Math.cos(ps), sp = Math.sin(ps);
      const fw = port ? -0.24 - 0.13 * ov : -0.12 - 0.2 * ov;
      const lo = fianco * (0.1 + 0.8 * Math.max(0, rad - 0.26)); mx = fw * cp - lo * sp; my = fw * sp + lo * cp;
      if (finger.zc == null) finger.zc = zr;
      const e = zr - finger.zc;
      if (!fingerHeld() && !finger.lift && Math.abs(e) > 0.2) finger.zc += (e - 0.2 * Math.sign(e)) * (1 - Math.exp(-dt * 4));
      zv = finger.zc;
    } else { const wp = planeWorld(rig.x, rig.y, 0, new THREE.Vector3()); mx = wp.x * 0.55 - 0.2 * ov * Math.cos(ps); my = -wp.z * 0.55 - 0.2 * ov * Math.sin(ps); finger.zc = null; }
    // il centro sta sotto la motosega, così il taglio cade nella fascia libera fra i dati in alto e i joystick
    center.set(mx, zv - (port ? 0.14 - (finger.on ? 0.2 : 0.06) * ov : 0.2 - 0.1 * ov) * (1 - near) + 0.05 * near, -my); if (travW) center.lerp(travC, travW * travW * (3 - 2 * travW));
    yawC = Math.atan2(-Math.cos(ps), Math.sin(ps)) + (yaw - views[0][0]) + 0.55; pan(yawC);
    // telefono in verticale: un po' più a sinistra, dove sta chi taglia
    if (port && ov) { const q = -0.17 * ov * (1 - near) * (1 - persV); center.x += q * Math.cos(yawC); center.z -= q * Math.sin(yawC); }
  }
  // prima persona: gli occhi stanno a circa un metro dal punto dove la barra incontra il legno. Col dito il centro resta fermo
  viewTick(dt); const pers = woodOn || moving || arm.on || trav && trav.ph === 'va' || LOG.vertical && (camAuto > 0.05 || tools.busy || nearC.k > 0.02 || farC.k > 0.02) ? 0 : persona; persV += (pers - persV) * Math.min(1, dt * 6); if (Math.abs(pers - persV) < 0.004 || viewGo) persV = pers; persMove = persV !== pers;
  if (persV > 0) {
    // chi taglia si sposta con la motosega: se la porta lontano dal legno la vista le va dietro, ma non mentre il dito la tiene
    const hx = Math.min(0, rig.x + rad + 0.16) * 0.8, hy = LOG.vertical ? (rig.y - clamp2(rig.y, -0.15, 0.15)) * 0.8 : Math.max(0, rig.y - rad - 0.22) * 0.7, e = viewGo ? 1 : fingerHeld() || finger.lift ? 0 : 1 - Math.exp(-dt * 4);
    persP.x += (hx - persP.x) * e; persP.y += (hy - persP.y) * e;
    if (LOG.vertical) { const y = center.y + (port ? 0.09 : 0.12); planeWorld(persP.x - rad - 0.06, persP.y, 0, persC).y = y; } else persC.set((0.02 + persP.x) * Math.cos(latoA), camY + rad * 0.45 + (port ? 0 : 0.06) + persP.y, rig.z - (0.02 + persP.x) * Math.sin(latoA));
    center.lerp(persC, persV);
    // tutta la motosega nell'inquadratura, impugnatura posteriore compresa
    { const q = (port ? -0.1 : -0.06) * persV; center.x += q * Math.cos(yawC); center.z -= q * Math.sin(yawC); }
    pan(yawC, persV);
  }
  // coricato: sparisce ciò che gli sta addosso, restano braccia e mani. In piedi col telefono in verticale si vedono solo le braccia;
  // in orizzontale c'è spazio e si guarda da sopra la spalla, chi taglia si vede tutto
  clipV += ((LOG.vertical ? port ? 0.62 : 0 : tools.busy ? 0.42 : 0.62) - clipV) * Math.min(1, dt * 5);
  oper.u.clip.value = clipV * persV; oper.u.arti.value = LOG.vertical && port ? persV : 0;
  // con un attrezzo in mano è in piedi e si muove: si guarda da un po' più lontano e più in alto
  workV += ((tools.busy ? 1 : 0) - workV) * Math.min(1, dt * 2.2); if (LOG.vertical) { center.y += (port ? 0.26 : 0.4) * workV; yawC += workCam(dt, yawC, center); }
  // pianta in piedi: più vicino e un po' più dall'alto, così la motosega è una volta e mezza più grande e il piano della barra si vede bene
  let distC = LOG.vertical ? (port ? 1.4 + 0.32 * ov + 0.45 * workV : 1.35 + 0.6 * ov + 1.05 * workV) * zoom * (1 + 1.3 * Math.max(0, rad - 0.26)) * (1 + (port ? 0.55 : 0.4) * smo(travW)) : dist, pitC = LOG.vertical ? Math.min(1.35, pitch + 0.08) : pitV;
  if (persV > 0) { distC += ((port ? 1.02 : 1.08) * zoom / viewNow(3)[2] - distC) * persV; pitC += (pitch - pitC) * persV; }
  if (LOG.vertical) [yawC, pitC, distC] = nearCam(dt, yawC, pitC, distC, center);
  camera.position.set(distC * Math.cos(pitC) * Math.sin(yawC), distC * Math.sin(pitC), distC * Math.cos(pitC) * Math.cos(yawC)).add(center);
  camera.position.y = Math.max(0.15, camera.position.y);
  camera.lookAt(center);
  fingerView(dt);
  if (arm.on) armCam(dt, center);
  farCam(dt, center);
  // mentre la pianta cade la telecamera si allontana da sola, dietro e di lato, per vederla tutta; toccando il pad della
  // visuale si torna ai comandi a mano
  camAuto += ((camWant ? 1 : 0) - camAuto) * Math.min(1, dt * 1.6);
  if (tree && camAuto > 0.002 && !arm.on) {
    const d = tree.d0, e = tree.d, k = camAuto * camAuto * (3 - 2 * camAuto), sd = camSide, p = tree.at(0, 5.5);
    // se si appoggia a una vicina la telecamera va più lontano e guarda più in alto, dove le chiome si toccano
    const U = tree.urti, up = U && (tree.lodged || tree.pull || (U.grip > 100 && tree.th < 1.2));
    camHigh += ((up ? 1 : 0) - camHigh) * Math.min(1, dt * 1.2);
    const far = 1 + 0.6 * camHigh, back = (port ? 9.5 : 7) * far, side = (flee ? flee.side : port ? 6.5 : 8) * far;
    const cp = new THREE.Vector3(-d[0] * back - d[1] * sd * side, 2.2, d[1] * back - d[0] * sd * side);
    const look = new THREE.Vector3(e[0] * p[0], Math.max(p[1] * 0.75, 0.6) + (port ? 4 : 5) * camHigh, -e[1] * p[0]);
    if (camSpot) { cp.copy(camSpot.cp); look.copy(camSpot.look); } // verricello
    if (uomo) { const q = smo(clamp2((uomo.t - 0.35) / 1.3, 0, 1)), a = oper.H.Pelvis, w = uomo.lato; cp.lerp(fV[0].set(a.x + w.x * 2.6 - w.z * 1.1, 1.75, a.z + w.z * 2.6 + w.x * 1.1), q); look.lerp(fV[1].set(a.x, 0.25, a.z), q); }
    if (cadV.y || cadV.p || cadV.z !== 1) { const v = fV[0].subVectors(cp, look), l = v.length() * cadV.z, h = Math.atan2(v.x, v.z) + cadV.y, e = clamp2(Math.asin(clamp2(v.y / (v.length() || 1), -1, 1)) + cadV.p, -0.35, 1.45); cp.set(Math.sin(h) * Math.cos(e), Math.sin(e), Math.cos(h) * Math.cos(e)).multiplyScalar(l).add(look); cp.y = Math.max(0.25, cp.y); }
    camera.position.lerp(cp, k); if (shake > 0.01) { shake *= Math.exp(-dt * 4.5); camera.position.x += 0.12 * shake * (Math.random() - 0.5); camera.position.y += 0.12 * shake * (Math.random() - 0.5); }
    camera.lookAt(center.lerp(look, k));
  }
  woodCam(dt, center);
  if (avv.on) {
    const v = avv.vista(port), y = v.yaw + yaw - avvV.y, p = clamp2(v.pitch + pitch - avvV.p, 0.03, 1.3), d = v.dist * zoom / avvV.z; center.copy(v.c); center.x += (panX - avvV.x) * Math.cos(y); center.y += panY - avvV.h; center.z -= (panX - avvV.x) * Math.sin(y);
    camera.position.set(d * Math.cos(p) * Math.sin(y), d * Math.sin(p), d * Math.cos(p) * Math.cos(y)).add(center); camera.position.y = Math.max(0.12, camera.position.y); camera.lookAt(center); if (!port) { const off = 0.23 * camera.aspect * 2 * LENTE.t * d; camera.translateX(off); center.add(fV[1].set(1, 0, 0).applyQuaternion(camera.quaternion).multiplyScalar(off)); } camera.updateMatrixWorld(); // in orizzontale sta a sinistra: a destra c'è la leva
  }
  lineTick(dt);
  arretra(center, camFix || arm.on ? 0 : (avv.on ? 0.6 : 1) * (1 - persV) * (1 - smo(woodK)) * (1 - smo(camAuto)) * (1 - smo(clamp2(farC.k, 0, 1))));
  if (camFix) { camera.position.fromArray(camFix, 0); camera.lookAt(camFix[3], camFix[4], camFix[5]); }
  if (bosco && (LOG.vertical || pz)) { bosco.unblock(camera.position, center); bosco.near(camera.position); camera.updateMatrixWorld(); bosco.guarda(camera); if (!pz) woodTags(); }
  fingerRing();
  if (window.__blind) { if (!window.__O) operTick(dt, sawPt(barPt(0.16), fV[0])); return; } // prove automatiche: niente disegno
  operTick(dt, sawPt(barPt(0.16), fV[0]));
  sawShadow();
  if (shadowMoved(dt)) renderContactShadow();
  camera.updateMatrixWorld(); dust.light(camera, renderer.domElement.height);
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- avvio
const saved = window.claude?.hot?.data ?? {};
// a pagina pronta le cortecce leggere del bosco si scaricano con calma: quando lo si apre ci sono già
manager.onLoad = () => { if (manager.fatto) return; manager.fatto = true; setTimeout(async () => { for (let k = 0; k < NAMES.length; k++) await loadLeggera(k).catch(() => {}); }, 1500); };
Promise.all([loadSpecies(0), loadSpecies(saved.kind || 0), moto.pronta]).then(() => {
  buildSawbuck();
  buildSleepers();
  if (saved.kind != null) { kind = saved.kind; $('#species').selectedIndex = kind; }
  if (saved.diameter) diameter = saved.diameter;
  misure();
  if (saved.scene && saved.scene !== 'pezzi') sceneName = saved.scene;
  if (saved.zTarget != null) zTarget = saved.zTarget;
  window.claude?.hot?.snapshot?.(() => ({ kind, diameter, scene: sceneName, zTarget }));
  reset();
  hintHold = 0;
  sharpBg();
  onResize();
  const go = () => { ready = true; $('#loading').classList.add('done'); if (operOn) setTimeout(loadOper, 400); };
  if (scene.environment) go(); else { const t = setInterval(() => { if (scene.environment) { clearInterval(t); go(); } }, 50); }
});
requestAnimationFrame(frame);
window.__SOPRA = SOPRA; window.__catena = () => denti; window.__aff = () => aff; window.__affila = () => affila(); window.__lav = () => lav; window.__gara = () => gara;
window.__view = (y2, p2, z2) => { yaw = y2; pitch = p2; zoom = z2; camFix = null; };
// per le prove: telecamera ferma in un punto, che guarda un altro punto
window.__camera = () => camera;
window.__gy = () => gyro.fwd;
window.__hap = () => haptics; window.__freno = freno;
window.__sx = () => screenX();
window.__cam = (...v) => { camFix = v.length ? v : null; };
window.__dust = dust; window.__zT = () => LOG.vertical ? axisHeight() : zTarget; window.__inc = () => incTarget; window.__gov = () => [frameMs, dens, densTop, dust.load, slowGpu]; window.__fing = finger; window.__grip = gripPx; window.__barPx = (x) => toPx(sawPt(barPt(x), fV[0])); window.__plPx = (x, y) => { const g = GRIP[1], c = Math.cos(rig.a), q = Math.sin(rig.a), X = x + g.x * c - g.y * q, Y = y + g.x * q + g.y * c; return toPx(LOG.vertical ? planeWorld(X, Y, g.z, fV[0]) : onLog(X, Y, g.z, fV[0])); }; window.__ppm = () => planePx().up;
window.__wood = () => bosco; window.__om = () => [rtShadow, ombra]; window.__oper = oper; window.__tools = tools; window.__work = workC; window.__line = () => cutLine.st; window.__sawM = () => { barG.updateWorldMatrix(true, false); return barG.matrixWorld.clone(); }; window.__flee = () => flee; window.__psi = () => LOG.psi || 0; window.__opt = (dt) => operTick(dt, sawPt(barPt(0.16), fV[0]));
window.__go = (i) => goTree(bosco.trees[i]);
window.__side = () => scout;
window.__filo = { stato: () => [!!filo, filoOk, aspetta.size], prova: (d, t) => new ProvaD(d, t), chiudi: () => { if (filo) filo.onerror({ preventDefault() {} }); } };
window.__tags = () => [woodK, woodOn, [...$('#tags').children].map((b) => [b.textContent, b.hidden, b.style.transform])];
window.__info = () => renderer.info.render; window.__ren = renderer; window.__sc = scene;
window.__scene = (n) => { sceneName = n; reset(); };
window.__scarto = SCARTO; window.__logs = () => [logs, fallLog]; window.__tempo = () => { const s = rig.cuts.find((c) => c.due) || rig.slot, o = {}; if (!s) return null; const t = (n, f) => { const a = Date.now(); for (let i = 0; i < 10; i++) f(); o[n] = (Date.now() - a) / 10; }; if (!s.sep) { t('fondo', () => { s.ver++; kerfFloor(s); }); t('fondo e pareti', () => { s.ver++; s.turno = null; kerfFloor(s); }); } t('tronco', () => buildLog()); t('maschera', () => { s.ver++; syncMasks(); }); o.N = s.N; o.due = !!s.due; return o; }; window.__passaP = (d) => passaP(d || altroLato()); window.__dice = () => [LOG.vertical ? nextHint() : null, mancaP(), cernieraP()]; window.__near = () => rig.near ? { F: rig.near.F, M: rig.near.M, done: rig.near.done, t0: rig.near.t0, rest: rig.near.rest.map((r) => [r.slot.tilted, r.cells.length * r.slot.hc ** 2 * 1e4, r.miss]) } : null; window.__inclina = (g) => setInc(g * RADI); window.__grande = () => ({ ...grande, fianco, pivotT, lav: lavoroG(), F: baseCut() ? [baseCut().front(sideDir()), strisce(baseCut(), sideDir()), resta(baseCut(), { psi: LOG.psi, f: fianco }, sideDir(), Math.min(pivotT, rad * (1 - 2 * NOTCH) + 0.004) + 0.003)] : null }); window.__trav = () => trav; window.__manca = () => manca(); window.__arco = () => arcoLa(); window.__passante = () => passante(); window.__finoA = (y) => finoA(y); window.__tratti = () => tratti(); window.__vie = () => vie(); window.__latoA = () => latoA; window.__passa = (v, p) => passa(v, p);
window.__lato = (v) => { if (v) { LOG.lato = v; latoA = v < 0 ? Math.PI : 0; rig.x = -rig.r - rig.gapX; rig.y = rig.r + 0.035; rig.a = 0; rig.A = null; rig.q = [0, 0, 0]; reachZ = null; oper.snap(); } return LOG.lato; };
window.__fumo = fumo; window.__avv = () => avv; window.__acceso = (v) => { if (v != null) { acceso = v; rig.off = !v; rig.ne = v ? SAW.nIdle : 0; } return acceso; }; window.__rig = () => rig; window.__saw = () => saw; window.__moto = (id) => { if (id) { prendi(id); reset(); } return moto; }; window.__SAW = SAW; window.__pesi = PESI.value;
window.__slide = () => ({ stallT, held, logOff, slidePending: slidePending && slidePending.t, slide, start: LOG.start, end: LOG.end, cuts: rig.cuts.map((c) => +c.z.toFixed(3)) });
window.__audio = () => ({ actx, master, engine, cutMix });
window.__walk = (raw) => raw ? walk : { p: walk.p.map((v) => +v.toFixed(2)), yaw: +walk.yaw.toFixed(2), a: [bosco.active.x, bosco.active.z, bosco.active.d], near: walk.near && bosco.trees.indexOf(walk.near) };
window.__arm = () => arm;
window.__hand = hand;
window.__pz = () => pz;
window.__arch = () => fr.th; window.__crollo = () => crollo; window.__fr0 = fr; window.__startPz = () => startPz(); window.__stato = () => JSON.stringify({ auto, autoLift, throttle, flee: !!flee, camAuto, moving, woodOn, step3, ready, slide: !!slide, stall: stallT, x: rig.x, y: rig.y, th: rig.th, u: rig.uLast });
window.__treeH = () => TREE.H;
window.__aim = () => [rig.a - LOG.psi, rig.st || 0, aTarget];
window.__pads = () => sticks;
window.__pad = () => ({ L: [sticks.stickL.x, sticks.stickL.y], R: sticks.stickR.y, aTarget, throttle, zTarget, yaw, pitch, zoom, panX, panY });
window.__sawScreen = () => { const v = onLog(rig.x + 0.2, rig.y + 0.04, 0, new THREE.Vector3()).project(camera); return [(v.x + 1) / 2 * vw(), (1 - v.y) / 2 * vh()]; };
window.__knots = () => logShape.nodi; window.__nodo = () => [nodoV, nodoIn, rig.knot, rig.knotV, rig.lean]; window.__car = () => logShape; window.__carU = () => carU;
window.__mask = () => ({ n: maskN, sum: maskData ? maskData.reduce((a, b) => a + (b > 0), 0) : 0, cutZ: [...maskU.cutZ.value].filter((v) => v < 90), rows: rig.cuts.map((c) => [c.atlas, c.ver, c.sent]) });
window.__set = (o) => { if (o.gas != null) setGas(o.gas); if (o.aT != null) aTarget = o.aT; if (o.z != null) setDepth(o.z); };
window.__dbg = () => ({ scene: LOG.scene, kd: rig.kd, kmax: rig.kmax, brake: rig.brake, stuck: rig.stuck, pinchN: rig.pinchN, chips: dust.rest.count, air: dust.airborne, cy, ne: rig.ne, v: rig.v, p: rig.p, x: rig.x, y: rig.y, a: rig.a, z: rig.z, cuts: rig.cuts.length, pieces: pieces.map((p) => ({ z0: p.z0, z1: p.z1, x: p.body.x, asleep: p.body.asleep })), arch: !!crollo, touch: rig.touch });
window.__step = () => step3;
window.__tree = () => tree;
window.__pieces = () => pieces;
window.__onWedge = (e) => onWedge(e);
window.__lean = (x, y) => setLean(x, y);
window.__fallM = () => fallM.elements.slice();
