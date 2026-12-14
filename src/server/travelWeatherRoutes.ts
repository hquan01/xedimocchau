import { Router } from "express";
import { WEATHER_POINTS,modelCoord,parseForecast } from "../lib/travelWeather";
export const travelWeatherRouter=Router();
type Forecast=ReturnType<typeof parseForecast>;
type CacheEntry={data:Forecast;expiresAt:number;lastModified:string};
const cache=new Map<string,CacheEntry>(),inflight=new Map<string,Promise<CacheEntry>>();
async function load(p:typeof WEATHER_POINTS[number]):Promise<CacheEntry>{
 const existing=cache.get(p.id);if(existing&&Date.now()<existing.expiresAt)return existing;
 const pending=inflight.get(p.id);if(pending)return pending;
 const task=(async()=>{
  const endpoint="https://api.met.no/weatherapi/locationforecast/2.0/complete?lat="+modelCoord(p.lat)+"&lon="+modelCoord(p.lon);
  const response=await fetch(endpoint,{headers:{"User-Agent":"XeDiMocChau/3.1 https://xedimocchau.com","Accept":"application/json",...(existing?.lastModified?{"If-Modified-Since":existing.lastModified}:{})},signal:AbortSignal.timeout(9500)});
  const expires=Date.parse(response.headers.get("expires")||"");
  const expiresAt=Number.isFinite(expires)&&expires>Date.now()?expires:Date.now()+20*60_000;
  if(response.status===304&&existing){const entry={...existing,expiresAt};cache.set(p.id,entry);return entry;}
  if(!response.ok)throw Error("MET Norway HTTP "+response.status);
  const raw=await response.json();
  const entry={data:parseForecast(raw,Date.now()),expiresAt,lastModified:response.headers.get("last-modified")||""};
  cache.set(p.id,entry);return entry;
 })();
 inflight.set(p.id,task);try{return await task;}finally{inflight.delete(p.id);}
}
travelWeatherRouter.get("/",async(_req,res)=>{
 const result=await Promise.allSettled(WEATHER_POINTS.map(load));
 const points=WEATHER_POINTS.map((p,i)=>{const r=result[i];return {...p,queryLat:modelCoord(p.lat),queryLon:modelCoord(p.lon),forecast:r.status==="fulfilled"?r.value.data:null,error:r.status==="rejected"?"Chưa lấy được dữ liệu dự báo.":null};});
 const available=result.filter((r):r is PromiseFulfilledResult<CacheEntry>=>r.status==="fulfilled");
 if(available.length===WEATHER_POINTS.length){
  const ttl=Math.max(0,Math.min(1800,Math.floor((Math.min(...available.map(r=>r.value.expiresAt))-Date.now())/1000)));
  res.set("Cache-Control","public, max-age="+Math.min(ttl,300)+", s-maxage="+ttl);
 }else res.set("Cache-Control","no-store");
 return res.status(available.length?200:503).json({source:"MET Norway · ECMWF",license:"https://creativecommons.org/licenses/by/4.0/",points,timezone:"Asia/Ho_Chi_Minh",modelResolutionKm:9,forecastDays:7});
});
