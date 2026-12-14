"""Pubblica la cartella sito/ su Netlify riusando le funzioni già online.

Uso:  NETLIFY_TOKEN=... python3 strumenti/pubblica.py
Il token NON va mai scritto in questo repository.
"""
import glob, hashlib, json, os, time, urllib.request

SITE = 'e1384a96-99ab-46ae-9b48-48ac7cdc346a'
TOKEN = os.environ['NETLIFY_TOKEN']
ROOT = os.path.join(os.path.dirname(__file__), '..', 'sito')
CONF = json.load(open(os.path.join(os.path.dirname(__file__), 'netlify-funzioni.json')))


def api(method, path, data=None, ct='application/json'):
    req = urllib.request.Request('https://api.netlify.com/api/v1' + path, method=method, data=data,
                                 headers={'Authorization': 'Bearer ' + TOKEN, 'Content-Type': ct})
    with urllib.request.urlopen(req) as r:
        return json.loads(r.read() or b'null')


contents = {}
for f in glob.glob(ROOT + '/**/*', recursive=True):
    if os.path.isfile(f):
        contents['/' + os.path.relpath(f, ROOT).replace(os.sep, '/')] = open(f, 'rb').read()
files = {p: hashlib.sha1(d).hexdigest() for p, d in contents.items()}
body = {'files': files, 'draft': True, **CONF}
dep = api('POST', f'/sites/{SITE}/deploys', json.dumps(body).encode())
by_sha = {s: p for p, s in files.items()}
for sha in dep.get('required', []):
    p = by_sha[sha]
    api('PUT', f"/deploys/{dep['id']}/files{p}", contents[p], 'application/octet-stream')
    print('caricato', p)
if dep.get('required_functions'):
    raise SystemExit('Netlify chiede di ricaricare le funzioni: non pubblico.')
for _ in range(40):
    if api('GET', f"/deploys/{dep['id']}")['state'] == 'ready':
        break
    time.sleep(3)
api('POST', f"/sites/{SITE}/deploys/{dep['id']}/restore")
print('pubblicato', dep['id'])
