import datetime as dt, json, tempfile, unittest, copy
from pathlib import Path
import maintenance as m
class MaintenanceTests(unittest.TestCase):
 def setUp(self):
  self.d=m.read_data(m.PUBLIC/'data.js');self.day=dt.date(2026,12,4);self.codes=m.codes_for(self.d)
 def test_valid(self):
  m.validate(self.d,self.d,self.day)
 def test_invalid(self):
  for key,val in [('to','2026-11-01'),('rejected',1),('trips',self.d['trips'][:1])]:
   x=dict(self.d);x[key]=val
   with self.assertRaises(ValueError):m.validate(x,self.d,self.day)
 def test_news(self):
  cases=[('Avellino: modifica delle percorrenze','linee urbane'),('Montefusco: deviazioni','linea 08-AV'),('Caserta: deviazioni','linea 04-CE'),('Avviso di sciopero','sciopero generale sulle linee AIR Campania'),('Il 7 dicembre sarà in vigore il programma a scuole chiuse','sulle linee AIR Campania saranno applicati i servizi a scuole chiuse'),('Nuovo consiglio di amministrazione','AIR Campania')]
  self.assertEqual([bool(m.classify(t,b,self.codes)) for t,b in cases],[True,True,False,True,True,False])
  html=b'''<article><time datetime="2026-12-02">2 Dic 2026</time><h5>Avellino: modifica delle percorrenze</h5><p>Linea 03-UA</p><a href="https://aircampania.it/test/">Leggi di piu</a></article>'''
  items=m.parse_archive(html);self.assertEqual(len(items),1);self.assertEqual(items[0]['date'],'2026-12-02')
  old=[];day=dt.date(2026,12,2);new=m.merge_news(items,old,self.codes,day);self.assertEqual(len(new),1);self.assertEqual(m.merge_news(items,new,self.codes,day),new);self.assertEqual(m.merge_news(items,new,self.codes,self.day),[])
 def test_expiry(self):
  pub='2026-12-02'; url='https://aircampania.it/sciopero-test/'
  strike=dict(url=url,title='Avviso di sciopero',date=pub,body='Venerdì 04 dicembre 2026 è indetto uno sciopero generale sulle linee AIR Campania')
  school=dict(url='https://aircampania.it/scuole-test/',title='Il 7 dicembre sarà in vigore il programma a “scuole chiuse”',date=pub,body='Il 07 dicembre 2026, sulle linee AIR Campania saranno applicati i servizi a scuole chiuse')
  old=m.merge_news([strike,school],[],self.codes,self.day);self.assertEqual(len(old),2)
  self.assertEqual({x['until'] for x in old},{'2026-12-04','2026-12-07'})
  new=m.merge_news([strike,school],old,self.codes,dt.date(2026,12,7));self.assertEqual(len(new),1);self.assertEqual(new[0]['until'],'2026-12-07')
  self.assertEqual(m.merge_news([strike,school],new,self.codes,dt.date(2026,12,8)),[])
  self.assertEqual(m.event_dates('Avellino: deviazioni','dal 5 dicembre al 9 dicembre 2026',dt.date(2026,12,2))['until'],'2026-12-09')
 def test_file(self):
  with tempfile.TemporaryDirectory() as td:
   p=Path(td)/'test';p.write_bytes(b'old');self.assertFalse(m.replace_if_changed(p,b'old'));self.assertTrue(m.replace_if_changed(p,b'new'));self.assertEqual(p.read_bytes(),b'new')
if __name__=='__main__':unittest.main()
