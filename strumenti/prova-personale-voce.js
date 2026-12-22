// Prova con dati finti e microfono finto: servire sito/ sulla porta 4181, poi `node strumenti/prova-personale-voce.js [cartella foto]`
const { chromium } = require('playwright'); const assert = require('assert');
const OUT = process.argv[2] || '/tmp', U = 'http://localhost:4181/';
const day = k => new Date(Date.now() + k * 864e5).toISOString().slice(0, 10), no = d => Math.round(Date.parse(d) / 864e5);
const tx = o => ({ vat: 0, debtId: '', notes: '', payments: [], nightId: '', paid: false, account: 'Contanti', category: 'Personale', kind: 'expense', ...o });
const people = ['Anna', 'Bruno', 'Carla', 'Dario'];
const nights = [-56, -49, -42, -35, -28, -21, -14, -7].map((k, i) => ({ id: 'n' + i, date: day(k), name: 'Serata ' + (i + 1), attendees: 100, notes: '' }));
const near15 = d => { let [y, m] = d.split('-').map(Number); m++; if (m > 12) { m = 1; y++; } return `${y}-${String(m).padStart(2, '0')}-15`; };
const fresh = () => {
  const nightStaff = [], transactions = [tx({ id: 'aff', date: day(-4), label: 'Affitto locale', amount: 150000, category: 'Affitto' }), tx({ id: 'sic', date: day(-3), label: 'Idraulico', amount: 20000, category: 'Manutenzione' })];
  nights.forEach((n, i) => people.forEach((name, j) => { const id = `s${i}${j}`, amount = 10000 * (j + 1); nightStaff.push({ id, nightId: n.id, stationId: '', personId: 'p' + j, name, role: 'Bar', amount, paid: false, account: 'Contanti' });
    let on = null; if (j === 0 && near15(n.date) <= day(0)) on = near15(n.date); if (j === 1 && i < 6) on = nights[i % 2 ? i : i + 1].date; if (j === 2 && i < 6) on = day(-56 + i * 9 + 5);
    if (j === 3) nightStaff.at(-1).paid = i < 7;
    if (j === 3) return void transactions.push(tx({ id: 't' + id, date: n.date, label: `${name} · Bar`, amount, nightId: n.id, staffEntryId: id, personId: 'p' + j, paid: i < 7 }));
    nightStaff.at(-1).paid = !!on; transactions.push(tx({ id: 't' + id, date: n.date, label: `${name} · Bar`, amount, nightId: n.id, staffEntryId: id, personId: 'p' + j, paid: !!on, payments: on ? [{ id: 'y' + id, date: on, amount, account: 'Contanti', notes: '' }] : [] })); }));
  return { settings: { openingBalance: 1300000, openingCash: 1000000, openingBank: 300000, openingDate: '2026-01-01', venue: 'Viper Club' }, debts: [], nights, nightStaff, operations: people.map((name, j) => ({ id: 'p' + j, type: 'staff', name, role: 'Bar', date: '2026-01-01' })), transactions };
};
let state = fresh(), rev = 1, dataFail = false, auth = true, aiAsked = [];
const fake = () => { window.__say = []; window.__dico = [];
  class R { start() { setTimeout(() => { const t = window.__dico.shift(); if (t) this.onresult?.({ results: [[{ transcript: t }]] }); else this.onerror?.({ error: 'no-speech' }); setTimeout(() => this.onend?.(), 60); }, 120); } stop() {} abort() { this.onerror?.({ error: 'aborted' }); } }
  window.SpeechRecognition = window.webkitSpeechRecognition = R; window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => [], cancel() {}, speak(u) { window.__say.push(u.text); setTimeout(() => u.onend?.(), 30); } } }); };
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (viewport, scale) => { const c = await b.newContext({ viewport, deviceScaleFactor: scale, locale: 'it-IT' }); await c.addInitScript(fake);
    await c.route('**/api/**', async r => { const u = r.request().url(), m = r.request().method(), j = (o, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.includes('/api/data')) { if (!auth) return j({ error: 'pin' }, 401); if (dataFail) return j({ error: 'Archivio vuoto.' }, 500); if (m === 'PUT') { state = JSON.parse(r.request().postData()).state; rev++; } return j({ state, revision: rev }); }
      if (u.includes('/api/pin')) { auth = true; return j({ ok: true }); }
      if (u.includes('/api/claude')) { if (m === 'GET') return j({ configured: true }); const q = JSON.parse(r.request().postData()); aiAsked.push(q); if (/limite/.test(q.message)) return j({ error: 'Per oggi hai usato le domande.' }, 429); const v = +(/\[(\d+)\][^\n]*Idraulico/.exec(q.situazione) || [])[1]; return j({ reply: 'Domenica conviene provare con un solo barman.', actions: /sistemami/.test(q.message) ? [{ tipo: 'sposta', descrizione: '', centesimi: 0, data: day(9), voce: v }, { tipo: 'sposta', descrizione: '', centesimi: 0, data: day(9), voce: 999 }, { tipo: 'uscita', descrizione: 'Luci', centesimi: 30000, data: day(10), voce: 0 }, { tipo: 'entrata', descrizione: 'Festa', centesimi: 90000, data: day(11), voce: 0 }] : [], revision: rev }); }
      j({}); });
    const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { console.log('avviso:', d.message()); d.accept(); }); return p; };
  const p = await open({ width: 1360, height: 1000 }, 1), w = k => p.waitForTimeout(k || 500), n0 = state.transactions.length;
  // ---- personale: proposte
  await p.goto(U + '#/persone'); await w(1500);
  const g = await p.locator('.vp-guess').innerText(); console.log(g.replace(/\n/g, ' | '));
  assert(/Anna: il 15/.test(g)); assert(/Bruno: ogni 2 settimane/.test(g)); assert(/Carla: quando si può/.test(g)); assert(!/Dario/.test(g));
  await p.screenshot({ path: OUT + '/pers-proposte.png', fullPage: true });
  await p.getByRole('button', { name: /Va bene per tutti/ }).click(); await w();
  const sp = state.preferences.staffPay; assert.equal(sp['id:p0'].day, 15); assert.equal(sp['id:p1'].mode, 'flex'); assert.equal(sp['id:p1'].day, 15 + no(nights[5].date) % 14); assert.equal(sp['id:p2'].mode, 'flex'); assert.equal(sp['id:p2'].nextMonth, true);
  console.log((await p.locator('.vp-groups').innerText()).replace(/\n/g, ' | ')); await p.screenshot({ path: OUT + '/pers-gruppi.png', fullPage: true });
  assert.equal(await p.locator('.vp-group').count(), 4); assert(/proposta: anche oggi/.test(await p.locator('.vp-group', { hasText: 'Carla' }).innerText()));
  // cambio a ogni 2 settimane con data scelta, e la data risulta giusta
  await p.getByRole('button', { name: 'Cambia quando paghi Dario' }).click(); const dr = p.locator('.vp-person', { hasText: 'Dario' }); await dr.getByRole('button', { name: 'Ogni 2 settimane' }).click(); await dr.getByLabel('Prossimo pagamento').fill(day(5)); await dr.getByRole('button', { name: 'Salva' }).click(); await w();
  assert.equal(state.preferences.staffPay['id:p3'].day, 15 + no(day(5)) % 14);
  // proposta in calendario, poi pagamento
  await p.getByRole('button', { name: /Metti la proposta in calendario/ }).click(); await w(); assert(state.paymentPlanner.rules.some(r => r.key.startsWith('transaction:ts') && r.deadline === day(0)));
  await p.getByRole('button', { name: 'Paga Carla' }).click(); await p.locator('.pay-form').getByRole('button', { name: "Registra il pagamento" }).click(); await w(); assert.equal(await p.locator('.vp-group', { hasText: 'Carla' }).count(), 0);
  // ---- calendario: pesco un costo da pagare dentro un giorno
  await p.goto(U + '#/calendario'); await w(1000); await p.locator('button.cal-day:not([disabled])').nth(6).click(); const D = p.locator('.drawer'); await D.getByRole('button', { name: 'Uscita prevista' }).click(); await D.getByRole('button', { name: 'Da quelle da pagare' }).click();
  await D.locator('.vp-picklist label', { hasText: 'Affitto locale' }).click(); await D.locator('.vp-picklist label', { hasText: 'Anna' }).click(); console.log('tasto:', await D.locator('.vp-go').innerText()); await p.screenshot({ path: OUT + '/cal-pesca.png' });
  await D.locator('.vp-go').click(); await w(); const rule = state.paymentPlanner.rules.find(r => r.key === 'transaction:aff'); assert(rule.deadline > day(0)); assert(/Affitto locale/.test(await D.innerText())); assert.equal(state.transactions.length, n0); assert.equal(state.transactions.find(t => t.id === 'aff').amount, 150000);
  await D.getByRole('button', { name: 'Entrata prevista' }).click(); await D.getByRole('button', { name: 'Tavoli', exact: true }).click(); await D.getByRole('button', { name: '+500', exact: true }).click(); await D.locator('.vp-go').click(); await w(); assert(state.cashFlow.entries.some(e => e.label === 'Tavoli' && e.date === rule.deadline && e.direction === 'in')); await p.keyboard.press('Escape');
  // ---- assistente
  await p.locator('.vp-topmic').click(); await w(700); await p.screenshot({ path: OUT + '/ai-fermo.png' });
  const last = async () => (await p.locator('.vp-msg').last().innerText()), type = async t => { await p.getByLabel('Scrivi a Elemento').fill(t); await p.getByRole('button', { name: 'Invia' }).click(); await w(700); return last(); };
  for (const t of ['quanto ho in cassa', 'chi devo pagare?', 'cosa devo pagare questa settimana', 'quanto avrò tra 2 settimane', 'fammi il punto']) console.log('>', t, '\n <', (await type(t)).replace(/\n/g, ' ')); const M = 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(' '), mi = new Date().getUTCMonth();
  const facts = [[`Dimmi quanto devo pagare di personale nel mese di ${M[(mi + 1) % 12]} quindi il personale di ${M[mi]}`, new RegExp(`personale di ${M[mi]} devi ancora`)], [`quanto personale devo pagare a ${M[(mi + 1) % 12]}`, /hai da pagare/], ['quanto devo ad Anna?', /A Anna devi 300/], [`quanto ho incassato a ${M[mi]}`, /Non ho incassi/], ['quanto personale devo pagare questo mese', /devi ancora|hai da pagare/]];
  for (const [t, re] of facts) { const a = await type(t); console.log('>', t, '\n <', a.replace(/\n/g, ' ')); assert(re.test(a)); } assert.equal(aiAsked.length, 0);
  // a voce: aggiungo un'uscita, con conferma
  let k = state.cashFlow.entries.length; await p.evaluate(() => { __dico.push('Aggiungi uscita di 1.250 euro per il fonico venerdì', 'sì conferma'); }); await p.locator('.vp-orb').click(); await w(2500);
  const e = state.cashFlow.entries.at(-1); console.log('a voce:', e.label, e.amount, e.date); assert.equal(state.cashFlow.entries.length, k + 1); assert.equal(e.amount, 125000); assert.equal(e.label, 'Fonico'); assert.equal(new Date(e.date).getUTCDay(), 5); assert.equal(e.direction, 'out');
  // manca l'importo, poi dico no
  await type('metti incasso affitto sala il 15'); assert(/Di quanto/.test(await last())); await type('mille euro'); assert(await p.locator('.vp-confirm').isVisible()); await p.screenshot({ path: OUT + '/ai-conferma.png' }); await p.locator('.vp-confirm').getByRole('button', { name: 'No' }).click(); await w(); assert.equal(state.cashFlow.entries.length, k + 1);
  await type('come posso organizzare meglio il bar la domenica visto che il lavoro è poco?'); assert.equal(aiAsked.length, 1); assert(/barman/.test(await p.locator('.vp-msg.lui').last().innerText())); assert.equal(state.assistant.messages.length, 2);
  console.log('--- situazione\n' + aiAsked[0].situazione + '\n---', aiAsked[0].situazione.length); assert(/Affitto locale/.test(aiAsked[0].situazione)); assert(!/undefined|NaN|\[object|null/.test(aiAsked[0].situazione));
  // azioni di Claude: confermo la prima, salto la seconda, confermo la terza
  k = state.cashFlow.entries.length; const nt = state.transactions.length; await type('sistemami tu le uscite secondo te, perché così non mi torna niente'); assert(/Sposto Idraulico/.test(await last())); assert.equal(state.cashFlow.entries.length, k); await p.screenshot({ path: OUT + '/ai-claude.png' });
  await p.locator('.vp-confirm').getByRole('button', { name: 'Conferma' }).click(); await w(700); assert.equal(state.paymentPlanner.rules.find(r => r.key === 'transaction:sic').deadline, day(9)); assert(/Luci/.test(await last()));
  await p.locator('.vp-confirm').getByRole('button', { name: 'No' }).click(); await w(700); assert(/Festa/.test(await last())); await p.locator('.vp-confirm').getByRole('button', { name: 'Conferma' }).click(); await w(700);
  assert.equal(state.cashFlow.entries.length, k + 1); assert.equal(state.cashFlow.entries.at(-1).label, 'Festa'); assert.equal(state.transactions.length, nt); assert.equal(await p.locator('.vp-confirm').count(), 0);
  assert(/Per oggi hai usato/.test(await type('secondo te perché esiste un limite alle domande che ti faccio ogni giorno?')));
  await p.getByLabel('Scrivi a Elemento').fill('ho pagato Anna 100 euro'); await p.getByRole('button', { name: 'Invia' }).click(); await w(900); assert(/#\/persone/.test(p.url()));
  const m = await open({ width: 390, height: 844 }, 2);
  for (const [h, f] of [['persone', 'tel-pers'], ['assistente', 'tel-ai'], ['calendario', 'tel-cal2']]) { await m.goto(U + '#/' + h); await m.reload(); await m.waitForTimeout(1300);
    if (h === 'calendario') { await m.getByRole('button', { name: 'Uscita prevista' }).click(); await m.getByRole('button', { name: 'Da quelle da pagare' }).click(); } if (h === 'persone') await m.getByRole('button', { name: /^Cambia quando paghi/ }).first().click();
    await m.waitForTimeout(300); const W = await m.evaluate(() => document.documentElement.scrollWidth); console.log(h, 'larghezza', W); assert.equal(W, 390); await m.screenshot({ path: `${OUT}/${f}.png`, fullPage: h !== 'assistente' }); }
  // PIN giusto ma dati che non si aprono: adesso lo dice
  auth = false; dataFail = true; await m.reload(); await m.waitForTimeout(900); await m.locator('#pin').fill('123456'); await m.waitForTimeout(700); const er = await m.locator('.login .err').innerText(); console.log(er); assert(/Archivio vuoto/.test(er)); dataFail = false; await m.locator('#pin').fill(''); await m.locator('#pin').fill('123456'); await m.waitForTimeout(1200); assert.equal(await m.locator('.login').count(), 0);
  console.log('errori', errs); assert.equal(errs.length, 0); await b.close(); console.log('TUTTO OK');
})().catch(e => { console.error(e); process.exit(1); });
