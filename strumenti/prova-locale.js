const { chromium } = require('playwright');
const tx = (o) => ({ vat: 0, debtId: '', notes: '', payments: [], nightId: '', paid: true, account: 'Banca', category: 'Altro', ...o });
let state = { settings: { openingBalance: 0, openingDate: '2026-10-01', venue: 'Viper Club' }, debts: [],
  nights: [{ id: 'n1', date: '2026-11-07', name: 'Serata Nov', attendees: 100, notes: '' }, { id: 'n2', date: '2026-12-05', name: 'Serata Dic', attendees: 100, notes: '' }],
  nightStaff: [],
  transactions: [ tx({ id: 'i1', date: '2026-11-07', kind: 'income', label: 'Incasso', amount: 1000000, category: 'Incasso', account: 'Contanti', nightId: 'n1' }),
    tx({ id: 'c1', date: '2026-12-09', kind: 'expense', label: 'Bottiglie nuove (carta)', amount: 12000, category: 'Bevande', account: 'Banca' }) ],
  directorCompensation: { enabled: true, beneficiary: 'Jacopo', startDate: '2026-11-01', baseRateBps: 300, debtScope: 'confirmed', debtIds: [], tiers: [] },
  preferences: { consignment: { bottles: [ { id: 'b1', name: 'Montenegro', photo: '', cost: 1295, pctBps: 1000, qty: 4, active: true, added: '' }, { id: 'b2', name: 'Bombay Citron', photo: '', cost: 1090, pctBps: 1000, qty: 2, active: true, added: '' }, { id: 'b3', name: 'Belvedere', photo: '', cost: 2650, pctBps: 1000, qty: 4, active: true, added: '' } ], outs: { n2: { b1: 4, b2: 2 } } } } };
let rev = 1;
(async () => { const b = await chromium.launch(); const ctx = await b.newContext({ viewport:{width:1440,height:1100} });
  await ctx.route('**/api/**', async r => { const u=r.request().url(), m=r.request().method();
    if (u.includes('/api/data')) { if (m==='GET') return r.fulfill({ status:200, contentType:'application/json', body: JSON.stringify({ state, revision: rev }) }); const body=JSON.parse(r.request().postData()); state=body.state; rev++; return r.fulfill({ status:200, contentType:'application/json', body: JSON.stringify({ state, revision: rev }) }); }
    r.fulfill({ status:200, contentType:'application/json', body: '{}' }); });
  const p = await ctx.newPage(); const errs=[]; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { console.log('dialog:', d.message()); d.accept(); });
  const cash = async () => (await p.locator('.kpi').allInnerTexts().catch(()=>[])).join(' ');
  // 1) restock
  await p.goto('http://localhost:4180/#/contovendita', { waitUntil: 'load' }); await p.waitForTimeout(2000);
  const card = p.locator('section', { hasText: 'Da ricomprare' }).first();
  console.log('card:', (await card.innerText()).replace(/\n/g,' | '));
  await card.getByRole('button', { name: 'Ho ricomprato' }).click(); await p.waitForTimeout(300);
  await card.getByRole('button', { name: 'più Belvedere' }).click();
  console.log('btn:', await card.getByRole('button', { name: /Conferma/ }).innerText());
  await card.getByRole('button', { name: /Conferma/ }).click(); await p.waitForTimeout(800);
  console.log('qty', state.preferences.consignment.bottles.map(b=>b.name+':'+b.qty).join(' '), 'ricarica', JSON.stringify(state.preferences.consignment.outs._ricarica));
  console.log('card dopo:', (await card.innerText()).replace(/\n/g,' | ').slice(0,200));
  console.log('kpi:', (await cash()).replace(/\n/g,' '));
  await p.screenshot({ path: '/tmp/shot3.png' });
  // 2) compensation offset
  await p.goto('http://localhost:4180/#/cassa'); await p.waitForTimeout(1200); console.log('cassa prima:', (await cash()).replace(/\n/g,' ').slice(0,160));
  await p.goto('http://localhost:4180/#/compenso'); await p.waitForTimeout(1500);
  const reg = p.getByRole('button', { name: /Registra come costo/ }).first(); if (await reg.count()) { await reg.click(); await p.waitForTimeout(800); }
  const off = p.locator('section', { hasText: 'Scala dal compenso' }).first();
  await off.locator('select').selectOption('c1'); await p.waitForTimeout(200);
  console.log('off:', (await off.innerText()).replace(/\n/g,' | ').slice(-260));
  await off.getByRole('button', { name: /dal compenso/ }).click(); await p.waitForTimeout(800);
  const comp = state.transactions.filter(t=>t.directorCompensation); console.log('comp tx', comp.map(t=>[t.amount, JSON.stringify(t.payments.map(x=>[x.amount,x.account,x.date]))]), 'costo c1 esiste?', state.transactions.some(t=>t.id==='c1'));
  console.log('hero:', (await p.locator('.comp-hero').innerText()).replace(/\n/g,' | '));
  await p.screenshot({ path: '/tmp/shot4.png', fullPage: true });
  await p.goto('http://localhost:4180/#/cassa'); await p.waitForTimeout(1200); console.log('cassa dopo:', (await cash()).replace(/\n/g,' ').slice(0,160));
  console.log('errori', errs); await b.close(); })();
