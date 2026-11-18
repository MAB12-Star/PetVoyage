// Dry run by default. Only the dedicated petFeeSchedule field is changed.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
require('dotenv').config({quiet:true});
const mongoose=require('mongoose'),Airline=require('../models/airline');
const ScheduleValidation=mongoose.model('PetFeeImportValidation',require('../models/airlinePetFees'));
const digest=value=>crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
function validate(schedule){
  if(!schedule||schedule.version!==1)throw Error('Fee schedule version missing');
  if(!['verified','partial','calculator_required','quote_required','unresolved','identity_review_required','not_reviewed'].includes(schedule.status))throw Error('Invalid research status');
  if(schedule.status!=='not_reviewed'&&!schedule.checkedAt)throw Error('Checked date required');
  if(!Array.isArray(schedule.fees)||!Array.isArray(schedule.notes)||!Array.isArray(schedule.sourceUrls))throw Error('Expected arrays');
  if(['not_reviewed','identity_review_required','unresolved'].includes(schedule.status)&&schedule.fees.some(f=>['fixed','estimate','range','from','ceiling','addon'].includes(f.priceType)))throw Error('Unverified numerical fee');
  for(const url of schedule.sourceUrls){const u=new URL(url);if(u.protocol!=='https:'||u.username||u.password)throw Error('Unsafe evidence URL');}
  for(const fee of schedule.fees){
    if(!['cabin','hold','cargo'].includes(fee.mode)||!['fixed','estimate','range','from','ceiling','quote','calculator','addon'].includes(fee.priceType))throw Error('Invalid fee rule');
    if(!schedule.sourceUrls.includes(fee.sourceUrl))throw Error('Fee source not in reviewed sources');
    if(!fee.routeScope||!fee.basis||!Array.isArray(fee.conditions))throw Error('Missing fee scope');
    const priced=['fixed','estimate','range','from','ceiling','addon'].includes(fee.priceType);
    if(priced&&!(fee.currency||fee.currencies?.length))throw Error('Missing currency');
    if(fee.currency&&!/^[A-Z]{3}$/.test(fee.currency)||fee.currencies?.some(c=>!/^[A-Z]{3}$/.test(c)))throw Error('Invalid currency');
    for(const key of ['amount','minAmount','maxAmount'])if(fee[key]!==undefined&&(!Number.isFinite(fee[key])||fee[key]<0))throw Error('Invalid amount');
    if(fee.priceType==='range'&&(!(fee.minAmount>=0)||!(fee.maxAmount>=fee.minAmount)))throw Error('Invalid range');
    if(['fixed','from','ceiling','addon'].includes(fee.priceType)&&!(fee.amount>=0))throw Error('Missing amount');
    if(fee.priceType==='estimate'&&!(fee.amount>=0)&&!(fee.minAmount>=0&&fee.maxAmount>=fee.minAmount))throw Error('Estimate needs amount or valid range');
    if(!priced&&['amount','minAmount','maxAmount'].some(k=>fee[k]!==undefined))throw Error('Quote/calculator must not imply a fixed price');
  }
}
async function main(){
  const file=process.argv.find(a=>a.startsWith('--file='))?.slice(7);if(!file)throw Error('Supply --file=research.json');
  const apply=process.argv.includes('--apply'),backup=process.argv.find(a=>a.startsWith('--backup='))?.slice(9);
  if(apply&&!backup)throw Error('A rollback directory is required');
  const input=JSON.parse(fs.readFileSync(file,'utf8'));const seen=new Set();
  input.records.forEach(r=>{const identity=r.recordIdType+':'+r.recordId;if(seen.has(identity))throw Error('Duplicate airline');seen.add(identity);validate(r.petFeeSchedule)});
  await mongoose.connect(process.env.mongoKey);
  const changes=[];
  for(const row of input.records){
    const old=await Airline.collection.findOne({_id:row.recordIdType==='string'?row.recordId:new mongoose.Types.ObjectId(row.recordId)});
    if(!old||old.name!==row.name||old.airlineCode!==row.airlineCode)throw Error('Airline identity changed: '+row.name);
    if(digest(old.petFeeSchedule||null)===digest(row.petFeeSchedule))continue;
    const error=new ScheduleValidation(row.petFeeSchedule).validateSync();if(error)throw error;
    changes.push({_id:old._id,name:old.name,airlineCode:old.airlineCode,hadField:Object.hasOwn(old,'petFeeSchedule'),before:old.petFeeSchedule||null,after:row.petFeeSchedule});
  }
  if(apply){
    fs.mkdirSync(backup,{recursive:true,mode:0o700});fs.writeFileSync(path.join(backup,'pet-fee-before-and-after.json'),JSON.stringify(changes,null,2),{mode:0o600,flag:'wx'});
    for(const row of changes){
      const query={_id:row._id,...(row.hadField?{petFeeSchedule:row.before}:{petFeeSchedule:{$exists:false}})};
      const result=await Airline.collection.updateOne(query,{$set:{petFeeSchedule:row.after}});if(result.matchedCount!==1)throw Error('Concurrent update; stop and review '+row.name);
    }
    for(const row of changes){const current=await Airline.collection.findOne({_id:row._id});if(digest(current.petFeeSchedule)!==digest(row.after))throw Error('Readback mismatch '+row.name)}
  }
  const statuses={};for(const r of input.records)statuses[r.petFeeSchedule.status]=(statuses[r.petFeeSchedule.status]||0)+1;
  console.log(JSON.stringify({mode:apply?'published':'dry-run',records:input.records.length,changes:changes.length,statuses,numericalRules:input.records.flatMap(r=>r.petFeeSchedule.fees).filter(f=>['fixed','estimate','range','from','ceiling','addon'].includes(f.priceType)).length,verifiedReadback:apply}));
  await mongoose.disconnect();
}
if(require.main===module)main().catch(async error=>{console.error(error.message);await mongoose.disconnect();process.exitCode=1});
module.exports={validate};
