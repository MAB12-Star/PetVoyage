// Append only; never move, replace or remove existing board tasks.
const {createHash}=require('node:crypto');
function escape(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function addItineraryTasks(user,value){
 if(value.todoSync)return value.todoSync;
 const route=[value.plan.origin,value.plan.destination].filter(Boolean).join(' → ');
 const label=[route,value.plan.destinationCity,value.plan.destinationAirport,value.plan.petType==='dog-and-cat'?'Dog and cat':value.plan.petType,value.plan.departureDate].filter(Boolean).join(' · ');
 const raw=(value.result.timeline||[]).slice(0,25).map(t=>({text:[t.when,t.action].filter(Boolean).join(': ')}));
 raw.push(...(value.result.questions||[]).slice(0,value.plan.petType==='dog-and-cat'?20:15).map(q=>({text:'Confirm: '+q})));
 raw.push({text:value.plan.petType==='dog-and-cat'?'Find a vet and confirm travel certificates and appointment timing for both your dog and your cat.':'Find a vet and confirm required travel certificates and appointment timing.'});
 for(const task of value.preparation?.tasks||[])raw.push({text:task.title,deadline:task});
 for(const missing of value.preparation?.missing||[])raw.push({text:'Timing to confirm: '+missing});
 if(!user.toDoList)user.toDoList=new Map();
 const all=[...user.toDoList.values()].flat(),seen=new Set(all),ids=new Set(all.flatMap(t=>[...String(t).matchAll(/data-pv-itinerary-task="([a-f0-9]{32})"/g)].map(m=>m[1]))),pending=user.toDoList.get('To-Do')||[];let added=0,skipped=0;
 const scope=JSON.stringify([value.plan.origin,value.plan.destination,value.plan.destinationCity||'',value.plan.destinationAirport||'',value.plan.petType,value.plan.departureDate||'',value.plan.returnDate||'',value.plan.airlineId||'']);
 for(const item of raw){if(typeof item.text!=='string'||!item.text.trim())continue;const text=item.text.slice(0,1500),legacy=escape(label+' — '+text),id=createHash('sha256').update(scope+'|'+(item.deadline?.key||text.trim().replace(/\s+/g,' ').toLowerCase())).digest('hex').slice(0,32);if(ids.has(id)||seen.has(legacy)){skipped++;continue;}let html='<span data-pv-itinerary-task="'+id+'">'+legacy+'</span>';if(item.deadline){const d=item.deadline;html+='<br><small>Planning window: '+escape(d.windowStart)+' through '+escape(d.due)+'. Source checked '+escape(d.checkedAt)+'.</small><br>'+escape(d.detail)+' <a href="'+escape(d.sourceUrl)+'" target="_blank" rel="noopener noreferrer">Official timing source</a>';}pending.push(html);ids.add(id);seen.add(legacy);added++;}
 user.toDoList.set('To-Do',pending);user.markModified('toDoList');value.todoSync={added,skipped,at:new Date().toISOString()};return value.todoSync;
}
module.exports={addItineraryTasks};