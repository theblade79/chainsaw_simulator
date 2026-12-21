#!/usr/bin/env python3
"""Mette un numero di versione nuovo sui file della pagina (da lanciare prima di ogni commit).

GitHub Pages lascia tenere i file in memoria al browser per circa 10 minuti: con un numero diverso a ogni
aggiornamento (js/main.js?v=…, e la mappa degli import per gli altri moduli) il telefono scarica subito i file nuovi.
main.js legge lo stesso numero e lo aggiunge a modello, suono e worklet.
Uso: python3 tools/versione.py   (dalla cartella principale del repository)
"""
import json, re, time, pathlib

root = pathlib.Path(__file__).resolve().parent.parent
page = root / 'index.html'
v = time.strftime('%Y%m%d%H%M', time.gmtime())
s = page.read_text(encoding='utf-8')
s, n = re.subn(r'<script type="module" src="js/main\.js[^"]*">', f'<script type="module" src="js/main.js?v={v}">', s)
assert n == 1, 'script di main.js non trovato'
m = re.search(r'<script type="importmap">(.*?)</script>', s, re.S)
imap = json.loads(m.group(1))
for f in sorted((root / 'js').glob('*.js')):
    if f.name in ('main.js', 'motore-worklet.js'):
        continue
    imap['imports'][f'./js/{f.name}'] = f'./js/{f.name}?v={v}'
s = s[:m.start(1)] + json.dumps(imap, separators=(',', ':')) + s[m.end(1):]
page.write_text(s, encoding='utf-8')
print('versione', v)
