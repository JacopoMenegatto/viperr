// Prova di acconti, copertura e banconote con dati finti: servire sito/ sulla porta 4181, poi `node strumenti/prova-acconti.js [cartella foto]`
const { chromium } = require('playwright'); const assert = require('assert');
const OUT = process.argv[2] || '/tmp', U = 'http://localhost:4181/', day = k => new Date(Date.now() + k * 864e5).toISOString().slice(0, 10);
const tx = o => ({ vat: 0, debtId: '', notes: '', payments: [], nightId: '', paid: true, account: 'Banca', category: 'Altro', ...o });
const en = o => ({ nightId: '', notes: '', certainty: 'certain', direction: 'out', ...o });
let state = { settings: { openingBalance: 50000, openingCash: 30000, openingBank: 20000, openingDate: '2026-10-01', venue: 'Viper Club' }, debts: [], nightStaff: [],
  nights: [{ id: 'f', date: day(6), name: 'Festa Luca', attendees: 0, notes: '' }],
  transactions: [tx({ id: 'b', date: day(-2), kind: 'expense', label: 'Bolletta', amount: 40000, paid: false })],
  cashFlow: { entries: [en({ id: 'x1', date: day(6), label: 'Serata sabato', direction: 'in', amount: 300000, certainty: 'possible' }), en({ id: 'x2', date: day(6), label: 'Costi serata sabato', amount: 60000, certainty: 'possible' })], reconciliations: [] } }, rev = 1, dlg = '';
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (viewport, scale) => { const c = await b.newContext({ viewport, deviceScaleFactor: scale, locale: 'it-IT' });
    await c.route('**/api/**', async r => { const u = r.request().url(); if (u.includes('/api/data')) { if (r.request().method() === 'PUT') { state = JSON.parse(r.request().postData()).state; rev++; } return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ state, revision: rev }) }); } r.fulfill({ contentType: 'application/json', body: '{}' }); });
    const p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { dlg = d.message(); d.accept(); }); return p; };
  const p = await open({ width: 1360, height: 1000 }, 1), w = k => p.waitForTimeout(k || 450), flat = async l => (await l.innerText()).replace(/\s+/g, ' ');
  // banconote: conteggio, poi si vedono per taglio in Cassa e in Oggi
  await p.goto(U + '#/cassa'); await w(1300); assert(/Conta una volta/.test(await flat(p.locator('.vp-notes'))));
  await p.getByLabel('pezzi da 50 €').fill('4'); await p.getByLabel('pezzi da 20 €').fill('5'); await p.getByRole('button', { name: 'Salva contanti' }).click(); await w();
  let n = await flat(p.locator('.vp-notes')); console.log(n); assert(/50 € × 4 200 €/.test(n)); assert(/20 € × 5 100 €/.test(n)); await p.screenshot({ path: OUT + '/note-cassa.png', fullPage: true });
  // acconto con costi sicuri e forse
  await p.goto(U + '#/acconti'); await w(600); const D = p.locator('.vp-dep'), go = D.locator('.vp-go'); await D.getByRole('button', { name: /Festa Luca/ }).click();
  assert(/Serata sabato/.test(await flat(D.locator('.vp-clash')))); await D.locator('.vp-clash input').check();
  await D.getByLabel('Acconto €').fill('500'); await D.getByLabel('Saldo da prendere €').fill('1.000');
  await D.getByRole('button', { name: '+ DJ' }).click(); await D.getByLabel('Costo DJ €').fill('300'); await D.getByRole('button', { name: '+ SIAE' }).click(); await D.getByLabel('Costo SIAE €').fill('250'); await D.getByRole('button', { name: '+ Altro' }).click(); assert(await go.isDisabled());
  await D.getByLabel('Nome del costo').fill('Torta'); await D.getByLabel('Costo Torta €').fill('100'); await D.locator('.vp-cost', { hasText: 'lo paghi' }).nth(2).getByRole('button', { name: 'Forse' }).click(); await D.getByLabel('Quando paghi DJ').fill(day(3));
  console.log(await flat(D.locator('.vp-sum'))); assert(/mancano 50 € per i costi sicuri, 150 €/.test(await flat(D.locator('.vp-sum')))); await p.screenshot({ path: OUT + '/acc-form.png', fullPage: true }); await go.click(); await w();
  let a = state.transactions.find(t => t.category === 'Acconto serata'), es = state.cashFlow.entries; assert.equal(a.amount, 50000); assert.equal(a.date, day(0)); assert.equal(a.nightId, 'f'); assert.equal(a.account, 'Contanti');
  assert(!es.some(e => /^x/.test(e.id))); assert.equal(es.length, 4); assert(es.every(e => e.nightId === 'f')); assert.equal(es.find(e => /^Torta/.test(e.label)).certainty, 'possible'); assert.equal(es.find(e => /^DJ/.test(e.label)).date, day(3));
  // copertura: 500+500 oggi, bolletta 400 arretrata, DJ 300, poi saldo 1000, SIAE 250, torta 100
  const C = p.locator('.vp-cover'); let c = await flat(C); console.log(c); assert(/Copri tutto 1050 €/.test(c)); assert(/Bolletta ✓ coperta · arretrato/.test(c)); await p.screenshot({ path: OUT + '/acc-pagina.png', fullPage: true });
  // il saldo diventa «forse»: senza contarlo manca qualcosa
  const N = p.locator('section', { has: p.getByRole('heading', { name: 'Festa Luca' }) }); console.log(await flat(N)); assert(/SIAE .*coperto per 200 €, mancano 50 €/.test(await flat(N)));
  await N.locator('button.vp-move', { hasText: 'Saldo' }).click(); await N.locator('.vp-edit').getByRole('button', { name: 'Forse' }).click(); await N.locator('.vp-edit').getByRole('button', { name: 'Salva' }).click(); await w();
  c = await flat(C); console.log(c); assert(/Ti mancano 50 €/.test(c)); assert(/Torta · Festa Luca copri 50 €, mancano 50 € · forse/.test(c)); await C.getByRole('button', { name: 'Conta costi forse' }).click(); assert(/Copri tutto 950 €/.test(await flat(C))); await C.getByRole('button', { name: 'Conta costi forse' }).click(); await C.getByRole('button', { name: 'Conta entrate forse' }).click(); assert(/Copri tutto 1050 €/.test(await flat(C)));
  // dopo l'acconto in contanti: le banconote dicono che ci sono 500 da ricontare, anche in Oggi
  await p.goto(U + '#/cruscotto'); await w(600); n = await flat(p.locator('.vp-notes')); console.log(n); assert(/sono entrati 500 €/.test(n)); assert(/Totale contanti 800 €/.test(n)); await p.screenshot({ path: OUT + '/note-oggi.png', fullPage: true });
  // secondo acconto: il saldo scende da solo
  await p.getByRole('link', { name: 'Ho preso un acconto' }).click(); await w(600); await D.getByRole('button', { name: /Festa Luca/ }).click(); await D.getByLabel('Acconto €').fill('400'); await D.getByRole('button', { name: 'Banca', exact: true }).click(); await go.click(); await w();
  assert.equal(state.cashFlow.entries.filter(e => e.direction === 'in' && e.status === 'planned').length, 1); assert.equal(state.cashFlow.entries.find(e => e.direction === 'in').amount, 60000); assert.equal(state.cashFlow.entries.find(e => e.direction === 'in').certainty, 'possible');
  // pago il DJ: diventa un costo vero e la previsione si chiude
  await N.locator('button.vp-move', { hasText: 'DJ' }).click(); await N.locator('.vp-edit').getByRole('button', { name: 'Pagato in contanti' }).click(); await w(); let dj = state.transactions.find(t => t.label === 'DJ'); assert.equal(dj.amount, 30000); assert.equal(dj.category, 'DJ e artisti'); assert.equal(dj.paid, true); assert.equal(state.cashFlow.entries.find(e => /^DJ/.test(e.label)).status, 'completed');
  // serata nuova, solo costi
  await D.getByRole('button', { name: '+ Nuova serata' }).click(); await D.getByLabel('Nome', { exact: true }).fill('Laurea Sara'); await D.getByLabel('Giorno', { exact: true }).fill(day(12)); await D.getByRole('button', { name: '+ Personale' }).click(); await D.getByLabel('Costo Personale €').fill('200'); await go.click(); await w(); assert(state.nights.some(x => x.name === 'Laurea Sara')); assert.equal(state.transactions.length, 4);
  // sposto la data della serata: le previsioni di quel giorno la seguono; l'incasso finale non tocca l'acconto
  state.nights.find(x => x.id === 'f').date = day(0); state.cashFlow.entries.forEach(e => { if (e.nightId === 'f' && e.status === 'planned') e.date = day(0); }); await p.goto(U + '#/serata/f'); await p.reload(); await w(1300);
  assert(/totale compreso l'acconto/.test(await flat(p.locator('main')))); await p.screenshot({ path: OUT + '/acc-serata.png', fullPage: true });
  const cash = p.locator('label.field', { hasText: 'Contanti €' }).locator('input'), salva = p.getByRole('button', { name: /^Salva/ }).first();
  await cash.fill('100'); await salva.click(); await w(); assert(/già registrato 500 €/.test(await flat(p.locator('main'))));
  await cash.fill('1100'); await salva.click(); await w(); const inc = state.transactions.filter(t => t.kind === 'income' && t.nightId === 'f' && t.account === 'Contanti').map(t => t.amount).sort((x, y) => x - y); assert.deepEqual(inc, [50000, 60000]); assert(!state.cashFlow.entries.some(e => e.nightId === 'f' && e.direction === 'in' && e.status === 'planned'));
  const m = await open({ width: 390, height: 844 }, 2);
  for (const [h, f] of [['acconti', 'tel-acc'], ['cruscotto', 'tel-oggi'], ['cassa', 'tel-note']]) { await m.goto(U + '#/' + h); await m.reload(); await m.waitForTimeout(1200); if (h === 'acconti') { await m.getByRole('button', { name: /Laurea Sara/ }).click(); await m.getByLabel('Acconto €').fill('300'); await m.getByRole('button', { name: '+ DJ' }).click(); await m.getByLabel('Costo DJ €').fill('150'); } const W = await m.evaluate(() => document.documentElement.scrollWidth); console.log(h, 'larghezza', W); assert.equal(W, 390); await m.screenshot({ path: `${OUT}/${f}.png`, fullPage: true }); }
  console.log('errori', errs); assert.equal(errs.length, 0); await b.close(); console.log('TUTTO OK');
})().catch(e => { console.error(e); process.exit(1); });
