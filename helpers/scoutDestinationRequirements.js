'use strict';
// Country evidence is displayed directly; a short AI summary must not replace it.
const categories=[
 ['eligibility','Entry eligibility, age & travel history'],
 ['breeds','Breed & species restrictions'],
 ['identification','Microchip & identification'],
 ['vaccinations','Vaccinations, immunisations & shots'],
 ['testing','Blood tests & waiting periods'],
 ['parasites','Parasite treatments'],
 ['certificates','Health certificates & endorsements'],
 ['permits','Permits, applications & declarations'],
 ['quarantine','Quarantine, isolation & official holds'],
 ['arrival','Approved entry points & arrival inspections'],
 ['transit','Transit & return requirements'],
 ['additional','Other destination conditions']
];
const groups={eligibility:/eligib|origin|residen|age|young|commercial|ownership|number of|allowance/i,breeds:/breed|prohibit|banned|hybrid|dangerous|species restriction/i,identification:/microchip|identification|tattoo|transponder/i,vaccinations:/vaccin|immuni|rabies/i,testing:/titr|titer|titre|blood|serolog|antibody|waiting/i,parasites:/parasit|tapeworm|echinococcus|deworm|tick|flea|screwworm/i,certificates:/certificat|passport|endorse|veterinar|health document/i,permits:/permit|applicat|declaration|licen[cs]e|authorisation|authorization/i,quarantine:/quarantin|isolat|detention|official hold/i,arrival:/entry point|arrival|inspection|border|customs/i,transit:/transit|return|re.entry/i};
function strings(value){if(typeof value==='string')return value.trim()?[value.trim()]:[];if(Array.isArray(value))return value.flatMap(strings);if(value&&typeof value==='object')return Object.entries(value).filter(([k])=>!['links','sources','_id'].includes(k)).flatMap(([,v])=>strings(v));return [];}
function meaningful(s){return !/^(?:not specified|not provided|unknown|n\/a|none supplied)[.!\s]*$/i.test(s);}
function build(context){
 const country=context.destination||{},pet=context.route?.petType||'pet',buckets=Object.fromEntries(categories.map(([key])=>[key,[]])),seen=new Set();
 function add(key,title,lines){const details=[...new Set(strings(lines).filter(meaningful))].filter(line=>!seen.has(line));details.forEach(line=>seen.add(line));if(details.length){const existing=buckets[key].find(section=>section.title===title);if(existing)existing.details.push(...details);else buckets[key].push({title,details});}}
 function section(value,fallback){for(const [title,data] of Object.entries(value||{})){
  const lines=strings(data).filter(meaningful);if(!lines.length)continue;
  const defaultKey=fallback||Object.entries(groups).find(([,rx])=>rx.test(title))?.[0]||'additional';
  // Each supplied sentence appears once; preserve the original conditions and timing.
  const byKey={};for(const line of lines){
   if(['dog','cat','ferret'].includes(pet)&&/^If traveling with pet birds,/i.test(line))continue;
   const priority=['breeds','parasites','quarantine','permits','testing','arrival','transit','eligibility'];
   const key=priority.find(key=>key==='arrival'?/entry point|inspection|border|customs/i.test(line):key==='eligibility'?/owner|sale|transfer of ownership|more than \d|age|origin country|country.*origin/i.test(line):groups[key].test(line))||defaultKey;
   (byKey[key]||=[]).push(line);
  }for(const [key,detail] of Object.entries(byKey))add(key,title,detail);
  if(fallback&&!byKey[fallback])add(fallback,title,['Related conditions appear under '+Object.keys(byKey).map(key=>categories.find(([id])=>id===key)[1]).join('; ')+'.']);
 }}
 if(country.speciesCategory&&country.requirements){const r=country.requirements;
  add('identification','Identification',r.microchip);section(r.vaccinations,'vaccinations');section(r.certifications,'certificates');section(r.moreInfo,null);
  for(const [key,value] of Object.entries(r))if(!['microchip','vaccinations','certifications','moreInfo','links','_id'].includes(key))section({[key]:value},null);
  for(const [title,condition] of Object.entries(country.originRequirements||{})){
   const applies=condition.appliesTo||[];if(applies.length&&!applies.includes(pet))continue;
   add('eligibility',title,condition.details);
   for(const [key,rx] of Object.entries(groups))if(rx.test(title))add(key,title,condition.details);
  }
 }
 return {version:1,petType:pet,origin:context.route?.origin||'',destination:country.name||context.route?.destination||'',speciesCategory:country.speciesCategory||null,recordUpdatedAt:country.recordUpdatedAt||null,
  coverage:'Policy-record checklist; not a new live source check. A missing rule does not mean there is no requirement or restriction.',
  items:categories.map(([key,label])=>({key,label,status:buckets[key].length?'record_details':'not_established',sections:buckets[key],gap:buckets[key].length?'':`The available ${pet} policy record does not establish this requirement for your route. Confirm it with the destination authority before booking.`})),sources:country.sources||[]};
}
module.exports={build,categories,strings};
