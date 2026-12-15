export type SeoAuditKind="article"|"destination"|"map"|"service"|"explore"|"hub";
export type SeoAuditEntry={kind:SeoAuditKind;id:string;path:string;title:string;description:string;body?:string;image?:string;imageAlt?:string;relatedCount?:number;editor:string};
export type SeoAuditIssue={code:string;level:"error"|"suggestion";label:string};
export type SeoAuditRow=Omit<SeoAuditEntry,"body"|"image"|"imageAlt"|"relatedCount">&{issues:SeoAuditIssue[];inSitemap:boolean;wordCount:number};
// Only canonical public paths may enter sitemap or marketing links.
export function isPublicSeoPath(path:string){
 if(typeof path!=="string"||!/^\/(?!\/)[^\\?#\s]*$/.test(path))return false;
 try{const decoded=decodeURIComponent(path);return !/[\\?#\s]/.test(decoded)&&!decoded.startsWith("//")&&!/%(?:2e|2f|5c|25)/i.test(path)&&!decoded.split("/").some(p=>p==="."||p==="..")&&!/^\/(admin|member|api|legacy)(\/|$)/i.test(decoded);}catch{return false;}
}
export function campaignLink(path:string,source:string,campaign:string){
 if(!isPublicSeoPath(path))return null;
 if(!["facebook","tiktok","zalo","instagram","google","other"].includes(source))return null;
 const slug=campaign.trim().toLowerCase();
 // Only explicit non-personal campaign labels, never phone, email or customer data.
 if(!/^[a-z][a-z0-9-]{0,59}$/.test(slug)||/\d{7,}/.test(slug))return null;
 const url=new URL(path,"https://xedimocchau.com");
 url.searchParams.set("utm_source",source);url.searchParams.set("utm_medium",source==="google"?"referral":"social");url.searchParams.set("utm_campaign",slug);
 return url.href;
}
export function uniqueSitemapEntries<T extends {path:string}>(entries:T[]):T[]{
 const result=new Map<string,T>();
 for(const e of entries)if(isPublicSeoPath(e.path)&&!result.has(e.path))result.set(e.path,e);
 return [...result.values()];
}
const clean=(s:unknown)=>typeof s==="string"?s.trim().replace(/\s+/g," "):"";
export function auditSeoEntries(entries:SeoAuditEntry[],sitemapPaths:string[]):SeoAuditRow[]{
 const paths=new Set(sitemapPaths),counts=new Map<string,number>(),titles=new Map<string,number>(),descs=new Map<string,number>();
 const key=(v:string)=>clean(v).toLocaleLowerCase("vi");
 for(const e of entries){counts.set(e.path,(counts.get(e.path)||0)+1);for(const [map,v] of [[titles,e.title],[descs,e.description]] as const){const k=key(v);if(k)map.set(k,(map.get(k)||0)+1);}}
 return entries.map(e=>{
  const issues:SeoAuditIssue[]=[];
  const add=(code:string,label:string,level:SeoAuditIssue["level"]="suggestion")=>issues.push({code,label,level});
  const title=clean(e.title),desc=clean(e.description),body=clean(e.body),wordCount=body?body.split(" ").length:0;
  if(!title)add("missing_title","Thiếu tiêu đề","error");
  else if(title.length>65)add("long_title","Tiêu đề dài trên 65 ký tự");
  if(!desc)add("missing_description","Thiếu mô tả SEO","error");
  else if(desc.length<70||desc.length>165)add("description_length","Nên xem lại độ dài mô tả");
  if(!isPublicSeoPath(e.path))add("unsafe_path","Đường dẫn không phải URL công khai hợp lệ","error");
  if((counts.get(e.path)||0)>1)add("duplicate_path","Trùng đường dẫn chính","error");
  if(title&&(titles.get(key(title))||0)>1)add("duplicate_title","Tiêu đề trùng nội dung khác");
  if(desc&&(descs.get(key(desc))||0)>1)add("duplicate_description","Mô tả trùng nội dung khác");
  if(!paths.has(e.path))add("missing_sitemap","Không có trong Sitemap","error");
  if(e.kind==="article"){
   if(wordCount<120)add("short_article","Bài ngắn; xem xét bổ sung thông tin thực tế");
   if(!clean(e.image))add("missing_image","Chưa có ảnh riêng");
   else if(!clean(e.imageAlt))add("missing_alt","Thiếu mô tả ảnh riêng; đang dùng tiêu đề thay thế");
   if(!e.relatedCount)add("no_related","Chưa có bài liên quan cùng danh mục");
  }
  if(e.kind==="map"&&!clean(e.image))add("map_image","Chưa có ảnh địa điểm");
  const {body:_body,image:_image,imageAlt:_alt,relatedCount:_related,...row}=e;
  return {...row,issues,inSitemap:paths.has(e.path),wordCount};
 });
}
