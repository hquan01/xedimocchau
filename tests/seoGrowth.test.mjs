import test from "node:test";
import assert from "node:assert/strict";
import {pageOpportunities} from "../src/lib/seoGrowth.ts";
const row=(query,page,extra={})=>({keys:[query,page],clicks:2,impressions:50,ctr:.04,position:9,...extra});
test("prioritizes booking intent with real query/page metrics",()=>{
 const r=pageOpportunities([row("mùa hoa mận","https://xedimocchau.com/cam-nang/mua-hoa-man",{impressions:100}),row("xe limousine hà nội mộc châu","https://xedimocchau.com/dich-vu/xe-limousine-ha-noi-moc-chau")]);
 assert.equal(r.length,2);assert.equal(r[0].priority,"booking");assert.equal(r[0].impressions,50);assert.equal(r[1].priority,"content");
});
test("rejects private, foreign, campaign and invalid metrics",()=>{
 const r=pageOpportunities([row("xe","https://other.example/"),row("xe","https://xedimocchau.com/admin"),row("xe","https://xedimocchau.com/?utm_source=facebook"),row("xe","https://xedimocchau.com/",{position:1}),row("xe","https://xedimocchau.com/",{impressions:2}),row("xe","https://xedimocchau.com/",{ctr:NaN})]);assert.deepEqual(r,[]);
});
test("deduplicates query-page rows and bounds suggestions",()=>{
 const a=row("xe","https://xedimocchau.com/");assert.equal(pageOpportunities([a,a]).length,1);
 assert.equal(pageOpportunities(Array.from({length:40},(_,i)=>row("xe "+i,"https://xedimocchau.com/"))).length,30);
});
