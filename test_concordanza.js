const assert=require('node:assert/strict'),fs=require('fs');
const S=require('./public/selection.js'),R=require('./public/directions.js');
const read=path=>JSON.parse(fs.readFileSync(path,'utf8').trim().replace(/^window\.AIR_DATA=/,'').replace(/;$/,''));
const D=read(process.argv[2]||__dirname+'/public/data.js'),dir=R.makeDirections(D),day=process.argv[3]||D.from,nd=s=>Date.parse(s+'T00:00:00Z')/864e5;
const active=i=>D.trips[i][1].some(c=>D.calendars[c].some(([start,bits])=>bits[nd(day)-nd(start)]==='1'));
const byPat=D.patterns.map(()=>[]),byLine=D.lines.map(()=>[]);D.trips.forEach((t,i)=>byPat[t[0]].push(i));D.patterns.forEach((p,i)=>byLine[p[0]].push(i));
const km=(a,b)=>6371*Math.hypot((b[1]-a[1])*Math.PI/180*Math.cos((a[0]+b[0])*Math.PI/360),(b[0]-a[0])*Math.PI/180);
let lines=0,pairs=0,unpaired=[];for(let l=0;l<D.lines.length;l++){
 if(!S.sources(D.lines[l]))continue;lines++;const ps=byLine[l],ids=S.ordinary(D,dir,ps,byPat,active);assert(ids.every(p=>D.patterns[p][0]===l));if(ids.length!==2){if(ps.some(p=>byPat[p].some(active)))unpaired.push(D.lines[l]);continue}pairs++;const [a,b]=ids.map(p=>dir.coords[p]);assert(km(a[0],b.at(-1))<=.65&&km(a.at(-1),b[0])<=.65,`Capolinea incompatibili: ${D.lines[l]}`);
}
assert(lines>0);console.log({lineeConFonte:lines,coppieCompatibili:pairs,senzaCoppia:unpaired});
// Synthetic: same inferred colour or different colours cannot override endpoints.
const fake={lines:['Test'],stops:[['A',40.91,14.79],['B',40.95,14.85],['C',41.2,14.85]],patterns:[[0,[[0],[1]]],[0,[[2],[0]]],[0,[[1],[0]]]]};const fdir={coords:fake.patterns.map(p=>p[1].map(q=>fake.stops[q[0]].slice(1))),pieces:[[{color:'red'}],[{color:'blue'}],[{color:'blue'}]],loops:[false,false,false]};assert.deepEqual(S.ordinary(fake,fdir,[0,1,2],[[0,1,2],[3,4,5],[6]],()=>true),[0,2]);
