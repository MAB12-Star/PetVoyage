const guestCountries = require('../data/nuitee-guest-countries.json');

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

  const interpretation=require('./hotelPetPolicy').interpret(details);
  const {allowed,conflict,policy}=interpretation;
  const facilities=[...new Set([...(details.hotelFacilities||[]),...(details.facilities||[]).map(v=>v.name)].filter(v=>typeof v==='string'))];
  const base = {

    id: item.id,

    name: details.name || item.name || 'Unnamed property',

    image: /^https:\/\//.test(details.main_photo || item.main_photo || '') ? (details.main_photo || item.main_photo) : '',

    description:String(details.hotelDescription||'').replace(/<[^>]*>/g,' ').slice(0,3000),location:details.location||{latitude:item.latitude,longitude:item.longitude},reviewCount:Number(details.reviewCount||item.reviewCount)||0,rooms:details.rooms||[],

    images: (details.hotelImages || []).filter(image => /^https:\/\//.test(image.url || '')).slice(0, 6),

    amenities: facilities,

    stars: Number(details.starRating) || null,

    rating: Number(details.rating || item.rating) || null,

    address: details.address || item.address || '',

    phone: typeof details.phone==='string'?details.phone:typeof details.telephone==='string'?details.telephone:'',
    website: typeof details.website==='string'&&/^https:\/\//i.test(details.website)?details.website:'',
    type: details.hotelType || '',

    conflict,

    allowed,

    policy,

    ...interpretation

  };

  if (/^best western plus belize biltmore plaza$/i.test(item.name)) {

    return { ...base, allowed: true, conflict:false, explanation:'The hotel publishes a pet policy that takes precedence over inconsistent provider fields. Check the listed species and room limits.', status: allowed ? 'Pets allowed' : 'Hotel policy differs from Nuitée',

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

  const key = (await readFile(join(homedir(), '.petvoyage-nuitee-production'), 'utf8')).trim();

  if (!/^prod[_-]/i.test(key)) throw new Error('Production credentials are unavailable');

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





function settingsFrom(query) {

  const number = (value, min, max, fallback) => {

    const parsed = Number(value);

    return Number.isInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;

  };

  return {

    environment: query.environment === 'sandbox' ? 'sandbox' : 'production',

    checkin: typeof query.checkin === 'string' ? query.checkin : '',

    checkout: typeof query.checkout === 'string' ? query.checkout : '',

    nationality: typeof query.nationality === 'string' ? query.nationality.toUpperCase() : '',

    examplePricing: typeof query.nationality!=='string'||!query.nationality,exampleMarket:guestCountries.some(c=>c.code===query.exampleMarket)?query.exampleMarket:({CAD:'CA',EUR:'FR',GBP:'GB',MXN:'MX'}[query.currency]||'US'),

    adults: number(query.adults, 1, 6, 2),

    rooms: number(query.rooms, 1, 3, 1),

    children: typeof query.children === 'string' ? query.children.slice(0, 35) : '',

    currency: ['USD','CAD','EUR','GBP','MXN'].includes(query.currency) ? query.currency : 'USD',

    rating: ['7','8','9'].includes(query.rating) ? query.rating : '',

    stars: ['3','4','5'].includes(query.stars) ? query.stars : '',

    refundable: query.refundable === '1',

    breakfast: query.breakfast === '1',

    amenities: (Array.isArray(query.amenity) ? query.amenity : query.amenity ? [query.amenity] : [])

      .filter(value => typeof value === 'string').slice(0, 100),

    name: typeof query.name === 'string' ? query.name.slice(0, 100) : '',

    type: typeof query.type === 'string' ? query.type : '',

    minTotal: Number(query.minTotal)>0 && Number(query.minTotal)<=1000000?Number(query.minTotal):'',
    maxTotal: Number(query.maxTotal) > 0 && Number(query.maxTotal) <= 1000000 ? Number(query.maxTotal) : '',

    sort: ['price','rating','name'].includes(query.sort) ? query.sort : 'name'

  };

}



function validate(settings, requireNationality = true) {

  const dateValid = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

  if (!dateValid(settings.checkin) || !dateValid(settings.checkout) ||

      settings.checkout <= settings.checkin || settings.checkin < new Date().toISOString().slice(0,10)) {

    throw Error('Choose valid future check-in and check-out dates.');

  }

  if ((requireNationality || settings.nationality) && !guestCountries.some(country => country.code === settings.nationality)) throw Error('Choose a guest nationality to request bookable room prices.');

  const ages = settings.children.trim() ? settings.children.split(',').map(value => value.trim()) : [];

  if (ages.length > 4 || ages.some(value => !/^\d{1,2}$/.test(value) || Number(value) > 17)) {

    throw Error('Enter up to four child ages from 0 to 17, separated by commas.');

  }

  return ages.map(Number);

}



async function ratesFor(hotels, settings) {

  const children = validate({...settings,nationality:settings.nationality||settings.exampleMarket});

  if (!hotels.length) return new Map();

  const key = (await readFile(join(homedir(), '.petvoyage-nuitee-' + settings.environment), 'utf8')).trim();

  if (!(settings.environment === 'production' ? /^prod[_-]/i : /^sand(?:box)?[_-]/i).test(key)) throw Error('The selected inventory environment is unavailable.');

  const response = await fetch('https://api.liteapi.travel/v3.0/hotels/rates', {

    method:'POST', redirect:'error', signal:AbortSignal.timeout(18000),

    headers:{'X-API-Key':key,Accept:'application/json','Content-Type':'application/json'},

    body:JSON.stringify({

      hotelIds:hotels.map(hotel=>hotel.id), checkin:settings.checkin, checkout:settings.checkout,

      currency:settings.currency, guestNationality:settings.nationality||settings.exampleMarket,

      occupancies:Array.from({length:settings.rooms},()=>({adults:settings.adults, ...(children.length?{children}: {})})),

      roomMapping:true,maxRatesPerHotel:10

    })

  });

  if (!response.ok) throw Error('Live room rates could not be retrieved. Try again shortly.');

  const payload = await response.json();

  if (settings.environment === 'production' && payload.sandbox === true) throw Error('Nuitée returned sandbox inventory for a production request.');

  if (!Array.isArray(payload.data)) {const error=Error('Room availability could not be checked. Try again or change dates.');error.code=payload.error?.code||'NO_RATE_DATA';throw error;}

  return new Map(payload.data.map(hotel=>[hotel.hotelId,(hotel.roomTypes||[]).flatMap(room=>{

    const rates=room.rates || [];

    if (rates.length !== settings.rooms) return [];

    const totals=rates.map(rate=>rate.retailRate?.total?.find(total=>total.currency===settings.currency)?.amount);

    if(totals.some(total=>!Number.isFinite(total))) return [];

    const refundable=rates.every(rate=>rate.cancellationPolicies?.refundableTag==='RFN');

    const breakfast=rates.every(rate=>/breakfast|all inclusive|full board|half board/i.test(rate.boardName||''));

    if(settings.refundable&&!refundable || settings.breakfast&&!breakfast)return [];

    const total=totals.reduce((sum,value)=>sum+value,0);

    if(settings.minTotal&&total<settings.minTotal||settings.maxTotal&&total>settings.maxTotal)return [];

    return [{mappedRoomId:rates.every(r=>r.mappedRoomId===rates[0].mappedRoomId)?rates[0].mappedRoomId:undefined,offerId:room.offerId,total,refundable,breakfast,room:rates.map(rate=>rate.name).join(' + '),meal:rates.map(rate=>rate.boardName).join(' + ')}];

  }).sort((a,b)=>a.total-b.total)]));

}



async function show(req, res) {

  const city = destinations.has(req.query.city) ? req.query.city : '';

  const placeId=typeof req.query.placeId==='string'?req.query.placeId:'';

  let destinationLabel=city?destinations.get(city).label:(typeof req.query.destination==='string'?req.query.destination.slice(0,220):''),scopeLabel='';

  const petFilter=['allowed','review','all'].includes(req.query.pets)?req.query.pets:'allowed';
  const onlyPets=petFilter==='allowed';

  const settings=settingsFrom(req.query); if(req.user?.role!=='admin')settings.environment='production';

  let hotels = null, all=[], error='',uncertainPetCount=0;

  res.set('Cache-Control','private, no-store');

  const landingSeo=require('./publicTravelSeo').build(req,'hotel');res.set('X-Robots-Tag',landingSeo.robots);

  if(req.query.search==='1'&&!require('./customerTravelAccess').searchBudget(req))return res.status(429).send('Please wait a few minutes before searching again.');
  if(req.query.search==='1') {

    try {

      validate(settings, false);

      if(placeId){

        const lookup=require('./travelLookups');const place=await lookup.resolvePlace(placeId,settings.environment,req.session.placeSearchSessionId);const scope=lookup.geography(place);destinationLabel=place.label;scopeLabel=scope.label;

        const inventory=await lookup.get(settings.environment,'hotels',{...scope.params,limit:24},180000);

        const items=Array.isArray(inventory.data)?inventory.data:[];all=[];

        for(const item of items.slice(0,24)){try{const detail=await lookup.get(settings.environment,'hotel',{hotelId:item.id},180000);all.push(policyFor(item,detail.data||{}));}catch{all.push(policyFor(item,{}));}}

      }else if(city){all=await search(city);scopeLabel='Hotels in '+destinationLabel;}

      else throw Error('Choose a destination from the suggestions.');

      settings.destination=destinationLabel;settings.placeId=placeId;



      uncertainPetCount=all.filter(h=>h.conflict).length;
      hotels=all.filter(hotel=>(petFilter==='all'||hotel.allowed||petFilter==='review'&&hotel.conflict) &&

        (!settings.rating || hotel.rating>=Number(settings.rating)) &&

        (!settings.stars || hotel.stars>=Number(settings.stars)) &&

        (!settings.type || hotel.type===settings.type) &&

        (!settings.name || hotel.name.toLowerCase().includes(settings.name.toLowerCase())) &&

        settings.amenities.every(amenity=>hotel.amenities.includes(amenity)));

      let rates=new Map();try{rates=await ratesFor(hotels,settings);}catch{error='We could not verify room availability for these dates and guests. Try again or choose different dates. Unavailable offers are not shown.';}
      hotels=hotels.filter(hotel=>(rates.get(hotel.id)||[]).length>0);

      hotels=await Promise.all(hotels.map(async hotel=>{

 const roomOptions=await Promise.all((rates.get(hotel.id)||[]).slice(0,10).map(async rate=>({...rate,selectionId:rate.offerId?await require('./productionTravelCheckout').keep(req,{

 kind:'hotel',environment:settings.environment,hotelSearchUrl:'/hotels?'+new URLSearchParams({search:'1',city,placeId,destination:destinationLabel,checkin:settings.checkin,checkout:settings.checkout,environment:settings.environment,currency:settings.currency,rooms:String(settings.rooms),adults:String(settings.adults),children:settings.children,pets:petFilter,...(settings.nationality?{nationality:settings.nationality}:{})}).toString(),hotelPetPolicy:{status:hotel.status,allowed:hotel.allowed,conflict:hotel.conflict,prohibited:hotel.prohibited,explanation:hotel.explanation,evidence:hotel.evidence,policy:hotel.policy,source:hotel.source,petLimits:hotel.petLimits,petFee:hotel.petFee},quoteIsExample:settings.examplePricing,hotelRateMatch:{room:rate.room,meal:rate.meal,refundable:rate.refundable,mappedRoomId:rate.mappedRoomId},hotelId:hotel.id,hotelSettings:settings,offerId:rate.offerId,amount:rate.total,total:rate.total,currency:settings.currency,name:hotel.name,image:hotel.image,

 lines:[settings.checkin+' to '+settings.checkout,settings.rooms+' room(s), '+settings.adults+' adult(s) per room',rate.room,rate.meal,rate.refundable?'Refundable rate; confirm cancellation deadline before payment':'Review cancellation conditions before payment'],

 petLines:[hotel.status,'Dogs: '+hotel.dogs,'Cats: '+hotel.cats,hotel.policy||'Detailed policy unavailable']

 }):''})));

 return {...hotel,rate:roomOptions[0],roomOptions:roomOptions.map(rate=>{const mapped=(hotel.rooms||[]).find(r=>String(r.id??r.roomId)===String(rate.mappedRoomId));return {...rate,image:mapped?.photos?.[0]?.url||mapped?.roomPhotos?.[0]?.url||'',roomDescription:mapped?.description||''};})};

}));

      if((settings.refundable||settings.breakfast||settings.minTotal||settings.maxTotal))hotels=hotels.filter(hotel=>hotel.rate);

      hotels.sort((a,b)=>settings.sort==='price'?(a.rate?.total??Infinity)-(b.rate?.total??Infinity):

        settings.sort==='rating'?(b.rating||0)-(a.rating||0):a.name.localeCompare(b.name));

    } catch(err) {error=err.message;hotels=null;}

  }

  const amenities=[...new Set([...settings.amenities,...all.flatMap(hotel=>hotel.amenities || [])])].sort();

  const types=[...new Set([settings.type,...all.map(hotel=>hotel.type)].filter(Boolean))].sort();

  res.render('experience/productionHotels',{ isAdmin:req.user?.role==='admin',...landingSeo,

    hotelMap:require('./hotelMapData'),destinations,city,placeId,destinationLabel,scopeLabel,onlyPets,petFilter,uncertainPetCount,hotels,hotelSearchError:error,hotelSettings:settings,amenities,types,guestCountries });

}



module.exports={show,search,settingsFrom,validate,ratesFor,policyFor};

