const { readFile } = require('node:fs/promises');
const { homedir } = require('node:os');
const { join } = require('node:path');

const destinations = new Map([
  ['pv', { name: 'Puerto Vallarta', country: 'MX', label: 'Puerto Vallarta, Mexico' }],
  ['bz', { name: 'Belize City', country: 'BZ', label: 'Belize City, Belize' }]
]);
const cache = new Map();
let pending;

async function request(key, endpoint, params) {
  const url = new URL('https://api.liteapi.travel/v3.0/data/' + endpoint);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: { 'X-API-Key': key, Accept: 'application/json' },
    signal: AbortSignal.timeout(5000),
    redirect: 'error'
  });
  if (!response.ok) throw new Error('Nuitée returned HTTP ' + response.status);
  return response.json();
}

function policyFor(item, details) {
  const descriptions = Array.isArray(details.policies)
    ? details.policies.filter(entry => /pet/i.test(entry?.name || entry?.policy_type || '') && typeof entry.description === 'string')
      .map(entry => entry.description.trim()).filter(Boolean)
    : [];
  const policy = [...new Set([details.pets_allowed, ...descriptions].filter(value => typeof value === 'string' && value.trim()))].join(' · ');
  const prohibited = descriptions.some(value => /^(no pets|pets not allowed)\.?$/i.test(value));
  const allowed = details.petsAllowed === true && !prohibited;
  const base = {
    name: details.name || item.name || 'Unnamed property',
    allowed,
    policy,
    dogs: prohibited && !allowed ? 'Pets prohibited in provider policy' : 'Confirm with the hotel',
    cats: prohibited && !allowed ? 'Pets prohibited in provider policy' : 'Confirm with the hotel',
    status: allowed ? 'Pets allowed or accepted on request' : prohibited ? 'Pets not allowed' : 'Pet policy unverified'
  };
  if (/^best western plus belize biltmore plaza$/i.test(item.name)) {
    return { ...base, allowed: true, status: allowed ? 'Pets allowed' : 'Hotel policy differs from Nuitée',
      dogs: 'Up to two in designated rooms', cats: 'Requires hotel approval before arrival',
      source: 'https://www.bestwestern.com/en-us/book/hotel/belize-city/best-western-plus-belize-biltmore-plaza/70302' };
  }
  if (/^the westin (resort & spa, puerto vallarta|playa vallarta)/i.test(item.name)) {
    return { ...base, dogs: 'Small dogs welcome, restrictions apply', cats: 'Hotel policy does not specify cats',
      source: 'https://www.marriott.com/en-us/hotels/pvrwa-the-westin-playa-vallarta-an-all-inclusive-resort/overview/' };
  }
  return base;
}

async function fetchHotels(destination) {
  const key = (await readFile(join(homedir(), '.petvoyage-nuitee-sandbox'), 'utf8')).trim();
  if (!/^sand(?:box)?[_-]/i.test(key)) throw new Error('Sandbox credentials are unavailable');
  const result = await request(key, 'hotels', { cityName: destination.name, countryCode: destination.country, limit: 12 });
  if (!Array.isArray(result.data)) throw new Error('Unexpected Nuitée response');
  const hotels = [];
  const items = result.data.filter(item => typeof item.id === 'string').slice(0, 12);
  for (let offset = 0; offset < items.length; offset += 3) {
    if (offset > 0) await new Promise(resolve => setTimeout(resolve, 1050));
    const batch = await Promise.all(items.slice(offset, offset + 3).map(async item => {
      try {
        const response = await request(key, 'hotel', { hotelId: item.id });
        return policyFor(item, response.data ?? response);
      } catch {
        return policyFor(item, {});
      }
    }));
    hotels.push(...batch);
  }
  return hotels;
}

async function search(city) {
  if (!destinations.has(city)) throw new Error('Unsupported test destination');
  const recent = cache.get(city);
  if (recent && Date.now() - recent.time < 180000) return recent.hotels;
  if (pending) {
    if (pending.city === city) return pending.result;
    throw new Error('Another hotel search is running. Try again shortly.');
  }
  const result = fetchHotels(destinations.get(city)).then(hotels => {
    cache.set(city, { time: Date.now(), hotels });
    return hotels;
  }).finally(() => { pending = undefined; });
  pending = { city, result };
  return result;
}

async function show(req, res) {
  const city = destinations.has(req.query.city) ? req.query.city : 'pv';
  const onlyPets = req.query.pets !== 'all';
  let hotels = null;
  let error = '';
  res.set('Cache-Control', 'private, no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow');
  if (req.query.search === '1') {
    try {
      const all = await search(city);
      hotels = onlyPets ? all.filter(hotel => hotel.allowed) : all;
    } catch (err) {
      console.error('Nuitée sandbox search:', err.message);
      error = 'Sandbox results are temporarily unavailable. Please try again shortly.';
    }
  }
  res.render('experience/hotelsSandbox', {
    title: 'Hotels sandbox | PetVoyage', robots: 'noindex, nofollow',
    destinations, city, onlyPets, hotels, error
  });
}

module.exports = { show, search };
