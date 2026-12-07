"""nAVigo: aggiornamenti conservativi, atomici, nessuna dipendenza per NeTEx.
I dati di rete non sono mai eseguiti come codice. Gli avvisi incerti sono loggati.
"""
import argparse, datetime as dt, email.utils, gzip, hashlib, html, json, math, os, re, tempfile, time
from pathlib import Path
from urllib.parse import urlsplit, urljoin
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo
import xml.etree.ElementTree as ET
from build import build
ROOT=Path(__file__).resolve().parent
PUBLIC=ROOT/'public'
NAP='https://www.cciss.it/nap/mmtis/public/api/v1/download/blob/Asset/159896/checkedResource'
ARCHIVE='https://aircampania.it/category/avvisi-al-pubblico/'
TODAY=dt.datetime.now(ZoneInfo('Europe/Rome')).date()

def get(url,limit=25_000_000):
    for i in range(3):
        try:
            with urlopen(Request(url,headers={'User-Agent':'nAVigo/1.0 (public transit data updater)','Accept':'*/*'}),timeout=45) as r:
                final=urlsplit(r.geturl()); initial=urlsplit(url)
                if final.scheme!='https' or final.hostname not in {initial.hostname, 'aircampania.it','www.aircampania.it','www.cciss.it','cciss.it'}: raise ValueError('Redirect non autorizzato')
                b=r.read(limit+1)
                if len(b)>limit: raise ValueError('Risorsa troppo grande')
                return b
        except Exception as e:
            if i==2: raise
            print('Tentativo fallito:',str(e));time.sleep(5*(i+1))

def read_data(p):
    s=p.read_text(encoding='utf-8').strip()
    if not s.startswith('window.AIR_DATA=') or not s.endswith(';'):raise ValueError('Formato data.js inatteso')
    return json.loads(s[16:-1])

def scope(d):
    # Stesso filtro di emergenza del client; le linee senza codice verificato non vengono inventate.
    a,b=40.91407,14.79260
    stops={i for i,(_,lat,lon,*_) in enumerate(d['stops']) if 6371*math.hypot(math.radians(lat-a),math.radians(lon-b)*math.cos(math.radians((lat+a)/2)))<=4}
    return {p[0] for p in d['patterns'] if any(q[0] in stops for q in p[1])}

def validate(d,old=None,today=TODAY):
    start,end=map(dt.date.fromisoformat,(d['from'],d['to']))
    pub=dt.date.fromisoformat(d['published'][:10])
    if not start<=today<=end or pub>today+dt.timedelta(days=1):raise ValueError('Candidato fuori validità per oggi')
    if d['rejected']:raise ValueError('Corse non convertite: '+str(d['rejected']))
    if old:
        if d['published']<old['published'] or (old['to']>=today.isoformat() and d['to']<old['to']):raise ValueError('Candidato più vecchio o validità ridotta: revisione manuale')
        for k in ('stops','lines','patterns','trips'):
            if len(d[k])<.7*len(old[k]):raise ValueError('Riduzione anomala di '+k)
        if len(scope(d))<.7*len(scope(old)):raise ValueError('Copertura Avellino ridotta')
    if not scope(d):raise ValueError('Nessuna linea nell’area di Avellino')
    for s in d['stops']:
        if not s[0] or not (35<=s[1]<=48 and 6<=s[2]<=20):raise ValueError('Fermata non valida')
    for p in d['patterns']:
        if not 0<=p[0]<len(d['lines']) or not p[1] or any(not 0<=q[0]<len(d['stops']) for q in p[1]):raise ValueError('Pattern non valido')
    for c in d['calendars']:
        for day,bits in c:
            dt.date.fromisoformat(day)
            if not bits or re.search('[^01]',bits):raise ValueError('Calendario non valido')
    for p,cs,ts,*_ in d['trips']:
        if not 0<=p<len(d['patterns']) or not cs or any(not 0<=c<len(d['calendars']) for c in cs) or len(ts)!=len(d['patterns'][p][1]):raise ValueError('Corsa non valida')
        if any(not (0<=a<=b<172800) for a,b in ts) or any(x[1]>y[0] for x,y in zip(ts,ts[1:])):raise ValueError('Orari incoerenti')

def replace_if_changed(p,b):
    if p.exists() and p.read_bytes()==b:return False
    tmp=p.with_name(p.name+'.tmp');tmp.write_bytes(b);os.replace(tmp,p);return True

def dataset(source=None,today=TODAY):
    old=read_data(PUBLIC/'data.js')
    with tempfile.TemporaryDirectory() as td:
        td=Path(td);src=td/'air.xml.gz';out=td/'data.js'
        blob=Path(source).read_bytes() if source else get(NAP)
        if blob[:2]!=b'\x1f\x8b':raise ValueError('Il NAP non ha restituito un gzip')
        # Verifica dimensione non compressa, evitando archivi anomali.
        src.write_bytes(blob)
        with gzip.open(src,'rb') as f:
            total=0
            while chunk:=f.read(1024*1024):
                total+=len(chunk)
                if total>250_000_000:raise ValueError('XML troppo grande')
        d=build(src,out);validate(d,old,today)
        if d['published']==old['published'] and d==old:print('Archivio invariato');return
        print('Dataset validato',d['published'],d['to'])
        replace_if_changed(PUBLIC/'data.js',out.read_bytes())

def strip(s):
    from bs4 import BeautifulSoup
    return ' '.join(BeautifulSoup(s or '', 'html.parser').get_text(' ',strip=True).split())

def canonical(u):
    u=urljoin(ARCHIVE,u);p=urlsplit(u)
    if p.scheme!='https' or p.hostname not in ('aircampania.it','www.aircampania.it'):return None
    if not p.path.strip('/') or re.match(r'^/(category|tag|page|wp-json|wp-content)/',p.path):return None
    return 'https://aircampania.it/'+p.path.strip('/')+'/'
MONTHS={v:i for i,v in enumerate('gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre'.split(),1)}
def date_in(s):
    m=re.search(r'\b(\d{1,2})\s+([a-zà]+)\.?\s+(20\d{2})\b',s.lower())
    if m:
        month=next((v for k,v in MONTHS.items() if k.startswith(m[2]) and len(m[2])>=3),None)
        if month:
            try:return dt.date(int(m[3]),month,int(m[1])).isoformat()
            except ValueError:pass
    m=re.search(r'\b(20\d{2}-\d{2}-\d{2})\b',s)
    if m:
        try:return dt.date.fromisoformat(m[1]).isoformat()
        except ValueError:pass
    return None

def parse_rss(raw):
    r=ET.fromstring(raw);out=[]
    for e in r.findall('.//item'):
        u=canonical(e.findtext('link') or '');title=strip(e.findtext('title'));date=e.findtext('pubDate')
        try:date=email.utils.parsedate_to_datetime(date).date().isoformat()
        except (ValueError,TypeError):continue
        body=strip(' '.join(x.text or '' for x in e if x.tag.rsplit('}',1)[-1] in ('description','encoded')))
        if u and title:out.append(dict(url=u,title=title,date=date,body=body))
    if not out:raise ValueError('RSS senza avvisi interpretabili')
    return out

def parse_archive(raw):
    from bs4 import BeautifulSoup
    soup=BeautifulSoup(raw,'html.parser');out=[]
    for h in soup.select('h2,h3,h4,h5,h6'):
        title=h.get_text(' ',strip=True)
        if not title:continue
        for parent in [h,*list(h.parents)[:6]]:
            a=next((a for a in parent.find_all('a',href=True) if re.search(r'leggi di pi[uù]',a.get_text(' ',strip=True),re.I) and canonical(a['href'])),None)
            if not a:
                a=next((a for a in h.find_all('a',href=True) if canonical(a['href'])),None)
            if not a:continue
            body=parent.get_text(' ',strip=True)
            dates=[t.get('datetime','') for t in parent.select('time[datetime]')]
            date=next((x for x in (date_in(v) for v in dates+[body]) if x),None)
            if date and len(body)<3500 and len(parent.select('h2,h3,h4,h5,h6'))<=1:
                out.append(dict(url=canonical(a['href']),title=title,date=date,body=body));break
    if not out:raise ValueError('Archivio AIR non riconosciuto; nessun avviso cancellato')
    return list({a['url']:a for a in out}.values())

def codes_for(d):
    src=(PUBLIC/'catalog.js').read_text(encoding='utf-8');mapping=dict(re.findall(r"'([^']+)':'([^']+)'",src))
    result=set()
    for i in scope(d):
        code=mapping.get(d['lines'][i],'').split(' (')[0]
        if not code:continue
        result.add(code)
        m=re.fullmatch(r'(\d{2})(?:/(\d{2}))?-UA',code)
        if m:
            for n in filter(None,m.groups()):result.update({n+'-UA','U'+n+'AV'})
        m=re.fullmatch(r'U(\d{1,2})/(\d{1,2})AV',code)
        if m:
            for n in m.groups():result.add('U'+n.zfill(2)+'AV')
    return result

def classify(title,body,codes):
    text=title+' '+body
    mobility=r'\b(?:scioper\w*|cors[ae]|orari\w*|percorrenz\w*|deviazion\w*|fermat\w*|servizi\w*|viabilit\w*|trasport\w*|line[ae]|sospension\w*|soppression\w*|scuole chiuse)\b'
    change=r'\b(?:scioper\w*|modific\w*|variazion\w*|deviazion\w*|soppression\w*|sospension\w*|ripristin\w*|riattiv\w*|chius\w*|interruzion\w*|anticip\w*|posticip\w*|implementazion\w*|potenziament\w*|nuov[aeio]\s+(?:cors\w*|fermat\w*|orari\w*|percorr\w*|line\w*)|scuole chiuse)\b'
    if not re.search(mobility,text,re.I) or not re.search(change,text,re.I):return None
    if re.search(r'\b(?:scioper\w*|scuole chiuse|servizi\w* festiv\w*)\b',title,re.I) and (re.search(r'\b(?:tutte le linee|linee AIR Campania|intera rete|sciopero generale)\b',text,re.I) or re.match(r'^avviso di sciopero\b',title,re.I) and re.search(r'\bAIR Campania\b',body,re.I)):return 'Avviso generale AIR'
    matches=[c for c in sorted(codes) if re.search(r'(?<![A-Z0-9])'+re.escape(c)+r'(?![A-Z0-9])',text,re.I)]
    if matches:return ', '.join(matches)
    # Avvisi esplicitamente cittadini: non basta il suffisso provinciale (AV).
    if re.search(r'\b(?:città di avellino|comune di avellino|linee urbane di avellino|avellino\s*[:,])',title,re.I) and re.search(mobility,title,re.I):return 'Servizi di Avellino'
    return None

# La data di pubblicazione è solo il ripiego: per un avviso con periodo
# di applicazione noto si usa l'ultimo giorno incluso. Non ripubblicare scaduti.
def expiry(row):
    return dt.date.fromisoformat(row.get('until') or row.get('effective') or row['date'])

def event_dates(title,body,published):
    # Date con anno o senza anno; l'anno mancante è inferito vicino alla pubblicazione.
    pattern=r'(?<!\d)(\d{1,2})\s+('+'|'.join(MONTHS)+r')(?:\s+(20\d{2}))?(?!\d)'
    def extract(text):
        dates=[]
        for m in re.finditer(pattern,text,re.I):
            try:
                d=dt.date(int(m[3] or published.year),MONTHS[m[2].lower()],int(m[1]))
                if not m[3] and (published-d).days>180:d=d.replace(year=d.year+1)
                dates.append(d)
            except ValueError:pass
        return dates
    # Un intervallo esplicito, non una generica data di ordinanza.
    dr=r'\d{1,2}\s+(?:'+'|'.join(MONTHS)+r')(?:\s+20\d{2})?'
    m=re.search(r'\b(?:dal|da)\s+('+dr+r')\s+(?:al|fino al)\s+('+dr+r')',title+' '+body,re.I)
    if m:
        dates=extract(m.group(0))
        if len(dates)==2 and dates[1]>=dates[0]:return dict(effective=dates[0].isoformat(),until=dates[1].isoformat())
    # Anche «fino al 9 dicembre» è una scadenza, non una data di pubblicazione.
    m=re.search(r'\b(?:fino al|sino al|fino a tutto il|sino a tutto il)\s+('+dr+r')',title+' '+body,re.I)
    if m:
        dates=extract(m.group(1))
        if dates:return dict(until=dates[0].isoformat())
    if re.search(r'scioper|scuole chiuse|servizi? a [“"\']?scuole chiuse',title,re.I):
        dates=extract(title)
        if not dates:
            # Nei comunicati AIR l'evento inizia frequentemente con «Il ...».
            m=re.search(r'(?:\bIl|\bLunedì|\bMartedì|\bMercoledì|\bGiovedì|\bVenerdì|\bSabato|\bDomenica)\s+('+dr+r')',body,re.I)
            dates=extract(m.group(1)) if m else []
        if dates and dates[0]>=published:return dict(effective=dates[0].isoformat(),until=dates[0].isoformat())
    m=re.search(r'\b(?:a far data dal|a partire dal|in vigore dal|con decorrenza dal|dal)\s+('+dr+r')',title+' '+body,re.I)
    if m:
        dates=extract(m.group(1))
        if dates and dates[0]>=published:return dict(effective=dates[0].isoformat())
    return {}

def merge_news(items,old,codes,today=TODAY):
    byurl={canonical(x['url']):dict(x) for x in old}
    for a in items:
        url=canonical(a['url']);date=dt.date.fromisoformat(a['date'])
        if not url or date>today:continue
        scope_=classify(a['title'],a['body'],codes)
        if not scope_:
            print('Non attribuito / escluso:',a['title']);continue
        dates=event_dates(a['title'],a['body'],date)
        previous=byurl.get(url)
        if previous:
            row=dict(previous)
            for k,v in dates.items():
                if not row.get(k):row[k]=v
        else:
            row={'id':'air-'+hashlib.sha256(url.encode()).hexdigest()[:20], 'date':date.isoformat(),'title':a['title'][:240],'summary':'Consulta l’avviso ufficiale AIR per dettagli, orari e periodo di applicazione. Gli avvisi non modificano direttamente gli orari in app.','scope':scope_,'url':url,**dates}
        if expiry(row)<today:
            print('Avviso scaduto:',row['title']);byurl.pop(url,None);continue
        byurl[url]=row
        if not previous:print('Nuovo avviso:',row['title'],scope_)
    return sorted((a for a in byurl.values() if expiry(a)>=today),key=lambda a:(a['date'],a['id']),reverse=True)

def news(source=None,today=TODAY):
    if source:
        raw=Path(source).read_bytes();items=parse_rss(raw) if b'<rss' in raw[:500] else parse_archive(raw)
    else:
        try:items=parse_rss(get(ARCHIVE+'feed/',3_000_000))
        except Exception as e:
            print('RSS non disponibile:',e);items=[]
        if not items:
            for i in range(1,4):
                url=ARCHIVE if i==1 else ARCHIVE+f'page/{i}/'
                items.extend(parse_archive(get(url,3_000_000)))
        # In caso di estratto troppo breve, cerca le sigle nel testo dell'avviso, non altrove nella pagina.
        from bs4 import BeautifulSoup
        codes=codes_for(read_data(PUBLIC/'data.js'))
        known={canonical(a['url']) for a in json.loads((PUBLIC/'news.json').read_text(encoding='utf-8'))}
        detail_count=0
        for a in items:
            if detail_count>=12:continue
            if classify(a['title'],a['body'],codes) and event_dates(a['title'],a['body'],dt.date.fromisoformat(a['date'])):continue
            if not re.search(r'percorr|deviaz|cors|orari|fermat|line[ae]|scioper|serviz|viabil|scuol',a['title'],re.I):continue
            detail_count+=1;time.sleep(1)
            try:
                soup=BeautifulSoup(get(a['url'],3_000_000),'html.parser');el=soup.select_one('.entry-content, .post-content, article')
                if el:a['body']=el.get_text(' ',strip=True)[:30000]
            except Exception as e:print('Dettaglio non recuperato:',a['url'],e)
    path=PUBLIC/'news.json';old=json.loads(path.read_text(encoding='utf-8'));new=merge_news(items,old,codes_for(read_data(PUBLIC/'data.js')),today)
    if new==old:print('Nessun nuovo avviso pertinente');return
    replace_if_changed(path,(json.dumps(new,ensure_ascii=False,indent=2)+'\n').encode())

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('kind',choices=['dataset','news']);p.add_argument('--file',type=Path);p.add_argument('--today',type=dt.date.fromisoformat,default=TODAY,help='Solo collaudo con archivio locale');a=p.parse_args()
    if a.today!=TODAY and not a.file:p.error('--today richiede --file')
    {'dataset':dataset,'news':news}[a.kind](a.file,a.today)
