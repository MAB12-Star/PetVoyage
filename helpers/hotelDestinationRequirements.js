'use strict';
const Country=require('../models/countryPetRegulationList');
const lookups=require('./travelLookups');
const cheerio=require('cheerio');
const plain=value=>cheerio.load(String(value||'')).text().replace(/\s+/g,' ').trim();
const entries=value=>value instanceof Map?[...value.entries()]:Object.entries(value||{});
const useful=value=>{const text=plain(value);return /^not specified\.?$/i.test(text)?'':text;};
async function build(item){
 if(item.kind!=='hotel'||item.stage!=='review'||item.receipt||!item.selectedPets?.length)return null;
 const fallback={country:'',groups:[],originRules:[],links:[],available:false};
 try{
  const detail=(await lookups.get(item.environment,'hotel',{hotelId:item.hotelId},180000)).data||{};
  const raw=String(detail.country||'').trim();
  const country=/^[a-z]{2}$/i.test(raw)?new Intl.DisplayNames(['en'],{type:'region'}).of(raw.toUpperCase()):raw;
  if(!country)return fallback;
  const record=await Country.findOne({destinationCountry:country}).lean();
  const result={...fallback,country,links:[{label:country+' pet entry requirements',url:'/country/'+encodeURIComponent(country)}]};
  if(!record)return result;
  const pets=[...new Set((item.selectedPets||[]).map(p=>String(p.species||'').toLowerCase()).filter(Boolean))];
  for(const [species,regulations]of entries(record.regulationsByPetType)){
   if(pets.length&&!pets.some(p=>new RegExp('\\b'+p.replace(/[^a-z]/g,'')+'s?\\b','i').test(species)))continue;
   const sections=[];
   for(const section of ['vaccinations','certifications','moreInfo'])for(const [name,detail]of entries(regulations[section])){
    const description=useful(detail.description),requirements=(detail.requirements||[]).map(useful).filter(Boolean);
    if(description||requirements.length)sections.push({name,description,requirements});
   }
   const microchip=useful(regulations.microchip);if(microchip)sections.push({name:'Identification',description:microchip,requirements:[]});
   if(sections.length)result.groups.push({species,sections});
   for(const link of regulations.links||[])if(/^https:\/\//.test(link.url||''))result.links.push({label:link.name,url:link.url});
  }
  for(const [name,rule]of entries(record.originRequirements))if(useful(rule.details)&&(!rule.appliesTo?.length||rule.appliesTo.some(species=>pets.includes(String(species).toLowerCase()))))result.originRules.push({name,details:useful(rule.details),appliesTo:(rule.appliesTo||[]).join(', ')});
  for(const link of record.officialLinks||[])if(/^https:\/\//.test(link.url||''))result.links.push({label:link.name,url:link.url});
  result.links=[...new Map(result.links.map(l=>[l.url,l])).values()];result.available=!!result.groups.length;return result;
 }catch{return fallback;}
}
module.exports={build};
