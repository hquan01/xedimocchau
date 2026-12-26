import type {Booking,FinancialTransaction} from "../types";
export type MarketingAttribution={source:string;campaign:string};
export function normalizeMarketingAttribution(input:unknown):MarketingAttribution|null{
 if(!input||typeof input!=="object")return null;
 const {source,campaign}=input as Record<string,unknown>;
 if(typeof source!=="string"||typeof campaign!=="string")return null;
 if(!["facebook","tiktok","zalo","instagram","google","other"].includes(source)||!/^[a-z][a-z0-9-]{0,59}$/.test(campaign)||/\d{7,}/.test(campaign))return null;
 return {source,campaign};
}
const KEY="qt-campaign-session-v1";
export function googleReferral(referrer:string){try{const u=new URL(referrer);return (u.protocol==="https:"||u.protocol==="http:")&&/^(?:www\.)?google\.(?:com|com\.vn|vn|co\.uk|co\.jp|com\.au|de|fr|ca|co\.kr|co\.in|com\.sg|co\.th)$/.test(u.hostname.toLowerCase())?{source:"google",campaign:"google-referral"}:null;}catch{return null;}}
export function socialReferral(referrer:string):MarketingAttribution|null{
 try{const u=new URL(referrer);if(!["https:","http:"].includes(u.protocol))return null;const host=u.hostname.toLowerCase();
 for(const [domain,source] of [["facebook.com","facebook"],["fb.com","facebook"],["tiktok.com","tiktok"],["zalo.me","zalo"],["instagram.com","instagram"]]){
  if(host===domain||host.endsWith("."+domain))return {source,campaign:source+"-referral"};
 }
 return null;
 }catch{return null}
}
export function captureMarketingAttribution():MarketingAttribution|null{
 if(typeof window==="undefined")return null;
 try{
  const existing=normalizeMarketingAttribution(JSON.parse(sessionStorage.getItem(KEY)||"null"));
  if(existing)return existing;
  const params=new URLSearchParams(window.location.search);
  const attribution=normalizeMarketingAttribution({source:params.get("utm_source"),campaign:params.get("utm_campaign")})||googleReferral(document.referrer)||socialReferral(document.referrer);
  if(attribution)sessionStorage.setItem(KEY,JSON.stringify(attribution));
  return attribution;
 }catch{return null;}
}
export function campaignSummary(bookings:Booking[],transactions:FinancialTransaction[],days:number,now=Date.now()){
 const day=(value:number)=>new Date(value+7*3600000).toISOString().slice(0,10);
 const end=day(now),start=day(now-(days-1)*86400000);
 const groups=new Map<string,{source:string;campaign:string;records:number;tickets:number;confirmed:number;ticketValue:number;cashNet:number;transactionCount:number}>();
 const indexed=new Map<string,ReturnType<typeof groups.get>>(),seen=new Set<string>();let untagged=0;
 for(const b of bookings){
  if(!b.id||seen.has(b.id))continue;seen.add(b.id);
  const at=Date.parse(b.bookingDate);if(!Number.isFinite(at)||day(at)<start||day(at)>end||b.bookingChannel==="admin")continue;
  const tag=normalizeMarketingAttribution(b.marketingAttribution);
  if(!tag){untagged++;continue;}
  const key=tag.source+"/"+tag.campaign;let group=groups.get(key);
  if(!group){group={...tag,records:0,tickets:0,confirmed:0,ticketValue:0,cashNet:0,transactionCount:0};groups.set(key,group);}
  group.records++;if(b.ticketCode){group.tickets++;if(["confirmed","completed","success"].includes(b.status)){group.confirmed++;const n=Number(b.totalPrice);if(Number.isFinite(n)&&n>0)group.ticketValue+=n;}}
  indexed.set(b.id,group);
 }
 const txSeen=new Set<string>();
 for(const tx of transactions){
  if(!tx.id||txSeen.has(tx.id)||tx.status!=="confirmed"||!["cash","bank_transfer"].includes(tx.method))continue;
  const g=indexed.get(tx.bookingId);if(!g)continue;
  const amount=Number(tx.signedAmount);if(!Number.isFinite(amount))continue;
  txSeen.add(tx.id);g.cashNet+=amount;g.transactionCount++;
 }
 return {start,end,untagged,groups:[...groups.values()].sort((a,b)=>b.tickets-a.tickets||b.cashNet-a.cashNet)};
}
