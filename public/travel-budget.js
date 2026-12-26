// Cost estimate using only amounts entered by the traveller (VND).
const COST_FIELDS=['roundTrip','roomRate','foodDaily','tickets','localTransport','other'];
function integer(v,min,max){
 if(typeof v==='string'){if(!/^\d+$/.test(v.trim()))return null;v=Number(v.trim());}
 return Number.isSafeInteger(v)&&v>=min&&v<=max?v:null;
}
export function calculateTravelBudget(input){
 if(!input||typeof input!=='object')return null;
 const people=integer(input.people,1,30),days=integer(input.days,1,30),rooms=integer(input.rooms,0,30),reservePercent=integer(input.reservePercent,0,100);
 const costs=Object.fromEntries(COST_FIELDS.map(k=>[k,integer(input[k],0,1000000000)]));
 if([people,days,rooms,reservePercent,...Object.values(costs)].includes(null)||rooms>people||(!rooms&&days>1&&costs.roomRate>0))return null;
 const nights=days-1;
 const breakdown={transport:costs.roundTrip*people+costs.localTransport,lodging:costs.roomRate*rooms*nights,food:costs.foodDaily*people*days,tickets:costs.tickets*people,other:costs.other};
 const subtotal=Object.values(breakdown).reduce((a,b)=>a+b,0),reserve=Math.ceil(subtotal*reservePercent/100),total=subtotal+reserve;
 return {people,days,nights,breakdown,subtotal,reserve,total,perPerson:Math.ceil(total/people)};
}
const money=new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0});
function mount(form){
 const result=form.querySelector('[data-budget-result]');
 if(!result)return;
 const submit=form.querySelector('button[type="submit"]');
 if(submit)submit.disabled=false;
 const clear=()=>{result.textContent='Nhập đủ chi phí rồi chọn Tính dự toán.';};
 form.addEventListener('input',clear);form.addEventListener('reset',clear);
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const budget=calculateTravelBudget(Object.fromEntries(new FormData(form)));
  if(!budget){result.textContent='Kiểm tra số khách, số phòng và các khoản chi phí. Điền 0 nếu không phát sinh.';return;}
  const labels={transport:'Di chuyển',lodging:'Lưu trú',food:'Ăn uống',tickets:'Vé tham quan',other:'Khoản khác'};
  const rows=Object.entries(budget.breakdown).map(([k,v])=>labels[k]+': '+money.format(v)+' đ');
  result.textContent=[...rows,'Dự phòng: '+money.format(budget.reserve)+' đ','Tổng nhóm: '+money.format(budget.total)+' đ','Bình quân mỗi khách (làm tròn lên): '+money.format(budget.perPerson)+' đ'].join('\n');
 });
}
if(typeof document!=='undefined'){
 const init=()=>document.querySelectorAll('form[data-travel-budget]').forEach(mount);
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
}
