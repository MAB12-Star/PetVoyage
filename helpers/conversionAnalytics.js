'use strict';
// Aggregate outcomes only. Never store questions, answers, routes, identifiers or URLs.
const mongoose = require('mongoose');
const visitAnalytics = require('./visitAnalytics');
const SOURCES = new Set(['direct','facebook','instagram','google','bing','email','other']);
const MEDIA = new Set(['direct','referral','organic_social','group_reply','paid_social','paid_search','email','other']);
const EVENTS = new Set(['visit','planner_started','trip_plan_created','trip_plan_saved','scout_answered','planning_request_accepted']);
const BOTS = /bot\b|crawler|spider|slurp|facebookexternalhit|meta-external|headless|preview|curl\/|wget\//i;
const pathFor = req => String(req.originalUrl || req.path || '').split('?')[0];
function audience(req) {
  if (req.user?.role === 'admin' || !visitAnalytics.shouldTrack(req)) return 'internal';
  if (BOTS.test(req.get('user-agent') || '') || /prefetch|preview/i.test(req.get('sec-purpose') || req.get('purpose') || '')) return 'excluded';
  return 'customer';
}
function sourceFrom(req) {
  const raw = typeof req.query?.utm_source === 'string' ? req.query.utm_source.toLowerCase() : '';
  const aliases = {fb:'facebook',ig:'instagram'};
  let source = raw ? (SOURCES.has(raw) ? raw : aliases[raw] || 'other') : 'direct';
  if (!raw) {
    try {
      const host = new URL(req.get('referer') || '').hostname.toLowerCase();
      const domain = d => host === d || host.endsWith('.'+d);
      if (domain('facebook.com') || domain('fb.com')) source='facebook';
      else if (domain('instagram.com')) source='instagram';
      else if (domain('google.com')) source='google';
      else if (domain('bing.com')) source='bing';
      else if (!domain('petvoyage.ai')) source='other';
    } catch { /* Missing or invalid referrers are direct/unknown. */ }
    if (typeof req.query?.gclid==='string') source='google';
    else if (typeof req.query?.msclkid==='string') source='bing';
  }
  const medium = typeof req.query?.utm_medium === 'string' ? req.query.utm_medium.toLowerCase() : '';
  let channel = source==='direct' ? 'direct' : source==='email' ? 'email' : 'referral';
  if (medium==='group_reply' && ['facebook','instagram'].includes(source)) channel='group_reply';
  else if (medium==='organic_social' && ['facebook','instagram'].includes(source)) channel='organic_social';
  else if (['paid_social','cpc','ppc','paid'].includes(medium) && ['facebook','instagram'].includes(source)) channel='paid_social';
  else if ((['cpc','ppc','paid_search'].includes(medium) || typeof req.query?.gclid==='string' || typeof req.query?.msclkid==='string') && ['google','bing'].includes(source)) channel='paid_search';
  return {source,medium:channel};
}
function attribution(req) {
  if (!req.session) return sourceFrom(req);
  const existing=req.session.pvAcquisition;
  const incoming=sourceFrom(req);
  // Preserve the first known non-direct source for this session, including internal navigation.
  if (!existing || !SOURCES.has(existing.source) || !MEDIA.has(existing.medium) || (existing.source==='direct' && incoming.source!=='direct')) req.session.pvAcquisition=incoming;
  return req.session.pvAcquisition;
}
async function record(req,event) {
  if (!EVENTS.has(event) || !req.session || audience(req)==='excluded') return;
  const {source,medium}=attribution(req), mode=audience(req), day=new Date().toISOString().slice(0,10);
  const key=[day,event,source,medium,mode].join(':');
  const seen=req.session.pvConversionSeen || (req.session.pvConversionSeen={});
  const first=!seen[key]; seen[key]=true;
  for (const old of Object.keys(seen)) if (!old.startsWith(day+':')) delete seen[old];
  try {
    await mongoose.connection.collection('conversion_activity').updateOne(
      {_id:key}, {$inc:{events:1,dailySessions:first?1:0},$setOnInsert:{day,event,source,medium,mode}}, {upsert:true});
  } catch { console.warn('Conversion analytics write unavailable'); }
}
function middleware(req,res,next) {
  if (!req.session || pathFor(req).startsWith('/admin') || audience(req)==='excluded') return next();
  attribution(req);
  // A successful HTML page response is a visit, not a Scout/booking conversion.
  const send=res.send.bind(res); let visitRecorded=false;
  res.send=function(body) {
    const html=/^text\/html/i.test(String(res.getHeader('content-type')||'')) || (typeof body==='string' && /^\s*(<!doctype html|<html)/i.test(body));
    if(!visitRecorded && req.method==='GET' && res.statusCode===200 && html) { visitRecorded=true; void record(req,'visit'); }
    return send(body);
  };
  const json=res.json.bind(res);
  res.json=function(data) {
    if (req.method==='POST' && res.statusCode>=200 && res.statusCode<300 && data && !data.error) {
      const p=pathFor(req);
      if (p==='/ai/journey' && typeof data.id==='string' && data.result) void record(req,'trip_plan_created');
      if (p==='/ai/journey/answers' && typeof data.resultId==='string' && Array.isArray(data.refinement?.replies) && data.refinement.replies.length) void record(req,'scout_answered');
      if (p==='/my-trips/itinerary' && typeof data.url==='string' && data.url.startsWith('/plan?saved=')) void record(req,'trip_plan_saved');
      if (p==='/contactUs/planning-request' && data.ok===true && typeof data.reference==='string') void record(req,'planning_request_accepted');
    }
    return json(data);
  };
  const redirect=res.redirect.bind(res);
  res.redirect=function(...args) {
    if(req.method==='POST' && pathFor(req)==='/plan/start' && args[0]===303 && String(args[1]).startsWith('/plan?')) void record(req,'planner_started');
    return redirect(...args);
  };
  next();
}
const router=require('express').Router();
router.get('/admin/conversion-analytics',require('../middleware').ensureAdmin,async(req,res,next)=>{
  try {
    const days=[7,30,90].includes(Number(req.query.days))?Number(req.query.days):7;
    const mode=req.query.mode==='internal'?'internal':'customer';
    const start=new Date(); start.setUTCHours(0,0,0,0); start.setUTCDate(start.getUTCDate()-days+1);
    const rows=await mongoose.connection.collection('conversion_activity').aggregate([
      {$match:{day:{$gte:start.toISOString().slice(0,10)},mode}},
      {$group:{_id:{event:'$event',source:'$source',medium:'$medium'},events:{$sum:'$events'},dailySessions:{$sum:'$dailySessions'}}},
      {$sort:{'_id.source':1,'_id.medium':1,'_id.event':1}}
    ]).toArray();
    const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    res.set({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}).type('html').send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Conversions | PetVoyage</title><style>body{font:16px system-ui;color:#17333f;background:#f3faf8;margin:0}main{max-width:1100px;margin:auto;padding:24px}a{color:#176b70}table{border-collapse:collapse;width:100%;background:white}td,th{padding:12px;text-align:left;border-bottom:1px solid #d4e4e1}.table{overflow:auto}select,button{font:inherit;padding:10px}</style><main><a href="/admin/booking-analytics">Booking activity</a><h1>Traffic and successful actions</h1><p>Tracking begins December 7, 2026. Last ${days} UTC calendar days. Earlier Scout outcomes and referral paths cannot be reconstructed.</p><form><label>Days <select name="days">${[7,30,90].map(v=>`<option ${days===v?'selected':''}>${v}</option>`).join('')}</select></label> <label>Activity <select name="mode">${['customer','internal'].map(v=>`<option ${mode===v?'selected':''}>${v}</option>`).join('')}</select></label> <button>Show activity</button></form><p>First known non-direct source is preserved within the browser session (up to seven days). A Facebook referral alone cannot distinguish a group reply, Page post or ad. Links tagged utm_source=facebook&amp;utm_medium=group_reply identify group-reply traffic going forward. Missing referrals remain direct/unknown.</p><p>Trip plan created means Scout successfully generated a plan; saved means an itinerary-save request succeeded. Scout answered means a successful answer response, not an attempted question. Accepted planning requests are inquiries, not bookings, payments or revenue. Daily sessions are summed separately for each action and source, not unique people or a person-level funnel. Known crawlers and previews are excluded; unidentified automated traffic may remain. Internal activity is separated.</p><div class="table"><table><thead><tr><th>Source</th><th>Channel</th><th>Action</th><th>Events</th><th>Daily sessions</th></tr></thead><tbody>${rows.map(r=>`<tr>${[r._id.source,r._id.medium,r._id.event,r.events,r.dailySessions].map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')||'<tr><td colspan="5">No activity recorded yet.</td></tr>'}</tbody></table></div><p>No questions, answers, names, email addresses, click identifiers or full URLs are stored in this report.</p></main></html>`);
  } catch(e) { next(e); }
});
module.exports={sourceFrom,attribution,audience,record,middleware,router,EVENTS};
