// Acconti delle serate, costi previsti e «cosa riesco a coprire»; contanti divisi per banconota.
// L'acconto è un incasso vero del giorno in cui lo prendi, legato alla serata con nightId.
// Quello che manca e i costi sono previsioni (cashFlow.entries) legate alla stessa serata.
var vpAcc = `Acconto serata`;
var vpIsAcc = t => t.kind === `income` && t.category === vpAcc;
var vpAccOf = (s, id) => s.transactions.filter(t => vpIsAcc(t) && t.nightId === id);
var vpPlanOf = (s, id) => s.cashFlow.entries.filter(x => x.nightId === id && x.status === `planned` && x.sourceType === `manual`);
// Serata con solo l'acconto e un saldo ancora atteso: l'incasso non è completo.
var vpOnlyAcc = (s, id) => { let i = s.transactions.filter(t => t.kind === `income` && t.nightId === id); return i.length > 0 && i.every(vpIsAcc) && vpPlanOf(s, id).some(x => x.direction === `in`); };
var vpCosti = [[`DJ`, `DJ e artisti`], [`Personale`, `Personale`], [`Bevande`, `Fornitori`], [`Sicurezza`, `Sicurezza`], [`SIAE`, `Imposte e oneri`], [`Luci e audio`, `Fornitori`], [`Pubblicità`, `Marketing`], [`Affitto`, `Affitto`], [`Altro`, `Altro costo`]];
var vpShort = x => x.label.split(` · `)[0];
var vpBySure = (a, b) => (b.certainty === `certain`) - (a.certainty === `certain`) || a.date.localeCompare(b.date);

// Usa i soldi in ordine di data; nello stesso giorno prima i costi sicuri. Quello che resta scoperto aspetta le entrate dopo.
function vpCover(s, days, maybeIn, maybeOut) {
  let c = ga(s, days), money = c.start, wait = [], items = [], rows = [], total = c.start;
  for (let r of c.rows) {
    let ins = r.ins.filter(m => maybeIn || m.certain), outs = r.outs.filter(m => maybeOut || m.certain).sort((a, b) => b.certain - a.certain || b.amount - a.amount).map(m => ({ m, got: 0, due: r.date, done: `` }));
    money += W(ins, m => m.amount); total += W(ins, m => m.amount) - W(outs, x => x.m.amount); wait.push(...outs); items.push(...outs);
    while (wait.length && money > 0) { let x = wait[0], pay = Math.min(money, x.m.amount - x.got); x.got += pay; money -= pay; if (x.got < x.m.amount) break; x.done = r.date; wait.shift(); }
    (ins.length || outs.length) && rows.push({ date: r.date, ins, outs, close: total });
  }
  let need = W(items, x => x.m.amount), got = W(items, x => x.got);
  return { start: c.start, rows, items, need, got, miss: need - got, end: total };
}
// Con i soli soldi della serata: quali suoi costi copre.
function vpCoverNight(costs, money) { return [...costs].sort(vpBySure).map(x => { let got = Math.max(0, Math.min(money, x.amount)); money -= got; return { x, got }; }); }

function VpSure({ on, set, a = `Sicuro`, b = `Forse` }) {
  return vpEl(`div`, { className: `seg small vp-sure` }, vpEl(`button`, { type: `button`, className: on ? `on` : ``, 'aria-pressed': on, onClick: () => set(!0) }, a), vpEl(`button`, { type: `button`, className: on ? `` : `on`, 'aria-pressed': !on, onClick: () => set(!1) }, b));
}

function VpDeposit({ s, save }) {
  let t = G(), nights = s.nights.filter(n => n.date >= t).sort((a, b) => a.date.localeCompare(b.date)), [all, setAll] = (0, h.useState)(!1);
  let blank = { id: ``, name: ``, date: ``, got: ``, account: `Contanti`, rest: ``, restDate: ``, restSure: !0, costs: [], drop: !1 };
  let [f, setF] = (0, h.useState)(blank), [busy, setBusy] = (0, h.useState)(!1), up = p => setF(o => ({ ...o, ...p }));
  let isNew = f.id === `nuova`, night = nights.find(n => n.id === f.id), name = isNew ? f.name.trim() : night?.name || ``, date = isNew ? f.date : night?.date || ``;
  let had = night ? W(vpAccOf(s, night.id), x => x.amount) : 0, plan = night ? vpPlanOf(s, night.id) : [], oldRest = plan.filter(x => x.direction === `in`), restWas = W(oldRest, x => x.amount);
  let got = Math.max(0, vpCents(f.got)), restAuto = Math.max(0, restWas - got), rest = f.rest === `` ? restAuto : Math.max(0, vpCents(f.rest)), restDate = f.restDate || oldRest[0]?.date || date;
  let costs = f.costs.map(c => ({ ...c, cents: Math.max(0, vpCents(c.amount)), label: c.what === `Altro` ? c.name.trim() : c.what, day: c.date || date }));
  let clash = date ? s.cashFlow.entries.filter(x => x.status === `planned` && x.sourceType === `manual` && !x.nightId && x.date === date && /^(Serata|Costi serata) /.test(x.label)) : [];
  let pick = n => { let o = vpPlanOf(s, n.id).filter(x => x.direction === `in`); setF({ ...blank, id: n.id, restSure: o.length ? o[0].certainty === `certain` : !0 }); };
  let addCost = what => { let prev = s.cashFlow.entries.filter(x => x.nightId && x.direction === `out` && vpShort(x) === what).at(-1); up({ costs: [...f.costs, { id: crypto.randomUUID(), what, name: ``, amount: prev ? vpInput(prev.amount) : ``, sure: !0, date: `` }] }); };
  let setCost = (id, p) => up({ costs: f.costs.map(c => c.id === id ? { ...c, ...p } : c) });
  let sure = W([...costs.filter(c => c.sure).map(c => c.cents), ...plan.filter(x => x.direction === `out` && x.certainty === `certain`).map(x => x.amount)], x => x), may = W([...costs.filter(c => !c.sure).map(c => c.cents), ...plan.filter(x => x.direction === `out` && x.certainty !== `certain`).map(x => x.amount)], x => x);
  let cash = had + got, restChanged = rest !== restWas || (rest > 0 && oldRest.length > 0 && (restDate !== oldRest[0].date || f.restSure !== (oldRest[0].certainty === `certain`)));
  let why = !f.id ? `Scegli la serata` : isNew && !name ? `Scrivi il nome della serata` : !date ? `Scegli il giorno della serata` : date < t ? `Il giorno è già passato` : costs.some(c => !c.label) ? `Scrivi cos'è il costo` : costs.some(c => !c.cents) ? `Metti l'importo di ogni costo` : costs.some(c => c.day < t) || (rest > 0 && restDate < t) ? `C'è una data già passata` : !got && !costs.length && !restChanged ? `Metti l'acconto o un costo` : ``;
  let go = () => vpTry(setBusy, async () => {
    let next = structuredClone(s), id = night?.id || crypto.randomUUID(), mk = (d, l, r, a, ok) => Cr.parse({ id: crypto.randomUUID(), nightId: id, date: d, label: `${l} · ${name}`.slice(0, 180), direction: r, amount: a, certainty: ok ? `certain` : `possible`, notes: `Prevista con l'acconto` });
    if (isNew) next.nights.push({ id, date, name, attendees: 0, notes: `` });
    if (got) next.transactions.push({ id: crypto.randomUUID(), date: t, kind: `income`, label: `Acconto · ${name}`.slice(0, 180), amount: got, vat: 0, category: vpAcc, account: f.account, paid: !0, nightId: id, debtId: ``, notes: ``, payments: [] });
    if (restChanged) { let ids = new Set(oldRest.map(x => x.id)); next.cashFlow.entries = next.cashFlow.entries.filter(x => !ids.has(x.id)); rest > 0 && next.cashFlow.entries.push(mk(restDate, `Saldo`, `in`, rest, f.restSure)); }
    for (let c of costs) next.cashFlow.entries.push(mk(c.day, c.label, `out`, c.cents, c.sure));
    if (f.drop) { let ids = new Set(clash.map(x => x.id)); next.cashFlow.entries = next.cashFlow.entries.filter(x => !ids.has(x.id)); }
    if (await save(U.parse(next), got ? `Acconto di ${Y(got)} registrato` : `${name}: aggiornata`)) setF(blank);
  });
  let chip = (on, text, click, key) => vpEl(`button`, { key: key || text, type: `button`, className: `chip vp-chip` + (on ? ` on` : ``), 'aria-pressed': !!on, onClick: click }, text);
  return vpEl(`section`, { className: `card vp-dep` },
    vpHead(je, `Ho preso un acconto`, `oppure solo i costi`),
    vpEl(`div`, { className: `vp-step`, style: { marginTop: 4 } }, `Per quale serata?`),
    vpEl(`div`, { className: `vp-chips` }, chip(isNew, `+ Nuova serata`, () => setF({ ...blank, id: `nuova` })), (all ? nights : nights.slice(0, 6)).map(n => chip(f.id === n.id, `${n.name} · ${vpDay(n.date)}`, () => pick(n), n.id)), nights.length > 6 && !all && vpEl(`button`, { className: `link`, onClick: () => setAll(!0) }, `Vedi tutte`)),
    isNew && vpEl(`div`, { className: `vp-pair`, style: { marginTop: 8 } }, vpEl(`label`, { className: `field` }, vpEl(`span`, null, `Nome`), vpEl(`input`, { maxLength: 100, placeholder: `es. Compleanno Luca`, value: f.name, onChange: x => up({ name: x.target.value }) })), vpEl(`label`, { className: `field` }, vpEl(`span`, null, `Giorno`), vpEl(`input`, { type: `date`, min: t, value: f.date, onChange: x => up({ date: x.target.value }) }))),
    f.id && vpEl(h.Fragment, null,
      clash.length > 0 && vpEl(`label`, { className: `vp-clash` }, vpEl(`input`, { type: `checkbox`, checked: f.drop, onChange: x => up({ drop: x.target.checked }) }), vpEl(`span`, null, `Quel giorno hai già in calendario ${vpList(clash.map(x => `${x.label} ${x.direction === `in` ? `+` : `−`}${Y(x.amount)}`))}. Spunta per toglierle, così non le conti due volte.`)),
      vpEl(`div`, { className: `vp-step` }, `Quanto hai preso oggi?`, had > 0 && vpEl(`small`, null, `avevi già preso ${Y(had)}`)),
      vpEl(`div`, { className: `vp-amount` }, vpEl(`label`, { className: `field` }, vpEl(`input`, { className: `money`, inputMode: `decimal`, placeholder: `0 €`, 'aria-label': `Acconto €`, value: f.got, onChange: x => up({ got: x.target.value }) })),
        vpEl(`div`, { className: `vp-chips` }, [`Contanti`, `Banca`].map(k => chip(f.account === k, k, () => up({ account: k }))), [100, 500].map(k => chip(!1, `+` + k, () => up({ got: vpInput(got + k * 100) }))))),
      vpEl(`div`, { className: `vp-step` }, `Quanto devi ancora prendere?`, vpEl(`small`, null, `il saldo, se c'è`)),
      vpEl(`div`, { className: `vp-pair` }, vpEl(`label`, { className: `field` }, vpEl(`input`, { inputMode: `decimal`, placeholder: restAuto ? vpInput(restAuto) : `0 €`, 'aria-label': `Saldo da prendere €`, value: f.rest, onChange: x => up({ rest: x.target.value }) })), vpEl(`label`, { className: `field` }, vpEl(`input`, { type: `date`, min: t, 'aria-label': `Giorno del saldo`, value: restDate, onChange: x => up({ restDate: x.target.value }) }))),
      rest > 0 && vpEl(`div`, { style: { marginTop: 8 } }, vpEl(VpSure, { on: f.restSure, set: v => up({ restSure: v }) })),
      vpEl(`div`, { className: `vp-step` }, `Che costi avrai?`, vpEl(`small`, null, `tocca per aggiungere`)),
      vpEl(`div`, { className: `vp-chips` }, vpCosti.map(([k]) => chip(!1, `+ ` + k, () => addCost(k)))),
      costs.map(c => vpEl(`div`, { key: c.id, className: `vp-cost` },
        vpEl(`div`, { className: `vp-costtop` }, c.what === `Altro` ? vpEl(`input`, { autoFocus: !0, maxLength: 80, placeholder: `Cos'è?`, 'aria-label': `Nome del costo`, value: c.name, onChange: x => setCost(c.id, { name: x.target.value }) }) : vpEl(`b`, null, c.what),
          vpEl(`input`, { className: `r`, inputMode: `decimal`, placeholder: `0 €`, 'aria-label': `Costo ${c.label || `altro`} €`, value: c.amount, onChange: x => setCost(c.id, { amount: x.target.value }) }),
          vpEl(`button`, { type: `button`, className: `icon-btn`, 'aria-label': `Togli ${c.label || `costo`}`, onClick: () => up({ costs: f.costs.filter(x => x.id !== c.id) }) }, vpEl(at, { size: 14 }))),
        vpEl(`div`, { className: `vp-costbot` }, vpEl(VpSure, { on: c.sure, set: v => setCost(c.id, { sure: v }) }), vpEl(`label`, null, `lo paghi `, vpEl(`input`, { type: `date`, min: t, className: `vp-date`, 'aria-label': `Quando paghi ${c.label || `il costo`}`, value: c.day, onChange: x => setCost(c.id, { date: x.target.value }) }))))),
      (sure > 0 || may > 0) && vpEl(`div`, { className: `vp-sum` },
        vpEl(`p`, null, `Con ${had ? `gli acconti` : `l'acconto`} (${Y(cash)}) `, cash >= sure + may ? vpEl(`b`, { className: `pos` }, `copri tutti i costi e avanzano ${Y(cash - sure - may)}`) : cash >= sure ? vpEl(`b`, { className: `pos` }, `copri i costi sicuri; per quelli forse mancano ${Y(sure + may - cash)}`) : vpEl(`b`, { className: `neg` }, `ti mancano ${Y(sure - cash)} per i costi sicuri${may ? `, ${Y(sure + may - cash)} con quelli forse` : ``}`)),
        rest > 0 && vpEl(`p`, null, `Quando prendi il saldo: ${cash + rest >= sure + may ? `restano` : `mancano`} `, vpEl(`b`, { className: `num ` + (cash + rest >= sure + may ? `pos` : `neg`) }, Y(Math.abs(cash + rest - sure - may))))),
      vpEl(`button`, { className: `btn primary vp-go`, disabled: busy || !!why, onClick: go }, vpEl(O, { size: 16 }), why || (got ? `Registra ${Y(got)} in ${f.account === `Contanti` ? `contanti` : `banca`}${costs.length ? ` e ${costs.length} ${costs.length === 1 ? `costo` : `costi`}` : ``}` : `Salva`))));
}

/* Una previsione della serata: si cambia, si segna pagata o si toglie. */
function VpPlanRow({ s, save, x, got }) {
  let [e, setE] = (0, h.useState)(null), [busy, setBusy] = (0, h.useState)(!1), out = x.direction === `out`, sure = x.certainty === `certain`, late = x.date < G();
  let pay = account => vpTry(setBusy, async () => {
    let next = structuredClone(s), i = next.cashFlow.entries.find(k => k.id === x.id), amount = e ? vpCents(e.amount) : x.amount; if (!(amount > 0)) throw Error(`Metti l'importo.`);
    i.status = `completed`; let base = { id: crypto.randomUUID(), date: G(), amount, vat: 0, account, paid: !0, nightId: x.nightId, debtId: ``, notes: ``, payments: [] };
    next.transactions.push(out ? { ...base, kind: `expense`, label: vpShort(x), category: vpCosti.find(c => c[0] === vpShort(x))?.[1] || `Altro costo` } : { ...base, kind: `income`, label: x.label.replace(/^Saldo/, `Saldo acconto`), category: vpAcc });
    await save(U.parse(next), `${vpShort(x)}: ${out ? `pagato` : `incassato`} ${Y(amount)}`);
  });
  return vpEl(`div`, null,
    vpEl(`button`, { className: `vp-move`, 'aria-expanded': !!e, onClick: () => setE(e ? null : { amount: vpInput(x.amount), date: x.date, sure }) },
      vpEl(`span`, null, vpShort(x), vpEl(`small`, null, `${vpDay(x.date)} · ${sure ? `sicuro` : `forse`}${late ? ` · data passata` : ``}`), out && vpEl(`small`, { className: got >= x.amount ? `pos` : got > 0 ? `vp-warn` : `neg` }, got >= x.amount ? `coperto dall'acconto` : got > 0 ? `coperto per ${Y(got)}, mancano ${Y(x.amount - got)}` : `non coperto dall'acconto`)),
      vpEl(`b`, { className: `num ` + (out ? `neg` : `pos`) }, (out ? `−` : `+`) + Y(x.amount))),
    e && vpEl(`div`, { className: `vp-edit` },
      vpEl(`div`, { className: `vp-pair` }, vpEl(`label`, { className: `field` }, vpEl(`span`, null, `Importo €`), vpEl(`input`, { inputMode: `decimal`, value: e.amount, onChange: k => setE({ ...e, amount: k.target.value }) })), vpEl(`label`, { className: `field` }, vpEl(`span`, null, `Giorno`), vpEl(`input`, { type: `date`, min: G(), value: e.date, onChange: k => setE({ ...e, date: k.target.value }) }))),
      vpEl(`div`, { style: { marginTop: 8 } }, vpEl(VpSure, { on: e.sure, set: v => setE({ ...e, sure: v }) })),
      vpEl(`div`, { className: `vp-chips`, style: { marginTop: 8 } },
        vpEl(`button`, { className: `btn sm primary`, disabled: busy || vpCents(e.amount) <= 0 || !e.date || e.date < G(), onClick: () => vpTry(setBusy, async () => { await save(Na(s, { ...x, amount: vpCents(e.amount), date: e.date, certainty: e.sure ? `certain` : `possible` }), `Previsione cambiata`) && setE(null); }) }, `Salva`),
        [`Contanti`, `Banca`].map(a => vpEl(`button`, { key: a, className: `btn sm`, disabled: busy, onClick: () => pay(a) }, `${out ? `Pagato` : `Preso`} in ${a.toLowerCase()}`)),
        vpEl(`button`, { className: `btn sm`, disabled: busy, onClick: () => vpTry(setBusy, async () => { await save(ro(s, [x.id]), `Previsione tolta`); }) }, vpEl(Je, { size: 14 }), `Togli`))));
}

function VpNightPlan({ s, save, n }) {
  let [busy, setBusy] = (0, h.useState)(!1), acc = vpAccOf(s, n.id), plan = vpPlanOf(s, n.id), got = W(acc, x => x.amount), ins = plan.filter(x => x.direction === `in`), outs = plan.filter(x => x.direction === `out`);
  let done = s.transactions.filter(x => x.kind === `expense` && x.nightId === n.id), real = W(done, x => x.amount), sure = W(outs.filter(x => x.certainty === `certain`), x => x.amount), may = W(outs, x => x.amount) - sure, rest = W(ins, x => x.amount), left = got + rest - real - sure;
  let line = (a, b, c) => vpEl(`div`, null, vpEl(`span`, null, a), vpEl(`b`, { className: `num ` + (c || ``) }, b));
  return vpEl(`section`, { className: `card` },
    vpEl(`div`, { className: `card-head` }, vpEl(`h2`, null, n.name), vpEl(`span`, { className: `sub` }, vpDay(n.date)), vpEl(`a`, { className: `right btn ghost sm`, href: `#/serata/` + n.id }, `Apri`)),
    acc.map(x => vpEl(`div`, { key: x.id, className: `vp-move` }, vpEl(`span`, null, `Preso`, vpEl(`small`, null, `${vpDay(x.date)} · ${x.account.toLowerCase()} · `, vpEl(`button`, { className: `link`, disabled: busy, onClick: () => confirm(`Tolgo l'acconto di ${Y(x.amount)} registrato ${vpDay(x.date)}?`) && vpTry(setBusy, async () => { let next = structuredClone(s); next.transactions = next.transactions.filter(k => k.id !== x.id); await save(U.parse(next), `Acconto tolto`); }) }, `togli`))), vpEl(`b`, { className: `num pos` }, `+` + Y(x.amount)))),
    ins.map(x => vpEl(VpPlanRow, { key: x.id, s, save, x })),
    vpCoverNight(outs, got - real).map(({ x, got: k }) => vpEl(VpPlanRow, { key: x.id, s, save, x, got: k })),
    vpEl(`div`, { className: `lines`, style: { marginTop: 8 } },
      real > 0 && line(`Costi già registrati`, `−` + Y(real), `neg`),
      line(`Ti resta con i costi sicuri`, Y(left), left < 0 ? `neg` : `pos`), may > 0 && line(`Se arrivano anche quelli forse`, Y(left - may), left - may < 0 ? `neg` : `pos`)));
}

function VpCoverCard({ s }) {
  let [days, setDays] = (0, h.useState)(30), [mi, setMi] = (0, h.useState)(!1), [mo, setMo] = (0, h.useState)(!0), [all, setAll] = (0, h.useState)(!1);
  let c = (0, h.useMemo)(() => vpCover(s, days, mi, mo), [s, days, mi, mo]), rows = all ? c.rows : c.rows.slice(0, 10), pct = c.need ? Math.min(100, Math.round(c.got / c.need * 100)) : 100, late = c.items.filter(x => x.done > x.due);
  let sw = (on, set, text) => vpEl(`button`, { className: `chip vp-chip` + (on ? ` on` : ``), 'aria-pressed': on, onClick: () => set(!on) }, text);
  return vpEl(`section`, { className: `card vp-cover` },
    vpHead(k, `Cosa riesco a coprire`, `con ${Y(c.start)} di oggi e le entrate previste`),
    vpEl(`div`, { className: `seg small` }, [7, 14, 30, 60].map(k => vpEl(`button`, { key: k, className: days === k ? `on` : ``, onClick: () => setDays(k) }, k + ` giorni`))),
    vpEl(`div`, { className: `vp-chips`, style: { marginTop: 8 } }, sw(mi, setMi, `Conta entrate forse`), sw(mo, setMo, `Conta costi forse`)),
    c.need > 0 ? vpEl(h.Fragment, null,
      vpEl(`div`, { className: `vp-big` }, vpEl(`span`, null, c.miss ? `Ti mancano` : `Copri tutto`), vpEl(`b`, { className: `num ` + (c.miss ? `neg` : `pos`) }, c.miss ? Y(c.miss) : Y(c.need))),
      vpEl(`div`, { className: `progress`, role: `img`, 'aria-label': `Coperto ${pct}%` }, vpEl(`span`, { style: { width: pct + `%`, background: `var(--ok)` } })),
      vpEl(`p`, { className: `vp-note` }, `Copri ${Y(c.got)} su ${Y(c.need)}.${late.length ? ` ${late.length === 1 ? `Una uscita la copri` : `${late.length} uscite le copri`} solo in ritardo, quando arrivano altri soldi.` : ``}`)) : vpEl(`p`, { className: `vp-note` }, `Nessuna uscita prevista in questi giorni.`),
    rows.map(r => vpEl(`div`, { key: r.date, className: `vp-dayrow` },
      vpEl(`div`, { className: `vp-dayhead` }, vpEl(`b`, null, r.date === G() ? `Oggi` : vpDay(r.date)), vpEl(`span`, null, r.close < 0 ? `mancano ` : `restano `, vpEl(`b`, { className: `num ` + (r.close < 0 ? `neg` : ``) }, Y(Math.abs(r.close))))),
      r.ins.map(m => vpEl(`div`, { key: m.id, className: `vp-move` }, vpEl(`span`, null, m.label, !m.certain && vpEl(`small`, null, `forse`)), vpEl(`b`, { className: `num pos` }, `+` + Y(m.amount)))),
      r.outs.map(x => { let full = x.got >= x.m.amount, ok = full && x.done <= x.due; return vpEl(`div`, { key: x.m.id, className: `vp-move` }, vpEl(`span`, null, x.m.label, vpEl(`small`, { className: ok ? `pos` : full || x.got > 0 ? `vp-warn` : `neg` }, (ok ? `✓ coperta` : full ? `la copri ${vpDay(x.done)}` : x.got > 0 ? `copri ${Y(x.got)}, mancano ${Y(x.m.amount - x.got)}` : `✕ non coperta`) + (x.m.certain ? `` : ` · forse`) + (x.m.overdue ? ` · arretrato` : ``))), vpEl(`b`, { className: `num neg` }, `−` + Y(x.m.amount))); }))),
    c.rows.length > 10 && vpEl(`button`, { className: `btn`, style: { width: `100%`, marginTop: 10 }, onClick: () => setAll(!all) }, all ? `Mostra meno` : `Mostra tutti i ${c.rows.length} giorni`));
}

function VpDeposits({ s, save }) {
  let from = q(G(), -7), list = s.nights.filter(n => n.date >= from && (vpAccOf(s, n.id).length || vpPlanOf(s, n.id).length)).sort((a, b) => a.date.localeCompare(b.date));
  return vpEl(`main`, { className: `page` },
    vpEl(Xi, { title: `Acconti`, sub: `Registra l'acconto, metti i costi che pensi di avere e guarda cosa riesci a coprire.` }),
    vpEl(`div`, { className: `grid g-2 vp-cols` }, vpEl(`div`, { className: `stack` }, vpEl(VpDeposit, { s, save }), list.map(n => vpEl(VpNightPlan, { key: n.id, s, save, n }))), vpEl(VpCoverCard, { s })));
}
// Nella scheda della serata: il totale va scritto compreso l'acconto.
function VpAccHint({ s, id }) {
  let a = vpAccOf(s, id); if (!a.length) return null;
  let by = k => W(a.filter(x => x.account === k), x => x.amount), c = by(`Contanti`), b = by(`Banca`);
  return vpEl(`p`, { className: `vp-note` }, c > 0 && `Nei contanti c'è già l'acconto di ${Y(c)}: scrivi il totale compreso l'acconto. `, b > 0 && `${Y(b)} di acconto sono già arrivati in banca: non scriverli qui.`);
}

/* ---------- Contanti per banconota ---------- */
var vpLastCount = s => (s.cashFlow.reconciliations || []).filter(r => r.cashCount).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)).at(-1);

function VpNotes({ s, link }) {
  let n = (0, h.useMemo)(() => ti(s), [s]), last = (0, h.useMemo)(() => vpLastCount(s), [s]);
  let head = vpHead(w, `I tuoi contanti`, last ? `contati ${J(last.date)}` : ``), open = link && vpEl(`a`, { className: `btn sm`, href: `#/cassa`, style: { marginTop: 10 } }, last ? `Aggiorna il conteggio` : `Conta i contanti`);
  if (!last) return vpEl(`section`, { className: `card vp-notes` }, head, vpEl(`p`, { className: `vp-note` }, `Conta una volta le banconote${link ? `` : ` qui sotto`} e da lì in poi vedi quanto hai per ogni taglio.`), open);
  let notes = [...ir].reverse().map(t => ({ t, k: last.cashCount.banknotes[t] || 0 })), coins = last.cashCount.coins, sum = W(notes, x => x.t * 100 * x.k) + coins, diff = (n.cash ?? sum) - sum;
  return vpEl(`section`, { className: `card vp-notes` }, head,
    vpEl(`div`, { className: `vp-tiles` }, notes.map(x => vpEl(`div`, { key: x.t, className: x.k ? `on` : `` }, vpEl(`b`, null, x.t + ` €`), vpEl(`small`, null, `× ${x.k}`), vpEl(`strong`, { className: `num` }, x.k ? Y(x.t * 100 * x.k) : `—`))), vpEl(`div`, { className: coins ? `on` : `` }, vpEl(`b`, null, `Monete`), vpEl(`small`, null, `totale`), vpEl(`strong`, { className: `num` }, coins ? Y(coins) : `—`))),
    diff !== 0 && vpEl(`p`, { className: `vp-diff` }, diff > 0 ? `Dopo il conteggio sono entrati ` : `Dopo il conteggio sono usciti `, vpEl(`b`, { className: `num ` + (diff > 0 ? `pos` : `neg`) }, Y(Math.abs(diff))), `: riconta per sapere in che banconote.`),
    vpEl(`div`, { className: `vp-big` }, vpEl(`span`, null, `Totale contanti`), vpEl(`b`, { className: `num` }, Y(sum + diff))), open);
}
