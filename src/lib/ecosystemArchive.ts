// Private ecosystem snapshots are not public CMS collections.
export const ECOSYSTEM_FIELDS={
 restaurants:["id","name","category","address","phone","priceRange","openHours","specialties","isPartner","commissionRate","status","rating"],
 accommodations:["id","name","type","description","images","location","rating","amenities","roomTypes"],
 partners:["id","name","category","contactPerson","phone","email","address","contractCode","commissionRate","status","bankAccount","notes"],
 flower_seasons:["id","name","timeRange","location","status","verificationDate","verifier","description","bestTimeOfDay","checkInTips","published"],
 tour_combos:["id","accommodationId","description","durationText","highlights","images","isActive","itinerary","name","originalPrice","pricePerPerson","priceWeekday","priceWeekend","slug","tag"],
 ai_faqs:["id","topic","question","answer","category","priority"]
} as const;
export type EcosystemKind=keyof typeof ECOSYSTEM_FIELDS;
export const ECOSYSTEM_KINDS=Object.keys(ECOSYSTEM_FIELDS) as EcosystemKind[];
export function isEcosystemKind(v:unknown):v is EcosystemKind{return typeof v==="string"&&Object.hasOwn(ECOSYSTEM_FIELDS,v);}
function safeValue(value:unknown,depth=0):boolean{
 if(depth>10)return false;
 if(value===null||typeof value==="boolean"||typeof value==="string"&&value.length<=180000||typeof value==="number"&&Number.isFinite(value))return true;
 if(Array.isArray(value))return value.length<=1000&&value.every(v=>safeValue(v,depth+1));
 if(value&&typeof value==="object")return Object.entries(value).every(([k,v])=>!["__proto__","prototype","constructor"].includes(k)&&k.length<=100&&safeValue(v,depth+1));
 return false;
}
export function validEcosystemRows(kind:EcosystemKind,rows:unknown):boolean{
 if(!Array.isArray(rows)||rows.length>1000||new TextEncoder().encode(JSON.stringify(rows)).length>1300000)return false;
 const fields:readonly string[]=ECOSYSTEM_FIELDS[kind],ids=new Set<string>();
 return rows.every(r=>{
  if(!r||typeof r!=="object"||Array.isArray(r)||typeof r.id!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(r.id)||["__proto__","constructor","prototype"].includes(r.id)||ids.has(r.id)||!Object.keys(r).every(k=>fields.includes(k))||!safeValue(r))return false;
  ids.add(r.id);
  const name=kind==="ai_faqs"?r.question:r.name;
  if(typeof name!=="string"||!name.trim())return false;
  if(kind==="restaurants")return ["category","address","phone","priceRange","openHours","status"].every(k=>typeof r[k]==="string")&&Array.isArray(r.specialties)&&r.specialties.every((v:unknown)=>typeof v==="string")&&typeof r.isPartner==="boolean"&&typeof r.commissionRate==="number"&&r.commissionRate>=0&&r.commissionRate<=100&&typeof r.rating==="number";
  if(kind==="partners")return ["category","contactPerson","phone","address","contractCode","status"].every(k=>typeof r[k]==="string")&&typeof r.commissionRate==="number"&&r.commissionRate>=0&&r.commissionRate<=100;
  if(kind==="flower_seasons")return ["timeRange","location","status","verificationDate","verifier","description","bestTimeOfDay","checkInTips"].every(k=>typeof r[k]==="string")&&typeof r.published==="boolean";
  if(kind==="ai_faqs")return ["topic","answer","category"].every(k=>typeof r[k]==="string")&&typeof r.priority==="number";
  return Array.isArray(r.images);
 });
}

export function validPrivateTravelEdit(kind:"accommodations"|"tour_combos",previous:unknown,next:unknown):boolean{
 if(!validEcosystemRows(kind,previous)||!validEcosystemRows(kind,next)||!Array.isArray(previous)||!Array.isArray(next)||previous.length!==next.length)return false;
 const allowed=kind==="accommodations"?["name","description","location"]:["name","description","pricePerPerson","priceWeekday","priceWeekend"];
 const old=new Map(previous.map(row=>[row.id,row]));
 return next.every(row=>{
  const before=old.get(row.id);if(!before)return false;
  const keys=new Set([...Object.keys(before),...Object.keys(row)]);
  for(const k of keys){
   if(!allowed.includes(k)){if(JSON.stringify(row[k])!==JSON.stringify(before[k]))return false;continue;}
   if(JSON.stringify(row[k])===JSON.stringify(before[k]))continue;
   if(k.startsWith("price")){if(typeof row[k]!=="number"||!Number.isInteger(row[k])||row[k]<0||row[k]>1000000000)return false;}
   else if(typeof row[k]!=="string")return false;
  }
  return true;
 });
}
