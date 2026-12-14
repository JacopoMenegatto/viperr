# Portale Viper Club

Copia esatta del portale pubblicato su Netlify (sito `elemento-viper-club`).

- `sito/` – i file online: `/` è il portale nuovo, `/classica/` quello vecchio.
  Il codice è già compilato (il sorgente originale è andato perso):
  le modifiche si fanno su `sito/assets/index-VpStaff2.js`.
- `strumenti/pubblica.py` – pubblica `sito/` mantenendo le funzioni server già online.
- `strumenti/netlify-funzioni.json` – impronte e rotte delle funzioni server (nessun segreto).
- `strumenti/prova-locale.js` – prova con Playwright e dati finti
  (servire `sito/` con `python3 -m http.server 4180`).

Nessun dato del locale è in questo repository: i dati stanno solo nel portale.
Token e chiavi non vanno mai messi qui.
