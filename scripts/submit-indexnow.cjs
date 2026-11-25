const fs = require('node:fs');
const path = require('node:path');
const ORIGIN = 'https://www.petvoyage.ai';
function validateUrls(urls) {
  if (!Array.isArray(urls) || !urls.length || urls.length > 10000) throw Error('Supply 1–10000 public URLs.');
  return [...new Set(urls.map(value => {
    const url = new URL(value);
    if (url.origin !== ORIGIN || url.hash || url.username || url.password) throw Error('Only canonical PetVoyage HTTPS URLs are allowed.');
    if (!/^\/(airlines\/[^/]+|country\/[^/]+|guides(?:\/[^/]+)?|getCountryRegulationList|regulations\/airlineList|flights\/searchFlights|hotels|travel-start)?$/.test(url.pathname)) throw Error('Private and unsupported URL paths cannot be submitted.');
    for (const key of url.searchParams.keys()) if (key !== 'petType' || !url.pathname.startsWith('/country/')) throw Error('Only country petType query parameters are allowed.');
    return url.href;
  }))];
}
async function submit(urls) {
  const urlList = validateUrls(urls);
  const key = fs.readFileSync(path.join(__dirname,'../.indexnow-key-name'),'utf8').trim();
  if (!/^[a-f0-9]{32}$/.test(key)) throw Error('Invalid IndexNow ownership key.');
  const keyLocation = ORIGIN + '/' + key + '.txt';
  const proof = await fetch(keyLocation, {signal:AbortSignal.timeout(15000)});
  if (!proof.ok || (await proof.text()).trim() !== key) throw Error('Public IndexNow ownership file could not be verified.');
  const response = await fetch('https://api.indexnow.org/indexnow', {
    method:'POST', headers:{'Content-Type':'application/json; charset=utf-8'},
    body:JSON.stringify({host:'www.petvoyage.ai',key,keyLocation,urlList}), signal:AbortSignal.timeout(30000)
  });
  const result={submittedAt:new Date().toISOString(),engine:'IndexNow participating engines',status:response.status,accepted:[200,202].includes(response.status),ownershipValidation:response.status===202?'pending':'see status',urls:urlList,indexing:'unverified; acceptance is not indexing'};
  if (!result.accepted) result.error=(await response.text()).slice(0,500);
  return result;
}
module.exports={validateUrls,submit};
if(require.main===module) {
  submit(process.argv.slice(2)).then(result=>{console.log(JSON.stringify(result,null,2));if(!result.accepted)process.exitCode=1;}).catch(error=>{console.error(error.message);process.exitCode=1;});
}
