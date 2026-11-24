'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../public/journey-planner.js'),'utf8');
class Element{constructor(tag){this.tag=tag;this.children=[];this.classList={add(){}};}append(...items){this.children.push(...items);}replaceChildren(...items){this.children=items;}setAttribute(){} }
async function run(response){const status=new Element('div'),root=new Element('div');const input={textContent:JSON.stringify({plan:{origin:'United States',destination:'Australia',petType:'dog'}})};let requests=0;
 vm.runInNewContext(source,{PVJourneyOverview:require('../public/journey-overview'),URLSearchParams,URL,JSON,Date,encodeURIComponent,location:{hash:'',reload(){}},document:{getElementById:id=>({'journey-input':input,'journey-status':status,'journey-result':root}[id]||null),createElement:tag=>new Element(tag),querySelectorAll:()=>[]},fetch:async()=>{requests++;if(response instanceof Error)throw response;return response;}});
 await new Promise(resolve=>setImmediate(resolve));const texts=node=>[node.textContent||'',...node.children.flatMap(texts)].join(' ');
 return {status:texts(status),text:texts(root),root,requests};}
(async()=>{
 for(const response of [{ok:false,status:502,json:async()=>{throw new SyntaxError('The string did not match the expected pattern.');}},new Error('Failed to fetch'),{ok:true,json:async()=>null}]){const out=await run(response);assert.match(out.status,/temporarily unavailable/);assert.match(out.status,/trip details are still here/);assert.doesNotMatch(out.status,/expected pattern|Failed to fetch/);assert.equal(out.requests,1);const links=[];const walk=n=>{if(n.href)links.push(n.href);n.children.forEach(walk);};walk(out.root);assert(links.includes('/country/Australia'));}
 const ready=await run({ok:true,json:async()=>({plan:{petType:'dog'},result:{summary:'Fixture trip',questions:['Confirm transit rules.'],packing:[],timeline:[{when:'Before booking',action:'Confirm pet space'}]},sources:[],generatedAt:'2026-11-24T00:00:00Z'})});assert.match(ready.text,/Start here/);assert.match(ready.text,/Add a departure date/);assert.match(ready.text,/Confirm transit rules/);assert.match(ready.text,/See preparation steps/);
 const invalid=await run({ok:false,json:async()=>({error:'Choose a listed origin and destination.'})});assert.match(invalid.status,/Choose a listed origin/);
 console.log('PASS HTML 502/Safari JSON failure, offline fetch, invalid payload and validation response; country fallback preserved and no automatic paid retry.');
})().catch(e=>{console.error(e);process.exitCode=1;});
