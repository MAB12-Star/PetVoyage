'use strict';
const assert=require('node:assert/strict'),fs=require('fs'),ejs=require('ejs'),cheerio=require('cheerio'),seo=require('../helpers/publicTravelSeo');
(async()=>{
for(const kind of ['flight','hotel']){
 const meta=seo.build({query:{}},kind);assert.equal(meta.robots,'index, follow');assert.equal(seo.build({query:{utm_source:'facebook',fbclid:'fixture'}},kind).robots,'index, follow');
 for(const query of [{search:'1'},{nuiteeSearch:'1'},{environment:'sandbox'},{destination:'Paris'},{from:'SFO',to:'LHR'},{pet:'cat'},{unknown:'value'}])assert.equal(seo.build({query},kind).robots,'noindex, nofollow');
 assert.equal(seo.build({query:{},user:{role:'admin'}},kind).robots,'noindex, nofollow');
 assert.equal(seo.build({query:{},user:{role:'customer'}},kind).robots,'index, follow');
 assert.equal(seo.build({originalUrl:seo.pages[kind].path,query:{environment:'production'}},kind).robots,'index, follow');
 assert.equal(seo.build({originalUrl:seo.pages[kind].path+'?environment=sandbox',query:{environment:'production'}},kind).robots,'noindex, nofollow');
 const html=await ejs.renderFile('views/partials/travelLandingSeo.ejs',meta),$=cheerio.load(html);assert.equal($('h1').length,0);assert($('h2').text().length>20);assert($('a[href="/guides"]').length);assert($('a[href="/blog"]').length);assert($('a[href="/getCountryRegulationList"]').length);
 const data=JSON.parse($('script[type="application/ld+json"]').text());assert.equal(data['@type'],'WebPage');assert.equal(data.url,meta.canonicalUrl);assert.equal(data.description,meta.metaDescription);assert(!data.offers&&!data.aggregateRating);
 const hidden=await ejs.renderFile('views/partials/travelLandingSeo.ejs',{...meta,travelLanding:false});assert(!hidden.includes('application/ld+json'));assert(!hidden.includes('<section'));
}
const flight=fs.readFileSync('helpers/nuiteeFlightProduction.js','utf8'),hotel=fs.readFileSync('helpers/nuiteeHotelProduction.js','utf8');for(const s of [flight,hotel]){assert(s.includes("res.set('X-Robots-Tag',landingSeo.robots)"));assert(s.includes('...landingSeo'));}
const sitemap=fs.readFileSync('routes/sitemap.js','utf8');assert.equal((sitemap.match(/\$\{origin\}\/hotels`/g)||[]).length,1);
console.log('PASS public landing metadata, tracking canonicalization, admin/sandbox/query exclusions, useful rendered content, valid truthful WebPage schema, sitemap hotel inclusion and controller headers. No provider searches or customer data writes.');
})().catch(e=>{console.error(e);process.exitCode=1;});
