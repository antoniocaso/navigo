const assert=require('node:assert/strict');
const R=require('./public/directions.js');
const points=[[40,14],[40.001,14],[40.002,14],[40.003,14]];
function response(p,distances,offset=0){return {code:'Ok',waypoints:p.map(()=>({distance:0})),routes:[{legs:p.slice(1).map((b,i)=>({distance:distances[i]??120,steps:[{geometry:{coordinates:[p[i].slice().reverse(),b.slice().reverse()]}}]}))}]};}
(async()=>{
 let calls=0;
 let parsed=R.parseLegs(points,response(points,[120,3000,120]),60);assert.deepEqual(parsed.map(Boolean),[true,false,true]);
 let r=await R.recoverRoad(points,async p=>{calls++;return R.parseLegs(p,response(p,p.slice(1).map((b,i)=>p[i][0]===40.001?3000:120)),60)});assert.deepEqual(r.map(x=>x.approx),[false,true,false]);assert(calls<=5);
 calls=0;r=await R.recoverRoad(points,async p=>{calls++;return p.length===4?null:R.parseLegs(p,response(p,[]),60)});assert.equal(r.length,1);assert.equal(r[0].approx,false);assert.equal(calls,4);
 calls=0;r=await R.recoverRoad(points,async()=>{calls++;let e=Error('HTTP 429');e.network=true;throw e;});assert.equal(calls,1);assert.equal(r.length,1);assert.equal(r[0].approx,true);assert.deepEqual(r[0].road,points);
 calls=0;r=await R.recoverRoad(points,async p=>{calls++;return R.parseLegs(p,response(p,[]),60)});assert.equal(calls,1);assert.equal(r[0].approx,false);
 let cancel=false;await assert.rejects(R.recoverRoad(points,async()=>{cancel=true;return null},{check:()=>{if(cancel)throw Error('annullato')}}),/annullato/);
 console.log('OK: segmenti parziali, recupero batch, HTTP 429, percorso completo, annullamento e limiti richieste.');
})().catch(e=>{console.error(e);process.exit(1)});
