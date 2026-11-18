const fs=require('node:fs'),path=require('node:path'),mongoose=require('mongoose');
require('dotenv').config({path:path.join(__dirname,'../../../.env')});
const prior='If returning to GB on the same Animal Health Certificate (AHC) issued in GB to travel to the EU: you can use it to re-enter GB within its validity (up to 4 months)';
const corrected='Returning to Great Britain from the EU or another Part 1 listed country with an AHC issued in Great Britain for EU travel: the return period is up to six months while the certificate and rabies vaccination remain valid. Confirm the certificate expiry date with your official veterinarian and carrier.';
const source='https://www.gov.uk/government/publications/pet-travel-checks-on-pets-by-transport-carriers/pet-travel-checks-on-pets-by-transport-carriers#animal-health-certificate-ahc';
(async()=>{
 await mongoose.connect(process.env.MONGODB_URI||process.env.mongoKey);
 const collection=mongoose.connection.collection('country_regulations_list'),id=new mongoose.Types.ObjectId('683e5912b79630f0ecd137d9'),doc=await collection.findOne({_id:id});
 if(!doc||doc.destinationCountry!=='Great Britain (England, Scotland, Wales)')throw Error('Country record changed; stop.');
 const filter={_id:id},set={},before={id:String(id),country:doc.destinationCountry,updatedAt:doc.updatedAt||null,officialLinks:doc.officialLinks||[],sourceLastModifiedNote:doc.sourceLastModifiedNote||'',requirements:{}};
 for(const pet of ['dog','cat','ferret']){
  const field='regulationsByPetType.'+pet+'.certifications.Pet travel document.requirements';
  const requirements=doc.regulationsByPetType?.[pet]?.certifications?.['Pet travel document']?.requirements;
  if(!Array.isArray(requirements)||requirements.filter(r=>r===prior).length!==1)throw Error('Expected prior wording missing for '+pet+'; stop.');
  before.requirements[field]=requirements;filter[field]=requirements;set[field]=requirements.map(r=>r===prior?corrected:r);
 }
 const home=process.env.HOME||require('node:os').homedir(),rollback=path.join(home,'petvoyage-rollback','gb-ahc-2026-11-18');fs.mkdirSync(rollback,{recursive:true,mode:0o700});
 const file=path.join(rollback,'before.json');if(fs.existsSync(file))throw Error('Rollback already exists; inspect prior run rather than repeating.');
 fs.writeFileSync(file,JSON.stringify(before,null,2),{mode:0o600});
 set.updatedAt=new Date();set.sourceLastModifiedNote=(doc.sourceLastModifiedNote?doc.sourceLastModifiedNote+'\n':'')+'Partial review 18 November 2026: GB-issued AHC return-duration statement corrected for dogs, cats and ferrets. Current GOV.UK carrier guidance updated 1 October 2026 and consumer guidance both describe six months; certificate/rabies expiry must be checked. Other requirements were not fully revalidated in this change.';
 const update={$set:set};
 if(!(doc.officialLinks||[]).some(l=>l.url===source))update.$addToSet={officialLinks:{name:'GOV.UK: AHC checks for pets returning to Great Britain',url:source}};
 const result=await collection.updateOne(filter,update);if(result.modifiedCount!==1)throw Error('Concurrent change detected; no update applied.');
 const after=await collection.findOne({_id:id});
 for(const pet of ['dog','cat','ferret'])if(!after.regulationsByPetType[pet].certifications['Pet travel document'].requirements.includes(corrected))throw Error('Readback verification failed.');
 fs.writeFileSync(path.join(__dirname,'publication.json'),JSON.stringify({status:'PUBLISHED',checkedAt:new Date().toISOString(),country:doc.destinationCountry,route:'EU or other Part 1 listed country to Great Britain, using a GB-issued AHC originally issued for EU travel',species:['dog','cat','ferret'],prior,corrected,source,sourceUpdated:'2026-10-01',effectiveDate:null,uncertainty:'Official pages describe issue-date versus EU-entry-date anchors differently. No exact calculated expiry is published here; use the certificate and official veterinarian/carrier confirmation. The common six-month duration and rabies validity condition are the scoped correction.',rollback,sourceCommitAtPreparation:'775e51eefbf789cde15133737d0d025be407be89',scope:'Three requirement entries in one public regulation record; no customer data or other country rules changed.',liveVerification:'pending'},null,2));
 console.log(JSON.stringify({status:'PUBLISHED',species:['dog','cat','ferret'],rollback}));
 await mongoose.disconnect();
})().catch(async error=>{console.error(error.message);await mongoose.disconnect().catch(()=>{});process.exit(1)});
