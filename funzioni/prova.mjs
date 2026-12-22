// Prova della funzione con un finto archivio e un finto Claude: nessun costo, nessun dato vero.
import http from 'node:http'; import assert from 'node:assert';
let state = { assistant: { messages: [] } }, mode = 'ok', visto = null;
const data = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
const srv = http.createServer((q, r) => { let b = ''; q.on('data', d => b += d).on('end', () => {
  const j = (o, s = 200) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (q.url === '/api/data') return q.headers.cookie === 'pin=ok' ? j({ state, revision: 7 }) : j({ error: 'pin' }, 401);
  visto = JSON.parse(b); if (mode === '429' || mode === '401') return j({ type: 'error', error: { type: 'x', message: 'no' } }, +mode);
  const text = mode === 'rotto' ? '{"risp' : JSON.stringify({ risposta: 'Ti conviene pagare prima l’affitto.', azioni: [{ tipo: 'uscita', descrizione: 'Affitto', euro: 1250.5, data, voce: 0 }, { tipo: 'uscita', descrizione: 'Passata', euro: 5, data: '2020-01-01', voce: 0 }, { tipo: 'sposta', descrizione: '', euro: 0, data, voce: 3 }] });
  j({ id: 'm', type: 'message', role: 'assistant', model: visto.model, content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text }], stop_reason: mode === 'rifiuto' ? 'refusal' : 'end_turn', usage: { input_tokens: 10, output_tokens: 5 } });
}); }).listen(0, async () => {
  const O = `http://localhost:${srv.address().port}`; process.env.ANTHROPIC_BASE_URL = O; process.env.ANTHROPIC_API_KEY = 'finta';
  const { default: f, AL_GIORNO, storico } = await import(process.argv[2] || './claude.mjs');
  const go = async (b = {}, h = {}) => { const r = await f(new Request(O + '/api/claude', { method: 'POST', headers: { origin: O, cookie: 'pin=ok', ...h }, body: JSON.stringify({ message: 'ciao', situazione: 'x', ...b }) })); return [r.status, await r.json()]; };
  assert.deepEqual(await (await f(new Request(O + '/api/claude'))).json(), { configured: true });
  let [s, j] = await go(); assert.equal(s, 200); assert.equal(j.revision, 7); assert.deepEqual(j.actions.map(a => [a.tipo, a.centesimi, a.voce]), [['uscita', 125050, 0], ['sposta', 0, 3]]); assert.equal(visto.model, 'claude-opus-5-6');
  assert.equal((await go({}, { cookie: 'pin=no' }))[0], 401); assert.equal((await go({}, { origin: 'https://altro.it' }))[0], 403); assert.equal((await go({ message: '' }))[0], 400); assert.equal((await go({ situazione: 'x'.repeat(30001) }))[0], 400);
  for (const [m, c] of [['rotto', 502], ['rifiuto', 422], ['429', 429], ['401', 503]]) { mode = m; assert.equal((await go())[0], c, m); } mode = 'ok';
  const msg = (role, content) => ({ role, content, createdAt: new Date().toISOString() });
  assert.deepEqual(storico([msg('assistant', 'a'), msg('user', 'b'), msg('user', 'c'), msg('assistant', 'd'), msg('user', 'e')]), [{ role: 'user', content: 'b\nc' }, { role: 'assistant', content: 'd' }]);
  state.assistant.messages = Array.from({ length: AL_GIORNO }, () => [msg('user', 'q'), msg('assistant', 'r')]).flat(); visto = null; [s, j] = await go(); assert.equal(s, 429); assert.match(j.error, /crediti/); assert.equal(visto, null);
  console.log('FUNZIONE OK'); srv.close();
});
