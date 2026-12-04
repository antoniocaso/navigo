(function(root){'use strict';
function ordinary(D,directions,ps,byPat,active){
 // Group identical ordered stops: calendars and boarding variants do not fragment frequencies.
 const groups=new Map();for(const p of ps){const key=D.patterns[p][1].map(q=>q[0]).join(',');const ids=byPat[p]||[];const count=ids.filter(i=>active(i)).length;let g=groups.get(key);if(!g){g={p,count:0,total:0,best:-1};groups.set(key,g)}g.count+=count;g.total+=ids.length;if(count>g.best){g.p=p;g.best=count}}
 let a=[...groups.values()];const hasToday=a.some(g=>g.count>0);if(hasToday)a=a.filter(g=>g.count>0);a.sort((x,y)=>(hasToday?y.count-x.count:y.total-x.total)||y.total-x.total||D.patterns[y.p][1].length-D.patterns[x.p][1].length||x.p-y.p);if(!a.length)return [];
 const first=a[0].p, pieces=directions.pieces[first];if(pieces.length>1||directions.loops[first])return [first];
 const opposite=a.find(g=>directions.pieces[g.p].length===1&&!directions.loops[g.p]&&directions.pieces[g.p][0].color!==pieces[0].color);return opposite?[first,opposite.p].sort((a,b)=>directions.pieces[a][0].color==='red'?-1:1):[first];
}const api={ordinary};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.NAVSelection=api;
})(typeof window!=='undefined'?window:globalThis);
