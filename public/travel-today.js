// Read the existing travel-weather endpoint only when the traveller requests it.
const points=[['center','Trung tâm Mộc Châu'],['pa-phach','Cầu Mây Pa Phách'],['mu-nau','Cafe Mu Náu Ơi']];
const number=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max?x:null;
const fmt=new Intl.DateTimeFormat('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'});
const local=t=>fmt.format(new Date(t));
const condition=s=>{
 if(typeof s!=='string'||!s)return 'Chưa có mô tả';
 if(/thunder/.test(s))return 'Dông dự báo';
 if(/rain|sleet|snow/.test(s))return 'Có mưa / giáng thủy dự báo';
 if(/fog/.test(s))return 'Sương mù dự báo';
 if(/partlycloudy|fair/.test(s))return 'Mây rải rác';
 if(/clearsky/.test(s))return 'Trời quang';
 if(/cloudy/.test(s))return 'Nhiều mây';
 return 'Chưa có mô tả';
};
export function summarizeTravelToday(data,now=Date.now()){
 if(!Number.isFinite(now))return [];
 const input=Array.isArray(data?.points)?data.points:[];
 return points.map(([id,name])=>{
  const f=input.find(p=>p?.id===id)?.forecast,t=Date.parse(f?.updatedAt||'');
  if(!Number.isFinite(t)||t>now+600000||now-t>43200000||!Array.isArray(f?.slots))return {id,name,status:'unavailable'};
  const slots=f.slots.filter(s=>s&&Number.isFinite(Date.parse(s.time))).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time));
  const current=slots.filter(s=>{const start=Date.parse(s.time),step=number(s.stepHours,0.01,6)??1;return start<=now&&now<start+step*3600000;}).at(-1);
  const next=slots.find(s=>Date.parse(s.time)>now&&Date.parse(s.time)<=now+6*3600000);
  const view=s=>s?{time:local(s.time),temperature:number(s.temperature,-90,65),condition:condition(s.symbol),lowCloud:number(s.lowCloud,0,100),fog:number(s.fog,0,100),rain:number(s.rain,0,1000),rainHours:[1,6].includes(s.rainHours)?s.rainHours:null}:null;
  return {id,name,status:current||next?'available':'unavailable',updated:local(t),current:view(current),next:view(next)};
 });
}
function render(target,rows){
 target.replaceChildren();
 const value=(v,unit)=>v===null||v===undefined?'—':v.toLocaleString('vi-VN',{maximumFractionDigits:1})+unit;
 for(const row of rows){
  const box=document.createElement('div');box.className='today-point';
  const title=document.createElement('h3');title.textContent=row.name;box.append(title);
  const text=document.createElement('p');
  if(row.status!=='available')text.textContent='Chưa có dữ liệu mô hình còn hiệu lực.';
  else{
   const lines=['Mô hình cập nhật: '+row.updated];
   if(row.current){const s=row.current;lines.push('Ước tính hiện tại · '+s.time,s.condition+' · '+value(s.temperature,'°C'),'Mây thấp '+value(s.lowCloud,'%')+' · Sương mù '+value(s.fog,'%'),'Mưa dự báo '+(s.rainHours?('/'+s.rainHours+' giờ '):'')+value(s.rain,' mm'));}
   else lines.push('Chưa có mốc hiện tại.');
   if(row.next)lines.push('Mốc tiếp theo · '+row.next.time+': '+row.next.condition+' · '+value(row.next.temperature,'°C'));
   text.textContent=lines.join('\n');
  }
  box.append(text);target.append(box);
 }
}
function mount(section){
 const button=section.querySelector('button'),target=section.querySelector('[data-today-result]'),status=section.querySelector('[data-today-status]');
 if(!button||!target||!status)return;
 let busy=false,last=0;
 button.disabled=false;
 button.addEventListener('click',async()=>{
  if(busy)return;
  if(last&&Date.now()-last<60000){status.textContent='Vừa tra cứu. Có thể làm mới sau một phút.';return;}
  busy=true;button.disabled=true;last=Date.now();status.textContent='Đang tải dự báo…';target.replaceChildren();
  try{
   const response=await fetch('/api/travel-weather',{signal:AbortSignal.timeout(15000),cache:'default'});
   if(!response.ok)throw Error('unavailable');
   const rows=summarizeTravelToday(await response.json());
   render(target,rows);
   status.textContent=rows.some(r=>r.status==='available')?'Dữ liệu dự báo mô hình, không phải quan sát tại chỗ.':'Chưa có dự báo còn hiệu lực.';
  }catch{status.textContent='Chưa tải được nguồn dự báo. Không có số liệu thay thế.';}
  finally{busy=false;button.disabled=false;}
 });
}
if(typeof document!=='undefined'){
 const init=()=>document.querySelectorAll('[data-travel-today]').forEach(mount);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
}
