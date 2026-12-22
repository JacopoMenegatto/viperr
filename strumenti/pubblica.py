"""Pubblica sito/ su Netlify in produzione, tenendo le funzioni server già online.

Uso: python3 strumenti/pubblica.py        (token in NETLIFY_TOKEN, se non lo mette già il proxy)
Il token NON va mai scritto in questo repository.

Importante: mai `draft: true`. Una bozza resta nel contesto «deploy-preview» anche dopo la
pubblicazione, le funzioni non ricevono le chiavi di produzione e il login risponde 503.
"""
import hashlib, json, os, re, time, urllib.error, urllib.request
from pathlib import Path

SITE = 'e1384a96-99ab-46ae-9b48-48ac7cdc346a'
URL = 'https://elemento-viper-club.netlify.app'
ROOT = Path(__file__).resolve().parent.parent / 'sito'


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


if not login_ok():
    raise SystemExit('Il login non risponde già adesso: non pubblico.')
prima = api('GET', f'/sites/{SITE}')['published_deploy']['id']
base = api('GET', f'/deploys/{prima}')
files = {f['id']: f['sha'] for f in api('GET', f'/deploys/{prima}/files?per_page=1000')}
html = (ROOT / 'index.html').read_text(encoding='utf8')
nuovi = {'/index.html': ROOT / 'index.html'}
for p in re.findall(r'(?:src|href)="(/assets/[^"]+)"', html):
    nuovi[p] = ROOT / p[1:]
data = {p: f.read_bytes() for p, f in nuovi.items()}
sha = {p: hashlib.sha1(d).hexdigest() for p, d in data.items()}
files.update(sha)
fn = base['available_functions']
body = {
    'files': files, 'draft': False,
    'functions': {f['n']: f['d'] for f in fn},
    'functions_config': {f['n']: {'priority': f['p'], 'routes': [
        {'pattern': r['p'], 'literal': r['l'], 'methods': r['m'] or [], 'prefer_static': r['ps']} for r in f.get('ro') or []]} for f in fn if f.get('ro')},
    'function_schedules': base.get('function_schedules') or [{'name': 'notion-retry', 'cron': '*/5 * * * *'}],
}
dep = api('POST', f'/sites/{SITE}/deploys', json.dumps(body).encode())
if dep.get('required_functions'):
    raise SystemExit('Netlify chiede di ricaricare le funzioni: mi fermo, online resta la versione di prima.')
print('creata', dep['id'], dep.get('context'))
by_sha = {s: p for p, s in sha.items()}
for s in dep.get('required') or []:
    api('PUT', f"/deploys/{dep['id']}/files{by_sha[s]}", data[by_sha[s]], 'application/octet-stream')
    print('caricato', by_sha[s])
for _ in range(20):
    stato = api('GET', f"/deploys/{dep['id']}")
    if stato['state'] in ('ready', 'error'):
        break
    time.sleep(2)
if stato['state'] != 'ready':
    raise SystemExit(f"Stato {stato['state']}: online resta la versione di prima ({prima}).")
ok = False
for _ in range(4):
    time.sleep(4)
    online = api('GET', f'/sites/{SITE}')['published_deploy']['id']
    ok = online == dep['id'] and login_ok()
    if ok:
        break
if not ok:
    api('POST', f'/sites/{SITE}/deploys/{prima}/restore')
    time.sleep(4)
    raise SystemExit(f'Il login non rispondeva: rimessa la versione di prima ({prima}), login ok: {login_ok()}')
print('pubblicato', dep['id'], stato.get('context'), '- prima era', prima)
