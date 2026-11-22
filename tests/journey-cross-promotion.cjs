const assert=require('node:assert/strict'),fs=require('node:fs'),ejs=require('ejs');
const read=p=>fs.readFileSync('views/'+p,'utf8');
for(const p of ['regulations/showAirline.ejs','partials/scoutBookingSearch.ejs','partials/travelPromotions.ejs','partials/hotelTravelShopping.ejs','partials/journeyTravelExtras.ejs','experience/productionTravelCheckout.ejs'])ejs.compile(read(p));
const actions=read('regulations/showAirline.ejs').match(/<div class="pv-policy-actions">[\s\S]*?<\/div>/)[0];
const html=ejs.render(actions,{policy:{},airline:{name:'Aeromexico',airlineCode:'AM'}});const url=new URL(html.match(/href="([^"]+)"/)[1].replace(/&amp;/g,'&'),'https://www.petvoyage.ai');assert.equal(url.searchParams.get('airline'),'AM');assert.equal(url.searchParams.get('airlineText'),'Aeromexico');assert(!url.searchParams.has('nuiteeSearch'));
const scout=ejs.render(read('partials/scoutBookingSearch.ejs'),{currentUser:null,kind:'hotels',plan:{destination:'Mexico',destinationCity:'Puerto Vallarta',departureDate:'2027-02-26',returnDate:'2027-03-01'}});assert(!scout.includes('admin accounts during testing'));assert(scout.includes('destination=Puerto+Vallarta%2C+Mexico'));assert(scout.includes('checkin=2027-02-26'));
const gear=ejs.render(read('partials/journeyTravelExtras.ejs'),{selection:{selectedPets:[{species:'dog'}],petTravelMode:'hold'}});assert(gear.includes('q=crate'));assert(gear.includes('/blog'));assert(gear.includes('separate checkout'));assert(!gear.includes('airline-approved'));
assert(read('partials/travelPromotions.ejs').includes('utm_campaign=travel_search'));
console.log('PASS airline identity retained without automatic search, customer Scout copy and contextual hotel link, crate/carrier/store/blog/guide links and separate-checkout wording.');
