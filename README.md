# Portale Viper Club

Copia esatta del portale pubblicato su Netlify (sito `elemento-viper-club`).

- `sito/` – i file online: `/` è il portale nuovo, `/classica/` quello vecchio.
  Il codice è già compilato (il sorgente originale è andato perso):
  le parti nuove stanno in `aggiunte/` e `strumenti/costruisci.py` le inserisce nel portale
  (parte da `index-VpStaff2.js` e scrive `index-Vp3.js` e `index-Vp3.css`).
- `strumenti/pubblica.py` – pubblica `sito/` mantenendo le funzioni server già online;
  se dopo la pubblicazione il login non risponde, rimette da solo la versione di prima.
- `strumenti/netlify-funzioni.json` – impronte e rotte delle funzioni server (nessun segreto).
- `strumenti/prova-liquidita.js` – prova di contanti, banche e calendario con dati finti (porta 4181).
- `strumenti/prova-locale.js` – prova con Playwright e dati finti
  (servire `sito/` con `python3 -m http.server 4180`).

Nessun dato del locale è in questo repository: i dati stanno solo nel portale.
Token e chiavi non vanno mai messi qui.
