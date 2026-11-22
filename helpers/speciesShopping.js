'use strict';
const base='https://petsvoyage.myshopify.com';
const categories={dog:['Dog travel','dog-travel','DogTravelCollectionV2.jpg?v=1769277903'],cat:['Cat travel','cat-travel','CatTravelCollection.jpg?v=1769277907'],bird:['Bird travel','bird-travel','BirdTravelCollection_1.jpg?v=1769277920'],other:['Other animal travel','other-animal-travel','OtherTravelCollection.jpg?v=1769277913']};
const picks=[
 {handle:'plastic-kennel-airline-approved-dog-small',label:'Rigid travel kennel',species:['dog','cat'],modes:['hold','cargo']},
 {handle:'airline-approved-soft-sided-pet-carrier-1',label:'Soft-sided travel carrier',species:['dog','cat'],modes:['cabin','stay']},
 {handle:'baglher-dog-travel-organizer-kit-large-blue-3',label:'Dog travel organizer',species:['dog'],modes:['general']},
 {handle:'foldable-travel-cat-toilet-litter-box',label:'Travel litter box',species:['cat'],modes:['general']},
 {handle:'reflective-breakaway-cat-collar-with-airtag-holder',label:'Cat collar with AirTag holder',species:['cat'],modes:['general']},
 {handle:'collapsible-multi-pet-travel-carrier-cage',label:'Bird travel and vet cage',species:['bird'],modes:['general']},
 {handle:'hard-sided-airline-approved-dog-pet-carrier',label:'Hard-sided small-pet carrier',species:['bird','reptile'],modes:['hold','cargo','stay']}
];
const speciesFor=item=>[...new Set((item.selectedPets||[]).map(p=>String(p.species||'').toLowerCase()).filter(Boolean))];
function collections(item){return [...new Set(speciesFor(item).map(s=>categories[s]?s:'other'))].map(s=>{const [label,handle,image]=categories[s];return {species:s,label,url:base+'/collections/'+handle+'?utm_source=petvoyage&utm_medium=referral&utm_campaign=selected_pet',image:'https://cdn.shopify.com/s/files/1/0711/2654/8652/collections/'+image};});}
function choose(rows,item){
 const species=speciesFor(item),mode=item.kind==='hotel'?'stay':item.petTravelMode||'cabin';
 const candidates=rows.filter(p=>p.species?.some(s=>species.includes(s))&&(p.modes.includes(mode)||p.modes.includes('general')));
 const chosen=[];for(const s of species){const p=candidates.find(p=>p.species.includes(s)&&!chosen.includes(p));if(p)chosen.push(p);}
 for(const p of candidates)if(chosen.length<Math.max(2,species.length)&&!chosen.includes(p))chosen.push(p);
 return chosen;
}
let cached=[],until=0,pending;
async function products(item){
 if(Date.now()>=until){if(!pending)pending=Promise.all(picks.map(async pick=>{try{const response=await fetch(base+'/products/'+pick.handle+'.js',{redirect:'error',signal:AbortSignal.timeout(4000)});if(!response.ok)return null;const p=await response.json();if(p.handle!==pick.handle||!p.available||!p.variants?.some(v=>v.available))return null;let image=String(p.featured_image||'');if(image.startsWith('//'))image='https:'+image;if(!image.startsWith('https://cdn.shopify.com/'))return null;return {...pick,image,url:base+'/products/'+pick.handle+'?utm_source=petvoyage&utm_medium=referral&utm_campaign=selected_pet'};}catch{return null;}})).then(rows=>{cached=rows.filter(Boolean);until=Date.now()+(cached.length?600000:60000);}).finally(()=>{pending=null;});await pending;}
 return choose(cached,item);
}
module.exports={products,choose,collections,speciesFor,picks};
