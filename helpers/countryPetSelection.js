'use strict';
const {speciesKey}=require('./journeyPlanner');
const slug=value=>String(value||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
function resolve(doc,requested){
 const keys=Object.keys(doc?.regulationsByPetType||{}),value=String(requested||'').trim(),normalized=slug(value);
 const exact=keys.find(key=>slug(key)===normalized);if(exact)return exact;
 if(['dog','cat','bird','ferret','other','reptile'].includes(normalized))return speciesKey(doc,normalized)||keys[0];
 return keys[0];
}
module.exports={resolve};
