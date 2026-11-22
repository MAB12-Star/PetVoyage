'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),ejs=require('ejs'),path=require('node:path');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'views/regulations/showCountry.ejs'),'utf8');
const nav=source.match(/<nav aria-label="Trip resources"[\s\S]*?<\/nav>/)[0];
for(const [selectedPetType,allPets,pet] of [['Dog & Cat',false,'dog-and-cat'],['dog',false,'dog'],['cat',false,'cat'],['Dog & Cat & Ferret',false,'other'],['Pet Birds',false,'bird'],['all',true,null]]){
 const html=ejs.render(nav,{regulations:{destinationCountry:'Mexico'},selectedPetType,allPets});
 const href=html.match(/href="([^"]+)">Search flights/)[1].replace(/&amp;/g,'&');
 const url=new URL(href,'https://www.petvoyage.ai');
 assert.equal(url.searchParams.get('toText'),'Mexico');assert.equal(url.searchParams.get('pet'),pet);
 for(const field of ['to','from','nuiteeSearch','latitude','email'])assert.equal(url.searchParams.has(field),false);
}
const rate=fs.readFileSync(path.join(root,'views/partials/hotelRatePrice.ejs'),'utf8');
const html=ejs.render(rate,{total:300,hotelSettings:{examplePricing:true,currency:'USD'},hotelMap:{price:()=>({nightly:100,nights:3,rooms:1})},priceClass:'price'});
assert.match(html,/Estimated · Average per night/);assert.match(html,/estimated stay total/);assert.match(html,/USD/);assert.doesNotMatch(html,/Example/);
console.log('PASS country destination/species handoff without guessed airports, searches or contact data; nightly estimated pricing and currency.');
