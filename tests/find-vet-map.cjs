'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../views/regulations/findAVet.ejs'),'utf8');
const source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
class Element{constructor(){this.value='10';this.checked=true;this.handlers={};this.classList={toggle(){}};}addEventListener(k,fn){this.handlers[k]=fn;}setAttribute(){}querySelector(){return new Element();}appendChild(){}scrollIntoView(){}}
const ids={};const document={getElementById:id=>ids[id]||(ids[id]=new Element()),querySelectorAll:()=>[],createElement:()=>new Element()};let geo=0,maps=0,markers=0,requests=[],detailCalls=0;
const scope={document,window:{},navigator:{geolocation:{getCurrentPosition(_ok,fail){geo++;fail();}}},console:{warn(){},error(){}},Map,Number,Math,Array,String,Set,encodeURIComponent,alert(){}};
vm.createContext(scope);vm.runInContext(source,scope);assert.equal(geo,0,'no map startup before Google callback');assert.equal(maps,0);
const loc=(lat,lng)=>({lat:()=>lat,lng:()=>lng});
scope.google={maps:{Map:class{constructor(){maps++;}getCenter(){return loc(37.7749,-122.4194);}setCenter(){}panTo(){}getZoom(){return 12;}setZoom(){}},Size:class{},LatLng:class{},Marker:class{constructor(){markers++;}setMap(){}addListener(){}setIcon(){}setZIndex(){}},places:{PlacesServiceStatus:{OK:'OK',ZERO_RESULTS:'ZERO_RESULTS'},PlacesService:class{textSearch(req,callback){requests.push(req);callback([{place_id:'vet',name:'Nearby vet',types:['veterinary_care'],geometry:{location:loc(37.775,-122.419)}},{place_id:'vet2',name:'Second nearby vet',types:['veterinary_care'],geometry:{location:loc(37.776,-122.42)}},{place_id:'human',name:'Human clinic',types:['doctor'],geometry:{location:loc(37.775,-122.419)}},{place_id:'far',name:'Distant vet',types:['veterinary_care'],geometry:{location:loc(38.5,-122.4)}}],'OK');}getDetails(_req,callback){detailCalls++;callback(null,'OVER_QUERY_LIMIT');}}}}};
scope.window.initVetMapPage();assert.equal(geo,1);assert.equal(maps,1);assert.equal(markers,2,'human clinics and distant vets excluded');assert.equal(ids['pv-count'].textContent,'2 results','basic listings survive quota errors');assert.equal(requests[0].type,'veterinary_care');assert.equal(ids.searchButton.disabled,false);
assert.equal(detailCalls,1,'only selected clinic requests details');vm.runInContext("setSelected('vet2')",scope);assert.equal(detailCalls,1,'quota response prevents further detail requests');assert.match(ids.vetMapStatus.textContent,/temporarily unavailable/);scope.window.vetMapLoadFailed();assert.equal(ids.searchButton.disabled,true);assert.match(ids.clinicDetails.innerHTML,/Google Maps/);
assert.match(html,/loading=async&callback=initVetMapPage/);
console.log('PASS delayed Maps startup, denied-location fallback, veterinary type filter, actual radius, detail-failure fallback, and map-load failure state');

