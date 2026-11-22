const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { homedir } = require('node:os');
const { randomUUID } = require('node:crypto');
const cache = new Map(), pending = new Map();
let sandboxQueue = Promise.resolve();
function environment(value) { return value === 'sandbox' ? 'sandbox' : 'production'; }
function prune() { for (const [id, entry] of cache) if (entry.until < Date.now()) cache.delete(id); while (cache.size > 600) cache.delete(cache.keys().next().value); }
async function get(env, endpoint, params = {}, ttl = 900000) {
  env = environment(env); const url = new URL('https://api.liteapi.travel/v3.0/data/' + endpoint); url.search = new URLSearchParams(Object.entries(params).filter(([,v]) => v !== undefined && v !== ''));
  const id = env + ':' + url.href; prune(); const recent = cache.get(id); if (recent) return recent.value; if (pending.has(id)) return pending.get(id);
  const promise = (async () => {
    if (env === 'sandbox') { const previous = sandboxQueue; let release; sandboxQueue = new Promise(resolve => { release = resolve; }); await previous; await new Promise(resolve => setTimeout(resolve, 230)); release(); }
    const key = (await readFile(join(homedir(), '.petvoyage-nuitee-' + env), 'utf8')).trim();
    if (!(env === 'production' ? /^prod[_-]/ : /^sand(?:box)?[_-]/).test(key)) throw Error('Search credentials are unavailable.');
    let target = url, response;
    for (let n = 0; n < 3; n++) {
      response = await fetch(target, { redirect: 'manual', signal: AbortSignal.timeout(10000), headers: { 'X-API-Key': key, Accept: 'application/json' } });
      if (![301,302,307,308].includes(response.status)) break;
      const next = new URL(response.headers.get('location'), target); if (next.origin !== url.origin || !next.pathname.startsWith('/v3.0/data/')) throw Error('Search returned an unexpected redirect.'); target = next;
    }
    if (!response.ok) throw Error(response.status === 429 ? 'Search is busy. Try again shortly.' : 'Search suggestions are unavailable. Try again shortly.');
    const result = await response.json(); if (result.error || result.data === undefined) throw Error('No search data was returned.');
    cache.set(id, { value: result, until: Date.now() + ttl }); return result;
  })().finally(() => pending.delete(id)); pending.set(id, promise); return promise;
}
function text(value) { return typeof value === 'string' ? value.trim() : value?.text || ''; }
function placeLabel(place) { const name = text(place.displayName), address = text(place.formattedAddress); return address && name && !address.toLowerCase().includes(name.toLowerCase()) ? name + ' · ' + address : address || name; }
function coordinate(value) { const lat = Number(value?.latitude ?? value?.lat), lon = Number(value?.longitude ?? value?.lng ?? value?.lon); return Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lon) && Math.abs(lon) <= 180 ? { latitude: lat, longitude: lon } : null; }
function placeDetails(raw, id) {
  const place = (Array.isArray(raw.data) ? raw.data[0] : raw.data) || {};
  const country = (place.addressComponents || []).find(c => (c.types || []).includes('country'));
  const label = placeLabel(place); if (!label) throw Error('Choose another destination suggestion.');
  return { id, label, countryCode: String(country?.shortText || '').toUpperCase(), types: place.types || [], location: coordinate(place.location), viewport: { high: coordinate(place.viewport?.high), low: coordinate(place.viewport?.low) } };
}
async function resolvePlace(id, env, sessionId) {
  if (typeof id !== 'string' || id.length > 220 || !/^[A-Za-z0-9_-]+$/.test(id)) throw Error('Choose a destination from the suggestions.');
  const result = await get(env, 'places/' + encodeURIComponent(id), { language: 'en', ...(sessionId ? { sessionId } : {}) }, 3600000); return placeDetails(result, id);
}
function geography(place) {
  if ((place.types || []).includes('country') && /^[A-Z]{2}$/.test(place.countryCode)) return { params: { countryCode: place.countryCode }, label: 'Hotels in ' + place.label };
  if ((place.types || []).some(type => ['lodging','hotel'].includes(type))) return { params: { placeId: place.id }, label: 'Hotels at or near ' + place.label };
  if (!place.location) return { params: { placeId: place.id }, label: 'Hotels near the selected place center (about 1 km)' };
  const point = place.location, high = place.viewport.high, low = place.viewport.low;
  let radius = 25000;
  if (high && low) {
    const latKm = Math.max(Math.abs(high.latitude-point.latitude),Math.abs(low.latitude-point.latitude))*111;
    const lonKm = Math.max(Math.abs(high.longitude-point.longitude),Math.abs(low.longitude-point.longitude))*111*Math.cos(point.latitude*Math.PI/180);
    radius = Math.max(1000,Math.ceil(Math.sqrt(latKm*latKm+lonKm*lonKm)*1000));
  }
  radius = Math.min(radius,1000000);
  return { params: { latitude: point.latitude, longitude: point.longitude, radius, ...(/^[A-Z]{2}$/.test(place.countryCode)?{countryCode:place.countryCode}:{}) }, label: 'Hotels within about ' + Math.ceil(radius/1000) + ' km of the selected center. This is an area search, not an exact state boundary.' };
}
function bounded(req, paid = false) {
  const now = Date.now(), limit = paid ? 24 : 60, name = paid ? 'placeLookups' : 'travelLookups'; let usage = req.session[name];
  if (!usage || now - usage.start > 60000) usage = { start: now, count: 0 };
  if (usage.count >= limit) throw Error('Please pause briefly before searching again.'); usage.count++; req.session[name] = usage;
}
async function handle(req, res) {
  res.set('Cache-Control','private, no-store'); if (req.user?.role !== 'admin' && req.customerTravelBrowsing!==true) return res.sendStatus(403);
  const kind = req.params.kind, env = environment(req.query.environment), query = typeof req.query.q === 'string' ? req.query.q.trim().slice(0,100) : '';
  try {
    bounded(req, kind === 'places' || kind === 'place');
    if (kind === 'place') {
      const id = String(req.query.id || ''); const detail = await resolvePlace(id,env,req.session.placeSearchSessionId || ''); return res.json({ place: detail });
    }
    if (kind !== 'airlines' && query.length < (kind === 'places' ? 3 : 2)) return res.json({ suggestions: [] });
    if (kind === 'places') {
      if (!req.session.placeSearchSessionId || req.query.fresh === '1') req.session.placeSearchSessionId = randomUUID();
      const result = await get(env,'places',{textQuery:query,language:'en',sessionId:req.session.placeSearchSessionId},1800000);
      const values = Array.isArray(result.data) ? result.data : result.data.places || [];
      return res.json({ sessionId:req.session.placeSearchSessionId, suggestions:values.slice(0,12).map(p=>({value:p.placeId,label:placeLabel(p),detail:(p.types||[]).includes('country')?'Country':(p.types||[]).includes('administrative_area_level_1')?'State / region':'Destination'})).filter(p=>p.value&&p.label) });
    }
    if (kind === 'airports') {
      const result = await get(env,'flights/airports',{q:query},3600000); const values=(Array.isArray(result.data)?result.data:[result.data]).flatMap(group=>group.airports||[]);
      const selected=require('./flightDestinationChoice').country(req.query.country);return res.json({ suggestions:values.filter(a=>/^[A-Z]{3}$/.test(a.iata||'')&&(!selected||require('./flightDestinationChoice').matchesCountry(a,selected.code))).slice(0,15).map(a=>({value:a.iata,label:[a.city,a.state,a.country].filter(Boolean).join(', ')+' · '+a.name+' ('+a.iata+')',detail:/all airports/i.test(a.name||'')?'City · all airports':'Airport serving '+(a.city||'this city'),city:a.city||'',country:a.country||''})) });
    }
    if (kind === 'airlines') {
      const context=req.session.flightAirlineOptions;
      const routeKey=[req.query.from,req.query.to,req.query.depart,req.query.returnDate||'',env].join('|');
      if(context?.key===routeKey&&Date.now()-context.at<20*60000){const q=query.toLowerCase();return res.json({scoped:true,suggestions:context.choices.filter(a=>a.label.toLowerCase().includes(q)||a.value.toLowerCase().includes(q)).slice(0,15)});}
      const result=await get(env,query.length>=2?'flights/airlines':'flights/airlines/iatas',query.length>=2?{q:query,limit:15,activeOnly:'true'}:{activeOnly:'true'},3600000);const values=(Array.isArray(result.data)?result.data:[result.data]).flatMap(group=>group.airlines||[]);
      return res.json({scoped:false,suggestions:values.filter(a=>a.iata).slice(0,15).map(a=>({value:a.iata,label:a.name+' ('+a.iata+')',detail:'Availability checked when you search'}))});
    }
    return res.sendStatus(404);
  } catch(err) { return res.status(503).json({error:err.message||'Search suggestions are unavailable.'}); }
}
module.exports={get,resolvePlace,geography,handle,environment};
