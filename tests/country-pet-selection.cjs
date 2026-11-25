'use strict';
const assert=require('assert/strict'),{resolve}=require('../helpers/countryPetSelection');
const canada={destinationCountry:'Canada',regulationsByPetType:{'Dog (personal, assistance dog, commercial)':{},'Cat (domestic, non-domestic)':{},'Hybrid dog/cat':{}}};
assert.equal(resolve(canada,'cat'),'Cat (domestic, non-domestic)');assert.equal(resolve(canada,'Dog'),'Dog (personal, assistance dog, commercial)');assert.equal(resolve(canada,'cat-domestic-non-domestic'),'Cat (domestic, non-domestic)');assert.equal(resolve(canada,'hybrid-dog-cat'),'Hybrid dog/cat');
const shared={regulationsByPetType:{'Dog & Cat & Ferret':{},'Pet Bird':{}}};assert.equal(resolve(shared,'cat'),'Dog & Cat & Ferret');assert.equal(resolve(shared,'bird'),'Pet Bird');assert.equal(resolve({regulationsByPetType:{Cat:{},Dog:{}}},'dog'),'Dog');
console.log('PASS country shorthand resolves requested species, preserves descriptive canonical and explicit hybrid categories, and handles shared species records.');

assert.equal(resolve({regulationsByPetType:{Dog:{}}},'cat'),undefined);assert.equal(resolve({regulationsByPetType:{'Wolf-dog hybrid':{}}},'dog'),undefined);assert.equal(resolve({regulationsByPetType:{'Dogs (companion)':{},'Cats (companion)':{}}},'cat'),'Cats (companion)');assert.equal(resolve({regulationsByPetType:{'Dog, Cat & Domestic Ferret':{}}},'cat'),'Dog, Cat & Domestic Ferret');

const {appliesTo}=require('../helpers/countryPetSelection');assert(appliesTo(canada,'Dog (personal, assistance dog, commercial)',['dog']));assert(!appliesTo(canada,'Cat (domestic, non-domestic)',['dog']));assert(appliesTo(shared,'Dog & Cat & Ferret',['cat']));assert(!appliesTo(canada,'Hybrid dog/cat',['dog']));assert(appliesTo(canada,'Cat (domestic, non-domestic)',[]));
