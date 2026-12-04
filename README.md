# nAVigo 0.9

Progetto indipendente per la consultazione delle linee AIR che servono Avellino.

## Avvio locale
Eseguire AVVIA_nAVigo.bat (Python 3), oppure aprire public/index.html. Il server locale permette di testare anche il service worker e il manifest. La mappa e i servizi geografici richiedono rete.

## Cloudflare Pages + GitHub
Creare un repository GitHub privato `navigo`, caricare tutti i file e le cartelle di questo pacchetto (non il file ZIP). Connettere il repository a Cloudflare Pages, con branch `main`, framework `None`, build command vuoto, build output directory `public`, root directory predefinita. Il sito pubblico conterrà solo `public/`. Non serve un server Python, Node o un database remoto. Il repository privato non rende privato il sito: usare Cloudflare Access per un collaudo riservato e verificare la protezione anche per URL di preview/produzione. Non distribuire al pubblico prima della verifica delle condizioni di riutilizzo AIR.

## Aggiornamento dati
Fonte: https://www.cciss.it/nap/mmtis/public/catalog/Asset/159896 (ultima risorsa validata). Il dataset incluso è pubblicato il 29 ottobre 2026 e scade il 13 dicembre 2026. Non include automaticamente le variazioni successive. Prima di pubblicare al pubblico verificare licenza di riutilizzo, aggiornamento dati e avvisi. Il database JavaScript comprende la rete regionale AIR, filtrata in app per le linee che servono Avellino; se il confine non è recuperabile si usa un filtro provvisorio di 4 km.

Per produrre un candidato senza sovrascrivere quello in uso:

```
py -3 build.py "IT-ITF3-AIR_L1.xml.gz" --output data-candidato.js
```

Verificare validità, conteggi, calendari, sigle in catalog.js e corrispondenza con gli avvisi AIR. Solo dopo sostituire public/data.js con il candidato e pubblicare un commit. Aggiornare public/news.json con avvisi verificati e identificativi univoci. Il test_planner.js include controlli riferiti al dataset originale del 4 dicembre; dovrà essere aggiornato quando cambia il dataset. L'automazione del download e della pubblicazione non è inclusa.

## Limiti e servizi
Orari programmati, non in tempo reale. Percorsi autobus ricostruiti, non certificati da AIR. Camminate stimate. Servizi esterni a uso ragionevole, senza SLA; niente download massivo di mappe. Il service worker conserva codice, dati e dipendenze disponibili, non tutta la cartografia. Per la pubblicazione verificare le policy di OpenFreeMap, FOSSGIS/OSRM, Photon, Overpass e font/CDN; evitare traffico intenso sugli endpoint pubblici. Le ricerche geografiche possono trasmettere coordinate o indirizzi a questi servizi. Verificare anche la privacy e il funzionamento su iPhone.

## Test
`node test_planner.js` (Node.js necessario solo per il collaudo, non per l'app).
