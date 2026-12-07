(function(root){'use strict';
function ordinary(D,directions,ps,byPat,active){
 // Group identical ordered stops: calendars and boarding variants do not fragment frequencies.
 const groups=new Map();for(const p of ps){const key=D.patterns[p][1].map(q=>q[0]).join(',');const ids=byPat[p]||[];const count=ids.filter(i=>active(i)).length;let g=groups.get(key);if(!g){g={p,count:0,total:0,best:-1};groups.set(key,g)}g.count+=count;g.total+=ids.length;if(count>g.best){g.p=p;g.best=count}}
 let a=[...groups.values()];const hasToday=a.some(g=>g.count>0);if(hasToday)a=a.filter(g=>g.count>0);a.sort((x,y)=>(hasToday?y.count-x.count:y.total-x.total)||y.total-x.total||D.patterns[y.p][1].length-D.patterns[x.p][1].length||x.p-y.p);if(!a.length)return [];
 const first=a[0].p, pieces=directions.pieces[first];if(pieces.length>1||directions.loops[first])return [first];
 const opposite=a.find(g=>directions.pieces[g.p].length===1&&!directions.loops[g.p]&&directions.pieces[g.p][0].color!==pieces[0].color);return opposite?[first,opposite.p].sort((a,b)=>directions.pieces[a][0].color==='red'?-1:1):[first];
}
// Manual concordance with the AIR catalogue PDFs dated 16 November 2026.
// A category is admitted only with a documented departure and a matching landmark/terminus.
const PDF={
 '01/02-UA':'https://aircampania.it/wp-content/uploads/2026/11/1-2-UA-.pdf',
 '03-UA':'https://aircampania.it/wp-content/uploads/2026/11/03-UA.pdf',
 '04-UA':'https://aircampania.it/wp-content/uploads/2026/11/04-UA-.pdf',
 'U10/13AV':'https://aircampania.it/wp-content/uploads/2026/11/10-UA.pdf',
 '14-AV':'https://aircampania.it/wp-content/uploads/2026/11/14-av-1.pdf',
 '16-AV':'https://aircampania.it/wp-content/uploads/2026/11/16-av-1.pdf'};
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function publishedVariant(D,code,i){
 const t=D.trips[i],p=D.patterns[t[0]][1],names=p.map(q=>norm(D.stops[q[0]][0])),first=names[0],last=names.at(-1),has=r=>names.some(n=>r.test(n)),at=(...minutes)=>minutes.includes(Math.floor(t[2][0][1]/60)),a=/autostazione/.test(first),z=/autostazione/.test(last),f=/fisciano/.test(first),lc=/lancusi/.test(first),lcz=/lancusi/.test(last),sol=has(/solofra.*svincolo|via sambuco/),viaMontoro=has(/borsellino|torchiati/)&&has(/via turci/),terminal=has(/^capolinea$|san francesco/);
 // 14-AV: separate columns for through services, Solofra terminal and Montoro.
 if(code==='14-AV'){
  const out=a&&has(/fisciano/),back=(f||lc)&&z;
  if(out&&lcz&&sol&&at(445,520,570,660,780))return viaMontoro?'Via Montoro · Lancusi':terminal?'Via Solofra terminal · Lancusi':'Prolungamento Lancusi';
  if(back&&lc&&has(/fisciano/)&&at(575,755,845,1055,1085,1180))return 'Prolungamento Lancusi';
  if(out&&sol&&viaMontoro&&at(520,690)||back&&f&&viaMontoro&&at(825,1125))return 'Via Montoro';
  if(out&&sol&&terminal&&at(780,830)||back&&f&&terminal&&at(525))return 'Via Solofra terminal';
 }
 // 03-UA: evening diversions and morning short return are documented in the timetable.
 if(code==='03-UA'){
  if(a&&has(/starze/)&&at(1185,1235))return 'Via Starze';
  if(!a&&z&&has(/saverio crisci/)&&at(460,465))return 'Da Capocastello';
 }
 // 16-AV: only documented termini/through journeys with matching departure and landmarks.
 if(code==='16-AV'){
  if(a&&lcz&&has(/fisciano/)&&at(1110))return 'Prolungamento Lancusi';
  if(a&&/fisciano/.test(last)&&at(470,790,815,840,910,1020,1110)&&has(/nocelleto|borsellino|torchiati/))return viaMontoro?'Via Montoro · Fisciano':'Prolungamento Fisciano';
  if(f&&z&&viaMontoro&&at(570))return 'Da Fisciano via Montoro';
  if(!a&&z&&/pandola/.test(first)&&viaMontoro&&at(405))return 'Da Piazza di Pandola';
  if(!a&&/scandone|tedesco/.test(last)&&has(/morelli silvati|morelli e silvati/)&&has(/tuoro cappuccini/)&&at(430))return 'Scolastica · Tuoro Cappuccini';
 }
 // U04: the US1F6 columns serve Campetto Santa Rita, omitted in the annual/closed-school columns.
 if(code==='04-UA'&&/carlo del balzo/.test(first)&&/carlo del balzo/.test(last)&&has(/campetto santa rita/)&&has(/capolinea/)&&at(440,465,480,500,520,540,560,580,600,620,640,660,680,700,720,740,760,780,800,840,860))return 'Scolastica · Campetto Santa Rita';
 // U10/13: early Quattrograne branch and Q9/Pedicini stops printed in the Bellizzi timetable.
 if(code==='U10/13AV'&&has(/giancola/)){
  if(has(/quattrograne/)&&z&&at(360,385))return 'Via Quattrograne';
  if(has(/pedicini/)&&z&&at(420,450,490,870,1050,1170))return 'Via Q9 · Pedicini';
 }
 // U01/02: distinguish the two documented approaches to the station.
 if(code==='01/02-UA'&&/piazza umberto/.test(first)&&/piazza umberto/.test(last)&&has(/stazione/)&&has(/autostazione/)){
  if(has(/pianodardine/)&&at(385,420,450,480))return 'Via Pianodardine';
  if(has(/ferrovia/)&&at(355,435,465,500))return 'Via Ferrovia';
 }
 return null;
}
const api={ordinary,publishedVariant,PDF};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NAVSelection=api;
})(typeof window!=='undefined'?window:globalThis);
