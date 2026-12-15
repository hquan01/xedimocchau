/* Capture explicit campaign or Google referral before leaving a public HTML landing page.
   Use the active Vercel Web Analytics collector, not a second database write. */
(function(){
 if(document.visibilityState==="prerender"||navigator.globalPrivacyControl===true||navigator.doNotTrack==="1")return;
 var canonical=document.querySelector('link[rel="canonical"]');if(!canonical)return;
 if(!["xedimocchau.com","www.xedimocchau.com"].includes(location.hostname))return;
 try{
  var u=new URL(canonical.href,location.origin);
  if(u.origin!=="https://xedimocchau.com"||/^\/(admin|member|api|legacy|tai-khoan)(\/|$)/i.test(u.pathname))return;
  try{
   var key="qt-campaign-session-v1",params=new URLSearchParams(location.search),source=params.get("utm_source"),campaign=params.get("utm_campaign"),host=document.referrer?new URL(document.referrer).hostname.toLowerCase():"";
   if(!sessionStorage.getItem(key)){
    if(["facebook","tiktok","zalo","instagram","google","other"].includes(source)&&/^[a-z][a-z0-9-]{0,59}$/.test(campaign||"")&&!/\d{7,}/.test(campaign||""))sessionStorage.setItem(key,JSON.stringify({source:source,campaign:campaign}));
    else if(/^(?:www\.)?google\.(?:com|com\.vn|vn|co\.uk|co\.jp|com\.au|de|fr|ca|co\.kr|co\.in|com\.sg|co\.th)$/.test(host))sessionStorage.setItem(key,JSON.stringify({source:"google",campaign:"google-referral"}));
   }
  }catch(e){}
  window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};
  window.va("beforeSend",function(event){try{var target=new URL(event.url);if(/^\/(admin|member|api|legacy|tai-khoan)(\/|$)/i.test(target.pathname))return null;target.search="";target.hash="";return Object.assign({},event,{url:target.href});}catch(e){return null;}});
  var script=document.createElement("script");script.defer=true;script.src="/_vercel/insights/script.js";document.head.appendChild(script);
 }catch(e){}
})();
