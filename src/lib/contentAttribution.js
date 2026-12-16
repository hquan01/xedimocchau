// Optional first-party attribution from an explicit article CTA; never authorizes a booking.
export const CONTENT_ATTRIBUTION_KEY="qt-content-cta-v1";
export function normalizeContentArticleId(value){
 return typeof value==="string"&&/^[A-Za-z][A-Za-z0-9_-]{0,79}$/.test(value)&&!["constructor","prototype","__proto__"].includes(value)?value:null;
}
export function readContentAttribution(raw,now=Date.now()){
 try{
  const data=JSON.parse(raw||"null");
  if(!data||!Number.isSafeInteger(data.at)||data.at>now||now-data.at>30*60000)return null;
  return normalizeContentArticleId(data.id);
 }catch{return null;}
}
export function browserContentArticleId(){
 try{
  if(typeof window==="undefined"||!["xedimocchau.com","www.xedimocchau.com"].includes(location.hostname)||navigator.globalPrivacyControl===true||navigator.doNotTrack==="1"||window.doNotTrack==="1")return null;
  return readContentAttribution(sessionStorage.getItem(CONTENT_ATTRIBUTION_KEY));
 }catch{return null;}
}
export function articleBookingSummary(articles,bookings,start,end){
 const rows=new Map(articles.filter(a=>a&&normalizeContentArticleId(a.id)&&!a.isDeleted&&a.isPublished!==false).map(a=>[a.id,{issued:0,confirmed:0,completed:0,quotes:0}]));
 let unlinked=0,matched=0;const seen=new Set();
 for(const b of bookings){
  if(!b||!b.id||seen.has(b.id)||b.bookingChannel!=="online")continue;
  seen.add(b.id);
  const at=Date.parse(b.bookingDate);
  if(!Number.isFinite(at))continue;
  const day=new Date(at).toISOString().slice(0,10);
  if(day<start||day>end)continue;
  const r=rows.get(normalizeContentArticleId(b.contentArticleId));
  if(!r){unlinked++;continue;}
  matched++;
  if(b.ticketCode){r.issued++;if(["confirmed","completed","success"].includes(b.status))r.confirmed++;if(b.status==="completed")r.completed++;}
  else if(b.charterRequestCode)r.quotes++;
 }
 return {byArticle:Object.fromEntries(rows),matched,unlinked};
}
export function contentReviewHint(row){
 if(row.view===0&&row.booking_click===0)return "Chưa có tương tác ghi nhận: kiểm tra nguồn đo và liên kết.";
 if(row.view>=10&&row.booking_click===0)return "Rà soát lời kêu gọi đặt xe và mức phù hợp của nội dung.";
 if(row.booking_click>0)return "Kiểm tra thông tin dịch vụ, giá và liên kết trước khi cập nhật.";
 return "Tiếp tục thu thập dữ liệu; chưa đủ căn cứ xếp hạng hiệu quả.";
}
export function sourceTotals(groups){
 const rows=new Map();
 for(const g of groups||[]){
  if(!g||!["google","facebook","tiktok","zalo","instagram","other"].includes(g.source))continue;
  const r=rows.get(g.source)||{source:g.source,records:0,tickets:0,confirmed:0};
  for(const key of ["records","tickets","confirmed"])if(Number.isSafeInteger(g[key])&&g[key]>=0)r[key]+=g[key];
  rows.set(g.source,r);
 }
 return [...rows.values()].sort((a,b)=>b.tickets-a.tickets||a.source.localeCompare(b.source));
}
