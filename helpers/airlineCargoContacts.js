'use strict';
// Official live-animal cargo services. No passenger checked-baggage fee is reused here.
const entries={
 AM:['https://amcargo.aeromexico.com/','Select Cotiza tu embarque and request live-animal transport.'],
 AA:['https://www.aacargo.com/AACargo/ua/forms/pet','Use the animal reservation request or contact PetEmbark for a complete cargo quote.'],
 AS:['https://www.alaskacargo.com/petconnect/','Contact the Pet Connect Cargo Call Center for a quote and reservation.'],
 HA:['https://www.alaskacargo.com/petconnect/','Use the Alaska and Hawaiian Pet Connect service to confirm the operating route and request a cargo quote.'],
 LH:['https://www.lufthansa-cargo.com/en/live-animals','Private individuals must book through a freight forwarder. Use the animal forwarder search to request a quote.'],
 LX:['https://www.swissworldcargo.com/product/swiss-live-animals/','Contact Swiss WorldCargo or its live-animal transport agent for route acceptance and a complete quote.'],
 AF:['https://www.afklcargo.com/mycargo/network/LIVE','Check the LIVE network and request a shipment quote through Air France KLM Martinair Cargo.'],
 KL:['https://www.afklcargo.com/mycargo/network/LIVE','Check the LIVE network and request a shipment quote through Air France KLM Martinair Cargo.'],
 EK:['https://www.skycargo.com/products/live/pets/','Contact Emirates SkyCargo for pet transport on your route and a complete shipment quote.'],
 TK:['https://www.turkishcargo.com/en/products-and-services/special-cargo/tk-live','Contact Turkish Cargo or its local cargo agent about TK LIVE acceptance and a quote.'],
 AC:['https://www.aircanada.com/cargo/all-products/ac-animals','Contact Air Canada Cargo AC Animals for a shipment quote and route acceptance.'],
 IB:['https://www.iagcargo.com/en/products/pets/','Use IAG Cargo’s pet transport instructions to find the appropriate agent for your origin and request a quote.']
};
const instructions='Provide all airports, travel dates, species, breed, pet and crate combined weight, and crate dimensions. Ask for taxes, handling, transfers and destination charges. Cargo is arranged separately from the passenger ticket; checked-pet fees do not apply.';
module.exports=Object.fromEntries(Object.entries(entries).map(([code,[url,details]])=>[code,{modes:['cargo'],checkedAt:'2026-11-19',url,label:'Request '+({AA:'American Airlines',AS:'Alaska Air',HA:'Alaska and Hawaiian',LH:'Lufthansa',LX:'SWISS',AF:'Air France',KL:'KLM',EK:'Emirates',TK:'Turkish Airlines',AC:'Air Canada',IB:'Iberia',AM:'Aeromexico'}[code])+' cargo quote',instructions:details+' '+instructions}]));

// Additional official-source cargo contacts from the continuing research pass.
for(const entry of require('./airlineCargoResearch.json').records){module.exports[entry.code]={modes:['cargo'],checkedAt:'2026-11-19',unavailable:!!entry.unavailable,url:entry.url,label:entry.label||'Contact '+entry.code+' Cargo for a pet quote',instructions:entry.instructions+(entry.confidence==='official_indexed_only'?' If the linked page is unavailable, contact the airline cargo office.':''),source:entry.sourceURL||entry.policyURL||entry.url};}

// Current species-specific suspension; other live animals require GOLLOG approval.
module.exports.G3={modes:['cargo'],checkedAt:'2026-11-24',url:'https://www.gollog.com.br/solucoes-gollog/gollog-animais',source:'https://www.gollog.com.br/solucoes-gollog/gollog-animais',label:'Check GOLLOG species eligibility',availabilityLabel:'Dogs/cats suspended; other species require approval',instructions:'GOLLOG dog and cat cargo transport is suspended. For another species, contact GOLLOG for current route acceptance, required documents and a complete shipment quote. Confirm requirements before booking or ordering a carrier.'};
