'use strict';
const picks=[
 {handle:'airline-approved-soft-sided-pet-carrier-1',label:'Soft-sided travel carrier',modes:['cabin']},
 {handle:'plastic-kennel-airline-approved-dog-small',label:'Rigid travel kennel',modes:['hold','cargo']},
 {handle:'baglher-dog-travel-organizer-kit-large-blue-3',label:'Dog travel organizer',modes:['cabin','hold','cargo']}
];
let cached=[],until=0,pending;
async function products(){
 if(Date.now()<until)return cached;if(pending)return pending;
 pending=Promise.all(picks.map(async pick=>{try{const response=await fetch('https://petsvoyage.myshopify.com/products/'+pick.handle+'.js',{redirect:'error',signal:AbortSignal.timeout(4000)});if(!response.ok)return null;const p=await response.json();if(p.handle!==pick.handle||!p.available||!p.variants?.some(v=>v.available))return null;let image=String(p.featured_image||'');if(image.startsWith('//'))image='https:'+image;if(!image.startsWith('https://cdn.shopify.com/'))return null;return {...pick,image,url:'https://petsvoyage.myshopify.com/products/'+pick.handle+'?utm_source=petvoyage&utm_medium=referral&utm_campaign=airline_policy'};}catch{return null;}})).then(rows=>{cached=rows.filter(Boolean);until=Date.now()+(cached.length?600000:60000);return cached;}).finally(()=>{pending=null;});return pending;
}
async function stories(airline){
 const matched=await require('./relatedStories')({airlineSlug:airline.slug,airlineName:airline.name});
 if(matched.length)return matched;
 return require('../models/story').find({slug:{$in:['how-my-cat-and-two-dogs-flew-to-puerto-vallarta-with-me','how-my-trip-from-mexico-to-the-usa-went-sideways-with-two-dogs-and-a-cat','flying-back-to-the-u-s-with-my-pets-on-vivaaerobus']}}).select('title slug summary photos authorName country airline airlineSlug createdAt').sort({createdAt:-1}).limit(3).lean();
}
module.exports={products,stories};
