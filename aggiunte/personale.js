// Personale: chi si paga il 15, chi ogni due settimane, chi quando si può, con le proposte già pronte.
// «Ogni due settimane» non esiste nello schema del server: è salvato come
// { mode: `flex`, nextMonth: false, day: 15 + fase } con fase = giorno di paga modulo 14 (0-13).
// L'app classica lo legge come «Ce la giochiamo», quindi non si rompe niente.
var vpDayNo = d => Math.round(Date.parse(d + `T00:00:00Z`) / 864e5);
var vpPhase = d => vpDayNo(d) % 14;
function vpPayMode(m) { return m.mode === `flex` && !m.nextMonth && m.day >= 15 && m.day <= 28 ? { ...m, mode: `fixed`, two: m.day - 15 } : m; }
function vpTwoDate(d, phase) { let k = (phase - vpPhase(d) + 14) % 14; return q(d, k || 14); }
var vpModeId = m => m.two >= 0 ? `two` : m.mode === `fixed` ? (m.day === 15 ? `d15` : `day`) : m.mode;
var vpModeSet = (id, o = {}) => id === `two` ? { mode: `flex`, nextMonth: !1, day: 15 + vpPhase(o.date) } : id === `d15` ? { mode: `fixed`, day: 15, nextMonth: o.nextMonth ?? !0 } : id === `day` ? { mode: `fixed`, day: o.day || 10, nextMonth: o.nextMonth ?? !0 } : { mode: id, day: 10, nextMonth: !0 };
var vpModes = [[`d15`, `Il 15`], [`two`, `Ogni 2 settimane`], [`flex`, `Quando si può`], [`night`, `La sera stessa`], [`day`, `Altro giorno`]];
var vpModeName = m => ({ d15: `il 15`, two: `ogni 2 settimane`, flex: `quando si può`, night: `la sera stessa`, day: `il ${m.day} del mese` })[vpModeId(m)];

// Come è stato pagato finora: serve almeno due giorni di pagamento diversi.
function vpGuess(p) {
  let pays = [];
  for (let e of p.entries) {
    if (e.payments?.length) for (let x of e.payments) pays.push([x.date, e.date]);
    else if (e.paid) pays.push([e.settledOn || e.date, e.date]);
  }
  let days = [...new Set(pays.map(x => x[0]))].sort();
  if (days.length < 2) return null;
  let part = (list, ok) => list.filter(ok).length / list.length, gaps = days.slice(1).map((d, i) => vpDayNo(d) - vpDayNo(days[i]));
  if (part(pays, ([d, n]) => vpDayNo(d) - vpDayNo(n) <= 1) >= .7) return { id: `night`, set: vpModeSet(`night`), why: `di solito lo paghi la sera stessa` };
  if (part(days, d => Math.abs(+d.slice(8) - 15) <= 1) >= .6) return { id: `d15`, set: vpModeSet(`d15`, { nextMonth: part(pays, ([d, n]) => d.slice(0, 7) > n.slice(0, 7)) >= .5 }), why: `di solito lo paghi intorno al 15` };
  if (days.length > 2 && part(gaps, g => g >= 12 && g <= 16) >= .6) return { id: `two`, set: vpModeSet(`two`, { date: days.at(-1) }), why: `di solito lo paghi ogni due settimane` };
  return { id: `flex`, set: vpModeSet(`flex`), why: `lo paghi in giorni sempre diversi` };
}

// Tutto quello che serve alla pagina e all'assistente: gruppi, date e proposte.
function vpStaff(s) {
  let t = G(), reserve = s.preferences.planReserve || s.assistant.reserve || 0, open = [], groups = new Map(), guesses = [];
  for (let p of hi(s).people) {
    let m = ta(s, p.key), id = vpModeId(m);
    if (!s.preferences.staffPay[p.key]) { let g = vpGuess(p); g && g.id !== id && guesses.push({ ...g, key: p.key, name: p.name }); }
    let items = p.entries.filter(e => e.amount - Ur(e) > 0).map(e => {
      let rule = pa(fa(s, `transaction:` + e.id));
      return { e, due: e.amount - Ur(e), rule, date: rule || (id === `flex` ? `` : m.mode === `fixed` ? ra(e, m) : e.date) };
    }).sort((a, b) => (a.date || `9`).localeCompare(b.date || `9`) || a.e.date.localeCompare(b.e.date));
    if (items.length) open.push({ key: p.key, name: p.name, role: p.role, mode: m, id, items, due: W(items, x => x.due), last: items.map(x => x.e.date).sort()[0] });
  }
  // Soldi liberi giorno per giorno: incassi sicuri meno tutte le uscite, senza chi si può pagare quando si può.
  let free = new Set(open.flatMap(p => p.items.filter(x => !x.date).map(x => x.e.id))), left = [], run = ti(s).total, all = ha(s);
  for (let i = 0; i <= 45; i++) {
    let d = q(t, i);
    for (let m of all) if (m.date === d && !free.has(m.id)) run += m.direction === `in` ? (m.certain ? m.amount : 0) : -m.amount;
    left.push(run);
  }
  let room = i => Math.min(...left.slice(i)) - reserve, take = (i, a) => { for (let k = i; k < left.length; k++) left[k] -= a; };
  for (let p of [...open].sort((a, b) => a.last.localeCompare(b.last))) {
    let list = p.items.filter(x => !x.date), sum = W(list, x => x.due);
    if (!list.length) continue;
    let i = left.findIndex((_, k) => room(k) >= sum);
    if (i >= 0) { p.plan = { date: q(t, i), amount: sum, ids: list.map(x => x.e.id) }; take(i, sum); }
    else { let part = Math.max(0, Math.floor(room(0) / 1e3) * 1e3); p.plan = { date: ``, amount: sum, part, ids: list.map(x => x.e.id) }; part && take(0, part); }
  }
  for (let p of open) groups.set(p.id, [...groups.get(p.id) || [], p]);
  let list = vpModes.filter(([id]) => groups.has(id)).map(([id, label]) => {
    let people = groups.get(id).sort((a, b) => b.due - a.due), next = people.flatMap(p => p.items.map(x => x.date)).filter(d => d >= t).sort()[0] || ``;
    let until = next || t, ready = people.map(p => ({ p, items: p.items.filter(x => x.date && x.date <= until) })).filter(x => x.items.length);
    return { id, label, people, due: W(people, p => p.due), next, ready, now: W(ready.flatMap(x => x.items), x => x.due), late: W(people.flatMap(p => p.items.filter(x => x.date && x.date < t)), x => x.due) };
  });
  return { open, groups: list, guesses, reserve, due: W(open, p => p.due) };
}
var vpWhenPaid = (p, t = G()) => {
  let late = p.items.filter(x => x.date && x.date < t), next = p.items.find(x => x.date >= t && x.date);
  return [late.length && `${Y(W(late, x => x.due))} in ritardo`, next && `${next.date === t ? `oggi` : vpDay(next.date)}: ${Y(W(p.items.filter(x => x.date === next.date), x => x.due))}`,
    p.plan && (p.plan.date ? `proposta: ${p.plan.date === t ? `anche oggi` : vpDay(p.plan.date)}` : p.plan.part ? `tutto non ci sta: puoi dargli un acconto di ${Y(p.plan.part)}` : `per ora non ci sta nella cassa`)].filter(Boolean).join(` · `);
};

function VpMode({ s, k, name, save, done, small }) {
  let m = ta(s, k), id = vpModeId(m), [pick, setPick] = (0, h.useState)(null), [busy, setBusy] = (0, h.useState)(!1), [date, setDate] = (0, h.useState)(() => vpNextDay(5));
  let set = v => vpTry(setBusy, async () => { let next = oa(s, k, v); if (await save(next, `${name}: ${vpModeName(ta(next, k))}`)) { setPick(null); done?.(); } });
  let show = pick || id, days = (label) => vpEl(`select`, { value: m.nextMonth ? `next` : `same`, disabled: busy, 'aria-label': label, onChange: x => set(vpModeSet(id, { day: m.day, nextMonth: x.target.value === `next` })) }, vpEl(`option`, { value: `next` }, `del mese dopo la serata`), vpEl(`option`, { value: `same` }, `dello stesso mese`));
  return vpEl(`div`, { className: `vp-mode` },
    small ? vpEl(`div`, { className: `vp-moderow` }, vpEl(`select`, { value: show, disabled: busy, 'aria-label': `Come paghi ${name}`, onChange: ({ target: { value: x } }) => x === `two` ? setPick(`two`) : x === id ? setPick(null) : set(vpModeSet(x)) }, vpModes.map(([x, l]) => vpEl(`option`, { key: x, value: x }, l)))) : vpEl(`div`, { className: `vp-chips` }, vpModes.map(([x, l]) => vpEl(`button`, { key: x, type: `button`, disabled: busy, className: `chip vp-chip` + (show === x ? ` on` : ``), 'aria-pressed': show === x, onClick: () => x === `two` ? setPick(`two`) : x !== id && set(vpModeSet(x)) }, l))),
    show === `two` && vpEl(`div`, { className: `vp-moderow` }, id === `two` && !pick ? `Prossimo pagamento ${vpDay(vpTwoDate(q(G(), -1), m.two))}` : `Il prossimo pagamento è`,
      id === `two` && !pick ? vpEl(`button`, { className: `link`, onClick: () => setPick(`two`) }, `cambia`) : vpEl(h.Fragment, null, vpEl(`input`, { type: `date`, className: `vp-date`, 'aria-label': `Prossimo pagamento`, min: G(), value: date, onChange: x => setDate(x.target.value) }), vpEl(`button`, { className: `btn sm primary`, disabled: busy || !date, onClick: () => set(vpModeSet(`two`, { date })) }, `Salva`))),
    !pick && (id === `d15` || id === `day`) && vpEl(`div`, { className: `vp-moderow` }, id === `day` && vpEl(h.Fragment, null, `il `, vpEl(`select`, { value: m.day, disabled: busy, 'aria-label': `Giorno di paga`, onChange: x => set(vpModeSet(`day`, { day: +x.target.value, nextMonth: m.nextMonth })) }, Array.from({ length: 31 }, (_, i) => vpEl(`option`, { key: i, value: i + 1 }, i + 1)))), days(`Mese di paga`)));
}

function VpStaffRow({ p, s, save }) {
  let [open, setOpen] = (0, h.useState)(``), [busy, setBusy] = (0, h.useState)(!1), flip = x => setOpen(open === x ? `` : x);
  let ruled = p.items.filter(x => x.rule).map(x => x.e.id);
  return vpEl(`div`, { className: `vp-person` },
    vpEl(`div`, { className: `vp-prow` },
      vpEl(`span`, null, vpEl(`b`, null, p.name), vpEl(`small`, null, vpWhenPaid(p) || p.role)),
      vpEl(`b`, { className: `num` }, Y(p.due)),
      vpEl(`button`, { className: `btn sm`, 'aria-expanded': open === `mode`, 'aria-label': `Cambia quando paghi ${p.name}`, onClick: () => flip(`mode`) }, `Cambia`),
      vpEl(`button`, { className: `btn sm primary`, 'aria-expanded': open === `pay`, 'aria-label': `Paga ${p.name}`, onClick: () => flip(`pay`) }, `Paga`)),
    open === `mode` && vpEl(h.Fragment, null, vpEl(VpMode, { s, k: p.key, name: p.name, save, done: () => setOpen(``) }),
      p.plan?.date && vpEl(`button`, { className: `btn sm`, style: { marginTop: 8 }, disabled: busy, onClick: () => vpTry(setBusy, async () => { await save(za(s, p.plan.ids, p.plan.date), `${p.name}: in calendario ${vpDay(p.plan.date)}`) && setOpen(``); }) }, `Metti in calendario ${vpDay(p.plan.date)}`),
      ruled.length > 0 && vpEl(`button`, { className: `btn sm`, style: { marginTop: 8 }, disabled: busy, onClick: () => vpTry(setBusy, async () => { await save(Ba(s, ruled), `${p.name}: tolta la data scelta a mano`) && setOpen(``); }) }, `Togli la data scelta a mano`)),
    open === `pay` && vpEl(Ps, { s, due: p.due, title: `Pagamento a ${p.name}`, busy, onCancel: () => setOpen(``), onPay: (amount, date, account) => vpTry(setBusy, async () => { await save(la(s, p.items.map(x => x.e), amount, date, account), amount === p.due ? `${p.name}: saldato` : `${p.name}: acconto di ${Y(amount)}`) && setOpen(``); }) }));
}

function VpStaffGroup({ g, s, save }) {
  let [pay, setPay] = (0, h.useState)(!1), [busy, setBusy] = (0, h.useState)(!1), t = G();
  let plans = g.people.filter(p => p.plan?.date), sub = g.id === `flex` ? (plans.length ? `ti propongo io il giorno, senza lasciarti a secco` : `per ora la cassa non basta`) : g.next ? `prossimo ${g.next === t ? `oggi` : vpDay(g.next)}: ${Y(W(g.ready.flatMap(x => x.items.filter(i => i.date === g.next)), x => x.due))}` : ``;
  return vpEl(`section`, { className: `card vp-group` },
    vpEl(`div`, { className: `vp-ghead` }, vpEl(`span`, null, vpEl(`h2`, null, g.id === `d15` ? `Il 15 del mese` : g.label), vpEl(`small`, null, sub, g.late > 0 && vpEl(`em`, { className: `neg` }, (sub ? ` · ` : ``) + `${Y(g.late)} in ritardo`))), vpEl(`b`, { className: `num` }, Y(g.due))),
    g.people.map(p => vpEl(VpStaffRow, { key: p.key, p, s, save })),
    g.id === `flex` ? plans.length > 0 && vpEl(`button`, { className: `btn vp-go`, disabled: busy, onClick: () => vpTry(setBusy, async () => { let next = s; for (let p of plans) next = za(next, p.plan.ids, p.plan.date); await save(next, `${plans.length} pagamenti messi in calendario`); }) }, `Metti ${plans.length === 1 ? `la proposta` : `le ${plans.length} proposte`} in calendario`)
      : g.ready.length > 1 && (pay ? vpEl(Ps, { s, due: g.now, title: `Paga ${g.ready.map(x => x.p.name).join(`, `)}`, busy, onCancel: () => setPay(!1), onPay: (amount, date, account) => vpTry(setBusy, async () => {
        if (amount !== g.now) throw Error(`Con più persone si paga tutto il dovuto. Per un acconto usa «Paga» sulla singola persona.`);
        let next = s; for (let x of g.ready) next = la(next, x.items.map(i => i.e), W(x.items, i => i.due), date, account);
        await save(next, `${g.ready.length} persone pagate`) && setPay(!1);
      }) }) : vpEl(`button`, { className: `btn primary vp-go`, onClick: () => setPay(!0) }, `Paga tutti e ${g.ready.length} · ${Y(g.now)}`)));
}

function VpStaffPlan({ s, save }) {
  let v = (0, h.useMemo)(() => vpStaff(s), [s]), [busy, setBusy] = (0, h.useState)(!1);
  let [no, setNo] = (0, h.useState)(() => { try { return JSON.parse(localStorage.getItem(`vp-paga-no`) || `[]`); } catch { return []; } });
  let skip = keys => { let n = [...new Set([...no, ...keys])]; setNo(n); try { localStorage.setItem(`vp-paga-no`, JSON.stringify(n)); } catch {} };
  let ask = v.guesses.filter(g => !no.includes(g.key + g.id)), use = list => vpTry(setBusy, async () => { let next = s; for (let g of list) next = oa(next, g.key, g.set); await save(next, list.length === 1 ? `${list[0].name}: ${vpModeName(vpPayMode(list[0].set))}` : `${list.length} persone sistemate`); });
  return vpEl(`div`, { className: `vp-staff` },
    ask.length > 0 && vpEl(`section`, { className: `card vp-guess` },
      vpHead(E, `Le mie proposte`, `guardando come li hai pagati finora`),
      ask.map(g => vpEl(`div`, { key: g.key, className: `vp-prow` }, vpEl(`span`, null, vpEl(`b`, null, `${g.name}: ${vpModeName(vpPayMode(g.set))}`), vpEl(`small`, null, g.why)),
        vpEl(`button`, { className: `btn sm`, disabled: busy, 'aria-label': `No, ${g.name} resta così`, onClick: () => skip([g.key + g.id]) }, `No`), vpEl(`button`, { className: `btn sm primary`, disabled: busy, 'aria-label': `Sì per ${g.name}`, onClick: () => use([g]) }, `Sì`))),
      ask.length > 1 && vpEl(`button`, { className: `btn primary vp-go`, disabled: busy, onClick: () => use(ask) }, `Va bene per tutti e ${ask.length}`)),
    v.groups.length ? vpEl(`div`, { className: `vp-groups` }, v.groups.map(g => vpEl(VpStaffGroup, { key: g.id, g, s, save }))) : vpEl(`section`, { className: `card` }, vpEl(`p`, { className: `empty` }, `Hai pagato tutti.`)));
}

/* ---------- Pescare un costo già da pagare e metterlo in un giorno ---------- */

function VpPick({ s, save, date: fixed, done }) {
  let [kind, setKind] = (0, h.useState)(``), [find, setFind] = (0, h.useState)(``), [on, setOn] = (0, h.useState)(new Set()), [day, setDay] = (0, h.useState)(fixed || ``), [busy, setBusy] = (0, h.useState)(!1);
  let rows = (0, h.useMemo)(() => {
    let who = ea(s), map = new Map(), plan = new Set(s.cashFlow.entries.map(x => x.id));
    for (let m of ha(s)) {
      if (m.direction !== `out` || m.kind === `previsione` || !(m.ref || plan.has(m.id))) continue;
      let p = m.kind === `personale` || who.has(m.id) ? who.get(m.id) : null, k = p ? `p:` + p.key : m.id;
      let r = map.get(k) || { k, kind: p ? `personale` : m.kind, name: p?.name || m.label, sub: p ? p.role : m.kind === `debito` ? `Debito` : m.category || `Spesa`, moves: [], amount: 0, late: !1 };
      r.moves.push(m); r.amount += m.amount; r.late ||= !!m.overdue; map.set(k, r);
    }
    return [...map.values()].sort((a, b) => b.late - a.late || a.moves[0].date.localeCompare(b.moves[0].date) || b.amount - a.amount);
  }, [s]);
  let shown = rows.filter(r => (!kind || r.kind === kind) && (!find.trim() || (r.name + ` ` + r.sub).toLowerCase().includes(find.trim().toLowerCase()))), sel = rows.filter(r => on.has(r.k)), sum = W(sel, r => r.amount), t = G();
  let flip = k => setOn(o => { let n = new Set(o); n.has(k) ? n.delete(k) : n.add(k); return n; });
  let go = () => vpTry(setBusy, async () => {
    let next = s; for (let r of sel) for (let m of r.moves) next = No(next, m, day);
    if (await save(next, `${sel.length === 1 ? sel[0].name : sel.length + ` uscite`}: in calendario ${vpDay(day)}`)) { setOn(new Set()); done?.(); }
  });
  if (!rows.length) return vpEl(`p`, { className: `empty` }, `Non hai costi da pagare.`);
  return vpEl(`div`, { className: `vp-pick` },
    vpEl(`div`, { className: `vp-chips` }, [[``, `Tutti`], [`personale`, `Personale`], [`spesa`, `Spese`], [`debito`, `Debiti`]].filter(([k]) => !k || rows.some(r => r.kind === k)).map(([k, l]) => vpEl(`button`, { key: k, type: `button`, className: `chip vp-chip` + (kind === k ? ` on` : ``), 'aria-pressed': kind === k, onClick: () => setKind(k) }, l))),
    rows.length > 6 && vpEl(`label`, { className: `field`, style: { marginTop: 8 } }, vpEl(`input`, { placeholder: `Cerca nome o spesa`, 'aria-label': `Cerca`, value: find, onChange: x => setFind(x.target.value) })),
    vpEl(`div`, { className: `vp-picklist` }, shown.map(r => vpEl(`label`, { key: r.k, className: on.has(r.k) ? `on` : `` },
      vpEl(`input`, { type: `checkbox`, checked: on.has(r.k), onChange: () => flip(r.k) }),
      vpEl(`span`, null, r.name, vpEl(`small`, null, [r.sub, r.moves.length > 1 && `${r.moves.length} voci`, r.late ? `in ritardo` : `ora è ${vpDay(r.moves[0].date)}`].filter(Boolean).join(` · `))),
      vpEl(`b`, { className: `num` }, Y(r.amount)))), !shown.length && vpEl(`p`, { className: `vp-note` }, `Nessun risultato.`)),
    !fixed && vpEl(h.Fragment, null, vpEl(`div`, { className: `vp-step` }, `Che giorno la paghi?`), vpEl(`div`, { className: `vp-chips` }, [[`Oggi`, t], [`Domani`, q(t, 1)], [`Venerdì`, vpNextDay(5)], [`Il 15`, Ia(15)]].map(([l, d]) => vpEl(`button`, { key: l, type: `button`, className: `chip vp-chip` + (day === d ? ` on` : ``), onClick: () => setDay(d) }, l)), vpEl(`input`, { type: `date`, className: `vp-date`, 'aria-label': `Data`, min: t, value: day, onChange: x => setDay(x.target.value) }))),
    vpEl(`button`, { className: `btn primary vp-go`, disabled: busy || !sel.length || !day || day < t, onClick: go }, !sel.length ? `Scegli cosa pagare` : !day ? `Scegli il giorno` : day < t ? `Il giorno è già passato` : `Metti ${sel.length === 1 ? sel[0].name : sel.length + ` uscite`} ${vpDay(day)} · −${Y(sum)}`));
}
