// Track explicit article-to-booking clicks, not page views or completed bookings.
export function bookingClickAllowed({host,path,articleId,privacy=false,visible=true}){
 return !privacy&&visible&&["xedimocchau.com","www.xedimocchau.com"].includes(host)&&/^\/cam-nang\/[A-Za-z0-9_-]+\/?$/.test(path)&&typeof articleId==="string"&&/^[A-Za-z0-9_-]{1,80}$/.test(articleId);
}
export function recordBookingClick(articleId,storage,send){
 const key="qt-seo-booking-click:"+new Date().toISOString().slice(0,10)+":"+articleId;
 try{if(storage?.getItem(key))return false;}catch{}
 try{if(!send(JSON.stringify({articleId,event:"booking_click"})))return false;}catch{return false;}
 try{storage?.setItem(key,"1");}catch{}
 return true;
}
if(typeof document!=="undefined"){
 const link=document.querySelector("a[data-seo-booking-article]");
 if(link)link.addEventListener("click",e=>{
  if(!e.isTrusted)return;
  const articleId=link.getAttribute("data-seo-booking-article");
  if(!bookingClickAllowed({host:location.hostname,path:location.pathname,articleId,privacy:navigator.globalPrivacyControl===true||navigator.doNotTrack==="1"||window.doNotTrack==="1",visible:document.visibilityState==="visible"}))return;
  let storage;try{storage=window.sessionStorage;storage.setItem("qt-content-cta-v1",JSON.stringify({id:articleId,at:Date.now()}));}catch{}
  recordBookingClick(articleId,storage,body=>{
   if(navigator.sendBeacon&&navigator.sendBeacon("/api/map/article-metrics",new Blob([body],{type:"application/json"})))return true;
   void fetch("/api/map/article-metrics",{method:"POST",headers:{"Content-Type":"application/json"},body,keepalive:true}).catch(()=>{});
   return true;
  });
 });
}
