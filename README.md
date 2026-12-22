# Portale Viper Club

Copia esatta del portale pubblicato su Netlify (sito `elemento-viper-club`).

- `sito/` – i file online: `/` è il portale nuovo, `/classica/` quello vecchio.
  Il codice è già compilato (il sorgente originale è andato perso):
  le parti nuove stanno in `aggiunte/` e `strumenti/costruisci.py` le inserisce nel portale
  (parte da `index-VpStaff2.js` e scrive `index-Vp3.js` e `index-Vp3.css`).
- `strumenti/pubblica.py` – pubblica `sito/` mantenendo le funzioni server già online;
  se dopo la pubblicazione il login non risponde, rimette da solo la versione di prima.
- `strumenti/prova-liquidita.js` – prova di contanti, banche e calendario con dati finti (porta 4181).
- `strumenti/prova-locale.js` – prova con Playwright e dati finti
  (servire `sito/` con `python3 -m http.server 4180`).

Nessun dato del locale è in questo repository: i dati stanno solo nel portale.
Token e chiavi non vanno mai messi qui.

## Personale e assistente
- `aggiunte/personale.js`: gruppi «il 15 / ogni 2 settimane / quando si può / la sera stessa», proposte automatiche e scelta di un costo già da pagare dal calendario. «Ogni 2 settimane» è salvato come `flex` + `nextMonth:false` + `day` 15-28 (lo schema del server non ha un campo suo).
- `aggiunte/acconti.js`: pagina Acconti (acconto di una serata, saldo e costi previsti, cosa si riesce a coprire giorno per giorno) e contanti divisi per banconota. L'acconto è un incasso con categoria «Acconto serata»; quando si scrive l'incasso finale non viene toccato. Prova: `strumenti/prova-acconti.js`.
- `aggiunte/assistente.js`: assistente a voce. Numeri e previsioni si risolvono nel browser; il resto va a Claude con `/api/claude`, che può proporre entrate, uscite e spostamenti da confermare. Non registra pagamenti.
- `funzioni/claude.mjs`: funzione server per Claude. La chiave la mette Netlify (AI Gateway): non aggiungere variabili al sito, perché Netlify può chiedere di ricaricare tutte le funzioni e il codice delle altre non c'è. Consuma i crediti Netlify, gli stessi che tengono acceso il sito: per questo ha un tetto di domande al giorno e al mese. Prova: `cd funzioni && npm i && npm run prova`; prima di pubblicare una modifica: `npm run zip`.
- Prova: `node strumenti/prova-personale-voce.js`.
