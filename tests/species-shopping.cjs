const assert=require('node:assert/strict'),ejs=require('ejs'),fs=require('node:fs'),shopping=require('../helpers/speciesShopping');
const item=(species,kind='flight',mode='cabin')=>({kind,petTravelMode:mode,selectedPets:species.map(species=>({species}))});
for(const species of ['dog','cat','bird','reptile','ferret','other']){
 const s=item([species]),rows=shopping.choose(shopping.picks,s);assert(rows.every(p=>p.species.includes(species)));const categories=shopping.collections(s);assert.equal(categories.length,1);assert(categories[0].url.includes(['dog','cat','bird'].includes(species)?species+'-travel':'other-animal-travel'));
 const html=ejs.render(fs.readFileSync('views/partials/journeyTravelExtras.ejs','utf8'),{selection:s,hotelStoreProducts:[],petShoppingCollections:categories});assert(html.includes(categories[0].image));assert(!html.includes('Shop dog travel')||species==='dog');
}
for(const kind of ['flight','hotel']){const s=item(['dog','cat','bird'],kind,'hold'),rows=shopping.choose(shopping.picks,s);for(const species of ['dog','cat','bird'])assert(rows.some(p=>p.species.includes(species)));assert.equal(new Set(rows.map(p=>p.handle)).size,rows.length);}
assert(!shopping.choose(shopping.picks,item(['cat'])).some(p=>p.species.length===1&&p.species[0]==='dog'));
assert(shopping.choose(shopping.picks,item(['bird'])).some(p=>p.handle==='collapsible-multi-pet-travel-carrier-cage'));
assert(!shopping.choose(shopping.picks,item(['dog'],'flight','cabin')).some(p=>p.handle==='plastic-kennel-airline-approved-dog-small'));
assert.equal(shopping.choose(shopping.picks,item([])).length,0);assert.equal(shopping.collections(item([])).length,0);
const directory=fs.readFileSync('views/partials/directoryShop.ejs','utf8');
for(const [selectedPetType,expected,excluded] of [['Birds','bird-travel','dog-travel'],['Dog & Cat','cat-travel','bird-travel'],['Reptiles','other-animal-travel','cat-travel']]){const html=ejs.render(directory,{selectedPetType,placement:'test'});assert(html.includes('/collections/'+expected));assert(!html.includes('/collections/'+excluded));}
console.log('PASS dog/cat/bird/reptile/ferret/other matching, pictured collection fallback, mixed-species coverage, mode matching, no-pet, deduplication and selected country-directory collections.');
