#!/usr/bin/env python3
"""Mette un numero di versione nuovo sulla pagina (da lanciare prima di ogni commit).

GitHub Pages lascia tenere i file in memoria al browser per circa 10 minuti. Per questo:
- versione.json contiene il numero dell'ultima versione; la pagina lo scarica all'apertura senza usare la memoria del
  telefono e, se è più nuovo del suo, si ricarica da sola con l'indirizzo index.html?v=<numero>;
- js/main.js?v=… e la mappa degli import danno lo stesso numero agli altri moduli (main.js lo aggiunge anche a modello,
  suono e worklet), così con la pagina nuova arrivano anche i file nuovi;
- in fondo al pannello di vibrazione e giroscopio si legge "versione gg/mm hh:mm" (ora italiana).
Uso: python3 tools/versione.py                       (dalla cartella principale del repository)
     python3 tools/versione.py --etichetta PAGINA    (solo la scritta della versione, per esempio per la copia su Claude)
"""
import json, re, sys, time, pathlib, datetime
from zoneinfo import ZoneInfo

now = datetime.datetime.now(ZoneInfo('Europe/Rome'))
label = now.strftime('versione %d/%m %H:%M')
v = time.strftime('%Y%m%d%H%M', time.gmtime())


def set_label(s):
    s, n = re.subn(r'<p id="ver" class="ver">[^<]*</p>', f'<p id="ver" class="ver">{label}</p>', s)
    assert n == 1, 'scritta della versione non trovata'
    return s


if len(sys.argv) == 3 and sys.argv[1] == '--etichetta':
    page = pathlib.Path(sys.argv[2])
    page.write_text(set_label(page.read_text(encoding='utf-8')), encoding='utf-8')
    print(label)
    sys.exit()

root = pathlib.Path(__file__).resolve().parent.parent
page = root / 'index.html'
s = set_label(page.read_text(encoding='utf-8'))
s, n = re.subn(r'<script type="module" src="js/main\.js[^"]*">', f'<script type="module" src="js/main.js?v={v}">', s)
assert n == 1, 'script di main.js non trovato'
m = re.search(r'<script type="importmap">(.*?)</script>', s, re.S)
imap = json.loads(m.group(1))
for f in sorted((root / 'js').glob('*.js')):
    if f.name in ('main.js', 'motore-worklet.js'):
        continue
    imap['imports'][f'./js/{f.name}'] = f'./js/{f.name}?v={v}'
s = s[:m.start(1)] + json.dumps(imap, separators=(',', ':')) + s[m.end(1):]
# controllo dell'ultima versione all'apertura (prima di tutto il resto)
check = ('<script id="aggiorna">(function(){var V="' + v + '";'
         'fetch("versione.json?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.json()}).then(function(j){'
         'if(j&&j.v&&j.v>V){var u=new URL(location.href);if(u.searchParams.get("v")!==j.v){u.searchParams.set("v",j.v);location.replace(u.href)}}'
         '}).catch(function(){})})();</script>')
if '<script id="aggiorna">' in s:
    s = re.sub(r'<script id="aggiorna">.*?</script>', lambda _: check, s, count=1, flags=re.S)
else:
    s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">' + check, 1)
    assert '<script id="aggiorna">' in s, '<meta charset> non trovato'
page.write_text(s, encoding='utf-8')
(root / 'versione.json').write_text(json.dumps({'v': v}) + '\n', encoding='utf-8')
print('versione', v, label)
