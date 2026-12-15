/* One lightweight page view on public server-rendered SEO pages. No form data or query strings. */
(function(){
 if(document.visibilityState==="prerender"||navigator.globalPrivacyControl===true||navigator.doNotTrack==="1")return;
 var canonical=document.querySelector('link[rel="canonical"]');if(!canonical)return;
 try{var u=new URL(canonical.href,location.origin);if(u.origin!==location.origin&&u.origin!=="https://xedimocchau.com")return;var path=u.pathname;if(/^\/(admin|member|api|legacy|tai-khoan)(\/|$)/i.test(path))return;var host=document.referrer?new URL(document.referrer).hostname:"";fetch("/api/site-analytics/track",{method:"POST",credentials:"omit",keepalive:true,headers:{"Content-Type":"application/json"},body:JSON.stringify({path:path.slice(0,120),referrerHost:host})}).catch(function(){});}catch(e){}
})();
