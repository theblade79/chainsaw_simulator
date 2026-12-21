# Taglio 3D

Simulatore in tempo reale del taglio di tronchi con una motosega Stihl 044, in three.js: tronco sul cavalletto, tronco a terra e pianta in piedi (tasto in alto a sinistra dei comandi).

- **Joystick sinistro:** muove la motosega in ogni direzione e dà gas finché lo tieni.
- **Joystick destro:** inclina la punta.
- **Pad sotto l'immagine:** muove la visuale.
- **Pianta in piedi:** ALTEZZA sceglie l'altezza del taglio, LATO il lato del fusto da cui si taglia (solo con la barra fuori dal legno). Per ora il fusto si taglia ma la pianta non cade: la caduta sulla cerniera è la tappa 3.
- **Tasto con il telefono in alto:** vibrazione e giroscopio. Tenendo il telefono dritto e inclinandolo in avanti o indietro si abbassa o si alza la punta.

La vibrazione e il giroscopio funzionano solo aprendo la pagina da sola, per esempio da GitHub Pages. Dentro un riquadro di un altro sito, come la pagina di Claude, il browser li blocca. Safari su iPhone non ha la vibrazione.

## File

- `index.html`: la pagina.
- `js/physics.js`: motore, catena, taglio, contraccolpo, pizzicamento.
- `js/sawdust.js`: trucioli, polvere e mucchio a terra.
- `js/sensori.js`: vibrazione e giroscopio.
- `js/main.js`: scena, comandi e suono.
- `js/body.js`: caduta dei pezzi.
- `js/motore-worklet.js`, `motore.wav`, `motore.json`: suono del motore ricostruito da registrazioni reali, grano per grano.
- `model/`, `tex/`: modello della motosega e materiali.
- `tools/versione.py`: prima di ogni commit mette un numero di versione nuovo sulla pagina. All'apertura la pagina confronta il suo numero con `versione.json` e, se ce n'è una più nuova, si ricarica da sola; il numero si legge in fondo al pannello di vibrazione e giroscopio.

## Fonti principali

- Prova DLG 4612 (STIHL 044 C): curva di coppia, rumore e vibrazioni alle impugnature.
- Registrazioni del motore: Freesound 345992 e 345995 (ivolipa, CC0) e 431741 (Stefan021, CC0).
