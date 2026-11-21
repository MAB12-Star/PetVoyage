(()=>{
 const root=document.querySelector('[data-policy-modes]'),tabs=[...document.querySelectorAll('[data-policy-tab]')];if(!root||!tabs.length)return;
 const panels=[...root.querySelectorAll('.pv-policy-mode')];
 const bar=tabs[0].parentElement;bar.setAttribute('role','tablist');bar.setAttribute('aria-label','Pet travel method');
 for(const tab of tabs){tab.setAttribute('role','tab');tab.id='tab-'+tab.dataset.policyTab;tab.setAttribute('aria-controls',tab.dataset.policyTab);}
 for(const panel of panels){panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby','tab-'+panel.id);panel.tabIndex=0;}
 function activate(id,focus=false){
  if(!panels.some(p=>p.id===id))id=panels[0].id;
  for(const panel of panels)panel.hidden=panel.id!==id;
  for(const tab of tabs){const selected=tab.dataset.policyTab===id;tab.setAttribute('aria-selected',String(selected));tab.tabIndex=selected?0:-1;if(selected&&focus)tab.focus();}
  const form=document.getElementById('policy-currency')?.form;if(form){let input=form.querySelector('[name=mode]');if(!input){input=document.createElement('input');input.type='hidden';input.name='mode';form.append(input);}input.value=id;}
 }
 function navigate(id,focus){activate(id,focus);history.replaceState(null,'','#'+id);}
 tabs.forEach((tab,index)=>{tab.addEventListener('click',event=>{event.preventDefault();navigate(tab.dataset.policyTab,false);});tab.addEventListener('keydown',event=>{let target;if(event.key==='ArrowRight')target=(index+1)%tabs.length;if(event.key==='ArrowLeft')target=(index+tabs.length-1)%tabs.length;if(event.key==='Home')target=0;if(event.key==='End')target=tabs.length-1;if(target!==undefined){event.preventDefault();navigate(tabs[target].dataset.policyTab,true);}});});
 function hash(){const id=location.hash.slice(1),element=document.getElementById(id);if(panels.some(p=>p.id===id))activate(id);else if(element){for(let node=element.parentElement;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;}}
 activate(location.hash.slice(1)||new URLSearchParams(location.search).get('mode'));hash();window.addEventListener('hashchange',hash);
 document.querySelectorAll('.pv-policy-nav a').forEach(a=>a.addEventListener('click',()=>{const target=document.querySelector(a.getAttribute('href'));if(target?.tagName==='DETAILS')target.open=true;}));
})();
