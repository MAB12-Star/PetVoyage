 'use strict';
const crypto=require('node:crypto');
const mongoose=require('mongoose');
const EVENTS=new Set(['page_view','search_submit','search_results_view','flight_select','room_options_open','room_select','checkout_view','checkout_step_view','payment_step_view','payment_completed_view','checkout_continue','booking_confirmed_view','booking_pending_view','todo_view','todo_click','airline_policy_click','country_policy_click','shop_click','pet_setup_click']);
const KINDS=new Set(['flight','hotel','site']);
const STAGES=new Set(['review','services','extras','pets','final','payment','complete','confirmation','needs-review','payment-review','booked','preparing','updating','finalizing','other']);
const schema=new mongoose.Schema({day:{type:Date,required:true},event:String,kind:String,mode:String,stage:String,count:{type:Number,default:0},sessions:{type:Number,default:0},expiresAt:Date},{versionKey:false});
schema.index({day:1,event:1,kind:1,mode:1,stage:1},{unique:true});schema.index({expiresAt:1},{expireAfterSeconds:0});
const Metric=mongoose.models.BookingActivity||mongoose.model('BookingActivity',schema);
function clean(event,context){if(!EVENTS.has(event)||!KINDS.has(context.kind)||!['customer','test','internal'].includes(context.mode))return null;return {event,kind:context.kind,mode:context.mode,stage:STAGES.has(context.stage)?context.stage:'other'};}
async function record(req,event,context){
 const fields=clean(event,context);if(!fields||!req.session)return;
 const day=new Date();day.setUTCHours(0,0,0,0);const key=[day.toISOString(),...Object.values(fields)].join('|');
 const seen=req.session.pvAnalyticsSeen||(req.session.pvAnalyticsSeen={});const unique=!seen[key];seen[key]=true;
 if(Object.keys(seen).length>250){for(const k of Object.keys(seen).slice(0,100))delete seen[k];}
 try{await Metric.updateOne({day,...fields},{$inc:{count:1,sessions:unique?1:0},$setOnInsert:{expiresAt:new Date(day.getTime()+90*86400000)}},{upsert:true});}
 catch{console.warn('Booking analytics write unavailable');}
}
function contextFor(req,locals={}){
 const path=(req.originalUrl||((req.baseUrl||'')+(req.path||''))).split('?')[0],item=locals.selection,form=locals.form||locals.hotelSettings||{};
 const kind=item?.kind==='flight'||item?.kind==='hotel'?item.kind:path.startsWith('/flights')?'flight':path.startsWith('/hotels')?'hotel':'site';
 const mode=(item?.environment||form.environment)==='sandbox'?'test':req.user?.role==='admin'||!require('./visitAnalytics').shouldTrack(req)?'internal':'customer';
 return {kind,mode,stage:STAGES.has(item?.stage)?item.stage:'other'};
}
function middleware(req,res,next){
 const original=res.render.bind(res);
 res.render=function(view,options={},callback){
  if(typeof options==='function'){callback=options;options={};}
  const context=contextFor(req,options);let token='';
  if(req.session){token=crypto.randomBytes(18).toString('base64url');const tokens=req.session.pvAnalyticsTokens||(req.session.pvAnalyticsTokens={});tokens[token]={...context,at:Date.now()};for(const key of Object.keys(tokens).slice(0,-12))delete tokens[key];}
  return original(view,{...options,pvTracking:{...context,token}},(err,html)=>{
   if(!err&&req.method==='GET'&&!(req.originalUrl||req.path).startsWith('/admin')){
    void record(req,'page_view',context);
    if(options.selection){void record(req,'checkout_view',context);void record(req,'checkout_step_view',context);if(context.stage==='payment')void record(req,'payment_step_view','payment_completed_view','checkout_continue',context);
     if(/^(completed|succeeded)$/i.test(options.selection.paymentStatus||options.selection.receipt?.paymentStatus||''))void record(req,'payment_completed_view',context);
     const status=String(options.selection.receipt?.status||'').toUpperCase();
     if(/^(CONFIRMED|TICKETED|ISSUED|BOOKED|SUCCESS|COMPLETED)$/.test(status))void record(req,'booking_confirmed_view',context);
     else if(/PENDING|PROCESSING|UNCONFIRMED/.test(status))void record(req,'booking_pending_view',context);
    }
    if((req.originalUrl||((req.baseUrl||'')+req.path)).split('?')[0].toLowerCase()==='/todolist')void record(req,'todo_view',context);
    if(context.kind==='flight'&&options.result||context.kind==='hotel'&&Array.isArray(options.hotels))void record(req,'search_results_view',context);
   }
   if(callback)return callback(err,html);if(err)return next(err);res.send(html);
  });
 };next();
}
const router=require('express').Router();
router.post('/activity/events',require('express').json({limit:'2kb'}),async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.get('sec-fetch-site')==='cross-site'||req.get('origin')!=='https://www.petvoyage.ai'&&req.get('origin')!=='https://petvoyage.ai')return res.sendStatus(403);
 const body=req.body||{},context=req.session?.pvAnalyticsTokens?.[body.token];
 if(!context||Date.now()-context.at>6*3600000||!EVENTS.has(body.event))return res.sendStatus(400);
 const rate=req.session.pvAnalyticsRate||{at:Date.now(),n:0};if(Date.now()-rate.at>60000){rate.at=Date.now();rate.n=0;}req.session.pvAnalyticsRate=rate;if(++rate.n>100)return res.sendStatus(429);
 await record(req,body.event,context);res.sendStatus(204);
});
router.get('/admin/booking-analytics',require('../middleware').ensureAdmin,async(req,res,next)=>{try{
 const days=[7,30,90].includes(Number(req.query.days))?Number(req.query.days):7;
 const mode=['customer','test','internal'].includes(req.query.mode)?req.query.mode:'customer';
 const kind=KINDS.has(req.query.kind)?req.query.kind:null;const start=new Date();start.setUTCHours(0,0,0,0);start.setUTCDate(start.getUTCDate()-days+1);
 const match={day:{$gte:start},mode,...(kind?{kind}:{})};
 const rows=await Metric.aggregate([{$match:match},{$group:{_id:{event:'$event',kind:'$kind',stage:'$stage'},count:{$sum:'$count'},sessions:{$sum:'$sessions'}}},{$sort:{'_id.kind':1,'_id.event':1,'_id.stage':1}}]);
 res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'});
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 res.type('html').send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Booking activity | PetVoyage</title><style>body{font:16px system-ui;color:#17333f;background:#f3faf8;margin:0}main{max-width:1100px;margin:auto;padding:24px}a{color:#176b70}form{display:flex;gap:16px;flex-wrap:wrap}select,button{font:inherit;padding:12px;border:1px solid #8badaa;border-radius:8px}button{background:#176b70;color:white}table{border-collapse:collapse;width:100%;background:white}td,th{text-align:left;padding:12px;border-bottom:1px solid #d4e4e1}.table{overflow:auto}</style><main><a href="/admin">← Admin</a><h1>PetVoyage booking activity</h1><p>Tracking begins November 22, 2026. UTC calendar days. No names, email addresses, booking codes or full URLs are collected.</p><form><label>Activity <select name="mode">${['customer','test','internal'].map(v=>`<option ${mode===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Pages <select name="kind"><option value="">All</option>${[...KINDS].map(v=>`<option ${kind===v?'selected':''}>${v}</option>`).join('')}</select></label><label>Days <select name="days">${[7,30,90].map(v=>`<option ${days===v?'selected':''}>${v}</option>`).join('')}</select></label><button>Show activity</button></form><p>These are event counts, not a person-by-person conversion funnel. Session counts are summed daily per event and stage. Returning on another day or device can count again. “Booking confirmed view” requires a confirmed provider status; it is not an accounting total. Payment step views do not mean payment succeeded. Customer excludes signed-in admins and configured internal IP addresses; test uses sandbox inventory.</p><div class="table"><table><thead><tr><th>Page type</th><th>Action</th><th>Step</th><th>Events</th><th>Daily sessions</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${esc(r._id.kind)}</td><td>${esc(r._id.event.replaceAll('_',' '))}</td><td>${esc(r._id.stage)}</td><td>${r.count}</td><td>${r.sessions}</td></tr>`).join('')||'<tr><td colspan="5">No activity recorded for this filter yet.</td></tr>'}</tbody></table></div></main></html>`);
 }catch(err){next(err);}});
module.exports={middleware,router,clean,contextFor,record,EVENTS};


