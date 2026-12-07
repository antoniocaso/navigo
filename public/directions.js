/* Deterministic display directions, inferred from ordered AIR stops, not official direction codes. */
(function(root){
'use strict';
const km=(a,b)=>{const x=(b[1]-a[1])*Math.PI/180*Math.cos((a[0]+b[0])*Math.PI/360),y=(b[0]-a[0])*Math.PI/180;return 6371*Math.hypot(x,y)};
function makeDirections(D){
 const coords=D.patterns.map(p=>p[1].map(q=>D.stops[q[0]].slice(1,3)));
 const byLine=D.lines.map(()=>[]), counts=D.patterns.map(()=>0);D.patterns.forEach((p,i)=>byLine[p[0]].push(i));D.trips.forEach(t=>counts[t[0]]++);
 const length=a=>a.slice(1).reduce((s,c,i)=>s+km(a[i],c),0);
 const loops=coords.map(a=>a.length>=5&&length(a)>0.8&&km(a[0],a.at(-1))<Math.min(.45,length(a)*.09));
 const split=coords.map((a,i)=>{
  if(!loops[i])return null;
  // 03-UA circular: PDF lists the Capocastello terminus after Via Saverio Crisci.
  // This is a visual division, not a separate service journey.
  if(/^Av Autostaz\. Osp\. Maffucci - Capocastello/i.test(D.lines[D.patterns[i][0]])){
   const n=D.patterns[i][1].map(q=>D.stops[q[0]][0].toLowerCase());
   if(!n.some(x=>/starze/.test(x))){let j=n.findIndex((x,k)=>k>1&&k<n.length-2&&/capolinea|capocastello/.test(x)&&/saverio crisci/.test(n[k-1]));if(j>0)return {j,method:'Capocastello · quadro AIR'};}
  }
  // Prefer a real intermediate terminal corroborated by a partial variant.
  const start=a[0],total=length(a);let best=null;
  for(const p of byLine[D.patterns[i][0]]){if(p===i||loops[p])continue;let b=coords[p];if(b.length<3||km(start,b[0])>.35)continue;
   for(let j=2;j<a.length-2;j++){let end=km(a[j],b.at(-1));if(end>.18||km(start,a[j])<.35)continue;let prefix=a.slice(0,j+1);let coverage=b.filter(c=>prefix.some(x=>km(x,c)<.18)).length/b.length;if(coverage<.8||length(prefix)<total*.12||length(prefix)>total*.88)continue;let score=end+(1-coverage)*.4+Math.abs(length(prefix)-length(b))*.02;if(!best||score<best.score)best={j,score,method:'variante parziale'};}
  }
  // Explicit terminal in the line name (e.g. Piazza Kennedy), if unambiguous.
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
  const name=norm(D.lines[D.patterns[i][0]]);let named=[];
  for(let j=2;j<a.length-2;j++){let s=norm(D.stops[D.patterns[i][1][j][0]][0]);if(s.length>=8&&name.includes(s)&&km(start,a[j])>.45)named.push(j);}
  if(named.length){let j=named.reduce((x,y)=>km(start,a[x])>=km(start,a[y])?x:y);return {j,method:'fermata intermedia indicata nella linea'};}
  if(best)return best;
  // Circular itineraries may have no actual reversal. Do not invent a turnaround.
  return null;
 });
 const pieces=coords.map((a,i)=>split[i]?[{pid:i,from:0,to:split[i].j,coords:a.slice(0,split[i].j+1),color:'red'},{pid:i,from:split[i].j,to:a.length-1,coords:a.slice(split[i].j),color:'blue'}]:[{pid:i,from:0,to:a.length-1,coords:a,color:'red'}]);
 const ends=(a,b,reverse)=>km(a[0],b[reverse?b.length-1:0])+km(a.at(-1),b[reverse?0:b.length-1]);
 const refs=byLine.map((ps,l)=>{let circular=ps.filter(i=>split[i]).sort((a,b)=>counts[b]-counts[a]||coords[b].length-coords[a].length||a-b);if(circular.length)return pieces[circular[0]][0].coords;let non=ps.filter(i=>!loops[i]&&coords[i].length>=2).sort((a,b)=>counts[b]-counts[a]||coords[b].length-coords[a].length||a-b);if(!non.length)return null;let ref=coords[non[0]],name=D.lines[l].trim().toLowerCase(),center=[40.91407,14.79260];if(/^avellino\b/.test(name)&&km(ref[0],center)>km(ref.at(-1),center)+.5){let candidates=non.filter(i=>ends(coords[i],ref,true)<1.5);if(candidates.length)ref=coords[candidates[0]];else ref=ref.slice().reverse();}return ref;});
 for(let i=0;i<pieces.length;i++){if(loops[i])continue;let a=coords[i],ref=refs[D.patterns[i][0]];if(!ref||a.length<2)continue;
  let forward=ends(a,ref,false),back=ends(a,ref,true);if(back+0.12<forward)pieces[i][0].color='blue';
 }
 // 5/9 UA: published directions use Alvanite and Autostazione, rather than a geometric reference.
 for(let i=0;i<pieces.length;i++){if(!/Alvanite - Autost\./i.test(D.lines[D.patterns[i][0]])||loops[i])continue;let n=D.patterns[i][1].map(q=>D.stops[q[0]][0].toLowerCase());if(/alvanite/.test(n[0])&&/autostazione/.test(n.at(-1)))pieces[i][0].color='red';else if(/autostazione/.test(n[0])&&/alvanite/.test(n.at(-1)))pieces[i][0].color='blue';}
 function view(pid,full,activeCount=()=>0){let selected=pieces[pid].map(p=>({...p,selected:true}));if(!full||selected.length>1||loops[pid])return {pieces:selected,loop:loops[pid],split:split[pid],paired:false};
  let a=selected[0],c=a.coords;if(c.length<2)return {pieces:selected,paired:false};let best=null;
  for(let i of byLine[D.patterns[pid][0]]){if(i===pid)continue;for(let p of pieces[i]){if(loops[i]&&!split[i]||p.coords.length<2)continue;let b=p.coords,first=km(c[0],b.at(-1)),last=km(c.at(-1),b[0]);let max=Math.min(1,Math.max(.25,km(c[0],c.at(-1))*.15));if(first>max||last>max||ends(c,b,true)+.1>=ends(c,b,false))continue;let score=first+last+Math.abs(length(c)-length(b))*.035+(activeCount(i)?0:.2);if(!best||score<best.score)best={p,score};}}
  if(best)selected.push({...best.p,color:a.color==='red'?'blue':'red',selected:false});return {pieces:selected,paired:!!best,loop:false};
 }
 return {view,coords,split,loops,pieces};
}
// All geometry points in traversal order. Offset to the right of travel in screen pixels;
// opposite directions thus remain visible even on identical streets.
function offsetAndArrows(points,offset=0,spacing=70){
 let p=points.filter((q,i)=>!i||Math.hypot(q.x-points[i-1].x,q.y-points[i-1].y)>.01);if(p.length<2)return {points:p,arrows:[]};
 const unit=(a,b)=>{let x=b.x-a.x,y=b.y-a.y,n=Math.hypot(x,y);return n?{x:x/n,y:y/n}:{x:0,y:0}};
 const out=p.map((q,i)=>{let a=unit(p[Math.max(0,i-1)],q),b=unit(q,p[Math.min(p.length-1,i+1)]);let x=a.x+b.x,y=a.y+b.y,n=Math.hypot(x,y);if(n<.01){x=b.x||a.x;y=b.y||a.y;n=Math.hypot(x,y)||1;}return {x:q.x-y/n*offset,y:q.y+x/n*offset}});
 let arrows=[],next=spacing/2,travel=0;for(let i=1;i<out.length;i++){let a=out[i-1],b=out[i],dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(!len)continue;while(next<=travel+len){let f=(next-travel)/len;arrows.push({x:a.x+dx*f,y:a.y+dy*f,angle:Math.atan2(dy,dx)*180/Math.PI});next+=spacing;}travel+=len;}
 if(!arrows.length&&travel>=12){let a=out[0],b=out[1];arrows.push({x:(a.x+b.x)/2,y:(a.y+b.y)/2,angle:Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI});}return {points:out,arrows};
}
// Do not change the stop list or reorder official points; only remove almost coincident anchors.
function routingAnchors(coords){let out=[];for(let i=0;i<coords.length;i++){let c=coords[i];if(!out.length||km(out.at(-1),c)>=.012)out.push(c);else if(i===coords.length-1&&out.length>1)out[out.length-1]=c;}return out;}
function detourScore(points,legs){if(!Array.isArray(legs)||legs.length!==points.length-1)return Infinity;let excess=0;for(let i=0;i<legs.length;i++){let d=legs[i].distance;if(!Number.isFinite(d)||d<0)return Infinity;let direct=km(points[i],points[i+1])*1000;let limit=Math.max(450,direct*4+160);excess+=Math.max(0,d-limit);}return excess;}
// Keep successful legs even if another stop cannot be routed. A dashed fallback is explicitly schematic.
const validGeometry=v=>Array.isArray(v)&&v.length>=2&&v.every(c=>Array.isArray(c)&&c.length===2&&Number.isFinite(c[0])&&Number.isFinite(c[1])&&Math.abs(c[0])<=90&&Math.abs(c[1])<=180);
function parseLegs(points,response,radius){
 if(response?.code!=='Ok'||response.waypoints?.length!==points.length||response.routes?.[0]?.legs?.length!==points.length-1)return null;
 const wp=response.waypoints,legs=response.routes[0].legs;
 return legs.map((leg,i)=>{
  if([wp[i],wp[i+1]].some(w=>!Number.isFinite(w.distance)||w.distance>radius))return null;
  if(detourScore(points.slice(i,i+2),[leg])!==0)return null;
  let road=[];for(const step of leg.steps||[]){const c=step.geometry?.coordinates;if(!Array.isArray(c))return null;for(const q of c){const pt=[q[1],q[0]];if(!road.length||km(road.at(-1),pt)>.000001)road.push(pt)}}
  if(!validGeometry(road)||km(road[0],points[i])*1000>radius+5||km(road.at(-1),points[i+1])*1000>radius+5)return null;
  return {road,approx:false,distance:leg.distance};
 });
}
async function recoverRoad(points,request,{check=()=>{},budget=5}={}){
 const result=points.slice(1).map((b,i)=>({road:[points[i],b],approx:true}));let blocked=false;
 async function attempt(lo,hi,straight,radius,alternate=null){
  check();if(budget<=0||blocked)return false;budget--;
  try{const parsed=await request(alternate||points.slice(lo,hi+1),straight,radius);check();if(!parsed)return false;parsed.forEach((v,i)=>{if(v&&(!alternate||(km(v.road[0],points[lo+i])*1000<=35&&km(v.road.at(-1),points[lo+i+1])*1000<=35&&detourScore(points.slice(lo+i,lo+i+2),[v])===0))&&(result[lo+i].approx||v.distance<result[lo+i].distance))result[lo+i]=v});return true;}
  catch(e){check();if(e?.network)blocked=true;return false;}
 }
 if(points.length<2)return [];
 const end=points.length-1;
 await attempt(0,end,true,60);
 if(result.some(x=>x.approx))await attempt(0,end,false,100);
 // Isolate only missing groups, with a bounded request budget. If a batch fails,
 // bisect instead of throwing away otherwise routable legs.
 async function repair(lo,hi){check();if(blocked||budget<=0||lo>=hi||result.slice(lo,hi).every(x=>!x.approx))return;
  if(lo===0&&hi===end&&hi-lo>1){let mid=Math.floor((lo+hi)/2);await repair(lo,mid);await repair(mid,hi);return;}
  await attempt(lo,hi,false,100);
  if(hi-lo===1&&result[lo].approx&&budget>0&&!blocked){
   const a=points[lo],b=points[hi],d=km(a,b)*1000;
   if(d>=35){const f=Math.min(12/d,.18),mix=(a,b)=>a.map((x,k)=>x+(b[k]-x)*f);
    // Adjacent successful legs supply a road-side anchor; otherwise nudge inward a few metres.
    let x=lo>0&&!result[lo-1].approx?result[lo-1].road.at(-1):mix(a,b);
    let y=hi<end&&!result[hi].approx?result[hi].road[0]:mix(b,a);
    if(km(x,a)*1000>20||km(x,a)*1000<1)x=mix(a,b);
    if(km(y,b)*1000>20||km(y,b)*1000<1)y=mix(b,a);
    if(km(x,y)*1000>=10)await attempt(lo,hi,false,30,[x,y]);
   }
  }
  if(hi-lo>1&&result.slice(lo,hi).some(x=>x.approx)){let mid=Math.floor((lo+hi)/2);await repair(lo,mid);await repair(mid,hi);}
 }
 let i=0;while(i<end&&!blocked&&budget>0){if(!result[i].approx){i++;continue;}let j=i+1;while(j<end&&result[j].approx)j++;await repair(i,j);i=j;}
 // Join only truly contiguous geometry; never bridge inconsistent snapped endpoints with a solid line.
 let out=[];for(const leg of result){let last=out.at(-1);if(last&&last.approx===leg.approx&&km(last.road.at(-1),leg.road[0])<.001)last.road.push(...leg.road.slice(1));else out.push({road:leg.road.slice(),approx:leg.approx});}return out;
}
// Project onto a previously routed polyline. Reversal is a geographic inference, not proof of legal bus travel.
function nearbyRoad(a,b,candidates){
 const direct=km(a,b)*1000;if(direct<12||direct>2000)return null;
 const scale=Math.cos((a[0]+b[0])*Math.PI/360),xy=p=>[(p[1]-a[1])*111195*scale,(p[0]-a[0])*111195];
 const project=(p,u,v)=>{let [x,y]=xy(p),[x0,y0]=xy(u),[x1,y1]=xy(v),dx=x1-x0,dy=y1-y0,n=dx*dx+dy*dy;if(n<.0001)return null;let t=Math.max(0,Math.min(1,((x-x0)*dx+(y-y0)*dy)/n));return {t,point:[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t],gap:Math.hypot(x-x0-dx*t,y-y0-dy*t)};};
 let best=null;const limit=Math.min(35,Math.max(14,direct*.24));
 for(const c of candidates){if(c.approx||c.inferred||!validGeometry(c.road))continue;const r=c.road;let A=[],B=[],dist=[0];for(let i=0;i<r.length-1;i++){dist.push(dist[i]+km(r[i],r[i+1])*1000);for(const [p,out] of [[a,A],[b,B]]){let q=project(p,r[i],r[i+1]);if(q&&q.gap<=limit)out.push({...q,i,pos:dist[i]+q.t*(dist[i+1]-dist[i])});}}
  A.sort((a,b)=>a.gap-b.gap);B.sort((a,b)=>a.gap-b.gap);
  for(const x of A.slice(0,12))for(const y of B.slice(0,12)){let len=Math.abs(y.pos-x.pos);if(len<direct*.65||len>direct*1.65+35||x.gap+y.gap>Math.min(55,direct*.48))continue;let rev=x.pos>y.pos,lo=rev?y:x,hi=rev?x:y;let road=[lo.point,...r.slice(lo.i+1,hi.i+1),hi.point];if(rev)road.reverse();if(!validGeometry(road))continue;let score=x.gap+y.gap+Math.abs(len-direct)*.35;if(!best||score<best.score)best={road,score};}
 }
 return best?{road:best.road,approx:false,inferred:true}:null;
}
function fillRoadGaps(segments){const good=segments.filter(s=>!s.approx&&!s.inferred);return segments.flatMap(s=>!s.approx?[s]:s.road.slice(1).map((b,i)=>{const a=s.road[i],hit=nearbyRoad(a,b,good);return hit?{...s,...hit}:{...s,road:[a,b]};}));}
const api={nearbyRoad,fillRoadGaps,makeDirections,offsetAndArrows,routingAnchors,detourScore,parseLegs,recoverRoad,validGeometry};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NAVDirections=api;
})(typeof window!=='undefined'?window:globalThis);
