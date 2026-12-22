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

# Personale: «ogni due settimane» e pagina divisa per quando si paga
swap('ta=(e,t)=>({...Qi,...e.preferences.staffPay[t]||{}})', 'ta=(e,t)=>vpPayMode({...Qi,...e.preferences.staffPay[t]||{}})')
swap('function ra(e,t){let[n,r]=e.date', 'function ra(e,t){if(t.two>=0)return vpTwoDate(e.date,t.two);let[n,r]=e.date')
swap('(0,X.jsx)(Xi,{title:`Persone`,sub:`Il personale mese per mese: quanto ha fatto ognuno, quanto ha preso e quando lo paghi.`})',
     '(0,X.jsx)(Xi,{title:`Personale`,sub:`Chi paghi, quanto e quando. Sotto trovi il mese nel dettaglio.`}),(0,X.jsx)(VpStaffPlan,{s:e,save:t})')
a = js.index('v.groups.length>0&&(0,X.jsxs)(`section`,{className:`card`,style:{marginBottom:16},children:[(0,X.jsx)(`div`,{className:`card-head`,children:(0,X.jsxs)(`h2`,{children:[`Quando si pagano i compensi di `')
b = js.index('(0,X.jsxs)(`section`,{className:`card`,children:[(0,X.jsxs)(`div`,{className:`card-head`,children:[(0,X.jsx)(`h2`,{children:`Persone`})')
assert a < b < a + 1500
js = js[:a] + js[b:]
a = js.index('(0,X.jsxs)(`div`,{className:`pay-mode`,children:[')
b = js.index('}),(0,X.jsx)(`td`,{children:n.due?n.mode.mode===`flex`')
assert a < b < a + 1500
js = js[:a] + '(0,X.jsx)(VpMode,{s:e,k:n.key,name:n.name,save:t,small:!0})' + js[b:]
swap('`«Data fissa» sposta i pagamenti nel Calendario al giorno scelto. «Ce la giochiamo» li rende rinviabili in `', '`Il giorno scelto vale anche per le serate future e si vede nel Calendario. «Quando si può» rende i pagamenti rinviabili in `')

# Assistente a voce: pagina, voce di menu e tasto in alto
swap('vl=[{id:`cruscotto`,label:`Oggi`,icon:xe},', 'vl=[{id:`cruscotto`,label:`Oggi`,icon:xe},{id:`assistente`,label:`Assistente`,icon:VpMic},')
swap('c.id===`cruscotto`&&(0,X.jsx)(Cl,{s:y})', 'c.id===`cruscotto`&&(0,X.jsx)(Cl,{s:y}),c.id===`assistente`&&(0,X.jsx)(VpAssistant,{s:y,save:g,revision:e.revision})')
swap('(0,X.jsxs)(`a`,{className:`preview-pill`,href:`/classica/`', 'c.id!==`assistente`&&(0,X.jsx)(`a`,{className:`icon-btn vp-topmic`,href:`#/assistente`,"aria-label":`Parla con Elemento`,title:`Parla con Elemento`,children:(0,X.jsx)(VpMic,{size:17})}),(0,X.jsxs)(`a`,{className:`preview-pill`,href:`/classica/`')
swap('updated:s.updated??new Date().toISOString()}),m({text:i}),!0', 'updated:s.updated??new Date().toISOString()}),i&&m({text:i}),!0')

# Acconti: pagina, banconote in Oggi e in Cassa, e incasso finale che non tocca gli acconti già presi
swap('{id:`calendario`,label:`Calendario`,icon:te},', '{id:`calendario`,label:`Calendario`,icon:te},{id:`acconti`,label:`Acconti`,icon:Le},')
swap('c.id===`assistente`&&(0,X.jsx)(VpAssistant', 'c.id===`acconti`&&(0,X.jsx)(VpDeposits,{s:y,save:g}),c.id===`assistente`&&(0,X.jsx)(VpAssistant')
swap('(0,X.jsx)(VpCash,{s:e,save:t})', '(0,X.jsxs)(`div`,{className:`stack`,children:[(0,X.jsx)(VpNotes,{s:e}),(0,X.jsx)(VpCash,{s:e,save:t})]})')
swap('(0,X.jsx)(je,{size:16}),`Nuova serata`]}),n.pastNights.length>0', '(0,X.jsx)(je,{size:16}),`Nuova serata`]}),(0,X.jsxs)(`a`,{className:`btn`,href:`#/acconti`,children:[(0,X.jsx)(Le,{size:16}),`Ho preso un acconto`]}),n.pastNights.length>0')
swap('foot:`Personale e spese non saldate`})]}),', 'foot:`Personale e spese non saldate`})]}),(0,X.jsx)(`div`,{style:{marginBottom:16},children:(0,X.jsx)(VpNotes,{s:e,link:!0})}),')
swap('let n=a.transactions.filter(n=>n.kind===`income`&&n.nightId===t&&n.account===e),r=o-W(n,Hr);if(r)if(r>0){let s=n.at(-1);', 'let vpAll=a.transactions.filter(n=>n.kind===`income`&&n.nightId===t&&n.account===e),n=vpAll.filter(e=>!vpIsAcc(e)),r=o-W(vpAll,Hr);if(r<0&&-r>W(n,Hr))throw Error(`In ${e} hai già registrato ${Y(W(vpAll,Hr)-W(n,Hr))} di acconto per questa serata: scrivi il totale compreso l’acconto.`);if(r>0&&i.date<=G())for(let e of a.cashFlow.entries)e.nightId===t&&e.direction===`in`&&e.status===`planned`&&(e.status=`completed`);if(r)if(r>0){let s=n.at(-1);')
swap('label:`Incasso ${e} · ${i.name}`,amount:o,', 'label:`Incasso ${e} · ${i.name}`,amount:r,')
swap('function fi(e,t){let n=structuredClone(e);', 'function fi(e,t){let n=structuredClone(e),vpWas=e.nights.find(e=>e.id===t.id)?.date;for(let e of n.cashFlow.entries)vpWas&&vpWas!==t.date&&e.nightId===t.id&&e.status===`planned`&&e.date===vpWas&&(e.date=t.date);')
swap('f=t.date<=G(),p=n.gross>0,', 'f=t.date<=G(),p=n.gross>0&&!vpOnlyAcc(e,t.id),')
swap('_(t=>({...t,pos:e}))})]})]}),', '_(t=>({...t,pos:e}))})]})]}),(0,X.jsx)(VpAccHint,{s:e,id:i.night.id}),')

# Accesso: se il PIN è giusto ma i dati non si aprono, dirlo invece di restare fermi
swap('e===`auth`?r(!0):(r(!1),t(e))}catch', 'e===`auth`?r(!0):(r(!1),a(``),t(e))}catch')
swap('n)return(0,X.jsx)(Sl,{onDone:f});', 'n)return(0,X.jsx)(Sl,{onDone:f,note:i});')
swap('function Sl({onDone:e}){', 'function Sl({onDone:e,note:vpNote}){')
swap('a&&(0,X.jsx)(`div`,{className:`err`,role:`alert`,children:a}),(0,X.jsx)(`label`,{className:`sr`,htmlFor:`pin`', '(a||vpNote)&&(0,X.jsx)(`div`,{className:`err`,role:`alert`,children:a||`Il PIN è giusto, ma i dati non si aprono: `+vpNote}),(0,X.jsx)(`label`,{className:`sr`,htmlFor:`pin`')

src = '\n'.join(p.read_text(encoding='utf8') for p in sorted((ROOT / 'aggiunte').glob('*.js')))
for name in re.findall(r'^(?:var|function) (\w+)', src, re.M):
    if re.search(r'(?<![\w$.])' + name + r'(?![\w$])', (A / 'index-VpStaff2.js').read_text(encoding='utf8')):
        raise SystemExit('Nome già usato nel portale: ' + name)
swap('function Gc(', src + '\nfunction Gc(')

(A / 'index-Vp3.js').write_text(js, encoding='utf8')
(A / 'index-Vp3.css').write_text((A / 'index-D1P8OsUv.css').read_text(encoding='utf8') + '\n' + '\n'.join(p.read_text(encoding='utf8') for p in sorted((ROOT / 'aggiunte').glob('*.css'))), encoding='utf8')
html = ROOT / 'sito/index.html'
t = re.sub(r'/assets/index-[\w]+\.js', '/assets/index-Vp3.js', html.read_text(encoding='utf8'))
html.write_text(re.sub(r'/assets/index-[\w]+\.css', '/assets/index-Vp3.css', t), encoding='utf8')
print('ok', len(js))
