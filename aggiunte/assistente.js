// Assistente a voce. Le domande sui numeri e le previsioni si risolvono qui, subito e senza AI;
// tutto il resto va alla funzione /api/assistant già esistente. Non registra mai pagamenti da solo.
function VpMic({ size: n = 19, ...p }) { return vpEl(`svg`, { width: n, height: n, viewBox: `0 0 24 24`, fill: `none`, stroke: `currentColor`, strokeWidth: 2, strokeLinecap: `round`, strokeLinejoin: `round`, 'aria-hidden': !0, ...p }, vpEl(`rect`, { x: 9, y: 2, width: 6, height: 12, rx: 3 }), vpEl(`path`, { d: `M19 10v1a7 7 0 0 1-14 0v-1M12 18v4` })); }
var vpGiorni = [`domenica`, `lunedi`, `martedi`, `mercoledi`, `giovedi`, `venerdi`, `sabato`];
var vpMesi = [`gennaio`, `febbraio`, `marzo`, `aprile`, `maggio`, `giugno`, `luglio`, `agosto`, `settembre`, `ottobre`, `novembre`, `dicembre`];
var vpPlain = x => x.toLowerCase().normalize(`NFD`).replace(/[\u0300-\u036f]/g, ``).replace(/[’`]/g, `'`);
var vpSayDay = d => d === G() ? `oggi` : d === q(G(), 1) ? `domani` : `${[`domenica`, `lunedì`, `martedì`, `mercoledì`, `giovedì`, `venerdì`, `sabato`][vo(d)]} ${+d.slice(8)} ${vpMesi[+d.slice(5, 7) - 1]}`;

// Trova una data nella frase e la toglie dal testo.
function vpFindDate(x) {
  let t = G(), hit = (re, f) => { let m = x.match(re); if (!m) return null; let d = f(m); return d ? { date: d, rest: x.replace(m[0], ` `) } : null; };
  let make = (y, m, d) => { let v = `${y}-${String(m).padStart(2, `0`)}-${String(d).padStart(2, `0`)}`, ok = new Date(v + `T00:00:00Z`); return !isNaN(ok) && ok.toISOString().slice(0, 10) === v ? v : ``; };
  return hit(/\bdopodomani\b/, () => q(t, 2)) || hit(/\bdomani\b/, () => q(t, 1)) || hit(/\b(oggi|stasera|adesso)\b/, () => t)
    || hit(/\b(?:tra|fra) (\d+|un|una|due|tre|quattro) (giorn[oi]|settiman[ae]|mes[ei])\b/, m => { let n = +m[1] || { un: 1, una: 1, due: 2, tre: 3, quattro: 4 }[m[1]]; return m[2][0] === `g` ? q(t, n) : m[2][0] === `s` ? q(t, n * 7) : vpAddMonths(t, n); })
    || hit(new RegExp(`\\b(?:(?:il|al|per il|del|entro il) )?(\\d{1,2}|primo|1°) (${vpMesi.join(`|`)})(?: (20\\d\\d))?\\b`), m => { let d = +m[1] || 1, k = vpMesi.indexOf(m[2]) + 1, y = +m[3] || +t.slice(0, 4), v = make(y, k, d); return v && !m[3] && v < t ? make(y + 1, k, d) : v; })
    || hit(/\b(?:il|al|per il|del|entro il) (\d{1,2}|primo)(?![\d.,]| ?(?:euro|€|mila))\b/, m => { let d = m[1] === `primo` ? 1 : +m[1]; return d >= 1 && d <= 31 ? Ia(d) : ``; })
    || hit(/\bfine mese\b/, () => q(vpAddMonths(t.slice(0, 8) + `01`, 1), -1))
    || hit(new RegExp(`\\b(?:(?:di|per|a|il|questo|questa|prossimo|prossima) )?(${vpGiorni.join(`|`)})( prossimo| prossima)?\\b`), m => vpNextDay(vpGiorni.indexOf(m[1])));
}
function vpFindMoney(x) {
  let m = x.match(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?\s*(k\b|mila\b)?\s*(?:€|euro\b)?(?:\s*e\s*(\d{1,2})\b(?: centesimi)?)?/);
  if (m) { let n = +m[1].replace(/\./g, ``), dec = m[2] ? +m[2].padEnd(2, `0`) / 100 : 0, c = m[3] ? (n + dec) * 1e5 : (n + dec) * 100 + (m[4] ? +m[4] : 0); return { cents: Math.round(c), rest: x.replace(m[0], ` `) }; }
  let w = [[/\b(due|tre|quattro|cinque|sei|sette|otto|nove|dieci)\s?mila\b/, m => ({ due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10 })[m[1]] * 1e5], [/\bmille\b/, () => 1e5], [/\b(due|tre|quattro|cinque|sei|sette|otto|nove)?cento\b/, m => ({ due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9 }[m[1]] || 1) * 1e4], [/\bcinquanta\b/, () => 5e3]];
  for (let [re, f] of w) { let k = x.match(re); if (k) return { cents: f(k), rest: x.replace(k[0], ` `).replace(/\beuro\b/, ` `) }; }
  return null;
}
var vpPages = [[/calendario/, `calendario`, `il calendario`], [/personale|persone|staff/, `persone`, `il personale`], [/cassa|liquidita|banca/, `cassa`, `la cassa`], [/serat[ae]/, `serate`, `le serate`], [/cost[oi]|spes[ae]/, `costi`, `i costi`], [/bottigli|conto vendita/, `contovendita`, `il conto vendita`], [/compenso/, `compenso`, `il tuo compenso`], [/rientro|debit/, `rientro`, `il piano di rientro`], [/impostazioni/, `impostazioni`, `le impostazioni`]];
var vpList = a => a.length < 2 ? a.join(``) : a.slice(0, -1).join(`, `) + ` e ` + a.at(-1);

function vpBrief(s) {
  let t = G(), n = ti(s), c = ga(s, 30), week = c.rows.slice(0, 8), outs = week.flatMap(r => r.outs), ins = week.flatMap(r => r.ins), staff = vpStaff(s), night = s.nights.filter(x => x.date >= t).sort((a, b) => a.date.localeCompare(b.date))[0];
  let say = [`Hai ${Y(n.total)} in tutto${n.cash !== null && n.bank !== null ? `: ${Y(n.cash)} in contanti e ${Y(n.bank)} in banca` : ``}.`];
  say.push(outs.length ? `Nei prossimi 7 giorni escono ${Y(W(outs, m => m.amount))}${ins.length ? ` ed entrano ${Y(W(ins, m => m.amount))}` : ``}.` : `Nei prossimi 7 giorni non hai uscite in programma.`);
  staff.due > 0 && say.push(`Al personale devi ${Y(staff.due)}.`);
  c.firstNegative ? say.push(`Attenzione: con quello che c'è in calendario vai sotto zero ${vpSayDay(c.firstNegative.date)}.`) : say.push(`Il punto più basso del mese è ${Y(c.low.close)}, ${vpSayDay(c.low.date)}.`);
  night && say.push(`Prossima serata: ${night.name}, ${vpSayDay(night.date)}.`);
  return say.join(` `);
}

// Domande su un mese, una persona o una serata: solo numeri già registrati.
var vpMonthName = k => vpMesi[+k.slice(5) - 1] + (k.slice(0, 4) === G().slice(0, 4) ? `` : ` ` + k.slice(0, 4));
function vpMonth(name, ahead) {
  let t = G().slice(0, 7), y = +t.slice(0, 4), k = String(vpMesi.indexOf(name) + 1).padStart(2, `0`), v = `${y}-${k}`;
  return ahead ? (v < t ? `${y + 1}-${k}` : v) : (v > t ? `${y - 1}-${k}` : v);
}
function vpFacts(s, x) {
  let mesi = vpMesi.join(`|`), owe = /\b(pag\w*|devo|dare|dobbiamo|manca\w*)\b/.test(x), staff = /\b(personale|staff|ragazzi|dipendenti)\b/.test(x), x2 = x.replace(/\b(questo mese|mese corrente)\b/, vpMesi[+G().slice(5, 7) - 1]).replace(/\b(mese scorso|scorso mese)\b/, vpMesi[(+G().slice(5, 7) + 10) % 12]);
  let any = x2.match(new RegExp(`\\b(${mesi})\\b`));
  if (staff && any) {
    let work = x2.match(new RegExp(`\\b(?:personale|staff|ragazzi|dipendenti|serate|lavoro)(?: del mese)? (?:di |d')?(${mesi})\\b`)), when = !work && x2.match(new RegExp(`\\b(?:a|ad|in|entro|nel mese di) (${mesi})\\b`));
    if (when) {
      let k = vpMonth(when[1], !0), v = vpStaff(s), rows = v.open.map(p => [p.name, W(p.items.filter(i => i.date.startsWith(k)), i => i.due)]).filter(i => i[1] > 0).sort((a, b) => b[1] - a[1]), flex = W(v.open.flatMap(p => p.items.filter(i => !i.date)), i => i.due), late = W(v.open.flatMap(p => p.items.filter(i => i.date && i.date < G())), i => i.due);
      return { say: `A ${vpMonthName(k)} hai da pagare ${Y(W(rows, i => i[1]))} di personale${rows.length ? `: ${vpList(rows.slice(0, 8).map(i => `${i[0]} ${Y(i[1])}`))}${rows.length > 8 ? ` e altri ${rows.length - 8}` : ``}` : ``}.${late ? ` In più hai ${Y(late)} già in ritardo.` : ``}${flex ? ` E ${Y(flex)} da dare quando si può.` : ``}`, link: `persone` };
    }
    let k = vpMonth((work || any)[1]), m = hi(s, k), rows = m.people.filter(p => p.due > 0).sort((a, b) => b.due - a.due);
    if (!m.people.length) return { say: `Per ${vpMonthName(k)} non ho costi del personale registrati.`, link: `persone` };
    return { say: rows.length ? `Per il personale di ${vpMonthName(k)} devi ancora pagare ${Y(m.due)}: ${vpList(rows.slice(0, 8).map(p => `${p.name} ${Y(p.due)}`))}${rows.length > 8 ? ` e altri ${rows.length - 8}` : ``}. In tutto il mese costa ${Y(m.total)} e hai già pagato ${Y(m.paid)}. Conto solo le serate già inserite.` : `Il personale di ${vpMonthName(k)} è tutto pagato: ${Y(m.total)}.`, link: `persone` };
  }
  if (owe && /\b(quant[oi]|devo|dobbiamo)\b/.test(x)) {
    let who = hi(s).people.filter(p => { let n = vpPlain(p.name).trim(); return n.length > 2 && new RegExp(`(^|[^\\p{L}])${n.replace(/[^\p{L}\p{N} ]/gu, `.`)}(?![\\p{L}])`, `u`).test(x); });
    if (who.length === 1) { let p = who[0], o = vpStaff(s).open.find(i => i.key === p.key); return { say: p.due > 0 ? `A ${p.name} devi ${Y(p.due)}${o ? `. ${vpWhenPaid(o)}` : ``}.` : `${p.name} è a posto: gli hai già dato tutto.`, link: `persone` }; }
  }
  let last = /\bultima serata\b/.test(x), dayName = x.match(new RegExp(`\\b(${vpGiorni.join(`|`)})( scorso| scorsa)?\\b`));
  if (last || (/\b(incassat\w*|incasso|guadagnat\w*|com'e andat\w*|come e andat\w*)\b/.test(x) && (any || dayName))) {
    let done = Fi(s).map(n => Pi(s, n)).filter(n => n.past && n.hasIncome).sort((a, b) => a.night.date.localeCompare(b.night.date)), k = any && vpMonth(any[1]);
    let set = last ? done.slice(-1) : k ? done.filter(n => n.night.date.startsWith(k)) : done.filter(n => vo(n.night.date) === vpGiorni.indexOf(dayName[1])).slice(-1);
    if (!set.length) return { say: `Non ho incassi registrati per ${k ? vpMonthName(k) : last ? `l'ultima serata` : `quella serata`}.`, link: `serate` };
    return { say: `${k && !last ? `A ${vpMonthName(k)}, in ${set.length} ${set.length === 1 ? `serata` : `serate`},` : `${set[0].night.name}, ${vpSayDay(set[0].night.date)}:`} incasso netto ${Y(W(set, n => n.settlement.net))}, costi ${Y(W(set, n => n.costs))}, risultato ${Y(W(set, n => n.result))}.`, link: `serate` };
  }
  return null;
}

// Risposta immediata, oppure null se serve l'AI. pend = previsione in attesa di dati o di conferma.
function vpLocal(s, text, pend) {
  let x = vpPlain(text).trim().replace(/[.!?]+$/, ``), words = x.split(/\s+/).length;
  if (pend) {
    if (/^(no|annulla|lascia stare|lascia perdere|niente|non)\b/.test(x)) return { say: `Va bene, non aggiungo niente.`, pend: null };
    if (pend.ready && /^(si|ok|okay|va bene|conferma|confermo|certo|esatto|giusto|aggiungi|salva)\b/.test(x) && words < 5) return { save: pend };
    let d = vpFindDate(x), m = vpFindMoney(d ? d.rest : x);
    if (d || m) return vpAskMissing({ ...pend, date: d?.date || pend.date, amount: m?.cents || pend.amount });
  }
  let verb = /\b(aggiungi|aggiungimi|metti|mettimi|prevedi|segna|segnami|inserisci|programma|calcola che)\b/.test(x), inn = /\b(entrata|entrate|incasso|incassi|incassare|incassero|entrano)\b/.test(x), out = /\b(uscita|uscite|costo|costi|spesa|spese|pagare|pagamento|escono)\b/.test(x);
  if (/\b(ho|abbiamo) (gia )?(pagato|incassato|speso)\b/.test(x) && !/\b(quant[oiae]|chi|cosa|quando|se|perche|come)\b/.test(x)) return { say: `I pagamenti già fatti non li registro a voce, così non rischio di sbagliare i conti. Ti porto nella pagina giusta: ${/pagato/.test(x) ? `Personale` : /incassato/.test(x) ? `Serate` : `Costi`}.`, go: /pagato/.test(x) ? `persone` : /incassato/.test(x) ? `serate` : `costi`, pend: null };
  if (verb && (inn || out || vpFindMoney(x)) && words < 25) {
    let d = vpFindDate(x), m = vpFindMoney(d ? d.rest : x), rest = m ? m.rest : d ? d.rest : x;
    let label = rest.replace(/\b(l|d|dell|all|nell|un)'/g, ` `).replace(/\b(aggiungi|aggiungimi|metti|mettimi|prevedi|segna|segnami|inserisci|programma|calcola|che|un'|un|una|uno|entrata|entrate|incasso|incassi|incassare|incassero|entrano|uscita|uscite|costo|costi|spesa|spese|pagare|pagamento|escono|prevista|previsto|previste|previsti|euro|di|da|del|dello|della|dei|per|il|lo|la|i|le|gli|a|al|in|nel|calendario|devo|e|con|verso)\b/g, ` `).replace(/[^\p{L}\p{N} ]/gu, ` `).replace(/\s+/g, ` `).trim().slice(0, 100);
    return vpAskMissing({ dir: inn && !out ? `in` : `out`, label: label ? label[0].toUpperCase() + label.slice(1) : inn && !out ? `Entrata prevista` : `Uscita prevista`, amount: m?.cents || 0, date: d?.date || `` });
  }
  let page = /^(apri|aprimi|vai|portami|fammi vedere|mostrami)\b/.test(x) && words < 8 && vpPages.find(([re]) => re.test(x));
  if (page) return { say: `Apro ${page[2]}.`, go: page[1], pend: null };
  if (words < 22 && !/\b(come (posso|faccio|organizzo|distribuisco)|consigli\w*|perche|conviene|secondo te)\b/.test(x)) { let f = vpFacts(s, x); if (f) return { ...f, pend: null }; }
  if (words > 11) return null;
  if (/\b(il punto|riassunto|riepilogo|situazione|come siamo messi|come stiamo messi|novita)\b/.test(x)) return { say: vpBrief(s), pend: null };
  if (/\bquant[oi]\b.*\b(avro|avremo|ci sara|restano|restera|resta)\b/.test(x)) {
    let d = vpFindDate(x)?.date || q(G(), 30), days = vpDayNo(d) - vpDayNo(G()); if (days < 0 || days > 365) return null;
    let e = ga(s, days).end; return { say: `${vpSayDay(d)[0].toUpperCase() + vpSayDay(d).slice(1)} dovresti avere ${Y(e.close)}. Contando solo le cose sicure, ${Y(e.closeSafe)}.`, pend: null };
  }
  if (/\b(chi)\b.*\b(pag\w*|devo|dare)\b|\b(personale|staff|ragazzi)\b.*\b(pag\w*|devo|dare)\b|\b(pag\w*|devo|dare)\b.*\b(personale|staff|ragazzi)\b/.test(x)) {
    let v = vpStaff(s); if (!v.open.length) return { say: `Il personale è tutto pagato.`, pend: null };
    return { say: `Al personale devi ${Y(v.due)}. ` + v.groups.map(g => `${g.id === `d15` ? `Il 15 del mese` : g.label}: ${vpList(g.people.slice(0, 6).map(p => `${p.name} ${Y(p.due)}`))}${g.people.length > 6 ? ` e altri ${g.people.length - 6}` : ``}.`).join(` `), go: null, link: `persone`, pend: null };
  }
  if (/\b(cosa|quali|che cosa|che)\b.*\b(pagare|scadenz\w*|uscite|spese|escono)\b|\bprossime (uscite|scadenze|spese)\b/.test(x)) {
    let outs = ga(s, 7).rows.flatMap(r => r.outs).sort((a, b) => b.amount - a.amount);
    return { say: outs.length ? `Nei prossimi 7 giorni escono ${Y(W(outs, m => m.amount))}. Le più grosse: ${vpList(outs.slice(0, 5).map(m => `${m.label} ${Y(m.amount)}${m.overdue ? `, in ritardo` : `, ${vpSayDay(m.date)}`}`))}.` : `Nei prossimi 7 giorni non hai uscite in programma.`, link: `calendario`, pend: null };
  }
  if (/\bquant[oi]\b.*\b(cassa|soldi|contanti|banca|liquidita)\b/.test(x) && !/\b(devo|pag\w*|incass\w*|guadagn\w*|spes\w*)\b/.test(x)) { let n = ti(s); return { say: `Hai ${Y(n.total)}${n.cash !== null && n.bank !== null ? `: ${Y(n.cash)} in contanti e ${Y(n.bank)} in banca` : ``}.`, link: `cassa`, pend: null }; }
  return null;
}
function vpAskMissing(p) {
  let what = p.dir === `in` ? `entrata` : `uscita`;
  if (p.date && p.date < G()) p = { ...p, date: `` };
  if (!p.amount) return { say: `Di quanto è l'${what}?`, pend: { ...p, ready: !1 } };
  if (!p.date) return { say: `Per che giorno?`, pend: { ...p, ready: !1 } };
  return { say: `${p.dir === `in` ? `Entrata` : `Uscita`} prevista: ${p.label}, ${Y(p.amount)}, ${vpSayDay(p.date)}. Confermi?`, pend: { ...p, ready: !0 } };
}

/* ---------- Voce ---------- */

var vpSpoken = x => x.replace(/[*_#`•]/g, ` `).replace(/(\d)\.(?=\d{3})/g, `$1`).replace(/,00(?=\s?€)/g, ``).replace(/\s?€/g, ` euro`).replace(/−|(?<=\s)-(?=\d)/g, `meno `).replace(/\s+/g, ` `).trim();
function vpSpeak(text, end) {
  let sy = window.speechSynthesis; if (!sy || !window.SpeechSynthesisUtterance) { end?.(); return; }
  sy.cancel();
  let it = sy.getVoices().filter(v => /^it/i.test(v.lang)), voice = it.find(v => /premium|enhanced|natural|google|siri/i.test(v.name)) || it[0];
  // pezzi corti: le frasi lunghe si interrompono su alcuni telefoni
  let parts = (vpSpoken(text).match(/[^.!?;:]+[.!?;:]*/g) || []).map(x => x.trim()).filter(Boolean), over = !1, finish = () => { over || (over = !0, end?.()); };
  if (!parts.length) return finish();
  parts.forEach((p, i) => { let u = new SpeechSynthesisUtterance(p); u.lang = `it-IT`; voice && (u.voice = voice); u.rate = 1.05; i === parts.length - 1 && (u.onend = finish); u.onerror = finish; sy.speak(u); });
}

function VpAssistant({ s, save, revision }) {
  let SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let [state, setState] = (0, h.useState)(`fermo`), [live, setLive] = (0, h.useState)(``), [text, setText] = (0, h.useState)(``), [err, setErr] = (0, h.useState)(``), [pend, setPend] = (0, h.useState)(null), [chat, setChat] = (0, h.useState)([]), [offers, setOffers] = (0, h.useState)([]), [ai, setAi] = (0, h.useState)(null), [busy, setBusy] = (0, h.useState)(!1);
  let [voice, setVoice] = (0, h.useState)(() => { try { return localStorage.getItem(`vp-voce`) !== `no`; } catch { return !0; } });
  let now = (0, h.useRef)({}), rec = (0, h.useRef)(null), hands = (0, h.useRef)(!1), log = (0, h.useRef)(null), alive = (0, h.useRef)(!0), working = (0, h.useRef)(!1);
  now.current = { s, save, revision, pend, voice };
  let old = s.assistant.messages.slice(-12).map(m => ({ id: m.id, who: m.role === `user` ? `tu` : `lui`, text: m.content })).filter(m => !chat.some(c => c.text === m.text)), all = [...old, ...chat];
  (0, h.useEffect)(() => {
    alive.current = !0; window.speechSynthesis?.getVoices();
    fetch(`/api/assistant`, { cache: `no-store` }).then(async r => { let j = await r.json(); alive.current && setAi(r.ok && j.configured === !0); }).catch(() => alive.current && setAi(!1));
    return () => { alive.current = !1; hands.current = !1; rec.current?.abort(); window.speechSynthesis?.cancel(); };
  }, []);
  (0, h.useEffect)(() => { log.current && (log.current.scrollTop = log.current.scrollHeight); }, [chat.length, state]);
  let add = (who, t, extra) => setChat(o => [...o, { id: crypto.randomUUID(), who, text: t, ...extra }]);
  let answer = (t, extra) => {
    add(`lui`, t, extra); if (!alive.current) return;
    let next = () => { if (!alive.current) return; hands.current && !extra?.go ? listen() : setState(`fermo`); if (extra?.go) location.hash = `#/` + extra.go; };
    if (now.current.voice) { setState(`parla`); vpSpeak(t, next); } else next();
  };
  function listen() {
    if (!SR) return; setErr(``); setLive(``); let r = new SR(), heard = ``, failed = !1;
    rec.current?.abort(); rec.current = r; r.lang = `it-IT`; r.interimResults = !0; r.continuous = !1; r.maxAlternatives = 1;
    r.onresult = e => { heard = Array.from(e.results).map(x => x[0].transcript).join(` `).trim(); setLive(heard); };
    r.onerror = e => { if (e.error === `aborted`) return; failed = !0; hands.current = !1; setErr(e.error === `not-allowed` || e.error === `service-not-allowed` ? `Il microfono è bloccato: dai il permesso a questo sito nelle impostazioni del browser, oppure scrivi qui sotto.` : e.error === `no-speech` ? `Non ho sentito niente. Tocca e riprova.` : `Il microfono non risponde. Riprova o scrivi qui sotto.`); };
    r.onend = () => { if (rec.current !== r || !alive.current) return; rec.current = null; setLive(``); heard && !failed ? ask(heard) : (hands.current = !1, setState(`fermo`)); };
    try { r.start(); setState(`ascolta`); } catch { hands.current = !1; setState(`fermo`); setErr(`Il microfono non parte. Riprova o scrivi qui sotto.`); }
  }
  let tap = () => {
    if (state === `ascolta`) { rec.current?.stop(); return; }
    if (state === `parla`) { hands.current = !1; window.speechSynthesis?.cancel(); setState(`fermo`); return; }
    if (state === `pensa`) return;
    if (!SR) { setErr(`Questo browser non ascolta la voce. Scrivi, oppure usa il microfono della tastiera.`); return; }
    // su iPhone la voce parte solo se sbloccata da un tocco
    if (voice && window.speechSynthesis) { let u = new SpeechSynthesisUtterance(` `); u.volume = 0; speechSynthesis.speak(u); }
    hands.current = !0; listen();
  };
  let confirmPlan = async p => {
    let c = now.current, next = structuredClone(c.s); next.cashFlow.entries.push(Cr.parse({ id: crypto.randomUUID(), date: p.date, label: p.label, direction: p.dir, amount: p.amount, certainty: p.dir === `out` ? `certain` : `possible`, notes: `Prevista dall'assistente` }));
    let ok = await c.save(U.parse(next), `${p.label}: in calendario`); setPend(null);
    answer(ok ? `Fatto. ${p.label} è in calendario ${vpSayDay(p.date)}.` : `Non sono riuscito a salvare. Riprova tra poco.`, ok ? { link: `calendario` } : { bad: !0 });
  };
  async function ask(raw) {
    let t = raw.trim(); if (!t || working.current) return; working.current = !0; setText(``); setErr(``); add(`tu`, t); setState(`pensa`);
    try {
      let c = now.current, r = vpLocal(c.s, t, c.pend);
      if (r?.save) return await confirmPlan(r.save);
      if (r) { setPend(r.pend || null); return answer(r.say, { go: r.go, link: r.link }); }
      setPend(null); setOffers([]);
      let res = await fetch(`/api/assistant`, { method: `POST`, headers: { 'Content-Type': `application/json` }, body: JSON.stringify({ message: t.slice(0, 6e3), revision: c.revision }) }), j = await res.json().catch(() => ({}));
      if (!res.ok || typeof j.reply !== `string`) throw Error(/credito|fatturazione|limite di spesa/i.test(j.error || ``) ? `Per questa domanda mi serve l'AI, ma il credito OpenAI è finito. Su cassa, personale, serate e calendario ti rispondo lo stesso.` : typeof j.error === `string` ? j.error : `Il ragionamento AI adesso non risponde.`);
      let full = [j.reply, j.questions?.length && `Dimmi: ` + j.questions.join(` `), j.nextSteps?.length && `Prossimi passi:\n` + j.nextSteps.map(k => `• ` + k).join(`\n`)].filter(Boolean).join(`\n\n`).slice(0, 12e3);
      setOffers(j.agreementProposals || []);
      if (j.revision === now.current.revision) {
        let next = structuredClone(now.current.s), at = new Date().toISOString();
        next.assistant.messages = [...next.assistant.messages, { id: crypto.randomUUID(), role: `user`, content: t, createdAt: at }, { id: crypto.randomUUID(), role: `assistant`, content: full, createdAt: at }].slice(-200);
        await now.current.save(U.parse(next), ``);
      }
      answer(full, { say: j.reply });
    } catch (e) { hands.current = !1; answer(e instanceof Error ? e.message : `Non riesco a rispondere adesso.`, { bad: !0 }); }
    finally { working.current = !1; }
  }
  let accept = a => vpTry(setBusy, async () => {
    let next = structuredClone(s), was = next.assistant.agreements.find(x => x.personKey === a.personKey);
    next.assistant.agreements = [...next.assistant.agreements.filter(x => x.personKey !== a.personKey), { ...a, id: was?.id || crypto.randomUUID() }];
    await save(U.parse(next), `Accordo con ${a.name} salvato`) && setOffers(o => o.filter(x => x !== a));
  });
  let label = { fermo: SR ? `Tocca e parla` : `Scrivi qui sotto`, ascolta: live || `Ti ascolto…`, pensa: `Ci penso…`, parla: `Tocca per fermarmi` }[state];
  let tips = [`Fammi il punto`, `Chi devo pagare?`, `Cosa devo pagare questa settimana?`, `Quanto avrò a fine mese?`, `Aggiungi uscita di 200 euro per idraulico venerdì`];
  return vpEl(`main`, { className: `page vp-ai` },
    vpEl(`section`, { className: `vp-stage is-` + state },
      vpEl(`div`, { className: `vp-aihead` }, vpEl(`span`, null, vpEl(`h1`, null, `Elemento`), vpEl(`small`, null, ai === null ? `mi collego…` : ai ? `pronto` : `rispondo sui tuoi numeri · ragionamento AI non collegato`)),
        vpEl(`button`, { className: `vp-voice`, 'aria-pressed': voice, onClick: () => { let v = !voice; setVoice(v); v || (window.speechSynthesis?.cancel(), state === `parla` && setState(`fermo`)); try { localStorage.setItem(`vp-voce`, v ? `si` : `no`); } catch {} } }, voice ? `Voce accesa` : `Voce spenta`)),
      vpEl(`button`, { className: `vp-orb`, onClick: tap, 'aria-label': state === `ascolta` ? `Ho finito di parlare` : state === `parla` ? `Ferma la voce` : `Parla con Elemento` }, vpEl(`i`), vpEl(`i`), vpEl(`i`), vpEl(`span`, null, state === `ascolta` || state === `parla` ? vpEl(`em`, { className: `vp-bars` }, [0, 1, 2, 3, 4].map(k => vpEl(`b`, { key: k }))) : vpEl(VpMic, { size: 44 }))),
      vpEl(`p`, { className: `vp-live`, role: `status` }, label),
      err && vpEl(`p`, { className: `vp-aierr`, role: `alert` }, err),
      pend?.ready && state !== `pensa` && vpEl(`div`, { className: `vp-confirm` }, vpEl(`span`, null, vpEl(`small`, null, pend.dir === `in` ? `Entrata prevista` : `Uscita prevista`), vpEl(`b`, null, pend.label), vpEl(`small`, null, vpSayDay(pend.date))), vpEl(`strong`, { className: `num` }, (pend.dir === `in` ? `+` : `−`) + Y(pend.amount)),
        vpEl(`button`, { onClick: () => ask(`no`) }, `No`), vpEl(`button`, { className: `yes`, onClick: () => ask(`sì`) }, `Conferma`)),
      vpEl(`div`, { className: `vp-tips` }, tips.map(k => vpEl(`button`, { key: k, disabled: state === `pensa`, onClick: () => { rec.current?.abort(); hands.current = !1; ask(k); } }, k)))),
    vpEl(`section`, { className: `card vp-chat` },
      vpEl(`div`, { ref: log, className: `vp-log`, role: `log`, 'aria-label': `Conversazione` }, !all.length && vpEl(`p`, { className: `empty` }, `Chiedimi dei soldi, del personale o di una serata.`),
        all.map(m => vpEl(`div`, { key: m.id, className: `vp-msg ` + m.who + (m.bad ? ` bad` : ``) }, m.text, m.link && vpEl(`a`, { href: `#/` + m.link }, `Apri ${vpPages.find(p => p[1] === m.link)[2]}`))),
        offers.map((a, i) => vpEl(`div`, { key: i, className: `vp-msg lui` }, `Accordo proposto con ${a.name}: ${a.terms}`, vpEl(`button`, { className: `btn sm primary`, disabled: busy, onClick: () => accept(a) }, `Salva accordo`)))),
      vpEl(`form`, { className: `vp-write`, onSubmit: e => { e.preventDefault(); rec.current?.abort(); hands.current = !1; ask(text); } },
        vpEl(`input`, { value: text, maxLength: 6e3, placeholder: `Oppure scrivi…`, 'aria-label': `Scrivi a Elemento`, onChange: e => setText(e.target.value) }), vpEl(`button`, { className: `btn primary`, disabled: !text.trim() || state === `pensa` }, `Invia`)),
      vpEl(`p`, { className: `vp-note` }, `Non fa pagamenti e chiede sempre conferma prima di aggiungere qualcosa. L'ascolto usa il servizio vocale del telefono o del browser.`)));
}
