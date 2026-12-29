// Le prove di caduta in un altro filo: riceve { id, m }, risponde { id, esito } (prova.js)
import { Prova } from './prova.js';
onmessage = (e) => {
  const { id, m } = e.data; try { const P = new Prova(m); while (!P.step()); postMessage({ id, esito: P.esito }); } catch (x) { postMessage({ id, guasto: String(x) }); }
};
postMessage({ pronto: true });
