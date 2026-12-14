import { Router } from "express";
import { WEATHER_POINTS,modelCoord,parseForecast,parseSecondary,parseSunTimes,dayList } from "../lib/travelWeather";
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

type Point=typeof WEATHER_POINTS[number];
// Optional provider: free commercial WeatherAPI plan, server-side key only. No paid plan is purchased.
// Do not use the public non-commercial Open-Meteo endpoint on a commercial booking site.
const secondaryCache=new Map<string,{data:ReturnType<typeof parseSecondary>;expires:number}>();
const secondaryPending=new Map<string,Promise<ReturnType<typeof parseSecondary>>>();
async function loadSecondary(p:Point){
 const key=process.env.WEATHERAPI_API_KEY?.trim();if(!key)return null;
 const cached=secondaryCache.get(p.id);if(cached&&cached.expires>Date.now())return cached.data;
 const pending=secondaryPending.get(p.id);if(pending)return pending;
 const task=(async()=>{
  const u=new URL("https://api.weatherapi.com/v1/forecast.json");u.search=new URLSearchParams({key,q:p.lat+","+p.lon,days:"3",aqi:"no",alerts:"no"}).toString();
  const r=await fetch(u,{signal:AbortSignal.timeout(7500),headers:{"Accept":"application/json"}});
  if(!r.ok)throw Error("Nguồn đối chiếu chưa khả dụng");
  const data=parseSecondary(await r.json(),Date.now());secondaryCache.set(p.id,{data,expires:Date.now()+20*60000});return data;
 })();
 secondaryPending.set(p.id,task);try{return await task;}finally{secondaryPending.delete(p.id);}
}
const sunCache=new Map<string,ReturnType<typeof parseSunTimes>>();
const sunPending=new Map<string,Promise<ReturnType<typeof parseSunTimes>>>();
async function loadSun(p:Point,day:string){
 const id=p.id+":"+day;const existing=sunCache.get(id);if(existing)return existing;
 const pending=sunPending.get(id);if(pending)return pending;
 const task=(async()=>{
  const u=new URL("https://api.met.no/weatherapi/sunrise/3.0/sun");u.search=new URLSearchParams({lat:String(modelCoord(p.lat)),lon:String(modelCoord(p.lon)),date:day,offset:"+07:00"}).toString();
  const r=await fetch(u,{signal:AbortSignal.timeout(6500),headers:{"User-Agent":"XeDiMocChau/3.1 https://xedimocchau.com","Accept":"application/json"}});
  if(!r.ok)throw Error("Chưa có giờ mặt trời");
  const data=parseSunTimes(await r.json(),day);
  if(data.sunrise||data.sunset){if(sunCache.size>=12)sunCache.clear();sunCache.set(id,data)}return data;
 })();
 sunPending.set(id,task);try{return await task;}finally{sunPending.delete(id);}
}

travelWeatherRouter.get("/",async(_req,res)=>{
 const day=dayList(Date.now())[0];
 const [result,secondary,sun]=await Promise.all([Promise.allSettled(WEATHER_POINTS.map(load)),Promise.allSettled(WEATHER_POINTS.map(loadSecondary)),Promise.allSettled(WEATHER_POINTS.map(p=>loadSun(p,day)))]);
 const points=WEATHER_POINTS.map((p,i)=>{const r=result[i];return {...p,queryLat:modelCoord(p.lat),queryLon:modelCoord(p.lon),forecast:r.status==="fulfilled"?r.value.data:null,secondary:secondary[i].status==="fulfilled"?(secondary[i] as PromiseFulfilledResult<Awaited<ReturnType<typeof loadSecondary>>>).value:null,sun:sun[i].status==="fulfilled"?(sun[i] as PromiseFulfilledResult<Awaited<ReturnType<typeof loadSun>>>).value:null,error:r.status==="rejected"?"Chưa lấy được dữ liệu dự báo.":null};});
 const available=result.filter((r):r is PromiseFulfilledResult<CacheEntry>=>r.status==="fulfilled");
 if(available.length===WEATHER_POINTS.length){
  const ttl=Math.max(0,Math.min(1800,Math.floor((Math.min(...available.map(r=>r.value.expiresAt))-Date.now())/1000)));
  res.set("Cache-Control","public, max-age="+Math.min(ttl,300)+", s-maxage="+ttl);
 }else res.set("Cache-Control","no-store");
 return res.status(available.length?200:503).json({source:"MET Norway · ECMWF",license:"https://creativecommons.org/licenses/by/4.0/",points,timezone:"Asia/Ho_Chi_Minh",modelResolutionKm:9,forecastDays:7,comparisonConfigured:Boolean(process.env.WEATHERAPI_API_KEY?.trim())});
});
