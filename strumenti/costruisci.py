"""Inserisce le parti di aggiunte/ nel portale compilato.

Parte da sito/assets/index-VpStaff2.js + index-D1P8OsUv.css e scrive index-Vp3.js / index-Vp3.css.
Uso: python3 strumenti/costruisci.py
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / 'sito/assets'
js = (A / 'index-VpStaff2.js').read_text(encoding='utf8')


def swap(old, new):
    global js
    if js.count(old) != 1:
        raise SystemExit(f'Punto di inserimento non unico ({js.count(old)}): {old[:80]}')
    js = js.replace(old, new)


# Cassa: il riquadro «Allinea la cassa» diventa conteggio a pezzi + banche separate
a = js.index('(0,X.jsxs)(`section`,{className:`card`,children:[(0,X.jsxs)(`div`,{className:`card-head`,children:[(0,X.jsx)(Le,{size:18,style:{color:`var(--accent)`}}),(0,X.jsx)(`h2`,{children:`Allinea la cassa`})]})')
b = js.index('(0,X.jsxs)(`section`,{className:`card`,children:[(0,X.jsxs)(`div`,{className:`card-head`,children:[(0,X.jsx)(x,{size:18,style:{color:`var(--accent)`}}),(0,X.jsx)(`h2`,{children:`Sposta soldi`})]})')
c = js.index(']}),(0,X.jsxs)(`section`,{className:`card`,children:[(0,X.jsxs)(`div`,{className:`card-head`,children:[(0,X.jsx)(Fe,{size:18,style:{color:`var(--accent)`}}),(0,X.jsx)(`h2`,{children:`Movimenti delle ultime 3 settimane`})]})')
assert a < b < c
js = js[:a] + '(0,X.jsx)(VpCash,{s:e,save:t}),(0,X.jsxs)(`div`,{className:`stack`,children:[(0,X.jsx)(VpBanks,{s:e,save:t}),' + js[b:c] + ']})' + js[c:]
swap('sub:`Quanti soldi hai davvero, in contanti e in banca. Se non torna, allinea.`', 'sub:`Quanti soldi hai davvero, in contanti e in banca.`')

# I nomi delle banche non devono comparire tra i suggerimenti delle bottiglie
swap('for(let n of Object.values(e.preferences.cambusa))for(let e of n)', 'for(let[k,n]of Object.entries(e.preferences.cambusa))if(k[0]!==`_`)for(let e of n)')

# Calendario semplice, e tasti anche dentro il singolo giorno
swap('c.id===`calendario`&&(0,X.jsx)(xo,{s:y,save:g})', 'c.id===`calendario`&&(0,X.jsx)(VpCalendar,{s:y,save:g})')
swap('(0,X.jsxs)(`section`,{className:`card`,children:[(0,X.jsxs)(`div`,{className:`card-head`,children:[(0,X.jsx)(`h2`,{children:`Uscite`}),(0,X.jsx)(`span`,{className:`sub`,children:Y(W(e.outs',
     '(0,X.jsx)(VpPlan,{s:t,save:s,date:e.date},e.date),(0,X.jsxs)(`section`,{className:`card`,children:[(0,X.jsxs)(`div`,{className:`card-head`,children:[(0,X.jsx)(`h2`,{children:`Uscite`}),(0,X.jsx)(`span`,{className:`sub`,children:Y(W(e.outs')

src = (ROOT / 'aggiunte/liquidita-calendario.js').read_text(encoding='utf8')
for name in re.findall(r'^(?:var|function) (\w+)', src, re.M):
    if re.search(r'(?<![\w$.])' + name + r'(?![\w$])', (A / 'index-VpStaff2.js').read_text(encoding='utf8')):
        raise SystemExit('Nome già usato nel portale: ' + name)
swap('function Gc(', src + '\nfunction Gc(')

(A / 'index-Vp3.js').write_text(js, encoding='utf8')
(A / 'index-Vp3.css').write_text((A / 'index-D1P8OsUv.css').read_text(encoding='utf8') + '\n' + (ROOT / 'aggiunte/liquidita-calendario.css').read_text(encoding='utf8'), encoding='utf8')
html = ROOT / 'sito/index.html'
t = re.sub(r'/assets/index-[\w]+\.js', '/assets/index-Vp3.js', html.read_text(encoding='utf8'))
html.write_text(re.sub(r'/assets/index-[\w]+\.css', '/assets/index-Vp3.css', t), encoding='utf8')
print('ok', len(js))
