/** Reuse only existing editorial image URLs; never infer rights, size or capture date. */
const origin="https://xedimocchau.com";
const fallback=origin+"/og-mocchau-1200x630.jpg";
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function articleImageUrl(value:unknown):string|null{
 if(typeof value!=="string")return null;
 const s=value.trim();
 if(!s||/[\\\u0000-\u0020\u007f]/.test(s)||!(s.startsWith("/")&&!s.startsWith("//")||/^https:\/\//i.test(s)))return null;
 try{
  const u=new URL(s,origin);
  if(u.protocol!=="https:"||u.username||u.password)return null;
  if(u.origin===origin&&/^\/(?:api|admin|member|legacy)(?:\/|$)/i.test(decodeURIComponent(u.pathname)))return null;
  u.hash="";
  return u.href;
 }catch{return null;}
}
type ArticleMediaInput={imageUrl?:unknown;imageAlt?:unknown;albumImages?:unknown;albumAlts?:unknown};
export function articleMedia(row:ArticleMediaInput){
 const cover=articleImageUrl(row.imageUrl);
 const alt=(v:unknown)=>typeof v==="string"?v.trim():"";
 const seen=new Set<string>(cover?[cover]:[]);
 const gallery:{url:string;alt:string}[]=[];
 const alts=Array.isArray(row.albumAlts)?row.albumAlts:[];
 for(const [i,v] of (Array.isArray(row.albumImages)?row.albumImages:[]).entries()){
  const url=articleImageUrl(v);
  if(!url||seen.has(url)||gallery.length>=8)continue;
  seen.add(url);gallery.push({url,alt:alt(alts[i])});
 }
 const coverHtml=cover?'<img class="article-cover" src="'+esc(cover)+'" alt="'+esc(alt(row.imageAlt))+'" fetchpriority="high" decoding="async" referrerpolicy="no-referrer">':'';
 const galleryHtml=gallery.length?'<section aria-label="Ảnh bổ sung"><h2>Ảnh trong bài</h2><div class="article-gallery">'+gallery.map(p=>'<img src="'+esc(p.url)+'" alt="'+esc(p.alt)+'" loading="lazy" decoding="async" referrerpolicy="no-referrer">').join('')+'</div></section>':'';
 return {socialImage:cover||gallery[0]?.url||fallback,images:[...seen],coverHtml,galleryHtml};
}
