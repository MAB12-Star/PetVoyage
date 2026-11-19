'use strict';
let cache;
async function rates(){
 if(cache&&Date.now()-cache.saved<21600000)return cache;
 const source='https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml';
 const response=await fetch(source,{redirect:'error',signal:AbortSignal.timeout(4000)});
 if(!response.ok)throw Error('Exchange rates unavailable');
 const text=await response.text(),date=text.match(/time=['"]([0-9-]+)['"]/)?.[1],rates={EUR:1};
 if(!date||Date.now()-Date.parse(date)>7*86400000)throw Error('Exchange rates stale');
 for(const m of text.matchAll(/currency=['"]([A-Z]{3})['"]\s+rate=['"]([0-9.]+)['"]/g))if(Number(m[2])>0)rates[m[1]]=Number(m[2]);
 cache={rates,date,source,saved:Date.now()};return cache;
}
module.exports={rates};

