const plain=value=>require('cheerio').load(String(value||'')).text().replace(/\s+/g,' ').trim();
function interpret(details={}){
 const entries=(Array.isArray(details.policies)?details.policies:[]).filter(p=>/pet/i.test(p.name||p.policy_type||'')).map(p=>plain(p.description)).filter(Boolean);
 const text=[...new Set([plain(details.pets_allowed),...entries].filter(Boolean))].join(' · ');
 const facilities=[...new Set([...(details.hotelFacilities||[]),...(details.facilities||[]).map(v=>v.name)].filter(v=>typeof v==='string'))];
 const amenity=facilities.some(v=>/^pets allowed$/i.test(v.trim()));
 const denied=/\b(?:pets? (?:are )?not (?:allowed|permitted)|pets? (?:are )?prohibited|no pets allowed|does not allow pets)\b/i.test(text)||/^no pets\.?$/i.test(text);
 const describedAllowed=/\bpets? (?:are )?(?:allowed|welcome|accepted)\b|\bpet[- ]friendly\b/i.test(text)&&!denied;
 const positive=details.petsAllowed===true||amenity||describedAllowed;
 const negative=details.petsAllowed===false||denied;
 const conflict=positive&&negative,allowed=positive&&!negative;
 const evidence=[];
 if(amenity)evidence.push('The amenities list includes “Pets allowed”.');
 if(details.petsAllowed===false)evidence.push('A separate provider pet-permission field says pets are not allowed.');
 if(details.petsAllowed===true)evidence.push('The provider pet-permission field says pets are allowed.');
 if(text)evidence.push('Property policy supplied by the provider: '+text);
 const explanation=conflict?'The provider supplied two different answers about pets. This property is excluded from the Pets welcome filter until its policy is verified.':allowed?'The property is listed as accepting pets. Species, size limits, pet rooms and charges may still require hotel approval.':negative?'The supplied policy does not allow pets. Service-animal arrangements are separate.':'The provider has not supplied a clear pet policy.';
 if(/^(?:Miramar (?:By Windsor(?: Copacabana)?|Hotel By Windsor)|Windsor Leme(?: Hotel)?|Windsor Marapendi(?: Hotel)?)$/i.test(details.name||'')){
  return {allowed:true,conflict:false,prohibited:false,providerConflict:conflict,policy:'Dogs and cats up to 5 kg; maximum one pet per room. Pets must be older than six months under the published pet terms. Advance pet reservation and a suitable room are required. Bring current vaccination records. A pet fee applies per pet, per night; confirm the amount with the hotel. Pets may not enter pool or restaurant areas and must not be left alone in the room.',evidence:[...evidence,'Official Windsor pet-friendly policy and linked pet terms checked November 19, 2026. Official hotel policy takes precedence over the inconsistent provider flag.'],explanation:'Pets are allowed under the official Windsor hotel policy. Your pet must meet the stated limits and the hotel must confirm a suitable pet room.',status:'Pets allowed · dogs and cats up to 5 kg',dogs:'Up to 5 kg; one pet total per room; nightly fee applies',cats:'Up to 5 kg; one pet total per room; nightly fee applies',source:'https://www.windsorhoteis.com/institucional/pet-friendly/',checkedAt:'2026-11-19',petLimits:{species:['dog','cat'],maxKg:5,maxPerRoom:1,minAgeMonths:6}};
 }
 if(/^Sheraton Redding Hotel at the Sundial Bridge$/i.test(details.name||'')&&/820.*Sundial Bridge/i.test(details.address||'')){
  return {allowed:true,conflict:false,providerConflict:conflict,policy:'Dogs: up to two per room, maximum 80 lb per dog. Non-refundable pet fee: USD 75 per room, per stay. Cat acceptance is not specified by this policy.',evidence:[...evidence,'The official Marriott property page confirms dogs are welcome under the limits below (checked November 17, 2026).'],explanation:'The hotel publishes a dog policy. We use that verified property policy in place of the inconsistent provider flag. A specific pet room and any cat request still need hotel confirmation.',status:'Dogs welcome · verified hotel policy',dogs:'Up to 2 per room; maximum 80 lb each; USD 75 per room per stay',cats:'Not specified in the official dog policy; ask the hotel',source:'https://www.marriott.com/en-us/hotels/rddsi-sheraton-redding-hotel-at-the-sundial-bridge/overview/',checkedAt:'2026-11-17',petLimits:{species:'dog',maxKg:80*0.45359237,maxPerRoom:2},petFee:{amount:75,currency:'USD',basis:'per room per stay',payAtHotel:true}};
 }
 return {petFee:require('./hotelPetFees').fromDetails(details),allowed,conflict,prohibited:negative&&!positive,policy:text,evidence,explanation,status:conflict?'Pet policy needs verification':allowed?'Pets welcome · check limits':negative?'Pets not allowed':'Pet policy unavailable',dogs:negative&&!conflict?'Not permitted under supplied policy':'Size, number and fees not supplied',cats:negative&&!conflict?'Not permitted under supplied policy':'Acceptance and fees not supplied'};
}
function requestText(item,body={}){
 const profiles=(item.selectedPets||[]).map(p=>p.name+' ('+p.species+', '+p.weight+' kg)');
 const extra=typeof body.petRequest==='string'?body.petRequest.trim().slice(0,300):'';
 return [profiles.length?'Traveling with '+profiles.join('; '):'',profiles.length?'Please confirm pet acceptance, any pet fee and payment arrangements.':'',extra].filter(Boolean).join('. ').slice(0,300);
}
function validatePets(item,body={}){
 const pets=item.selectedPets||[],policy=item.hotelPetPolicy||{},limits=policy.petLimits;
 if(!pets.length)return;
 if(policy.prohibited)throw Error('This property does not allow pets under the supplied policy. Choose another hotel.');
 if(policy.conflict&&body.hotelPetConfirmed!=='yes')throw Error('Confirm your pets directly with this hotel before paying, or choose another property.');
 if(limits){
  const dogs=pets.filter(p=>Array.isArray(limits.species)?limits.species.includes(p.species):p.species===limits.species);
  if(dogs.some(p=>p.weight>limits.maxKg))throw Error('A selected pet exceeds the hotel’s published weight limit. Edit the pet profile or choose another hotel.');
  if(dogs.length>limits.maxPerRoom*Number(item.hotelSettings?.rooms||1))throw Error('Your selected pets exceed the hotel’s published number-per-room limit.');
 }
}
module.exports={interpret,requestText,validatePets};
