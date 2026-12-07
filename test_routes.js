const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const S=require('./public/selection.js'),R=require('./public/directions.js');
const D=JSON.parse(fs.readFileSync(__dirname+'/public/data.js','utf8').slice(16,-2));
const codes=vm.runInNewContext(fs.readFileSync(__dirname+'/public/catalog.js','utf8')+';NAV_CODES');
let counts={};for(let i=0;i<D.trips.length;i++){let c=codes[D.lines[D.patterns[D.trips[i][0]][0]]],v=S.publishedVariant(D,c,i);if(v){assert(S.PDF[c]);counts[c]=(counts[c]||0)+1;}}
for(let c of ['01/02-UA','03-UA','04-UA','U10/13AV','14-AV','16-AV'])assert(counts[c]>0,c);
assert.equal(S.publishedVariant(D,'unknown',0),null);
let p=[[40,14],[40.00001,14],[40.001,14]];assert.equal(R.routingAnchors(p).length,2);assert.equal(R.detourScore([p[0],p[2]],[{distance:140}]),0);assert(R.detourScore([p[0],p[2]],[{distance:2000}])>0);assert.equal(R.detourScore([p[0],p[2]],[]),Infinity);console.log('Riscontri PDF (archivio locale):',counts,'; test ancoraggi e deviazioni superati.');
