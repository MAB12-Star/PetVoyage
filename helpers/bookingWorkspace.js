const mongoose = require('mongoose');
const { randomUUID, createHash } = require('node:crypto');
const User = require('../models/User');
const Airline = require('../models/airline');
const checkoutStore = require('./travelCheckoutStore');
const defaults = require('./todoDefaults');
const groups = () => mongoose.connection.collection('travel_trip_links');
const dismissals = () => mongoose.connection.collection('travel_task_dismissals');
const SECTIONS = ['To-Do', 'in-progress', 'completed'];
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const taskId = value => typeof value === 'string' ? value.match(/data-pv-booking-task="([a-f0-9]{24})"/)?.[1] : null;
const sourceId = value => typeof value === 'string' ? value.match(/data-pv-checkout="([a-f0-9-]{36})"/)?.[1] : null;
const https = value => typeof value === 'string' && /^https:\/\//.test(value) ? value : '';
const date = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : '';
const lists = user => Object.fromEntries(SECTIONS.map(s => [s, [...((user.toDoList?.get ? user.toDoList.get(s) : user.toDoList?.[s]) || [])]]));
function sameSite(req) { const origin = req.get('origin'); return req.get('sec-fetch-site') !== 'cross-site' && (!origin || origin === 'https://www.petvoyage.ai'); }
async function choices(owner) {
  const existing = await groups().find({ owner: String(owner), removedAt:{$exists:false} }).sort({ updatedAt: -1 }).limit(100).toArray();
  const user = mongoose.isValidObjectId(owner) ? await User.findById(owner).select('researchPlans').lean() : null;
  return { groups: existing.map(g => ({ id: g._id, title: (g.environment === 'sandbox' ? 'Test · ' : '') + g.title })), plans: (user?.researchPlans || []).filter(p => !p.deletedAt).map(p => ({ id: String(p._id), title: [p.origin, p.destinationCity || p.destination].filter(Boolean).join(' → ') || 'Saved Scout plan' })) };
}
async function link(item, selection, title) {
  const owner = item.owner;
  if (selection === 'none') { if (item.tripId) await groups().updateOne({ _id: item.tripId, owner }, { $pull: { checkoutIds: item.id }, $set: { updatedAt: new Date() } }); delete item.tripId; return; }
  let group;
  if (selection === 'new') {
    const label = typeof title === 'string' ? title.trim().slice(0, 120) : '';
    group = { _id: randomUUID(), owner, environment: item.environment, title: label || item.name, checkoutIds: [], createdAt: new Date(), updatedAt: new Date() };
    await groups().insertOne(group);
  } else if (typeof selection === 'string' && selection.startsWith('plan:')) {
    const planId = selection.slice(5); if (!mongoose.isValidObjectId(planId) || !mongoose.isValidObjectId(owner)) throw Error('Choose a saved trip belonging to your account.');
    const user = await User.findById(owner).select('researchPlans').lean(); const plan = user?.researchPlans?.find(p => String(p._id) === planId && !p.deletedAt);
    if (!plan) throw Error('That saved trip was not found in your account.');
    const id = 'plan-' + planId + '-' + item.environment;
    await groups().updateOne({ _id: id, owner }, { $setOnInsert: { owner, environment: item.environment, title: [plan.origin, plan.destinationCity || plan.destination].filter(Boolean).join(' → ') || 'Saved Scout trip', planId, checkoutIds: [], createdAt: new Date() }, $set: { updatedAt: new Date() } }, { upsert: true });
    group = await groups().findOne({ _id: id, owner });
  } else if (typeof selection === 'string' && selection.startsWith('group:')) { group = await groups().findOne({ _id: selection.slice(6), owner }); }
  if (!group||group.removedAt) throw Error('Choose an active trip, or create a new trip.');
  if (group.environment && group.environment !== item.environment) throw Error('Keep test bookings in a separate trip from live bookings.');
  if (item.tripId && item.tripId !== group._id) await groups().updateOne({ _id: item.tripId, owner }, { $pull: { checkoutIds: item.id }, $set: { updatedAt: new Date() } });
  await groups().updateOne({ _id: group._id, owner }, { $addToSet: { checkoutIds: item.id }, $set: { updatedAt: new Date() } });
  item.tripId = group._id;
}
function species(item) { if(item.selectedPets?.length)return [...new Set(item.selectedPets.map(p=>p.species).filter(Boolean))]; const pet = String(item.flightForm?.pet || '').toLowerCase(); return pet.includes('dog') && pet.includes('cat') ? ['dog', 'cat'] : [pet || 'pet']; }
function guideFor(code, record) {
  if (String(code).toUpperCase() === 'Y4') return { name: 'Volaris', policy: 'https://cms.volaris.com/en/travel-info/optional-services/fly-with-your-pet', manage: 'https://www.volaris.com/mytrips', contact: 'https://cms.volaris.com/en/travel-info/contact-us/', checked: '2026-11-17' };
  return { name: record?.name || code || 'Operating airline', policy: https(record?.petPolicyURL), manage: '', contact: https(record?.airlineURL) || https(record?.petPolicyURL), checked: '' };
}
function descriptor(item, group, suffix, title, due, steps, links = [], windowStart = '') {
  const id = createHash('sha256').update(item.id + '|' + suffix).digest('hex').slice(0, 24);
  if (item.environment === 'sandbox') steps = ['Test reminder only. Do not contact an airline or hotel about this fictional booking.', ...steps];
  const html = '<span data-pv-pet-priority="'+((suffix.startsWith('reserve|')||suffix==='hotel-pet'||suffix==='hotel-wait')?'1':'0')+'" data-pv-booking-task="' + id + '" data-pv-checkout="' + escape(item.id) + '" data-pv-trip="' + escape(group._id) + '" data-pv-due="' + escape(due) + '" data-pv-title="' + escape(title) + '" data-pv-window="' + escape(windowStart) + '"><strong>' + escape((item.environment === 'sandbox' ? 'Test · ' : '') + group.title) + '</strong><br>' + escape(title) + (due ? '<br><small>Before / on ' + escape(due) + '</small>' : '') + '</span>' +
    '<details class="pv-booking-task-guide"><summary>What to do</summary><ol>' + steps.map(step => '<li>' + escape(step) + '</li>').join('') + '</ol>' + links.filter(l => (item.environment !== 'sandbox' || l.url?.startsWith('/') && !l.url.startsWith('//')) && l.url && (l.url.startsWith('/') && !l.url.startsWith('//') || https(l.url))).map(l => '<a href="' + escape(l.url) + '"' + (l.url.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + escape(l.label) + '</a>').join(' · ') + '</details>';
  let widget='';
  if(suffix==='vet-planning')widget='<div data-pv-vet-options></div>';
  if(suffix.startsWith('carrier-preparation|')){const pet=(item.selectedPets||[])[Number(suffix.split('|')[1])];widget='<div data-pv-carrier-options data-mode="'+escape(item.petTravelMode||'cabin')+'" data-weight="'+escape(pet?.weight||'')+'"></div>';}
  return { id, checkoutId: item.id, html:html+widget };
}
function buildTasks(item, group, airlineRecords) {
  const bookingLink = { url: '/travel-checkout/' + item.id, label: 'Open booking / airline code' };
  if (/CANCELLED|CANCELED|FAILED|REJECTED|EXPIRED/i.test(item.receipt?.status || '') || ['cancelled','pending','uncertain'].includes(item.cancellation?.state)) return [descriptor(item, group, 'review-cancelled', 'Review this changed or cancelled booking', '', ['Check the current provider status and adjust your trip plans. Do not assume a refund or replacement booking has been completed.'], [bookingLink])];
  const tasks = (item.routeTasks || []).concat(item.kind==='flight'?require('./tripPreparation').tasks(item):[]).map(rule => descriptor(item, group, rule.suffix, rule.title, rule.due, rule.steps, rule.links, rule.windowStart));
  if (item.kind === 'hotel') {
    if(!/^(CONFIRMED|BOOKED|SUCCESS|COMPLETED)$/i.test(item.receipt?.status||''))return [descriptor(item,group,'hotel-wait','Wait for hotel confirmation','',['Refresh the saved booking. Wait for the provider to confirm your room before arranging a pet stay. Do not pay or book again while the outcome is pending.'],[bookingLink])];
    const start = date(item.hotelSettings?.checkin), end = date(item.hotelSettings?.checkout);
    if(item.selectedPets?.length)tasks.push(descriptor(item, group, 'hotel-pet', 'Confirm pets and any pet fee with ' + item.name, start, ['Tell the property the species, number and size of your pets and the room you are booking for ' + start + ' to ' + end + '.', 'Ask the property to confirm acceptance, restrictions and any additional pet charge in writing. A room booking or special-request remark alone does not confirm your pet.', 'Mark this done only after you receive the property’s confirmation.'], [bookingLink]));
    tasks.push(descriptor(item, group, 'hotel-arrival', 'Plan arrival, check-in and transport to ' + item.name, start, ['Compare your flight arrival with the property’s check-in arrangements. Allow for the airport-to-property journey.', 'Check the property address and how you will travel there with your pets.'], [bookingLink]));
    tasks.push(descriptor(item, group, 'hotel-checkout', 'Check out of ' + item.name, end, ['Confirm the property’s local check-out time and your onward transport or return-flight arrangements.'], [bookingLink]));
  } else {
    const issued=/^(CONFIRMED|TICKETED|ISSUED)$/i.test(item.receipt?.status||'');
    const purchaseTime=item.ticketConfirmedAt||item.bookingReceivedAt||item.createdAt;
    const purchaseDay=(purchaseTime&&Number.isFinite(Date.parse(purchaseTime))&&String(purchaseTime).includes('T')?new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(purchaseTime)):date(purchaseTime))||new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    const legs = item.flightSegments || [];
    for (let i = 0; i < legs.length; i++) {
      const leg = legs[i], guide = guideFor(leg.code, airlineRecords.get(leg.code)), when = date(leg.depart), label = (leg.from || '?') + ' → ' + (leg.to || '?') + ' · ' + guide.name;
      const links = [bookingLink, { url: guide.policy, label: 'Official pet policy' }, { url: guide.manage, label: 'Airline My Trips' }, { url: guide.contact, label: 'Official airline contact' }];
      for (const pet of species(item)) {
        if(item.environment==='sandbox'&&item.rehearsalId&&item.sandboxWorkflow?.petConfirmed){tasks.push(descriptor(item,group,'confirmed-test-pet|'+i+'|'+pet,'Review simulated '+pet+' confirmation '+label,when,['The fictional supplier returned pet confirmation '+item.sandboxWorkflow.petReference+'. No real pet space has been reserved.','Review the trip paperwork and carrier requirements in the other test tasks. Do not contact an airline with this test ID.'],[bookingLink]));continue;}

        if(item.conciergeRequest?.selected){
          const progress=require('./petFlightConcierge').progress(item);
          if(issued&&progress.status==='confirmed'){tasks.push(descriptor(item,group,'reserve|'+i+'|'+pet,'Review confirmed pet reservation · '+pet+' · '+label,purchaseDay,['PetVoyage recorded airline acceptance for every selected pet and flight leg. Pet confirmation reference: '+progress.reference+'.','Keep the airline’s written confirmation and receipt. Mark this task complete after reviewing them.'],[bookingLink]));continue;}
          if(progress.status==='unable'){tasks.push(descriptor(item,group,'reserve|'+i+'|'+pet,'Contact PetVoyage about pet arrangements · '+label,purchaseDay,['PetVoyage could not complete the arrangement. Open your booking and contact the team about the reason and alternatives.'],[bookingLink]));continue;}
          tasks.push(descriptor(item,group,'reserve|'+i+'|'+pet,'PetVoyage to set up pet ticket · '+pet+' · '+label,purchaseDay,['Setup progress: '+progress.label+'.',issued?'PetVoyage has your setup request. Await team follow-up; no repeat request is needed.':'Waiting for passenger confirmation before PetVoyage setup review.','Open the booking for the information needed and separate charges. Complete this task only after airline pet acceptance.'],[bookingLink]));continue;
        }
        const codeReady=(item.receipt?.airlineReservations||[]).some(r=>r.airlineCode===leg.code&&r.airlinePnr);
        const ready=issued&&codeReady;
        const contact=(item.petBookingGuidance||[]).find(g=>g.code===leg.code);
        const steps=ready?[
          'Open your booking for the airline code, passenger last-name instructions and the full pet-booking steps.',
          'Reserve pet space for this flight; confirm the fee and acceptance.',
          'Keep the airline confirmation, then mark this task complete.'
        ]:[issued?'The operating airline code has not been supplied yet. Refresh the passenger booking or contact PetVoyage.':'Your passenger booking is awaiting confirmation. Payment or a reservation code alone does not confirm an issued ticket. Refresh the booking before arranging pet services.'];
        const actionLinks=[bookingLink];
        if(ready&&item.environment!=='sandbox'&&contact){actionLinks.push({url:contact.url,label:contact.label});if(contact.source&&contact.source!==contact.url)actionLinks.push({url:contact.source,label:'Official airline contact options'});if(contact.phone)steps.push('Call '+contact.phoneLabel+'.');}
        tasks.push(descriptor(item,group,'reserve|'+i+'|'+pet,(ready?'Arrange separate '+pet+' reservation · ':'Wait for passenger confirmation / airline code · ')+label,purchaseDay,steps,actionLinks));
      }
    }
    tasks.push(descriptor(item, group, 'flight-checkin', 'Prepare check-in, documents and carriers · ' + item.name, date(item.flightForm?.depart), ['Check the airline’s current check-in window, arrival instructions, pet forms and required travel documents.', 'Take the passenger and pet confirmations. For a return trip, recheck the requirements for that direction as well.'], [bookingLink]));
  }
  return tasks.sort((a,b)=>Number(b.html.includes('data-pv-pet-priority="1"'))-Number(a.html.includes('data-pv-pet-priority="1"')));
}
function nightGaps(items) {
  const hotels = items.filter(i => i.kind === 'hotel' && !/CANCELLED|FAILED/.test(i.receipt?.status || ''));
  const flight = items.find(i => i.kind === 'flight' && i.flightForm?.returnDate && !/CANCELLED|FAILED/.test(i.receipt?.status || ''));
  if (!flight || !hotels.length) return [];
  const arrival = (flight.flightSegments || []).find(l => l.to === flight.flightForm.to)?.arrive;
  const start = date(arrival), end = date(flight.flightForm.returnDate); if (!start || !end || end <= start) return [];
  const gaps = []; let current = start;
  for (let n = 0; current < end && n < 370; n++) {
    if (!hotels.some(h => date(h.hotelSettings?.checkin) <= current && date(h.hotelSettings?.checkout) > current)) gaps.push(current);
    current = new Date(Date.parse(current + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
  }
  return gaps;
}
async function workspace(owner) {
  const records = await groups().find({ owner: String(owner), removedAt:{$exists:false} }).sort({ updatedAt: -1 }).limit(100).toArray();
  const output = [];
  for (const group of records) {
    const items = (await Promise.all((group.checkoutIds || []).slice(0, 100).map(id => checkoutStore.get(id, owner)))).filter(item => item && item.tripId === group._id);
    if (items.length) output.push({ id: group._id, title: group.title, environment: group.environment, planId: group.planId || '', items, nightGaps: nightGaps(items) });
  }
  const refreshed=await require('./bookingStatusSync').create().batch(output.flatMap(group=>group.items));
  const byId=new Map(refreshed.map(item=>[item.id,item]));
  for(const group of output){group.items=group.items.map(item=>byId.get(item.id)||item);group.nightGaps=nightGaps(group.items);}
  return output;
}
async function updateLists(owner, transform) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const user = await User.findById(owner).select('toDoList updatedAt').lean(); if (!user) throw Error('Your task workspace could not be found.');
    const before = lists(user), next = await transform(before);
    if (JSON.stringify(before) === JSON.stringify(next)) return before;
    const write = await User.updateOne({ _id: user._id, updatedAt: user.updatedAt }, { $set: Object.fromEntries(SECTIONS.map(s => ['toDoList.' + s, next[s]])) });
    if (write.matchedCount) return next;
  }
  const err = Error('Your task board changed. Refresh and try again; your existing tasks are safe.'); err.status = 409; throw err;
}
async function sync(owner) {
  const trips = await workspace(owner);
  if (!trips.length && !mongoose.isValidObjectId(owner)) return [];
  const codes = [...new Set(trips.flatMap(g => g.items.flatMap(i => (i.flightSegments || []).map(l => l.code))).filter(Boolean))];
  const airlines = new Map((await Airline.find({ airlineCode: { $in: codes } }).select('airlineCode name petPolicyURL airlineURL').lean()).map(a => [a.airlineCode, a]));
  for (const trip of trips) for (const item of trip.items) {
    item.routeTasks = item.receipt ? await require('./tripTimeline').rules(item) : [];
    item.petBookingGuidance=require('./petQuoteGuidance').build(item,[...airlines.values()]);
  }
  const retiredSpaceTasks=new Set(trips.flatMap(t=>t.items.filter(i=>i.kind==='flight'&&i.receipt).flatMap(i=>(i.flightSegments||[]).flatMap((leg,n)=>species(i).map(pet=>createHash('sha256').update(i.id+'|space|'+n+'|'+pet).digest('hex').slice(0,24))))));
  const recordedSetupRequests=new Set(trips.flatMap(t=>t.items.filter(i=>i.conciergeRequest?.selected).map(i=>createHash('sha256').update(i.id+'|concierge-pet-flight').digest('hex').slice(0,24))));
  const desired = new Map(trips.flatMap(g => g.items.filter(i => i.receipt).flatMap(i => buildTasks(i, { _id: g.id, title: g.title, environment: g.environment }, airlines))).map(t => [t.id, t]));
  if (desired.size > 500) throw Error('This workspace has too many booking reminders. Link fewer active bookings before syncing.');
  const dismissed = new Set((await dismissals().find({ owner: String(owner) }).project({ taskId: 1 }).toArray()).map(d => d.taskId));
  await updateLists(owner, async before => {
    const removed=new Set((await groups().find({owner:String(owner),removedAt:{$exists:true}}).project({_id:1}).toArray()).map(g=>g._id));
    const tripOf=text=>typeof text==='string'?text.match(/data-pv-trip="([^"]+)"/)?.[1]:null;
    const next = Object.fromEntries(SECTIONS.map(s => [s, []])), seen = new Set();
    if (desired.size && SECTIONS.every(section => before[section].length === 0)) next['To-Do'].push(...defaults['To-Do']);
    for (const section of ['completed', 'in-progress', 'To-Do']) for (const text of before[section]) {
      if(removed.has(tripOf(text)))continue;
      const id = taskId(text);
      if (!id) { next[section].push(text); continue; }
      if (seen.has(id) || dismissed.has(id)) continue; seen.add(id);
      if(recordedSetupRequests.has(id)){next.completed.push(text.includes('data-pv-archived')?text:'<small data-pv-archived="true">Setup request recorded during checkout — no new customer action.</small><br>'+text);continue;}
      if(retiredSpaceTasks.has(id)){next.completed.push(text.includes('data-pv-retired-space')?text:'<details data-pv-retired-space="true"><summary>Archived pet-space planning reminder · replaced by the pet reservation task</summary>'+text+'</details>');continue;}
      const wanted = desired.get(id);
      next[section].push(wanted ? wanted.html : text.includes('data-pv-archived') ? text : '<small data-pv-archived="true">Previous trip details — review this older reminder.</small><br>' + text);
    }
    for (const task of desired.values()) if (!seen.has(task.id) && !dismissed.has(task.id) && !removed.has(tripOf(task.html))) next['To-Do'].push(task.html);
    next['To-Do'].sort((a,b)=>Number(b.includes('data-pv-pet-priority="1"'))-Number(a.includes('data-pv-pet-priority="1"')));
    return next;
  });
  return trips;
}
async function mutateTask(owner, action, supplied, from, to) {
  if (typeof supplied !== 'string' || !supplied || supplied.length > 18000) throw Error('Invalid task.');
  if (action !== 'add' && !SECTIONS.includes(from) || action === 'move' && !SECTIONS.includes(to)) throw Error('Invalid task section.');
  let canonical = supplied;
  const result = await updateLists(owner, async before => {
    const next = Object.fromEntries(SECTIONS.map(s => [s, [...before[s]]]));
    if (action === 'add') { next['To-Do'].push(supplied); return next; }
    const id = taskId(supplied), index = id ? next[from].findIndex(t => taskId(t) === id) : next[from].indexOf(supplied);
    if (index < 0) { const err = Error('This task changed. Refresh the board before moving it.'); err.status = 409; throw err; }
    canonical = next[from][index]; next[from].splice(index, 1);
    if (action === 'move') { if (!next[to].includes(canonical)) next[to].push(canonical); }
    else if (action === 'delete' && id) await dismissals().updateOne({ _id: String(owner) + ':' + id, owner: String(owner) }, { $set: { taskId: id, checkoutId: sourceId(canonical), at: new Date() } }, { upsert: true });
    return next;
  });
  return { ...result, _canonicalTask: canonical };
}

function withoutTripTasks(before,tripId){return Object.fromEntries(SECTIONS.map(section=>[section,(before[section]||[]).filter(text=>!(typeof text==='string'&&text.match(/data-pv-trip="([^"]+)"/)?.[1]===tripId))]));}
async function removeTrip(owner,tripId){
 if(typeof tripId!=='string'||!tripId||tripId.length>160)throw Error('Choose a trip to remove.');
 const group=await groups().findOne({_id:tripId,owner:String(owner)});if(!group)throw Error('Trip not found in your account.');
 await groups().updateOne({_id:tripId,owner:String(owner)},{$set:{removedAt:new Date(),updatedAt:new Date()}});
 await updateLists(owner,before=>withoutTripTasks(before,tripId));
 return true;
}

async function restore(owner, tripId) {
  const group = await groups().findOne({ _id: tripId, owner: String(owner) }); if (!group||group.removedAt) throw Error('Active trip not found.');
  await dismissals().deleteMany({ owner: String(owner), checkoutId: { $in: group.checkoutIds || [] } });
  return sync(owner);
}
module.exports = { removeTrip, withoutTripTasks, choices, link, sync, workspace, mutateTask, restore, sameSite, taskId, buildTasks, nightGaps };
