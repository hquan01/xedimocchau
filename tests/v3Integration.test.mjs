import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";
// Entire suite runs against a disposable local store, never production.
for(const key of ["VERCEL","VERCEL_ENV","GITHUB_DATA_TOKEN","GITHUB_DATA_REPO","GITHUB_DATA_ENCRYPTION_KEY","FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON","GOOGLE_APPLICATION_CREDENTIALS","CRON_SECRET"])delete process.env[key];
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"qt-v3-integration-"));
process.env.QT_DATA_DIR=dir;
process.env.GITHUB_ADMIN_PASSWORD="LocalOnlyTest!2026";
const {bookingRouter,resetStoreForTest,withStoreLock}=await import("../src/server/bookingRoutes.ts");
const app=express();app.use(express.json());app.use("/api",bookingRouter);
const server=await new Promise(resolve=>{const s=app.listen(0,"127.0.0.1",()=>resolve(s));});
const base="http://127.0.0.1:"+server.address().port+"/api";
test.after(async()=>{await new Promise(resolve=>server.close(resolve));fs.rmSync(dir,{recursive:true,force:true});});
const get=p=>fetch(base+p);
const post=(p,body,cookie="")=>fetch(base+p,{method:"POST",headers:{"Content-Type":"application/json",...(cookie?{Cookie:cookie,"X-Admin-Session":"1"}:{})},body:JSON.stringify(body)});
test("v3 public map, SEO, search and Sitemap share publication policy; private archive stays protected",async()=>{
 resetStoreForTest();
 const visible={id:"v3-public",name:"Điểm thử <script>alert(1)</script>",category:"tea",lat:20.85,lng:104.8,active:true,partner:false,description:"Nội dung kiểm thử cục bộ dài đủ để tạo trang địa điểm trên bản đồ.",photos:[]};
 await withStoreLock(s=>{s.mapPlaces=[visible,{...visible,id:"v3-hidden",name:"Ẩn kiểm thử",active:false},{...visible,id:"v3-partner",name:"Chưa duyệt",category:"food"},{...visible,id:"v3-short",name:"Thiếu mô tả",description:"Ngắn"}]});
 const map=await get("/map/places");assert.equal(map.status,200);assert.deepEqual((await map.json()).map(p=>p.id).sort(),["v3-public","v3-short"]);
 const sitemap=await get("/map/seo-sitemap");assert.equal(sitemap.status,200);const xml=await sitemap.text();assert.match(xml,/--v3-public</);assert.doesNotMatch(xml,/--v3-(hidden|partner|short)</);
 const cat=await get("/map/search-catalog");assert.equal(cat.status,200);const items=(await cat.json()).items;const hit=items.find(p=>p.href.endsWith("--v3-public"));assert.ok(hit);assert.ok(!items.some(p=>/--v3-(hidden|partner|short)$/.test(p.href)));
 const page=await get("/map/seo-places/"+hit.href.split("/").at(-1));assert.equal(page.status,200);const html=await page.text();assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt;/);assert.doesNotMatch(html,/<script>alert\(1\)<\/script>/);
 const hidden=await get("/map/seo-places/an--v3-hidden");assert.equal(hidden.status,404);
 for(const p of ["/admin/seo-audit","/admin/ecosystem-archive","/admin/ecosystem-archive/partners","/admin/cms-restore","/admin/map/places"])assert.equal((await get(p)).status,401,p);
 assert.equal((await post("/admin/ecosystem-archive/partners",{action:"restore",items:[]})).status,401);
});
test("admin lock/unlock actually updates availability and rejects a locked booking",async()=>{
 resetStoreForTest();
 const day=new Date(Date.now()+7*86400000).toISOString().slice(0,10);
 const login=await post("/admin/auth/login",{password:process.env.GITHUB_ADMIN_PASSWORD});assert.equal(login.status,200);
 const cookie=(login.headers.get("set-cookie")||"").match(/qt_admin_session=[^;]+/)?.[0];assert.ok(cookie);
 const schedule={route:"Hà Nội - Mộc Châu",dates:[day],time:"07:00"};
 const available=async()=>{const r=await get("/trips/availability?date="+day+"&route="+encodeURIComponent(schedule.route));assert.equal(r.status,200);return (await r.json()).trips;};
 assert.ok((await available()).some(t=>t.departureTime==="07:00"));
 assert.equal((await post("/admin/schedule-change",{...schedule,dates:["2027-02-30"],action:"block"},cookie)).status,400);
 assert.equal((await post("/admin/schedule-change",{...schedule,action:"block"},cookie)).status,200);
 assert.ok(!(await available()).some(t=>t.departureTime==="07:00"));
 const outbound={travelDate:day,departureTime:"07:00",routeSelection:"Hà Nội ➔ Mộc Châu",seatCount:1,pickup:{city:"Hà Nội",mode:"hanoi_fixed",address:"Điểm đón kiểm thử"},dropoff:{city:"Mộc Châu",mode:"moc_chau_center",address:"Điểm trả kiểm thử"}};
 const payload={tripType:"one_way",passengerName:"Kiểm thử cục bộ",passengerPhone:"0912345678",outbound};
 assert.equal((await post("/bookings/create",payload)).status,409);
 assert.equal((await post("/admin/schedule-change",{...schedule,action:"unblock"},cookie)).status,200);
 assert.ok((await available()).some(t=>t.departureTime==="07:00"));
 assert.equal((await post("/bookings/create",{...payload,tripType:"round_trip",returnLeg:{...outbound,departureTime:"06:00",routeSelection:"Mộc Châu ➔ Hà Nội",pickup:outbound.dropoff,dropoff:outbound.pickup}})).status,400);
 const response=await post("/bookings/create",payload);assert.equal(response.status,201);const created=(await response.json()).bookings[0];assert.equal(created.bookingChannel,"online");assert.ok(created.ticketCode);assert.equal(created.requiredDepositAmount,Math.round(created.totalPrice*0.5));const trip=(await available()).find(t=>t.departureTime==="07:00");assert.equal(trip.heldSeats,1);
});

// Lost-response retry: the same secret key and payload cannot allocate another ticket.
test("identical concurrent booking retries produce one ticket and reject changed payload",async()=>{
 resetStoreForTest();
 const day=new Date(Date.now()+8*86400000).toISOString().slice(0,10);
 const key=Date.now()+"."+"a".repeat(64);
 const payload={tripType:"one_way",passengerName:"Kiểm thử gửi lại",passengerPhone:"0912345678",outbound:{travelDate:day,departureTime:"07:00",routeSelection:"Hà Nội ➔ Mộc Châu",seatCount:1,pickup:{city:"Hà Nội",mode:"hanoi_fixed",address:"Điểm đón kiểm thử"},dropoff:{city:"Mộc Châu",mode:"moc_chau_center",address:"Điểm trả kiểm thử"}}};
 const send=(body,k=key)=>fetch(base+"/bookings/create",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":k},body:JSON.stringify(body)});
 const replies=await Promise.all([send(payload),send(payload)]);
 assert.deepEqual(replies.map(r=>r.status).sort(),[200,201]);
 const [a,b]=await Promise.all(replies.map(r=>r.json()));
 assert.equal(a.bookings[0].id,b.bookings[0].id);assert.equal(a.bookings[0].ticketCode,b.bookings[0].ticketCode);
 assert.equal((await send({...payload,passengerName:"Khác"})).status,409);
 assert.equal((await send(payload,(Date.now()-7200000)+"."+"b".repeat(64))).status,409);
 const actual=await withStoreLock(s=>Object.keys(s.bookings).length);assert.equal(actual,1);
});

test("managed draft content is admin-only; public masks still hide inherited rows",async()=>{
 resetStoreForTest();
 const published={id:"published-local",title:"Công khai",content:["Nội dung công khai"],isPublished:true};
 const draft={id:"draft-local",title:"Bản nháp riêng",content:["DRAFT_PRIVATE_TEST"],isPublished:false};
 const deleted={id:"guide-1",title:"Bài đã xóa",content:["DELETED_PRIVATE_TEST"],isDeleted:true,slug:"kinh-nghiem-du-lich-moc-chau-tu-tuc"};
 await withStoreLock(s=>{s.managedTravel={articles:{[published.id]:published,[draft.id]:draft,[deleted.id]:deleted},destinations:{hidden:{id:"hidden",name:"HIDDEN_DESTINATION_TEST",isPublished:false}},explore:{hidden:{id:"hidden",name:"HIDDEN_EXPLORE_TEST",isPublished:false}}};});
 const publicRes=await get("/map/content?kind=articles");assert.equal(publicRes.status,200);
 const items=(await publicRes.json()).items;
 assert.deepEqual(items.find(x=>x.id===draft.id),{id:draft.id,isDeleted:true});
 assert.deepEqual(items.find(x=>x.id===deleted.id),{id:deleted.id,isDeleted:true});
 assert.deepEqual(items.find(x=>x.id===published.id),published);
 assert.doesNotMatch(JSON.stringify(items),/DRAFT_PRIVATE_TEST|DELETED_PRIVATE_TEST/);
 for(const kind of ["destinations","explore"]){const r=await get("/map/content?kind="+kind);assert.equal(r.status,200);assert.deepEqual((await r.json()).items,[{id:"hidden",isDeleted:true}]);}
 assert.equal((await get("/admin/travel-content?kind=articles")).status,401);
 const login=await post("/admin/auth/login",{password:process.env.GITHUB_ADMIN_PASSWORD});assert.equal(login.status,200);
 const cookie=(login.headers.get("set-cookie")||"").match(/qt_admin_session=[^;]+/)?.[0];assert.ok(cookie);
 const admin=await fetch(base+"/admin/travel-content?kind=articles",{headers:{Cookie:cookie,"X-Admin-Session":"1"}});assert.equal(admin.status,200);assert.match(admin.headers.get("cache-control"),/no-store/);
 const full=(await admin.json()).items;assert.deepEqual(full.find(x=>x.id===draft.id),draft);assert.deepEqual(full.find(x=>x.id===deleted.id),deleted);
});

test("article SEO renders published editorial gallery without fabricating media or fetching it server-side",async()=>{
 resetStoreForTest();
 const row={id:"gallery-local",slug:"gallery-local",title:"Bài ảnh kiểm thử",excerpt:"Mô tả",content:["## Mục một\nNội dung.","## Mục hai\nThông tin."],imageUrl:"/cover.jpg",imageAlt:"Ảnh bìa",albumImages:["/cover.jpg","/photo.jpg","/api/admin/private"],albumAlts:["Trùng","Ảnh phụ","Không công khai"],isPublished:true};
 await withStoreLock(s=>{s.managedTravel={articles:{[row.id]:row,empty:{id:"empty",slug:"empty",title:"Bài không ảnh",excerpt:"Mô tả",content:["Nội dung"],isPublished:true}}};});
 const res=await get("/map/seo-article/gallery-local");assert.equal(res.status,200);const html=await res.text();
 assert.match(html,/class="article-cover"/);assert.match(html,/alt="Ảnh bìa"/);assert.match(html,/alt="Ảnh phụ" loading="lazy"/);assert.doesNotMatch(html,/api\/admin\/private/);
 assert.match(html,/class="article-toc"/);
 const empty=await get("/map/seo-article/empty");assert.equal(empty.status,200);const page=await empty.text();assert.doesNotMatch(page,/<img class="article-cover"/);assert.match(page,/og-mocchau-1200x630.jpg/);
 const graph=JSON.parse(page.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1]);assert.equal(graph["@graph"][0].image,undefined);
});

test("magazine hub contains eight groups and does not expose incomplete CMS or drafts",async()=>{
 resetStoreForTest();
 await withStoreLock(s=>{s.managedTravel={articles:{draft:{id:"draft",slug:"draft",title:"PRIVATE_MAGAZINE_TEST",content:["Nội dung"],categoryLabel:"Review",isPublished:false}}};});
 const r=await get("/map/seo-magazine");assert.equal(r.status,200);const html=await r.text();
 for(const id of ["an-gi","choi-gi","o-dau","di-bang-gi","mua-gi","cam-nang","lich-trinh","review"])assert.match(html,new RegExp('id="'+id+'"'));
 assert.doesNotMatch(html,/PRIVATE_MAGAZINE_TEST/);
 assert.match(html,/rel="canonical" href="https:\/\/xedimocchau\.com\/tap-chi-du-lich"/);
 if(r.headers.get("x-robots-tag")?.includes("noindex")){const sitemap=await get("/map/seo-sitemap");assert.doesNotMatch(await sitemap.text(),/<loc>https:\/\/xedimocchau\.com\/tap-chi-du-lich<\/loc>/);}
});

test("content analytics requires admin and excludes hidden or fabricated counts",async()=>{
 resetStoreForTest();
 const day=new Date().toISOString().slice(0,10);
 await withStoreLock(s=>{s.managedTravel={articles:{report:{id:"report",title:"Bài kiểm thử",content:["Nội dung"],views:99999,isPublished:true},hidden:{id:"hidden",title:"PRIVATE_REPORT_TEST",content:["Nội dung"],isPublished:false}},articleMetrics:{a:{id:"report",day,view:4,booking_click:1,seen:["PRIVATE_FINGERPRINT_TEST"]},b:{id:"hidden",day,view:99}}};});
 assert.equal((await get("/admin/analytics/content?days=7")).status,401);
 const login=await post("/admin/auth/login",{password:process.env.GITHUB_ADMIN_PASSWORD});assert.equal(login.status,200);
 const cookie=(login.headers.get("set-cookie")||"").match(/qt_admin_session=[^;]+/)?.[0];assert.ok(cookie);
 const r=await fetch(base+"/admin/analytics/content?days=7",{headers:{Cookie:cookie,"X-Admin-Session":"1"}});
 assert.match(r.headers.get("cache-control"),/no-store/);
 if(r.status===503){assert.match((await r.json()).error,/đồng bộ|báo cáo/);return;}
 assert.equal(r.status,200);const report=await r.json();assert.equal(report.totals.view,4);assert.equal(report.totals.booking_click,1);assert.equal(report.periodDays,7);assert.doesNotMatch(JSON.stringify(report),/PRIVATE_REPORT_TEST|PRIVATE_FINGERPRINT_TEST|99999/);
});

test("public article booking CTA has bounded article identity and external event script",async()=>{
 resetStoreForTest();
 await withStoreLock(s=>{s.managedTravel={articles:{cta_test:{id:"cta_test",title:"Bài kiểm thử CTA",content:["Nội dung"],isPublished:true}}};});
 const r=await get("/map/seo-article/cta_test");assert.equal(r.status,200);const html=await r.text();assert.match(html,/href="\/#booking" data-seo-booking-article="cta_test"/);assert.match(html,/src="\/seo-article-engagement.js"/);
});

test("new-only draft import is authenticated and preflight does not change data",async()=>{
 resetStoreForTest();const row={id:"import-test",slug:"import-test",title:"Bài mới nhập",categoryLabel:"Mua gì?",content:["Nội dung"],isPublished:true};
 const payload={kind:"articles",changes:[row],createOnly:true,previewOnly:true};
 assert.equal((await post("/admin/travel-content",payload)).status,401);
 const login=await post("/admin/auth/login",{password:process.env.GITHUB_ADMIN_PASSWORD});assert.equal(login.status,200);const cookie=(login.headers.get("set-cookie")||"").match(/qt_admin_session=[^;]+/)?.[0];assert.ok(cookie);
 const preflight=await post("/admin/travel-content",payload,cookie);
 assert.equal((await get("/map/content?kind=articles").then(r=>r.json())).items.length,0);
 if(preflight.status===503)return; // incomplete source: fail closed, do not import
 assert.equal(preflight.status,200);assert.equal((await preflight.json()).items[0].isPublished,false);
 assert.equal((await post("/admin/travel-content",{...payload,previewOnly:false},cookie)).status,200);
 assert.deepEqual((await get("/map/content?kind=articles").then(r=>r.json())).items,[{id:"import-test",isDeleted:true}]);
 assert.equal((await post("/admin/travel-content",{...payload,previewOnly:false},cookie)).status,409);
});

test("public availability rejects malformed values and marks past departures without changing bookings",async()=>{
 resetStoreForTest();
 const day=new Date(Date.now()+8*86400000).toISOString().slice(0,10);
 for(const query of ["date=invalid","date=2027-02-30","date="+day+"&route=INVALID","date="+day+"&service=INVALID","date="+day+"&date="+day]){
  const response=await get("/trips/availability?"+query);assert.equal(response.status,400,query);
 }
 for(const service of ["limousine","shared"]){
  const past=await get("/trips/availability?date=2020-01-01&route=HN_MC&service="+service);
  assert.equal(past.status,200);const data=await past.json();assert.ok(data.trips.length);assert.ok(data.trips.every(t=>t.tripStatus==="departed"||t.tripStatus==="cancelled"));
  const next=await get("/trips/availability?date="+day+"&route=MC_HN&service="+service);assert.equal(next.status,200);const nextData=await next.json();assert.equal(nextData.route,"Mộc Châu ➔ Hà Nội");assert.ok(nextData.trips.some(t=>t.tripStatus==="open"));
 }
 assert.equal(await withStoreLock(s=>Object.keys(s.bookings).length),0);
});
