# Taglio 3D

Simulatore in tempo reale del taglio di tronchi con una motosega Stihl 044, in three.js.

- **Joystick sinistro:** muove la motosega in ogni direzione e dà gas finché lo tieni.
- **Joystick destro:** inclina la punta.
- **Pad sotto l'immagine:** muove la visuale.
- **Tasto con il telefono in alto:** vibrazione e giroscopio. Ruotando il telefono come un volante si inclina la barra.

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
- `tools/versione.py`: prima di ogni commit mette un numero di versione nuovo sui file della pagina, così il telefono scarica subito i file aggiornati invece di quelli che ha in memoria.

## Fonti principali

- Prova DLG 4612 (STIHL 044 C): curva di coppia, rumore e vibrazioni alle impugnature.
- Registrazioni del motore: Freesound 345992 e 345995 (ivolipa, CC0) e 431741 (Stefan021, CC0).
