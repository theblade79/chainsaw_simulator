# Taglio 3D

Simulatore in tempo reale del taglio di tronchi con una motosega Stihl 044, in three.js: tronco sul cavalletto, tronco a terra e pianta in piedi (tasto in alto a sinistra dei comandi).

- **Joystick sinistro:** muove la motosega in ogni direzione e dà gas finché lo tieni.
- **Joystick destro:** inclina la punta.
- **Con la pianta in piedi:** joystick sinistro su = avanti, giù = indietro, destra e sinistra = di lato come lo vedi (se giri la visuale i comandi la seguono); joystick destro orizzontale, gira la punta a destra e a sinistra.
- **Pad sotto l'immagine:** muove la visuale.
- **Pianta in piedi:** ALTEZZA sceglie la quota del fondo della tacca, LATO il lato del fusto, INCLINA il piano della barra (da -60° a +60°). Taglio in piano più taglio inclinato: quando si incontrano il cuneo della tacca si stacca e cade. Poi, dal lato opposto, il taglio di abbattimento fino alla cerniera. Con la cerniera giusta il tasto diventa Batti il cuneo: ogni colpo solleva la pianta finché parte. La cerniera si piega, le fibre si strappano quando la tacca si chiude e la pianta cade nella direzione della tacca. Taglio auto fa tutta la sequenza, cunei compresi.
- **PENDE (pianta in piedi):** dritta, avanti, indietro o di lato. Se pende indietro si siede sul taglio e pizzica la barra (si batte il cuneo mentre si taglia); se pende forte in avanti e si taglia da dietro il fusto si spacca in verticale («barber chair»): Taglio auto entra di punta e lascia un lembo dietro; se pende di lato e la cerniera è troppo sottile o tagliata, cade fuori direzione.
- **Tasto con il telefono in alto:** vibrazione e giroscopio. Tenendo il telefono dritto e inclinandolo in avanti o indietro si abbassa o si alza la punta.

La vibrazione e il giroscopio funzionano solo aprendo la pagina da sola, per esempio da GitHub Pages. Dentro un riquadro di un altro sito, come la pagina di Claude, il browser li blocca. Safari su iPhone non ha la vibrazione.

## File

- `index.html`: la pagina.
- `js/physics.js`: motore, catena, taglio, contraccolpo, pizzicamento.
- `js/sawdust.js`: trucioli, polvere e mucchio a terra.
- `js/sensori.js`: vibrazione e giroscopio.
- `js/main.js`: scena, comandi e suono.
- `js/body.js`: caduta dei pezzi.
- `js/fall.js`: abbattimento della pianta (cerniera, cunei, barra pizzicata, fusto che si spacca, caduta di lato, urto a terra). La caduta è confrontata con un video reale; gli errori no.
- `js/motore-worklet.js`, `motore.wav`, `motore.json`: suono del motore ricostruito da registrazioni reali, grano per grano.
- `model/`, `tex/`: modello della motosega e materiali.
- `tools/versione.py`: prima di ogni commit mette un numero di versione nuovo sulla pagina. All'apertura la pagina confronta il suo numero con `versione.json` e, se ce n'è una più nuova, si ricarica da sola; il numero si legge in fondo al pannello di vibrazione e giroscopio.

## Fonti principali

- Energia di frattura del legno verde lungo le fibre: Özden, Ennos, Cameron (Università di Hull), https://hull-repository.worktribe.com/OutputFile/440678. Abete e faggio non sono fra le specie misurate: valori stimati.
- Prova DLG 4612 (STIHL 044 C): curva di coppia, rumore e vibrazioni alle impugnature.
- Registrazioni del motore: Freesound 345992 e 345995 (ivolipa, CC0) e 431741 (Stefan021, CC0).
