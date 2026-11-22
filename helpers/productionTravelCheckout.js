const { timingSafeEqual, randomUUID } = require('node:crypto');

const store = require('./travelCheckoutStore');

const provider = require('./travelProvider');

const countries = require('../data/nuitee-guest-countries.json');

const workspace = require('./bookingWorkspace');

const PUBLIC = 'https://www.petvoyage.ai';

const first = value => Array.isArray(value) ? value[0] : value;

const plain = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

const money = (value, currency) => new Intl.NumberFormat('en', { style: 'currency', currency }).format(value) + ' ' + String(currency).toUpperCase();

const json = value => JSON.stringify(value).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');

function same(a, b) { if (typeof a !== 'string' || typeof b !== 'string') return false; const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); }

function headers(res) { res.set('Cache-Control', 'private, no-store'); res.set('X-Robots-Tag', 'noindex, nofollow'); res.set('Referrer-Policy', 'same-origin'); }

function allowed(req, item) { const origin = req.get('origin'); return !!req.user && (req.user.role === 'admin' || req.customerTravelEnabled === true && item.environment === 'production') && req.get('sec-fetch-site') !== 'cross-site' && (!origin || origin === PUBLIC) && same(req.body?.csrf, item.csrf); }

function expired(item) { return item.expires < Date.now(); }

function validateEnvironment(item) { if (!['hotel', 'flight'].includes(item.kind) || !['sandbox', 'production'].includes(item.environment)) throw Error('Invalid checkout.'); }

async function keep(req, selection) { validateEnvironment(selection); return req.user?store.create(req, selection):require('./publicTravelSelection').create(selection); }

function countTypes(item) {

  const f = item.flightForm || {}; return [...Array(Number(f.adults) || 1).fill(0), ...Array(f.children ? f.children.split(',').length : 0).fill(1), ...Array(Number(f.infants) || 0).fill(2)];

}

function sampleTravelers(item) {

  const types = countTypes(item), adults = types.filter(t => t === 0).length;

  return types.map((type, index) => ({ passengerType: type, firstName: ['Elena', 'Marco', 'Sofia', 'Lucas', 'Clara', 'Mateo', 'Isabel', 'Daniel', 'Julia'][index % 9], lastName: 'Martinez',

    birthday: type === 0 ? '1990-06-15' : (Number(item.flightForm.depart.slice(0, 4)) - (type === 1 ? Number(item.flightForm.children.split(',')[index - adults]) : 1)) + item.flightForm.depart.slice(4),

    gender: index % 2 ? 'M' : 'F', nationality: 'US', documentType: 'passport', documentNumber: 'X12345' + (600 + index), documentExpiry: '2032-08-01', documentIssueCountry: 'US' }));

}

const dateValid = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

function name(value) { if (typeof value !== 'string' || !value.trim() || value.length > 60 || /[<>\d]/.test(value)) throw Error('Enter a valid traveler name.'); return value.trim(); }

function email(value) { if (typeof value !== 'string' || value.length > 200 || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value)) throw Error('Enter a valid email address.'); return value.trim(); }

function phone(value) { if (typeof value !== 'string' || !/^\+?[0-9 ()-]{6,25}$/.test(value)) throw Error('Enter a valid contact phone number.'); return value.trim(); }

function travelersFrom(item, body) {

  const types = countTypes(item), rows = Array.isArray(body.passengers) ? body.passengers : [];

  if (rows.length !== types.length) throw Error('Enter details for every passenger.');

  return rows.map((p, i) => {

    if (!p || typeof p !== 'object') throw Error('Check passenger details.');

    const row = { passengerType: types[i], firstName: name(p.firstName), lastName: name(p.lastName), documentType: 'passport' };

    if (!dateValid(p.birthday) || !dateValid(p.documentExpiry) || p.birthday >= item.flightForm.depart || p.documentExpiry <= (item.flightForm.returnDate || item.flightForm.depart)) throw Error('Check birth dates and passport expiry dates.');

    let age = Number(item.flightForm.depart.slice(0, 4)) - Number(p.birthday.slice(0, 4)); if (item.flightForm.depart.slice(5) < p.birthday.slice(5)) age--;

    if (types[i] === 0 && age < 12 || types[i] === 1 && (age < 2 || age > 11) || types[i] === 2 && age >= 2) throw Error('Passenger age must match the search.');

    if (!countries.some(c => c.code === p.nationality) || !countries.some(c => c.code === p.documentIssueCountry) || !['M', 'F'].includes(p.gender) || typeof p.documentNumber !== 'string' || !/^[A-Za-z0-9]{5,20}$/.test(p.documentNumber)) throw Error('Check nationality and passport details.');

    return { ...row, birthday: p.birthday, gender: p.gender, nationality: p.nationality, documentNumber: p.documentNumber, documentExpiry: p.documentExpiry, documentIssueCountry: p.documentIssueCountry };

  });

}

function contactFrom(item, body, travelers) {

  if (item.environment === 'sandbox') return { firstName: travelers[0].firstName, lastName: travelers[0].lastName, email: 'petvoyage-qa@example.invalid', phoneCountryCode: '1', phoneNumber: '2025550123' };

  const c = body.contact || {}; if (!/^\d{1,4}$/.test(c.phoneCountryCode || '')) throw Error('Choose the phone calling code.');

  return { firstName: name(c.firstName), lastName: name(c.lastName), email: email(c.email), phoneCountryCode: c.phoneCountryCode, phoneNumber: phone(c.phoneNumber).replace(/[ ()-]/g, '') };

}

function hotelGuestsFrom(item, body) {

  const test = item.environment === 'sandbox', holder = test ? { firstName: 'Elena', lastName: 'Martinez', email: 'petvoyage-qa@example.invalid', phone: '+12025550123' } :

    { firstName: name(body.holder?.firstName), lastName: name(body.holder?.lastName), email: email(body.holder?.email), phone: phone(body.holder?.phone) };

  const rooms = Number(item.hotelSettings.rooms), submitted = Array.isArray(body.guests)?body.guests.map(g=>({...g})):[];
  if(!test&&body.primaryGuestSameAsContact==='yes')submitted[0]={firstName:holder.firstName,lastName:holder.lastName};
  item.primaryGuestSameAsContact=body.primaryGuestSameAsContact==='yes';

  if (!test && (!Array.isArray(submitted) || submitted.length !== rooms)) throw Error('Enter a primary guest for each room.');

  const remarks = require('./hotelPetPolicy').requestText(item,body);
  item.petRequest=typeof body.petRequest==='string'?body.petRequest.trim().slice(0,300):'';
  require('./hotelPetPolicy').validatePets(item,body);

  const guests = Array.from({ length: rooms }, (_, i) => ({ occupancyNumber: i + 1, firstName: test ? 'Elena' : name(submitted[i]?.firstName),

    lastName: test ? 'Martinez' : name(submitted[i]?.lastName), email: holder.email, phone: holder.phone, ...(remarks ? { remarks: 'Pet request (not confirmed): ' + remarks } : {}) }));

  return { holder, guests };

}

function servicesFrom(data) {

  return (data.servicesAttachable?.groups || []).flatMap(group => (group.services || []).map(s => ({ ...s, category: group.category || s.category })))

    .filter(s => typeof s.serviceId === 'string' && ['seat', 'baggage', 'pet'].includes(s.category) && s.metadata?.seat?.available !== false && Number.isFinite(s.pricing?.display?.amount) && s.pricing.display.amount >= 0).slice(0, 1500);

}

async function verify(item) {

  if (item.kind !== 'flight') return null;

  const data = first(await provider.request('flight', item.environment, 'verify', { offerId: item.offerId })), journey = data?.journey;

  const price = journey?.pricing?.display;

  if (!price || !Number.isFinite(price.total) || price.currency !== item.currency) throw Error('The final fare could not be confirmed. Please search again.');

  item.verified = { amount: price.total, currency: price.currency, changed: price.total !== item.amount };

  // Any operating itinerary change requires a fresh search and policy match.

  if (item.flightSegments?.length && journey.segments?.length) {

    const route = rows => rows.map(s => [s.originCode || s.from, s.destinationCode || s.to, s.carrier?.operatingCode || s.code].join(':')).join('|');

    if (route(item.flightSegments) !== route(journey.segments)) throw Error('The operating itinerary changed. Search again to refresh its pet policies.');

  }

  return item.verified;

}

function applyPrebook(item, data) {

  if (typeof data.prebookId === 'string') item.prebookId = data.prebookId;

  if (typeof data.transactionId === 'string') item.transactionId = data.transactionId;

  if (typeof data.prebookId !== 'string' || typeof data.transactionId !== 'string' || typeof data.secretKey !== 'string' || !Number.isFinite(data.price) || data.currency !== item.currency) throw Error('The provider did not return a complete payment session. Payment is blocked.');

  item.prebookId = data.prebookId; item.transactionId = data.transactionId; item.secretKey = data.secretKey; item.paymentIntentId = data.secretKey.split('_secret_')[0];

  item.total = data.price; item.paymentVersion = (item.paymentVersion || 0) + 1; item.returnNonce = randomUUID(); item.expires = Date.now() + 25 * 60000;

  if (item.kind === 'flight') {

    item.services = servicesFrom(data); item.seatMapSeats=(data.servicesAttachable?.groups||[]).flatMap(g=>(g.services||[]).map(s=>({...s,category:g.category||s.category}))).filter(s=>s.category==='seat').slice(0,2000); const segments = data.booking?.journey?.segments || [];

    if (segments.length) item.segmentLabels = Object.fromEntries(segments.map(s => [s.segmentKey, s.originCode + ' → ' + s.destinationCode]));

  } else {

    item.quoteChanged = Boolean(data.cancellationChanged || data.boardChanged || data.priceDifferencePercent || data.price !== item.amount);

    item.hotelTerms = (data.roomTypes || []).flatMap(room => (room.rates || []).map(rate => ({ occupancyNumber: rate.occupancyNumber, name: plain(rate.name), meal: plain(rate.boardName),

      refundable: rate.cancellationPolicies?.refundableTag === 'RFN', cancellation: rate.cancellationPolicies?.cancelPolicyInfos || [], fees: rate.retailRate?.taxesAndFees || [] })));

    item.termsAndConditions = plain(typeof data.termsAndConditions === 'string' ? data.termsAndConditions : data.termsAndConditions?.description);
    item.hotelPetFeeSummary=require('./hotelPetFees').summary(item);

    const numbers = [...new Set(item.hotelTerms.map(room => Number(room.occupancyNumber)).filter(n => Number.isInteger(n) && n > 0))];

    if (numbers.length && numbers.length !== item.guests.length) throw Error('The provider room assignment changed. Payment is blocked.');

    if (numbers.length) item.guests = item.guests.map((guest, i) => ({ ...guest, occupancyNumber: numbers[i] }));

  }

}

function choicesFrom(item, body) {

  const choices = (Array.isArray(body.choice) ? body.choice : body.choice ? [body.choice] : []).filter(Boolean);

  if (choices.length > 100) throw Error('Too many add-ons selected.');

  const unique = new Set(), seats = new Set(), assignments = new Set(), selected = [], lines = [];

  for (const choice of choices) {

    if (typeof choice !== 'string' || !/^\d+:\d+$/.test(choice) || unique.has(choice)) throw Error('Check the selected add-ons.'); unique.add(choice);

    const [index, passengerIndex] = choice.split(':').map(Number), service = item.services?.[index];

    if (!service || service.metadata?.seat?.available===false || passengerIndex >= item.passengerCount || service.pricing.display.currency !== item.currency || service.passengerIndex !== undefined && service.passengerIndex !== passengerIndex || service.passengerType && service.passengerType!=='ALL' && service.passengerType!==['ADT','CHD','INF'][countTypes(item)[passengerIndex]]) throw Error('An add-on is no longer available for this passenger.');

    if (service.category === 'seat') { const assignment = passengerIndex + ':' + service.segmentKey; if (seats.has(assignment) || assignments.has(service.segmentKey+':'+require('./flightSeatMap').meta(service).number)) throw Error('Choose one seat per passenger and leg.'); seats.add(assignment); assignments.add(service.segmentKey+':'+require('./flightSeatMap').meta(service).number); }

    selected.push({ passengerIndex, serviceId: service.serviceId, quantity: 1 });

    lines.push({ name: plain(service.name), category: service.category, amount: service.pricing.display.amount, passengerIndex, segmentKey: service.segmentKey });

  }

  return { selected, lines };

}

function receiptFrom(item, value) {
  item.bookingReceivedAt ||= new Date().toISOString();

  const booking = value?.booking || value;
  require('./bookingCancellation').observe(item, booking);

  if (typeof booking?.bookingId !== 'string' || !booking.status) throw Error('The provider has not returned a booking result yet.');
  if(item.kind==='flight'&&/^(CONFIRMED|TICKETED|ISSUED)$/i.test(booking.status))item.ticketConfirmedAt ||= /^(CONFIRMED|TICKETED|ISSUED)$/i.test(item.receipt?.status||'')?item.bookingReceivedAt:new Date().toISOString();

  const segments = booking.journey?.segments;

  if (item.kind === 'flight' && Array.isArray(segments) && segments.length) {

    item.flightSegments = segments.map(s => ({ from: s.originCode, to: s.destinationCode, depart: s.departureTime, arrive: s.arrivalTime, direction: s.direction, code: s.carrier?.operatingCode || '', operator: s.carrier?.operatingName || 'Operating airline', logo: /^https:\/\//.test(s.carrier?.operatingLogo || '') ? s.carrier.operatingLogo : '', key: s.segmentKey }));

    const outward = segments.find(s => s.direction === 'OUTBOUND') || segments[0], inward = segments.find(s => s.direction === 'INBOUND');

    if (dateValid(String(outward.departureTime || '').slice(0,10))) item.flightForm.depart = outward.departureTime.slice(0,10);

    if (inward && dateValid(String(inward.departureTime || '').slice(0,10))) item.flightForm.returnDate = inward.departureTime.slice(0,10);

  }

  if (item.kind === 'hotel') {

    if (dateValid(booking.checkin)) item.hotelSettings.checkin = booking.checkin;

    if (dateValid(booking.checkout)) item.hotelSettings.checkout = booking.checkout;

  }

  const airlineReservations = (Array.isArray(booking.airlineLocators) ? booking.airlineLocators : []).filter(l => typeof l.airlineCode === 'string' && typeof l.airlinePnr === 'string' && l.airlinePnr.trim()).map(l => ({ airlineCode: l.airlineCode.slice(0,3).toUpperCase(), airlinePnr: l.airlinePnr.slice(0,40) }));

  return { airlineReservations, hotelConfirmationCode:item.kind==='hotel'&&typeof booking.hotelConfirmationCode==='string'?booking.hotelConfirmationCode.trim().slice(0,100):'', id: booking.bookingId, reference: booking.bookingRef || booking.hotelConfirmationCode || booking.order?.reference || '', status: String(booking.status),

    paymentStatus: String(booking.paymentStatus || 'not returned'), time: new Date().toISOString() };

}

async function reconcile(item) {
  if(item.rehearsalId)return !!item.receipt; // Never query a supplier about fictional test IDs.


  if (item.receipt?.id) { item.receipt = receiptFrom(item, first(await provider.request(item.kind, item.environment, 'bookings/' + encodeURIComponent(item.receipt.id), null, 'GET'))); return true; }

  if (item.kind === 'hotel' && item.clientReference) {

    const result = await provider.request('hotel', item.environment, 'bookings/?clientReference=' + encodeURIComponent(item.clientReference), null, 'GET');

    const rows = Array.isArray(result) ? result : result.bookings || [];

    const match = rows.find(row => row.clientReference === item.clientReference || row.prebookId === item.prebookId);

    if (match) { item.receipt = receiptFrom(item, match); return true; }

  }

  if (item.kind === 'flight' && item.prebookId) {

    const result = first(await provider.request('flight', item.environment, 'prebooks/' + encodeURIComponent(item.prebookId), null, 'GET'));

    if (result.booking?.bookingId) { item.receipt = receiptFrom(item, result.booking); return true; }

  }

  return false;

}

async function render(req, res, item, checkoutError = '') {

  headers(res); const test = item.environment === 'sandbox';
  if(item.kind==='hotel'&&!item.hotelPetPolicy){try{const response=await require('./travelLookups').get(item.environment,'hotel',{hotelId:item.hotelId},180000);item.hotelPetPolicy=require('./hotelPetPolicy').interpret(response.data||{});}catch{}}


  const enabled = await provider.enabled(item.kind, item.environment);
  if(item.conciergeRequest?.selected&&item.receipt)await require('./petFlightConcierge').sync(item).catch(()=>{});

  const returnUrl = PUBLIC + '/travel-checkout/' + item.id + '/payment-return?nonce=' + encodeURIComponent(item.returnNonce);

  const sample = item.kind === 'flight' ? item.travelers || (test ? sampleTravelers(item) : countTypes(item).map(type => ({ passengerType: type, firstName: '', lastName: '', birthday: '', gender: '', nationality: '', documentNumber: '', documentExpiry: '', documentIssueCountry: '' }))) : [];

  const airlineRecords=item.kind==='flight'?await require('../models/airline').find({airlineCode:{$in:[...new Set((item.flightSegments||[]).map(l=>require('./airlineFeeReferences').code(l.code)))]}}).lean():[];
  const petCostEstimate=await require('./checkoutPetFeeDisplay').build(item,await require('./scoutPetCosts').estimate(item,{records:airlineRecords}));
  const feeCatalog=petCostEstimate?.catalog||[];

  return res.render('experience/productionTravelCheckout', { airportLabel:require('./flightDestinationChoice').airportLabel,title: 'Checkout | PetVoyage', robots: 'noindex, nofollow', selection: item, test, enabled,

    petItineraryCheck:item.kind==='flight'?await require('./petItineraryCheck').check(item):null,
    petQuoteGuidance:require('./petQuoteGuidance').build(item,airlineRecords),
    isAdmin:req.user?.role==='admin', hotelFlightHandoff:require('./hotelFlightHandoff').build(item), hotelHandoff:require('./flightHotelHandoff').build(item),
    flightSearchReturnUrl:require('./flightSearchReturnUrl')(item),
    feeCatalog, petCostEstimate, airlineRequirements:airlineRecords.map(record=>require('./nuiteeFlightProduction').policyMatch(record,item.selectedPets?.length?[...new Set(item.selectedPets.map(p=>p.species))]:item.flightForm?.pet||'dog',(item.flightSegments||[]).find(l=>require('./airlineFeeReferences').code(l.code)===record.airlineCode)?.operator)).map(policy=>({...policy,feeReferences:feeCatalog.filter(c=>c.name===policy.name)})), routeRequirements: item.kind === 'flight' ? await require('./tripTimeline').rules({...item, receipt:item.receipt||{}}).catch(()=>[]) : [], savedPets:await require('./savedPets').list(item.owner), checkoutError, seatMapBuild:require('./flightSeatMap').build, tripChoices: await workspace.choices(item.owner).catch(() => ({groups:[],plans:[]})), countries, passengers: sample, money, expired: expired(item),

    hotelPetFeeSummary:item.kind==='hotel'?require('./hotelPetFees').summary(item):null,
    petShoppingCollections:require('./speciesShopping').collections(item),
    hotelStoreProducts:((item.stage==='review'&&item.selectedPets?.length)||/^(CONFIRMED|BOOKED|SUCCESS|COMPLETED)$/.test(item.receipt?.status||''))?await require('./speciesShopping').products(item):[],
    hotelDestinationRequirements:item.kind==='hotel'?await require('./hotelDestinationRequirements').build(item):null,
    paymentConfig: item.stage === 'payment' && !expired(item) && enabled ? json({ publicKey: test ? 'sandbox' : 'live', secretKey: item.secretKey,

      targetElement: '#pv-payment', returnUrl, options: { business: { name: test ? 'PetVoyage TEST' : 'PetVoyage' } }, appearance: { theme: 'flat' }, submitButton: { text: test ? 'Pay test amount' : 'Pay ' + money(item.total, item.currency) } }) : null,

    autoFinalize: req.path.endsWith('/payment-return') && same(req.query.nonce, item.returnNonce) && item.stage === 'payment' });

}

async function show(req, res, next) {

  headers(res);

  try {

    let item = await store.get(req.params.id, req.user._id);
    if(!item){const selected=await require('./publicTravelSelection').claim(req,req.params.id);if(selected)return res.redirect(303,'/travel-checkout/'+selected);return res.status(404).send('This checkout was not found or the offer expired. Please search again.');}
    if(req.user.role!=='admin'&&item.environment!=='production')return res.sendStatus(403);

    if(item.rehearsalId)return res.redirect(303,'/admin/travel-workflow-test?id='+encodeURIComponent(item.rehearsalId));
    item=await require('./bookingStatusSync').create().refresh(item);
    if(item.tripId)await workspace.sync(item.owner).catch(()=>{});
    await store.touch(item.id, item.owner);

    let message = '';

    if (item.stage === 'review' && item.kind === 'flight' && !expired(item)) { try { await verify(item); } catch (err) { message = err.message; } }

    return render(req, res, item, message);

  } catch (err) { next(err); }

}

async function list(req, res, next) { try { headers(res); const checkouts=await require('./bookingStatusSync').create().batch(await store.list(req.user._id)); await workspace.sync(req.user._id).catch(()=>{}); return res.render('experience/travelBookings', { title: 'Your bookings | PetVoyage', robots: 'noindex, nofollow', isAdmin:req.user?.role==='admin', checkouts:checkouts.filter(i=>req.user.role==='admin'||i.environment==='production'), money }); } catch (err) { next(err); } }

async function mutate(req, res, next) {

  headers(res); let item;

  try {

    const saved = await store.get(req.params.id, req.user._id); if (!saved) return res.sendStatus(404);

    if (!allowed(req, saved)) return res.sendStatus(403);

    if(saved.rehearsalId)return res.redirect(303,'/admin/travel-workflow-test?id='+encodeURIComponent(saved.rehearsalId));
    validateEnvironment(saved);
    if(req.user.role!=='admin'&&!['refresh','organize','complete','back'].includes(req.params.action)&&!await require('./customerTravelAccess').enabled(saved.kind))return res.status(503).send('New booking payments are temporarily unavailable. You can still view and refresh existing bookings.');

    if (!['refresh','organize'].includes(req.params.action) && !await provider.enabled(saved.kind, saved.environment)) return res.status(403).send('This booking environment is not enabled.');

    item = await store.claim(saved.id, saved.owner); if (!item) return res.status(409).send('This checkout is already processing. Return to your saved checkout shortly.');

    const action = req.params.action;

    if(action==='back'){
      await require('./checkoutSteps').back(item,req.body.step,provider);
      await store.save(item,true);return res.redirect(303,'/travel-checkout/'+item.id+'#checkout-active-step');
    }else if(action==='pet-concierge'){
      if(req.body.concierge==='yes'&&(await require('./petItineraryCheck').check(item)).status==='restricted')throw Error('Your selected pet travel method conflicts with a published connection rule. Change the itinerary or travel method before requesting setup.');
      require('./petFlightConcierge').choose(item,req.body.concierge==='yes');
      await store.save(item,true);return res.redirect(303,'/travel-checkout/'+item.id+'#pet-concierge');
    }else if(action==='pet-fee-research'){
      if(item.kind!=='flight'||!['review','extras','payment-review'].includes(item.stage)||item.receipt)throw Error('Check pet fees before passenger payment.');
      if(['cabin','hold','cargo'].includes(req.body.petTravelMode))item.petTravelMode=req.body.petTravelMode;
      await require('./scoutPetFeeResearch').research(item);
      await store.save(item,true);return res.redirect(303,'/travel-checkout/'+item.id+'#pet-ticket');
    }else if(action==='pet-travel'){
      if(item.kind!=='flight'||!['review','extras','payment-review'].includes(item.stage)||item.receipt)throw Error('Pet travel preferences can be updated before payment.');
      if(!['cabin','hold','cargo'].includes(req.body.petTravelMode))throw Error('Choose cabin, checked hold or dedicated cargo.');
      if(item.petTravelMode!==req.body.petTravelMode)delete item.petFeeResearch;
      item.petTravelMode=req.body.petTravelMode;await store.save(item,true);
      return res.redirect(303,'/travel-checkout/'+item.id+'#pet-ticket');
    }else if(action==='pets'){
      if(item.stage!=='review'||item.receipt)throw Error('Choose saved pets before checkout starts.');
      const ids=[].concat(req.body.petIds||[]).map(String),available=await require('./savedPets').list(item.owner);
      if(ids.length>10||ids.some(id=>!available.some(p=>p._id===id)))throw Error('Choose pets from your own profile.');
      require('./savedPets').select(item,available.filter(p=>ids.includes(p._id)));
      await store.save(item,true);return res.redirect(303,'/travel-checkout/'+item.id+'#pets-trip');
    }else if(action==='reprice'){
      if(item.kind!=='hotel'||item.stage!=='review')throw Error('Return to hotel guest details.');
      return res.redirect(303,'/travel-checkout/'+item.id+'#guest-details');
    } else if (action === 'organize') {
      if (!item.receipt) throw Error('Trip organization is available after booking.');

      if (item.receipt) { try { await reconcile(item); } catch {} }

      await workspace.link(item, req.body.tripChoice, req.body.tripTitle);

      await store.save(item, true);

      try { await workspace.sync(item.owner); } catch { return render(req,res,item,'Trip linked. Task sync is pending; open My To-Do again to retry without making another payment.'); }

      return res.redirect(303, '/travel-checkout/' + item.id + '#trip-workspace');

    } else if (action === 'start') {

      if (item.stage !== 'review') return res.redirect(303, '/travel-checkout/' + item.id);

      if (expired(item)) throw Error('This search quote expired. Start a fresh search.');
      await require('./flightAccountCheckpoint').pets(item);
      const previousDetails=require('./checkoutSteps').details(item);

      if(item.kind==='hotel'&&!item.hotelPetPolicy){try{const response=await require('./travelLookups').get(item.environment,'hotel',{hotelId:item.hotelId},180000);item.hotelPetPolicy=require('./hotelPetPolicy').interpret(response.data||{});}catch{throw Error('The hotel pet policy could not be checked. Try again before continuing.');}}
      if (req.body.detailsAccepted !== 'yes') throw Error('Confirm the traveler details before continuing.');

      if (item.kind === 'flight') {

        const travelers = travelersFrom(item, req.body), contact = contactFrom(item, req.body, travelers);

        const verified = await verify(item); if (Number(req.body.acceptedAmount) !== verified.amount) throw Error('The fare changed. Review and accept the updated amount.');

        item.travelers = travelers; item.contact = contact; item.passengerCount = travelers.length;

      } else {
        Object.assign(item,hotelGuestsFrom(item,req.body));
        if(item.environment!=='sandbox'){
          const hotelRateMarket=item.guestNationality||item.hotelSettings.nationality||item.hotelSettings.exampleMarket;
          item.hotelRateMarket=hotelRateMarket;
          let quote;try{quote=await require('./hotelCheckoutQuote').prepare(item,hotelRateMarket);}catch(error){await store.save(item,true);return render(req,res,item,error.message);}
          if(quote.changed||Number(req.body.acceptedAmount)!==item.total){await store.save(item,true);return render(req,res,item,'The latest room total has changed. Review the updated amount before continuing. No payment has started.');}
        }
      }

      if(item.prebookId&&previousDetails===require('./checkoutSteps').details(item)){item.stage='extras';await store.save(item,true);return res.redirect(303,'/travel-checkout/'+item.id+'#checkout-active-step');}
      item.clientReference = item.clientReference || 'PV-' + item.id; item.stage = 'preparing'; await store.save(item);

      const body = item.kind === 'flight' ? { offerId: item.offerId, usePaymentSdk: true, contact: item.contact, passengers: item.travelers, sessionId: item.id } : { offerId: item.offerId, usePaymentSdk: true };

      if(item.kind==='hotel'){
        const prebook=await require('./hotelPrebookRecovery').run(item);
        if(prebook.review){await store.save(item,true);return render(req,res,item,prebook.message);}
        applyPrebook(item,first(prebook.data));
      }else applyPrebook(item, first(await provider.request(item.kind,item.environment,'prebooks',body)));

      item.selected=[];item.selectedLines=[];
      item.stage = 'extras'; await store.save(item, true);

    } else if (action === 'extras') {

      if (item.stage !== 'extras') throw Error('Return to your saved checkout before changing add-ons.');

      if (expired(item)) throw Error('This checkout quote expired. Do not pay this old quote.');

      if (req.body.quoteAccepted !== 'yes' || Number(req.body.acceptedAmount) !== item.total) throw Error('Review and accept the current price and terms.');

      if (req.body.petAcknowledged !== 'yes') throw Error('Review the pet acceptance and fee information before payment.');

      if (item.kind === 'flight') {

        const { selected, lines } = choicesFrom(item, req.body);
        const seatDecisions=require('./flightSeatReview').validate(item,selected,req.body.seatSkip);

        const petLines = lines.filter(line => line.category === 'pet');

        if (item.environment === 'production' && petLines.length) throw Error('Production pet-ticket support has not been confirmed by Nuitée. Do not pay for an unverified pet service.');

        if (!petLines.length && !item.conciergeRequest?.selected && req.body.passengerOnly !== 'yes') throw Error('No pet service is selected. Explicitly choose passenger-flight payment only, or stop and confirm pet space with the airline.');

        item.stage = 'updating'; await store.save(item);

        applyPrebook(item, first(await provider.request('flight', item.environment, 'prebooks/' + encodeURIComponent(item.prebookId) + '/services', { selectedServices: selected })));

        item.selected = selected; item.selectedLines = lines; item.seatDecisions = seatDecisions;

      }

      // The provider may change the price after service attachment. Obtain fresh consent to its returned total.

      item.stage = 'payment-review'; await store.save(item, true);

    } else if (action === 'pay') {

      if (item.stage !== 'payment-review' || expired(item)) throw Error('Refresh the final quote before payment.');

      if (req.body.finalAccepted !== 'yes' || Number(req.body.acceptedAmount) !== item.total || Number(req.body.paymentVersion) !== item.paymentVersion) throw Error('Review and accept the final provider total and cancellation terms.');

      await require('./flightAccountCheckpoint').pets(item);
      await provider.verifyPayment(item); // Validate intent amount, currency and environment before showing card entry.

      item.acceptedTotal = item.total; item.acceptedCurrency = item.currency; item.stage = 'payment'; await store.save(item, true);

    } else if (action === 'complete') {

      if (item.receipt) return res.redirect(303, '/travel-checkout/' + item.id);

      if (item.stage !== 'payment') throw Error('Return to the saved payment step. If confirmation is pending, refresh its status first.');

      if (Number(req.body.paymentVersion) !== item.paymentVersion) throw Error('The payment session changed. Refresh checkout before continuing.');

      const payment = await provider.verifyPayment(item); item.paymentStatus = payment.status;

      if (!payment.ready) { await store.save(item, true); return render(req, res, item, 'Payment is not yet authorized. Complete the secure payment form first.'); }

      if (item.acceptedTotal !== item.total || item.acceptedCurrency !== item.currency) throw Error('The accepted total no longer matches this checkout.');

      item.stage = 'finalizing'; await store.save(item);

      const body = item.kind === 'flight' ? { prebookId: item.prebookId, payment: { method: 'TRANSACTION_ID', transactionId: item.transactionId } } :

        { prebookId: item.prebookId, holder: item.holder, guests: item.guests, clientReference: item.clientReference, payment: { method: 'TRANSACTION_ID', transactionId: item.transactionId } };

      item.receipt = receiptFrom(item, first(await provider.request(item.kind, item.environment, item.kind === 'flight' ? 'bookings' : 'rates/book', body)));

      item.stage = 'booked'; if(!item.tripId){try{await workspace.link(item,'new',item.kind==='flight'?item.name+' · '+item.flightForm.depart:item.name+' · '+item.hotelSettings.checkin);}catch{console.error('Booking confirmed; trip linking needs retry.');}} await store.save(item); await store.recordBooking(item); await require('./petFlightConcierge').sync(item).catch(()=>{}); await store.save(item, true);

    } else if (action === 'refresh') {

      if (await reconcile(item)) { item.stage = 'booked'; if(!item.tripId){try{await workspace.link(item,'new',item.kind==='flight'?item.name+' · '+item.flightForm.depart:item.name+' · '+item.hotelSettings.checkin);}catch{console.error('Booking confirmed; trip linking needs retry.');}} await store.save(item); await store.recordBooking(item); await require('./petFlightConcierge').sync(item).catch(()=>{}); }

      await store.save(item, true);

    } else return res.sendStatus(404);

    if (item.tripId) { try { await workspace.sync(item.owner); } catch { console.error('Booking task sync needs retry.'); } }

    return res.redirect(303, '/travel-checkout/' + item.id);

  } catch (err) {

    if (!item) return next(err);

    if (item.stage === 'finalizing') {

      item.stage = item.kind === 'flight' && err.status !== 409 ? 'payment' : 'needs-review';

      if (item.kind === 'hotel' && err.code === 2014) item.stage = 'payment';

    } else if (['preparing', 'updating'].includes(item.stage)) {

      const definite = err.status >= 400 && err.status < 500 && ![408, 409].includes(err.status);

      item.stage = definite ? item.stage === 'preparing' && !item.prebookId ? 'review' : 'extras' : 'needs-review';

    }

    try { await store.save(item, true); return render(req, res, item, err.message); }

    catch { return res.status(503).send('Your checkout could not be updated safely. Do not submit another payment. Return to Your bookings to review it.'); }

  } finally { if (item?._lease) await store.release(item).catch(() => {}); }

}

module.exports = { keep, show, mutate, list, verify, travelersFrom, hotelGuestsFrom, choicesFrom, applyPrebook, receiptFrom, reconcile };

