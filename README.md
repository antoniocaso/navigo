# nAVigo 1.6

Applicazione web indipendente per consultare le linee AIR che servono Avellino.

## Avvio e deploy

Aprire `public/index.html` oppure eseguire `AVVIA_nAVigo.bat` (Python 3). Per verificare PWA e service worker usare HTTPS oppure localhost. Su Cloudflare Pages: repository GitHub, branch `main`, framework `None`, comando build vuoto, output `public`. Non serve creare un nuovo progetto Pages.

## Manutenzione automatica

Due workflow GitHub Actions su `main`, avviabili anche manualmente dalla scheda Actions:

- `Aggiorna dataset AIR`: una volta al giorno, 03:17 UTC (04:17 in inverno, 05:17 in estate in Italia).
- `Aggiorna news AIR`: due volte al giorno, 04:43 e 16:43 UTC (05:43/17:43 in inverno, 06:43/18:43 in estate).

Ogni workflow commette soltanto il file di dati interessato, se è cambiato. L'integrazione Git di Cloudflare Pages deve avere i deploy automatici di produzione attivi. Non occorrono secret personali o API token: il workflow usa il GITHUB_TOKEN con il permesso `contents: write`. Un eventuale blocco di scrittura del repository o della branch protection richiede un intervento del proprietario. Verificare il primo run manuale e, in presenza di modifiche, il deploy in Cloudflare.

### Dataset

Fonte: https://www.cciss.it/nap/mmtis/public/catalog/Asset/159896 (ultima risorsa validata). `maintenance.py dataset` scarica il gzip in una directory temporanea, lo converte con `build.py`, verifica data di validità, coordinate, riferimenti, calendari, sequenza temporale, scarti e anomalie nei conteggi. Se il file non è valido per oggi, è più vecchio, contiene corse non convertite o registra cali anomali, non viene pubblicato; il workflow fallisce. Non altera il file precedente se il download o la conversione falliscono. Un archivio futuro entra in uso quando diventa valido. L'archivio iniziale del 29 ottobre 2026 è valido fino al 13 dicembre 2026. Se scade senza sostituzione, gli orari di oggi non sono disponibili: non vengono presentati come validi. Alcune variazioni AIR comunicate dopo la pubblicazione potrebbero non essere incluse.

### News

Fonte: https://aircampania.it/category/avvisi-al-pubblico/. `maintenance.py news` tenta il feed RSS della categoria e, se non disponibile, analizza le prime tre pagine dell'archivio. Per alcuni estratti insufficienti consulta anche il dettaglio ufficiale. Importa avvisi di mobilità pertinenti tramite sigle verificate in `catalog.js`, avvisi cittadini e avvisi generali di servizio. Il filtro del manutentore usa le linee candidate nell'area di 4 km, coerentemente con il fallback dell'app: è prudenziale, non una certificazione dell'esatta pertinenza. Un avviso senza attribuzione sicura viene escluso e segnalato nel log. Il filtro non può garantire completezza, soprattutto per avvisi privi di sigla o con denominazioni cambiate. Gli avvisi riportano il titolo, eventuali date esplicitamente riconosciute e il link AIR; non riscrivono automaticamente gli orari. Gli URL e gli identificativi stabili evitano duplicati e preservano le news già lette. Gli avvisi scaduti vengono eliminati dal file e nascosti nel client secondo la data di fine validità o decorrenza. Non vengono creati nuovi avvisi se le fonti non sono interpretabili.

### Collaudo e interventi manuali

`node test_planner.js`: test sul dataset originario e casi sintetici; il test storico contiene aspettative legate al 4 dicembre 2026 e non va usato come vincolo fisso per nuovi archivi. `python -m unittest -v test_maintenance`: test di validazione e parsing sul dataset originario e casi simulati (richiede beautifulsoup4). Gli aggiornamenti automatici hanno controlli propri e non dipendono dai conteggi esatti del vecchio test. Download/conversione del file originale collaudati localmente; acquisizione live da GitHub Actions da verificare al primo run. Controllare i log se il workflow fallisce. GitHub può sospendere i workflow pianificati dopo 60 giorni di inattività di un repository pubblico: riabilitarli nella scheda Actions.

## Limiti e fonti

Orari programmati, non in tempo reale; percorsi stradali ricostruiti con OSRM, non certificati da AIR; camminate stimate. La cartografia resta attribuita a OpenFreeMap/OpenMapTiles/OpenStreetMap. I servizi esterni sono soggetti alle rispettive condizioni e disponibilità. Il service worker conserva codice, dati e dipendenze disponibili, non tutta la cartografia. Le ricerche geografiche possono trasmettere coordinate o indirizzi a servizi esterni. Prima della redistribuzione pubblica dei dati confermare le condizioni di riutilizzo AIR/NAP: non è stata individuata una licenza specifica dell'archivio.

## Interfaccia e percorsi (1.4)

Nella scheda Linee la selezione iniziale mostra l'itinerario ordinario più frequente nei dati NeTEx. Il pulsante rosso «Dettaglio orari» apre la tabella degli orari; il selettore accanto cambia itinerario. Il menu include un collegamento al quadro orario AIR. Le varianti aggiuntive sono filtrate con una concordanza manuale parziale fra sigla, fermate/caratteristiche e orari di partenza dei PDF AIR del 16/11/2026 (`public/selection.js`). Sono stati consultati i PDF 01/02-UA, 03-UA, 04-UA, U10/13AV, 14-AV e 16-AV. Non è un confronto esaustivo di tutte le colonne o di tutte le linee: altre varianti non sono proposte nel menu finché non riconciliate. Le corse originali rimangono nel database, utilizzabili dalla scheda Fermate e dal pianificatore. L'aggiornamento automatico NeTEx non aggiorna automaticamente queste regole PDF; vanno riesaminate quando AIR pubblica nuovi quadri. Eventuali avvisi successivi ai PDF possono modificare i servizi.

Comandi sul lato destro della mappa:
- Mappa piegata con segnalino: ricarica la cartografia e riprova a ricostruire i tratti mancanti; riusa i percorsi completi già in cache.
- Mirino: mostra la posizione GPS (se autorizzata).
- Quattro angoli: inquadra l'intera tratta o tutti i risultati della scheda attiva.

Il routing OSRM viene verificato per ciascun segmento fra fermate consecutive, non per l'intera direzione. In caso di deviazioni anomale o ancoraggi non disponibili, il motore tenta un calcolo alternativo con un numero limitato di richieste. I segmenti validi rimangono visibili; quelli non ricostruibili sono rappresentati con un tratteggio sottile del colore della direzione e una nota esplicativa solo quando necessario. Il tratteggio non rappresenta una strada reale. Solo percorsi completi senza tratte schematiche entrano nella cache dei percorsi. Nessuna modifica alle fermate, ai calendari, agli orari o alle regole PDF. Il profilo OSRM è automobilistico: il percorso resta una ricostruzione, non un tracciato certificato AIR.

### Recupero geometrie (1.4)

In caso di errore di ancoraggio, il recupero prova ancoraggi vicini ai segmenti stradali già ottenuti o spostati di pochi metri verso il segmento. Se non riesce, cerca una sottogeometria plausibile nei tracciati validi della stessa vista, anche del verso opposto, controllando vicinanza degli estremi e lunghezza. La mostra continua ma più sottile, senza frecce: il verso effettivamente percorribile dal bus non è verificato. Non salva tali inferenze come percorsi validati. Se non trova una geometria plausibile, conserva il tratteggio schematico. I limiti di richiesta e le fermate originali restano invariati.

## Revisione 1.5 — concordanza parziale

FONTI_AIR.csv elenca le 39 linee candidate nell'archivio originale, con i riferimenti PDF reperiti e lo stato della revisione. Non tutti i documenti sono stati accessibili in questa sessione. AUDIT_PERCORSI.csv confronta la selezione tecnica v1.4/v1.5 sul vecchio archivio per il 7 dicembre 2026; non certifica le corse o i tracciati. Nel menu della linea vengono mostrati i collegamenti ai documenti associati, indicando quelli da verificare.

La selezione ordinaria evita di accoppiare itinerari con capolinea incompatibili, e privilegia quelli che servono l'area di Avellino (filtro geografico provvisorio 4 km). Per 5/9-UA applica il verso indicato nel quadro AIR; per 03-UA la circolare può essere suddivisa graficamente a Capocastello. Per 03-AV riconosce le corse mattutine pubblicate via S. Oronzo e Carpise e via Cesinali, solo quando partenza e fermate corrispondono. Le altre regole PDF precedenti sono conservate, non ampliate per analogia. Il controllo delle varianti rimane parziale, e gli orari dei PDF non sovrascrivono gli orari NeTEx. La riconciliazione non è stata effettuata sul dataset online più recente. Nessun aggiornamento al motore OSRM; eventuali tratti schematici possono persistere. I file aggiornati non includono data.js, news.json o workflow.

Test: `node test_concordanza.js public/data.js 2026-12-07` (usare una data valida per l'archivio in uso); controlla l'associazione dei capolinea per le linee censite, non la conformità completa ai PDF. Collaudato con il dataset originale, oltre ai test del pianificatore e del recupero geometrie.

## Versione 1.6

Nuova icona SVG per ricaricare la mappa e i percorsi mancanti; pulsante «Dettaglio orari». Nessuna variazione al routing o ai dati rispetto alla 1.5.
