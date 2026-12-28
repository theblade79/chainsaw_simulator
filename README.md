# Taglio 3D

Simulatore in tempo reale del taglio di tronchi con una motosega Stihl 044, in three.js: tronco sul cavalletto, tronco a terra e pianta in piedi (tasto in alto a sinistra dei comandi).

- **Joystick sinistro:** muove la motosega in ogni direzione e dà gas finché lo tieni.
- **Joystick destro:** inclina la punta.
- **Con la pianta in piedi:** joystick sinistro su = avanti, giù = indietro, destra e sinistra = di lato come lo vedi (se giri la visuale i comandi la seguono); joystick destro orizzontale, gira la punta a destra e a sinistra.
- **Visuale:** si trascina l'immagine con un dito; due dita ingrandiscono e spostano; doppio tocco ripristina.
- **Schermo libero:** legno, pendenza, diametro e appoggio stanno nella tendina in basso; POSIZIONE o ALTEZZA, LATO e INCLINA sono bottoni sul bordo destro, ognuno col suo cursore; il resto è nel menu. I messaggi restano qualche secondo, poi diventano una "i" da toccare.
- **Telefono come motosega (menu):** il telefono è l'impugnatura posteriore, con la barra che esce da dietro lo schermo. Si tiene premuto GAS e lo si muove: gli spostamenti sono uno a uno, girarlo gira la punta, piegarlo di lato inclina il piano della barra. Tieni per riposizionarti stacca la motosega per riportare le braccia in posizione comoda. Usa la realtà aumentata del browser (WebXR: Chrome su Android con ARCore, pagina aperta da sola e permesso per la fotocamera); la pagina riceve solo la posizione del telefono, non le immagini. Dove non c'è si seguono solo le rotazioni.
- **Pianta in piedi:** ALTEZZA sceglie la quota del fondo della tacca, LATO il lato del fusto, INCLINA il piano della barra (da -60° a +60°). Taglio in piano più taglio inclinato: quando si incontrano il cuneo della tacca si stacca e cade. Poi, dal lato opposto, il taglio di abbattimento fino alla cerniera. Con la cerniera giusta il tasto diventa Batti il cuneo: ogni colpo solleva la pianta finché parte. La cerniera si piega, le fibre si strappano quando la tacca si chiude e la pianta cade nella direzione della tacca. Taglio auto fa tutta la sequenza, cunei compresi.
- **Bosco (pianta in piedi):** attorno ci sono altre 9 piante vere, di 3-4 specie, con diametri e pendenze diverse. Si sceglie toccandone una, anche dalla vista normale, oppure con Bosco. Quelle abbattute restano a terra col loro ceppo. Una pianta intaccata va finita prima di passare a un'altra. Bosco nuovo ne prepara un altro. La pianta che cade tocca le vicine: rami che si piegano e si spezzano, fusto deviato, vicine che oscillano o vengono sradicate. Può restare impigliata: allora Usa il verricello sposta il piede di lato e lo tira indietro. Prima di tagliare la pagina prova la caduta nelle varie direzioni, con la stessa fisica, e dice da che LATO la via è libera.
- **Bosco:** si cammina nel bosco ad altezza occhi: joystick sinistro (o WASD e frecce) per muoversi, dito sull'immagine per guardarsi attorno. Fusti, ceppi e tronchi a terra non si attraversano. Vicino a una pianta compare la scheda con Taglia questa; le etichette servono per andare subito a una lontana.
- **Fai a pezzi:** quando la pianta è ferma a terra il tasto in basso porta lungo il fusto abbattuto. Il bottone PEZZO sceglie la lunghezza e mostra il diametro vero in quel punto; il taglio usa la stessa fisica del tronco a terra, con il peso del fusto rastremato: poggia su piede e chioma, quindi a metà si stringe sulla barra (Usa la leva). I pezzi fino a 2,6 m si staccano e restano lì. I rami si tolgono passandoci la catena in moto (semplificato: non costano sforzo al motore). Limiti: i punti d'appoggio sono una stima, il fusto coricato è reso dritto e in piano, i primi 30 cm del piede non si tagliano a parte, un pezzo già staccato non si ritaglia. Bosco lascia tutto a terra e fa scegliere un'altra pianta.
- **Oggetti solidi:** fusto a terra, ceppi, piante vicine, pezzi e terreno fermano barra e corpo della motosega (controllo per punti lungo la motosega).
- **Vibrazione:** 15% del tempo al minimo, fino al 30% col gas a vuoto, dal 60% al 100% nel taglio secondo lo sforzo. Sotto sforzo la pausa resta di 20 ms e si allunga il colpo, perché con pause più corte il vibratore non fa in tempo a fermarsi e nella mano sembra più debole.
- **Togli il cuneo:** quando i due tagli della tacca si incontrano il cuneo si stacca da solo. Se resta attaccato per poco si toglie trascinandolo col dito, col tasto (colpo d'accetta da ~3 kN) o facendo leva con la barra nel taglio, catena ferma e joystick destro di lato (~120 N m). Il legno rimasto lavora a flessione, larghezza · spessore² / 6 per la resistenza della specie; le forze sono stime. Se è troppo, si vede in arancione dove manca e di quanti centimetri.
- **Taglio inclinato passante:** la pianta si divide lungo il piano vero. Oltre ~24° (attrito 0,45, stima) il fusto scivola giù dal ceppo e di solito cade dalla parte opposta allo scivolo; sotto cade dove pende. Un avviso compare oltre metà fusto e quando la barra tocca terra.
- **Angolo:** sotto gli 8° il taglio va in piano, col cursore e col telefono.
- **Peso della motosega (stime):** in aria le mani inseguono la velocità voluta con una forza limitata (200 N, 140 in su, 220 per frenare) su 10 kg di massa: a fondo 1,35 m/s in giù, 1,1 in su, 1,2 di lato, circa il 40% a metà corsa; la punta gira a 120°/s. Vicino al legno rallenta fino a 0,45 m/s. All'appoggio colpo, scossa e piccolo rimbalzo. Nel legno la spinta è dosata come prima.
- **Ultime fibre:** il pezzo che sporge si piega attorno alla striscia rimasta (momento plastico, 1,5 volte quello elastico), il taglio si apre e dopo ~0,3 s si strappa.
- **iPhone e iPad:** i siti non possono far vibrare il telefono, con nessun browser. Lì il tremolio della motosega e i bassi del motore sotto sforzo sono più forti.
- **Comandi col dito:** menu, Comandi: Dito. Si tiene il dito sull'impugnatura e la motosega lo segue (gas aperto finché la tieni); nel legno la distanza fra dito e motosega è la spinta (tutta la forza a 50 pixel). Tenendo premuto il tasto in basso a destra, con la pianta in piedi il dito su e giù cambia l'altezza e di lato l'inclinazione; col tronco coricato è come tenere l'impugnatura: dito in giù la punta sale, dito in su scende. La visuale si gira trascinando il resto dell'immagine.
- **Trucioli a terra:** scaglie di 3-14 mm riconoscibili una per una, più rade allontanandosi dal taglio, con muschio e foglie visibili fra l'una e l'altra; sul telefono fino a 12.000 in rilievo. Piastrella generata da `tools/trucioli.c`, forma e colori sul riferimento della foto di una ceppaia vera; la distribuzione a terra è una stima.
- **Uscire dal taglio:** con la barra nel legno, il joystick sinistro verso il motore (entro ~40°) tira dritto lungo la barra, con risposta quasi proporzionale alla corsa. Esce anche a catena ferma, in ~1,2 s a fondo corsa.
- **Catena che si pianta:** sotto ~6 m/s chi taglia alleggerisce la spinta finché la catena riparte, poi torna a premere (stima). Sul tronco coricato, premendo dritto in giù, arretra un po' seguendo la curva del tronco.
- **Barra pizzicata dalla pianta:** Spingi la pianta la tiene sollevata finché la barra non è uscita. Un avviso compare prima, quando il peso piega indietro la cerniera con oltre un terzo del momento che regge.
- **Joystick destro nel legno:** la punta gira al massimo a ~29°/s da entrambi i lati, anche verso il taglio già aperto.
- **Nitidezza (menu):** Auto parte da una densità media e sale o scende da sola secondo la velocità del dispositivo; Alta usa quella dello schermo (fino a 2,6) e lo sfondo a 360° da 6K.
- **Tornare indietro col taglio:** quando taglia la parte di sopra della barra la catena spinge la motosega verso chi taglia. Le mani tengono fino a 220 N (stima) e la pressione si regola da sola perché la motosega non esca dal legno; se il corpo è di fianco al fusto, prima la tira indietro.
- **Girare la barra (pianta in piedi):** con la barra fuori dal legno il joystick destro la gira tutto attorno, perché chi taglia si gira anche con i piedi; nel legno i piedi restano fermi e la barra gira al massimo di 60° per parte. Se la motosega è dall'altra parte del fusto, Taglio auto la riporta prima al punto di partenza.
- **LEGNO:** abete, faggio, quercia, pino silvestre, castagno, frassino, ciliegio e platano, ognuno con peso, durezza al taglio, resistenza della cerniera, corteccia, legno e chioma suoi. Le cortecce nuove si scaricano solo quando si sceglie la specie.
- **DIAMETRO:** 20, 30, 40 cm e, solo per la pianta in piedi, 50 cm: lì la barra (43 cm) non passa da parte a parte e Taglio auto taglia prima il lato lontano girato di 45°, oppure entra di punta dai due lati se la pianta pende forte in avanti. L'altezza della pianta cresce col diametro, da circa 15 a 27 m.
- **PENDE (pianta in piedi):** dritta, avanti, indietro o di lato. Se pende indietro si siede sul taglio e pizzica la barra (si batte il cuneo mentre si taglia); se pende forte in avanti e si taglia da dietro il fusto si spacca in verticale («barber chair»): Taglio auto entra di punta e lascia un lembo dietro; se pende di lato e la cerniera è troppo sottile o tagliata, cade fuori direzione.
- **Giroscopio (menu): No, Angolo, Punta.**
  - *Angolo* (pianta in piedi): i joystick restano come sono e il telefono dà l'inclinazione del piano della barra. Telefono dritto = taglio in piano; piegato a destra l'angolo cresce grado per grado fino a 60°, a sinistra si chiude. A 0, 30, 45 e 60° c'è una tacca con un tocco di vibrazione. Con la barra nel legno l'angolo è bloccato; quando esce la motosega raggiunge il telefono a 80°/s. Toccando il cursore INCLINA si torna al cursore.
  - *Punta*: inclinando il telefono in avanti o indietro si abbassa o si alza la punta.
- **Pianta tagliata che non cade:** se si impiglia in una vicina serve Usa il verricello; se resta in bilico sul ceppo, Spingi la pianta (stanga da ~300 N a 4 m, stima, o cunei se pesa troppo). Il piede scivola da solo dal ceppo se la spinta supera l'attrito (0,45, stima).

La vibrazione e il giroscopio funzionano solo aprendo la pagina da sola, per esempio da GitHub Pages. Dentro un riquadro di un altro sito, come la pagina di Claude, il browser li blocca. Safari su iPhone non ha la vibrazione.

## File

- `index.html`: la pagina.
- `js/physics.js`: motore, catena, taglio, contraccolpo, pizzicamento.
- `js/sawdust.js`: trucioli, polvere e mucchio a terra.
- `js/sensori.js`: vibrazione e giroscopio.
- `js/mano.js`: posizione e orientamento del telefono usato come motosega.
- `js/main.js`: scena, comandi e suono.
- `js/body.js`: caduta dei pezzi.
- `js/fall.js`: abbattimento della pianta (cerniera, cunei, barra pizzicata, fusto che si spacca, caduta di lato, urto a terra). La caduta è confrontata con un video reale; gli errori no.
- `js/bosco.js`: terreno, piante attorno, felci, resti delle piante abbattute.
- `js/urti.js`: contatti fra la pianta che cade e le vicine, piante impigliate o sradicate, fusti già a terra.
- `js/chioma.js`: forma di fusto, rami e foglie, usata da tutte le piante.
- `js/motore-worklet.js`, `motore.wav`, `motore.json`: suono del motore ricostruito da registrazioni reali, grano per grano.
- `model/`, `tex/`: modello della motosega e materiali.
- `tools/versione.py`: prima di ogni commit mette un numero di versione nuovo sulla pagina. All'apertura la pagina confronta il suo numero con `versione.json` e, se ce n'è una più nuova, si ricarica da sola; il numero si legge in fondo al pannello di vibrazione e giroscopio.

## Fonti principali

- Energia di frattura del legno verde lungo le fibre: Özden, Ennos, Cameron (Università di Hull), https://hull-repository.worktribe.com/OutputFile/440678. Abete, faggio, castagno e platano: valori stimati. L'energia per innescare la fessura in una pianta intera è una taratura, non una misura.
- Legno delle specie nuove: valori tipici e di specie americane parenti (Wood Handbook), citati a memoria e non ricontrollati sulla tabella; durezza al taglio stimata dalla densità.
- Contraccolpo: quanto cresce la trazione sul puntale quando il truciolo si ispessisce è una taratura sui casi tipici, uguale per tutti i legni.
- Terreno del bosco: Poly Haven (CC0): brown_mud_leaves_01, forrest_ground_03, con i colori riportati a quelli della foto a 360°; felce: fern_02.
- Cortecce delle specie nuove: Poly Haven (CC0): pine_bark, bark_brown_02 (per il castagno), tree_bark_03 (per il frassino), sakura_bark (ciliegio), japanese_sycamore (platano). Castagno e frassino sono cortecce somiglianti, non fotografate su quelle specie. Le teste dei tronchi sono foto di altri legni ricolorate.
- Urti: resistenza delle radici da Lundström e altri 2007 (66 abeti rossi tirati con l'argano, https://core.ac.uk/download/20642025.pdf); oscillazione delle piante da Moore e Maguire 2004; regole per le piante impigliate da Husqvarna Chainsaw Academy. Grossezza dei rami, freno dei rametti intrecciati, attrito e latifoglie sono stime. Nessun confronto con un video di una pianta impigliata.
- Prova DLG 4612 (STIHL 044 C): curva di coppia, rumore e vibrazioni alle impugnature.
- Registrazioni del motore: Freesound 345992 e 345995 (ivolipa, CC0) e 431741 (Stefan021, CC0).
