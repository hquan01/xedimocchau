import test from "node:test";import assert from "node:assert/strict";import {auditSeoEntries,uniqueSitemapEntries} from "../src/lib/seoAudit.ts";
const entry={kind:"article",id:"a",path:"/cam-nang/a",title:"Bài viết",description:"Mô tả",body:"Một số thông tin",editor:"articles_guide"};
test("sitemap inventory deduplicates and rejects external and malformed paths",()=>{assert.deepEqual(uniqueSitemapEntries([{path:"/"},{path:"/a"},{path:"/a"},{path:"//evil.com"},{path:"https://evil.com"},{path:"/a?x=1"}]).map(e=>e.path),["/","/a"]);});
test("audit identifies duplicate URLs and missing sitemap entries",()=>{const rows=auditSeoEntries([entry,{...entry,id:"b"},{...entry,id:"c",path:"/cam-nang/c",description:""}],[entry.path]);assert.ok(rows[0].issues.some(i=>i.code==="duplicate_path"&&i.level==="error"));assert.ok(rows[2].issues.some(i=>i.code==="missing_sitemap"));assert.ok(rows[2].issues.some(i=>i.code==="missing_description"));assert.equal(rows[0].body,undefined);});
test("a strong article need not generate any editorial suggestions",()=>{const rows=auditSeoEntries([{...entry,description:"Thông tin du lịch Mộc Châu được tổng hợp nhằm hỗ trợ khách tham quan và chuẩn bị hành trình.",body:Array(130).fill("thông tin").join(" "),image:"/a.jpg",imageAlt:"Ảnh thật",relatedCount:2}],[entry.path]);assert.deepEqual(rows[0].issues,[]);});

import {isPublicSeoPath,campaignLink} from "../src/lib/seoAudit.ts";
test("marketing links use only public same-site paths and explicit campaign labels",()=>{
 for(const path of ["/admin","/member/profile","/api/secret","/legacy","/%61dmin","/cam-nang/../admin","/%252e%252e/admin","//evil.com","/a?x=1","/a#token","/%2f%2fevil.com"]){
  assert.equal(isPublicSeoPath(path),false,path);assert.equal(campaignLink(path,"facebook","hoa-man"),null,path);
 }
 const link=new URL(campaignLink("/cam-nang/mua-hoa-man","facebook","Hoa-Man"));
 assert.equal(link.origin,"https://xedimocchau.com");assert.equal(link.pathname,"/cam-nang/mua-hoa-man");assert.equal(link.searchParams.get("utm_source"),"facebook");assert.equal(link.searchParams.get("utm_medium"),"social");assert.equal(link.searchParams.get("utm_campaign"),"hoa-man");
 assert.equal(campaignLink("/","facebook","khach-0901234567"),null);
 assert.equal(campaignLink("/","facebook","name@example.com"),null);
 assert.equal(campaignLink("/","unknown","hoa-man"),null);
 assert.deepEqual(uniqueSitemapEntries([{path:"/"},{path:"/admin"},{path:"/%61pi/x"},{path:"/cam-nang/a"}]).map(x=>x.path),["/","/cam-nang/a"]);
 assert.ok(auditSeoEntries([{...entry,path:"/admin"}],["/admin"])[0].issues.some(i=>i.code==="unsafe_path"));
});

import {articleSeoFields,generatedArticleSlug} from "../src/lib/articleSeo.ts";
test("new article SEO uses descriptive stable slug and actual text; edits preserve published address",()=>{
 const fields=articleSeoFields({id:"new_42",title:"Đồi chè Mộc Châu",content:["## Giới thiệu","Thông tin đường đi do biên tập viên cung cấp."]});
 assert.match(fields.slug,/^doi-che-moc-chau-/);assert.equal(fields.seoTitle,"Đồi chè Mộc Châu");assert.equal(fields.metaDescription,"Thông tin đường đi do biên tập viên cung cấp.");
 assert.equal(articleSeoFields({id:"new_42",title:"Tên mới",slug:"ten-moi"}, {id:"new_42",slug:fields.slug}).slug,fields.slug);
 assert.equal(articleSeoFields({id:"guide-1",title:"Tên mới"},{id:"guide-1"}).slug,"kinh-nghiem-du-lich-moc-chau-tu-tuc");
 assert.notEqual(generatedArticleSlug("a1","Cẩm nang"),generatedArticleSlug("a2","Cẩm nang"));
});

import {searchConsoleRange,mergeKeywordRanks,searchConsoleMetrics} from "../src/server/searchConsole.ts";
import {publicContentSeo,localSeoGraph} from "../src/lib/localSeo.ts";
test("Search Console comparisons use Pacific dates, null for missing positions, not inferred ranks",()=>{
 const range=searchConsoleRange(7,new Date("2026-12-15T03:00:00Z"));assert.equal(range.end,"2026-12-11");assert.equal(range.start,"2026-12-05");assert.equal(range.previousEnd,"2026-12-04");
 const row={keys:["xe đi mộc châu"],clicks:2,impressions:10,ctr:.2,position:8};
 assert.equal(mergeKeywordRanks([row],[{...row,position:12}])[0].positionGain,4);
 assert.equal(mergeKeywordRanks([row],[])[0].positionGain,null);assert.equal(searchConsoleMetrics(undefined).position,null);
});
test("public place metadata comes from supplied content; no invented rating, address or opening hours",()=>{
 const seo=publicContentSeo("Đồi chè","Nội dung thực tế do quản trị cung cấp.","destination");assert.equal(seo.description,"Nội dung thực tế do quản trị cung cấp.");
 const graph=localSeoGraph("destination","Đồi chè",seo.description,"https://xedimocchau.com/test");assert.equal(graph["@type"],"Place");assert.ok(!Object.hasOwn(graph,"aggregateRating"));assert.ok(!Object.hasOwn(graph,"address"));
});

import {googleReferral} from "../src/lib/marketingAttribution.ts";
test("Google referral is recorded only from allowed Google hosts and not claimed to be verified organic",()=>{
 assert.deepEqual(googleReferral("https://www.google.com.vn/search?q=test"),{source:"google",campaign:"google-referral"});
 assert.equal(googleReferral("https://google.com.fake.example/search"),null);assert.equal(googleReferral("https://xedimocchau.com/"),null);assert.equal(googleReferral(""),null);
});

test("both dynamic SEO document shells and static SEO generator load traffic attribution",async()=>{
 const {readFile}=await import("node:fs/promises");
 const routes=await readFile(new URL("../src/server/bookingRoutes.ts",import.meta.url),"utf8");
 const article=routes.slice(routes.indexOf('bookingRouter.get("/map/seo-article/:slug"'),routes.indexOf("// Durable lightweight article counters"));
 assert.ok(article.includes('<script defer src="/seo-traffic.js"></script>'));
 const category=routes.slice(routes.indexOf("function seoCategoryShell"),routes.indexOf("// Public CMS SEO:"));
 assert.ok(category.includes('<script defer src="/seo-traffic.js"></script>'));
 const generated=await readFile(new URL("../scripts/generate-seo-pages.mjs",import.meta.url),"utf8");
 assert.ok(generated.includes('<script defer src="/seo-traffic.js"></script>'));
});

import {newOAuthState,validOAuthState,oauthAuthorizationUrl} from "../src/server/searchConsole.ts";
test("OAuth state expires and binds to owner; read-only offline PKCE and fixed callback",()=>{
 const now=Date.now(),state=newOAuthState("owner@example.com",now);
 assert.ok(validOAuthState(state,state.nonce,"owner@example.com",now));
 assert.equal(validOAuthState(state,state.nonce,"other@example.com",now),false);
 assert.equal(validOAuthState(state,"x".repeat(43),"owner@example.com",now),false);
 assert.equal(validOAuthState(state,state.nonce,"owner@example.com",now+600001),false);
 const id=process.env.GSC_CLIENT_ID,secret=process.env.GSC_CLIENT_SECRET;
 try{process.env.GSC_CLIENT_ID="test.apps.googleusercontent.com";process.env.GSC_CLIENT_SECRET="test-secret";const u=new URL(oauthAuthorizationUrl(state));assert.equal(u.origin,"https://accounts.google.com");assert.equal(u.searchParams.get("scope"),"https://www.googleapis.com/auth/webmasters.readonly");assert.equal(u.searchParams.get("access_type"),"offline");assert.equal(u.searchParams.get("code_challenge_method"),"S256");assert.equal(u.searchParams.get("redirect_uri"),"https://xedimocchau.com/api/admin/search-console/oauth/callback");assert.ok(!u.href.includes("test-secret"));assert.ok(!u.href.includes(state.verifier));}finally{if(id===undefined)delete process.env.GSC_CLIENT_ID;else process.env.GSC_CLIENT_ID=id;if(secret===undefined)delete process.env.GSC_CLIENT_SECRET;else process.env.GSC_CLIENT_SECRET=secret;}
});

import {parseTrafficSnapshot} from "../src/lib/trafficSnapshot.ts";
test("Vercel traffic snapshot validates exact periods, totals and safe aggregate-only paths",()=>{const w={days:1,since:"2026-12-14T00:00:00.000Z",until:"2026-12-15T00:00:00.000Z",visitors:19,pageviews:45,sources:[{key:"direct",pageviews:38},{key:"facebook",pageviews:7}],devices:[{key:"mobile",pageviews:45}],paths:[{key:"/",pageviews:45}]};const s={version:1,provider:"vercel",generatedAt:"2026-12-15T01:00:00.000Z",windows:[w]};assert.deepEqual(parseTrafficSnapshot(s),s);assert.equal(parseTrafficSnapshot({...s,windows:[{...w,paths:[{key:"/admin",pageviews:45}]}]}),null);assert.equal(parseTrafficSnapshot({...s,windows:[{...w,sources:[{key:"direct",pageviews:44}]}]}),null);assert.equal(parseTrafficSnapshot({...s,windows:[{...w,days:7}]}),null);});

import {exploreGroup,exploreBannerDestination,normalizeExploreBanners,exploreMatches} from "../src/lib/exploreCategories.ts";
test("Explore 5.1 preserves legacy groups and routes category banners correctly",()=>{assert.equal(exploreGroup({category:"Dịch vụ Mộc Châu",name:"Thuê trang phục dân tộc"}),"play");assert.equal(exploreGroup({category:"Dịch vụ Mộc Châu",name:"Thuê xe máy"}),"transport");assert.equal(exploreGroup({category:"Homestay & Khách sạn"}),"stay");assert.equal(exploreGroup({category:"Nhà hàng đặc sản"}),"food");assert.equal(exploreGroup({category:"Chưa phân loại"}),"other");assert.equal(exploreBannerDestination("explore_food"),"food");assert.equal(exploreBannerDestination("motorbike"),"transport");assert.ok(exploreMatches({name:"Bê chao Mộc Châu"},"be chao"));const rows=normalizeExploreBanners([{id:"food",image:"",visible:false,order:0},{id:"food",image:"bad",visible:true,order:1}]);assert.equal(rows.length,8);assert.equal(rows.find(x=>x.id==="food").visible,false);});

import {resolveExploreBannerTarget} from "../src/lib/exploreCategories.ts";
test("Existing generic home banners open the correct Explore category without overriding explicit links",()=>{assert.equal(resolveExploreBannerTarget("services","Ăn gì ở Mộc Châu?"),"explore_food");assert.equal(resolveExploreBannerTarget("services","Ở đâu?"),"explore_stay");assert.equal(resolveExploreBannerTarget("explore_legacy","Chơi gì?"),"explore_play");assert.equal(resolveExploreBannerTarget("article:guide-1","Ăn gì?"),"article:guide-1");assert.equal(resolveExploreBannerTarget("services","Thông tin chung"),"services");});

import {validExploreDetails,knownPrice,coordinates,kmBetween,passesExploreFilters,EMPTY_EXPLORE_FILTERS,parseFavorites,subtype,mapLink} from "../src/lib/exploreDetails.ts";
test("Explore 5.2 filters never infer unknown prices, regions or coordinates",()=>{const r={name:"Nhà hàng",area:"Mộc Châu",priceVnd:100000,priceUnit:"người",lat:20.85,lng:104.63};assert.ok(validExploreDetails(r));assert.equal(knownPrice(r,"đêm"),null);assert.equal(knownPrice({priceVnd:0},"người"),null);assert.equal(coordinates({lat:20}),null);assert.equal(validExploreDetails({lat:20}),false);assert.equal(passesExploreFilters(r,{...EMPTY_EXPLORE_FILTERS,area:"Vân Hồ"},true),false);assert.equal(passesExploreFilters({}, {...EMPTY_EXPLORE_FILTERS,unit:"người",max:"200000"},true),false);assert.ok(passesExploreFilters(r,{...EMPTY_EXPLORE_FILTERS,unit:"người",max:"100000"},true));assert.equal(kmBetween({lat:20,lng:104},{lat:20,lng:104}),0);assert.equal(mapLink({}),"");assert.equal(subtype({name:"Homestay và Resort"}),"");assert.deepEqual(parseFavorites('["service:ec1","service:ec1","bad"]'),["service:ec1"]);});

import {vietnamDay,planDate,tripStatus,validActivity,sortPlanItems,movePlanDay,planProgress,planBudgetSummary} from "../src/lib/travelPlanSmart.ts";
test("Travel Plan 5.3 Vietnam date, selected trip day, budget and activity rules",()=>{assert.equal(vietnamDay(new Date("2026-12-14T18:00:00Z")),"2026-12-15");assert.equal(planDate("2026-12-31",1),"2027-01-01");assert.equal(tripStatus("2026-12-14",3,"2026-12-15").index,1);assert.equal(tripStatus("2026-12-14",3,"2026-12-17").label,"Chuyến đi đã kết thúc");assert.equal(validActivity({title:"Ăn sáng",time:"08:00",endTime:"07:00"}),false);assert.ok(validActivity({title:"Ăn sáng",time:"08:00",endTime:"09:00",cost:0}));assert.equal(sortPlanItems([{time:"10:00"},{time:"08:00"}])[0].time,"08:00");assert.deepEqual(movePlanDay([{day:1,title:"A"},{day:2,title:"B"}],0,1),[{day:1,title:"B"},{day:2,title:"A"}]);assert.deepEqual(planProgress([{done:true},{}]),{done:1,total:2,percent:50});assert.deepEqual(planBudgetSummary([{amount:100},{amount:50,actual:70}]),{planned:150,actual:70,recorded:1,remaining:80});});

import {mapSelectedIds,publicMapPlaces,appendPlanPlaces,tripBookingDraft} from "../src/lib/travelPlanIntegration.ts";
test("Travel 5.4 imports only currently public selected map points and preserves previous plans",()=>{const ids=mapSelectedIds('{"ids":["b","a","b","hidden"]}');assert.deepEqual(ids,["b","a","hidden"]);const points=publicMapPlaces([{id:"a",name:"A",active:true,category:"food"},{id:"b",name:"B",active:true,category:"stay",lat:20,lng:104},{id:"hidden",name:"H",active:false}],ids);assert.deepEqual(points.map(x=>x.sourceKey),["map:b","map:a"]);assert.equal(points[0].category,"Lưu trú");assert.equal(points[1].lat,undefined);const old={id:"old",sourceKey:"map:a",name:"My note"};assert.deepEqual(appendPlanPlaces([old],[{id:"new",sourceKey:"map:a",name:"New"}]),[old]);assert.equal(tripBookingDraft("2026-12-14",2,3,"2026-12-15"),null);assert.deepEqual(tripBookingDraft("2026-12-31",2,4,"2026-12-15"),{service:"limousine",outDate:"2026-12-31",retDate:"2027-01-01",people:4,roundTrip:true});assert.equal(tripBookingDraft("2026-12-31",2,12,"2026-12-15").service,"charter");});

import {EXPLORE_SEO_GROUPS,categoryItems,indexableExploreGroups,mapExploreGroup,exploreSeoPath} from "../src/lib/exploreSeo.ts";
test("5.5 category SEO indexes only populated public collections and never private paths",()=>{const a={name:"Quán ăn",description:"Thông tin công khai",path:"/kham-pha/explore/quan-an--ec1",group:"food"};const items=[a,a,{...a,path:"/admin"},{...a,description:"",group:"shopping"}];assert.equal(categoryItems(items,"food").length,1);assert.deepEqual(indexableExploreGroups(items,true).map(g=>g.id),["food"]);assert.deepEqual(indexableExploreGroups(items,false),[]);assert.equal(mapExploreGroup("hotel"),"stay");assert.equal(mapExploreGroup("unrecognized"),"other");assert.equal(exploreSeoPath(EXPLORE_SEO_GROUPS[0].slug),"/kham-pha/an-gi");});

test("Auto SEO extracts actual prose from multiline article blocks without changing canonical",()=>{
 const row={id:"draft-1",title:"Mùa hoa Mộc Châu",content:["## Giới thiệu\r\n### Chuẩn bị\n\nHãy kiểm tra ảnh có ngày chụp trước chuyến đi."]};
 assert.equal(articleSeoFields(row).metaDescription,"Hãy kiểm tra ảnh có ngày chụp trước chuyến đi.");
 assert.equal(articleSeoFields({...row,metaDescription:"Mô tả đã duyệt"}).metaDescription,"Mô tả đã duyệt");
 assert.equal(articleSeoFields({...row,excerpt:"Tóm tắt biên tập"}).metaDescription,"Tóm tắt biên tập");
 assert.equal(articleSeoFields(row,{id:"draft-1",slug:"mua-hoa-da-co"}).slug,"mua-hoa-da-co");
 assert.equal(articleSeoFields({...row,content:["## Chỉ tiêu đề"]}).metaDescription,"");
});

import {reservedArticlePaths,conflictingArticlePath} from "../src/lib/articleSeo.ts";
test("draft and deleted article URLs and legacy aliases stay reserved",()=>{
 const rows=[{id:"draft_a",slug:"mua-hoa",isPublished:false},{id:"deleted_b",slug:"lich-cu",isDeleted:true},{id:"guide-1",slug:"kinh-nghiem-moi"}];
 assert.equal(conflictingArticlePath({id:"new",slug:"mua-hoa"},rows),"mua-hoa");
 assert.equal(conflictingArticlePath({id:"new",slug:"lich-cu"},rows),"lich-cu");
 assert.equal(conflictingArticlePath({id:"new",slug:"guide-1"},rows),"guide-1");
 assert.equal(conflictingArticlePath({id:"new",slug:"kinh-nghiem-du-lich-moc-chau-tu-tuc"},rows),"kinh-nghiem-du-lich-moc-chau-tu-tuc");
 assert.equal(conflictingArticlePath({id:"draft_a",slug:"mua-hoa"},rows),null);
 assert.equal(conflictingArticlePath({id:"new",slug:"bai-moi"},rows),null);
 assert.deepEqual(reservedArticlePaths({id:"deleted_b",slug:"lich-cu"}),["deleted_b","lich-cu"]);
});
test("new ID must not shadow a previously reserved canonical URL",()=>{
 assert.equal(conflictingArticlePath({id:"mua-hoa",slug:"bai-moi"},[{id:"original",slug:"mua-hoa"}]),"mua-hoa");
});

import "./contentPerformance.test.mjs";

import "./seoArticleEngagement.test.mjs";

import "./contentAttribution.test.mjs";

import "./smartTravel.test.mjs";

import "./draftImport.test.mjs";
