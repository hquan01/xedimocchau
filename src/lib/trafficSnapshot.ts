export const TRAFFIC_PERIODS=[1,7,30] as const;
export type TrafficPeriod=typeof TRAFFIC_PERIODS[number];
export const SOURCE_LABELS:Record<string,string>={direct:"Trực tiếp / không rõ nguồn",google:"Google",facebook:"Facebook",zalo:"Zalo",tiktok:"TikTok",instagram:"Instagram",chatgpt:"ChatGPT",other:"Nguồn khác / gộp"};
export const DEVICE_LABELS:Record<string,string>={mobile:"Điện thoại",desktop:"Máy tính",tablet:"Máy tính bảng",other:"Khác / không rõ"};
export type TrafficRow={key:string;pageviews:number};
export type TrafficWindow={days:TrafficPeriod;since:string;until:string;visitors:number;pageviews:number;sources:TrafficRow[];devices:TrafficRow[];paths:TrafficRow[]};
export type TrafficSnapshot={version:1;provider:"vercel";generatedAt:string;windows:TrafficWindow[]};
export const TRAFFIC_PATHS=/^(?:\/$|\/(?:cam-nang|dich-vu|dia-diem-ban-do|dia-diem-du-lich|kham-pha|ban-do-du-lich|gioi-thieu|huong-dan-dat-ve|luu-tru|an-uong|travel-plan|lap-lich-trinh-moc-chau|lich-trinh-moc-chau-2-ngay-1-dem|lich-trinh-moc-chau-3-ngay-2-dem)(?:\/[a-z0-9-]{1,100}){0,2}\/?$)/;
const count=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<=1e9;
function rows(value:unknown,accept:(k:string)=>boolean):value is TrafficRow[]{
 if(!Array.isArray(value)||value.length>100)return false;
 const seen=new Set<string>();return value.every(r=>r&&typeof r.key==="string"&&accept(r.key)&&!seen.has(r.key)&&count(r.pageviews)&&(seen.add(r.key),true));
}
function date(v:unknown):v is string{return typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/.test(v)&&Number.isFinite(Date.parse(v));}
export function parseTrafficSnapshot(value:unknown):TrafficSnapshot|null{
 if(!value||typeof value!=="object")return null;
 const s=value as TrafficSnapshot;if(s.version!==1||s.provider!=="vercel"||typeof s.generatedAt!=="string"||!Number.isFinite(Date.parse(s.generatedAt))||!Array.isArray(s.windows)||s.windows.length<1||s.windows.length>3)return null;
 const seen=new Set<number>();for(const w of s.windows){
  if(!w||!TRAFFIC_PERIODS.includes(w.days)||seen.has(w.days)||!date(w.since)||!date(w.until)||Date.parse(w.until)-Date.parse(w.since)!==w.days*86400000||Date.parse(w.until)>Date.parse(s.generatedAt)||!count(w.visitors)||!count(w.pageviews)||!rows(w.sources,k=>Object.hasOwn(SOURCE_LABELS,k))||!rows(w.devices,k=>Object.hasOwn(DEVICE_LABELS,k))||!rows(w.paths,k=>k==="other"||TRAFFIC_PATHS.test(k)))return null;
  for(const group of [w.sources,w.devices,w.paths])if(group.reduce((n,r)=>n+r.pageviews,0)!==w.pageviews)return null;
  seen.add(w.days);
 }
 return s;
}
