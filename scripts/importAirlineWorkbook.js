const fs=require('fs'),path=require('path'),crypto=require('crypto');
require('dotenv').config({quiet:true});
const mongoose=require('mongoose'),Airline=require('../models/airline'),{validate}=require('./importPetFeeResearch');
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/gi,'').toLowerCase();
const same=(a,b)=>norm(a)===norm(b);
const feeKey=f=>JSON.stringify([f.mode,f.priceType,f.amount??null,f.minAmount??null,f.maxAmount??null,f.currency||'',f.basis,f.routeScope]);
async function main(){
 const input=process.argv.find(x=>x.startsWith('--file='))?.slice(7),backup=process.argv.find(x=>x.startsWith('--backup='))?.slice(9),apply=process.argv.includes('--apply');
 if(!input||apply&&!backup)throw Error('Supply import plan and an apply rollback directory');
 const plan=JSON.parse(fs.readFileSync(input)),now=plan.reviewedAt,source=plan.sourceWorkbook;
 await mongoose.connect(process.env.mongoKey);
 const documents=await Airline.collection.find({}).toArray(),byId=new Map(documents.map(r=>[typeof r._id+':'+String(r._id),r])),updates=new Map(),created=[],targets=new Map(),heldIdentities=[];
 const idKey=id=>typeof id+':'+String(id);
 const stage=(doc,fields)=>{let item=updates.get(idKey(doc._id));if(!item){item={id:doc._id,before:doc,fields:{}};updates.set(idKey(doc._id),item)}Object.assign(item.fields,fields);};
 const final=doc=>({...doc,...updates.get(idKey(doc._id))?.fields});
 const active=r=>!['archived','blocked'].includes(final(r).identityReview?.status);
 for(const row of plan.identityRows){
  const id=row.recordIdType==='string'?row.recordId:new mongoose.Types.ObjectId(row.recordId),old=byId.get(idKey(id));if(!old)throw Error('Missing legacy airline '+row.oldName);
  if(!same(old.name,row.oldName))throw Error('Legacy identity name changed '+row.oldName);
  if(!String(old.airlineCode||'').startsWith('LEGACY:')&&![row.oldCode,row.proposedCode].map(v=>String(v||'')).includes(String(old.airlineCode||'')))throw Error('Legacy identity code changed '+row.oldName);
  if(row.status!=='verified'){heldIdentities.push({row:row.excelRow,code:row.proposedCode,name:row.proposedName});continue;}
  const sourceUrls=row.sourceURLs||[],review={...old.identityReview,status:'verified',checkedAt:now,sourceUrls,notes:row.findings.join(' '),workbook:source,identityRow:row.excelRow};
  if(row.disposition.startsWith('Exclude:')){stage(old,{identityReview:{...review,status:'archived',matchingDisposition:row.disposition,legacyAirlineCode:old.identityReview?.legacyAirlineCode||old.airlineCode}});continue;}
  const nameChanged=!same(old.name,row.proposedName),retained=row.disposition==='Existing correction retained'||same(old.name,row.proposedName);
  if(retained){
   if(old.airlineCode!==row.proposedCode)throw Error('Unexpected code change on retained identity '+old.name);
   const policy=plan.mainRows.find(r=>r.code===row.proposedCode&&same(r.name,row.proposedName))?.sources[0];
   stage(old,{identityReview:{...review,policyNeedsReview:!!old.identityReview?.policyNeedsReview||!!policy&&policy!==old.petPolicyURL},...(policy?{petPolicyURL:policy}:{})});targets.set(row.proposedCode,old);continue;
  }
  if(!nameChanged)throw Error('Unmapped identity disposition');
  const prior=old.identityReview?.replacementId&&documents.find(d=>String(d._id)===String(old.identityReview.replacementId));
  if(prior){targets.set(row.proposedCode,prior);continue;}
  const collision=documents.find(d=>String(d._id)!==String(old._id)&&d.airlineCode===row.proposedCode);
  if(collision)throw Error('Resolve existing code collision '+row.proposedCode);
  const slug=row.proposedName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  if(documents.some(d=>d.slug===slug)||created.some(d=>d.slug===slug))throw Error('Resolve slug collision '+slug);
  const mainRow=plan.mainRows.find(r=>r.code===row.proposedCode),officialUrl=mainRow?.sources[0]||'';
  const doc={_id:new mongoose.Types.ObjectId(),airlineCode:row.proposedCode,name:row.proposedName,slug,petPolicyURL:officialUrl,identityReview:{...review,policyNeedsReview:true,legacyRecordId:String(old._id),operatorMatchRequired:['2F','TI'].includes(row.proposedCode),operatorAliases:[row.proposedName],providedICAO:row.proposedICAO||'',matchingDisposition:row.disposition},reviews:[],ImprovedPetPolicySummary:'Current airline identity verified. Pet acceptance must be confirmed for the actual operating flight, route and travel method. Source-linked fee references are available in Scout.',petFeeSchedule:{version:1,status:'unresolved',checkedAt:now,sourceUrls:mainRow?.sources||[],notes:[mainRow?.notes||'Current numerical pet fee needs airline confirmation.'],fees:[],reviewMethod:'user_supplied_workbook',researchBatch:'returned-workbook-2026-11-18'}};
  created.push(doc);targets.set(row.proposedCode,doc);
  stage(old,{airlineCode:'LEGACY:'+String(old.identityReview?.legacyAirlineCode||old.airlineCode)+':'+String(old._id),identityReview:{...old.identityReview,status:'archived',checkedAt:now,legacyAirlineCode:old.identityReview?.legacyAirlineCode||old.airlineCode,replacementId:String(doc._id),replacementSlug:slug,sourceUrls,notes:'Historical entity preserved. Current operating-code owner stored separately from returned workbook.',workbook:source}});
 }
 for(const r of documents)if(active(r)&&!targets.has(final(r).airlineCode))targets.set(final(r).airlineCode,r);
 const groups=new Map();for(const row of plan.acceptedFeeRows){if(!groups.has(row.code))groups.set(row.code,[]);groups.get(row.code).push(row);}
 let importedRows=0;const heldFees=[];
 for(const [code,rows] of groups){const original=targets.get(code);if(!original||!active(original)){heldFees.push(...rows.map(r=>({row:r.row,code,reason:'No verified active carrier identity'})));continue;}
  const doc=final(original),oldSchedule=doc.petFeeSchedule||{},fees=[...(oldSchedule.fees||[])];
  for(const row of rows){const at=fees.findIndex(f=>feeKey(f)===feeKey(row.fee));if(at>=0)fees[at]=row.fee;else fees.push(row.fee);importedRows++;}
  const mainRow=plan.mainRows.find(r=>r.code===code),sourceUrls=[...new Set([...(oldSchedule.sourceUrls||[]),...(mainRow?.sources||[]),...rows.flatMap(r=>r.sources)])];
  const notes=[...new Set([...(oldSchedule.notes||[]),...(mainRow?.notes?[mainRow.notes]:[]),'Returned workbook reviewed November 18, 2026. Estimates, historical prices, currency assumptions and fee components retain their qualifications. Airline confirmation required.'])];
  const priced=fees.some(f=>['fixed','range','estimate','from','ceiling','addon'].includes(f.priceType));
  const schedule={version:1,status:priced?'partial':fees.some(f=>f.priceType==='calculator')?'calculator_required':'quote_required',checkedAt:now,sourceUrls,notes,fees,reviewMethod:'user_supplied_workbook',researchBatch:'returned-workbook-2026-11-18'};validate(schedule);
  if(created.includes(original))original.petFeeSchedule=schedule;else stage(original,{petFeeSchedule:schedule});
 }
 for(const input of plan.itineraryRules||[]){const original=targets.get(input.code);if(!original||!active(original))continue;const current=final(original),rules=[...(current.petItineraryRules||[])];if(!rules.some(r=>hash(r)===hash(input.rule)))rules.push(input.rule);if(created.includes(original))original.petItineraryRules=rules;else stage(original,{petItineraryRules:rules});}
 // New rows have no legacy policy text or permission flags copied into them.
 const changes=[...updates.values()].filter(x=>Object.entries(x.fields).some(([k,v])=>hash(x.before[k]??null)!==hash(v)));
 for(const d of created)validate(d.petFeeSchedule);
 const report={preparedAt:new Date().toISOString(),mode:apply?'published':'dry-run',modifiedRecords:changes.length,createdCurrentCarriers:created.length,archivedLegacyRecords:changes.filter(x=>x.fields.identityReview?.status==='archived').length,importedFeeRows:importedRows,heldIdentities,heldFeeRows:[...plan.heldRows,...heldFees],created:created.map(d=>({id:String(d._id),name:d.name,code:d.airlineCode,slug:d.slug}))};
 if(apply){
  fs.mkdirSync(backup,{recursive:true,mode:0o700});fs.writeFileSync(path.join(backup,'before-and-after.json'),JSON.stringify({changes,created},null,2),{flag:'wx',mode:0o600});
  for(const c of changes){const result=await Airline.collection.updateOne({_id:c.id,name:c.before.name,airlineCode:c.before.airlineCode,petFeeSchedule:c.before.petFeeSchedule===undefined?{$exists:false}:c.before.petFeeSchedule},{$set:c.fields});if(result.matchedCount!==1)throw Error('Concurrent airline change '+c.before.name);}
  if(created.length)await Airline.collection.insertMany(created,{ordered:true});
  for(const c of changes){const after=await Airline.collection.findOne({_id:c.id});for(const[k,v]of Object.entries(c.fields))if(hash(after[k])!==hash(v))throw Error('Readback mismatch '+c.before.name);for(const[k,v]of Object.entries(c.before))if(!Object.hasOwn(c.fields,k)&&hash(after[k])!==hash(v))throw Error('Unrelated field changed '+c.before.name);}
  for(const d of created){const current=await Airline.collection.findOne({_id:d._id});if(hash(current)!==hash(d))throw Error('Created carrier mismatch '+d.name)}
  const current=await Airline.collection.find({}).toArray();const manifest={version:1,preparedAt:now,scope:'Current carriers and preserved historical identities. Prices are published references or labeled estimates, not pet space or payment confirmation.',records:current.map(r=>({recordId:String(r._id),recordIdType:typeof r._id==='string'?'string':'objectId',name:r.name,airlineCode:r.airlineCode,identityReview:r.identityReview||null,petFeeSchedule:r.petFeeSchedule||{version:1,status:'not_reviewed',sourceUrls:[],notes:['Research pending'],fees:[]}}))};
  fs.writeFileSync('operations/airline-pet-fees.json',JSON.stringify(manifest,null,2)+'\n');
  report.verifiedReadback=true;fs.writeFileSync('operations/RETURNED-AIRLINE-WORKBOOK-2026-11-18.json',JSON.stringify(report,null,2)+'\n');
 }
 console.log(JSON.stringify({...report,created:undefined,heldFeeRows:report.heldFeeRows.length}));await mongoose.disconnect();
}
main().catch(async e=>{console.error(e.message);await mongoose.disconnect();process.exitCode=1});
