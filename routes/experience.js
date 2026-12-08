const express = require('express');
const router = express.Router();
const Country = require('../models/countryPetRegulationList');
const Story = require('../models/story');
const User = require('../models/User');
const Airline = require('../models/airline');
const { randomUUID } = require('node:crypto');
const journey = require('../helpers/journeyPlanner');
const discoverTransport = require('../helpers/transportDiscovery');
const departureDetails = require('../helpers/departureDetails');
let aiDay = '', aiCount = 0, inFlight = 0, researchInFlight=false;
async function airlines() { return Airline.find(require('../helpers/airlineIdentity').visibleFilter, 'name airlineCode slug').sort({name:1}).lean(); }

function allowedPlannerRequest(req) {
  if(req.get('sec-fetch-site')==='cross-site') return false;
  const origin=req.get('origin');
  if(!origin) return true;
  // TLS terminates at nginx. The app's internal protocol is not the browser origin.
  // Use a configured public address, never arbitrary forwarded headers or Host input.
  try { return origin===new URL(process.env.PUBLIC_BASE_URL || 'https://www.petvoyage.ai').origin; }
  catch { return false; }
}
router.get('/admin/travel-workflow-test', require('../middleware').ensureAdmin, require('../helpers/sandboxTravelWorkflow').show);
router.post('/admin/travel-workflow-test', require('../middleware').ensureAdmin, require('../helpers/sandboxTravelWorkflow').mutate);

const cancellationManagement = require('../helpers/bookingCancellation').create();
router.get('/travel-checkout/:id/cancellation', require('../helpers/flightAccountCheckpoint').account, require('../helpers/customerTravelAccess').account, cancellationManagement.handle);
router.post('/travel-checkout/:id/cancellation', require('../helpers/flightAccountCheckpoint').account, require('../helpers/customerTravelAccess').account, cancellationManagement.handle);
const bookingSupport = require('../helpers/bookingSupport').create();
router.get('/travel-checkout/:id/help', require('../helpers/flightAccountCheckpoint').account, require('../helpers/customerTravelAccess').account, bookingSupport.handle);
router.post('/travel-checkout/:id/help', require('../helpers/flightAccountCheckpoint').account, require('../helpers/customerTravelAccess').account, bookingSupport.handle);
router.get('/travel-checkout/:id', require('../helpers/flightAccountCheckpoint').account, require('../helpers/customerTravelAccess').account, require('../helpers/productionTravelCheckout').show);
router.get('/travel-checkout/:id/payment-return', require('../helpers/flightAccountCheckpoint').account, require('../helpers/customerTravelAccess').account, require('../helpers/productionTravelCheckout').show);
router.post('/travel-checkout/:id/:action', require('../helpers/flightAccountCheckpoint').account, require('../helpers/customerTravelAccess').account, require('../helpers/productionTravelCheckout').mutate);
router.get('/admin/pet-flight-requests', require('../middleware').ensureAdmin, require('../helpers/petFlightConcierge').admin);
router.post('/admin/pet-flight-requests/:id', require('../middleware').ensureAdmin, require('../helpers/petFlightConcierge').createUpdate());
router.get('/admin/trip-notifications',require('../middleware').ensureAdmin,require('../helpers/tripEmail').admin);router.get('/my-bookings', require('../helpers/customerTravelAccess').account, require('../helpers/productionTravelCheckout').list);
router.get('/admin/travel-checkout/:id', require('../middleware').ensureAdmin, require('../helpers/adminTravelCheckout').show);
router.get('/travel-search/:kind', require('../helpers/customerTravelAccess').browse, require('../helpers/travelLookups').handle);
router.get('/hotel-reviews/:id', require('../helpers/customerTravelAccess').browse, require('../helpers/hotelReviews'));
router.get('/plan/hotel-discovery',require('../middleware').ensureAdmin,require('../helpers/scoutHotelDiscovery').handle);
router.get('/plan/offers/:kind',require('../middleware').ensureAdmin,require('../helpers/scoutBookingOffers').handle);
router.get('/hotels', require('../helpers/customerTravelAccess').browse, require('../helpers/nuiteeHotelProduction').show);

router.get('/plan/hotels', (req, res) => {
  const destination = typeof req.query.destination === 'string' ? req.query.destination.trim() : '';
  if (!destination || destination.length > 160) return res.status(400).send('Enter a city or country to search for hotels.');
  const search = new URL('https://www.expedia.com/Hotel-Search');
  search.searchParams.set('destination', destination);
  if (req.query.pets === 'allowed') search.searchParams.set('amenities', 'PETS');

  const affiliate = new URL('https://tp.media/r?campaign_id=594&marker=582248&p=8645&trs=361070');
  affiliate.searchParams.set('sub_id', 'scout_hotels');
  affiliate.searchParams.set('u', search.href);

  res.set('Cache-Control', 'no-store');
  if (req.method === 'GET' && require('../helpers/visitAnalytics').shouldTrack(req) && !/prefetch|preview/i.test(req.get('Sec-Purpose') || req.get('Purpose') || '')) {
    const day = new Date().toISOString().slice(0, 10);
    Story.db.collection('mexico_video_click_totals').updateOne(
      { _id: day + ':scout:hotels' },
      { $inc: { clicks: 1 }, $setOnInsert: { day, source: 'scout', action: 'hotels' } },
      { upsert: true }
    ).catch(error => console.error('Scout hotel click counter:', error.name));
  }
  return res.redirect(302, affiliate.href);
});

const slug = value => String(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
async function countries() { return Country.find({}, 'destinationCountry regulationsByPetType').sort({ destinationCountry: 1 }).lean(); }
function planFrom(input, rows) {
  const origin = rows.find(c => c.destinationCountry === input.origin);
  const destination = rows.find(c => c.destinationCountry === input.destination);
  const language = ['es','fr'].includes(input.language) ? input.language : '';
  const petType = String(input.pet || input.petType || '');
  const checkedDeparture = departureDetails.check(input);
  if(checkedDeparture.error) return null;
  const {departureDate}=checkedDeparture.fields;
  if (!origin || !destination || !['dog','cat','ferret','dog-and-cat','bird','other'].includes(petType) || (departureDate && !/^\d{4}-\d{2}-\d{2}$/.test(departureDate))) return null;
  const key = journey.speciesKey(destination, petType);
  return { ...checkedDeparture.fields, ...(language ? {language} : {}), petTravelMode:['cabin','hold','cargo'].includes(input.petTravelMode)?input.petTravelMode:'unknown', operatingCarrierConfirmed:input.operatingCarrierConfirmed==='yes'?'yes':'no', petPathway: input.petPathway==='assistance' ? 'assistance' : 'ordinary-pet', origin: origin.destinationCountry, destination: destination.destinationCountry, petType, departureDate, airlineId: /^[a-f0-9]{24}$/i.test(String(input.airline || input.airlineId || '')) ? String(input.airline || input.airlineId) : '', transit: String(input.transit || '').slice(0,200), countryUrl: key ? `/country/${encodeURIComponent(destination.destinationCountry)}?petType=${encodeURIComponent(slug(key))}` : '/getCountryRegulationList' };
}
router.get('/', async (req,res,next) => { try {
  const [rows, stories] = await Promise.all([countries(), Story.find({}).select('title slug summary photos authorName country createdAt').sort({createdAt:-1}).limit(3).lean()]);
  const featuredAirlines=await Airline.find({slug:{$in:['air-canada','aeromexico','volaris','viva-aerobus','american-airlines','british-airways']},logo:{$type:'string',$ne:''}},'name slug logo').sort({name:1}).lean();
  res.render('index', { featuredAirlines, storeSelections:[...await require('../helpers/tripProducts').available('all'),...res.locals.storeSelections.filter(p=>p.handle!=='reflective-breakaway-cat-collar-with-airtag-holder')], countries: rows, airlines:await airlines(), stories, title: 'PetVoyage | Plan a thoughtful journey with your pet', canonicalUrl: 'https://www.petvoyage.ai/' });
} catch(e) { next(e); } });
const travelStart = require('../content/travel-start.json');
const languageVersions = ['/travel-start', '/es/', '/fr/'].map((path,index)=>{
  const code = ['en','es','fr'][index];
  return {path,code,label:travelStart[code].language};
});
for (const {path,code} of languageVersions) {
  router.get(path,(req,res)=>{
    if (req.path !== path) return res.redirect(301,path);
    const guide = travelStart[code];
    res.set('Content-Language',code);
    res.render('experience/travelStart',{guide,pageLanguage:code,languageVersions,
      title:guide.title+' | PetVoyage',metaDescription:guide.intro,
      canonicalUrl:'https://www.petvoyage.ai'+path});
  });
}
const plannerLabels = require('../content/planner-labels.json');
for (const code of Object.keys(plannerLabels)) {
  router.get('/'+code+'/plan',async (req,res,next)=>{
    try {
      const translatePlanner = key=>plannerLabels[code][key] || key;
      res.set('Content-Language',code);
      res.render('experience/localPlanner',{countries:await countries(),airlines:await airlines(),
        pageLanguage:code,translatePlanner,title:translatePlanner('Plan your pet’s trip')+' | PetVoyage',
        outputNote:code==='es' ? 'El itinerario se genera en español. Algunas herramientas y fuentes oficiales pueden estar en otro idioma.' : 'L’itinéraire est généré en français. Certains outils et certaines sources officielles peuvent être dans une autre langue.'});
    } catch(error){next(error)}
  });
}
router.get('/trip-essentials',async(req,res)=>{res.set('Cache-Control','public, max-age=60');try{res.json({products:(await require('../helpers/speciesShopping').products({kind:'flight',petTravelMode:'cabin',selectedPets:(req.query.petType==='dog-and-cat'?['dog','cat']:[String(req.query.petType||'')]).map(species=>({species}))})).map(p=>({...p,title:p.label,note:'Compare size, species suitability and transport requirements before buying.'}))});}catch{res.json({products:[]});}});
router.post('/plan/start',async(req,res,next)=>{try{if(!allowedPlannerRequest(req))return res.sendStatus(403);const plan=planFrom(req.body,await countries());if(!plan)return res.status(400).send((departureDetails.check(req.body).error||'Please check your trip details.')+' <a href="/">Return to the planner</a>');const params=new URLSearchParams(Object.entries(plan).filter(([,v])=>typeof v==='string'||typeof v==='boolean'));if(!plan.airlineId)params.set('searchId',require('../helpers/flightSearchIntent').start(req,plan));res.redirect(303,'/plan?'+params);}catch(e){next(e)}});
router.get('/plan', async (req,res,next) => { try {
  const rows=await countries(); let plan=planFrom(req.query,rows); let savedJourney=null;
  if(req.query.saved && req.user && /^[a-f0-9]{24}$/i.test(req.query.saved)) {
    const user=await User.findById(req.user._id).select('researchPlans').lean();
    const saved=user?.researchPlans?.find(p=>String(p._id)===req.query.saved);
    if(saved?.generatedPlan && !saved.deletedAt){savedJourney=saved.generatedPlan;plan=savedJourney.plan;}
  }
  const pageLanguage = plan?.language || 'en';
  const translatePlanner = key=>plannerLabels[pageLanguage]?.[key] || key;
  const [plannerAirlines, plannerStories] = await Promise.all([
    airlines(),
    Story.find({}).select('title slug summary photos authorName country createdAt').sort({createdAt:-1}).limit(3).lean()
      .catch(error => { console.warn('Planner stories unavailable', error.name); return []; })
  ]);
  const routeEvidence=plan?await require('../helpers/routeEvidence').build(plan,name=>Country.findOne({destinationCountry:name}).lean(),plan.airlineId?await Airline.findById(plan.airlineId).lean():null):null;
  res.render('experience/plan',{routeEvidence, pageLanguage, translatePlanner, countries:rows, airlines:plannerAirlines, plannerStories, plan, savedJourney, requireIdeas:plan?require('../helpers/scoutDestinationIdeas').ideas(plan):[], transportDiscovery: plan ? discoverTransport(plan) : null, validationError: departureDetails.check(req.query).error, autoSearchId: plan ? require('../helpers/flightSearchIntent').match(req,plan) : null, title:'Your AI pet travel itinerary | PetVoyage', robots:'noindex, follow' });
} catch(e) { next(e); } });
router.post('/ai/journey/answers',require('../helpers/journeyAnswers').create({
 sameSite:allowedPlannerRequest,
 load:async req=>{if(req.session.latestJourney?.id===req.body.resultId)return JSON.parse(JSON.stringify(req.session.latestJourney));if(!req.user)return null;const user=await User.findById(req.user._id).select('researchPlans').lean();const saved=user?.researchPlans?.find(p=>!p.deletedAt&&p.generatedPlan?.id===req.body.resultId);return saved?.generatedPlan||null;},
 context:async value=>{const destination=await Country.findOne({destinationCountry:value.plan.destination}).lean();if(!destination)throw Error('Missing country');let airline=value.plan.airlineId?await Airline.findById(value.plan.airlineId).lean():null;if(airline?.identityReview?.policyNeedsReview||['blocked','archived'].includes(airline?.identityReview?.status))airline=null;const contexts=journey.contextsFor(value.plan,destination,airline),sources=[...new Map(contexts.flatMap(c=>[...c.destination.sources,...(c.airline?.sources||[])]).map(s=>[s.url,s])).values()];return {contexts,sources};},
 reserve:req=>{const now=Date.now(),day=new Date().toISOString().slice(0,10);if(day!==aiDay){aiDay=day;aiCount=0;}const usage=req.session.questionUsage||{start:now,count:0};if(now-usage.start>3600000){usage.start=now;usage.count=0;}if(usage.count>=4||aiCount>=100||inFlight>=3)return null;usage.count++;req.session.questionUsage=usage;aiCount++;inFlight++;return ()=>{inFlight--;};},
 client:()=>new(require('openai'))({apiKey:process.env.OPENAI_API_KEY||process.env.openaiKey,maxRetries:0})
}));
router.post('/ai/journey', async (req,res) => {
  res.set('Cache-Control','no-store');
  // Only the same-site planner may generate paid requests or overwrite the session result.
  if(!allowedPlannerRequest(req)) return res.status(403).json({error:'Open the planner on PetVoyage to build your itinerary.'});
  try {
    const plan=planFrom(req.body,await countries());
    if(!plan) return res.status(400).json({error:'Check your departure location/confirmation and dates, and choose a listed origin, destination and pet type.'});
    if((req.body.airline || req.body.airlineId) && !plan.airlineId) return res.status(400).json({error:'Choose an airline from the list.'});
    const destination=await Country.findOne({destinationCountry:plan.destination}).lean();
    const airline=plan.airlineId ? await Airline.findById(plan.airlineId).lean() : null;
    if(plan.airlineId && !airline) return res.status(400).json({error:'That airline is unavailable. Please choose again.'});
    const contexts=journey.contextsFor(plan,destination,airline);
    const sources=[...new Map(contexts.flatMap(context=>[
      ...context.destination.sources,...(context.airline?.sources || [])
    ]).map(source=>[source.url,source])).values()];
    const routeEvidence=await require('../helpers/routeEvidence').build(plan,name=>Country.findOne({destinationCountry:name}).lean(),airline);
    for(const context of contexts){context.routeEvidence=routeEvidence;context.unknowns.push(...routeEvidence.airline.messages);}
    const destinationChecklists=contexts.map(context=>require('../helpers/scoutDestinationRequirements').build(context));
    const evidence=contexts.length===1
      ? {country:contexts[0].destination,airline:contexts[0].airline}
      : {species:contexts.map(context=>({
        petType:context.route.petType,country:context.destination,airline:context.airline
      }))};
    const transportDiscovery=discoverTransport(plan);
    const key=process.env.OPENAI_API_KEY || process.env.openaiKey;
    if(!key) return res.status(503).json({error:'Scout cannot generate an itinerary right now. Your available policy details are below; try again shortly.',evidence,sources,transportDiscovery,destinationChecklists,routeEvidence});
    const now=Date.now(),day=new Date().toISOString().slice(0,10);
    if(day!==aiDay){aiDay=day;aiCount=0;}
    const limit=req.session.journeyUsage || {start:now,count:0};
    if(now-limit.start>3600000){limit.start=now;limit.count=0;}
    if(limit.count>=8 || aiCount>=100 || inFlight>=3) return res.status(429).json({error:'Scout is busy. Please try again later; your policy details are still available below.',evidence,sources,transportDiscovery,destinationChecklists,routeEvidence});
    limit.count++;req.session.journeyUsage=limit;aiCount++;inFlight++;
    let result;
    try {
      const OpenAI=require('openai');
      result=await journey.generateItinerary(contexts,new OpenAI({apiKey:key}));
    } catch(error) {
      console.warn('[journey] AI generation unavailable',error.status || error.name);
      return res.status(503).json({error:'Scout could not finish your itinerary. Your policy details are available below. Try building it again shortly.',evidence,sources,transportDiscovery,destinationChecklists,routeEvidence});
    } finally {inFlight--;}
    const value={id:randomUUID(),plan:{...plan,airlineName:airline?.name || ''},result,sources,evidence,transportDiscovery,destinationChecklists,routeEvidence,preparation:require('../helpers/itineraryDeadlines').build(plan,airline),generatedAt:new Date().toISOString()};
    req.session.latestJourney=value;
    return res.json(value);
  } catch(error){console.warn('[journey] lookup failed',error.name);return res.status(500).json({error:'We could not load the policies for this route. Please try again.'});}
});
router.get('/ai/airline-research/cache',async(req,res)=>{res.set('Cache-Control','no-store');try{const cached=await require('../helpers/airlineWebResearch').readCache(require('mongoose').connection.db,req.query);if(cached){const {estimatedUsd,reservedUsd,attempt,...publicResult}=cached;return res.json(publicResult);}return res.json({cached:false});}catch{return res.json({cached:false});}});
router.post('/ai/flight-options',async(req,res)=>{
 if(!allowedPlannerRequest(req))return res.sendStatus(403);const intent=req.session.flightOptionSearch;if(!intent||req.body.searchId!==intent.id)return res.status(403).json({error:'Submit your flight search first.'});
 if(intent.result)return res.json(require('../helpers/airlineWebResearch').filterCached(intent.result,intent.scope));if(intent.attempted||researchInFlight)return res.status(202).json({pending:true});
 const now=Date.now();if(req.session.lastWebResearchAt&&now-req.session.lastWebResearchAt<60000){intent.attempted=true;intent.result={status:429,cards:[],error:'More options are not available right now.'};return res.status(429).json(intent.result);}
 req.session.lastWebResearchAt=now;intent.attempted=true;researchInFlight=true;
 try{if(typeof req.session.save==='function')await new Promise((resolve,reject)=>req.session.save(e=>e?reject(e):resolve()));const key=process.env.OPENAI_API_KEY||process.env.openaiKey;if(!key)throw Error('Unavailable');
 const result=await require('../helpers/airlineWebResearch').run({db:require('mongoose').connection.db,client:new(require('openai'))({apiKey:key,maxRetries:0}),input:intent.scope});const {estimatedUsd,reservedUsd,attempt,...publicResult}=result;intent.result=publicResult;return res.status(result.status).json(publicResult);
 }catch{intent.result={status:503,cards:[],error:'More options are unavailable right now.'};return res.status(503).json(intent.result);}finally{researchInFlight=false;}
});
router.post('/my-trips/itinerary', async (req,res,next)=>{try{
  if(!req.user) return res.status(401).json({error:'Sign in to save this itinerary.'});
  if(!allowedPlannerRequest(req)) return res.sendStatus(403);
  const value=req.session.latestJourney ? JSON.parse(JSON.stringify(req.session.latestJourney)) : null;
  if(!value || req.body.resultId!==value.id) return res.status(400).json({error:'Build this itinerary again before saving.'});
  const user=await User.findById(req.user._id);
  if(!user) return res.sendStatus(401);
  const existing=user.researchPlans.find(p=>p.generatedPlan?.id===value.id);
  if(existing) {
    if(existing.deletedAt) await User.updateOne({_id:user._id,'researchPlans._id':existing._id},{$unset:{'researchPlans.$.deletedAt':''}});
    return res.json({url:'/plan?saved='+existing._id,todoUrl:'/toDoList'});
  }
  if(user.researchPlans.length>=100) return res.status(400).json({error:'Your workspace has reached its 100-plan limit.'});
  require('../helpers/itineraryTasks').addItineraryTasks(user,value);
  user.researchPlans.push({...value.plan,generatedPlan:value});
  const savedPlan=user.researchPlans[user.researchPlans.length-1];
  const write=await User.updateOne({_id:user._id,updatedAt:user.updatedAt,'researchPlans.generatedPlan.id':{$ne:value.id}},{$push:{researchPlans:savedPlan.toObject()},$set:{'toDoList.To-Do':user.toDoList.get('To-Do')}});
  if(!write.matchedCount)return res.status(409).json({error:'Your workspace changed while saving. Please try saving again; your existing tasks are safe.'});
  res.json({url:'/plan?saved='+savedPlan._id,todoUrl:'/toDoList'});
}catch(e){next(e)}});
router.get('/my-trips', async (req,res,next) => { try {
  const user=req.user ? await User.findById(req.user._id).select('researchPlans savedItineraries').lean() : null;
  const removed=req.query.removed==='1';
  res.set('Cache-Control','no-store');
  res.render('experience/trips',{ bookingTrips:req.user?await require('../helpers/bookingWorkspace').workspace(req.user._id):[], removed, plans:(user?.researchPlans || []).filter(p=>Boolean(p.deletedAt)===removed), itineraries:(user?.savedItineraries || []).filter(p=>Boolean(p.deletedAt)===removed), title:'My trips | PetVoyage', robots:'noindex, nofollow' });
} catch(e) { next(e); } });
router.post('/my-trips/:kind/:id/:action', async (req,res,next)=>{try{
  if(!req.user) return res.redirect(303,'/auth/login');
  if(!allowedPlannerRequest(req)) return res.sendStatus(403);
  const field=req.params.kind==='plans'?'researchPlans':req.params.kind==='itineraries'?'savedItineraries':null;
  if(!field || !/^[a-f0-9]{24}$/i.test(req.params.id) || !['remove','restore'].includes(req.params.action)) return res.sendStatus(400);
  const change=req.params.action==='remove' ? {$set:{[field+'.$.deletedAt']:new Date()}} : {$unset:{[field+'.$.deletedAt']:''}};
  const result=await User.updateOne({_id:req.user._id,[field+'._id']:req.params.id},change);
  if(!result.matchedCount) return res.sendStatus(404);
  return res.redirect(303,'/my-trips');
}catch(e){next(e)}});
router.post('/my-trips', async (req,res,next) => { try {
  if (!req.user) return res.redirect('/auth/login');
  const plan=planFrom(req.body,await countries()); if (!plan) return res.status(400).send('Choose a listed origin, destination and pet type.');
  const user=await User.findById(req.user._id); if (!user) return res.sendStatus(401);
  const same=p=>!p.deletedAt && p.origin===plan.origin && p.destination===plan.destination && p.petType===plan.petType && (p.departureDate || '')===plan.departureDate && (p.departureCity || '')===plan.departureCity && (p.departureAirport || '')===plan.departureAirport && (p.returnDate || '')===plan.returnDate && (p.destinationCity || '')===plan.destinationCity && (p.destinationAirport || '')===plan.destinationAirport && (p.flightNumber || '')===plan.flightNumber;
  if (!(user.researchPlans || []).some(same)) {
    if ((user.researchPlans || []).length>=100) return res.status(400).send('Your workspace has reached its 100 research-plan limit.');
    user.researchPlans.push({...plan}); await user.save();
  }
  res.redirect('/my-trips');
} catch(e) { next(e); } });
module.exports=router;
