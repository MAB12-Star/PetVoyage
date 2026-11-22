const t=require('../helpers/flightTripTypes');const a=require('assert');
a.equal(t.read({},{}).tripType,'roundtrip');
a.equal(t.read({},{nuiteeSearch:'1'}).tripType,'roundtrip');
a.equal(t.read({},{tripType:'oneway'}).tripType,'oneway');
a.equal(t.read({},{tripType:'multicity'}).tripType,'multicity');
console.log('PASS round trip defaults and explicit choices');
