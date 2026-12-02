'use strict';
const assert=require('node:assert/strict');
const helper=require('../helpers/personalPlanning');
async function run(){
 assert.equal(helper.sourceFor({query:{utm_source:'facebook'},get:()=>''}),'facebook');
 assert.equal(helper.sourceFor({query:{utm_source:'untrusted-secret'},get:()=>''}),'other');
 assert.equal(helper.same('token','token'),true);assert.equal(helper.same(undefined,'token'),false);
 function response(){return {code:200,data:null,set(){return this},status(n){this.code=n;return this},json(v){this.data=v;return this}};}
 let res=response();await helper.submit({body:{csrf:'bad'},session:{personalPlanningCsrf:'good'}},res);assert.equal(res.code,403);
 res=response();await helper.submit({body:{csrf:'good',message:'x'},session:{personalPlanningCsrf:'good'}},res);assert.equal(res.code,400);
 const service=require('../helpers/serviceAdRequests'),original=service.submit;let captured;
 service.submit=async(req,res)=>{captured=req.body;return res.json({ok:true,reference:'test-only'})};
 try{res=response();const req={body:{csrf:'good',name:'Test',email:'test@example.invalid',message:'One dog, US to Portugal in March.'},session:{personalPlanningCsrf:'good'},user:{role:'admin'}};await helper.submit(req,res);assert.equal(res.data.ok,true);assert.equal(captured.ad_placement,'personal-planning-99-usd');assert.equal(captured.service,'concierge');assert.notEqual(req.session.personalPlanningCsrf,'good');}
 finally{service.submit=original;}
 console.log('PASS planning attribution, CSRF, validation, encrypted-service handoff mock and token rotation; no messages sent.');
}
run().catch(e=>{console.error(e);process.exit(1)});
