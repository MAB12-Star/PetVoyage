'use strict';
const planningForm=document.getElementById('personal-plan-form');
if(planningForm)planningForm.addEventListener('submit',async event=>{
  event.preventDefault();
  if(!planningForm.reportValidity())return;
  const button=planningForm.querySelector('button'),error=document.getElementById('plan-error');
  button.disabled=true;error.hidden=true;
  try{
    const response=await fetch(planningForm.action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(new FormData(planningForm)))});
    const data=await response.json();
    if(!response.ok||!data.ok)throw Error(data.error||'Unable to send. Please email admin@petvoyage.ai.');
    planningForm.hidden=true;
    const success=document.getElementById('plan-success');success.hidden=false;success.focus();
    // Count only a server-accepted request. Never send the submitted personal details.
    try{
      if(typeof window.gtag==='function')window.gtag('event','conversion',{
        send_to:'AW-17412892369/AcjmCOithMYdENHNju9A',
        value:0,currency:'USD',transaction_id:data.reference
      });
    }catch{/* Analytics must never turn an accepted inquiry into a form error. */}
  }catch(e){error.textContent=e.message||'Unable to send. Please email admin@petvoyage.ai.';error.hidden=false;}
  finally{button.disabled=false;}
});
