"""Convertitore NeTEx AIR -> dati JS. Python 3, solo libreria standard."""
import argparse, gzip, json, xml.etree.ElementTree as ET, collections, datetime as dt
from pathlib import Path

def build(src, output):
    with (gzip.open(src,'rb') if str(src).endswith('.gz') else open(src,'rb')) as f: r=ET.parse(f).getroot()
    for e in r.iter(): e.tag=e.tag.rsplit('}',1)[-1]
    def all_(t): return r.iter(t)
    def ref(e,t):
        x=e.find(t); return x.get('ref') if x is not None else None
    def time(e,t):
        s=e.findtext(t+'Time'); d=e.findtext(t+'DayOffset','0')
        if s is None:return None
        h,m,sec=map(int,s.split(':'));return int(d)*86400+h*3600+m*60+sec
    stops={e.get('id'):[e.findtext('Name'),float(e.findtext('Location/Latitude')),float(e.findtext('Location/Longitude'))] for e in all_('ScheduledStopPoint')}
    lines={e.get('id'):e.findtext('Name') for e in all_('Line')}
    periods={e.get('id'):[e.findtext('FromDate')[:10],e.findtext('ValidDayBits')] for e in all_('UicOperatingPeriod')}
    calendars=collections.defaultdict(list)
    for e in all_('DayTypeAssignment'):
        calendars[ref(e,'DayTypeRef')].append(periods[ref(e,'OperatingPeriodRef')])
    patterns={}; positions={}
    for e in all_('ServiceJourneyPattern'):
        pts=sorted(e.findall('pointsInSequence/StopPointInJourneyPattern'),key=lambda p:int(p.get('order')))
        patterns[e.get('id')]=[ref(e,'RouteView/LineRef'),[[ref(p,'ScheduledStopPointRef'),p.findtext('ForBoarding')=='true',p.findtext('ForAlighting')=='true'] for p in pts]]
        positions[e.get('id')]={p.get('id'):i for i,p in enumerate(pts)}
    trips=[]; rejected=[]
    for e in all_('ServiceJourney'):
        pid=ref(e,'ServiceJourneyPatternRef'); lid=ref(e,'FlexibleLineView/LineRef'); dates=[p.get('ref') for p in e.findall('dayTypes/DayTypeRef')]
        if pid not in patterns or not dates or any(d not in calendars for d in dates) or lid!=patterns[pid][0]: rejected.append(e.get('id')); continue
        times=[None]*len(patterns[pid][1]); invalid=False
        for p in e.findall('passingTimes/TimetabledPassingTime'):
            idx=positions[pid].get(ref(p,'StopPointInJourneyPatternRef'))
            if idx is None or times[idx] is not None:invalid=True;break
            a,b=time(p,'Arrival'),time(p,'Departure');times[idx]=[a if a is not None else b,b if b is not None else a]
        if invalid or any(t is None or None in t for t in times): rejected.append(e.get('id'));continue
        trips.append([e.get('id'),pid,dates,times,e.findtext('Name')])
    # Compact stable integer indexes for web client
    sk=list(stops); lk=list(lines); pk=list(patterns); ck=list(calendars)
    si={v:i for i,v in enumerate(sk)};li={v:i for i,v in enumerate(lk)};pi={v:i for i,v in enumerate(pk)};ci={v:i for i,v in enumerate(ck)}
    data={'published':r.findtext('PublicationTimestamp'),'from':r.findtext('.//CompositeFrame/ValidBetween/FromDate')[:10],'to':r.findtext('.//CompositeFrame/ValidBetween/ToDate')[:10], 'stops':[[*stops[k],k] for k in sk], 'lines':[lines[k] for k in lk], 'patterns':[[li[patterns[k][0]],[[si[s],b,a] for s,b,a in patterns[k][1]]] for k in pk], 'calendars':[calendars[k] for k in ck], 'trips':[[pi[p],[ci[d] for d in ds],t,n,k] for k,p,ds,t,n in trips], 'rejected':len(rejected)}
    output.write_text('window.AIR_DATA='+json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('</','<\\/')+';\n',encoding='utf-8')
    print({k:len(data[k]) for k in ['stops','lines','patterns','calendars','trips']},'rejected',len(rejected));print('calendar periods:',[(v[0],len(v[1])) for v in periods.values()]);return data
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('source',type=Path);p.add_argument('--output',type=Path,default=Path(__file__).resolve().parent / 'public' / 'data.js');a=p.parse_args();build(a.source,a.output)
