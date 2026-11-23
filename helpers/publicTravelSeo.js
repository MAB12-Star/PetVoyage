'use strict';
const pages=Object.freeze({
 flight:{path:'/flights/searchFlights',title:'Compare Flights & Airline Pet Policies | PetVoyage',description:'Compare passenger flights, review airline pet policies, and organize your pet travel plans with PetVoyage. Airline pet reservations are arranged separately.'},
 hotel:{path:'/hotels',title:'Find Hotels & Compare Pet Policies | PetVoyage',description:'Search hotels, review available pet-policy details, and compare room prices and cancellation conditions. Keep your stay and pet travel tasks together on PetVoyage.'}
});
// Only the public entry page is indexable. Form/search/sandbox/personalized variants remain excluded.
const tracking=new Set(['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','fbclid','gclid','msclkid']);
function build(req,kind){
 const page=pages[kind];if(!page)throw Error('Unknown travel landing page');
 // Browse middleware adds environment=production internally; classify the actual browser URL.
 const query=req.originalUrl?Object.fromEntries(new URL(req.originalUrl,'https://www.petvoyage.ai').searchParams):req.query||{};
 const landing=req.user?.role!=='admin'&&Object.keys(query).every(key=>tracking.has(key));
 return {title:page.title,metaDescription:page.description,canonicalUrl:'https://www.petvoyage.ai'+page.path,robots:landing?'index, follow':'noindex, nofollow',travelLanding:landing,travelLandingKind:kind};
}
module.exports={build,pages};
