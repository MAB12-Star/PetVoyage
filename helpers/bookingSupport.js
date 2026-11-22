'use strict';
const {randomUUID,createHash,timingSafeEqual}=require('node:crypto'),mongoose=require('mongoose');
const validEmail=v=>typeof v==='string'&&v.length<=254&&!/[\r\n,<>;]/.test(v)&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const same=(a,b)=>{if(typeof a!=='string'||typeof b!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);};
const publicError=message=>Object.assign(Error(message),{public:true});
const digest=v=>createHash('sha256').update(v).digest('hex');
function create(deps={}){
 const store=deps.store||require('./travelCheckoutStore'),configuration=deps.configuration||require('./tripEmail').configuration,outbox=()=>deps.outbox||mongoose.connection.collection('trip_email_outbox');
 async function queue(item,user,question,token){
  if(item.environment!=='production'||item.rehearsalId)throw publicError('Test bookings cannot send real support requests.');
  if(!validEmail(user.email))throw publicError('Update your account email before sending a support request.');
  const config=await configuration();if(!config)throw publicError('Sending is temporarily unavailable. Please email admin@petvoyage.ai directly.');
  const id=digest(item.owner+'|'+item.id+'|booking-help|'+token);
  const text=['Cancellation / refund support inquiry — no cancellation has been submitted by this request.','Customer account email: '+user.email,'Booking type: '+item.kind,'Provider reference: '+String(item.receipt?.reference||'Not supplied').replace(/[\r\n]/g,' '),'Provider booking ID: '+String(item.receipt?.id||'Not supplied').replace(/[\r\n]/g,' '),'Current status: '+String(item.receipt?.status||'Not supplied').replace(/[\r\n]/g,' '),'Staff booking review: https://www.petvoyage.ai/admin/travel-checkout/'+encodeURIComponent(item.id),'Customer question:',question].join('\n\n');
  const message={to:'admin@petvoyage.ai',replyTo:user.email,subject:'PetVoyage cancellation help · '+String(item.receipt?.reference||item.id).replace(/[\r\n<>]/g,' ').slice(0,100),text};
  const payload=await store.encrypt({id,owner:String(item.owner),environment:'production',kind:item.kind,message});
  await outbox().updateOne({_id:id},{$setOnInsert:{owner:String(item.owner),environment:'production',kind:item.kind,payload,status:'queued',attempts:0,createdAt:new Date(),nextAttemptAt:new Date()}},{upsert:true});return id;
 }
 async function handle(req,res,next){
  res.set({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'same-origin'});let item,leased=false;
  const token=()=>typeof req.body?.requestToken==='string'&&/^[a-f0-9-]{36}$/i.test(req.body.requestToken)?req.body.requestToken:randomUUID();
  const render=(error='',question='')=>res.render('experience/bookingSupport',{title:'Cancellation help | PetVoyage',robots:'noindex, nofollow',item,requestToken:token(),question,supportError:error,accountEmail:req.user.email,supportContact:require('./bookingSupportLink').build(item)});
  try{
   if(!req.user)return res.sendStatus(401);item=await store.get(req.params.id,req.user._id);if(!item)return res.sendStatus(404);
   if(req.method!=='POST')return render();
   if(req.get('sec-fetch-site')==='cross-site'||req.get('origin')&&req.get('origin')!=='https://www.petvoyage.ai'||!same(req.body?.csrf,item.csrf))return res.sendStatus(403);
   const question=typeof req.body.message==='string'?req.body.message.trim():'';
   if(question.length<10||question.length>1500)return render('Please enter a question between 10 and 1,500 characters.',question.slice(0,1500));
   if(!/^[a-f0-9-]{36}$/i.test(req.body.requestToken||''))return res.sendStatus(400);
   item=await store.claim(item.id,req.user._id);if(!item)return res.status(409).send('Your booking is being updated. Try again shortly, or email admin@petvoyage.ai.');leased=true;
   const id=digest(item.owner+'|'+item.id+'|booking-help|'+req.body.requestToken);
   if(item.supportHelp?.id===id){req.flash('success','Your help request is already saved. We will reply to your account email.');return res.redirect(303,'/travel-checkout/'+item.id+'/help');}
   if(Date.now()-Date.parse(item.supportHelp?.at||0)<300000)return render('A help request was recently saved. Please wait five minutes before sending another.',question);
   await queue(item,req.user,question,req.body.requestToken);
   item.supportHelp={id,at:new Date().toISOString()};await store.save(item);
   req.flash('success','Your cancellation help request is saved for PetVoyage. We will reply to your account email. This has not cancelled your booking.');return res.redirect(303,'/travel-checkout/'+item.id+'/help');
  }catch(error){if(item)return render(error.public?error.message:'Your request could not be saved. Try again, or email admin@petvoyage.ai directly.');next(error);}finally{if(leased)await store.release(item);}
 }
 return {handle,queue};
}
module.exports={create,validEmail};
