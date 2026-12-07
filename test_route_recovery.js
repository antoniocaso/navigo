const assert=require('node:assert/strict');
const R=require('./public/directions.js');
const points=[[40,14],[40.001,14],[40.002,14],[40.003,14]];
function response(p,distances,offset=0){return {code:'Ok',waypoints:p.map(()=>({distance:0})),routes:[{legs:p.slice(1).map((b,i)=>({distance:distances[i]??120,steps:[{geometry:{coordinates:[p[i].slice().reverse(),b.slice().reverse()]}}]}))}]};}
(async()=>{
 let calls=0;
 let parsed=R.parseLegs(points,response(points,[120,3000,120]),60);assert.deepEqual(parsed.map(Boolean),[true,false,true]);
 let r=await R.recoverRoad(points,async p=>{calls++;return R.parseLegs(p,response(p,p.slice(1).map((b,i)=>p[i][0]>=40.00099&&p[i][0]<40.0013?3000:120)),60)});assert.deepEqual(r.map(x=>x.approx),[false,true,false]);assert(calls<=5);
 calls=0;r=await R.recoverRoad(points,async p=>{calls++;return p.length===4?null:R.parseLegs(p,response(p,[]),60)});assert.equal(r.length,1);assert.equal(r[0].approx,false);assert.equal(calls,4);
 calls=0;r=await R.recoverRoad(points,async()=>{calls++;let e=Error('HTTP 429');e.network=true;throw e;});assert.equal(calls,1);assert.equal(r.length,1);assert.equal(r[0].approx,true);assert.deepEqual(r[0].road,points);
 calls=0;r=await R.recoverRoad(points,async p=>{calls++;return R.parseLegs(p,response(p,[]),60)});assert.equal(calls,1);assert.equal(r[0].approx,false);
 let cancel=false;await assert.rejects(R.recoverRoad(points,async()=>{cancel=true;return null},{check:()=>{if(cancel)throw Error('annullato')}}),/annullato/);
 // The mock server rejects the original coordinates but accepts a small correction.
 let triedShift=false;let pair=points.slice(0,2);r=await R.recoverRoad(pair,async p=>{if(p[0][0]===pair[0][0])return null;triedShift=true;return R.parseLegs(p,response(p,[100]),30)});
 assert(triedShift);assert.equal(r[0].approx,false);
 // No unchecked large shifts, and no fabricated road when the endpoint is distant.
 r=await R.recoverRoad(pair,async p=>p[0][0]===pair[0][0]?null:[{road:[[40.0006,14],p[1]],approx:false,distance:100}]);assert(r[0].approx);
 // Actual AIR stop coordinates, with synthetic street geometry (not a live OSM response).
 const a=[40.9152129948078,14.7859210452406],b=[40.9151422188724,14.7835644699963],mid=[40.91530,14.7847];
 const candidate={road:[b,mid,a],approx:false,piece:{color:'red'}};
 const gap={road:[a,b],approx:true,piece:{color:'blue'}};
 let filled=R.fillRoadGaps([gap,candidate]);assert.equal(filled[0].inferred,true);assert.equal(filled[0].approx,false);assert.equal(filled[0].piece.color,'blue');assert.deepEqual(filled[0].road,[a,mid,b]);assert.equal(filled[1],candidate);
 assert.equal(R.nearbyRoad(a,b,[{...candidate,inferred:true}]),null);
 assert.equal(R.nearbyRoad(a,b,[{road:[a,[40.920,14.7847],b],approx:false}]),null);
 assert.equal(R.nearbyRoad(a,b,[{road:[a,mid],approx:false}]),null);
 assert.equal(R.fillRoadGaps([gap])[0].approx,true);
 console.log('OK: recupero mirato, ancoraggi corretti, riuso inverso, rifiuto geometrie lontane o troppo lunghe, fallback.');
})().catch(e=>{console.error(e);process.exit(1)});
