"""Pubblica sito/ su Netlify in produzione, tenendo le funzioni server già online.

Uso: python3 strumenti/pubblica.py [--bozza]   (--bozza = solo controllo, non va online; token in NETLIFY_TOKEN, se non lo mette già il proxy)
Il token NON va mai scritto in questo repository.

Attenzione: le pubblicazioni fatte senza build_data (runtimeAPIVersion) rispondevano al PIN ma poi
davano «archivio vuoto» o 503. Un PIN sbagliato rifiutato NON basta come prova: dopo ogni
pubblicazione va controllato, entrando davvero, che i dati si vedano.
Per tornare indietro: python3 strumenti/pubblica.py --rimetti ID_VERSIONE
"""
import hashlib, json, os, re, sys, time, urllib.error, urllib.request
from pathlib import Path

SITE = 'e1384a96-99ab-46ae-9b48-48ac7cdc346a'
URL = 'https://elemento-viper-club.netlify.app'
ROOT = Path(__file__).resolve().parent.parent / 'sito'
PRONTE = ROOT.parent / 'funzioni' / 'pronte'  # create da «npm run zip»; se mancano, la funzione claude già online resta com'è


def api(method, path, data=None, ct='application/json'):
    head = {'Content-Type': ct}
    if os.environ.get('NETLIFY_TOKEN'):
        head['Authorization'] = 'Bearer ' + os.environ['NETLIFY_TOKEN']
    req = urllib.request.Request('https://api.netlify.com/api/v1' + path, method=method, data=data, headers=head)
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read() or b'null')


def login_ok():
    """Un PIN sbagliato deve ricevere 401: qualsiasi altra risposta vuol dire che il login è rotto."""
    req = urllib.request.Request(URL + '/api/pin', data=b'{"pin":"000000"}', method='POST',
                                 headers={'Content-Type': 'application/json', 'Origin': URL})
    try:
        urllib.request.urlopen(req, timeout=20)
        return False
    except urllib.error.HTTPError as e:
        return e.code == 401
    except OSError:
        return False


def claude_ok():
    """La funzione risponde, è collegata a Claude e senza PIN non lascia passare."""
    try:
        with urllib.request.urlopen(URL + '/api/claude', timeout=20) as r:
            if json.loads(r.read()) != {'configured': True}:
                return False
        req = urllib.request.Request(URL + '/api/claude', data=b'{"message":"x","situazione":""}', method='POST',
                                     headers={'Content-Type': 'application/json', 'Origin': URL, 'Cookie': 'prova=no'})
        urllib.request.urlopen(req, timeout=20)
        return False
    except urllib.error.HTTPError as e:
        return e.code == 401
    except (OSError, ValueError):
        return False


def config(f):
    """Stessa configurazione della versione online. build_data (runtimeAPIVersion) è indispensabile:
    senza, le funzioni partono con un motore diverso da quello per cui sono scritte."""
    c = {'priority': f['p'], 'build_data': f['bd']}
    if f.get('ro'):
        c['routes'] = [{'pattern': r['p'], 'literal': r['l'], 'prefer_static': r['ps'], **({'methods': r['m']} if r['m'] else {})} for r in f['ro']]
    return c


def uguali(vecchia, nuova):
    chiavi = ('d', 'id', 'oid', 'bd', 'r', 'im', 'm', 'rg')
    tab = lambda d: {f['n']: [f.get(k) for k in chiavi] + [[(r['p'], r['l'], r['m'] or [], r['ps']) for r in f.get('ro') or []]] for f in d['available_functions']}
    a, b = tab(vecchia), tab(nuova)
    return [n for n in sorted(set(a) | set(b)) if a.get(n) != b.get(n)]


BOZZA = '--bozza' in sys.argv
if '--rimetti' in sys.argv:
    vecchia = sys.argv[sys.argv.index('--rimetti') + 1]
    api('POST', f'/sites/{SITE}/deploys/{vecchia}/restore')
    time.sleep(4)
    raise SystemExit(f'Rimessa {vecchia}, login ok: {login_ok()}')
if not login_ok():
    raise SystemExit('Il login non risponde già adesso: non pubblico.')
prima = api('GET', f'/sites/{SITE}')['published_deploy']['id']
base = api('GET', f'/deploys/{prima}')
files = {f['id']: f['sha'] for f in api('GET', f'/deploys/{prima}/files?per_page=1000')}
html = (ROOT / 'index.html').read_text(encoding='utf8')
nuovi = {'/index.html': ROOT / 'index.html', '/netlify.toml': ROOT / 'netlify.toml'}
for p in re.findall(r'(?:src|href)="(/assets/[^"]+)"', html):
    nuovi[p] = ROOT / p[1:]
data = {p: f.read_bytes() for p, f in nuovi.items()}
sha = {p: hashlib.sha1(d).hexdigest() for p, d in data.items()}
# Netlify salva i percorsi in minuscolo: senza questo, il file vecchio vince su quello nuovo
minuscoli = {p.lower() for p in sha}
files = {p: v for p, v in files.items() if p.lower() not in minuscoli}
files.update(sha)
nuova = None
if (PRONTE / 'claude.json').exists():
    info, zipf = json.loads((PRONTE / 'claude.json').read_text()), (PRONTE / 'claude.zip').read_bytes()
    nuova = hashlib.sha256(zipf).hexdigest()
    if nuova in {f['d'] for f in base['available_functions']}:
        nuova = None
fn = [f for f in base['available_functions'] if not (nuova and f['n'] == 'claude')]
body = {
    'files': files, 'draft': BOZZA,
    'functions': {f['n']: f['d'] for f in fn},
    'functions_config': {f['n']: config(f) for f in fn},
    'function_schedules': base.get('function_schedules') or [{'name': 'notion-retry', 'cron': '*/5 * * * *'}],
}
if nuova:
    body['functions']['claude'] = nuova
    body['functions_config']['claude'] = {
        'priority': info['priority'], 'build_data': info['buildData'],
        'routes': [{'pattern': r['pattern'], 'literal': r['literal'], 'methods': r['methods']} for r in info['routes']]}
dep = api('POST', f'/sites/{SITE}/deploys', json.dumps(body).encode())
# Il codice delle altre funzioni non c'è: se Netlify chiede anche quelle non si può pubblicare.
if set(dep.get('required_functions') or []) - {nuova}:
    raise SystemExit('Netlify chiede di ricaricare le funzioni: mi fermo, online resta la versione di prima.')
print('creata', dep['id'], dep.get('context'))
by_sha = {s: p for p, s in sha.items()}
for s in dep.get('required') or []:
    api('PUT', f"/deploys/{dep['id']}/files{by_sha[s]}", data[by_sha[s]], 'application/octet-stream')
    print('caricato', by_sha[s])
if nuova and nuova in (dep.get('required_functions') or []):
    api('PUT', f"/deploys/{dep['id']}/functions/claude?runtime={info['runtimeVersion']}&invocation_mode={info['invocationMode']}", zipf, 'application/octet-stream')
    print('caricata la funzione claude')
for _ in range(40):
    stato = api('GET', f"/deploys/{dep['id']}")
    if stato['state'] in ('ready', 'error'):
        break
    time.sleep(2)
if stato['state'] != 'ready':
    raise SystemExit(f"Stato {stato['state']}: online resta la versione di prima ({prima}).")
diverse = [n for n in uguali(base, stato) if not (nuova and n == 'claude')]
if nuova:
    print('claude:', [(f['r'], f['bd'], f['im'], f.get('ro')) for f in stato['available_functions'] if f['n'] == 'claude'])
print('funzioni diverse dalla versione di prima:', diverse or 'nessuna')
if BOZZA:
    raise SystemExit('Solo bozza: online non è cambiato niente.')
ok = False
for _ in range(4):
    time.sleep(4)
    online = api('GET', f'/sites/{SITE}')['published_deploy']['id']
    ok = not diverse and online == dep['id'] and login_ok() and claude_ok()
    if ok:
        break
if not ok:
    api('POST', f'/sites/{SITE}/deploys/{prima}/restore')
    time.sleep(4)
    raise SystemExit(f'Controllo non superato: rimessa la versione di prima ({prima}), login ok: {login_ok()}')
print('pubblicato', dep['id'], stato.get('context'), '- prima era', prima)
time.sleep(2)
for p, d in data.items():
    if p != '/netlify.toml' and urllib.request.urlopen(URL + p).read() != d:
        raise SystemExit(f'ATTENZIONE: {p} online è diverso da quello pubblicato.')
print('file online identici')
