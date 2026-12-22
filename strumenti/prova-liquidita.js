// Prova con dati finti: servire sito/ con `python3 -m http.server 4181`, poi `node strumenti/prova-liquidita.js [cartella foto]`
const { chromium } = require('playwright'); const assert = require('assert');
const OUT = process.argv[2] || '/tmp'; const day = k => new Date(Date.now() + k * 864e5).toISOString().slice(0, 10);
const tx = o => ({ vat: 0, debtId: '', notes: '', payments: [], nightId: '', paid: true, account: 'Banca', category: 'Altro', ...o });
const prevSat = (() => { let d = new Date(); do d = new Date(d - 864e5); while (d.getUTCDay() !== 6); return d.toISOString().slice(0, 10); })();
const fresh = () => ({ settings: { openingBalance: 500000, openingCash: 200000, openingBank: 300000, openingDate: '2026-10-01', venue: 'Viper Club' }, debts: [], nightStaff: [],
  nights: [{ id: 'n1', date: prevSat, name: 'Sabato prova', attendees: 100, notes: '' }],
  transactions: [tx({ id: 'i1', date: prevSat, kind: 'income', label: 'Incasso', amount: 300000, category: 'Incasso', account: 'Contanti', nightId: 'n1' }),
    tx({ id: 'c1', date: prevSat, kind: 'expense', label: 'DJ', amount: 60000, nightId: 'n1', account: 'Contanti' }),
    ...[1, 2, 3, 4, 5].map(i => tx({ id: 'u' + i, date: day(-10 - i), kind: 'expense', label: 'Fornitore ' + i, amount: 12000, paid: false }))] });
let state = fresh(), rev = 1, last = '';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (viewport, scale) => { const ctx = await b.newContext({ viewport, deviceScaleFactor: scale, locale: 'it-IT' });
    await ctx.route('**/api/**', async r => { const u = r.request().url(), m = r.request().method();
      if (u.includes('/api/data')) { if (m === 'PUT') { state = JSON.parse(r.request().postData()).state; rev++; } return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ state, revision: rev }) }); }
      r.fulfill({ contentType: 'application/json', body: '{}' }); });
    const p = await ctx.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { last = d.message(); d.accept(); }); return p; };
  const p = await open({ width: 1440, height: 1000 }, 1); const U = 'http://localhost:4181/';
  const w = () => p.waitForTimeout(500);
  await p.goto(U + '#/cassa'); await p.waitForTimeout(1500);
  // contanti a pezzi: 40 x 50 = 2.000
  await p.getByLabel('pezzi da 50 €').fill('40'); await p.getByLabel('pezzi da 20 €').fill('7'); await p.getByLabel('più 10 €', { exact: true }).click();
  await p.getByLabel('Totale monete €').fill('12,50');
  const row = await p.locator('.vp-pz', { hasText: '50 €' }).first().innerText(); console.log('riga 50:', row.replace(/\n/g, ' '));
  await p.screenshot({ path: OUT + '/cassa-pezzi.png', fullPage: true });
  await p.getByRole('button', { name: 'Salva contanti' }).click(); await w();
  let r = state.cashFlow.reconciliations.at(-1); assert.equal(r.cash, 216250); assert.equal(r.availableBank, 300000); assert.equal(r.cashCount.banknotes[50], 40); assert.equal(r.cashCount.coins, 1250);
  // ripartire dall'ultimo conteggio, monete una per una
  await p.getByRole('button', { name: /Riparti dal conteggio/ }).click(); assert.equal(await p.getByLabel('pezzi da 50 €').inputValue(), '40');
  await p.getByRole('button', { name: 'Conto anche le monete una per una' }).click(); await p.getByLabel('pezzi da 2 €').fill('5'); await p.getByRole('button', { name: 'Salva contanti' }).click(); await w();
  assert.equal(state.cashFlow.reconciliations.at(-1).cash, 216000);
  // banche
  await p.locator('.vp-bank').click(); await p.getByRole('button', { name: 'Aggiungi le mie banche' }).click();
  await p.getByLabel('Nome banca').first().fill('Intesa'); await p.getByLabel('Saldo Intesa').fill('2.500,00'); await p.getByRole('button', { name: '+ SumUp' }).click(); await p.getByLabel('Saldo SumUp').fill('700'); await p.getByRole('button', { name: '+ Revolut' }).click(); await p.getByLabel('Saldo Revolut').fill('-50,5');
  await p.getByRole('button', { name: 'Salva banche' }).click(); await w();
  r = state.cashFlow.reconciliations.at(-1); assert.equal(r.availableBank, 314950); assert.equal(r.cash, 216000); assert.deepEqual(state.preferences.cambusa._banche.map(x => [x.name, x.qty, x.price]), [['Intesa', 1, 250000], ['SumUp', 1, 70000], ['Revolut', 0, 5050]]);
  state.transactions.push(tx({ id: 'new', date: day(0), kind: 'income', label: 'POS', amount: 10000, account: 'Banca' })); await p.reload(); await p.waitForTimeout(1500); await p.locator('.vp-bank').click();
  const bank = await p.locator('section', { has: p.locator('.vp-bank') }).innerText(); console.log('banca:', bank.replace(/\n/g, ' | ')); assert(/da assegnare/.test(bank)); assert(/3\.?249,50/.test(bank));
  await p.screenshot({ path: OUT + '/cassa-banche.png', fullPage: true });
  // bottiglie: le banche non entrano nei suggerimenti
  await p.goto(U + '#/serata/n1'); await p.waitForTimeout(800); assert(!(await p.locator('#ne-bottles').innerHTML().catch(() => '')).includes('Intesa'));
  // calendario
  await p.goto(U + '#/calendario'); await p.waitForTimeout(1000);
  await p.getByRole('button', { name: 'Entrata prevista' }).click(); await p.getByRole('button', { name: 'Serata sabato', exact: true }).click(); await p.getByRole('button', { name: 'Ogni settimana' }).click();
  await p.screenshot({ path: OUT + '/cal-incasso.png', fullPage: true });
  console.log('tasto:', await p.locator('.vp-go').innerText()); await p.locator('.vp-go').click(); await w();
  let es = state.cashFlow.entries; assert.equal(es.filter(e => e.direction === 'in' && e.amount === 300000).length, 4); assert.equal(es.filter(e => e.direction === 'out' && e.amount === 60000).length, 4); assert(es.every(e => new Date(e.date).getUTCDay() === 6));
  // stesso incasso due volte: non si duplica
  await p.getByRole('button', { name: 'Entrata prevista' }).click(); await p.getByRole('button', { name: 'Serata sabato', exact: true }).click(); assert(await p.locator('.vp-go').isDisabled()); await p.getByRole('button', { name: 'Entrata prevista' }).click();
  await p.getByRole('button', { name: 'Uscita prevista' }).click(); await p.getByRole('button', { name: 'Affitto', exact: true }).click(); await p.getByRole('button', { name: '+1000' }).click(); await p.getByRole('button', { name: '+500' }).click(); await p.getByRole('button', { name: '1 del mese' }).click(); await p.getByRole('button', { name: 'Ogni mese' }).click(); await p.locator('.vp-go').click(); await w();
  const aff = state.cashFlow.entries.filter(e => e.label === 'Affitto'); assert.equal(aff.length, 6); assert(aff.every(e => e.date.endsWith('-01') && e.amount === 150000 && e.certainty === 'certain'));
  await p.locator('.vp-week').evaluateAll(d => d.forEach(x => x.open = true)); await w(); await p.screenshot({ path: OUT + '/cal-settimane.png', fullPage: true });
  // modifica e tolgo la serie
  await p.locator('button.vp-move', { hasText: 'Affitto' }).first().click(); await p.locator('.vp-edit').getByLabel('Importo €').fill('1.200'); await p.locator('.vp-edit').getByRole('button', { name: 'Salva', exact: true }).click(); await w(); assert.equal(state.cashFlow.entries.filter(e => e.amount === 120000).length, 1);
  await p.locator('button.vp-move', { hasText: 'Affitto' }).first().click(); await p.locator('.vp-edit').getByRole('button', { name: /Togli anche/ }).click(); await w(); assert.equal(state.cashFlow.entries.filter(e => e.label === 'Affitto').length, 0); assert.equal(state.cashFlow.entries.length, 8);
  // dal giorno
  await p.locator('button.cal-day').nth(1).click(); await p.locator('.drawer').getByRole('button', { name: 'Uscita prevista' }).click(); await p.locator('.drawer').getByRole('button', { name: 'Altro', exact: true }).click(); await p.getByLabel('Descrizione').fill('Riparazione'); await p.locator('.drawer').getByRole('button', { name: '+100', exact: true }).click(); await p.screenshot({ path: OUT + '/cal-giorno.png' }); await p.locator('.drawer .vp-go').click(); await w(); assert(state.cashFlow.entries.some(e => e.label === 'Riparazione' && e.amount === 10000)); await p.keyboard.press('Escape');
  await p.getByRole('button', { name: 'Completo' }).click(); await w(); assert(await p.getByText('Liquidità giorno per giorno').isVisible()); await p.screenshot({ path: OUT + '/cal-completo.png' });
  assert.equal(state.transactions.length, 8); 
  // assistente: com'è andata una serata
  await p.goto(U + '#/assistente'); await w(); for (const t of ["com'è andata l'ultima serata?", 'quanto ho incassato sabato?']) { await p.getByLabel('Scrivi a Elemento').fill(t); await p.getByRole('button', { name: 'Invia' }).click(); await w(); const a = await p.locator('.vp-msg.lui').last().innerText(); console.log(a.replace(/\n/g, ' ')); assert(/Sabato prova.*incasso netto 3000.*costi 600.*risultato/.test(a)); }
  // telefono
  const m = await open({ width: 390, height: 844 }, 2);
  for (const [h, f] of [['cassa', 'tel-cassa'], ['calendario', 'tel-cal']]) { await m.goto(U + '#/' + h); await m.reload(); await m.waitForTimeout(1300); if (h === 'calendario') { await m.getByRole('button', { name: 'Entrata prevista' }).click(); await m.getByRole('button', { name: 'Serata sabato', exact: true }).click(); } else await m.locator('.vp-bank').click(); await m.waitForTimeout(300); console.log(h, 'larghezza', await m.evaluate(() => document.documentElement.scrollWidth)); await m.screenshot({ path: `${OUT}/${f}.png`, fullPage: true }); }
  // cassa mai divisa: chiede anche la banca
  state = { ...fresh(), settings: { openingBalance: 500000, openingDate: '2026-10-01', venue: 'Viper Club' } }; await p.goto(U + '#/cassa'); await p.reload(); await p.waitForTimeout(1200); await p.getByLabel('pezzi da 50 €').fill('2'); await p.getByRole('button', { name: 'Salva contanti' }).click(); await w(); assert(/anche il saldo della banca/.test(last));
  console.log('errori', errs); assert.equal(errs.length, 0); await b.close(); console.log('TUTTO OK');
})().catch(e => { console.error(e); process.exit(1); });
