'use strict';
const assert=require('node:assert/strict'),express=require('express'),session=require('express-session'),vm=require('node:vm'),fs=require('node:fs');
const analytics=require('../helpers/bookingAnalytics');
const model=require('mongoose').model('BookingActivity');let writes=[];model.updateOne=async(...args)=>writes.push(args);model.aggregate=async()=>[];
assert.equal(analytics.contextFor({originalUrl:'/flights/searchFlights?from=PRIVATE',path:'/searchFlights',baseUrl:'/flights',socket:{remoteAddress:'127.0.0.1'}},{}).kind,'flight');
assert.equal(analytics.contextFor({path:'/travel-checkout/example',socket:{remoteAddress:'127.0.0.1'}},{selection:{kind:'hotel',stage:'payment-review',environment:'production'}}).stage,'payment-review');
assert.equal(analytics.clean('email',{kind:'flight',mode:'customer'}),null);
assert.equal(analytics.clean('shop_click',{kind:'email@example.com',mode:'customer'}),null);
assert.deepEqual(analytics.clean('shop_click',{kind:'flight',mode:'customer',stage:'private-code'}),{event:'shop_click',kind:'flight',mode:'customer',stage:'other'});
assert.equal(analytics.contextFor({path:'/hotels',user:{role:'admin'},socket:{remoteAddress:'127.0.0.1'}},{hotelSettings:{environment:'sandbox'}}).mode,'test');
assert.equal(analytics.contextFor({path:'/hotels',user:{role:'admin'},socket:{remoteAddress:'127.0.0.1'}},{}).mode,'internal');
async function main(){
 const app=express();app.use(session({secret:'isolated-analytics-test-only',resave:false,saveUninitialized:false}));
 app.use((req,res,next)=>{res.render=(view,options,cb)=>cb(null,JSON.stringify(options.pvTracking));next();});app.use(analytics.middleware);app.use(analytics.router);
 app.get('/hotels',(req,res)=>res.render('test',{hotelSettings:{environment:'production'},hotels:[]}));
 app.get('/travel-checkout/test',(req,res)=>res.render('test',{selection:{id:'private-booking',kind:'flight',environment:'sandbox',stage:'complete',receipt:{status:'CONFIRMED',reference:'PRIVATEPNR'}}}));
 const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const base='http://127.0.0.1:'+server.address().port;
 try{
  let r=await fetch(base+'/hotels');const cookie=r.headers.get('set-cookie').split(';')[0],ctx=await r.json();assert.equal(ctx.kind,'hotel');assert.equal(ctx.mode,'customer');assert.ok(ctx.token);
  const post=(body,origin='https://www.petvoyage.ai')=>fetch(base+'/activity/events',{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await post({token:ctx.token,event:'room_select',email:'do-not-store@example.com',url:'private-url'})).status,204);
  assert.equal((await post({token:ctx.token,event:'room_select'},'https://attacker.invalid')).status,403);
  assert.equal((await post({token:'invalid',event:'room_select'})).status,400);
  assert.equal((await post({token:ctx.token,event:'email'})).status,400);
  assert.equal((await post({token:ctx.token,event:'planner_submit'})).status,204);
  r=await fetch(base+'/travel-checkout/test');assert.equal((await r.json()).mode,'test');
  assert.ok(writes.some(w=>w[0].event==='booking_confirmed_view'&&w[0].mode==='test'));
  assert.ok(writes.some(w=>w[0].event==='search_results_view'&&w[0].kind==='hotel'));
  assert.ok(!JSON.stringify(writes).includes('PRIVATEPNR'));assert.ok(!JSON.stringify(writes).includes('private-booking'));assert.ok(!JSON.stringify(writes).includes('do-not-store'));
  const listeners={},sent=[];const script={dataset:{token:'test-token',kind:'hotel'}};
  class TestForm{constructor(){this.action='https://www.petvoyage.ai/plan/start';}matches(){return false;}}
  const document={querySelector:()=>script,addEventListener:(event,fn)=>listeners[event]=fn};
  vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../public/booking-activity.js'),'utf8'),{document,location:{href:'https://www.petvoyage.ai/hotels',origin:'https://www.petvoyage.ai',pathname:'/hotels'},URL,HTMLFormElement:TestForm,fetch:(_url,options)=>{sent.push(JSON.parse(options.body));return Promise.resolve();}});
  const link=href=>({getAttribute:()=>href,matches:()=>false});
  for(const href of ['/travel-checkout/private-id','/airlines/delta-air-lines','/country/mexico','/toDoList','https://petsvoyage.myshopify.com/products/cat'])listeners.click({target:{closest:()=>link(href)}});
  assert.deepEqual(sent.map(s=>s.event),['room_select','airline_policy_click','country_policy_click','todo_click','shop_click']);
  listeners.submit({target:new TestForm()});
  assert.equal(sent.at(-1).event,'planner_submit');
  listeners.click({target:{closest:()=>({matches:s=>s==='[data-pet-setup]',getAttribute:()=>null})}});
  assert.equal(sent.at(-1).event,'pet_setup_click');
  assert.ok(!JSON.stringify(sent).includes('private-id'));console.log('PASS: allowed events, context separation, same-origin/token checks, confirmation status, privacy, and client link tracking');
 }finally{server.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});

