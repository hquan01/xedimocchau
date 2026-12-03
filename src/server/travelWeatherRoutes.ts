import { Router } from "express";

export const travelWeatherRouter=Router();
// Existing Mộc Châu centre and the two actual POIs in the owner's public map.
// The latter are reference locations, not claimed to be surveyed summit coordinates.
// MET Norway requires no more than four decimal places.
const POINTS=[
 {id:"center",name:"Mộc Châu",reference:"Khu vực trung tâm Mộc Châu",lat:20.85,lon:104.64},
 {id:"pa-phach",name:"Pa Phách",reference:"Cầu Mây Pa Phách (điểm ghim trên bản đồ)",lat:20.7676,lon:104.6901},
 {id:"mu-nau",name:"Mu Náu",reference:"Cafe Mu Náu Ơi (điểm ghim trên bản đồ)",lat:20.8556,lon:104.6194},
] as const;
const fmt=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});
const valid=(v:unknown):number|null=>typeof v==="number"&&Number.isFinite(v)?v:null;
type Slot={time:string;local:string;temperature:number|null;humidity:number|null;wind:number|null;lowCloud:number|null;cloud:number|null;fog:number|null;rain:number|null;rainHours:number|null;symbol:string|null};
type Forecast={updatedAt:string;retrievedAt:string;slots:Slot[]};
type CacheEntry={data:Forecast;expiresAt:number;lastModified:string};
const cache=new Map<string,CacheEntry>();
const inflight=new Map<string,Promise<CacheEntry>>();
async function load(p:typeof POINTS[number]):Promise<CacheEntry>{
 const existing=cache.get(p.id);
 if(existing&&Date.now()<existing.expiresAt)return existing;
 const pending=inflight.get(p.id);if(pending)return pending;
 const task=(async()=>{
  const endpoint="https://api.met.no/weatherapi/locationforecast/2.0/complete?lat="+p.lat+"&lon="+p.lon;
  const response=await fetch(endpoint,{headers:{"User-Agent":"XeDiMocChau/2.0 https://xedimocchau.com","Accept":"application/json",...(existing?.lastModified?{"If-Modified-Since":existing.lastModified}:{})},signal:AbortSignal.timeout(9500)});
  const expires=Date.parse(response.headers.get("expires")||"");
  const expiresAt=Number.isFinite(expires)&&expires>Date.now()?expires:Date.now()+20*60_000;
  if(response.status===304&&existing){const entry={...existing,expiresAt};cache.set(p.id,entry);return entry;}
  if(!response.ok)throw Error("MET Norway HTTP "+response.status);
  const raw=await response.json() as any;
  const updatedAt=raw?.properties?.meta?.updated_at;
  const series=raw?.properties?.timeseries;
  if(typeof updatedAt!=="string"||!Number.isFinite(Date.parse(updatedAt))||!Array.isArray(series)||!series.length)throw Error("Thiếu dữ liệu mô hình.");
  const now=Date.now();
  const slots:Slot[]=series.flatMap((row:any)=>{
   const time=row?.time;const epoch=Date.parse(time);
   if(!Number.isFinite(epoch)||epoch<now-3600_000||epoch>now+6*86400_000)return [];
   const d=row?.data?.instant?.details;if(!d||valid(d.air_temperature)===null)return [];
   const next1=row.data.next_1_hours,next6=row.data.next_6_hours;
   const rain1=valid(next1?.details?.precipitation_amount),rain6=valid(next6?.details?.precipitation_amount);
   return [{time,local:fmt.format(new Date(epoch)),temperature:valid(d.air_temperature),humidity:valid(d.relative_humidity),wind:valid(d.wind_speed),lowCloud:valid(d.cloud_area_fraction_low),cloud:valid(d.cloud_area_fraction),fog:valid(d.fog_area_fraction),rain:rain1??rain6,rainHours:rain1!==null?1:rain6!==null?6:null,symbol:typeof (next1?.summary?.symbol_code||next6?.summary?.symbol_code)==="string"?(next1?.summary?.symbol_code||next6?.summary?.symbol_code):null}];
  });
  if(!slots.length)throw Error("Không có mốc dự báo còn hiệu lực.");
  const entry={data:{updatedAt,retrievedAt:new Date().toISOString(),slots},expiresAt,lastModified:response.headers.get("last-modified")||""};
  cache.set(p.id,entry);return entry;
 })();
 inflight.set(p.id,task);try{return await task;}finally{inflight.delete(p.id);}
}
travelWeatherRouter.get("/",async(_req,res)=>{
 const result=await Promise.allSettled(POINTS.map(load));
 const points=POINTS.map((p,i)=>{const r=result[i];return {...p,forecast:r.status==="fulfilled"?r.value.data:null,error:r.status==="rejected"?"Chưa lấy được dữ liệu dự báo.":null};});
 const available=result.filter((r):r is PromiseFulfilledResult<CacheEntry>=>r.status==="fulfilled");
 if(available.length===POINTS.length){
  const ttl=Math.max(0,Math.min(1800,Math.floor((Math.min(...available.map(r=>r.value.expiresAt))-Date.now())/1000)));
  res.set("Cache-Control","public, max-age="+Math.min(ttl,300)+", s-maxage="+ttl);
 }else res.set("Cache-Control","no-store");
 return res.status(available.length?200:503).json({source:"MET Norway · ECMWF",license:"https://creativecommons.org/licenses/by/4.0/",points,timezone:"Asia/Ho_Chi_Minh"});
});
