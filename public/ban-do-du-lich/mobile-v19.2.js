/* Replace V19.1, do not run both. Uses V19's existing actions and exact geographic anchors. */
(function(){'use strict';
if(typeof applyMarkerDeclutter!=='function'||typeof mobileQuery==='undefined'||!$('mapToggle13')||$('mcDock192'))return;
const oldLayout=applyMarkerDeclutter,oldBlocked=mapBlocked172,oldPanel=mapPanel13,oldPadding=overviewPadding162,oldPitch=viewPitch171;
const wrap=$('map').parentElement,top=document.querySelector('.map13top'),controls=$('mapControls13');
const embedded=window.parent!==window;
function make(text,fn,id){const b=btn(text,fn,'');b.type='button';if(id)b.id=id;return b;}
const search=make('⌕ Tìm địa điểm',()=>{$('quickSearch').click()},'mcSearch192');top.prepend(search);
const dock=el('div','','');dock.id='mcDock192';dock.setAttribute('aria-label','Công cụ bản đồ');
const gps=make('◎ Vị trí tôi',()=>{mapPanel13(false);requestGPS()});
const list=make('☷ Địa điểm',()=>{mapPanel13(false);setMobileTab('explore')});
const trip=make('♡ Lịch trình',()=>{mapPanel13(false);openTrip13()});dock.append(gps,list,trip);wrap.append(dock);
const menu=el('div','','');menu.id='mcMenu192';for(const [label,id] of [['Dán link vị trí','pasteOrigin186'],['Hai trung tâm','centerOpen184'],['Toàn cảnh MC – VH','fitRegion162'],['Về Mộc Châu','home19']])if($(id))menu.append(make(label,()=>{mapPanel13(false);$(id).click()}));controls.append(menu);
function phone(){return mobileQuery.matches;}
function sync(){document.body.classList.toggle('mc192',phone());document.body.classList.toggle('mcEmbedded192',embedded&&phone());if(phone()){$('mapToggle13').textContent=$('mapToggle13').getAttribute('aria-expanded')==='true'?'× Đóng':'☰ Lọc';list.textContent='☷ '+visible().length+' điểm';trip.textContent='♡ Lịch trình'+(tripIds.length?' ('+tripIds.length+')':'');}}
mapPanel13=function(open){oldPanel(open);sync();scheduleLabels15()};
overviewPadding162=function(){return phone()?{top:54,bottom:79,left:12,right:35}:oldPadding()};
viewPitch171=function(){return phone()&&!terrainOn?(tilted171?18:0):oldPitch()};
if(phone()){tilted171=false;syncPerspective171();if(map&&loaded)map.easeTo({pitch:0,duration:0});}
function rect(e,R){let r=e.getBoundingClientRect();return{x:r.left-R.left,y:r.top-R.top,w:r.width,h:r.height};}
function shown(e){return e&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&e.offsetWidth&&e.offsetHeight;}
function blocked(R){let out=[];for(const sel of ['.map13top','#mapControls13','#originstatus','#gpsHelp','#mapRouteStatus','#quickCard','.maplibregl-ctrl-top-right','.maplibregl-ctrl-bottom-right','.maplibregl-ctrl-bottom-left','#maperror','#mapData15','#mcDock192'])for(const e of document.querySelectorAll(sel))if(shown(e))out.push(rect(e,R));if(me?.getElement&&shown(me.getElement()))out.push(rect(me.getElement(),R));return out;}
mapBlocked172=function(R,reserve){if(!phone())return oldBlocked(R,reserve);let out=blocked(R);for(const e of [...markerEntries.map(x=>x.element),...centerMarkers184.map(x=>x.b)])if(shown(e)){out.push(rect(e,R));const lab=e.querySelector(':scope > span:first-of-type, :scope > strong');if(lab&&shown(lab))out.push(rect(lab,R));}return out;};
function clear(e){e.classList.remove('mcPin192','mcNoLabel192','mcNoIcon192','phone191','icon191','dot191','dense172','inline181','shift181','mini','overlap','group171','pin-quiet15');for(const key of ['--mcS','--mcLX','--mcLY','--mcLW','--mcLF'])e.style.removeProperty(key);e.hidden=false;}
function fits(r,used,W,H){return r.w>0&&r.h>0&&r.x>=2&&r.y>=2&&r.x+r.w<=W-2&&r.y+r.h<=H-2&&!used.some(o=>overlaps172(r,o,2));}
function ib(t,s){return{x:t.x-s/2,y:t.y-s,w:s,h:s+2};}
function setsize(t,s){t.s=s;t.b.style.setProperty('--mcS',s+'px');}
function setlabel(t,lx,ly){t.b.style.setProperty('--mcLX',lx+'px');t.b.style.setProperty('--mcLY',ly+'px');}
function labelChoices(t,w,h){const s=t.s;return [[(s-w)/2,s+3],[s+3,(s-h)/2],[-w-3,(s-h)/2],[(s-w)/2,-h-3],[s+3,s-h],[-w-3,s-h],[s+2,-h+5],[-w-2,-h+5],[(s-w)/2+Math.min(w/3,14),s+3],[(s-w)/2-Math.min(w/3,14),s+3],[(s-w)/2+Math.min(w/3,14),-h-3],[(s-w)/2-Math.min(w/3,14),-h-3]];}
function compactName(p){let n=p.name.replace(/\s+Mộc Châu$/iu,'').trim();if(/Hang Táu/i.test(n))return 'Hang Táu';if(/^Thung lũng Mận Nà Ka$/iu.test(n))return 'Thung lũng mận Nà Ka';return n||p.name;}
function firstText(e,text){if(e?.firstChild?.nodeType===3)e.firstChild.nodeValue=text;}
applyMarkerDeclutter=function(){sync();if(!map||!loaded)return;if(!phone()){for(const e of markerEntries){clear(e.element);firstText(e.element.querySelector(':scope > span:first-of-type'),e.point.name)}for(const e of centerMarkers184){clear(e.b);firstText(e.b.querySelector('strong'),e.p.short)}return oldLayout();}
 const R=$('map').getBoundingClientRect(),W=R.width,H=R.height;if(W<50||H<50)return;
 $('overflow172').hidden=true;wrap.classList.remove('dense-map172');if(leaderSvg172)leaderSvg172.replaceChildren();
 const used=blocked(R),allPins=[...centerMarkers184.map(e=>({b:e.b,m:e.m,p:e.p,id:e.p.id,center:true})),...markerEntries.map(e=>({b:e.element,m:e.marker,p:e.point,id:e.id,center:false}))];
 const size=Math.max(22,Math.min(44,Math.round(26+(map.getZoom()-11)*5)));
 for(const t of allPins){clear(t.b);t.b.classList.add('mcPin192','mcNoLabel192');t.m.setOffset([0,0]);let q=map.project(coord(t.p));t.x=q.x;t.y=q.y;t.b.style.zIndex=t.id===selected?.id?'8':t.center?'4':'3';t.lab=t.b.querySelector(':scope > span:first-of-type, :scope > strong');if(t.lab){t.lab.title=t.p.name;firstText(t.lab,t.center?(t.p.short.includes('Nông')?'TT Nông trường':'TT Mộc Châu'):t.p.name)}t.b.hidden=true;}
 const onscreen=allPins.filter(t=>Number.isFinite(t.x)&&Number.isFinite(t.y)&&t.x>=0&&t.x<=W&&t.y>=0&&t.y<=H).sort((a,b)=>Number(b.id===selected?.id)-Number(a.id===selected?.id)||Number(b.center)-Number(a.center)||a.y-b.y||a.x-b.x||String(a.id).localeCompare(String(b.id)));
 // Individual icons at exact anchors. Smaller icons only where needed. No clustering or leader lines.
 const placed=[];for(const t of onscreen){t.b.hidden=false;let sizes=t.center?[24,18,12]:[size,20,15,10];let ok=false;for(const s of sizes){let r=ib(t,s);if(fits(r,used,W,H)){setsize(t,s);used.push(r);placed.push(t);ok=true;break;}}if(!ok){setsize(t,7);t.b.classList.add('mcNoIcon192');let r=ib(t,7);if(fits(r,used,W,H)){used.push(r);placed.push(t)}else t.b.hidden=true;}}
 // Each label can occupy 8 adjacent positions without moving its icon. All names remain in the list.
 for(const t of placed){if(!t.lab)continue;let done=false;for(const [width,font,short] of [[88,10.5,false],[69,10,false],[72,10,true],[58,9.5,true]]){if(short&&!t.center)firstText(t.lab,compactName(t.p));t.b.style.setProperty('--mcLW',width+'px');t.b.style.setProperty('--mcLF',font+'px');const w=t.lab.offsetWidth,h=t.lab.offsetHeight;if(!w||!h)continue;for(const [lx,ly] of labelChoices(t,w,h)){const r={x:t.x-t.s/2+lx,y:t.y-t.s+ly,w,h};if(fits(r,used,W,H)){setlabel(t,lx,ly);t.b.classList.remove('mcNoLabel192');used.push(r);done=true;break;}}if(done)break;}if(!done&&!t.center)firstText(t.lab,t.p.name);}
 layoutRouteMetrics185();
};
// Fit same-origin iframe into available visible host viewport, above the site's fixed bottom nav.
// Never changes site navigation, storage, API or outer page width.
let hostCleanup=null;
function setupHost(){if(!embedded)return;try{const w=window.parent,d=w.document,frame=window.frameElement;if(!frame)return;
 const initial=frame.style.height,initialMin=frame.style.minHeight;let pending=0;
 function adjust(){pending=0;if(!phone()){frame.style.height=initial;frame.style.minHeight=initialMin;return;}const v=w.visualViewport,bottom=v?v.offsetTop+v.height:w.innerHeight,r=frame.getBoundingClientRect();let limit=bottom;const vw=d.documentElement.clientWidth;
  for(const e of d.querySelectorAll('nav,footer,[role="navigation"],div')){if(e===frame||e.contains(frame))continue;const st=w.getComputedStyle(e);if(st.position!=='fixed'&&st.position!=='sticky')continue;const b=e.getBoundingClientRect();if(b.width<vw*.55||b.height<24||b.height>160||b.bottom<bottom-25||b.top<=r.top)continue;limit=Math.min(limit,b.top);}
  const h=Math.floor(limit-r.top-3);if(h>=220&&Math.abs(r.height-h)>2){frame.style.minHeight='0';frame.style.height=h+'px';}}
 function queue(){if(!pending)pending=w.requestAnimationFrame(adjust);}
 w.addEventListener('resize',queue);w.addEventListener('orientationchange',queue);w.visualViewport?.addEventListener('resize',queue);queue();hostCleanup=()=>{w.removeEventListener('resize',queue);w.removeEventListener('orientationchange',queue);w.visualViewport?.removeEventListener('resize',queue);if(pending)w.cancelAnimationFrame(pending);};window.addEventListener('pagehide',hostCleanup,{once:true});
 }catch(e){/* cross-origin embed: host must size iframe itself. */}}
if(typeof ResizeObserver==='function'){let o=new ResizeObserver(()=>scheduleLabels15());for(const e of [top,controls,$('quickCard'),$('gpsHelp'),$('originstatus'),$('mapRouteStatus'),wrap])if(e)o.observe(e);}
if(mobileQuery.addEventListener)mobileQuery.addEventListener('change',()=>{sync();scheduleLabels15()});
sync();setupHost();scheduleLabels15();
})();
