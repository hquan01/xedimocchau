import assert from "node:assert/strict";
import express from "express";
import path from "node:path";
import {chromium} from "playwright";
const app=express(),dist=path.resolve("dist");
// UI smoke tests serve the built app locally. All API calls are intercepted
// and all external traffic blocked, so no live bookings or user records are touched.
app.use(express.static(dist));
// The real Vercel platform serves its own analytics script. No telemetry in local tests.
app.get("/_vercel/insights/script.js",(_req,res)=>res.type("application/javascript").send("/* telemetry disabled in isolated smoke test */"));
app.post("/_vercel/insights/*",(_req,res)=>res.status(204).end());
// Never return HTML for a missing JS or CSS asset; keep genuine asset failures visible.
app.get("*",(req,res)=>{if(path.extname(req.path))return res.status(404).end();return res.sendFile(path.join(dist,"index.html"));});
const server=await new Promise(resolve=>{const s=app.listen(0,"127.0.0.1",()=>resolve(s))});
const origin="http://127.0.0.1:"+server.address().port;
let browser;const results=[];
async function scenario(name,fn){
 try{await fn();results.push({name,ok:true});console.log("PASS "+name)}
 catch(error){results.push({name,ok:false});console.error("FAIL "+name+": "+error.message)}
}
async function newPage(viewport,withTrips=false,touch=false){
 const ctx=await browser.newContext({viewport,serviceWorkers:"block",hasTouch:touch,isMobile:touch});
 const errors=[],requests=[];
 await ctx.route("**/*",async route=>{
  const u=new URL(route.request().url());
  if(u.origin!==origin){await route.abort();return}
  if(!u.pathname.startsWith("/api/")){await route.continue();return}
  const method=route.request().method();
  requests.push({path:u.pathname,method});
  if(method!=="GET"&&method!=="HEAD"){await route.fulfill({status:403,json:{error:"UI smoke test blocks writes"}});return}
  let json={items:[],groups:[],enabled:false};
  if(u.pathname==="/api/admin/auth/status")json={authenticated:false,passwordConfigured:true};
  else if(u.pathname==="/api/map/places")json=[{id:"test1",name:"Điểm bản đồ kiểm thử",category:"sight",active:true,lat:20.85,lng:104.63},{id:"hidden",name:"Không công khai",active:false}];
  else if(u.pathname==="/api/map/search-catalog")json={complete:true,items:[{kind:"map",title:"Đồi chè kiểm thử",description:"Dữ liệu giả lập chỉ dùng kiểm thử.",href:"/dia-diem-ban-do/doi-che--test1"}]};
  else if(u.pathname==="/api/trips/availability")json={date:u.searchParams.get("date"),route:u.searchParams.get("route"),trips:withTrips?[{departureTime:"09:00",capacity:9,remainingSeats:2,tripStatus:"scheduled"},{departureTime:"11:00",capacity:9,remainingSeats:6,tripStatus:"scheduled"},{departureTime:"13:00",capacity:9,remainingSeats:0,tripStatus:"full"}]:[],unitFare:300000,mocChauZones:{}};
  else if(u.pathname==="/api/travel-weather"){
   // Synthetic weather data are used ONLY inside the isolated UI test.
   const now=Date.now(),start=Math.floor(now/3600000)*3600000;
   const slots=Array.from({length:192},(_,i)=>{const t=start+i*3600000;return {time:new Date(t).toISOString(),local:new Date(t+7*3600000).toISOString().slice(0,16).replace("T"," "),temperature:i===0?25:23,humidity:85,wind:2,lowCloud:75,cloud:80,fog:0,rain:0,rainHours:1,symbol:"partlycloudy_day",dewPoint:20,windDirection:180,gust:3,stepHours:1}});
   json={source:"MET Norway · ECMWF",comparisonConfigured:false,points:[["center","Trung tâm Mộc Châu",20.85,104.64],["pa-phach","Cầu Mây Pa Phách",20.7676038,104.6900862],["mu-nau","Cafe Mu Náu Ơi",20.8555727,104.6194115]].map(([id,name,lat,lon])=>({id,name,lat,lon,forecast:{updatedAt:new Date(now).toISOString(),retrievedAt:new Date(now).toISOString(),slots}}))};
  }
  await route.fulfill({status:200,json});
 });
 const page=await ctx.newPage();page.on("pageerror",e=>errors.push(e.stack||e.message));
 return {ctx,page,errors,requests};
}
try{
 browser=await chromium.launch({headless:true});
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
  await scenario("Public home and on-demand search "+viewport.width,async()=>{
   const {ctx,page,errors,requests}=await newPage(viewport);
   const chunks=[];page.on("request",r=>{if(r.url().includes("/assets/"))chunks.push(r.url())});
   try{
    await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
    await page.getByRole("region",{name:"Đặt xe Hà Nội – Mộc Châu"}).getByRole("heading",{name:"Hà Nội ⇄ Mộc Châu",exact:true}).waitFor({timeout:20000});
    assert.ok(!chunks.some(url=>/ExistingApp-|OperatorPanel-/.test(url)),"admin portal loaded on home");
    const intro=page.getByRole("region",{name:"Thông tin nổi bật"});
    await intro.getByRole("heading",{name:/Đặt QT Limousine.*An tâm lên xe.*thảnh thơi khám phá/}).waitFor();
    const pause=intro.getByRole("button",{name:"Tạm dừng banner",exact:true});
    await pause.waitFor();
    const card=page.locator("#home-booking-card"),before=await card.boundingBox();
    const beforeDocumentY=await card.evaluate(el=>el.getBoundingClientRect().top+window.scrollY);
    const artwork=await intro.locator("[data-premium-banner]").boundingBox(),strip=await intro.locator("[data-slogan-strip]").boundingBox(),slogan=await intro.getByRole("heading",{name:/Đặt QT Limousine.*An tâm lên xe/}).boundingBox();
    const controls=await intro.locator("[data-banner-controls]").boundingBox();
    assert.ok(before.y+before.height<=artwork.y,"booking-first layout must not overlap artwork");
    assert.ok(artwork.y+artwork.height<=strip.y+1,"banner artwork overlaps slogan strip");
    assert.ok(slogan.y>=strip.y&&slogan.y+slogan.height<=strip.y+strip.height,"slogan outside strip");
    assert.ok(controls.y>=strip.y&&controls.y+controls.height<=strip.y+strip.height,"pause control outside strip");
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"page overflows viewport");
    assert.equal(await intro.locator('[aria-label="Vị trí banner"]').count(),0);
    assert.equal(await intro.getByRole("button",{name:"Banner sau",exact:true}).count(),0);
    const original=await intro.locator("[data-banner-link]").getAttribute("data-banner-target");
    await page.waitForFunction(old=>document.querySelector("[data-banner-link]")?.getAttribute("data-banner-target")!==old,original,{timeout:18000});
    assert.equal(await intro.locator("[data-premium-banner] img").count(),1,"old artwork remains underneath");
    await pause.click();
    assert.equal(await intro.getByRole("button",{name:"Phát banner",exact:true}).getAttribute("aria-pressed"),"true");
    const afterDocumentY=await card.evaluate(el=>el.getBoundingClientRect().top+window.scrollY);assert.ok(Math.abs(afterDocumentY-beforeDocumentY)<=1,"banner navigation shifts booking form in document");
    if(viewport.width>=1024){const search=card.getByRole("button",{name:"TÌM CHUYẾN XE"});const date=card.getByLabel("Ngày đi",{exact:true});const sb=await search.boundingBox(),db=await date.boundingBox();assert.ok(Math.abs(sb.y+sb.height-(db.y+db.height))<4,"desktop search must align with fields");}
    
    assert.equal(await page.locator("[data-journey-loading]").count(),0,"loader must disappear when app is ready");
    const weather=page.getByRole("region",{name:"Thời tiết và săn mây Mộc Châu"});
    await weather.getByText("25°C",{exact:true}).waitFor({timeout:10000});
    assert.equal(await weather.locator("#weather-expanded").count(),0,"weather must start collapsed");
    assert.equal(await weather.getByRole("button",{name:"48 giờ tới"}).getAttribute("aria-expanded"),"false");
    await weather.getByRole("button",{name:"48 giờ tới"}).click();
    await weather.getByRole("img",{name:/Dự báo nhiệt độ từ/}).waitFor();
    assert.equal(await weather.getByRole("button",{name:"48 giờ tới"}).getAttribute("aria-expanded"),"true");
    await weather.getByRole("button",{name:"7 ngày tới"}).click();
    await weather.getByRole("heading",{name:"Hôm nay & 7 ngày tới"}).waitFor();
    assert.equal(await weather.getByRole("img",{name:/Dự báo nhiệt độ từ/}).count(),0);
    await weather.getByRole("button",{name:"Săn mây",exact:true}).click();
    await weather.getByRole("heading",{name:"Săn mây tại 2 điểm"}).waitFor();
    await weather.getByRole("button",{name:"Thu gọn dự báo"}).click();
    assert.equal(await weather.locator("#weather-expanded").count(),0);
    const quick=page.getByRole("region",{name:"Lối vào nhanh"});
    assert.equal(await quick.getByRole("button").count(),12);
    assert.equal(await quick.getByRole("link",{name:"Tạp chí du lịch →"}).getAttribute("href"),"/tap-chi-du-lich");
    for(const name of ["Ăn gì?","Chơi gì?","Ở đâu?","Đi bằng gì?","Mua gì?","Tra cứu vé","Bản đồ","Lịch trình","Thời tiết","Cẩm nang","Cộng đồng","Check uy tín"])assert.equal(await quick.getByRole("button",{name,exact:true}).count(),1);
    assert.equal(await page.getByRole("region",{name:"Tạp chí du lịch",exact:true}).count(),0);
    assert.equal(await page.getByRole("region",{name:"Đặt xe Hà Nội – Mộc Châu"}).locator("#home-booking-card").count(),1,"booking must be in the dedicated booking-first section");
    assert.ok(!chunks.some(url=>/GuideLibrary-/.test(url)),"home eagerly loaded article feed");
    assert.ok(!requests.some(r=>r.path==="/api/map/content"),"home eagerly fetched catalogs");
    assert.ok(await quick.evaluate(el=>el.getBoundingClientRect().right<=innerWidth+1&&el.scrollWidth<=el.clientWidth+1),"navigation overflows viewport");
    await page.getByRole("region",{name:"Tìm chuyến xe"}).getByRole("button",{name:"Xe ghép",exact:true}).click();
    assert.equal(await page.getByRole("region",{name:"Tìm chuyến xe"}).getByRole("button",{name:"Xe ghép",exact:true}).getAttribute("aria-pressed"),"true");
    await page.getByRole("region",{name:"Tìm chuyến xe"}).getByRole("button",{name:"Limousine",exact:true}).click();
    await quick.getByRole("button",{name:"Tra cứu vé",exact:true}).click();
    await page.getByRole("heading",{name:/Tra cứu vé điện tử/}).waitFor({timeout:10000});
    await page.getByRole("button",{name:"Trang chủ",exact:true}).last().click();
    await intro.waitFor();
    assert.ok(await page.evaluate(()=>document.querySelector("#home-booking-card").getBoundingClientRect().right<=window.innerWidth+1),"booking card overflows viewport");
    const nav=viewport.width<768?page.getByRole("navigation",{name:"Điều hướng chính"}):page.locator("header nav");
    assert.equal(await nav.getByRole("button").count(),5);
    await page.getByRole("button",{name:"Tìm kiếm toàn website"}).click();
    const dialog=page.getByRole("dialog",{name:"Tìm kiếm Mộc Châu"});
    await dialog.waitFor({timeout:10000});
    await dialog.getByRole("searchbox").fill("doi che");
    await dialog.getByRole("link",{name:/Đồi chè kiểm thử/}).waitFor({timeout:10000});
    await dialog.getByRole("button",{name:"Đóng tìm kiếm"}).click();
    await dialog.waitFor({state:"detached"});
    assert.ok(chunks.some(url=>/GlobalTravelSearch-/.test(url)),"search chunk was not loaded on demand");
    await nav.getByRole("button",{name:"Đặt xe",exact:true}).click();
    await page.locator("#booking-form").waitFor({timeout:10000});
    await page.getByRole("button",{name:"Lưu để đặt tiếp"}).click();
    await page.getByRole("button",{name:"Dùng hành trình đã lưu"}).waitFor({timeout:10000});
    const draft=await page.evaluate(()=>JSON.parse(sessionStorage.getItem("qt-booking-itinerary-v3")));
    assert.ok(draft&&draft.outDate&&!Object.hasOwn(draft,"passengerPhone"),"invalid draft");
    await nav.getByRole("button",{name:"Tài khoản",exact:true}).click();
    await page.getByRole("heading",{name:/Tra cứu vé điện tử/}).waitFor({timeout:10000});
    assert.ok(!requests.some(r=>r.method==="POST"&&r.path.startsWith("/api/bookings/")),"unexpected booking mutation");
    assert.deepEqual(errors,[]);
   }finally{await ctx.close()}
  });
 }
 for(const viewport of [{width:320,height:740},{width:1440,height:900}]){
 await scenario("CMS banner image links and responsive controls "+viewport.width,async()=>{
  const {ctx,page,errors,requests}=await newPage(viewport,false,viewport.width<400);
  try{
   // Local fixture only: no production CMS changes or external browsing.
   await ctx.route("**/api/public-content/site",route=>route.fulfill({status:200,json:{content:{heroTitle:"Banner đặt xe kiểm thử",heroTarget:"booking",heroImageUrl:"/mocchau-hero-v5.jpg",heroVisible:true,heroSlides:[{id:"article-test",title:"Banner bài viết kiểm thử",imageUrl:"/mocchau-flower-v5.jpg",description:"",target:"article:guide-4",visible:true},{id:"external-test",title:"Banner liên kết kiểm thử",imageUrl:"/mocchau-tea-v5.jpg",description:"",target:"https://example.com/banner-test",visible:true}]}}}));
   await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
   const hero=page.getByRole("region",{name:"Thông tin nổi bật"});
   await hero.locator('[data-banner-link][data-banner-target="booking"]').click();
   await page.locator("#booking-form").waitFor();
   await page.getByRole("button",{name:"Trang chủ",exact:true}).last().click();
   await hero.locator('[data-banner-link][data-banner-target="booking"]').waitFor();
   await hero.getByRole("button",{name:"Tạm dừng banner",exact:true}).click();
   const artwork=hero.locator("[data-premium-banner]");
   const gesture=async(direction)=>{
    await artwork.scrollIntoViewIfNeeded();
    const b=await artwork.boundingBox(),y=b.y+b.height/2,x=b.x+b.width/2,dx=Math.min(85,b.width/4)*direction;
    if(viewport.width<400){
     // Chromium CDP touch events exercise native pointer/touch behavior.
     const session=await ctx.newCDPSession(page);
     await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
     for(let n=1;n<=5;n++)await session.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+dx*n/5,y}]});
     await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
     await session.detach();
    }else{
     await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y,{steps:6});await page.mouse.up();
    }
   };
   await gesture(-1);
   const article=hero.locator('a[data-banner-link][data-banner-target="article:guide-4"]');
   await article.waitFor({timeout:4000});assert.equal(await article.getAttribute("href"),"/?bai-viet=guide-4#guide");
   assert.equal(await hero.locator("[data-premium-banner] img").count(),1);
   assert.equal(await page.getByRole("dialog").count(),0,"swipe opened article");
   await gesture(-1);
   const external=hero.locator('a[data-banner-link][data-banner-target="https://example.com/banner-test"]');
   await external.waitFor({timeout:4000});assert.equal(await external.getAttribute("href"),"https://example.com/banner-test");assert.equal(await external.getAttribute("target"),"_blank");
   assert.equal(ctx.pages().length,1,"drag opened external link");
   await gesture(1);await article.waitFor({timeout:4000});
   await article.click();
   await page.getByRole("dialog").getByRole("button",{name:"Đóng bài viết"}).waitFor();
   assert.ok(page.url().includes("bai-viet=guide-4"));
   await page.getByRole("button",{name:"Đóng bài viết"}).click();
   assert.ok(!requests.some(r=>r.method==="POST"&&r.path.startsWith("/api/bookings/")));assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
 });
 }
 await scenario("Home round trip preserves dates and selected seats; category back and forward",async()=>{
  const {ctx,page,errors,requests}=await newPage({width:390,height:844},true);
  try{
   await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
   const home=page.locator("#home-booking-card");await home.waitFor();
   const day=new Date(Date.now()+7*36000000/10+86400000).toISOString().slice(0,10);
   const back=new Date(Date.now()+7*36000000/10+3*86400000).toISOString().slice(0,10);
   await home.getByRole("button",{name:"Khứ hồi",exact:true}).click();
   await home.getByLabel("Ngày đi",{exact:true}).fill(day);
   await home.getByLabel("Ngày về",{exact:true}).fill(back);
   await home.getByLabel("Số ghế",{exact:true}).selectOption("3");
   await home.getByRole("button",{name:"TÌM CHUYẾN XE"}).click();
   const form=page.locator("#booking-form");await form.waitFor();
   assert.ok((await form.locator('input[type="date"]').evaluateAll(els=>els.map(e=>e.value))).includes(back));
   assert.equal(await form.locator('input[type="date"]').first().inputValue(),day);
   await page.getByRole("button",{name:"Trang chủ",exact:true}).last().click();
   const quick=page.getByRole("region",{name:"Lối vào nhanh"});
   await quick.getByRole("button",{name:"Ăn gì?",exact:true}).click();
   const results=page.locator("#explore-results");await results.getByRole("heading",{name:/Ăn gì/}).waitFor();
   const chooser=page.locator('[aria-label="Khám phá theo nhu cầu"]');
   await chooser.getByRole("button",{name:/Chơi gì/}).click();
   await results.getByRole("heading",{name:/Chơi gì/}).waitFor();
   assert.ok(page.url().includes("explore=play"));
   await page.goBack();await results.getByRole("heading",{name:/Ăn gì/}).waitFor();
   await page.goForward();await results.getByRole("heading",{name:/Chơi gì/}).waitFor();
   await page.reload();await results.getByRole("heading",{name:/Chơi gì/}).waitFor();
   assert.ok(!requests.some(r=>r.method==="POST"&&r.path.startsWith("/api/bookings/")));assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
 });
 await scenario("Booking alternatives and unavailable seats on mobile",async()=>{
  const {ctx,page,errors,requests}=await newPage({width:390,height:844},true);
  try{
   await page.goto(origin+"/",{waitUntil:"domcontentloaded"});
   await page.getByRole("navigation",{name:"Điều hướng chính"}).getByRole("button",{name:"Đặt xe",exact:true}).click();
   const form=page.locator("#booking-form");await form.waitFor();
   const tomorrow=new Date(Date.now()+7*3600000+86400000).toISOString().slice(0,10);
   await form.locator('input[type="date"]').first().fill(tomorrow);
   const seatSelect=form.locator("select").filter({has:page.locator('option', {hasText:/^6 ghế$/})}).first();
   await seatSelect.selectOption("6");
   const insufficient=form.getByRole("button",{name:/09:00.*Chỉ còn 2 chỗ/});
   await insufficient.waitFor();assert.equal(await insufficient.isDisabled(),true);
   await form.getByRole("button",{name:/11:00.*còn 6/i}).first().waitFor();
   await form.getByRole("button",{name:/11:00.*còn 6/i}).first().click();
   assert.equal(await form.getByRole("button",{name:/13:00.*(Đóng chuyến|Hết chỗ)/}).isDisabled(),true);
   assert.ok(!requests.some(r=>r.method==="POST"&&r.path.startsWith("/api/bookings/")));
   assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
 });
 await scenario("Static first paint has local journey icon and usable navigation without JavaScript",async()=>{
  const ctx=await browser.newContext({javaScriptEnabled:false,reducedMotion:"reduce",viewport:{width:320,height:700}});
  try{const page=await ctx.newPage();await page.goto(origin+"/",{waitUntil:"domcontentloaded"});const icon=page.locator(".qt-first-ride");
  await icon.waitFor();assert.ok(await icon.evaluate(el=>el.complete&&el.naturalWidth>0));assert.equal(await icon.evaluate(el=>getComputedStyle(el).animationName),"none");assert.equal(await page.getByRole("link",{name:"Tra cứu chuyến và đặt vé"}).count(),1);
  }finally{await ctx.close()}
 });
 await scenario("Admin direct entry loads only on demand and shows authentication gate",async()=>{
  const {ctx,page,errors}=await newPage({width:1200,height:800});
  const chunks=[];page.on("request",r=>{if(r.url().includes("/assets/"))chunks.push(r.url())});
  try{await page.goto(origin+"/admin",{waitUntil:"domcontentloaded"});await page.getByRole("heading",{name:/Đăng Nhập Điều Hành QT Limousine/}).waitFor({timeout:20000});
   assert.ok(chunks.some(url=>/ExistingApp-/.test(url)));assert.ok(!chunks.some(url=>/OperatorPanel-/.test(url)));assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
 });
 await scenario("Admin manifest PNG download on mobile and desktop using isolated fixture",async()=>{
  const {createServer}=await import("vite");
  const vite=await createServer({configFile:false,server:{host:"127.0.0.1",port:0},logLevel:"error"});
  await vite.listen();
  const local="http://127.0.0.1:"+vite.httpServer.address().port;
  try{
   for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
    const ctx=await browser.newContext({viewport,acceptDownloads:true});
    try{
     await ctx.route("**/*",route=>new URL(route.request().url()).origin===local?route.continue():route.abort());
     const page=await ctx.newPage();await page.goto(local+"/");
     const result=await page.evaluate(async()=>{
      const {renderDispatchManifest}=await import("/src/lib/dispatchManifest.ts");
      const group={type:"limousine",route:"Hà Nội → Mộc Châu",date:"2026-12-15",time:"09:00",rows:[]};
      const fixture={type:"limousine",status:"confirmed",passengerName:"Khách kiểm thử",passengerPhone:"0000000000",pickupPoint:"Điểm đón kiểm thử ".repeat(12),dropoffPoint:"Điểm trả kiểm thử",seatCount:2};
      const empty=await renderDispatchManifest({...group,rows:[{...fixture,status:"cancelled"}]});
      const rows=Array.from({length:24},(_,i)=>({...fixture,id:"test"+i,ticketCode:"TEST"+i}));
      rows.push({...fixture,id:"archived",adminArchivedAt:"2026-12-14"});
      const images=await renderDispatchManifest({...group,rows});
      const info=[];for(const image of images){const bitmap=await createImageBitmap(image.blob);const bytes=new Uint8Array(await image.blob.arrayBuffer());info.push({width:bitmap.width,height:bitmap.height,type:image.blob.type,signature:Array.from(bytes.slice(0,8)),name:image.name});bitmap.close();}
      const first=images[0];const url=URL.createObjectURL(first.blob);const a=document.createElement("a");a.href=url;a.download=first.name;a.textContent="Download PNG";document.body.append(a);
      return {empty:empty.length,info};
     });
     assert.equal(result.empty,0);assert.ok(result.info.length>1);
     for(const img of result.info){assert.equal(img.width,1080);assert.ok(img.height<=3800);assert.equal(img.type,"image/png");assert.deepEqual(img.signature,[137,80,78,71,13,10,26,10]);assert.match(img.name,/\.png$/);}
     const downloaded=page.waitForEvent("download");await page.getByText("Download PNG",{exact:true}).click();const download=await downloaded;assert.equal(await download.failure(),null);assert.match(download.suggestedFilename(),/danh-sach-chuyen.*\.png$/);
    }finally{await ctx.close();}
   }
  }finally{await vite.close();}
 });
 await scenario("Travel Plan mobile edits, IndexedDB photo persistence and booking handoff without writes",async()=>{
  const {ctx,page,errors,requests}=await newPage({width:390,height:844},true);
  try{
   await page.goto(origin+"/#travel_plan",{waitUntil:"domcontentloaded"});
   await page.getByRole("button",{name:"Nội dung",exact:true}).waitFor({timeout:20000});
   await page.getByRole("button",{name:"Lịch trình",exact:true}).last().click();
   await page.getByRole("button",{name:"+ Thêm ngày",exact:true}).click();
   await page.getByPlaceholder("Tên hoạt động...").fill("Hoạt động kiểm thử");
   await page.getByRole("button",{name:"Thêm vào ngày 1",exact:true}).click();
   await page.getByText("Hoạt động kiểm thử",{exact:true}).waitFor();
   await page.getByRole("button",{name:"Điểm muốn đến",exact:true}).click();
   await page.getByRole("textbox",{name:"Tên điểm đến"}).fill("Điểm kiểm thử");
   await page.getByRole("button",{name:"Thêm điểm",exact:true}).click();
   await page.getByText("Điểm kiểm thử",{exact:true}).waitFor();
   await page.evaluate(()=>localStorage.setItem("moc-chau-mini-world-trip-v1",JSON.stringify({ids:["test1","hidden"]})));
   await page.getByRole("button",{name:"Nhập điểm đã chọn trên bản đồ",exact:true}).click();
   await page.getByText("Điểm bản đồ kiểm thử",{exact:true}).waitFor();
   assert.equal(await page.getByText("Không công khai",{exact:true}).count(),0);
   await page.getByRole("button",{name:"Nội dung",exact:true}).click();
   await page.getByRole("textbox",{name:"Tên ý tưởng"}).fill("Ảnh kiểm thử");
   const data=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=20;c.height=20;const ctx=c.getContext("2d");ctx.fillRect(0,0,20,20);return c.toDataURL("image/png").split(",")[1]});
   await page.locator("#plan-photo-input").setInputFiles({name:"fixture.png",mimeType:"image/png",buffer:Buffer.from(data,"base64")});
   await page.getByRole("button",{name:"Thêm ý tưởng",exact:true}).click();
   await page.getByRole("img",{name:"Ảnh kiểm thử"}).waitFor();
   await page.waitForFunction(()=>{const img=document.querySelector('img[alt="Ảnh kiểm thử"]');return img?.complete&&img.naturalWidth>0});
   await page.reload({waitUntil:"domcontentloaded"});
   await page.getByRole("button",{name:"Nội dung",exact:true}).click();
   await page.waitForFunction(()=>{const img=document.querySelector('img[alt="Ảnh kiểm thử"]');return img?.complete&&img.naturalWidth>0});
   const plan=await page.evaluate(()=>JSON.parse(localStorage.getItem("qt_moc_chau_demo_v3")).plan);
   assert.equal(plan.days.length,3);assert.equal(plan.days[0].items[0].title,"Hoạt động kiểm thử");assert.equal(plan.spots[0].name,"Điểm kiểm thử");assert.ok(plan.contentIdeas[0].photoId);assert.ok(!JSON.stringify(plan).includes("data:image"));
   await page.getByRole("button",{name:"Hôm nay",exact:true}).last().click();
   await page.getByRole("button",{name:/Vé xe QT Limousine/}).click();
   await page.locator("#booking-form").waitFor();
   assert.ok(!requests.some(r=>r.method==="POST"&&r.path.startsWith("/api/bookings/")));
   assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
 });
 for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
 await scenario("Explore compact list, detail disclosure and independent reveal "+viewport.width,async()=>{
  const {ctx,page,errors,requests}=await newPage(viewport);
  try{
   await page.goto(origin+"/?explore=all#explore",{waitUntil:"domcontentloaded"});
   const chooser=page.locator('[aria-label="Khám phá theo nhu cầu"]');await chooser.getByRole("button",{name:/Ăn gì/}).waitFor();
   assert.equal(await page.locator("#explore-results").count(),0,"results must not be mounted until selected");
   assert.equal(await page.getByText("Bộ lọc chi tiết",{exact:true}).count(),0);
   await page.getByRole("searchbox",{name:"Tìm trong danh mục khám phá"}).fill("mộc châu");
   const results=page.locator("#explore-results");
   const service=results.getByRole("region",{name:"Dịch vụ và địa điểm"});
   await service.locator("article").first().waitFor();
   const initial=await service.locator("article").count();
   assert.ok(initial>0&&initial<=4,"default service preview exceeds four cards");
   const destinations=results.getByRole("region",{name:"Điểm tham quan và check-in"});
   assert.ok(await destinations.locator("article").count()<=6,"default destination preview exceeds six cards");
   const card=service.locator("article").first(),details=card.locator("details");
   assert.equal(await details.getAttribute("open"),null);
   const summary=card.locator("p.line-clamp-3");assert.equal(await summary.count(),1);assert.equal(await summary.evaluate(el=>getComputedStyle(el).webkitLineClamp),"3");
   await details.locator("summary").click();
   assert.equal(await details.evaluate(el=>el.open),true);
   await card.getByRole("button",{name:"Hỏi đặt dịch vụ"}).waitFor();
   await details.locator("summary").click();
   assert.equal(await details.evaluate(el=>el.open),false);
   const show=service.getByRole("button",{name:/Xem tất cả dịch vụ/});
   if(await show.count()){
    const destinationCount=await destinations.locator("article").count();
    await show.click();
    assert.ok(await service.locator("article").count()>initial);
    assert.equal(await destinations.locator("article").count(),destinationCount);
    await service.getByRole("button",{name:"Thu gọn dịch vụ"}).click();
    assert.equal(await service.locator("article").count(),initial);
   }
   assert.ok(await results.evaluate(el=>el.scrollWidth<=el.clientWidth+1),"catalog overflows viewport");
   assert.ok(!requests.some(r=>r.method==="POST"&&r.path.startsWith("/api/bookings/")));
   assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
 });
 }
 await scenario("Explore 5.5 category entry, local favorites and catalog handoff",async()=>{
  const {ctx,page,errors,requests}=await newPage({width:390,height:844});
  try{
   await page.goto(origin+"/?explore=food#explore",{waitUntil:"domcontentloaded"});
   const cards=page.locator('[aria-label="Khám phá theo nhu cầu"]');await cards.getByRole("button",{name:/Ăn gì/}).waitFor();assert.ok(await cards.getByRole("button").count()>0);assert.equal(await cards.locator('img[src="/mocchau-tea-v5.jpg"],img[src="/mocchau-stay-v5.jpg"],img[src="/mocchau-flower-v5.jpg"]').count(),0);
   const results=page.locator("#explore-results");
   await results.getByRole("heading",{name:/Ăn gì/}).waitFor({timeout:20000});
   const card=results.locator("article").first();await card.waitFor();
   await card.getByRole("button",{name:/Lưu yêu thích/}).click();
   assert.equal(await card.getByRole("button",{name:/Đã lưu/}).count(),1);
   await card.getByRole("button",{name:"+ Thêm lịch trình",exact:true}).click();
   await page.getByRole("button",{name:/Lịch trình của tôi/}).first().click();
   await page.getByRole("button",{name:"Lịch trình",exact:true}).last().click();
   await page.getByRole("button",{name:"Điểm muốn đến",exact:true}).click();
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("qt_moc_chau_demo_v3")||"{}").plan?.spots?.some(p=>p.sourceKey==="service:ec8"));
   assert.ok(!requests.some(r=>r.method==="POST"&&r.path.startsWith("/api/bookings/")));
   assert.deepEqual(errors,[]);
  }finally{await ctx.close()}
 });

 await scenario("CTV payment dialog: isolated partial payment, API failure and full settlement",async()=>{
  const {createServer}=await import("vite"),entry="/__payer_fixture.tsx";
  const vite=await createServer({configFile:false,plugins:[{name:"payer-fixture",resolveId(id){if(id===entry)return id},load(id){if(id===entry)return 'import React from "react";import {createRoot} from "react-dom/client";import Panel from "/src/components/operator/TicketPayerReconciliation.tsx";createRoot(document.getElementById("root")).render(React.createElement(Panel));'}}],server:{host:"127.0.0.1",port:0},logLevel:"error"});
  await vite.listen();const local="http://127.0.0.1:"+vite.httpServer.address().port;
  try{for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
   const ctx=await browser.newContext({viewport,serviceWorkers:"block"}),payer={name:"Đối tác kiểm thử",kind:"homestay"};
   let row={bookingId:"fixture-payment",payer,ticketCode:"TEST-PAYMENT",passengerName:"Khách kiểm thử",passengerPhone:"0000000000",travelDate:"2026-12-24",departureTime:"09:00",routeSelection:"HN_MC",seatCount:1,type:"limousine",status:"completed",totalPrice:300000,paid:0,remaining:300000,overpaid:0,refundableCash:0},posts=0,fail=true;
   try{
    await ctx.route("**/*",async route=>{const u=new URL(route.request().url());if(u.origin!==local)return route.abort();
     if(u.pathname==="/__payer_fixture")return route.fulfill({contentType:"text/html",body:'<!doctype html><html><body><div id="root"></div><script type="module">import "/__payer_fixture.tsx";</script></body></html>'});
     if(u.pathname==="/api/admin/ticket-payers")return route.fulfill({json:{rows:[row],partners:[payer]}});
     if(u.pathname==="/api/admin/finance/record-payment"){posts++;const body=route.request().postDataJSON();assert.equal(body.bookingId,row.bookingId);assert.equal(body.type,"remaining_on_boarding");assert.equal(body.method,"cash");if(fail)return route.fulfill({status:409,json:{error:"fixture payment conflict"}});assert.ok(body.amount>0&&body.amount<=row.remaining);row={...row,paid:row.paid+body.amount,remaining:row.remaining-body.amount};return route.fulfill({status:201,json:{success:true,transaction:{amount:body.amount},booking:{id:row.bookingId}}});}
     if(u.pathname.startsWith("/api/"))return route.fulfill({status:403,json:{error:"isolated fixture"}});
     return route.continue();
    });
    const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.goto(local+"/__payer_fixture");
    const open=page.getByRole("button",{name:"Xác nhận thanh toán",exact:true});await open.click();
    const dialog=page.getByRole("dialog",{name:"Xác nhận thanh toán"});await dialog.waitFor();
    assert.equal(await dialog.evaluate(el=>el.open&&el.matches(":modal")),true);assert.equal(posts,0);
    await dialog.getByLabel("Hình thức").selectOption("cash");await dialog.getByLabel("Số tiền thực nhận").fill("100000");
    await dialog.getByRole("button",{name:"Xác nhận đã nhận tiền"}).click();await dialog.getByRole("alert").getByText(/fixture payment conflict/).waitFor();assert.equal(row.paid,0);
    fail=false;await dialog.getByRole("button",{name:"Xác nhận đã nhận tiền"}).click();await dialog.waitFor({state:"detached"});await page.getByText("Còn: 200.000đ",{exact:true}).waitFor();
    await open.click();await dialog.waitFor();await dialog.getByLabel("Hình thức").selectOption("cash");assert.equal(await dialog.getByLabel("Số tiền thực nhận").inputValue(),"200000");await dialog.getByRole("button",{name:"Xác nhận đã nhận tiền"}).click();await dialog.waitFor({state:"detached"});await page.getByText("✓ Đã thanh toán",{exact:true}).waitFor();assert.equal(posts,3);assert.equal(row.remaining,0);assert.deepEqual(errors,[]);
   }finally{await ctx.close();}
  }}finally{await vite.close();}
 });

 await scenario("Auto SEO admin controls: toggle, refresh, conflict and read failure on desktop and mobile",async()=>{
  const {createServer}=await import("vite");
  const vite=await createServer({configFile:false,plugins:[{name:"seo-test-entry",resolveId(id){if(id==="/__seo_fixture_entry.tsx")return id;},load(id){if(id==="/__seo_fixture_entry.tsx")return 'import React from "react";import {createRoot} from "react-dom/client";import Panel from "/src/components/operator/AutoSeoPanel.tsx";createRoot(document.getElementById("root")).render(React.createElement(Panel));';}}],server:{host:"127.0.0.1",port:0},logLevel:"error"});
  await vite.listen();
  const local="http://127.0.0.1:"+vite.httpServer.address().port;
  try{
   for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
    const ctx=await browser.newContext({viewport,serviceWorkers:"block"});
    let state={enabled:true,updatedAt:null,changed:0,scanned:12,eligible:5,revision:"r1",coverage:{articles:12,destinations:4,explore:3,map:5,services:6}},failRead=false,conflict=false,posts=0;
    try{
     await ctx.route("**/*",async route=>{
      const u=new URL(route.request().url());
      if(u.origin!==local)return route.abort();
      if(u.pathname==="/__seo_fixture")return route.fulfill({contentType:"text/html",body:'<!doctype html><html><body><div id="root"></div><script type="module">import "/__seo_fixture_entry.tsx";</script></body></html>'});
      if(u.pathname==="/api/admin/auto-seo"){
       if(route.request().method()==="GET")return route.fulfill({status:failRead?503:200,json:failRead?{error:"fixture"}:state});
       const body=route.request().postDataJSON();posts++;
       assert.equal(route.request().headers()["x-admin-session"],"1");
       assert.equal(body.revision,state.revision);
       assert.equal(body.enabled,!state.enabled);
       if(conflict)return route.fulfill({status:409,json:{error:"fixture conflict"}});
       state={...state,enabled:body.enabled,revision:"r"+(posts+1)};
       return route.fulfill({status:200,json:{ok:true}});
      }
      if(u.pathname.startsWith("/api/"))return route.fulfill({status:403,json:{error:"isolated fixture"}});
      return route.continue();
     });
     const page=await ctx.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
     await page.goto(local+"/__seo_fixture");
     await page.getByRole("heading",{name:"Universal Auto SEO 11.2"}).waitFor();
     await page.getByRole("button",{name:"Đang bật · Tắt",exact:true}).click();
     await page.getByRole("button",{name:"Đang tắt · Bật",exact:true}).waitFor();
     await page.getByRole("button",{name:"Đang tắt · Bật",exact:true}).click();
     await page.getByRole("button",{name:"Đang bật · Tắt",exact:true}).waitFor();
     conflict=true;await page.getByRole("button",{name:"Đang bật · Tắt",exact:true}).click();
     await page.getByRole("alert").getByText("Không lưu được cấu hình").waitFor();
     assert.equal(state.enabled,true);
     conflict=false;await page.getByRole("button",{name:"Làm mới trạng thái"}).click();
     await page.getByRole("alert").waitFor({state:"detached"});
     failRead=true;await page.getByRole("button",{name:"Làm mới trạng thái"}).click();
     await page.getByRole("alert").getByText("Chưa đọc được trạng thái Auto SEO").waitFor();
     failRead=false;await page.getByRole("button",{name:"Làm mới trạng thái"}).click();
     await page.getByRole("alert").waitFor({state:"detached"});
     assert.equal(posts,3);assert.deepEqual(errors,[]);
    }finally{await ctx.close();}
   }
  }finally{await vite.close();}
 });

 await scenario("Admin article editor create, edit, hide, restore, delete and validation on isolated fixture",async()=>{
 const {createServer}=await import("vite");
 const entry='/__article_fixture_entry.tsx';
 const vite=await createServer({configFile:false,plugins:[{name:"article-test-entry",resolveId(id){if(id===entry)return id;},load(id){if(id===entry)return `import React,{useState} from "react";import {createRoot} from "react-dom/client";import Panel from "/src/components/operator/ArticleManagement.tsx";function Fixture(){const [rows,setRows]=useState([{id:"fixture1",title:"Bài kiểm thử gốc",excerpt:"Mô tả gốc",content:["Nội dung gốc"],slug:"fixture1",imageUrl:"/mocchau-hero-v5.jpg",category:"tips",categoryLabel:"Cẩm nang",readTime:"5 phút",date:"17/12/2026",views:0,likes:0,saves:0,isHot:false,isPublished:true}]);return React.createElement(Panel,{articles:rows,onUpdateArticles:async next=>{window.fixtureRows=next;setRows(next);}})}createRoot(document.getElementById("root")).render(React.createElement(Fixture));`;}}],server:{host:"127.0.0.1",port:0},logLevel:"error"});
 await vite.listen();const local="http://127.0.0.1:"+vite.httpServer.address().port;
 try{for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
 const ctx=await browser.newContext({viewport,serviceWorkers:"block"});
 try{await ctx.route("**/*",async route=>{const u=new URL(route.request().url());if(u.origin!==local)return route.abort();if(u.pathname==="/__article_fixture")return route.fulfill({contentType:"text/html",body:'<!doctype html><html><body><div id="root"></div><script type="module">import "/__article_fixture_entry.tsx";</script></body></html>'});if(u.pathname.startsWith("/api/"))return route.fulfill({status:403,json:{error:"isolated fixture"}});return route.continue();});
 const page=await ctx.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto(local+"/__article_fixture");
 await page.getByRole("button",{name:"Sửa bài viết Bài kiểm thử gốc"}).click();
 await page.getByRole("textbox",{name:"Tiêu đề bài viết",exact:true}).fill("Bài kiểm thử đã sửa");
 await page.getByRole("button",{name:"H2",exact:true}).click();
 await page.getByRole("button",{name:"H3",exact:true}).click();
 await page.getByRole("button",{name:"Đặt xe",exact:true}).click();
 await page.getByRole("button",{name:"Bản đồ",exact:true}).click();
 await page.getByRole("button",{name:"Đăng bài viết",exact:true}).click();
 await page.getByRole("heading",{name:"Bài kiểm thử đã sửa",exact:true}).waitFor();
 let rows=await page.evaluate(()=>window.fixtureRows);assert.equal(rows[0].slug,"fixture1");assert.ok(rows[0].content.includes("## Tiêu đề mục"));assert.ok(rows[0].content.includes("[Đặt vé xe](/#booking)"));
 await page.getByRole("button",{name:"Ẩn",exact:true}).click();await page.getByRole("button",{name:"Hiện",exact:true}).waitFor();assert.equal(await page.evaluate(()=>window.fixtureRows[0].isPublished),false);
 await page.getByRole("button",{name:"Hiện",exact:true}).click();await page.getByRole("button",{name:"Ẩn",exact:true}).waitFor();
 await page.getByRole("button",{name:"Viết Bài Mới"}).click();await page.getByRole("button",{name:"Đăng bài viết",exact:true}).click();await page.getByRole("heading",{name:"Biên soạn bài viết"}).waitFor();
 await page.getByRole("textbox",{name:"Tiêu đề bài viết",exact:true}).fill("Bài mới kiểm thử");
 await page.getByRole("textbox",{name:"Mô tả ngắn",exact:true}).fill("Mô tả kiểm thử");
 await page.getByPlaceholder("Nội dung bài viết...").fill("Nội dung kiểm thử");
 await page.getByRole("button",{name:"Đăng bài viết",exact:true}).click();await page.getByRole("heading",{name:"Bài mới kiểm thử",exact:true}).waitFor();
 rows=await page.evaluate(()=>window.fixtureRows);assert.equal(rows.length,2);assert.equal(rows[1].seoTitle,"Bài mới kiểm thử");
 await page.getByRole("button",{name:"Xóa bài viết Bài mới kiểm thử"}).click();await page.getByRole("heading",{name:"Bài mới kiểm thử",exact:true}).waitFor({state:"detached"});
 await page.getByRole("button",{name:"Viết Bài Mới"}).click();await page.getByRole("button",{name:"Hủy bỏ"}).click();await page.getByRole("heading",{name:"Biên soạn bài viết"}).waitFor({state:"detached"});
 assert.equal(await page.evaluate(()=>window.fixtureRows.length),1);assert.deepEqual(errors,[]);
 }finally{await ctx.close();}
 }}finally{await vite.close();}
 });

 await scenario("Admin isolated history ticket edits, schedule locking and verified backup safeguards",async()=>{
 const {createServer}=await import("vite");
 const entry="/__ops_fixture.tsx";
 const vite=await createServer({configFile:false,plugins:[{name:"ops-fixture",resolveId(id){if(id===entry)return id},load(id){if(id===entry)return `import React from "react";import {createRoot} from "react-dom/client";import History from "/src/components/operator/HistoryBookingEditor.tsx";import Manual from "/src/components/AdminManualBookingForm.tsx";import Backup from "/src/components/operator/VerifiedBackupPanel.tsx";import Schedule from "/src/components/operator/ScheduleManagement.tsx";const booking={id:"fixture-ticket",ticketCode:"TEST-ONLY",type:"limousine",passengerName:"Fixture",passengerPhone:"0912345678",passengerEmail:"",pickupPoint:"A",dropoffPoint:"B",operatorNotes:"",notes:"",travelDate:new Date(Date.now()+9*86400000).toISOString().slice(0,10),departureTime:"09:00",routeSelection:"HN_MC",totalPrice:300000,seatCount:1,status:"confirmed"};function App(){const [open,setOpen]=React.useState(true);const tab=location.search.slice(1);return tab==="manual"?React.createElement(Manual,{limousineConfig:{weekdayPriceStandard:280000,weekendPriceStandard:300000,weekendPriceVip:300000,weekdayDiscountPercentage:7},sharedCarConfig:{weekdayPriceStandard:320000,weekendPriceStandard:350000,weekdayDiscountPercentage:9}}):tab==="history"?React.createElement(React.Fragment,null,React.createElement("button",{onClick:()=>setOpen(true)},"Mở sửa vé"),open&&React.createElement(History,{booking,onClose:()=>setOpen(false),onSaved:b=>{window.savedTicket=b}})):tab==="backup"?React.createElement(Backup):React.createElement(Schedule,{limousineConfig:{scheduleExceptions:[]},onUpdateLimousineConfig:()=>{},onRefreshServerState:()=>{}})}createRoot(document.getElementById("root")).render(React.createElement(App));`;}}],server:{host:"127.0.0.1",port:0},logLevel:"error"});
 await vite.listen();const local="http://127.0.0.1:"+vite.httpServer.address().port;
 try{for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
 const ctx=await browser.newContext({viewport,serviceWorkers:"block"});let writes=[],exceptions=[],readOnly=true,fail=false,created=false;
 try{await ctx.route("**/*",async route=>{const req=route.request(),u=new URL(req.url());if(u.origin!==local)return route.abort();if(u.pathname==="/__ops")return route.fulfill({contentType:"text/html",body:'<!doctype html><div id="root"></div><script type="module">import "/__ops_fixture.tsx";</script>'});
 if(!u.pathname.startsWith("/api/"))return route.continue();
 const body=req.method()==="POST"?req.postDataJSON():null;if(body)writes.push({path:u.pathname,body});
 if(u.pathname==="/api/admin/ticket-payers")return route.fulfill({json:{rows:[],partners:[]}});
 if(u.pathname==="/api/admin/ticket-addresses")return route.fulfill({json:{items:[]}});
 if(u.pathname==="/api/admin/bookings/manual-create")return route.fulfill({status:201,json:{success:true,booking:{id:"manual-fixture",ticketCode:"QTTESTONLY",status:"confirmed",...body}}});

 if(u.pathname==="/api/admin/bookings/edit-details")return route.fulfill({status:fail?409:200,json:fail?{error:"fixture conflict"}:{success:true,booking:{id:"fixture-ticket",...body.patch}}});
 if(u.pathname==="/api/admin/verified-backups"){const snapshot={id:"fixture-backup",createdDay:"2026-12-17",bytes:1024,sha256:"a".repeat(64)};if(body){created=true;return route.fulfill({json:{snapshot}})}return route.fulfill({json:{snapshots:created?[snapshot]:[],checkedDays:["2026-12-17"],readOnly}})}
 if(u.pathname==="/api/admin/schedule-change"){for(const date of body.dates){exceptions=exceptions.filter(e=>!(e.date===date&&e.route===body.route&&e.time===body.time));if(body.action==="block"||body.action==="extra")exceptions.push({id:date+body.time,date,route:body.route,time:body.time,type:body.action==="block"?"blocked":"extra"})}return route.fulfill({json:{limousineConfig:{scheduleExceptions:exceptions}}})}
 if(u.pathname==="/api/admin/trips/config")return route.fulfill({json:{success:true,tripOp:body,updatedBookings:[]}});
 return route.fulfill({status:403,json:{error:"isolated fixture"}});
 });
 const page=await ctx.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));page.on("dialog",d=>d.accept());
 await page.goto(local+"/__ops?manual");
 await page.getByRole("button",{name:"+ Tạo vé cho khách",exact:true}).click();
 const monday=new Date(Date.now()+9*86400000);while(monday.getUTCDay()!==1)monday.setUTCDate(monday.getUTCDate()+1);
 const travelDay=monday.toISOString().slice(0,10);
 await page.getByLabel("Ngày đi",{exact:true}).fill(travelDay);
 await page.getByLabel("Số ghế",{exact:true}).fill("5");
 assert.equal(await page.getByLabel("Tổng giá vé (VNĐ)",{exact:true}).inputValue(),"1400000");
 await page.getByLabel("Đơn giá mỗi ghế (VNĐ)",{exact:true}).fill("300000");
 assert.equal(await page.getByLabel("Tổng giá vé (VNĐ)",{exact:true}).inputValue(),"1500000");
 await page.getByLabel("Số ghế",{exact:true}).fill("3");
 assert.equal(await page.getByLabel("Tổng giá vé (VNĐ)",{exact:true}).inputValue(),"900000");
 await page.getByLabel("Mã ghế (không bắt buộc)",{exact:true}).fill("A1");
 await page.getByLabel("Họ tên khách",{exact:true}).fill("Nguyễn Thị Ánh");
 await page.getByLabel("Số điện thoại",{exact:true}).fill("0912345678");
 await page.getByRole("button",{name:"TẠO VÉ VÀ PHÁT HÀNH MÃ VÉ",exact:true}).click();
 await page.getByRole("alert").waitFor();assert.equal(writes.length,0);
 await page.getByLabel("Mã ghế (không bắt buộc)",{exact:true}).fill("");
 await page.getByRole("button",{name:"TẠO VÉ VÀ PHÁT HÀNH MÃ VÉ",exact:true}).click();
 const img=page.getByRole("img",{name:"Ảnh vé QTTESTONLY"});await img.waitFor();
 assert.equal(writes.at(-1).body.seatCount,3);assert.equal(writes.at(-1).body.totalPrice,900000);assert.deepEqual(writes.at(-1).body.seatNumbers,[]);
 await img.evaluate(el=>el.decode());assert.equal(await img.evaluate(el=>el.naturalWidth),1200);assert.ok(await img.evaluate(el=>el.naturalHeight>1000));
 writes=[];
 await page.goto(local+"/__ops?history");await page.getByRole("button",{name:"Hủy",exact:true}).click();assert.equal(writes.length,0);
 await page.getByRole("button",{name:"Mở sửa vé"}).click();await page.getByRole("button",{name:"Lưu thay đổi"}).click();await page.getByRole("dialog").waitFor({state:"detached"});assert.equal(writes.length,0);
 await page.getByRole("button",{name:"Mở sửa vé"}).click();await page.getByLabel("Tên hành khách").fill("Fixture edited");fail=true;await page.getByRole("button",{name:"Lưu thay đổi"}).click();await page.getByRole("alert").waitFor();fail=false;await page.getByRole("button",{name:"Lưu thay đổi"}).click();await page.getByRole("dialog").waitFor({state:"detached"});assert.deepEqual(writes.at(-1).body.patch,{passengerName:"Fixture edited"});assert.equal(writes.at(-1).body.expected.passengerName,"Fixture");
 await page.getByRole("button",{name:"Mở sửa vé"}).click();await page.getByLabel("Số ghế khách đặt").fill("3");assert.equal(await page.getByLabel("Tổng giá vé (VNĐ)").inputValue(),"900000");await page.getByLabel("Tổng giá vé (VNĐ)").fill("850000");await page.getByRole("button",{name:"Lưu thay đổi"}).click();await page.getByRole("dialog").waitFor({state:"detached"});assert.deepEqual(writes.at(-1).body.seatEdit,{count:3,totalPrice:850000,seatNumbers:[],expectedCount:1,expectedPrice:300000,expectedSeatNumbers:[]});
 await page.getByRole("button",{name:"Mở sửa vé"}).click();await page.getByRole("button",{name:"Đóng",exact:true}).click();
 await page.goto(local+"/__ops?backup");await page.getByText("Chưa có bản sao lưu").waitFor();assert.equal(await page.getByRole("button",{name:"Sao lưu hôm nay"}).isDisabled(),true);readOnly=false;await page.getByRole("button",{name:"Kiểm tra",exact:true}).click();await page.waitForFunction(()=>[...document.querySelectorAll("button")].some(b=>b.textContent==="Sao lưu hôm nay"&&!b.disabled));await page.getByRole("button",{name:"Sao lưu hôm nay"}).click();await page.getByText("Đã xác minh bản sao lưu fixture-backup").waitFor();await page.getByText(/Đã giải mã và kiểm tra/).waitFor();assert.equal(writes.at(-1).body.confirm,true);assert.equal(await page.getByRole("button",{name:/Khôi phục/}).count(),0);
 await page.goto(local+"/__ops?schedule");const lock=page.getByTitle("Khóa/Mở nhận đặt vé mới; giữ nguyên vé đã đặt").first();await lock.click();await lock.getByText("Đã khóa").waitFor();assert.equal(writes.at(-1).body.action,"block");await lock.click();await lock.getByText("Mở",{exact:true}).waitFor();assert.equal(writes.at(-1).body.action,"unblock");
 await page.getByRole("button",{name:"Khóa Chuyến Hàng Loạt"}).click();await page.getByRole("button",{name:/Khóa Tất Cả Chuyến/}).click();await page.getByRole("status").waitFor();assert.equal(writes.at(-1).body.action,"block");await page.getByRole("button",{name:/Mở Tất Cả Chuyến/}).click();await page.waitForFunction(()=>document.querySelector('[role="status"]'));assert.equal(writes.at(-1).body.action,"unblock");
 await page.getByRole("button",{name:"Đóng Khóa Hàng Loạt"}).click();await page.locator('input[type="time"]').fill("23:37");await page.getByRole("button",{name:"Tăng cường",exact:true}).click();await page.getByText("23:37",{exact:true}).waitFor();assert.equal(writes.at(-1).body.action,"extra");
 assert.deepEqual(errors,[]);
 }finally{await ctx.close()}
 }}finally{await vite.close()}
 });
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
console.log(JSON.stringify(results));
if(results.some(r=>!r.ok))process.exitCode=1;
