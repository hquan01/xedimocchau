// Report existing server counters only. No simulated engagement or booking conversion claims.
const events=["view","like","save","share","booking_click"];
const empty=()=>Object.fromEntries(events.map(e=>[e,0]));
const count=v=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:0;
export function contentPerformance(articles,metrics,days=30,now=Date.now()){
 const period=days===7?7:30,end=new Date(now).toISOString().slice(0,10),start=new Date(now-(period-1)*86400000).toISOString().slice(0,10);
 const rows=new Map();
 for(const a of articles){
  if(!a||typeof a.id!=="string"||!a.id||typeof a.title!=="string"||a.isDeleted||a.isPublished===false||rows.has(a.id))continue;
  rows.set(a.id,{id:a.id,title:a.title,category:typeof a.categoryLabel==="string"?a.categoryLabel:"Cẩm nang",...empty()});
 }
 let includedDailyRows=0,excludedDailyRows=0;
 for(const r of Object.values(metrics||{})){
  if(!r||typeof r.day!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(r.day)||r.day<start||r.day>end)continue;
  const target=rows.get(r.id);
  if(!target){excludedDailyRows++;continue;}
  includedDailyRows++;
  for(const e of events)target[e]+=count(r[e]);
 }
 const totals=empty();
 const items=[...rows.values()].sort((a,b)=>b.booking_click-a.booking_click||b.view-a.view||a.title.localeCompare(b.title,"vi"));
 for(const r of items)for(const e of events)totals[e]+=r[e];
 return {periodDays:period,start,end,timezone:"UTC",source:"recorded-content-events",totals,items,includedDailyRows,excludedDailyRows,articlesWithEvents:items.filter(r=>events.some(e=>r[e]>0)).length};
}
