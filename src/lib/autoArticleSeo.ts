// Conservative, reversible SEO metadata overlay; no article body or URL mutation.
import {createHash} from "node:crypto";
import {articleSeoFields} from "./articleSeo.ts";
type Row={id:string;title?:string;slug?:string;excerpt?:string;content?:string[];seoTitle?:string;metaDescription?:string;isPublished?:boolean;isDeleted?:boolean};
export type SeoPatch={fingerprint:string;seoTitle:string;metaDescription:string};
export const seoFingerprint=(r:Row)=>createHash("sha256").update(JSON.stringify([r.id,r.title,r.slug,r.excerpt,r.content,r.seoTitle,r.metaDescription,r.isPublished,r.isDeleted])).digest("hex");
const clean=(s:unknown)=>typeof s==="string"?s.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim():"";
const shorten=(s:string,n:number)=>{if(s.length<=n)return s;const cut=s.slice(0,n-1),i=cut.lastIndexOf(" ");return (i>n/2?cut.slice(0,i):cut)+"…";};
export function planAutoSeo(rows:Row[]):Record<string,SeoPatch>{
 const out:Record<string,SeoPatch>=Object.create(null);
 for(const r of rows){
  if(!r||!/^[-A-Za-z0-9_]{1,100}$/.test(r.id)||r.isDeleted||r.isPublished===false||!clean(r.title)||!Array.isArray(r.content))continue;
  const f=articleSeoFields(r,r),title=clean(f.seoTitle),desc=clean(f.metaDescription);
  const nextTitle=shorten(title||clean(r.title),65);
  const nextDesc=shorten(desc||clean(r.excerpt),160);
  if(!nextTitle||!nextDesc)continue;
  if(r.seoTitle===nextTitle&&r.metaDescription===nextDesc)continue;
  out[r.id]={fingerprint:seoFingerprint(r),seoTitle:nextTitle,metaDescription:nextDesc};
 }
 return out;
}
export function applyAutoSeo<T extends Row>(row:T,patch?:SeoPatch):T{
 if(!patch||row.isDeleted||row.isPublished===false||patch.fingerprint!==seoFingerprint(row))return row;
 return {...row,seoTitle:patch.seoTitle,metaDescription:patch.metaDescription};
}
