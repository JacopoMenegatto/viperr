// Contanti a pezzi, banche separate e calendario semplice dei flussi di cassa.
// Questo file viene inserito nel bundle da strumenti/costruisci.py e usa i suoi nomi interni:
// h = React, Y = euro, G() = oggi, q(data, giorni), U = schema dei dati, ti = saldi, Ma = allineamento cassa,
// Na = salva previsione, ga = proiezione, _a = medie per giorno, ir/fl = tagli banconote/monete.
var vpEl = (...a) => h.createElement(...a);
var vpCents = v => {
  let t = String(v ?? ``).replace(/[€\s]/g, ``);
  if (!t) return 0;
  t = t.includes(`,`) ? t.replace(/\./g, ``).replace(`,`, `.`) : /^-?\d+\.\d{1,2}$/.test(t) ? t : t.replace(/\./g, ``);
  return Math.round((parseFloat(t) || 0) * 100);
};
var vpInput = c => c ? String(c / 100).replace(`.`, `,`) : ``;
var vpHead = (icon, title, sub) => vpEl(`div`, { className: `card-head` },
  vpEl(icon, { size: 18, style: { color: `var(--accent)` } }), vpEl(`h2`, null, title), sub && vpEl(`span`, { className: `sub` }, sub));
var vpTry = async (setBusy, fn) => {
  setBusy(!0);
  try { await fn(); } catch (err) { alert(err?.issues?.[0]?.message || (err instanceof Error ? err.message : `Non salvato.`)); }
  setBusy(!1);
};

/* ---------- Contanti ---------- */

function VpPieces({ label, value, cents, onChange }) {
  return vpEl(`div`, { className: `vp-pz` + (value ? ` on` : ``) },
    vpEl(`b`, { className: `vp-taglio` }, label),
    vpEl(`span`, { className: `vp-per` }, `×`),
    vpEl(`div`, { className: `stepper` },
      vpEl(`button`, { type: `button`, disabled: !value, onClick: () => onChange(value - 1), 'aria-label': `meno ` + label }, `−`),
      vpEl(`input`, { inputMode: `numeric`, value: value || ``, placeholder: `0`, 'aria-label': `pezzi da ` + label, onFocus: x => x.target.select(), onChange: x => onChange(parseInt(x.target.value.replace(/\D/g, ``)) || 0) }),
      vpEl(`button`, { type: `button`, onClick: () => onChange(value + 1), 'aria-label': `più ` + label }, `+`)),
    vpEl(`span`, { className: `vp-tot num` }, value ? `= ` + Y(cents * value) : `—`));
}

function VpCash({ s, save }) {
  let n = (0, h.useMemo)(() => ti(s), [s]);
  let last = (0, h.useMemo)(() => (s.cashFlow.reconciliations || []).filter(r => r.cashCount).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)).at(-1), [s]);
  let [mode, setMode] = (0, h.useState)(`pezzi`), [notes, setNotes] = (0, h.useState)({}), [coins, setCoins] = (0, h.useState)({}),
    [coinSum, setCoinSum] = (0, h.useState)(``), [coinOpen, setCoinOpen] = (0, h.useState)(!1),
    [total, setTotal] = (0, h.useState)(``), [bank, setBank] = (0, h.useState)(``), [busy, setBusy] = (0, h.useState)(!1);
  let cap = v => Math.max(0, Math.min(1e6, v)), pezzi = mode === `pezzi`;
  let noteCents = ir.reduce((a, t) => a + t * 100 * (notes[t] || 0), 0);
  let coinCents = coinOpen ? fl.reduce((a, t) => a + t * (coins[t] || 0), 0) : Math.max(0, vpCents(coinSum));
  let sum = pezzi ? noteCents + coinCents : Math.max(0, vpCents(total)), used = pezzi ? sum > 0 : total !== ``;
  let diff = sum - (n.cash ?? 0), needBank = n.bank === null;
  let clear = () => { setNotes({}); setCoins({}); setCoinSum(``); setTotal(``); setBank(``); };
  let go = () => vpTry(setBusy, async () => {
    if (needBank && bank === ``) throw Error(`La prima volta scrivi anche il saldo della banca.`);
    if (!needBank && n.bank < 0) throw Error(`La banca risulta sotto zero: aggiorna prima le banche.`);
    let next = Ma(s, { cash: sum, availableBank: needBank ? Math.max(0, vpCents(bank)) : n.bank, ...pezzi ? { cashCount: { banknotes: Object.fromEntries(ir.map(t => [t, notes[t] || 0])), coins: coinCents } } : {} });
    if (await save(next, `Contanti aggiornati: ${Y(sum)}`)) clear();
  });
  return vpEl(`section`, { className: `card` },
    vpHead(w, `Conta i contanti`, n.cash === null ? `mai contati` : `l'app dice ` + Y(n.cash)),
    vpEl(`div`, { className: `filters`, style: { marginBottom: 10 } },
      vpEl(`div`, { className: `seg small` },
        vpEl(`button`, { className: pezzi ? `on` : ``, onClick: () => setMode(`pezzi`) }, `Conto i pezzi`),
        vpEl(`button`, { className: pezzi ? `` : `on`, onClick: () => setMode(`totale`) }, `Scrivo il totale`)),
      pezzi && last && !used && vpEl(`button`, { className: `chip`, onClick: () => { setNotes({ ...last.cashCount.banknotes }); setCoinOpen(!1); setCoinSum(vpInput(last.cashCount.coins)); } }, `Riparti dal conteggio del ` + J(last.date)),
      used && vpEl(`button`, { className: `chip`, onClick: clear }, `Azzera`)),
    pezzi ? vpEl(h.Fragment, null,
      vpEl(`div`, { className: `vp-sub` }, `Banconote`, vpEl(`b`, { className: `num` }, Y(noteCents))),
      [...ir].reverse().map(t => vpEl(VpPieces, { key: t, label: t + ` €`, cents: t * 100, value: notes[t] || 0, onChange: v => setNotes(o => ({ ...o, [t]: cap(v) })) })),
      vpEl(`div`, { className: `vp-sub`, style: { marginTop: 14 } }, `Monete`, vpEl(`b`, { className: `num` }, Y(coinCents))),
      coinOpen ? fl.map(t => vpEl(VpPieces, { key: t, label: pl(t), cents: t, value: coins[t] || 0, onChange: v => setCoins(o => ({ ...o, [t]: cap(v) })) }))
        : vpEl(`label`, { className: `field` }, vpEl(`input`, { inputMode: `decimal`, 'aria-label': `Totale monete €`, placeholder: `Totale monete €`, value: coinSum, onChange: x => setCoinSum(x.target.value) })),
      vpEl(`button`, { className: `link`, style: { marginTop: 8 }, onClick: () => setCoinOpen(o => !o) }, coinOpen ? `Scrivo il totale delle monete` : `Conto anche le monete una per una`))
      : vpEl(`label`, { className: `field` }, vpEl(`span`, null, `Contanti in tutto €`), vpEl(`input`, { className: `money`, inputMode: `decimal`, value: total, placeholder: vpInput(n.cash), onChange: x => setTotal(x.target.value) })),
    needBank && vpEl(`label`, { className: `field`, style: { marginTop: 10 } }, vpEl(`span`, null, `Saldo della banca di oggi €`), vpEl(`input`, { inputMode: `decimal`, value: bank, onChange: x => setBank(x.target.value) })),
    vpEl(`div`, { className: `vp-big` }, vpEl(`span`, null, `Totale contanti`), vpEl(`b`, { className: `num` }, Y(sum))),
    used && n.cash !== null && vpEl(`p`, { className: `vp-diff ` + (diff ? diff > 0 ? `pos` : `neg` : ``) },
      diff ? (diff > 0 ? `Hai ${Y(diff)} in più` : `Mancano ${Y(-diff)}`) + ` rispetto a quello che dice l'app` : `Torna: è uguale a quello che dice l'app`),
    vpEl(`button`, { className: `btn primary`, style: { width: `100%`, marginTop: 10 }, disabled: busy || !used, onClick: go }, vpEl(O, { size: 16 }), `Salva contanti`),
    vpEl(`p`, { className: `vp-note` }, `Salvare non crea incassi né costi: allinea solo la cassa a quello che hai contato.`));
}

/* ---------- Banche ---------- */
// Elenco salvato in preferences.cambusa._banche: price = saldo in centesimi, qty 0 = saldo sotto zero.
var vpBanks = s => (s.preferences.cambusa._banche || []).map(b => ({ name: b.name, amount: b.qty === 0 ? -b.price : b.price }));

function VpBanks({ s, save }) {
  let n = (0, h.useMemo)(() => ti(s), [s]), banks = (0, h.useMemo)(() => vpBanks(s), [s]);
  let [open, setOpen] = (0, h.useState)(!1), [edit, setEdit] = (0, h.useState)(null), [busy, setBusy] = (0, h.useState)(!1);
  let known = W(banks, b => b.amount), rest = (n.bank ?? 0) - known, sum = edit ? W(edit, b => vpCents(b.value)) : 0;
  let start = () => setEdit(banks.length ? banks.map((b, i) => ({ id: i, name: b.name, value: vpInput(b.amount) || `0` })) : [{ id: 0, name: ``, value: vpInput(n.bank) }]);
  let set = (id, p) => setEdit(o => o.map(b => b.id === id ? { ...b, ...p } : b));
  let add = name => setEdit(o => [...o.filter(b => b.name.trim() || vpCents(b.value)), { id: Date.now() + Math.random(), name, value: `` }]);
  let go = () => vpTry(setBusy, async () => {
    let list = edit.filter(b => b.name.trim() || vpCents(b.value));
    if (list.some(b => !b.name.trim())) throw Error(`Scrivi il nome di ogni banca.`);
    if (new Set(list.map(b => b.name.trim().toLowerCase())).size !== list.length) throw Error(`Hai scritto due volte la stessa banca.`);
    if (!list.length && banks.length && !confirm(`Vuoi togliere tutte le banche? Il totale resta ${Y(n.bank ?? 0)}.`)) return;
    if (sum < 0) throw Error(`Il totale delle banche non può essere sotto zero.`);
    let next = structuredClone(s), changed = list.length > 0 && sum !== n.bank;
    if (list.length) next.preferences.cambusa._banche = list.map(b => { let c = vpCents(b.value); return { name: b.name.trim(), qty: c < 0 ? 0 : 1, price: Math.abs(c) }; });
    else delete next.preferences.cambusa._banche;
    if (changed && n.cash === null) throw Error(`Conta prima i contanti, poi dividi le banche.`);
    if (changed && n.cash < 0) throw Error(`I contanti risultano sotto zero: contali prima di aggiornare le banche.`);
    next = changed ? Ma(next, { cash: n.cash, availableBank: sum }) : U.parse(next);
    if (await save(next, `Banche aggiornate: ${Y(list.length ? sum : n.bank ?? 0)}`)) setEdit(null);
  });
  let shown = [`Intesa`, `UniCredit`, `BPM`, `BPER`, `SumUp`, `Revolut`, `PayPal`].filter(x => !edit?.some(b => b.name.trim().toLowerCase() === x.toLowerCase()));
  return vpEl(`section`, { className: `card` },
    vpEl(`button`, { className: `vp-bank`, 'aria-expanded': open, onClick: () => { setOpen(o => !o); setEdit(null); } },
      vpEl(be, { size: 18, style: { color: `var(--accent)` } }),
      vpEl(`span`, null, `Banca`, vpEl(`small`, null, banks.length ? `${banks.length} ${banks.length === 1 ? `banca` : `banche`} · tocca per ${open ? `chiudere` : `vederle`}` : `tocca per dividerla tra le tue banche`)),
      vpEl(`b`, { className: `num` }, n.bank === null ? `Da indicare` : Y(n.bank)),
      vpEl(ie, { size: 16, style: { transform: open ? `rotate(180deg)` : `none` } })),
    open && !edit && vpEl(`div`, { style: { marginTop: 10 } },
      banks.length > 0 && vpEl(`div`, { className: `lines` },
        banks.map(b => vpEl(`div`, { key: b.name }, vpEl(`span`, null, b.name), vpEl(`b`, { className: `num` + (b.amount < 0 ? ` neg` : ``) }, Y(b.amount)))),
        rest !== 0 && vpEl(`div`, null, vpEl(`span`, null, `Movimenti nuovi, da assegnare`, vpEl(`small`, null, `registrati dopo l'ultimo aggiornamento delle banche`)), vpEl(`b`, { className: `num ` + (rest > 0 ? `pos` : `neg`) }, (rest > 0 ? `+` : ``) + Y(rest))),
        vpEl(`div`, { className: `total` }, vpEl(`span`, null, `Totale banca`), vpEl(`span`, { className: `num` }, Y(n.bank ?? 0)))),
      vpEl(`button`, { className: `btn`, style: { width: `100%`, marginTop: 10 }, onClick: start }, banks.length ? `Aggiorna i saldi` : `Aggiungi le mie banche`)),
    open && edit && vpEl(`div`, { style: { marginTop: 10 } },
      edit.map(b => vpEl(`div`, { key: b.id, className: `vp-bankrow` },
        vpEl(`input`, { placeholder: `Nome banca`, 'aria-label': `Nome banca`, maxLength: 100, value: b.name, onChange: x => set(b.id, { name: x.target.value }) }),
        vpEl(`input`, { placeholder: `Saldo €`, 'aria-label': `Saldo ` + (b.name || `banca`), inputMode: `text`, className: `r`, value: b.value, onChange: x => set(b.id, { value: x.target.value }) }),
        vpEl(`button`, { className: `icon-btn`, 'aria-label': `Togli ` + b.name, onClick: () => setEdit(o => o.filter(z => z.id !== b.id)) }, vpEl(at, { size: 14 })))),
      vpEl(`div`, { className: `vp-chips` }, shown.map(x => vpEl(`button`, { key: x, className: `chip`, onClick: () => add(x) }, `+ ` + x)), vpEl(`button`, { className: `chip`, onClick: () => add(``) }, `+ Altra`)),
      vpEl(`div`, { className: `vp-big` }, vpEl(`span`, null, `Totale banche`), vpEl(`b`, { className: `num` }, Y(sum))),
      n.bank !== null && sum !== n.bank && vpEl(`p`, { className: `vp-diff` }, `Ora l'app dice ${Y(n.bank)}: salvando diventa ${Y(sum)}.`),
      vpEl(`div`, { style: { display: `flex`, gap: 8, marginTop: 10 } },
        vpEl(`button`, { className: `btn`, onClick: () => setEdit(null) }, `Annulla`),
        vpEl(`button`, { className: `btn primary`, style: { flex: 1 }, disabled: busy, onClick: go }, vpEl(O, { size: 16 }), `Salva banche`))));
}

/* ---------- Previsioni con i tasti ---------- */

var vpAddMonths = (d, k) => {
  let [y, m, g] = d.split(`-`).map(Number), t = new Date(Date.UTC(y, m - 1 + k, 1)), max = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, `0`)}-${String(Math.min(g, max)).padStart(2, `0`)}`;
};
var vpNextDay = wd => { let t = G(); return q(t, (wd - vo(t) + 7) % 7); };
var vpDay = d => `${ho[vo(d)]} ${yo(d)}`;
var vpIn = [[`Venerdì`, 5], [`Sabato`, 6], [`Domenica`, 0], [`Affitto sala`], [`Evento privato`], [`Tavoli`], [`Altro`]];
var vpOut = [[`Personale`], [`Bevande`], [`DJ`], [`Sicurezza`], [`Affitto`], [`Utenze`], [`SIAE`], [`Commercialista`], [`Altro`]];

function VpPlan({ s, save, date: fixed }) {
  let stats = (0, h.useMemo)(() => _a(s), [s]);
  let blank = { what: ``, label: ``, amount: ``, cost: ``, wd: null, date: fixed || ``, every: `una`, times: 4, sure: !1 };
  let [dir, setDir] = (0, h.useState)(null), [f, setF] = (0, h.useState)(blank), [busy, setBusy] = (0, h.useState)(!1), [old, setOld] = (0, h.useState)(!1);
  let up = p => setF(o => ({ ...o, ...p })), inn = dir === `in`, amount = Math.max(0, vpCents(f.amount)), cost = inn && f.wd !== null ? Math.max(0, vpCents(f.cost)) : 0;
  let open = d => { setDir(d === dir ? null : d); setF({ ...blank, sure: d === `out` }); };
  let night = `Serata ` + (f.what || ``).toLowerCase(), label = f.wd !== null ? night : f.what === `Altro` ? f.label.trim() : f.what;
  let pick = ([name, wd]) => {
    if (wd !== undefined) {
      let k = stats.weekday(wd), ok = k.count > 0;
      up({ what: name, wd, amount: ok ? vpInput(Math.max(0, Math.round(k.net / 1e3) * 1e3)) : ``, cost: ok ? vpInput(Math.max(0, Math.round(k.cost / 1e3) * 1e3)) : ``, date: fixed || vpNextDay(wd) });
      return;
    }
    let prev = s.cashFlow.entries.filter(x => x.sourceType === `manual` && x.direction === dir && x.label === name).at(-1);
    up({ what: name, wd: null, cost: ``, amount: prev ? vpInput(prev.amount) : ``, date: fixed || f.date });
  };
  let dates = !f.date ? [] : f.every === `una` ? [f.date] : Array.from({ length: f.times }, (_, i) => f.every === `sett` ? q(f.date, 7 * i) : vpAddMonths(f.date, i));
  let taken = d => s.cashFlow.entries.some(x => x.status === `planned` && x.date === d && x.direction === dir && x.label === label), fresh = dates.filter(d => !taken(d)), dup = dates.length - fresh.length;
  let ready = label && amount > 0 && f.date && f.date >= G() && fresh.length > 0, avg = f.wd !== null ? stats.weekday(f.wd) : null;
  let go = () => vpTry(setBusy, async () => {
    let next = structuredClone(s), mk = (d, l, r, a) => Cr.parse({ id: crypto.randomUUID(), date: d, label: l, direction: r, amount: a, certainty: f.sure ? `certain` : `possible`, notes: `Prevista dal calendario` });
    for (let d of fresh) { next.cashFlow.entries.push(mk(d, label, dir, amount)); cost > 0 && next.cashFlow.entries.push(mk(d, `Costi ` + night.toLowerCase(), `out`, cost)); }
    if (await save(U.parse(next), fresh.length === 1 ? `${label}: aggiunto per ${vpDay(fresh[0])}` : `${label}: aggiunto ${fresh.length} volte`)) { setDir(null); setF(blank); }
  });
  let chip = (on, text, click, key) => vpEl(`button`, { key: key || text, type: `button`, className: `chip vp-chip` + (on ? ` on` : ``), 'aria-pressed': !!on, onClick: click }, text);
  let t = G(), first = vpAddMonths(t.slice(0, 8) + `01`, 1);
  let when = [[`Oggi`, t], [`Domani`, q(t, 1)], [`Venerdì`, vpNextDay(5)], [`Sabato`, vpNextDay(6)], [`Domenica`, vpNextDay(0)], [`1 del mese`, first], [`Fine mese`, q(first, -1)]];
  return vpEl(`section`, { className: `card vp-plan` },
    vpEl(`div`, { className: `vp-two` },
      vpEl(`button`, { className: `vp-in` + (inn ? ` on` : ``), 'aria-pressed': inn, onClick: () => open(`in`) }, vpEl(je, { size: 18 }), `Entrata prevista`),
      vpEl(`button`, { className: `vp-out` + (dir === `out` ? ` on` : ``), 'aria-pressed': dir === `out`, onClick: () => open(`out`) }, vpEl(je, { size: 18 }), `Uscita prevista`)),
    dir === `out` && vpEl(`div`, { className: `seg vp-src` }, vpEl(`button`, { className: old ? `` : `on`, 'aria-pressed': !old, onClick: () => setOld(!1) }, `Nuova`), vpEl(`button`, { className: old ? `on` : ``, 'aria-pressed': old, onClick: () => setOld(!0) }, `Da quelle da pagare`)),
    dir === `out` && old && vpEl(VpPick, { s, save, date: fixed, done: () => setDir(null) }),
    dir && (inn || !old) && vpEl(h.Fragment, null,
      vpEl(`div`, { className: `vp-step` }, inn ? `Da cosa?` : `Per cosa?`),
      vpEl(`div`, { className: `vp-chips` }, (inn ? vpIn : vpOut).filter(x => !fixed || x[1] === undefined || x[1] === vo(fixed)).map(x => chip(f.what === x[0], x[1] !== undefined ? `Serata ` + x[0].toLowerCase() : x[0], () => pick(x), x[0]))),
      f.what === `Altro` && vpEl(`label`, { className: `field`, style: { marginTop: 8 } }, vpEl(`input`, { autoFocus: !0, maxLength: 120, placeholder: inn ? `es. Sponsor` : `es. Riparazione`, 'aria-label': `Descrizione`, value: f.label, onChange: x => up({ label: x.target.value }) })),
      f.what && vpEl(h.Fragment, null,
        vpEl(`div`, { className: `vp-step` }, `Quanto?`, avg?.count > 0 && vpEl(`small`, null, `già messa la media di ${avg.count} ${avg.count === 1 ? `serata` : `serate`}`)),
        vpEl(`div`, { className: `vp-amount` },
          vpEl(`label`, { className: `field` }, vpEl(`input`, { className: `money`, inputMode: `decimal`, placeholder: `0 €`, 'aria-label': `Importo €`, value: f.amount, onChange: x => up({ amount: x.target.value }) })),
          vpEl(`div`, { className: `vp-chips` }, [50, 100, 500, 1e3].map(k => chip(!1, `+` + k, () => up({ amount: vpInput(amount + k * 100) }))), chip(!1, `Azzera`, () => up({ amount: `` })))),
        f.wd !== null && vpEl(`label`, { className: `field`, style: { marginTop: 8 } }, vpEl(`span`, null, `Costi della serata € (vuoto se non li vuoi mettere)`), vpEl(`input`, { inputMode: `decimal`, value: f.cost, onChange: x => up({ cost: x.target.value }) })),
        !fixed && vpEl(h.Fragment, null,
          vpEl(`div`, { className: `vp-step` }, `Quando?`),
          vpEl(`div`, { className: `vp-chips` }, f.wd === null ? when.map(([l, d]) => chip(f.date === d, l, () => up({ date: d }))) : [0, 7, 14, 21].map(k => { let d = q(vpNextDay(f.wd), k); return chip(f.date === d, vpDay(d), () => up({ date: d })); }),
            vpEl(`input`, { type: `date`, className: `vp-date`, 'aria-label': `Data`, min: t, value: f.date, onChange: x => up({ date: x.target.value }) }))),
        vpEl(`div`, { className: `vp-step` }, `Si ripete?`),
        vpEl(`div`, { className: `vp-chips` },
          chip(f.every === `una`, `Una volta`, () => up({ every: `una` })), chip(f.every === `sett`, `Ogni settimana`, () => up({ every: `sett`, times: 4 })), chip(f.every === `mese`, `Ogni mese`, () => up({ every: `mese`, times: 6 })),
          f.every !== `una` && vpEl(`div`, { className: `stepper` }, vpEl(`button`, { type: `button`, disabled: f.times <= 2, 'aria-label': `meno volte`, onClick: () => up({ times: f.times - 1 }) }, `−`), vpEl(`span`, { className: `vp-times` }, f.times + ` volte`), vpEl(`button`, { type: `button`, disabled: f.times >= 52, 'aria-label': `più volte`, onClick: () => up({ times: f.times + 1 }) }, `+`))),
        vpEl(`div`, { className: `vp-step` }, `Quanto sei sicuro?`),
        vpEl(`div`, { className: `vp-chips` }, chip(f.sure, `Sicuro`, () => up({ sure: !0 })), chip(!f.sure, `Forse`, () => up({ sure: !1 }))),
        dup > 0 && vpEl(`p`, { className: `vp-note` }, dup === 1 ? `Una data c'è già: non la metto due volte.` : `${dup} date ci sono già: non le metto due volte.`),
        vpEl(`button`, { className: `btn primary vp-go`, disabled: busy || !ready, onClick: go }, vpEl(O, { size: 16 }),
          !label ? `Scrivi cos'è` : !amount ? `Metti l'importo` : !f.date ? `Scegli il giorno` : f.date < G() ? `Il giorno è già passato` : !fresh.length ? `C'è già` : `Aggiungi ${inn ? `+` : `−`}${Y(amount)}${cost ? ` e −${Y(cost)} di costi` : ``} · ${vpDay(fresh[0])}${fresh.length > 1 ? ` e altre ${fresh.length - 1}` : ``}`))));
}

/* ---------- Calendario semplice ---------- */

function VpMove({ m, s, save }) {
  let entry = m.kind === `previsione` ? s.cashFlow.entries.find(x => x.id === m.id && x.sourceType === `manual`) : null;
  let [edit, setEdit] = (0, h.useState)(null), [busy, setBusy] = (0, h.useState)(!1);
  let later = entry ? s.cashFlow.entries.filter(x => x.sourceType === `manual` && x.status === `planned` && x.label === entry.label && x.direction === entry.direction && x.date >= entry.date) : [];
  let kind = { personale: `Personale`, spesa: m.category || `Spesa`, debito: `Debito`, incasso: `Incasso`, simulazione: `Prova`, previsione: m.certain ? `Previsto` : `Previsto, forse` }[m.kind] || ``;
  let line = [vpEl(`span`, { key: `a` }, m.label, vpEl(`small`, null, `${vpDay(m.date)} · ${kind}${m.overdue ? ` · arretrato` : ``}${entry ? ` · tocca per cambiare` : ``}`)),
    vpEl(`b`, { key: `b`, className: `num ` + (m.direction === `in` ? `pos` : `neg`) }, (m.direction === `in` ? `+` : `−`) + Y(m.amount))];
  if (!entry) return vpEl(`div`, { className: `vp-move` }, line);
  let del = ids => vpTry(setBusy, async () => { await save(ro(s, ids), ids.length === 1 ? `Previsione tolta` : `${ids.length} previsioni tolte`); });
  return vpEl(`div`, null,
    vpEl(`button`, { className: `vp-move`, 'aria-expanded': !!edit, onClick: () => setEdit(edit ? null : { amount: vpInput(entry.amount), date: entry.date }) }, line),
    edit && vpEl(`div`, { className: `vp-edit` },
      vpEl(`div`, { className: `vp-pair` },
        vpEl(`label`, { className: `field` }, vpEl(`span`, null, `Importo €`), vpEl(`input`, { inputMode: `decimal`, value: edit.amount, onChange: x => setEdit({ ...edit, amount: x.target.value }) })),
        vpEl(`label`, { className: `field` }, vpEl(`span`, null, `Giorno`), vpEl(`input`, { type: `date`, min: G(), value: edit.date, onChange: x => setEdit({ ...edit, date: x.target.value }) }))),
      vpEl(`div`, { className: `vp-chips`, style: { marginTop: 8 } },
        vpEl(`button`, { className: `btn sm primary`, disabled: busy || vpCents(edit.amount) <= 0 || !edit.date || edit.date < G(), onClick: () => vpTry(setBusy, async () => { await save(Na(s, { ...entry, amount: vpCents(edit.amount), date: edit.date }), `Previsione cambiata`) && setEdit(null); }) }, `Salva`),
        vpEl(`button`, { className: `btn sm`, disabled: busy, onClick: () => del([entry.id]) }, vpEl(Je, { size: 14 }), `Togli`),
        later.length > 1 && vpEl(`button`, { className: `btn sm`, disabled: busy, onClick: () => confirm(`Tolgo «${entry.label}» da ${vpDay(entry.date)} in poi (${later.length} volte)?`) && del(later.map(x => x.id)) }, `Togli anche le ${later.length - 1} dopo`))));
}

function VpWeek({ w: k, s, save, first }) {
  let late = k.moves.filter(m => m.overdue), rest = k.moves.filter(m => !m.overdue);
  return vpEl(`details`, { className: `vp-week`, open: first },
    vpEl(`summary`, null,
      vpEl(`span`, { className: `vp-wk` }, first ? `Questa settimana` : `${yo(k.from)} – ${yo(k.to)}`, vpEl(`small`, null,
        k.inn || k.out ? vpEl(h.Fragment, null, k.inn > 0 && vpEl(`em`, { className: `pos` }, `entra ` + Y(k.inn)), k.inn > 0 && k.out > 0 && ` · `, k.out > 0 && vpEl(`em`, { className: `neg` }, `esce ` + Y(k.out))) : `nessun movimento`)),
      vpEl(`span`, { className: `vp-left` }, vpEl(`small`, null, `ti restano`), vpEl(`b`, { className: `num` + (k.close < 0 ? ` neg` : ``) }, Y(k.close))),
      vpEl(ie, { size: 15, className: `vp-chev` })),
    vpEl(`div`, { className: `vp-moves` },
      late.length > 3 ? vpEl(`details`, { className: `vp-late` }, vpEl(`summary`, null, vpEl(`span`, null, `${late.length} arretrati da pagare`), vpEl(`b`, { className: `num neg` }, `−` + Y(W(late, m => m.amount)))), late.map(m => vpEl(VpMove, { key: m.id, m, s, save }))) : late.map(m => vpEl(VpMove, { key: m.id, m, s, save })),
      rest.map(m => vpEl(VpMove, { key: m.id, m, s, save })),
      !k.moves.length && vpEl(`p`, { className: `vp-note` }, `Niente in programma.`)));
}

function VpCalendar({ s, save }) {
  let [adv, setAdv] = (0, h.useState)(!1), [days, setDays] = (0, h.useState)(s.preferences.calendarDays), [day, setDay] = (0, h.useState)(null), [sims, setSims] = bo();
  let c = (0, h.useMemo)(() => ga(s, days, sims), [s, days, sims]), stats = (0, h.useMemo)(() => _a(s), [s]);
  let weeks = (0, h.useMemo)(() => {
    let m = new Map();
    for (let r of c.rows) {
      let k = q(r.date, -((vo(r.date) + 6) % 7)), v = m.get(k) || { from: k, to: q(k, 6), inn: 0, out: 0, moves: [] };
      v.inn += W(r.ins, x => x.amount); v.out += W(r.outs, x => x.amount); v.moves.push(...r.ins, ...r.outs); v.close = r.close; m.set(k, v);
    }
    return [...m.values()];
  }, [c]);
  let sw = vpEl(`div`, { className: `seg vp-switch` }, vpEl(`button`, { className: adv ? `` : `on`, onClick: () => setAdv(!1) }, `Semplice`), vpEl(`button`, { className: adv ? `on` : ``, onClick: () => setAdv(!0) }, `Completo`));
  if (adv) return vpEl(`div`, { className: `vp-adv` }, sw, vpEl(xo, { s, save }));
  let row = day && c.rows.find(r => r.date === day);
  return vpEl(`main`, { className: `page` },
    vpEl(Xi, { title: `Calendario`, sub: `Quanti soldi avrai: aggiungi quello che pensi di incassare e di spendere.` }, sw),
    vpEl(`div`, { className: `grid vp-kpis`, style: { marginBottom: 16 } },
      vpEl(Z, { hero: !0, label: `Hai oggi`, icon: nt, value: Y(c.start) }),
      vpEl(Z, { label: `Punto più basso`, icon: Ye, value: vpEl(Q, { v: c.low.close }), foot: vpDay(c.low.date) }),
      vpEl(Z, { label: `Tra ${days} giorni`, icon: Xe, value: vpEl(Q, { v: c.end.close }), foot: vpEl(h.Fragment, null, `solo cose sicure `, vpEl(`b`, null, vpEl(Q, { v: c.end.closeSafe }))) })),
    c.firstNegative && vpEl(`div`, { className: `vp-alert`, role: `status` }, vpEl(oe, { size: 17 }), vpEl(`span`, null, `Vai sotto zero ${vpDay(c.firstNegative.date)}. Al massimo ti mancano `, vpEl(`b`, null, Y(-c.low.close)), `.`)),
    vpEl(`div`, { className: `grid g-main vp-cols` },
      vpEl(`div`, { className: `stack` }, vpEl(VpPlan, { s, save }), vpEl(So, { rows: c.rows, sims, onOpen: setDay })),
      vpEl(`section`, { className: `card` },
        vpEl(`div`, { className: `card-head` }, vpEl(`h2`, null, `Settimana per settimana`)),
        vpEl(`div`, { className: `seg small`, style: { marginBottom: 6 } }, [30, 60, 90, 180].map(k => vpEl(`button`, { key: k, className: days === k ? `on` : ``, onClick: () => setDays(k) }, k + ` giorni`))),
        sims.length > 0 && vpEl(`p`, { className: `vp-note` }, `Conto anche ${sims.length} ${sims.length === 1 ? `serata in prova` : `serate in prova`}. `, vpEl(`button`, { className: `link`, onClick: () => setSims([]) }, `Togli`)),
        weeks.map((k, i) => vpEl(VpWeek, { key: k.from, w: k, s, save, first: i === 0 })))),
    row && vpEl(Co, { day: row, s, sims, stats, onClose: () => setDay(null), onSim: x => setSims(o => [...o.filter(z => z.date !== x.date), x]), onUnsim: x => setSims(o => o.filter(z => z.date !== x)), save }));
}
