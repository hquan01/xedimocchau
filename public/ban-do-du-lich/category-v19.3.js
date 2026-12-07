/* V19.3 – exclusive category browsing. Load after V19.2. */
(function(){'use strict';
if(typeof visible!=='function'||!$('filters')||!$('mcDock192')||$('mcGroups193'))return;
const groups=[['sight','Điểm du lịch','🏞️'],['food','Nhà hàng / quán ăn','🍜'],['cafe','Cà phê','☕'],['stay','Homestay','🏡'],['hotel','Khách sạn','🏨'],['farm','Farm','🌱'],['resort','Resort','🌿'],['camp','Camping','⛺']];
const services=new Set(groups.slice(1).map(g=>g[0]));
// Respect admin category, not name or icon. Do not reclassify or bypass partner approval.
function groupOf(p){return services.has(p.category)?p.category:'sight';}
function groupTitle(k){return groups.find(g=>g[0]===k)?.[1]||groups[0][1];}
const normalFilter=k=>services.has(k)?k:'sight';
visible=function(){const q=foldText($('search').value),k=normalFilter(filter);return places.filter(p=>groupOf(p)===k&&foldText(p.name).includes(q)).sort((a,b)=>origin?((cache.get(a.id)||matrix.get(a.id))?.distance??distance(origin,coord(a))*1000)-((cache.get(b.id)||matrix.get(b.id))?.distance??distance(origin,coord(b))*1000):0);};
const strip=el('div','','mcGroups193');strip.id='mcGroups193';strip.setAttribute('role','group');strip.setAttribute('aria-label','Chọn một nhóm địa điểm');document.querySelector('.map13top').append(strip);
const side=$('filters');side.replaceChildren();$('quickFilters').replaceChildren();
const pairs=[];
function selectGroup(k,goMap=true){
 filter=normalFilter(k);$('search').value='';selected=null;activeSingle++;showAll=false;tripShowing=false;$('detail').hidden=true;$('routestatus').textContent='';
 if(goMap){mapPanel13(false);setMobileTab('map',false);}
 render();scheduleLabels15();
}
for(const [k,title,emoji] of groups){const make=(goMap)=>{const b=btn(emoji+' '+title,()=>selectGroup(k,goMap),'mcGroup193');b.type='button';b.dataset.group=k;b.setAttribute('aria-pressed','false');return b;};const a=make(true),b=make(false);strip.append(a);side.append(b);pairs.push({k,a,b});}
const previousQuick=refreshQuick;
function syncGroups(){const k=normalFilter(filter),title=groupTitle(k),counts=new Map(groups.map(g=>[g[0],0]));for(const p of places)counts.set(groupOf(p),counts.get(groupOf(p))+1);for(const {k:key,a,b} of pairs){for(const e of [a,b]){e.setAttribute('aria-pressed',String(key===k));e.classList.toggle('active',key===k);e.title=groupTitle(key)+' · '+counts.get(key)+' điểm';}}
 $('search').placeholder='Tìm '+title.toLocaleLowerCase('vi')+'…';$('mcSearch192').textContent='⌕ Tìm '+title.toLocaleLowerCase('vi');const list=$('list');if(visible().length===0&&list){list.replaceChildren(el('p',dataReady19?(counts.get(k)?'Không tìm thấy địa điểm phù hợp.':'Chưa có '+title.toLocaleLowerCase('vi')+' được công bố. Hãy chọn nhóm khác.'):'Đang chờ dữ liệu địa điểm…'));}}
refreshQuick=function(){previousQuick();syncGroups();};
// Preserve admin preview and select its correct category instead of switching to all.
reveal13=function(p){if(!isPublic(p))return;filter=groupOf(p);$('search').value='';selected=p;showAll=false;tripShowing=false;render();$('admin').close();setMobileTab('map');if(loaded){map.resize();map.easeTo({center:coord(p),zoom:Math.max(14,map.getZoom()),pitch:viewPitch171(),duration:500});}else{$('maperror').hidden=false;$('retry').hidden=false;setMobileTab('explore');detail(p);$('detail').scrollIntoView({block:'nearest'});}};
const previousPanel=mapPanel13;mapPanel13=function(open){previousPanel(open);if(mobileQuery.matches)$('mapToggle13').textContent=open?'× Đóng':'⚙ Công cụ';};
// V19.2 also updates its toolbar during layout; reapply caption after its update.
const previousLayout=applyMarkerDeclutter;applyMarkerDeclutter=function(){previousLayout();if(mobileQuery.matches)$('mapToggle13').textContent=$('mapToggle13').getAttribute('aria-expanded')==='true'?'× Đóng':'⚙ Công cụ';};
const previousPadding=overviewPadding162;overviewPadding162=function(){const p=previousPadding();return {...p,top:p.top+strip.offsetHeight+5};};
filter='sight';$('search').value='';selected=null;showAll=false;tripShowing=false;document.body.classList.add('mc193');render();mapPanel13(false);scheduleLabels15();
window.addEventListener('pageshow',e=>{if(e.persisted){selectGroup('sight');strip.scrollLeft=0;}});
// Deep link used by Travel Plan: focus the existing public map record by its stable ID.
const requestedPlaceId=new URLSearchParams(location.search).get('place');
if(requestedPlaceId){
 const openRequestedPlace=()=>{
  const p=places.find(x=>x.id===requestedPlaceId);
  if(!p){$('summary').textContent='Địa điểm này hiện không còn được công khai trên bản đồ.';setMobileTab('explore');return;}
  if(map&&!loaded)map.once('load',()=>{if(selected?.id===p.id){setMobileTab('map');map.easeTo({center:coord(p),zoom:Math.max(14,map.getZoom()),pitch:viewPitch171(),duration:500});}});
  reveal13(p);
 };
 if(window.MC_MAP_READY&&typeof window.MC_MAP_READY.then==='function')window.MC_MAP_READY.then(openRequestedPlace);
 else openRequestedPlace();
}
})();
