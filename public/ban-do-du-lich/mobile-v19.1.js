/* Install after existing V19 scripts, before </body>. No storage or API changes. */
(function(){
'use strict';
if(typeof applyMarkerDeclutter!=='function'||typeof mobileQuery==='undefined'||!document.getElementById('mapToggle13')||document.getElementById('mcPhoneList191'))return;
const original=applyMarkerDeclutter,blockedOriginal=mapBlocked172,oldPanel=mapPanel13,oldPadding=overviewPadding162,oldPitch=viewPitch171;
const top=document.querySelector('.map13top'),controls=$('mapControls13'),wrap=$('map').parentElement;
const search=btn('⌕ Tìm địa điểm',()=>{$('quickSearch').click()},'');search.id='mcPhoneSearch191';search.type='button';top.prepend(search);
const menu=el('div','','');menu.id='mcPhoneActions191';for(const [title,id] of [['Dán link vị trí','pasteOrigin186'],['Hai trung tâm','centerOpen184'],['Toàn cảnh MC – VH','fitRegion162'],['Về Mộc Châu','home19']]){if(!$(id))continue;const b=btn(title,()=>{mapPanel13(false);$(id).click()},'');b.type='button';menu.append(b)}controls.append(menu);
const openList=btn('Xem địa điểm',()=>{mapPanel13(false);setMobileTab('explore');$('list').scrollIntoView({block:'start'})},'');openList.id='mcPhoneList191';openList.type='button';openList.setAttribute('aria-label','Mở danh sách đầy đủ các điểm du lịch');wrap.append(openList);
function phone(){return mobileQuery.matches;}
function sync(){document.body.classList.toggle('mcPhone191',phone());if(phone())$('mapToggle13').textContent=$('mapToggle13').getAttribute('aria-expanded')==='true'?'× Đóng':'☰ Lọc';}
mapPanel13=function(open){oldPanel(open);sync();scheduleLabels15()};
overviewPadding162=function(){return phone()?{top:63,bottom:75,left:15,right:43}:oldPadding()};
viewPitch171=function(){return phone()&&!terrainOn?(tilted171?20:0):oldPitch()};
if(phone()){tilted171=false;syncPerspective171();if(map&&loaded)map.easeTo({pitch:0,duration:0});}
function localRect(e,R){const a=e.getBoundingClientRect();return {x:a.left-R.left,y:a.top-R.top,w:a.width,h:a.height};}
function activeRect(e){return e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&e.offsetWidth&&e.offsetHeight;}
mapBlocked172=function(R,reserve){if(!phone())return blockedOriginal(R,reserve);let out=[];for(const sel of ['.map13top','#mapControls13','#originstatus','#gpsHelp','#mapRouteStatus','#quickCard','.maplibregl-ctrl-top-right','.maplibregl-ctrl-bottom-right','.maplibregl-ctrl-bottom-left','#maperror','#mapData15','#mcPhoneList191','.center184'])for(const e of document.querySelectorAll(sel))if(activeRect(e))out.push(localRect(e,R));if(me?.getElement&&activeRect(me.getElement())){const r=localRect(me.getElement(),R);out.push({x:r.x-18,y:r.y-12,w:r.w+36,h:r.h+38})}return out;};
const reset=e=>{e.classList.remove('phone191','icon191','dot191','dense172','inline181','shift181','mini','overlap','group171','pin-quiet15');e.style.removeProperty('--phoneSize191');e.hidden=false;};
function box(t){return {x:t.x-t.b.offsetWidth/2,y:t.y-t.b.offsetHeight,w:t.b.offsetWidth,h:t.b.offsetHeight};}
function fits(r,used,W,H){return r.w>0&&r.h>0&&r.x>=2&&r.y>=2&&r.x+r.w<=W-2&&r.y+r.h<=H-2&&!used.some(o=>overlaps172(r,o,3));}
function mode(t,m,size){t.b.hidden=false;t.b.classList.toggle('icon191',m!=='label');t.b.classList.toggle('dot191',m==='dot');t.b.style.setProperty('--phoneSize191',size+'px');}
applyMarkerDeclutter=function(){
 sync();if(!map||!loaded)return;
 if(!phone()){for(const e of markerEntries)reset(e.element);for(const e of centerMarkers184)reset(e.b);return original();}
 const R=$('map').getBoundingClientRect(),W=R.width,H=R.height;if(W<50||H<50)return;
 $('overflow172').hidden=true;wrap.classList.remove('dense-map172');if(leaderSvg172)leaderSvg172.replaceChildren();
 openList.textContent='☷ Xem '+visible().length+' điểm';openList.hidden=!visible().length;
 const z=map.getZoom(),size=Math.max(27,Math.min(52,Math.round(28+(z-11)*6)));
 const allPins=[...centerMarkers184.map(e=>({b:e.b,m:e.m,p:e.p,id:e.p.id,center:true})),...markerEntries.map(e=>({b:e.element,m:e.marker,p:e.point,id:e.id,center:false}))];
 for(const t of allPins){reset(t.b);t.b.classList.add('phone191','icon191');t.m.setOffset([0,0]);const q=map.project(coord(t.p));t.x=q.x;t.y=q.y;t.b.style.zIndex=t.id===selected?.id?'12':t.center?'8':'2';t.b.hidden=true;}
 const used=mapBlocked172(R,false),placed=[];let candidates=allPins.filter(t=>Number.isFinite(t.x)&&Number.isFinite(t.y)&&t.x>=0&&t.x<=W&&t.y>=0&&t.y<=H).sort((a,b)=>Number(b.id===selected?.id)-Number(a.id===selected?.id)||Number(b.center)-Number(a.center)||a.y-b.y||a.x-b.x||String(a.id).localeCompare(String(b.id)));
 // Reserve individually visible icons first. No clusters and no screen offset.
 for(const t of candidates){let s=t.center?27:size;let chosen=null;for(const [m,v] of [['icon',s],['icon',22],['icon',17],['dot',12]]){mode(t,m,v);const r=box(t);if(fits(r,used,W,H)){chosen={m,v,r};break;}}if(!chosen){t.b.hidden=true;continue;}t.current=chosen;used.push(chosen.r);placed.push(t);}
 // Upgrade to labelled markers only if they do not cover another icon or label.
 for(const t of placed){if(t.current.m==='dot')continue;let i=used.indexOf(t.current.r),others=used.filter((_,j)=>j!==i);mode(t,'label',t.current.v);let r=box(t);if(fits(r,others,W,H)){used[i]=r;t.current={m:'label',v:t.current.v,r};}else mode(t,t.current.m,t.current.v);}
 layoutRouteMetrics185();
};
// Reflow on changes of controls or detail-card height; layout changes themselves are not observed.
if(typeof ResizeObserver==='function'){const observer=new ResizeObserver(()=>scheduleLabels15());for(const e of [top,controls,$('quickCard'),$('gpsHelp'),$('originstatus'),$('mapRouteStatus')])if(e)observer.observe(e);}
if(mobileQuery.addEventListener)mobileQuery.addEventListener('change',()=>{sync();scheduleLabels15()});sync();scheduleLabels15();
})();
