import {planDate} from "./travelPlanSmart.ts";
export const MAP_TRIP_STORAGE="moc-chau-mini-world-trip-v1";
export type PlanPlace={sourceKey:string;name:string;area:string;category:string;lat?:number;lng?:number};
export type PlanActivity={id:string;time:string;title:string;note?:string;endTime?:string;category?:string;cost?:number|null;done?:boolean;sourceKey?:string;lat?:number;lng?:number};
export function mapSelectedIds(raw:string|null):string[]{try{const d=JSON.parse(raw||"{}");return Array.isArray(d?.ids)?[...new Set<string>(d.ids.filter((x:unknown)=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(x)))].slice(0,6):[]}catch{return []}}
export function mapCategory(c:unknown){return ["food","cafe"].includes(String(c))?"Ăn uống":["stay","hotel","resort","camp"].includes(String(c))?"Lưu trú":["transport","taxi","bus"].includes(String(c))?"Di chuyển":"Tham quan";}
export function publicMapPlaces(raw:unknown,ids:string[]):PlanPlace[]{
 if(!Array.isArray(raw)||!Array.isArray(ids))return [];
 const found=new Map<string,PlanPlace>();
 for(const r of raw){if(!r||typeof r.id!=="string"||!ids.includes(r.id)||r.active!==true||typeof r.name!=="string"||!r.name.trim())continue;
 const p:PlanPlace={sourceKey:"map:"+r.id,name:r.name.trim().slice(0,200),area:"",category:mapCategory(r.category)};
 if(typeof r.lat==="number"&&Number.isFinite(r.lat)&&Math.abs(r.lat)<=90&&typeof r.lng==="number"&&Number.isFinite(r.lng)&&Math.abs(r.lng)<=180){p.lat=r.lat;p.lng=r.lng;}
 found.set(r.id,p);}
 return ids.flatMap(id=>found.has(id)?[found.get(id)!]:[]);
}
export function appendPlanPlaces<T extends {id:string;sourceKey?:string;name:string}>(existing:T[],incoming:T[]){
 const next=[...existing];for(const row of incoming){if(next.some(x=>x.sourceKey&&x.sourceKey===row.sourceKey))continue;next.push(row);}return next;
}
export function tripBookingDraft(start:string,days:number,people:number,today:string){
 if(!Number.isInteger(days)||days<1||days>30||!Number.isInteger(people)||people<1||people>30||!planDate(start,0)||start<today)return null;
 return {service:people>9?"charter":"limousine",outDate:start,retDate:planDate(start,days-1),people,roundTrip:people<=9&&days>1};
}
