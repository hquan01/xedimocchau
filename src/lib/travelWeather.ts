// Model time steps are preserved. No fabricated hourly forecasts or calibrated cloud probabilities.
export const WEATHER_POINTS=[
 {id:"center",name:"Trung tâm Mộc Châu",reference:"Khu vực trung tâm Mộc Châu",lat:20.85,lon:104.64},
 {id:"pa-phach",name:"Cầu Mây Pa Phách",reference:"Cầu Mây Pa Phách",lat:20.7676038,lon:104.6900862},
 {id:"mu-nau",name:"Cafe Mu Náu Ơi",reference:"Cafe Mu Náu Ơi",lat:20.8555727,lon:104.6194115}
] as const;
export type WeatherSlot={time:string;local:string;temperature:number|null;humidity:number|null;wind:number|null;lowCloud:number|null;cloud:number|null;fog:number|null;rain:number|null;rainHours:number|null;symbol:string|null;dewPoint:number|null;windDirection:number|null;gust:number|null;stepHours:number|null};
export const vnLocal=(time:number|string)=>new Date(new Date(time).getTime()+7*3600000).toISOString().slice(0,16).replace("T"," ");
export const modelCoord=(v:number)=>Math.trunc(v*10000)/10000;
export const dayList=(now:number)=>Array.from({length:8},(_,i)=>vnLocal(now+i*86400000).slice(0,10));
const val=(v:unknown,min=-Infinity,max=Infinity)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
export function parseForecast(raw:any,now:number){
 const updatedAt=raw?.properties?.meta?.updated_at,series=raw?.properties?.timeseries;
 if(typeof updatedAt!=="string"||!Number.isFinite(Date.parse(updatedAt))||!Array.isArray(series)||!series.length)throw Error("Thiếu dữ liệu mô hình.");
 const end=Date.parse(dayList(now)[7]+"T23:59:59+07:00")+6*3600000;
 const seen=new Set<number>();const validRows=series.filter((r:any)=>Number.isFinite(Date.parse(r?.time))).sort((a:any,b:any)=>Date.parse(a.time)-Date.parse(b.time));
 const slots:WeatherSlot[]=[];
 for(let i=0;i<validRows.length;i++){
  const row=validRows[i],t=Date.parse(row.time);if(t<now-3600000||t>end||seen.has(t))continue;
  const d=row?.data?.instant?.details;if(!d||val(d.air_temperature)===null)continue;seen.add(t);
  const next1=row.data.next_1_hours,next6=row.data.next_6_hours,r1=val(next1?.details?.precipitation_amount,0),r6=val(next6?.details?.precipitation_amount,0);
  const rainHours=r1!==null?1:r6!==null?6:null;
  const sym=(rainHours===1?next1:rainHours===6?next6:next1||next6)?.summary?.symbol_code;
  const delta=(Date.parse(validRows[i+1]?.time)-t)/3600000;
  slots.push({time:new Date(t).toISOString(),local:vnLocal(t),temperature:val(d.air_temperature),humidity:val(d.relative_humidity,0,100),wind:val(d.wind_speed,0),lowCloud:val(d.cloud_area_fraction_low,0,100),cloud:val(d.cloud_area_fraction,0,100),fog:val(d.fog_area_fraction,0,100),rain:r1??r6,rainHours,symbol:typeof sym==="string"?sym:null,dewPoint:val(d.dew_point_temperature),windDirection:val(d.wind_from_direction,0,360),gust:val(d.wind_speed_of_gust,0),stepHours:Number.isFinite(delta)&&delta>0?delta:null});
 }
 if(!slots.length)throw Error("Không có mốc dự báo còn hiệu lực.");
 return {updatedAt,retrievedAt:new Date(now).toISOString(),slots};
}
export function modelIsStale(updatedAt:string|undefined,now:number){
 const t=Date.parse(updatedAt||"");return !Number.isFinite(t)||t>now+10*60_000||now-t>12*3600000;
}
export type CloudAssessment="favorable"|"possible"|"poor"|"fog"|"rain"|"wind"|"mixed"|"unknown";
export const CLOUD_LABELS:Record<CloudAssessment,string>={favorable:"Khả năng có biển mây cao",possible:"Có thể có biển mây",poor:"Khó có biển mây",fog:"Sương mù",rain:"Có mưa",wind:"Gió mạnh",mixed:"Thời tiết thay đổi",unknown:"Chưa rõ có biển mây"};
export function assessCloud(s:WeatherSlot,stale=false):CloudAssessment{
 if(stale)return "unknown";
 if(/rain|thunder|sleet|snow/.test(s.symbol||"")||(s.rain!==null&&s.rain>0))return "rain";
 if((s.wind!==null&&s.wind>8)||(s.gust!==null&&s.gust>12))return "wind";
 if((s.fog!==null&&s.fog>=50)||/fog/.test(s.symbol||""))return "fog";
 if(s.lowCloud===null||s.humidity===null||s.wind===null||s.rain===null||s.rainHours===null)return "unknown";
 if(s.lowCloud<50||s.humidity<80||s.wind>5)return "poor";
 // Cover below 2 km is not cloud-top altitude; even favorable is only a heuristic.
 if(s.fog===null||s.rainHours!==1||s.stepHours!==1||s.dewPoint===null||s.temperature===null||s.temperature-s.dewPoint<1)return "possible";
 return "favorable";
}
export function summarizeDay(slots:WeatherSlot[],day:string,now:number){
 const rows=slots.filter(s=>s.local.slice(0,10)===day&&Date.parse(s.time)>=now-3600000);
 const temps=rows.flatMap(s=>s.temperature===null?[]:[s.temperature]);
 const morning=rows.filter(s=>Number(s.local.slice(11,13))>=5&&Number(s.local.slice(11,13))<=9&&Date.parse(s.time)>=now);
 return {rows,morning,min:temps.length?Math.min(...temps):null,max:temps.length?Math.max(...temps):null,representative:rows.find(s=>s.local.slice(11,13)==="12")||rows[Math.floor(rows.length/2)],hourly:rows.length>0&&rows.every(s=>s.stepHours===1&&s.rainHours===1)};
}
export function morningAssessment(rows:WeatherSlot[],stale=false):CloudAssessment{
 const values=rows.map(s=>assessCloud(s,stale));
 if(!values.length)return "unknown";
 if(values.every(v=>v===values[0]))return values[0];
 // A favorable hour is not a favorable whole morning. Mixed rain/fog/cloud conditions must be shown hour by hour.
 if(values.every(v=>v==="favorable"||v==="possible"))return "possible";
 return "mixed";
}

/** Current period is never taken from a future hour or an expired model interval. */
export function currentWeatherSlot(slots:WeatherSlot[],now:number):WeatherSlot|null{
 return slots.filter(s=>{const t=Date.parse(s.time);return Number.isFinite(t)&&t<=now&&now<t+Math.min(s.stepHours||1,6)*3600000;}).sort((a,b)=>Date.parse(b.time)-Date.parse(a.time))[0]||null;
}
export function nextWeatherSlot(slots:WeatherSlot[],now:number):WeatherSlot|null{
 return slots.filter(s=>Date.parse(s.time)>now).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time))[0]||null;
}
export type SecondaryHour={time:string;temperature:number|null;rain:number|null;conditionCode:number|null;humidity:number|null;wind:number|null};
export type SecondaryForecast={source:"WeatherAPI.com";retrievedAt:string;current:SecondaryHour|null;hourly:SecondaryHour[]};
export function parseSecondary(raw:any,now:number):SecondaryForecast{
 const convert=(h:any,epoch:unknown):SecondaryHour|null=>{
  const t=val(epoch,1);if(t===null||!Number.isFinite(t*1000)||t*1000>8.64e15)return null;
  const temp=val(h?.temp_c,-90,65);if(temp===null)return null;
  const wind=val(h.wind_kph,0);
  return {time:new Date(t*1000).toISOString(),temperature:temp,rain:val(h.precip_mm,0),conditionCode:val(h.condition?.code),humidity:val(h.humidity,0,100),wind:wind===null?null:wind/3.6};
 };
 const current=convert(raw?.current,raw?.current?.last_updated_epoch);
 const hourly:SecondaryHour[]=Array.isArray(raw?.forecast?.forecastday)?raw.forecast.forecastday.flatMap((d:any)=>Array.isArray(d?.hour)?d.hour.flatMap((h:any)=>{const s=convert(h,h.time_epoch);return s&&Date.parse(s.time)>=now-3600000?[s]:[]}):[]):[];
 if(!current&&!hourly.length)throw Error("Thiếu dữ liệu đối chiếu");
 return {source:"WeatherAPI.com",retrievedAt:new Date(now).toISOString(),current,hourly};
}
export function compareForecast(s:WeatherSlot|undefined,secondary:SecondaryForecast|null|undefined,now:number){
 if(!s||!secondary||!Number.isFinite(Date.parse(secondary.retrievedAt))||now-Date.parse(secondary.retrievedAt)>60*60000)return null;
 const h=secondary.hourly.find(x=>Date.parse(x.time)===Date.parse(s.time));if(!h||h.temperature===null||s.temperature===null)return null;
 const gap=Math.abs(h.temperature-s.temperature);
 // Only compare temperatures at the same instant; precipitation accumulation conventions may differ.
 const rainDifferent=s.rainHours===1&&s.rain!==null&&h.rain!==null&&(s.rain>=.1)!==(h.rain>=.1);
 return {temperature:h.temperature,gap,rainDifferent,different:gap>=3||rainDifferent};
}
export function parseSunTimes(raw:any,day:string){
 const parse=(v:unknown)=>typeof v==="string"&&Number.isFinite(Date.parse(v))&&vnLocal(v).slice(0,10)===day?vnLocal(v).slice(11,16):null;
 return {date:day,sunrise:parse(raw?.properties?.sunrise?.time),sunset:parse(raw?.properties?.sunset?.time)};
}
