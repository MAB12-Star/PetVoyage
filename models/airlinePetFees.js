const mongoose = require('mongoose');
const fee = new mongoose.Schema({
  mode: {type:String,enum:['cabin','hold','cargo'],required:true},
  priceType: {type:String,enum:['fixed','estimate','range','from','ceiling','quote','calculator','addon'],required:true},
  amount: {type:Number,min:0}, minAmount: {type:Number,min:0}, maxAmount: {type:Number,min:0},
  currency: String, currencies: [String], basis: String, routeScope: String,
  species: [String], conditions: [String], sourceUrl: String, evidenceNote: String,
  effectiveFrom: String, effectiveUntil: String, provenance: {type: mongoose.Schema.Types.Mixed}, calculation: {type: mongoose.Schema.Types.Mixed},
}, {_id:false});
const schedule = new mongoose.Schema({
  version: {type:Number,default:1},
  status: {type:String,enum:['verified','partial','calculator_required','quote_required','unresolved','identity_review_required','not_reviewed'],required:true},
  checkedAt: String, sourceUrls: [String], notes: [String], fees: [fee],
  researchBatch: String,
  reviewMethod: {type:String,enum:['official_source','user_supplied_screenshot','user_supplied_workbook','official_url_attempt','inventory_identity_audit','not_reviewed']},
}, {_id:false});
module.exports = schedule;
