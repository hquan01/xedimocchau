export type SearchKind="article"|"place"|"map"|"service"|"partner";
export type TravelSearchItem={kind:SearchKind;title:string;description:string;href:string;keywords?:string};
export function normalizeSearch(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();}
export function searchTravel(items:TravelSearchItem[],query:string,limit=30){
 const q=normalizeSearch(query).slice(0,160);if(!q)return [];
 const tokens=q.split(" ").filter(Boolean);
 return items.map(item=>{
  const title=normalizeSearch(item.title),keywords=normalizeSearch(item.keywords||""),description=normalizeSearch(item.description);
  const haystack=title+" "+keywords+" "+description;
  if(!tokens.every(t=>haystack.includes(t)))return null;
  return {item,score:(title===q?100:0)+(title.includes(q)?50:0)+tokens.reduce((n,t)=>n+(title.includes(t)?12:0)+(keywords.includes(t)?4:0)+(description.includes(t)?1:0),0)};
 }).filter((x):x is {item:TravelSearchItem;score:number}=>x!==null).sort((a,b)=>b.score-a.score||a.item.title.localeCompare(b.item.title,"vi")).slice(0,limit).map(x=>x.item);
}
export function safeSearchHref(href:unknown):href is string{return typeof href==="string"&&/^\/(?:cam-nang|dich-vu|kham-pha\/(?:destinations|explore)|dia-diem-ban-do)\/[A-Za-z0-9_-]+$/.test(href);}
