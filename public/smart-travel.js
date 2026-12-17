// Suggest nearby public map places; not a routed or time-confirmed itinerary.
const food=new Set(["food","cafe"]),outdoor=new Set(["sight","season","farm","village","cloud","orchard","garden","tourpark","cave","viewpoint","culture","forest","waterfall","tea","bridge"]),relaxed=new Set(["village","culture","tea","garden","walk","nightmarket","food","cafe"]);
const partner=new Set(["stay","hotel","farm","food","cafe","resort","camp"]);
const allowed=new Set([...food,...outdoor,...relaxed,"stay","hotel","resort","camp"]);
const groups={all:new Set([...outdoor,...relaxed]),outdoor,relaxed,food};
const safeId=x=>typeof x==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(x)&&!["constructor","__proto__","prototype"].includes(x);
export function publicPlanPlaces(raw,today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Ho_Chi_Minh",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())){
 const result=new Map();
 for(const p of Array.isArray(raw)?raw:[]){
  if(!p||p.active!==true||!safeId(p.id)||typeof p.name!=="string"||!p.name.trim()||!allowed.has(p.category)||!Number.isFinite(p.lat)||!Number.isFinite(p.lng)||p.lat<20.54||p.lat>21.18||p.lng<104.24||p.lng>105.10||partner.has(p.category)&&p.partner!==true||p.start&&p.start>today||p.end&&p.end<today)continue;
  result.set(p.id,{id:p.id,name:p.name.trim().slice(0,200),category:p.category,lat:p.lat,lng:p.lng});
 }
 return [...result.values()];
}
export function distanceKm(a,b){
 const radians=x=>x*Math.PI/180,dy=radians(b.lat-a.lat),dx=radians(b.lng-a.lng);
 const h=Math.sin(dy/2)**2+Math.cos(radians(a.lat))*Math.cos(radians(b.lat))*Math.sin(dx/2)**2;
 return 6371*2*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
export function suggestPlan(places,anchorId,preference,days){
 if(![1,2,3].includes(days)||!Object.hasOwn(groups,preference)||!Array.isArray(places))return [];
 const anchor=places.find(p=>p.id===anchorId);
 if(!anchor)return [];
 const nearby=places.filter(p=>groups[preference].has(p.category)).map(p=>({...p,distance:distanceKm(anchor,p)})).filter(p=>p.distance<=15).sort((a,b)=>a.distance-b.distance||a.name.localeCompare(b.name,"vi")).slice(0,days*2);
 return Array.from({length:days},(_,i)=>nearby.slice(i*2,i*2+2));
}
export function mergeSavedPlaces(raw,ids){
 let existing=[];try{const d=JSON.parse(raw||"{}");existing=Array.isArray(d?.ids)?d.ids.filter(safeId):[];}catch{}
 const keep=[...new Set(existing)].slice(0,6),added=[];
 for(const id of ids)if(safeId(id)&&!keep.includes(id)&&keep.length<6){keep.push(id);added.push(id);}
 return {ids:keep,added};
}
if(typeof document!=="undefined"){
 const box=document.querySelector("[data-smart-travel]");
 if(box){
  const load=box.querySelector("[data-load]"),form=box.querySelector("form"),anchor=box.querySelector("[name=anchor]"),out=box.querySelector("[data-output]"),status=box.querySelector("[data-status]"),save=box.querySelector("[data-save]"),submit=form.querySelector("button[type=submit]");
  let places=[],selected=[],busy=false;
  load.disabled=false;
  load.addEventListener("click",async()=>{
   if(busy)return;busy=true;load.disabled=true;submit.disabled=true;save.disabled=true;out.replaceChildren();status.textContent="Đang tải điểm công khai…";
   try{
    const r=await fetch("/api/map/places",{signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error();
    places=publicPlanPlaces(await r.json());anchor.replaceChildren();
    for(const p of places){const option=document.createElement("option");option.value=p.id;option.textContent=p.name;anchor.append(option);}
    submit.disabled=!places.length;status.textContent=places.length?"Chọn điểm mốc, số ngày và sở thích.":"Chưa có địa điểm công khai phù hợp.";
   }catch{places=[];status.textContent="Không tải được dữ liệu; không sử dụng điểm mẫu.";}finally{busy=false;load.disabled=false;}
  });
  form.addEventListener("change",()=>{selected=[];save.disabled=true;out.replaceChildren();});
  form.addEventListener("submit",e=>{
   e.preventDefault();if(!places.length)return;
   const data=new FormData(form),days=Number(data.get("days")),plan=suggestPlan(places,String(data.get("anchor")),String(data.get("preference")),days);
   out.replaceChildren();selected=[];
   plan.forEach((rows,i)=>{
    const section=document.createElement("section"),heading=document.createElement("h3");heading.textContent="Ngày "+(i+1);section.append(heading);
    if(!rows.length){const p=document.createElement("p");p.textContent="Chưa đủ điểm theo lựa chọn. Tự bổ sung hoặc đổi sở thích.";section.append(p);}
    for(const row of rows){const label=document.createElement("label"),check=document.createElement("input");check.type="checkbox";check.checked=true;check.value=row.id;label.append(check,document.createTextNode(" "+row.name+" · "+row.distance.toFixed(1)+" km đường chim bay từ mốc"));section.append(label);selected.push(check);}
    out.append(section);
   });
   save.disabled=!selected.length;status.textContent="Gợi ý theo vị trí và sở thích, không phải giờ mở cửa, khoảng cách đường bộ hay lịch trình đã xác nhận.";
  });
  save.addEventListener("click",()=>{
   try{
    const key="moc-chau-mini-world-trip-v1",raw=localStorage.getItem(key),ids=selected.filter(x=>x.checked).map(x=>x.value),result=mergeSavedPlaces(raw,ids);
    let existing={};try{const p=JSON.parse(raw||"{}");if(p&&typeof p==="object"&&!Array.isArray(p))existing=p;}catch{}
    localStorage.setItem(key,JSON.stringify({...existing,ids:result.ids}));
    status.textContent="Đã thêm "+result.added.length+" điểm vào danh sách bản đồ (tối đa 6). Giữ nguyên các điểm đã lưu. Mở Travel Plan và chọn nhập từ bản đồ.";
   }catch{status.textContent="Không lưu được trên thiết bị này. Danh sách chưa thay đổi.";}
  });
 }
}
