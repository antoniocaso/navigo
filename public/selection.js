(function(root){'use strict';
// Compare complete endpoints, not just inferred colours. Never combine unrelated partial trips.
const km=(a,b)=>6371*Math.hypot((b[1]-a[1])*Math.PI/180*Math.cos((a[0]+b[0])*Math.PI/360),(b[0]-a[0])*Math.PI/180);
function ordinary(D,directions,ps,byPat,active){
 const groups=new Map();for(const p of ps){const key=D.patterns[p][1].map(q=>q[0]).join(',');const ids=byPat[p]||[];const count=ids.filter(i=>active(i)).length;let g=groups.get(key);if(!g){g={p,count:0,total:0,best:-1};groups.set(key,g)}g.count+=count;g.total+=ids.length;if(count>g.best){g.p=p;g.best=count}}
 let a=[...groups.values()];const hasToday=a.some(g=>g.count>0);if(hasToday)a=a.filter(g=>g.count>0);if(!a.length)return [];
 const freq=g=>hasToday?g.count:g.total, center=[40.91407,14.79260];
 const coords=g=>directions.coords[g.p], names=g=>D.patterns[g.p][1].map(q=>norm(D.stops[q[0]][0]));
 // Prefer a route reaching the Avellino area if one exists; the geographic fallback is not the municipal polygon.
 const near=g=>coords(g).some(c=>km(c,center)<=4);if(a.some(near))a=a.filter(near);
 const sort=(x,y)=>freq(y)-freq(x)||y.total-x.total||coords(y).length-coords(x).length||x.p-y.p;a.sort(sort);
 const line=D.lines[D.patterns[a[0].p][0]];
 // PDF 5/9 UA: outward from Alvanite through the hospital/Pozzo del Sale to Autostazione;
 // return to Alvanite, not a local fragment with a similar colour.
 if(/Alvanite - Autost\./i.test(line)){
  const out=a.filter(g=>{const n=names(g);return /alvanite/.test(n[0])&&/autostazione/.test(n.at(-1))&&n.some(x=>/pozzo del sale/.test(x))&&n.some(x=>/ospedaliera/.test(x))});
  const back=a.filter(g=>{const n=names(g);return /autostazione/.test(n[0])&&/alvanite/.test(n.at(-1))});
  if(out.length&&back.length)return [out[0].p,back[0].p];
  if(out.length)return [out[0].p];if(back.length)return [back[0].p];
 }
 const reverse=(g,h)=>{let x=coords(g),y=coords(h);if(x.length<2||y.length<2||directions.loops[g.p]||directions.loops[h.p])return false;
  const direct=km(x[0],x.at(-1)),tol=Math.min(.65,Math.max(.18,direct*.08));
  const d1=km(x[0],y.at(-1)),d2=km(x.at(-1),y[0]);return d1<=tol&&d2<=tol&&d1+d2+.05<km(x[0],y[0])+km(x.at(-1),y.at(-1));};
 const first=a[0];if(directions.loops[first.p]||directions.pieces[first.p].length>1)return [first.p];
 // Choose the most frequent direction with a coherent reverse. Prefer the leading itinerary if it has one.
 let pairs=[];for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(reverse(a[i],a[j]))pairs.push([a[i],a[j]]);
 pairs.sort((x,y)=>(Number(y.includes(first))-Number(x.includes(first)))||(freq(y[0])+freq(y[1])-freq(x[0])-freq(x[1]))||sort(x[0],y[0]));
 if(!pairs.length)return [first.p];let [g,h]=pairs[0];
 if(directions.pieces[g.p][0].color==='blue'&&directions.pieces[h.p][0].color==='red')[g,h]=[h,g];return [g.p,h.p];
}
const REFERENCES={
  "Avellino Volturara Montella   Bagnoli": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/18-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino Lapio": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/15-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino Cesinali  Aiello del Sabato": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/03-av.pdf"
    ],
    "status": "Quadri andata/ritorno esaminati; corse via S. Oronzo e Carpise e via Cesinali; confronto campione"
  },
  "Avellino - Cassano - Montesarchio": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/10/19-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino Tufo Montefusco Benevento": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/08-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino Cesinali Solofra Montoro Fisciano": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/16-av-1.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "S.Angelo dei L. Lioni Ponteromito Avellino": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/05-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino Calore Fontanarosa": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/07/26_AV____.pdf"
    ],
    "status": "Entrambi i quadri esaminati; capolinea parziali documentati; orari diversi dal vecchio NeTEx"
  },
  "Alvanite - Autost. - Città Osp. - Picarelli - Autostazione": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/08/5-9-uav.pdf"
    ],
    "status": "Entrambi i quadri esaminati; direzione 1 Alvanite–Autostazione via Picarelli e direzione 2 Autostazione–Alvanite"
  },
  "Pratola serra Avellino Baiano Pomigliano Z.I.": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/10/04-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino - Montefredane": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/10/17-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Atripalda (Piazza Umberto I) - Avellino (Piazza Kennedy) - Atripalda (Piazza Umberto I)": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/1-2-UA-.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino S.Stefano del Sole S.Lucia": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/24-AV.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Senerchia-Calabritto-Lioni-S.Angelo dei L.-Avellino-Fisciano": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/09-av-.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Nola-Roccarainola-Fisciano Università": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2025/10/09-sa.pdf",
      "https://aircampania.it/wp-content/uploads/2026/10/23-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino - Afragola": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/10/37-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino Fisciano": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/14-av-1.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Grottaminarda-Paternopoli-S.Mango sul C.-Avellino": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/10-av-.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Sirignano - Monteforte - Fisciano": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/10/23-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino Montemiletto Pietradefusi Benevento": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/07-av-1.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino Calore Grottaminarda": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/10/06-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Mercogliano - Avellino - Atripalda Festivo": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2025/06/1-4-UA-FESTIVO.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Autostaz. - Osp. Maff. - Starze - Autostaz.": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2023/02/U-7.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino - Rotondi": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/06/22_AV____.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "C. Del Balzo-Mercogliano-C. Del Balzo": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/04-UA-.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Av Autostaz. Osp. Maffucci - Capocastello - Av Autostaz.": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/03-UA.pdf"
    ],
    "status": "Quadro circolare esaminato; Capocastello e Starze; modifiche successive non riconciliate"
  },
  "Grottaminarda - Fisciano (Università)": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/10/36-av.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Valle - Città Osp - R.Parco - S.Tommaso - Bellizzi - Festivo": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2025/06/6-13-FESTIVO.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Napoli - Foggia via Autostrada": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/09/34-CE-NAPOLI-FOGGIA_22_09_2026.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Atripalda - Alvanite - Atripalda": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2025/06/1-4-UA-FESTIVO.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Via C. del Balzo - R.ne Mazzini - S. Tommaso - R.ne Mazz. - Via C.del B.": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/08-UA.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Bellizzi - P.zza Libertà - P.zza Kenn.- Rione Parco - P.zza Kenn. Bellizzi": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/10-UA.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "P.zza Cavour - C.da Bagnoli - Valle Pesce - C.da Bagnoli - P.zza Cavour": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/11-UA-1.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "P.zza Cavour - C.da S. Eustacchio - Autostaz. - C.da S. Eustacchio - P.zza Ca": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/12-UA.pdf",
      "https://aircampania.it/wp-content/uploads/2023/10/12-UA.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Autostazione - Valle - Q1 - Città Osp. - Autostazione": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/11/06-ua.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino - Caserta": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/10/01-av.pdf"
    ],
    "status": "Quadri andata/ritorno esaminati; differenza di 15 minuti per ultima corsa del vecchio NeTEx"
  },
  "Avellino (Autostazione) Nola": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2026/07/NO_AV_fer.pdf",
      "https://aircampania.it/wp-content/uploads/2026/05/no-av-festiva.pdf",
      "https://aircampania.it/wp-content/uploads/2026/05/no-av-scolastica.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Avellino (Autostazione) Napoli": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2025/12/av-na-fer___.pdf",
      "https://aircampania.it/wp-content/uploads/2026/04/AV__NA__fest.pdf",
      "https://aircampania.it/wp-content/uploads/2026/08/na-av-agosto.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  },
  "Corse scolastiche Città di Avellino": {
    "links": [
      "https://aircampania.it/wp-content/uploads/2023/04/bis-scolastici.pdf",
      "https://aircampania.it/wp-content/uploads/2026/11/NAVETTA-TUORO-CAPPUCCINI.pdf"
    ],
    "status": "Documento candidato da riconciliare integralmente"
  }
};
function sources(line){return REFERENCES[line]||null;}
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
 // 03-AV: morning columns via S. Oronzo and Carpise (16 November 2026).
 if(code==='03-AV'){
  if(a&&/unita d italia/.test(last)&&has(/oronzo/)&&has(/carpise/)&&at(420,490))return 'Via S. Oronzo · Carpise';
  if(/unita d italia/.test(first)&&z&&has(/raffaele cocchia/)&&at(435,445,520))return 'Via Cesinali';
 }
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
const api={ordinary,publishedVariant,PDF,sources,REFERENCES};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NAVSelection=api;
})(typeof window!=='undefined'?window:globalThis);
