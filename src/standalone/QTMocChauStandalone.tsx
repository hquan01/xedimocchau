import {normalizeBookingPhone} from "../lib/deviceBookingHistory";
import {getGuestLookupToken} from "../lib/bookingApi";
import React, { useState, useEffect, useMemo, useRef, lazy, Suspense } from 'react';
import {planId,planBudgetAmount,nextPlanDay,savePlanPhoto,deletePlanPhoto} from '../lib/travelPlanLocal';
import {PLAN_ACTIVITY_TYPES,PLAN_BUDGET_GROUPS,vietnamDay,tripStatus,planDate,validActivity,sortPlanItems,movePlanDay,planProgress,planBudgetSummary} from '../lib/travelPlanSmart';
import {MAP_TRIP_STORAGE,mapSelectedIds,publicMapPlaces,appendPlanPlaces,tripBookingDraft,type PlanPlace,type PlanActivity} from '../lib/travelPlanIntegration';
const PlanLocalPhoto=lazy(()=>import('../components/PlanLocalPhoto'));
const GlobalTravelSearch = lazy(() => import('../components/GlobalTravelSearch'));
import {useSiteContent,type SiteContent} from '../lib/siteContent';
import {publicImage,validBannerTarget} from '../lib/publicMedia';
import {publicContact} from '../lib/siteAppearance';
import {bannerInSeason} from '../lib/appearanceTime';
import {BOOKING_DRAFT_KEY,sanitizeBookingDraft,isFutureTripTime,validTripDay,type BookingDraft} from '../lib/bookingDraft';
import {PUBLIC_NAV,publicNavGroup,standaloneTabFromLocation,standaloneTabUrl} from '../lib/standaloneNavigation';
import { auth } from '../firebase';
import { trackSitePageView } from '../lib/siteAnalytics';
import {tripChoice,suggestTrips} from '../lib/smartBusiness';
const ServiceTicket=lazy(()=>import('../components/ServiceOrderPanel').then(m=>({default:m.ServiceTicket})));
const ServiceRequestForm=lazy(()=>import('../components/ServiceOrderPanel').then(m=>({default:m.ServiceRequestForm})));
import {lookupServiceOrders,type ServiceInquiry} from '../lib/serviceRequests';
const NotificationCenter = lazy(() => import('../components/NotificationCenter'));
const CommunityReview = lazy(() => import('../components/CommunityReview'));
const GuideLibrary=lazy(()=>import('../components/GuideLibrary'));
import {MAGAZINE_PATH} from '../lib/magazineNavigation.js';
import {exploreBannerDestination,resolveExploreBannerTarget,type ExploreId} from '../lib/exploreCategories';
const ExplorePanel=lazy(()=>import('../components/ExplorePanel'));
import {EMPTY_EXPLORE_FILTERS,coordinates,parseFavorites,FAVORITE_KEY,mapLink} from '../lib/exploreDetails';
import {INITIAL_ECOSYSTEM,type ExploreItem} from '../data/ecosystem';
import {INITIAL_DESTINATIONS} from '../data/destinations';
import {useManagedContent} from '../lib/managedContent';
const CharterQuoteActions = lazy(() => import('../components/CharterQuoteActions'));
import {externalBannerUrl} from '../lib/publicMedia';
const TravelWeatherCard=lazy(()=>import('../components/TravelWeatherCard'));
import {TravelFooter,QuickContact} from '../components/TravelContact';
import type {ServiceKind} from '../lib/serviceRequests';
import type { EndpointSelection } from '../lib/surcharge';
import { onAuthStateChanged } from 'firebase/auth';
import { lookupTrustApi, type TrustRecord, fetchMyBookingsApi, fetchMemberWalletApi, fetchMemberCouponsApi, type MemberWalletView, fetchTripAvailability, createServerBooking, type TripAvailabilityResponse, type CreateBookingPayload, createSharedBookingApi, submitPaymentProofApi, lookupBookingsApi, createCharterQuoteRequest, confirmCharterQuoteApi } from '../lib/bookingApi';
import {
  Phone,
  MessageCircle,
  Clock,
  ShieldCheck,
  RefreshCw,
  LogOut,
  X,
  Sun,
  Edit3,
  Copy,
  Download,
  Trash2,
  CheckCircle2,
  Plus,
  Search,
  Calendar,
  MapPin,
  Sparkles,
  Grid,
  Share2,
  ChevronDown,
  ChevronUp,
  Star,
  Bus, Car, ChevronLeft, ChevronRight, Pause, Play,
  Compass,
  Utensils, Mountain, House, ShoppingBag,
  Ticket,
  User,
  Settings,
  Lock,
  Unlock,
  Check,
  Image as ImageIcon,
  AlertTriangle,
} from 'lucide-react';

// CMS-managed hero, independent of the booking form. Only the current and previous
// images are rendered; the next image is requested on transition, not on page load.
function PremiumHero({content,onTarget}:{content:SiteContent;onTarget:(target:string)=>void}){
 const slides=useMemo(()=>{
  const first={id:"main",imageUrl:content.heroImageUrl,title:content.heroTitle,target:content.heroTarget||"guide",visible:content.heroVisible!==false,advertising:content.heroAdvertising};
  return [first,...(content.heroSlides||[])].filter(b=>bannerInSeason(b)&&!!publicImage(b.imageUrl)&&validBannerTarget(b.target)).filter((b,i,list)=>list.findIndex(x=>x.id===b.id)===i);
 },[content]);
 const [index,setIndex]=useState(0),[failed,setFailed]=useState<string[]>([]),[paused,setPaused]=useState(false),[reduced,setReduced]=useState(false),[hidden,setHidden]=useState(false),[focused,setFocused]=useState(false);
 const [interacting,setInteracting]=useState(false),[rotationEpoch,setRotationEpoch]=useState(0);
 const gesture=useRef<{id:number;x:number;y:number;moved:boolean}|null>(null);
 const suppressClickUntil=useRef(0);
 const available=slides.filter(b=>!failed.includes(publicImage(b.imageUrl))),total=available.length,slide=available[index%Math.max(total,1)];
 const url=publicImage(slide?.imageUrl),slideId=slide?.id||"";
 const [shown,setShown]=useState<{id:string;url:string}|null>(null);
 // Keep the link bound to the image actually displayed, including while the next image loads.
 const displayed=shown&&available.find(b=>b.id===shown.id&&publicImage(b.imageUrl)===shown.url);
 const active=displayed||slide, currentImage=displayed?shown!.url:"";
 useEffect(()=>{setIndex(0);setFailed([])},[slides]);
 useEffect(()=>{const q=matchMedia("(prefers-reduced-motion: reduce)");const update=()=>setReduced(q.matches);update();q.addEventListener?.("change",update);return()=>q.removeEventListener?.("change",update)},[]);
 useEffect(()=>{const update=()=>setHidden(document.hidden);update();document.addEventListener("visibilitychange",update);return()=>document.removeEventListener("visibilitychange",update)},[]);
 useEffect(()=>{if(!url){setShown(null);return}if(shown?.id===slideId&&shown.url===url)return;if(currentImage===url){setShown({id:slideId,url});return}let live=true;const im=new Image();im.onload=()=>{if(live){setShown({id:slideId,url})}};im.onerror=()=>{if(live)setFailed(v=>[...v,url])};im.src=url;return()=>{live=false;im.onload=null;im.onerror=null}},[url,slideId,shown,currentImage]);
 useEffect(()=>{if(total<2||paused||reduced||hidden||focused||interacting)return;const id=window.setInterval(()=>setIndex(v=>(v+1)%total),5500);return()=>window.clearInterval(id)},[total,paused,reduced,hidden,focused,interacting,rotationEpoch]);
 const move=(delta:number)=>{
  if(total<2)return;
  // Start from the visible image, not an image still loading.
  const visibleIndex=available.findIndex(b=>b.id===active?.id);
  setIndex(v=>((visibleIndex>=0?visibleIndex:v)+delta+total)%total);
  setRotationEpoch(v=>v+1);
 };
 const pointerDown=(e:React.PointerEvent<HTMLDivElement>)=>{
  if(total<2||!e.isPrimary||e.button!==0)return;
  suppressClickUntil.current=0;
  gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  setInteracting(true);
 };
 const pointerMove=(e:React.PointerEvent<HTMLDivElement>)=>{
  const g=gesture.current;if(!g||g.id!==e.pointerId)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(Math.abs(dx)>10||Math.abs(dy)>10)g.moved=true;
  // Touch already has implicit capture on its original target. Moving capture to the parent can cancel the gesture on mobile.
  if(e.pointerType==="mouse"&&Math.abs(dx)>10&&Math.abs(dx)>Math.abs(dy)*1.2&&!e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.setPointerCapture(e.pointerId);
 };
 const pointerEnd=(e:React.PointerEvent<HTMLDivElement>,cancel=false)=>{
  const g=gesture.current;if(!g||g.id!==e.pointerId)return;
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  if(g.moved||Math.abs(dx)>10||Math.abs(dy)>10||cancel)suppressClickUntil.current=Date.now()+700;
  if(!cancel&&Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy)*1.2)move(dx<0?1:-1);
  gesture.current=null;
  setInteracting(false);setRotationEpoch(v=>v+1);
  if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);
 };
 const activeTarget=active?resolveExploreBannerTarget(active.target,active.title):"";
 const external=externalBannerUrl(activeTarget);
 const href=external||(activeTarget.startsWith("article:")?"/?bai-viet="+encodeURIComponent(activeTarget.slice(8))+"#guide":"");
 const label=(active?.title||"Xem banner")+" – Xem chi tiết";
 const click=(e:React.MouseEvent<HTMLAnchorElement>)=>{if(external||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();onTarget(activeTarget)};
 const linkClass="absolute inset-0 z-10 w-full cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-300";
 const ad=active?.advertising?<span className="absolute top-2 left-2 rounded bg-emerald-950/80 px-2 py-1 text-[10px] text-white">Quảng cáo</span>:null;
 return <>
 <style>{'@keyframes qtHeroFade{from{opacity:.75}to{opacity:1}}@media(prefers-reduced-motion:reduce){.qt-hero-fade{animation:none!important}}'}</style>
 <div data-premium-banner className="relative isolate w-full min-w-0 overflow-hidden rounded-t-2xl sm:rounded-t-[24px] bg-[#075844] aspect-[2.12/1] sm:aspect-[2.35/1] lg:aspect-[2.8/1] max-h-[390px] select-none" style={{touchAction:"pan-y pinch-zoom"}} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={e=>pointerEnd(e)} onPointerCancel={e=>pointerEnd(e,true)} onLostPointerCapture={e=>{if(e.target===e.currentTarget)pointerEnd(e,true)}} onPointerLeave={e=>{if(e.pointerType==="mouse"&&!e.currentTarget.hasPointerCapture(e.pointerId))pointerEnd(e,true)}} onDragStart={e=>e.preventDefault()} onClickCapture={e=>{if(e.detail!==0&&Date.now()<suppressClickUntil.current){e.preventDefault();e.stopPropagation()}}} onKeyDown={e=>{if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();move(e.key==="ArrowRight"?1:-1)}}} onFocus={e=>{if(e.target.matches(":focus-visible"))setFocused(true)}} onBlur={()=>setFocused(false)}>
  {(currentImage||url)&&<img draggable={false} key={currentImage||url} src={currentImage||url} alt={active?.title||""} fetchPriority="high" decoding="async" className="pointer-events-none qt-hero-fade absolute inset-0 h-full w-full object-contain object-center" style={{animation:currentImage&&!reduced?"qtHeroFade 250ms ease both":undefined}} onError={e=>{e.currentTarget.hidden=true}}/>}
  {active&&(href?<a draggable={false} data-banner-link data-banner-target={activeTarget} aria-label={label} href={href} target={external?"_blank":undefined} rel={external?"noopener noreferrer":undefined} onClick={click} className={linkClass}>{ad}</a>:<button data-banner-link data-banner-target={activeTarget} type="button" aria-label={label} onClick={()=>onTarget(activeTarget)} className={linkClass}>{ad}</button>)}
 </div>
 <div data-slogan-strip className="relative flex items-center justify-center gap-1 px-2 sm:px-5 pt-1.5 pb-5 sm:pt-2 sm:pb-8 text-white bg-[#075844] rounded-b-2xl sm:rounded-b-[24px]" onFocus={e=>{if(e.target.matches(":focus-visible"))setFocused(true)}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocused(false)}}>
 <h2 className="min-w-0 flex-1 text-center sm:text-left leading-tight text-[11px] sm:text-[15px]"><span className="font-bold">Đặt QT Limousine</span><span className="font-bold italic" style={{fontFamily:"Georgia, 'Times New Roman', serif"}}>{" · "}An tâm lên xe, <em className="text-amber-300">thảnh thơi khám phá!</em></span></h2>
 {total>1&&!reduced&&<button data-banner-controls type="button" aria-label={paused?"Phát banner":"Tạm dừng banner"} aria-pressed={paused} onClick={()=>setPaused(v=>!v)} className="shrink-0 grid place-items-center w-8 h-8 sm:w-10 sm:h-10 rounded-full text-white/85 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300">{paused?<Play size={13}/>:<Pause size={13}/>}</button>}
 </div>
 </>;
}

const BRAND = {
  name: 'Mộc Châu Travel – QT Limousine',
  shortName: 'QT Limousine',
  domain: 'xedimocchau.com',
  zaloPhone: '0971050324',
  zaloLink: 'https://zalo.me/0971050324',
  bankCode: 'MB',
  bankName: 'MB Bank',
  accountNumber: '567866663456',
  accountHolder: 'TRAN HONG QUAN',
  adminPhone: '0971050324',
};

const STORAGE_KEY = 'qt_moc_chau_demo_v3';

const TICKET_STATUSES = {
  PENDING_PAYMENT: 'Chưa thanh toán • Chưa xác nhận',
  PENDING_ADMIN: 'Đã gửi bill • Chờ Admin xác nhận',
  PAYMENT_INVALID: 'Chuyển khoản cần Admin kiểm tra',
  CONFIRMED: 'Đã xác nhận • Sẵn sàng khởi hành',
  COMPLETED: 'Hoàn thành chuyến',
  CANCELLED: 'Đã hủy vé',
  NO_SHOW: 'Khách không đến',
};

const LIMO_HN_MC_TIMES = [
  '06:30', '07:00', '08:00', '09:00', '10:30',
  '12:30', '14:00', '15:00', '16:00', '17:30', '19:00',
];
const LIMO_MC_HN_TIMES = [
  '06:30', '07:30', '08:30', '09:30', '11:00', '12:30',
  '13:30', '14:30', '15:30', '16:30', '17:30', '19:00',
];
const SHARED_24H_TIMES = [
  '00:00', '01:00', '02:00', '03:00', '04:00', '05:00',
  '06:00', '07:00', '08:00', '09:00', '10:00', '11:00',
  '12:00', '13:00', '14:00', '15:00', '16:00', '17:00',
  '18:00', '19:00', '20:00', '21:00', '22:00', '23:00',
];

const HN_DISTRICTS = [
  'Thanh Xuân', 'Cầu Giấy', 'Đống Đa', 'Nam Từ Liêm', 'Bắc Từ Liêm',
  'Ba Đình', 'Hoàn Kiếm', 'Hai Bà Trưng', 'Hoàng Mai', 'Hà Đông', 'Tây Hồ', 'Long Biên',
];

const MC_SUGGESTIONS = [
  'Trung tâm thị trấn Mộc Châu',
  'Homestay Nhà Ta Mộc Châu',
  'Mộc Châu Hobbiton',
  "Mama's House Mộc Châu",
  'Thảo Nguyên Resort Mộc Châu',
  'Mường Thanh Holiday Mộc Châu',
  'Bơ House / The November / Fairy House',
];

const DEFAULT_PRICING = {
  limousine: { weekday: 280000, weekend: 300000, airport: 450000 },
  shared: { weekday: 320000, weekend: 350000, airport: 450000 },
};

const DEFAULT_HOLIDAYS = [
  { date: '2026-12-31', name: 'Nghỉ Tết Dương lịch' },
  { date: '2027-01-01', name: 'Tết Dương lịch 2027' },
  { date: '2027-02-06', name: 'Tết Nguyên Đán 2027' },
  { date: '2027-04-30', name: 'Nghỉ lễ 30/4' },
  { date: '2027-05-01', name: 'Nghỉ lễ 1/5' },
];

const INITIAL_BANNERS = [
  {
    id: 'bn1',
    badge: '23 CHUYẾN LIMOUSINE / NGÀY',
    title: 'QT Limousine VIP Hà Nội ⇄ Mộc Châu',
    subtitle: 'Ghế thương gia rộng rãi • Đón Ngõ 90 Nguyễn Tuân & Trung tâm Mộc Châu miễn phí • Từ 280.000đ',
    cta: 'Đặt Limousine ngay',
    action: 'limousine',
    bg: 'from-[#064E3B] via-emerald-900 to-teal-900',
  },
  {
    id: 'bn2',
    badge: 'XE GHÉP 24/24 • CÁCH 1H / CHUYẾN',
    title: 'Đón Tận Cửa Nội Thành Hà Nội 0đ Phụ Thu',
    subtitle: 'Chạy 24/24 từ 00:00 – 00:00 hôm sau • Sân bay Nội Bài trọn gói 450.000đ/khách',
    cta: 'Đặt Xe ghép 24/24',
    action: 'shared',
    bg: 'from-amber-900 via-stone-900 to-[#064E3B]',
  },
  {
    id: 'bn3',
    badge: 'TRAVEL PLAN • XUẤT STORY 9:16',
    title: 'Lên Lịch Trình Mộc Châu & Rủ Bạn Bè Cực Nhanh',
    subtitle: 'Đếm ngược ngày đi • Checklist hành lý & Outfit • Pose dáng có lưới 3×3 • Dự toán chi phí',
    cta: 'Mở Travel Plan',
    action: 'travel_plan',
    bg: 'from-rose-900 via-emerald-950 to-teal-900',
  },
];

const INITIAL_ARTICLES = [
  {
    id: 'art1',
    category: 'Mùa hoa Mộc Châu',
    title: 'Kinh nghiệm săn hoa cải trắng, hoa mận Nà Ka & săn mây Đỉnh Mu Náu',
    summary: 'Khung giờ nắng đẹp, lịch trình thuận đường đi Đồi chè Trái Tim – Bản Áng và lưu ý đèo QL6.',
    readTime: '4 phút đọc',
    cover: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80',
    content: 'Từ tháng 11 đến tháng 2 là mùa đẹp nhất ở cao nguyên Mộc Châu với sương sớm bảng lảng, đồi hoa cải trắng ở Bản Áng và mùa hoa mận trắng tinh khôi tại thung lũng Nà Ka, Đỉnh Mu Náu. Nên đi chuyến QT Limousine sáng 06:30 hoặc 07:00 từ Hà Nội để trưa tới nơi ăn Bê chao, Cá hồi Chiềng Đi rồi nhận phòng nghỉ ngơi.',
  },
  {
    id: 'art2',
    category: 'Ẩm thực bản địa',
    title: 'Top 5 đặc sản Mộc Châu nhất định phải thử: Bê chao, Cá hồi & Mẹt lợn bản',
    summary: 'Gợi ý món ngon chuẩn vị Tây Bắc và khung giá tham khảo minh bạch cho nhóm 2–6 người.',
    readTime: '3 phút đọc',
    cover: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1000&q=80',
    content: '1. Bê chao Mộc Châu giòn mềm chấm tương bần.\n2. Lẩu & Sashimi Cá hồi Chiềng Đi ăn kèm cải mèo tươi.\n3. Mẹt lợn bản nướng & Gà đồi nướng mắc khén chấm chẩm chéo.\n4. Sữa chua nếp cẩm & Sữa tươi nóng thảo nguyên.',
  },
  {
    id: 'art3',
    category: 'Kinh nghiệm đặt xe',
    title: 'Nên đi QT Limousine VIP hay Xe ghép 24/24? Cách đón tại Sân bay Nội Bài',
    summary: 'So sánh giá vé ngày thường/cuối tuần, đón tận nơi Hà Nội và mức cố định Nội Bài 450.000đ/khách.',
    readTime: '3 phút đọc',
    cover: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80',
    content: 'QT Limousine VIP chạy 23 chuyến/ngày, ghế rộng êm, giá 280k ngày thường / 300k cuối tuần & lễ tết. Xe ghép 24/24 chạy cách 1h/chuyến, đón tận nhà nội thành Hà Nội 0đ phụ thu. Đón/trả Sân bay Nội Bài đồng giá 450.000đ/khách cho cả hai dòng xe.',
  },
];

const INITIAL_REVIEWS = [
  { id: 'rv1', name: 'Nguyễn Minh Trang', route: 'QT Limousine • HN → Mộc Châu', rating: 5, text: 'Xe sạch, ghế êm, tài xế chạy đèo rất chắc tay. Cọc 50% minh bạch, trả tận cổng homestay trung tâm.' },
  { id: 'rv2', name: 'Lê Hoàng Nam', route: 'Xe ghép 24/24 • Sân bay Nội Bài', rating: 5, text: 'Bay tối xuống Nội Bài có ngay xe ghép 21h, giá trọn gói 450k/khách không phát sinh. Cực tiện!' },
  { id: 'rv3', name: 'Trần Thu Hà', route: 'Travel Plan + Limousine Khứ Hồi', rating: 5, text: 'Thích nhất mục Travel Plan, tạo lịch trình rồi xuất ảnh Story 9:16 gửi nhóm bạn chốt đi trong 5 phút.' },
];



const INITIAL_ZALO_GROUPS = [
  { id: 'zg1', name: 'Hội Review & Hỏi Đáp Du Lịch Mộc Châu Tự Túc', members: 'Cập nhật thời tiết, mùa hoa & ảnh thực tế hàng ngày', link: BRAND.zaloLink },
  { id: 'zg2', name: 'Cộng Đồng Ghép Xe & Săn Combo Mộc Châu (QT Limousine)', members: 'Hỗ trợ tìm chuyến xe nhanh 24/24 & chia sẻ kinh nghiệm bản địa', link: BRAND.zaloLink },
];

const INITIAL_TRUST_PARTNERS = [
  {
    id: 'tp1',
    code: 'QT-OFFICIAL-01',
    category: 'Nhà xe & Vé',
    name: 'Mộc Châu Travel – QT Limousine (xedimocchau.com)',
    phone: '0971050324',
    page: 'xedimocchau.com • Zalo 0971050324',
    bank: 'MB Bank • 567866663456 • TRAN HONG QUAN',
    note: 'Đơn vị vận hành chính chủ QT Limousine VIP (23 chuyến/ngày) & Xe ghép 24/24 Hà Nội ⇄ Mộc Châu.',
  },
];

// Food suggestions are names only; no unverified prices or stock photos.
const FOOD_IDEAS=["Bê chao","Cá hồi","Gà đồi","Rau cải mèo","Sữa chua và sữa tươi"];
function getTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function addDays(dateStr, days) {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatVND(n) {
  return `${Math.round(Number(n) || 0).toLocaleString('vi-VN')}đ`;
}

function formatDisplayDate(iso) {
  if (!iso || !iso.includes('-')) return iso || '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

// Use the exact static MB Bank QR asset already used by the production website.
// Amount and transfer content remain displayed separately for the customer to copy.
function getVietQrUrl(_amount, _info) {
  return '/assets/mb-bank-qr-static.png';
}

function randomCaptcha(prevA = -1, prevB = -1) {
  let a = Math.floor(Math.random() * 8) + 2;
  let b = Math.floor(Math.random() * 8) + 1;
  if (a === prevA && b === prevB) {
    a = (a % 8) + 2;
    b = (b % 7) + 2;
  }
  return { a, b };
}

function maskAddress(addr) {
  if (!addr) return '';
  if (addr.includes('Ngõ 90 Nguyễn Tuân') || addr.includes('Sân bay') || addr.includes('Trung tâm thị trấn')) return addr;
  const idx = addr.indexOf(',');
  return idx > 0 ? `[Ẩn số nhà bảo mật]${addr.slice(idx)}` : '[Nhập đúng Mã vé để xem địa chỉ chi tiết]';
}

function getMemberTier(trips = 0) {
  if (trips >= 20) return { name: 'Kim Cương', next: null, pct: 100 };
  if (trips >= 10) return { name: 'Vàng', next: 20, pct: Math.min(100, Math.round((trips / 20) * 100)) };
  if (trips >= 5) return { name: 'Bạc', next: 10, pct: Math.min(100, Math.round((trips / 10) * 100)) };
  return { name: 'Đồng', next: 5, pct: Math.min(100, Math.round((trips / 5) * 100)) };
}

function weatherDesc(code) {
  if (code === 0) return 'Trời quang, nắng đẹp';
  if (code <= 3) return 'Ít mây, mát mẻ';
  if (code <= 48) return 'Có sương mù nhẹ';
  if (code <= 67) return 'Có mưa rào nhẹ';
  if (code <= 82) return 'Mưa rào rải rác';
  return 'Có mây, thời tiết cao nguyên';
}

function drawRoundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function downloadTicketPNG(ticket) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.fillStyle = '#FAFAF7';
  ctx.fillRect(0, 0, 1080, 1320);
  const g = ctx.createLinearGradient(0, 0, 1080, 260);
  g.addColorStop(0, '#064E3B');
  g.addColorStop(1, '#0F766E');
  ctx.fillStyle = g;
  drawRoundRect(ctx, 48, 48, 984, 220, 34);
  ctx.fill();
  ctx.fillStyle = '#A7F3D0';
  ctx.font = '700 24px sans-serif';
  ctx.fillText('VÉ ĐIỆN TỬ • XEDIMOCCHAU.COM', 90, 110);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 42px sans-serif';
  ctx.fillText(BRAND.name, 90, 170);
  ctx.fillStyle = '#ECFDF5';
  ctx.font = '600 24px sans-serif';
  ctx.fillText(`Hotline & Zalo: ${BRAND.zaloPhone} • 23 chuyến Limousine & Xe ghép 24/24`, 90, 222);

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E7E5E4';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 48, 300, 984, 880, 34);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#064E3B';
  ctx.font = '900 40px sans-serif';
  ctx.fillText(ticket.ticketCode, 90, 375);

  ctx.fillStyle = '#FEF3C7';
  drawRoundRect(ctx, 560, 332, 430, 56, 28);
  ctx.fill();
  ctx.fillStyle = '#92400E';
  ctx.font = '800 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(ticket.status, 775, 368);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#57534E';
  ctx.font = '700 24px sans-serif';
  ctx.fillText(`${ticket.serviceType === 'shared' ? 'Xe ghép 24/24' : ticket.serviceType === 'charter' ? 'Bao xe riêng' : 'QT Limousine VIP'} • ${ticket.legType}`, 90, 422);
  ctx.fillStyle = '#1C1917';
  ctx.font = '900 36px sans-serif';
  ctx.fillText(ticket.routeLabel, 90, 482);
  ctx.fillStyle = '#064E3B';
  ctx.font = '800 30px sans-serif';
  const vehicleOrSeats = ticket.serviceType === 'charter' ? (ticket.charterVehicle || 'Xe riêng') : `${ticket.seats} ghế`;
  ctx.fillText(`${ticket.time} • Ngày ${formatDisplayDate(ticket.date)} • ${vehicleOrSeats}`, 90, 532);

  ctx.fillStyle = '#44403C';
  ctx.font = '700 26px sans-serif';
  ctx.fillText(`Hành khách: ${ticket.passengerName} • SĐT: ${ticket.passengerPhone}`, 90, 600);
  ctx.fillStyle = '#1C1917';
  ctx.font = '600 24px sans-serif';
  ctx.fillText(`Đón: ${ticket.pickupLabel.slice(0, 62)}`, 90, 656);
  ctx.fillText(`Trả: ${ticket.dropoffLabel.slice(0, 62)}`, 90, 704);

  const paid = Math.max(0, Number(ticket.depositPaid || 0));
  const depositRecorded = paid > 0 || ticket.status === TICKET_STATUSES.CONFIRMED || ticket.status === TICKET_STATUSES.COMPLETED;
  const dep = depositRecorded ? paid : Math.max(0, Number(ticket.depositRequired || Math.round((ticket.finalTotal || 0) * 0.5)));
  const rem = Math.max(0, (ticket.finalTotal || 0) - dep);
  ctx.fillStyle = '#ECFDF5';
  drawRoundRect(ctx, 90, 756, 900, 220, 24);
  ctx.fill();

  ctx.fillStyle = '#1C1917';
  ctx.font = '700 28px sans-serif';
  ctx.fillText('Tổng tiền vé:', 126, 816);
  ctx.textAlign = 'right';
  ctx.font = '900 32px sans-serif';
  ctx.fillText(formatVND(ticket.finalTotal), 954, 816);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#064E3B';
  ctx.font = '800 28px sans-serif';
  ctx.fillText(depositRecorded ? 'Tiền cọc đã ghi nhận:' : 'Tiền cọc cần thanh toán (50%):', 126, 878);
  ctx.textAlign = 'right';
  ctx.font = '900 34px sans-serif';
  ctx.fillText(formatVND(dep), 954, 878);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#92400E';
  ctx.font = '800 28px sans-serif';
  ctx.fillText('Còn lại thanh toán (Tổng - Cọc):', 126, 940);
  ctx.textAlign = 'right';
  ctx.font = '900 34px sans-serif';
  ctx.fillText(formatVND(rem), 954, 940);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#57534E';
  ctx.font = '600 22px sans-serif';
  ctx.fillText('• Quý khách vui lòng có mặt trước giờ xe chạy 30 phút.', 90, 1050);
  ctx.fillText(`• STK cọc duy nhất: ${BRAND.bankName} ${BRAND.accountNumber} (${BRAND.accountHolder})`, 90, 1086);

  ctx.fillStyle = '#064E3B';
  ctx.font = 'italic 900 32px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('QT Limousine • xedimocchau.com', 540, 1255);

  const a = document.createElement('a');
  a.download = `Ve-${ticket.ticketCode}-QTLimousine.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}

function downloadStory916PNG(plan, daysLeftLabel) {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, 1080, 1920);
  bg.addColorStop(0, '#ECFDF5');
  bg.addColorStop(0.5, '#FFFBEB');
  bg.addColorStop(1, '#FFF1F2');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1080, 1920);

  const hg = ctx.createLinearGradient(60, 70, 1020, 380);
  hg.addColorStop(0, '#064E3B');
  hg.addColorStop(1, '#0F766E');
  ctx.fillStyle = hg;
  drawRoundRect(ctx, 60, 70, 960, 300, 44);
  ctx.fill();

  ctx.fillStyle = '#A7F3D0';
  ctx.font = '800 26px sans-serif';
  ctx.fillText('TRAVEL PLAN MỘC CHÂU • XEDIMOCCHAU.COM', 106, 138);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px sans-serif';
  ctx.fillText((plan.tripTitle || 'Lịch Trình Mộc Châu').slice(0, 32), 106, 214);
  ctx.fillStyle = '#FEF3C7';
  ctx.font = '800 28px sans-serif';
  ctx.fillText(`Khởi hành: ${formatDisplayDate(plan.startDate)} • ${plan.peopleCount} người • ${daysLeftLabel}`, 106, 306);

  let y = 410;
  (plan.days || []).slice(0, 3).forEach((d) => {
    const items = (d.items || []).slice(0, 5);
    const h = 98 + items.length * 62 + 24;
    if (y + h > 1580) return;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.strokeStyle = '#E7E5E4';
    ctx.lineWidth = 2;
    drawRoundRect(ctx, 60, y, 960, h, 34);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#064E3B';
    ctx.font = '900 30px sans-serif';
    ctx.fillText((d.title || `Ngày ${d.day}`).slice(0, 46), 100, y + 60);

    items.forEach((it, idx) => {
      const iy = y + 116 + idx * 60;
      ctx.fillStyle = '#D1FAE5';
      drawRoundRect(ctx, 100, iy - 28, 110, 40, 12);
      ctx.fill();
      ctx.fillStyle = '#064E3B';
      ctx.font = '900 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(it.time, 155, iy);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1C1917';
      ctx.font = '700 24px sans-serif';
      ctx.fillText(it.title.slice(0, 44), 230, iy);
    });
    y += h + 26;
  });

  const totalB = (plan.budget || []).reduce((s, b) => s + (Number(b.amount) || 0), 0);
  const perP = Math.round(totalB / Math.max(1, Number(plan.peopleCount) || 1));

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#A7F3D0';
  ctx.lineWidth = 3;
  drawRoundRect(ctx, 60, 1600, 960, 146, 34);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#57534E';
  ctx.font = '700 24px sans-serif';
  ctx.fillText('DỰ TOÁN CHI PHÍ NHÓM', 106, 1654);
  ctx.fillStyle = '#064E3B';
  ctx.font = '900 40px sans-serif';
  ctx.fillText(formatVND(totalB), 106, 1708);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#57534E';
  ctx.font = '700 24px sans-serif';
  ctx.fillText('BÌNH QUÂN / NGƯỜI', 974, 1654);
  ctx.fillStyle = '#B45309';
  ctx.font = '900 40px sans-serif';
  ctx.fillText(formatVND(perP), 974, 1708);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#064E3B';
  ctx.font = 'italic 900 44px Georgia, serif';
  ctx.fillText('QT Limousine', 540, 1824);
  ctx.fillStyle = '#44403C';
  ctx.font = '700 24px sans-serif';
  ctx.fillText(`Đặt xe Hà Nội ⇄ Mộc Châu tại xedimocchau.com • Zalo ${BRAND.zaloPhone}`, 540, 1872);

  const a = document.createElement('a');
  a.download = 'Travel-Plan-Moc-Chau-9x16-QTLimousine.png';
  a.href = canvas.toDataURL('image/png');
  a.click();
}

export default function QTMocChauDemo({role = 'guest', ownerLoginHint = false, onLogout = async () => {}, renderPortal = (_tab: string, _navigate: (tab: string) => void) => null as React.ReactNode} = {}) {
  const {content:appearance}=useSiteContent();
  const customerContact=publicContact(appearance);
  const [logoFailed,setLogoFailed]=useState(false);
  useEffect(()=>setLogoFailed(false),[appearance.logoUrl]);
  const TODAY = useMemo(() => getTodayStr(), []);
  const saved = useMemo(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  // Navigation & Auth
  const tabFromPath = () => standaloneTabFromLocation(window.location.pathname,window.location.hash,window.location.search);
  const [secureLinkToken,setSecureLinkToken]=useState(()=>new URLSearchParams(window.location.hash.slice(1)).get("ve")||"");
  const [activeTab, setActiveTab] = useState(()=>secureLinkToken?"account":tabFromPath());
  const [globalSearchOpen,setGlobalSearchOpen]=useState(false);
  const [guideArticleId,setGuideArticleId]=useState<string|null>(()=>new URLSearchParams(window.location.search).get('bai-viet'));
  const clearGuideArticle=()=>{setGuideArticleId(null);const u=new URL(window.location.href);if(u.searchParams.has('bai-viet')){u.searchParams.delete('bai-viet');window.history.replaceState({},'',u.pathname+u.search+u.hash)}};
  useEffect(() => { if((role === 'admin' || ownerLoginHint) && activeTab === 'member') {setActiveTab('admin');window.history.replaceState({},'', '/admin');} }, [role,ownerLoginHint,activeTab]);
  useEffect(() => { const sync = () => {setActiveTab(tabFromPath());setGuideArticleId(new URLSearchParams(window.location.search).get('bai-viet'));setServiceCat(readExploreCategory());setExploreQuery('');setExploreFilters({...EMPTY_EXPLORE_FILTERS})}; window.addEventListener('popstate',sync); return () => window.removeEventListener('popstate',sync); }, []);
  useEffect(() => {
    if (activeTab === 'admin' || activeTab === 'member' || role === 'admin') return;
    const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
    if (/^\/(admin|member)(\/|$)/.test(pathname)) return;
    const tabPaths: Record<string, string> = {
      home: '/', account: '/tai-khoan', booking: '/dat-ve', travel_plan: '/travel-plan',
      trust_check: '/check-uy-tin', explore: '/kham-pha', map: '/ban-do-du-lich',
      review: '/review', guide: '/cam-nang'
    };
    let pagePath = pathname;
    if (pathname === '/' || pathname === '/cam-nang') {
      pagePath = activeTab === 'guide' && guideArticleId
        ? '/cam-nang/' + guideArticleId
        : tabPaths[activeTab] || pathname;
    }
    trackSitePageView(pagePath);
  }, [activeTab, guideArticleId, role]);

  const [exploreSubTab, setExploreSubTab] = useState(()=>tabFromPath()==='travel_plan'?'plan':tabFromPath()==='trust_check'?'trust':'services'); // services | plan | trust
  const readExploreCategory=():ExploreId|'all'|'featured'|'other'=>{const c=new URLSearchParams(window.location.search).get('explore');return ['food','play','stay','transport','combo','shopping'].includes(c||'')?c as ExploreId:'all'};
  const [serviceCat, setServiceCat] = useState(readExploreCategory);
  const selectExploreCategory=(c:ExploreId|'all'|'featured'|'other')=>{
    setServiceCat(c);
    const url=c==='all'?'/#explore':'/?explore='+encodeURIComponent(c)+'#explore';
    if(window.location.pathname+window.location.search+window.location.hash!==url)window.history.pushState({},'',url);
  };
  const [exploreQuery,setExploreQuery]=useState('');
  const [exploreFilters,setExploreFilters]=useState({...EMPTY_EXPLORE_FILTERS});
  const [exploreFavorites,setExploreFavorites]=useState<string[]>(()=>{try{return parseFavorites(localStorage.getItem(FAVORITE_KEY))}catch{return []}});
  const [favoriteError,setFavoriteError]=useState('');
  const toggleFavorite=(key:string)=>{const next=exploreFavorites.includes(key)?exploreFavorites.filter(x=>x!==key):[...exploreFavorites,key].slice(-500);setExploreFavorites(next);try{localStorage.setItem(FAVORITE_KEY,JSON.stringify(next));setFavoriteError('')}catch{setFavoriteError('Không lưu được yêu thích trên thiết bị.')}};
  const [serviceRequest,setServiceRequest]=useState<{name:string;kind:ServiceKind}|null>(null);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [adminSection, setAdminSection] = useState('overview');
  const [currentMemberPhone, setCurrentMemberPhone] = useState(null);
  const [memberSubTab, setMemberSubTab] = useState('tickets');
  const [toast, setToast] = useState(null);

  // Persisted core data
  const [pricing, setPricing] = useState(saved?.pricing || DEFAULT_PRICING);
  const [holidays, setHolidays] = useState(saved?.holidays || DEFAULT_HOLIDAYS);
  const [tripOverrides, setTripOverrides] = useState(saved?.tripOverrides || {});
  const [offlineLocks, setOfflineLocks] = useState(saved?.offlineLocks || {});
  // Never seed a live booking system with a fictional demo ticket.
  const [liveTrips, setLiveTrips] = useState<Record<string, TripAvailabilityResponse>>({});
  const [tripLoadError, setTripLoadError] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');
  useEffect(()=>{if(bookingError&&activeTab==='booking'){const el=document.getElementById('booking-error');el?.focus({preventScroll:true});el?.scrollIntoView({block:'center',behavior:'smooth'});}},[bookingError,activeTab]);
  const [tripRefresh, setTripRefresh] = useState(0);
  const [tickets, setTickets] = useState(() => Array.isArray(saved?.tickets) ? saved.tickets.filter(t => t.serverBookingId && t.ticketCode && t.passengerPhone).map(t => ({...t, status: t.status, history: t.history || []})) : []);
  const [hiddenHistory,setHiddenHistory]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem('qt-hidden-ticket-history')||'[]')}catch{return []}});
  const [showHiddenHistory,setShowHiddenHistory]=useState(false);
  const isClosedTicket=t=>[TICKET_STATUSES.COMPLETED,TICKET_STATUSES.CANCELLED,TICKET_STATUSES.NO_SHOW].includes(t.status);
  const hideHistory=t=>{if(!isClosedTicket(t)||!window.confirm('Ẩn vé khỏi lịch sử trên thiết bị này? Dữ liệu nhà xe vẫn giữ nguyên.'))return;setHiddenHistory(p=>{const n=[...new Set([...p,t.id])];try{localStorage.setItem('qt-hidden-ticket-history',JSON.stringify(n))}catch{}return n})};
  const restoreHistory=t=>setHiddenHistory(p=>{const n=p.filter(id=>id!==t.id);try{localStorage.setItem('qt-hidden-ticket-history',JSON.stringify(n))}catch{}return n});
  const [customers, setCustomers] = useState([]);
  const [promos, setPromos] = useState([]);
  const {items:ecosystem,error:exploreError}=useManagedContent<ExploreItem>('explore',INITIAL_ECOSYSTEM,false,activeTab==='explore');
  const {items:managedDestinations}=useManagedContent('destinations',INITIAL_DESTINATIONS,false,activeTab==='explore');
  const [trustPartners, setTrustPartners] = useState(saved?.trustPartners || INITIAL_TRUST_PARTNERS);
  const [zaloGroups] = useState(INITIAL_ZALO_GROUPS);
  const [readingArticle, setReadingArticle] = useState(null);

  // Travel Plan state (persisted)
  const [plan, setPlan] = useState(
    saved?.plan || {
      tripTitle: 'Lịch trình Mộc Châu của tôi',
      startDate: TODAY,
      peopleCount: 1,
      mode: 'self',
      days: [{day:1,title:'Ngày 1',items:[]},{day:2,title:'Ngày 2',items:[]}],
      spots: [],
      contentIdeas: [],
      checklist: [],
      outfits: [],
      budget: [],
    }
  );
  const [planTab, setPlanTab] = useState('today'); // today | schedule | content | prep
  const [planScheduleSub, setPlanScheduleSub] = useState('days');
  const [planPrepSub, setPlanPrepSub] = useState('checklist');
  const [editingPlanItem, setEditingPlanItem] = useState(null);
  const [newPlanItem, setNewPlanItem] = useState({ day: 1, time: '09:00', endTime:'', title: '', note: '', category:'Khác', cost:'' });
  const [planToday,setPlanToday]=useState(()=>vietnamDay());
  useEffect(()=>{const refresh=()=>setPlanToday(vietnamDay());const timer=window.setInterval(refresh,60000);window.addEventListener('focus',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh)}},[]);
  const [newStay,setNewStay]=useState({name:'',address:'',reference:''});
  const [newCheckText, setNewCheckText] = useState('');
  const [newSpot,setNewSpot]=useState({name:'',area:''});
  const [newContent,setNewContent]=useState({title:'',spot:'',type:'pose'});
  const [newPhoto,setNewPhoto]=useState<File|null>(null);
  const [photoBusy,setPhotoBusy]=useState(false);
  const [newOutfit,setNewOutfit]=useState({day:'Ngày 1',desc:''});
  const [planSaveError,setPlanSaveError]=useState(false);
  const [mapImportBusy,setMapImportBusy]=useState(false);
  const [mapImportNotice,setMapImportNotice]=useState('');
  const saveCatalogPlaces=(places:PlanPlace[])=>{const incoming=places.map(p=>({...p,id:planId(),best:'Tự kiểm tra trước khi đi',cost:'Chưa xác minh',chosen:true}));setPlan(p=>({...p,spots:appendPlanPlaces(p.spots||[],incoming)}));};
  const openSavedPlaces=()=>{setPlanTab('schedule');setPlanScheduleSub('spots');switchTab('travel_plan');};
  const importMapPlaces=async()=>{if(mapImportBusy)return;setMapImportBusy(true);setMapImportNotice('');try{const ids=mapSelectedIds(localStorage.getItem(MAP_TRIP_STORAGE));if(!ids.length){setMapImportNotice('Chưa chọn điểm trên bản đồ. Hãy thêm điểm vào lịch trình bản đồ trước.');return;}const r=await fetch('/api/map/places',{cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('Không tải được danh mục bản đồ.');const places=publicMapPlaces(await r.json(),ids);if(!places.length){setMapImportNotice('Không còn điểm công khai phù hợp trong danh sách đã chọn.');return;}saveCatalogPlaces(places);setMapImportNotice('Đã đối chiếu '+places.length+' điểm công khai. Các điểm trùng được bỏ qua.');}catch(e){setMapImportNotice(e instanceof Error?e.message:'Không nhập được điểm bản đồ.');}finally{setMapImportBusy(false)}};
  const addSpotToPlan=(name:string,area:string)=>{if(!name.trim())return;setPlan(p=>({...p,spots:[...p.spots,{id:planId(),name:name.trim(),area:area.trim(),best:'Tự kiểm tra trước khi đi',cost:'Chưa xác minh',chosen:true}]}));setNewSpot({name:'',area:''});};
  const addContentIdea=async()=>{if(photoBusy||!newContent.title.trim())return;setPhotoBusy(true);try{const photoId=newPhoto?await savePlanPhoto(newPhoto):undefined;setPlan(p=>({...p,contentIdeas:[...p.contentIdeas,{...newContent,title:newContent.title.trim(),id:planId(),photoId,done:false}]}));setNewContent({title:'',spot:'',type:'pose'});setNewPhoto(null);const el=document.getElementById('plan-photo-input') as HTMLInputElement|null;if(el)el.value='';}catch(e){showToast('error',e instanceof Error?e.message:'Không lưu được ảnh.');}finally{setPhotoBusy(false);}};

  const [newBudget, setNewBudget] = useState({ name: '', amount: '', actual:'', group:'Khác' });
  const [lightboxImg, setLightboxImg] = useState(null);
  const [showGrid3x3, setShowGrid3x3] = useState(true);

  // Booking form state
  const [serviceType, setServiceType] = useState<string>(() => { const s = new URLSearchParams(window.location.search).get('service'); return window.location.hash === '#booking' && (s === 'shared' || s === 'charter') ? s : 'limousine'; });
  const [isRoundTrip, setIsRoundTrip] = useState(false);
  const [outDirection, setOutDirection] = useState<string>(() => window.location.hash === '#booking' && new URLSearchParams(window.location.search).get('direction') === 'MC_HN' ? 'MC_HN' : 'HN_MC');
  const [outDate, setOutDate] = useState(()=>{const d=new URLSearchParams(window.location.search).get("date");return window.location.hash==="#booking"&&validTripDay(d)&&d>=TODAY?d:TODAY});
  const [outTime, setOutTime] = useState('09:00');
  const [outTimeBand, setOutTimeBand] = useState('ALL');
  const [outSeats, setOutSeats] = useState(1);
  const [outHnMode, setOutHnMode] = useState('FIXED');
  const [outHnDistrict, setOutHnDistrict] = useState('Thanh Xuân');
  const [outHnAddress, setOutHnAddress] = useState('');
  const [outHnKm, setOutHnKm] = useState('4');
  const [outHnUnknownKm, setOutHnUnknownKm] = useState(false);
  const [outProvince, setOutProvince] = useState('');
  const [outMcMode, setOutMcMode] = useState('MC_CENTER');
  const [outMcAddress, setOutMcAddress] = useState('Trung tâm thị trấn Mộc Châu');

  const [retDate, setRetDate] = useState(addDays(TODAY, 1));
  const [retTime, setRetTime] = useState('14:30');
  const [retTimeBand, setRetTimeBand] = useState('ALL');
  const [retSeats, setRetSeats] = useState(1);
  const [retHnMode, setRetHnMode] = useState('FIXED');
  const [retHnDistrict, setRetHnDistrict] = useState('Thanh Xuân');
  const [retHnAddress, setRetHnAddress] = useState('');
  const [retProvince, setRetProvince] = useState('');
  const [retMcMode, setRetMcMode] = useState('MC_CENTER');
  const [retMcAddress, setRetMcAddress] = useState('Trung tâm thị trấn Mộc Châu');

  const [charterVehicle, setCharterVehicle] = useState('Xe 7 chỗ riêng');
  const [charterPickup, setCharterPickup] = useState('');
  const [charterDropoff, setCharterDropoff] = useState('');

  const [savedItinerary,setSavedItinerary]=useState<BookingDraft|null>(()=>{try{return sanitizeBookingDraft(JSON.parse(sessionStorage.getItem(BOOKING_DRAFT_KEY)||"null"),getTodayStr())}catch{return null}});
  const [draftNotice,setDraftNotice]=useState("");
  const clearItinerary=()=>{try{sessionStorage.removeItem(BOOKING_DRAFT_KEY)}catch{}setSavedItinerary(null);setDraftNotice("");};
  const saveItinerary=()=>{
   const draft=sanitizeBookingDraft({version:1,savedAt:Date.now(),service:serviceType,direction:outDirection,outDate,outSeats,roundTrip:isRoundTrip,retDate,retSeats},getTodayStr());
   if(!draft){setDraftNotice("Chọn ngày đi hợp lệ trước khi lưu.");return;}
   try{sessionStorage.setItem(BOOKING_DRAFT_KEY,JSON.stringify(draft));setSavedItinerary(draft);setDraftNotice("Đã lưu lựa chọn hành trình trong phiên trình duyệt này; chưa giữ chỗ.")}catch{setDraftNotice("Trình duyệt không cho phép lưu lựa chọn.")}
  };
  const restoreItinerary=()=>{
   const draft=sanitizeBookingDraft(savedItinerary,getTodayStr());
   if(!draft){clearItinerary();setDraftNotice("Lựa chọn đã hết hạn. Vui lòng chọn lại.");return;}
   resetTransientInputs(false);setServiceType(draft.service);setOutDirection(draft.direction);setOutDate(draft.outDate);setOutSeats(draft.outSeats);setIsRoundTrip(draft.roundTrip);setRetDate(draft.retDate);setRetSeats(draft.retSeats);
   setOutHnMode(draft.service==="shared"?"HN_DOOR":"FIXED");setRetHnMode("FIXED");setOutTime("");setRetTime("");setOutTimeBand("ALL");setRetTimeBand("ALL");setTripRefresh(n=>n+1);setBookingError("");setDraftNotice("Đã nạp hành trình. Chọn lại giờ, địa chỉ và kiểm tra giá thực tế trước khi đặt.");
  };
  const [passengerName, setPassengerName] = useState('');
  const [passengerPhone, setPassengerPhone] = useState('');
  const [passengerNote, setPassengerNote] = useState('');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [selectedVoucher, setSelectedVoucher] = useState('');
  const [memberWallet,setMemberWallet]=useState<MemberWalletView|null>(null);
  const [memberCoupons,setMemberCoupons]=useState([]);
  const [walletRefresh,setWalletRefresh]=useState(0);
  useEffect(()=>{let live=true;const unsub=onAuthStateChanged(auth,user=>{setMemberWallet(null);setMemberCoupons([]);setSelectedVoucher('');setAppliedPromo('');if(user&&activeTab==='booking')void Promise.all([fetchMemberWalletApi(),fetchMemberCouponsApi()]).then(([w,p])=>{if(live&&auth.currentUser?.uid===user.uid){setMemberWallet(w);setMemberCoupons(p.coupons||[])}}).catch(()=>{});});return()=>{live=false;unsub()}},[activeTab,walletRefresh]);
  const [captcha, setCaptcha] = useState(() => randomCaptcha());
  const [captchaInput, setCaptchaInput] = useState('');

  // Post-booking & QR Modal
  const [recentTicketCodes, setRecentTicketCodes] = useState([]);
  const [recentCharterRequestCode, setRecentCharterRequestCode] = useState('');
  const [paymentModalCodes, setPaymentModalCodes] = useState([]);
  const [paymentModalTickets, setPaymentModalTickets] = useState([]);
  const submitLock = React.useRef(false);
  const [copiedKey, setCopiedKey] = useState('');

  // Auth & Guest Lookup
  const [authMode, setAuthMode] = useState('login');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authPass, setAuthPass] = useState('');
  const [forgotVerify, setForgotVerify] = useState('');
  const [forgotNewPass, setForgotNewPass] = useState('');
  const [guestCodeLookup, setGuestCodeLookup] = useState('');
  const [guestPhoneLookup, setGuestPhoneLookup] = useState('');
  const [guestLookupTickets, setGuestLookupTickets] = useState([]);
  const [guestServiceOrders,setGuestServiceOrders]=useState<ServiceInquiry[]>([]);
  const [confirmationNotice,setConfirmationNotice]=useState<string|null>(null);
  const [guestLookupPreviews, setGuestLookupPreviews] = useState([]);
  const [guestLookupLoading, setGuestLookupLoading] = useState(false);
  const [guestLookupError, setGuestLookupError] = useState('');
  const [guestLookupAttempt, setGuestLookupAttempt] = useState(0);
  const [ticketRefresh,setTicketRefresh]=useState(0);
  const [ticketSyncError,setTicketSyncError]=useState('');
  const [ticketSyncAt,setTicketSyncAt]=useState('');
  const [ticketSyncBusy,setTicketSyncBusy]=useState(false);
  const ticketMutationEpoch=React.useRef(0);
  const [trustQuery, setTrustQuery] = useState('');
  const [trustResults,setTrustResults]=useState<TrustRecord[]|null>(null);
  const [trustBusy,setTrustBusy]=useState(false),[trustError,setTrustError]=useState('');
  const trustRequest=React.useRef(0);
  const resetTrust=()=>{trustRequest.current++;setTrustResults(null);setTrustError('');setTrustBusy(false)};
  const searchTrust=async()=>{const q=trustQuery.trim();if(!q||trustBusy)return;const seq=++trustRequest.current;setTrustBusy(true);setTrustError('');setTrustResults(null);try{const r=await lookupTrustApi(q);if(seq===trustRequest.current)setTrustResults(r.items)}catch(e){if(seq===trustRequest.current)setTrustError((e as Error).message)}finally{if(seq===trustRequest.current)setTrustBusy(false)}};
  useEffect(()=>{if(activeTab!=='trust_check'){resetTrust();setTrustQuery('')}},[activeTab]);

  // Admin quick forms
  const [adminDate, setAdminDate] = useState(TODAY);
  const [adminService, setAdminService] = useState('limousine');
  const [adminDir, setAdminDir] = useState('HN_MC');
  const [newHoliday, setNewHoliday] = useState({ date: '', name: '' });
  const [newPartner, setNewPartner] = useState({ name: '', category: 'Homestay & Khách sạn', phone: '', page: '', bank: '', note: '' });
  const [newPromoForm, setNewPromoForm] = useState({ code: '', title: '', type: 'fixed', value: '50000', minSeats: '2' });

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast((cur) => (cur?.text === text ? null : cur)), 3500);
  };

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ pricing, holidays, tripOverrides, offlineLocks, tickets: tickets.filter(t => t.serverBookingId).slice(0, 75), promos, trustPartners, plan })
      );setPlanSaveError(false);
    } catch {
      setPlanSaveError(true);
    }
  }, [pricing, holidays, tripOverrides, offlineLocks, tickets, customers, promos, trustPartners, plan]);

  const resetTransientInputs = (keepContact = false) => {
    if (!keepContact) {
      setPassengerName('');
      setPassengerPhone('');
    }
    setPassengerNote('');
    setPromoInput('');
    setAppliedPromo('');
    setSelectedVoucher('');
    setOutHnAddress('');
    setOutProvince('');
    setRetHnAddress('');
    setRetProvince('');
    setCharterPickup('');
    setCharterDropoff('');
    setCaptchaInput('');
    setCaptcha((c) => randomCaptcha(c.a, c.b));
    setAuthName('');
    setAuthPhone('');
    setAuthPass('');
    setForgotVerify('');
    setForgotNewPass('');
    setGuestCodeLookup('');
    setGuestPhoneLookup('');
  };

  const switchTab = (nextTab) => {
    if(nextTab!=="account")setSecureLinkToken("");
    if (nextTab !== activeTab) {
      resetTransientInputs(false);
      setRecentTicketCodes([]);
    }
    if(nextTab==="explore"){setServiceCat("all");setExploreQuery("");setExploreFilters({...EMPTY_EXPLORE_FILTERS});}
    setActiveTab(nextTab);
    setGuideArticleId(null);
    const url = standaloneTabUrl(nextTab);
    if (window.location.pathname + window.location.search + window.location.hash !== url) window.history.pushState({}, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectService = (svc) => {
    setServiceType(svc);
    if (svc !== 'limousine') setIsRoundTrip(false);
    if (svc === 'shared') setOutSeats(n => Math.min(n, 6));
    setBookingError('');
    setOutHnMode(svc === 'shared' ? 'HN_DOOR' : 'FIXED');
    setRetHnMode(svc === 'shared' ? 'HN_DOOR' : 'FIXED');
    setOutTime(svc === 'shared' ? '09:00' : '09:00');
    setCaptcha((c) => randomCaptcha(c.a, c.b));
    setCaptchaInput('');
  };

  const openBannerTarget=(target:string)=>{
    if(target.startsWith('article:')){const id=target.slice(8);switchTab('guide');setGuideArticleId(id);window.history.replaceState({},'', '/?bai-viet='+encodeURIComponent(id)+'#guide');return;}
    const link=externalBannerUrl(target);if(link){window.open(link,'_blank','noopener,noreferrer');return;}
    if(['guide','map','review','booking','account'].includes(target)){switchTab(target);return;}
    if(['limousine','shared','charter'].includes(target)){handleSelectService(target);switchTab('booking');return;}
    if(target==='community'){switchTab('review');return;}
    if(target==='moc_chau_today'){switchTab('home');window.requestAnimationFrame(()=>document.getElementById('home-weather')?.scrollIntoView({behavior:'smooth',block:'start'}));return;}
    if(target==='travel_plan'||target==='ai'||target==='trip'){switchTab('travel_plan');return;}
    if(target==='trust_check'){switchTab('trust_check');return;}
    if(target==='hot'){switchTab('guide');return;}
    const category=exploreBannerDestination(target);switchTab('explore');setServiceCat(category||'all');setExploreQuery('');setExploreFilters({...EMPTY_EXPLORE_FILTERS});setExploreSubTab('services');if(category&&category!=='all')window.history.replaceState({},'', '/?explore='+category+'#explore');
  };

  const activeCustomer = useMemo(
    () => customers.find((c) => c.phone === currentMemberPhone) || null,
    [customers, currentMemberPhone]
  );

  const getTripsFor = (dateStr, svc, dir) => {
    const snapshot = liveTrips[svc + ':' + dateStr + ':' + dir];
    return (snapshot?.trips || []).map(t => ({
      id: `${svc}-${dir}-${dateStr}-${t.departureTime}`, time: t.departureTime,
      capacity: t.capacity, remaining: t.remainingSeats,
      locked: ['cancelled','departed','completed','full'].includes(t.tripStatus),
    }));
  };

  const checkPeakDate = (dateStr) => {
    const hol = holidays.find((h) => h.date === dateStr);
    if (hol) return { peak: true, label: hol.name };
    const day = new Date(`${dateStr}T00:00:00`).getDay();
    if (day === 0 || day === 6) return { peak: true, label: 'Cuối tuần' };
    return { peak: false, label: 'Ngày thường' };
  };

  const calcLegPrice = (svc, dateStr, seats, hnMode, kmStr, unknownKm, direction) => {
    if (svc === 'charter') return { base: 0, surcharge: 0, peakLabel: 'Báo giá riêng' };
    const p = pricing[svc] || DEFAULT_PRICING.limousine;
    const peakInfo = checkPeakDate(dateStr);
    if (hnMode === 'AIRPORT') {
      return { base: (p.airport || 450000) * seats, surcharge: 0, peakLabel: 'Trọn gói Nội Bài' };
    }
    const snapshot = liveTrips[svc + ':' + dateStr + ':' + direction];
    const unit = snapshot?.unitFare ?? (peakInfo.peak ? p.weekend : p.weekday);
    const base = unit * seats;
    let surcharge = 0;
    if (svc === 'limousine' && hnMode === 'HN_DOOR' && !unknownKm) {
      const km = Math.max(0, Number(kmStr) || 0);
      surcharge = 50000 * seats + (km > 5 ? (km - 5) * 10000 : 0);
    }
    return { base, surcharge, peakLabel: peakInfo.label };
  };

  const outCalc = calcLegPrice(serviceType, outDate, outSeats, outHnMode, outHnKm, outHnUnknownKm, outDirection);
  const retDirectionAuto = outDirection === 'HN_MC' ? 'MC_HN' : 'HN_MC';
  const retCalc = isRoundTrip
    ? calcLegPrice(serviceType, retDate, retSeats, retHnMode, '4', true, retDirectionAuto)
    : { base: 0, surcharge: 0, peakLabel: '' };

  const grossTotal = outCalc.base + outCalc.surcharge + retCalc.base + retCalc.surcharge;
  const totalSeatsAll = outSeats + (isRoundTrip ? retSeats : 0);
  const activePromoObj=memberCoupons.find(p=>p.code.toUpperCase()===appliedPromo.toUpperCase());
  const promoCut=activePromoObj?Math.round(grossTotal*activePromoObj.discountPercentage/100):0;
  const voucherObj = memberWallet?.vouchers.find(v=>v.status==='available'&&v.code===selectedVoucher);
  const voucherCut = voucherObj?.value||0;
  const finalTotal = Math.max(0, grossTotal - promoCut - voucherCut);
  const deposit50 = Math.round(finalTotal * 0.5);
  const remaining50 = Math.max(0, finalTotal - deposit50);

  const outTrips = useMemo(() => getTripsFor(outDate, serviceType === 'charter' ? 'limousine' : serviceType, outDirection), [outDate, serviceType, outDirection, liveTrips]);
  const retTrips = useMemo(() => getTripsFor(retDate, serviceType === 'charter' ? 'limousine' : serviceType, retDirectionAuto), [retDate, serviceType, retDirectionAuto, liveTrips]);
  useEffect(() => {
    if (activeTab !== 'booking' || serviceType === 'charter') return;
    let alive = true, busy = false, lastStarted=0;
    const refresh = async () => {
      if (!alive || busy || document.visibilityState === "hidden" || Date.now()-lastStarted<3000) return;
      busy = true;lastStarted=Date.now();
      try {
      const legs = [[outDate, outDirection], ...(isRoundTrip ? [[retDate, retDirectionAuto]] : [])];
      const results = await Promise.allSettled(legs.map(async ([date, dir]) => [serviceType + ':' + date + ':' + dir, await fetchTripAvailability(date, dir, serviceType)] as const));
      if (!alive) return;
      const failed = results.find(item => item.status === 'rejected');
      setTripLoadError(failed ? String(failed.reason?.message || 'Không tải được lịch xe. Vui lòng thử lại.') : '');
      setLiveTrips(prev => { const next:Record<string,TripAvailabilityResponse>={}; for (const item of results) if (item.status === 'fulfilled') { const [key,value]=item.value; next[key]=prev[key]&&JSON.stringify(prev[key])===JSON.stringify(value)?prev[key]:value; } const keys=Object.keys(next); return keys.length===Object.keys(prev).length&&keys.every(k=>next[k]===prev[k])?prev:next; });
      } finally {busy=false;}
    };
    void refresh(); const timer = window.setInterval(refresh, 20000);
    document.addEventListener("visibilitychange",refresh);
    window.addEventListener("focus",refresh);
    return () => {alive = false; window.clearInterval(timer);document.removeEventListener("visibilitychange",refresh);window.removeEventListener("focus",refresh);};
  }, [activeTab, serviceType, outDate, outDirection, isRoundTrip, retDate, retDirectionAuto, tripRefresh]);

  const nowObj = new Date();
  const tripNow=Date.now(),afterOutbound=Date.parse(outDate+'T'+outTime+':00+07:00');
  const outChoice=outTrips.find(t=>t.time===outTime),retChoice=retTrips.find(t=>t.time===retTime);
  const canOut=!!outChoice&&tripChoice(outChoice,outDate,outSeats,tripNow).available;
  const canRet=!isRoundTrip||!!retChoice&&Number.isFinite(afterOutbound)&&tripChoice(retChoice,retDate,retSeats,tripNow,afterOutbound).available;
  const altOut=suggestTrips(outTrips,outDate,outSeats,outTime,tripNow),altRet=suggestTrips(retTrips,retDate,retSeats,retTime,tripNow,Number.isFinite(afterOutbound)?afterOutbound:undefined);
  const isPastSlot = (d, t) => Date.parse(d + 'T' + t + ':00+07:00') <= Date.now();

  const filterBand = (t, band) => {
    if (band === 'ALL') return true;
    const h = Number(t.split(':')[0] || 0);
    if (band === 'NIGHT') return h <= 6;
    if (band === 'DAY') return h >= 7 && h <= 17;
    return h >= 18;
  };

  const copyOneTap = async (key, val, label) => {
    try {
      await navigator.clipboard.writeText(String(val));
    } catch {
      const ta = document.createElement('textarea');
      ta.value = String(val);
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    showToast('success', `Đã sao chép ${label}!`);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? '' : cur)), 2000);
  };

  const buildHnLabel = (mode, dist, addr, km, unknown, prov) => {
    if (mode === 'FIXED') return 'Ngõ 90 Nguyễn Tuân, Thanh Xuân, Hà Nội (Miễn phí)';
    if (mode === 'AIRPORT') return 'Sân bay Quốc tế Nội Bài (Trọn gói 450.000đ/khách)';
    if (mode === 'PROVINCE') return `Khách tỉnh khác: ${prov.trim() || 'Chưa ghi rõ'} (Admin báo phụ thu)`;
    const kmTxt = serviceType === 'shared' ? 'Đón/trả tận nơi nội thành 0đ' : unknown ? 'Chưa rõ km - Admin kiểm tra' : `~${km || 4}km từ Ngõ 90`;
    return `${addr.trim() || 'Địa chỉ nội thành'}, Q. ${dist}, Hà Nội (${kmTxt})`;
  };

  const makeHanoiEndpoint = (mode, district, address, province): EndpointSelection => {
    if (mode === 'FIXED') return { city: 'Hà Nội', mode: 'hanoi_fixed', address: 'Ngõ 90 Nguyễn Tuân, Thanh Xuân, Hà Nội' };
    if (mode === 'AIRPORT') return { city: 'Hà Nội', mode: 'noibai', address: 'Sân bay Quốc tế Nội Bài' };
    if (mode === 'PROVINCE') return { city: province.trim() || 'Tỉnh khác', mode: 'hanoi_door', address: province.trim() || 'Khách tỉnh khác - Admin xác minh điểm đón/trả' };
    return { city: 'Hà Nội', mode: 'hanoi_door', address: [address.trim(), district, 'Hà Nội'].filter(Boolean).join(', ') };
  };
  const makeMocChauEndpoint = (mode, address): EndpointSelection => ({
    city: 'Mộc Châu',
    mode: mode === 'MC_CENTER' ? 'moc_chau_center' : 'moc_chau_pin',
    address: address.trim() || 'Trung tâm thị trấn Mộc Châu',
  });

  const toServerTicket = (b) => ({
          id: b.id, serverBookingId: b.id, ticketCode: b.ticketCode || b.charterRequestCode || b.id,
          charterRequestCode: b.charterRequestCode, charterVehicle: b.charterVehicle ? String(b.charterVehicle).replace(/Limousine\s+VIP\s+11\s+chỗ/ig,'Limousine VIP 9–11 chỗ').replace(/Limousine\s+VIP\s+9\s*[-–]\s*11\s+chỗ/ig,'Limousine VIP 9–11 chỗ') : undefined, charterQuoteStatus: b.type === "private_charter" && b.ticketCode ? "accepted" : b.charterQuoteStatus, charterQuoteAmount: b.charterQuoteAmount, charterQuoteMessage: b.charterQuoteMessage, charterQuoteSentAt:b.charterQuoteSentAt,
          legType: b.legType === 'outbound' ? 'Chiều đi' : b.legType === 'return' ? 'Chiều về' : 'Một chiều',
          serviceType: b.type === 'shared_car' ? 'shared' : b.type === 'private_charter' ? 'charter' : 'limousine',
          tripId: `${b.type === 'shared_car' ? 'shared' : 'limousine'}-${String(b.routeSelection).startsWith('Mộc Châu') || b.routeSelection === 'MC_HN' ? 'MC_HN' : 'HN_MC'}-${b.travelDate}-${b.departureTime}`, direction: b.routeSelection,
          routeLabel: b.type === 'private_charter' ? 'Bao xe riêng · Theo lộ trình khách yêu cầu' : (b.routeSelection === 'MC_HN' || String(b.routeSelection).startsWith('Mộc Châu')) ? 'Mộc Châu → Hà Nội' : 'Hà Nội → Mộc Châu',
          date: b.travelDate, time: b.departureTime || '', seats: b.seatCount || 1,
          passengerName: b.passengerName, passengerPhone: b.passengerPhone,
          pickupLabel: b.pickupPoint, dropoffLabel: b.dropoffPoint,
          baseFareTotal: b.baseFareAmount || b.totalPrice, surchargeTotal: (b.pickupSurcharge || 0) + (b.dropoffSurcharge || 0),
          promoDiscount: b.discountAmount || 0, finalTotal: b.totalPrice || b.charterQuoteAmount || 0,
          depositRequired: b.requiredDepositAmount || Math.round((b.totalPrice || 0) * 0.5),
          depositPaid: Number(b.depositAmount ?? b.actualAmountReceived ?? 0),
          status: b.status === 'confirmed' || b.status === 'success' ? TICKET_STATUSES.CONFIRMED
            : b.status === 'completed' ? TICKET_STATUSES.COMPLETED
            : b.status === 'no_show' ? TICKET_STATUSES.NO_SHOW
            : b.status === 'cancelled' ? TICKET_STATUSES.CANCELLED
            : b.status === 'payment_invalid' ? TICKET_STATUSES.PAYMENT_INVALID
            : b.status === 'pending_admin_confirmation' ? TICKET_STATUSES.PENDING_ADMIN : TICKET_STATUSES.PENDING_PAYMENT,
          note: b.notes || '', holdExpiresAt: b.holdExpiresAt, history: (b.statusHistory || []).map(h => ({at: h.at, text: h.note || h.status})),
        });

  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    if (submitLock.current) return;
    setBookingError('');
    if(!isFutureTripTime(outDate,outTime)||serviceType==="limousine"&&isRoundTrip&&(!isFutureTripTime(retDate,retTime)||retDate+"T"+retTime<=outDate+"T"+outTime)){
      setBookingError("Chọn giờ đi chưa qua và chiều về sau chiều đi (nếu đặt khứ hồi).");return;
    }
    if (Number(captchaInput) !== captcha.a + captcha.b) {
      setCaptcha((c) => randomCaptcha(c.a, c.b));
      setCaptchaInput('');
      showToast('error', 'Kết quả phép tính xác thực nhanh chưa đúng!');
      return;
    }
    if (!passengerName.trim() || !/^(?:0|84|\+84)[35789]\d{8}$/.test(passengerPhone.replace(/[\s.()-]/g,''))) {
      showToast('error', 'Vui lòng nhập họ tên và số điện thoại di động Việt Nam hợp lệ.');
      return;
    }
    if (serviceType === 'charter') {
      if (!charterPickup.trim() || !charterDropoff.trim()) { showToast('error', 'Vui lòng nhập đầy đủ địa chỉ điểm đón và điểm trả.'); return; }
      submitLock.current = true; setBookingBusy(true);
      try {
        const result = await createCharterQuoteRequest({
          passengerName: passengerName.trim(), passengerPhone: passengerPhone.trim(), travelDate: outDate,
          departureTime: outTime, routeSelection: "CUSTOM", charterVehicle, pickupPoint: charterPickup.trim(),
          dropoffPoint: charterDropoff.trim(), notes: passengerNote.trim(),
        });
        const requestCode = result.booking.charterRequestCode || result.booking.id;
        setTickets(prev => [toServerTicket(result.booking), ...prev.filter(t => t.id !== result.booking.id)]);
        clearItinerary();resetTransientInputs(false);
        setRecentCharterRequestCode(requestCode);
        setGuestCodeLookup(requestCode);
        setGuestPhoneLookup(passengerPhone.trim());
        setActiveTab('account');
        showToast('success', 'Đã gửi yêu cầu báo giá bao xe. Chưa tạo vé và chưa thu tiền.');
      } catch (error) { setBookingError(error?.message || 'Chưa gửi được yêu cầu báo giá. Vui lòng thử lại.'); showToast('error', error?.message || 'Chưa gửi được yêu cầu báo giá. Vui lòng thử lại.'); } finally { submitLock.current = false; setBookingBusy(false); }
      return;
    }
    if (serviceType === 'shared') {
      const trip = outTrips.find(t => t.time === outTime);
      if (tripLoadError || !trip || !tripChoice(trip,outDate,outSeats).available) { setBookingError('Chọn lại khung giờ xe ghép còn chỗ và chưa khởi hành.'); return; }
      if (isRoundTrip) { showToast('error', 'Vui lòng đặt từng chiều xe ghép riêng.'); return; }
      if (!outHnAddress.trim() || !outMcAddress.trim()) { showToast('error', 'Vui lòng nhập địa chỉ đón/trả tại Hà Nội và Mộc Châu.'); return; }
      submitLock.current = true; setBookingBusy(true);
      try {
        const response = await createSharedBookingApi({
          passengerName: passengerName.trim(), passengerPhone: passengerPhone.trim(),
          travelDate: outDate, departureTime: outTime, routeSelection: outDirection, seatCount: Number(outSeats),
          pickupPoint: outDirection === 'HN_MC' ? outHnAddress.trim() : outMcAddress.trim(),
          dropoffPoint: outDirection === 'HN_MC' ? outMcAddress.trim() : outHnAddress.trim(), notes: passengerNote.trim(), walletVoucherCode:selectedVoucher||undefined,couponCode:appliedPromo.trim()||undefined
        });
        setTripRefresh(n => n + 1);setWalletRefresh(n=>n+1);
        const created = (response.bookings || []).map(toServerTicket);
        if (!created.length) throw new Error('Máy chủ chưa trả về mã vé.');
        setTickets(prev => [...created, ...prev.filter(t => !created.some(b => b.id === t.id))]);
        clearItinerary();resetTransientInputs(false);
        const codes = created.map(t => t.ticketCode);
        setRecentTicketCodes(codes); setPaymentModalTickets(created); setPaymentModalCodes(codes);
        showToast('success', 'Đã tạo vé xe ghép. Vui lòng chuyển khoản cọc 50%.');
      } catch (error) { setBookingError(error?.message || 'Chưa tạo được vé xe ghép.'); showToast('error', error?.message || 'Chưa tạo được vé xe ghép.'); } finally { submitLock.current = false; setBookingBusy(false); }
      return;
    }
    if (selectedVoucher && (!voucherObj || appliedPromo.trim())) {showToast('error','Chọn một voucher hợp lệ hoặc một mã ưu đãi, không dùng đồng thời.');return;}
    const selOut = outTrips.find((t) => t.time === outTime);
    if (tripLoadError || !selOut || !tripChoice(selOut,outDate,outSeats).available) {
      showToast('error', 'Khung giờ chiều đi đã qua, bị khóa hoặc không đủ ghế trống.');
      return;
    }
    if (outHnMode === 'HN_DOOR' && !outHnAddress.trim()) {
      showToast('error', 'Vui lòng nhập địa chỉ đón/trả chi tiết tại Hà Nội.');
      return;
    }
    const selRet = isRoundTrip ? (retTrips.find((t) => t.time === retTime)) : null;
    if (isRoundTrip && (!selRet || !tripChoice(selRet,retDate,retSeats,Date.now(),Date.parse(outDate+'T'+outTime+':00+07:00')).available)) {
      showToast('error', 'Khung giờ chiều về không khả dụng.');
      return;
    }
    const outHn = makeHanoiEndpoint(outHnMode, outHnDistrict, outHnAddress, outProvince);
    const outMc = makeMocChauEndpoint(outMcMode, outMcAddress);
    const outboundPickup = outDirection === 'HN_MC' ? outHn : outMc;
    const outboundDropoff = outDirection === 'HN_MC' ? outMc : outHn;
    const payload: CreateBookingPayload = {
      tripType: isRoundTrip ? 'round_trip' : 'one_way',
      passengerName: passengerName.trim(),
      passengerPhone: passengerPhone.trim(),
      notes: passengerNote.trim(),
      couponCode: appliedPromo.trim() || undefined,
      walletVoucherCode:selectedVoucher||undefined,
      outbound: {
        travelDate: outDate,
        departureTime: selOut.time,
        routeSelection: outDirection,
        seatCount: outSeats,
        pickup: outboundPickup,
        dropoff: outboundDropoff,
      },
      ...(isRoundTrip && selRet ? {
        returnLeg: {
          travelDate: retDate,
          departureTime: selRet.time,
          routeSelection: retDirectionAuto,
          seatCount: retSeats,
          pickup: retDirectionAuto === 'HN_MC' ? makeHanoiEndpoint(retHnMode, retHnDistrict, retHnAddress, retProvince) : makeMocChauEndpoint(retMcMode, retMcAddress),
          dropoff: retDirectionAuto === 'HN_MC' ? makeMocChauEndpoint(retMcMode, retMcAddress) : makeHanoiEndpoint(retHnMode, retHnDistrict, retHnAddress, retProvince),
        },
      } : {}),
    };
    submitLock.current = true; setBookingBusy(true);
      try {
      const response = await createServerBooking(payload);
      setTripRefresh(n => n + 1);setWalletRefresh(n=>n+1);
      const created = (response.bookings || []).map(toServerTicket);
      if (!created.length) throw new Error('Máy chủ chưa trả về mã vé.');
      setTickets((prev) => [...created, ...prev.filter(t => !created.some(b => b.id === t.id))]);
      clearItinerary();resetTransientInputs(false);
      const codes = created.map((ticket) => ticket.ticketCode);
      setRecentTicketCodes(codes);
      setPaymentModalTickets(created);
      setPaymentModalCodes(codes);
      showToast('success', 'Đã tạo vé trên hệ thống. Vui lòng chuyển khoản cọc 50% trong thời gian giữ chỗ.');
    } catch (error) {
      setBookingError(error?.message || 'Không thể tạo vé trên máy chủ. Vui lòng thử lại.'); showToast('error', error?.message || 'Không thể tạo vé trên máy chủ. Vui lòng thử lại.');
    } finally { submitLock.current = false; setBookingBusy(false); }
  };

  const confirmBillSent = async (codes) => {
    const selectedTickets = [...paymentModalTickets, ...tickets].filter((ticket, index, list) => codes.includes(ticket.ticketCode) && list.findIndex(t => t.ticketCode === ticket.ticketCode) === index);
    const bookingIds = selectedTickets.map((ticket) => ticket.serverBookingId || ticket.id).filter(Boolean);
    if (!bookingIds.length || bookingIds.length !== selectedTickets.length) {
      showToast('error', 'Không tìm thấy mã đặt vé trên máy chủ. Vui lòng liên hệ QT Limousine.');
      return;
    }
    try {
      const result = await submitPaymentProofApi({
        bookingIds,
        paymentProofNote: 'Khách xác nhận đã chuyển khoản và sẽ gửi ảnh bill qua Zalo QT Limousine.',
      });
      setTickets((prev) => prev.map((ticket) => {
        const serverBooking = (result.bookings || []).find((booking) => booking.id === (ticket.serverBookingId || ticket.id));
        if (!serverBooking) return ticket;
        const nextStatus = serverBooking.status === 'payment_invalid'
          ? TICKET_STATUSES.PAYMENT_INVALID
          : TICKET_STATUSES.PENDING_ADMIN;
        return {
          ...ticket,
          status: nextStatus,
          history: [...(ticket.history || []), {
            at: 'Vừa xong',
            text: serverBooking.status === 'payment_invalid'
              ? 'Đã báo chuyển khoản sau thời hạn giữ chỗ; cần Admin kiểm tra và xử lý.'
              : 'Đã ghi nhận báo chuyển khoản trên máy chủ; khách gửi bill qua Zalo, Admin cần đối chiếu ngân hàng.',
          }],
        };
      }));
      setPaymentModalCodes([]);
      setPaymentModalTickets([]);
      setRecentTicketCodes(codes);
      window.open(BRAND.zaloLink, '_blank');
      showToast('success', result.message || 'Đã ghi nhận báo chuyển khoản. Vui lòng gửi bill qua Zalo.');
    } catch (error) {
      showToast('error', error?.message || 'Chưa ghi nhận được thông báo chuyển khoản. Vui lòng thử lại.');
    }
  };

  const choosePayLater = (codes) => {
    setPaymentModalCodes([]);
    setPaymentModalTickets([]);
    setRecentTicketCodes(codes);
    showToast('info', 'Vé đã tạo ở trạng thái Chưa thanh toán • Chưa xác nhận.');
  };


  useEffect(()=>{if(!secureLinkToken)return;setActiveTab("account");},[secureLinkToken]);
  // Guest ticket lookup is always verified against the booking server, never browser-only demo data.
  useEffect(() => {
    const codeQ = guestCodeLookup.trim().replace(/\s+/g,'').toUpperCase();
    const phoneQ = guestPhoneLookup.trim();
    setGuestLookupTickets([]);
    setGuestServiceOrders([]);
    setGuestLookupPreviews([]);
    setGuestLookupError('');
    setGuestLookupLoading(false);
    if (!codeQ && !phoneQ && !secureLinkToken) return undefined;
    if (phoneQ && !/^0[35789]\d{8}$/.test(normalizeBookingPhone(phoneQ))) return undefined;
    let active = true;
    const handle = window.setTimeout(async () => {
      setGuestLookupLoading(true);
      try {
        if(secureLinkToken||!codeQ||!phoneQ){
          const tokenList=secureLinkToken?[secureLinkToken]:tickets.filter(t=>codeQ?String(t.ticketCode||"").toUpperCase()===codeQ:normalizeBookingPhone(t.passengerPhone)===normalizeBookingPhone(phoneQ)).map(t=>getGuestLookupToken(t.serverBookingId||t.id)).filter(Boolean);
          const responses=await Promise.allSettled([...new Set(tokenList)].map(token=>lookupBookingsApi({lookupToken:String(token)})));
          if(!active)return;
          const rows=responses.flatMap(r=>r.status==="fulfilled"?r.value.bookings.map(toServerTicket):[]);
          const unique=[...new Map(rows.map(b=>[b.id,b])).values()];
          setGuestLookupTickets(unique);
          if(unique.length)setTickets(prev=>[...unique,...prev.filter(t=>!unique.some(b=>b.id===t.id))]);
          else setGuestLookupError(secureLinkToken?"Mã QR không mở được vé. Vui lòng thử lại hoặc liên hệ nhà xe để nhận phiếu mới.":"Để bảo mật, hãy mở link vé riêng nhà xe đã gửi hoặc nhập thêm mã vé và số điện thoại. Không cần OTP.");
          return;
        }
        const [vehicle,services] = await Promise.allSettled([lookupBookingsApi({ticketCode:codeQ,phone:phoneQ}),lookupServiceOrders(codeQ,phoneQ)]);
        if (!active) return;
        if(services.status==="fulfilled")setGuestServiceOrders(services.value.orders||[]);
        if(vehicle.status==="rejected"){if(services.status==="rejected"||!services.value.orders?.length)throw vehicle.reason;return;}
        const result=vehicle.value;
        if(services.status==="rejected"&&!(result.bookings||[]).length&&!(result.previews||[]).length)setGuestLookupError("Chưa tra cứu được đơn dịch vụ. Vui lòng thử lại.");
        const rows = (result.bookings || []).map(toServerTicket);
        setGuestLookupPreviews(result.previews || []);
        setGuestLookupTickets(rows);
        setTickets(prev => [...rows, ...prev.filter(t => !rows.some(b => b.id === t.id))]);
      } catch (error) {
        if (active) setGuestLookupError(error?.message || 'Không tra cứu được vé. Vui lòng kiểm tra lại mã vé hoặc số điện thoại.');
      } finally {
        if (active) setGuestLookupLoading(false);
      }
    }, 350);
    return () => { active = false; window.clearTimeout(handle); };
  }, [guestCodeLookup, guestPhoneLookup, guestLookupAttempt,secureLinkToken]);
  // Refresh pending bookings on every public tab, not only the ticket page.
  useEffect(() => {
    if (activeTab === 'admin') return;
    let live = true, busy=false, cursor=0,lastStarted=0;
    const refresh = async () => {
      if(busy||!live||document.hidden||Date.now()-lastStarted<3000)return;
      const eligible=tickets.filter(t=>t.serverBookingId&&(t.charterRequestCode||t.ticketCode)&&t.passengerPhone&&![TICKET_STATUSES.COMPLETED,TICKET_STATUSES.CANCELLED,TICKET_STATUSES.NO_SHOW].includes(t.status));
      const ordered=[...eligible.slice(cursor),...eligible.slice(0,cursor)];const candidates=ordered.slice(0,10);cursor=eligible.length?(cursor+10)%eligible.length:0;
      if(!candidates.length)return;
      busy=true;lastStarted=Date.now();setTicketSyncBusy(true);const epoch=ticketMutationEpoch.current;
      const results = await Promise.allSettled(candidates.map(t => lookupBookingsApi({ticketCode: t.charterRequestCode||t.ticketCode, phone: t.passengerPhone})));
      busy=false;if (!live) return;setTicketSyncBusy(false);if(epoch!==ticketMutationEpoch.current)return;
      const fresh = results.flatMap(r => r.status === 'fulfilled' ? (r.value.bookings || []).map(toServerTicket) : []);
      const failed=results.filter(r=>r.status==='rejected'||!r.value.bookings?.length).length;
      setTicketSyncError(failed?'Có '+failed+' yêu cầu chưa đồng bộ được. Nhấn Cập nhật trạng thái để thử lại.':'');
      if (!fresh.length) return;setTicketSyncAt(new Date().toLocaleTimeString('vi-VN'));
      const confirmed = fresh.find(b => b.status === TICKET_STATUSES.CONFIRMED && candidates.some(t => t.id === b.id && t.status !== b.status));
      if (confirmed) {const msg='Vé '+confirmed.ticketCode+' đã được nhà xe xác nhận!';setConfirmationNotice(msg);showToast('success',msg);}
      const quoted=fresh.find(b=>b.charterQuoteStatus==='quoted'&&candidates.some(t=>t.id===b.id&&(t.charterQuoteStatus!=='quoted'||t.charterQuoteAmount!==b.charterQuoteAmount||t.charterQuoteSentAt!==b.charterQuoteSentAt)));
      const issued=fresh.find(b=>b.charterQuoteStatus==='accepted'&&candidates.some(t=>t.id===b.id&&t.charterQuoteStatus==='customer_accepted'));
      if(quoted)setConfirmationNotice('Nhà xe đã gửi báo giá '+quoted.charterRequestCode+' · '+formatVND(quoted.charterQuoteAmount));
      if(issued)setConfirmationNotice('Nhà xe đã phát hành vé '+issued.ticketCode+' · Mời bạn xem vé.');
      setTickets(prev => prev.map(t => fresh.find(b => b.id === t.id) || t));
      setGuestLookupTickets(prev => prev.map(t => fresh.find(b => b.id === t.id) || t));
    };
    void refresh();
    const timer = window.setInterval(refresh, activeTab==="account"?15000:30000);
    window.addEventListener("focus",refresh);
    document.addEventListener("visibilitychange",refresh);
    return () => { live = false; window.clearInterval(timer);window.removeEventListener("focus",refresh);document.removeEventListener("visibilitychange",refresh); };
  }, [activeTab,role,ticketRefresh,tickets.map(t=>t.id+':'+t.status+':'+(t.charterQuoteStatus||'')+':'+(t.charterQuoteSentAt||'')+':'+t.ticketCode).join('|')]);

  // Members may have booked from a different phone. Check their authenticated
  // server tickets rather than storing another account's private details locally.
  useEffect(()=>{
    if(role!=="member"||!auth.currentUser)return;
    const uid=auth.currentUser.uid;let live=true,busy=false,lastStarted=0;const seen=new Map<string,string>();let first=true;
    const check=async()=>{if(busy||!live||document.hidden||auth.currentUser?.uid!==uid||Date.now()-lastStarted<3000)return;busy=true;lastStarted=Date.now();try{
      const result=await fetchMyBookingsApi();if(!live||auth.currentUser?.uid!==uid)return;
      for(const b of result.bookings||[]){
        const confirmed=b.status==="confirmed";
        const recent=b.confirmedAt&&Date.now()-Date.parse(b.confirmedAt)<24*3600_000;
        const key="qt-confirm-notice:"+uid+":"+b.id;
        let shown=false;try{shown=sessionStorage.getItem(key)==="1"}catch{}
        if(confirmed&&!shown&&((!first&&seen.get(b.id)!=="confirmed")||(first&&recent))){
          try{sessionStorage.setItem(key,"1")}catch{}
          setConfirmationNotice("Vé "+(b.ticketCode||b.id)+" đã được nhà xe xác nhận!");
        }
        seen.set(b.id,b.status);
      }first=false;
    }catch{/* the member dashboard separately displays synchronization failures */}finally{busy=false}};
    void check();const timer=window.setInterval(check,20000);window.addEventListener("focus",check);document.addEventListener("visibilitychange",check);
    return()=>{live=false;window.clearInterval(timer);window.removeEventListener("focus",check);document.removeEventListener("visibilitychange",check);};
  },[role,auth.currentUser?.uid]);
  useEffect(()=>{setConfirmationNotice(null);},[role,auth.currentUser?.uid]);

  const guestLookupResult = useMemo(() => ({
    list: guestLookupTickets,
    phoneOnly: false,
  }), [guestLookupTickets, guestCodeLookup, guestPhoneLookup]);

  // Travel Plan countdown & budget
  const travelStatus=tripStatus(plan.startDate,plan.days.length,planToday);
  const daysLeft=travelStatus.label;
  const activePlanDay=plan.days[travelStatus.index];
  const prepProgress=planProgress(plan.checklist||[]);
  const activityProgress=planProgress(plan.days.flatMap(d=>d.items||[]));
  const budgetSummary=planBudgetSummary((plan.budget||[]).map(b=>({...b,amount:Number(b.amount)||0})));
  const planTotalBudget=budgetSummary.planned;

  // Admin stats
  const pendingAdminCount = tickets.filter((t) => t.status === TICKET_STATUSES.PENDING_ADMIN).length;
  const confirmedDepositSum = tickets.reduce((s, t) => s + (Number(t.depositPaid) || 0), 0);

  const renderTicketCard = (t, options: { hideAddress?: boolean; showPostActions?: boolean } = {}) => {
    const { hideAddress = false, showPostActions = false } = options;
    const paid = Math.max(0, Number(t.depositPaid || 0));
    const depositRecorded = paid > 0 || t.status === TICKET_STATUSES.CONFIRMED || t.status === TICKET_STATUSES.COMPLETED;
    const dep = depositRecorded ? paid : Math.max(0, Number(t.depositRequired || Math.round((t.finalTotal || 0) * 0.5)));
    const rem = Math.max(0, (t.finalTotal || 0) - dep);
    const isCharterRequest = t.serviceType === 'charter' && t.charterQuoteStatus !== 'accepted';
    const isUnpaid = t.status === TICKET_STATUSES.PENDING_PAYMENT && !isCharterRequest;
    const badgeCls =
      t.status === TICKET_STATUSES.CONFIRMED || t.status === TICKET_STATUSES.COMPLETED
        ? 'bg-emerald-100 text-[#064E3B]'
        : t.status === TICKET_STATUSES.PENDING_ADMIN
        ? 'bg-amber-100 text-amber-900'
        : t.status === TICKET_STATUSES.CANCELLED
        ? 'bg-rose-100 text-rose-800'
        : 'bg-stone-200 text-stone-800';

    return (
      <div key={t.ticketCode} className="bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
          <div>
            <span className="text-sm sm:text-base font-black text-[#064E3B]">{isCharterRequest ? (t.charterRequestCode || t.ticketCode) : t.ticketCode}</span>
            <span className="ml-2 px-2 py-0.5 rounded-lg bg-stone-100 text-[10px] font-bold text-stone-600">
              {t.serviceType === 'shared' ? 'Xe ghép 24/24' : t.serviceType === 'charter' ? 'Bao xe riêng' : 'QT Limousine VIP'} • {t.legType}
            </span>
          </div>
          <span className={`px-2.5 py-1 rounded-full text-[11px] font-black ${badgeCls}`}>{isCharterRequest ? (t.charterQuoteStatus === 'quoted' ? 'Đã có báo giá' : t.charterQuoteStatus==='customer_accepted'?'Chờ Admin phát hành vé':t.charterQuoteStatus==='declined'?'Đã từ chối':'Chờ báo giá') : t.status}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-stone-700">
          <p><strong>Hành khách:</strong> {t.passengerName} ({t.passengerPhone})</p>
          <p><strong>Lịch trình:</strong> {t.routeLabel} • <strong>{t.time}</strong> ({formatDisplayDate(t.date)}) • <strong>{t.charterVehicle || (t.serviceType === 'charter' ? 'Xe riêng' : `${t.seats} ghế`)}</strong></p>
          <p className="sm:col-span-2"><strong>Điểm đón:</strong> {hideAddress ? maskAddress(t.pickupLabel) : t.pickupLabel}</p>
          <p className="sm:col-span-2"><strong>Điểm trả:</strong> {hideAddress ? maskAddress(t.dropoffLabel) : t.dropoffLabel}</p>
          {t.note && <p className="sm:col-span-2 text-stone-500"><strong>Ghi chú:</strong> {t.note}</p>}
          {isCharterRequest&&<p className="sm:col-span-2 text-stone-600">Yêu cầu báo giá, chưa phải vé đã phát hành.</p>}

        </div>

        {!isCharterRequest&&<div className="p-3 rounded-2xl bg-[#FAFAF7] border border-stone-200 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
          <div>
            <span className="text-stone-500 block">Tổng tiền vé</span>
            <strong className="text-sm text-stone-900">{isCharterRequest && t.charterQuoteStatus !== 'quoted' ? 'Đang chờ báo giá' : formatVND(t.finalTotal)}</strong>
          </div>
          <div>
            <span className="text-[#064E3B] block font-bold">{depositRecorded ? 'Tiền cọc đã ghi nhận' : 'Tiền cọc cần thanh toán (50%)'}</span>
            <strong className="text-sm text-[#064E3B]">{isCharterRequest ? (t.charterQuoteStatus === 'quoted' ? formatVND(Math.round((t.charterQuoteAmount || t.finalTotal || 0) * 0.5)) : 'Chưa xác định') : formatVND(dep)}</strong>
          </div>
          <div>
            <span className="text-amber-900 block font-bold">Còn lại thanh toán (Tổng - Cọc)</span>
            <strong className="text-sm text-amber-900">{isCharterRequest ? (t.charterQuoteStatus === 'quoted' ? formatVND(Math.round((t.charterQuoteAmount || t.finalTotal || 0) * 0.5)) : 'Chưa xác định') : formatVND(rem)}</strong>
          </div>
        </div>}

        <div className="flex flex-wrap gap-2 pt-1">
          {isCharterRequest&&<Suspense fallback={<div role="status" className="p-3 text-xs text-stone-500">Đang tải…</div>}><CharterQuoteActions key={t.id+":"+t.charterQuoteStatus+":"+t.charterQuoteSentAt} quote={{code:t.charterRequestCode||t.ticketCode,phone:t.passengerPhone,status:t.charterQuoteStatus,amount:t.charterQuoteAmount,sentAt:t.charterQuoteSentAt,message:t.charterQuoteMessage}} onHome={()=>switchTab("home")} onRefresh={async()=>{const result=await lookupBookingsApi({ticketCode:t.charterRequestCode||t.ticketCode,phone:t.passengerPhone});const b=result.bookings.find(b=>b.id===t.id);if(!b)throw Error('Không tìm thấy yêu cầu trên máy chủ.');ticketMutationEpoch.current++;const row=toServerTicket(b);setTickets(p=>p.map(x=>x.id===b.id?row:x));setGuestLookupTickets(p=>p.map(x=>x.id===b.id?row:x));return b;}} onChange={b=>{ticketMutationEpoch.current++;const row=toServerTicket(b);setTickets(p=>p.map(x=>x.id===b.id?row:x));setGuestLookupTickets(p=>p.map(x=>x.id===b.id?row:x));showToast("success",b.charterQuoteStatus==="declined"?"Đã từ chối báo giá.":"Đã gửi phản hồi cho nhà xe.")}}/></Suspense>}
          {!isCharterRequest&&isUnpaid&&t.serviceType==="charter"&&<button type="button" onClick={()=>{setPaymentModalTickets([t]);setPaymentModalCodes([t.ticketCode])}} className="min-h-[44px] px-3 rounded-xl bg-emerald-900 text-white text-xs font-black">Thanh toán cọc 50%</button>}
          {showPostActions && isUnpaid && (
            <>
              <button
                type="button"
                onClick={() => confirmBillSent([t.ticketCode])}
                className="min-h-[40px] px-4 rounded-xl bg-[#064E3B] text-white font-black text-xs"
              >
                Xác nhận thanh toán (Gửi bill Zalo)
              </button>
              <button
                type="button"
                onClick={() => switchTab('home')}
                className="min-h-[40px] px-4 rounded-xl bg-stone-100 text-stone-700 font-bold text-xs"
              >
                Bỏ qua (Về Trang chủ)
              </button>
            </>
          )}
          {!isCharterRequest && (          <button
            type="button"
            onClick={async () => {
              try {
                if (!t.serverBookingId) throw new Error("Vé chưa có dữ liệu máy chủ.");
                const result = role === "member" && auth.currentUser
                  ? await fetchMyBookingsApi()
                  : await lookupBookingsApi({ticketCode:t.ticketCode,phone:t.passengerPhone});
                let booking = (result.bookings || []).find(b => b.id === t.serverBookingId);
                if (!booking && role === "member") {
                  const lookup = await lookupBookingsApi({ticketCode:t.ticketCode,phone:t.passengerPhone});
                  booking = (lookup.bookings || []).find(b => b.id === t.serverBookingId);
                }
                if (!booking || !booking.ticketCode) throw new Error("Không tìm thấy vé đã phát hành trên máy chủ.");
                const latest = toServerTicket(booking);
                ticketMutationEpoch.current++;
                setTickets(p=>p.map(x=>x.id===latest.id?latest:x));
                setGuestLookupTickets(p=>p.map(x=>x.id===latest.id?latest:x));
                downloadTicketPNG(latest);
              } catch (error) {
                showToast("error",error?.message || "Không cập nhật được vé. Chưa xuất ảnh cũ; vui lòng thử lại.");
              }
            }}
            className="min-h-[38px] px-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#064E3B] font-extrabold text-xs inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Tải ảnh thẻ vé (PNG)</span>
          </button>)}
          {!isCharterRequest&&<a
            href={BRAND.zaloLink}
            target="_blank"
            rel="noreferrer"
            className="min-h-[38px] px-3.5 rounded-xl bg-white border border-stone-300 text-stone-700 font-bold text-xs inline-flex items-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Zalo {BRAND.zaloPhone}</span>
          </a>}
        </div>
      </div>
    );
  };

  const modalTotalDeposit = paymentModalTickets.reduce((s, t) => s + (t.depositRequired || Math.round(t.finalTotal * 0.5)), 0);
  const modalTransferContent = paymentModalTickets.length
    ? `COC ${paymentModalTickets.map((t) => t.ticketCode).join(' ')}`
    : 'COC QT LIMOUSINE';

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-stone-900 pb-24 md:pb-10 font-sans">
      {/* TOAST */}
      {toast && (
        <div
          className={`fixed top-3 right-3 z-50 max-w-sm px-4 py-3 rounded-2xl shadow-lg text-xs font-extrabold text-white flex items-center gap-2 ${
            toast.type === 'error' ? 'bg-rose-600' : toast.type === 'info' ? 'bg-stone-800' : 'bg-[#064E3B]'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast.text}</span>
        </div>
      )}

      {globalSearchOpen&&<Suspense fallback={<div role="status" className="p-3 text-xs text-stone-500">Đang tải…</div>}><GlobalTravelSearch onClose={()=>setGlobalSearchOpen(false)}/></Suspense>}
      {/* HEADER */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-stone-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <button type="button" onClick={() => switchTab('home')} className="flex items-center gap-2 text-left">
            {!logoFailed&&publicImage(appearance.logoUrl)?<img src={publicImage(appearance.logoUrl)} decoding="async" alt={appearance.siteName||BRAND.name} className="w-[104px] sm:w-[144px] max-h-[46px] object-contain shrink-0" onError={()=>setLogoFailed(true)}/>:<div className="w-9 h-9 rounded-2xl bg-[#064E3B] text-white font-black text-sm flex items-center justify-center shadow-sm shrink-0">QT</div>}
            <div className="leading-tight min-w-0 hidden lg:block"><p className="font-black text-xs text-[#064E3B]">{appearance.siteName||BRAND.name}</p><p className="text-[10px] text-stone-500 font-semibold line-clamp-1">{appearance.tagline||BRAND.domain}</p></div>
          </button>

          <nav className="hidden md:flex items-center gap-1 text-xs min-w-0 overflow-x-auto whitespace-nowrap">
            {PUBLIC_NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`px-3.5 py-2 rounded-xl font-extrabold transition ${
                  publicNavGroup(activeTab) === item.id ? 'bg-[#064E3B] text-white' : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-1 shrink-0">
            {activeTab!=="admin"&&<button type="button" onClick={()=>setGlobalSearchOpen(true)} aria-label="Tìm kiếm toàn website" className="w-11 h-11 grid place-items-center rounded-xl text-emerald-900 hover:bg-emerald-50"><Search size={20}/></button>}
            {(role==="admin"||ownerLoginHint||activeTab==="admin")&&<button type="button" onClick={()=>switchTab(activeTab==="admin"?"home":"admin")} aria-label={activeTab==="admin"?"Về trang chủ":"Quản lý nhà xe"} className="min-h-[44px] px-2 flex items-center gap-1 rounded-xl bg-emerald-50 text-emerald-900 font-bold text-xs"><Settings size={18}/><span className="hidden lg:inline">{activeTab==="admin"?"Trang chủ":"Quản lý"}</span></button>}
            {role !== 'guest' && (
              <button
                type="button"
                onClick={async () => { try {await onLogout(); switchTab('home'); showToast('info', 'Đã đăng xuất khỏi hệ thống.');} catch (err) {showToast('error', err?.message || 'Không đăng xuất được.');} }}
                className="min-h-[36px] px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-extrabold text-[11px] inline-flex items-center gap-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Đăng xuất</span>
              </button>
            )}
            <a
              href={customerContact.zalo}
              target="_blank"
              rel="noreferrer"
              aria-label={"Liên hệ Zalo "+customerContact.display}
              className="min-h-[36px] px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[#064E3B] font-black text-[11px] inline-flex items-center gap-1"
            >
              <Phone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{customerContact.display}</span>
            </a>
          </div>
        </div>
      </header>

      {/* =============================================================== */}
      {/* TAB 1: TRANG CHỦ (MOBILE-FIRST, GỌN THỜI TIẾT, ĐẶT VÉ NHANH)    */}
      {/* =============================================================== */}
      {role==="admin"&&activeTab!=="admin"&&<Suspense fallback={<div role="status" className="p-3 text-xs text-stone-500">Đang tải…</div>}><NotificationCenter notifications={[]} onMarkAsRead={()=>{}} onMarkAllAsRead={()=>{}} onDeleteNotification={()=>{}} onDeleteAll={()=>{}} onOpenAdminModule={(moduleId,relatedId,kind)=>{switchTab("admin");const q=new URLSearchParams({module:moduleId,relatedId:relatedId||"",kind:kind||""});window.history.replaceState({},"","/admin?"+q.toString());}}/></Suspense>}
      {confirmationNotice&&role!=="admin"&&<div role="status" className="max-w-7xl mx-auto mt-2 px-3"><div className="rounded-xl border border-emerald-300 bg-emerald-50 text-emerald-900 px-3 py-3 flex flex-wrap items-center gap-2 text-sm"><b className="flex-1">{confirmationNotice}</b><button type="button" onClick={()=>{setConfirmationNotice(null);switchTab(role==="member"?"member":"account");}} className="rounded-lg bg-emerald-900 text-white px-3 py-2 font-bold">Xem vé</button><button type="button" onClick={()=>setConfirmationNotice(null)} aria-label="Đóng thông báo">✕</button></div></div>}
      {activeTab==="map"&&<main className="max-w-[1600px] mx-auto px-2 sm:px-4 pt-2 space-y-2"><div className="sticky top-14 z-20 bg-[#FAFAF7] flex flex-wrap justify-between items-center gap-2 px-2 py-2 rounded-xl"><button type="button" onClick={()=>switchTab("home")} className="min-h-[44px] rounded-xl border border-emerald-200 bg-white px-3 text-sm font-black text-emerald-900">← Trang chủ</button><div className="flex-1 min-w-[125px]"><h1 className="text-sm sm:text-lg font-black text-[#064E3B]">Bản đồ du lịch Mộc Châu – Vân Hồ</h1><p className="hidden sm:block text-xs text-stone-600">Khám phá địa điểm · lập lịch trình · xem đường đi</p></div><a className="text-xs font-bold text-emerald-800 underline" href="/ban-do-du-lich/index.html" target="_blank" rel="noreferrer">Toàn màn hình</a></div><div className="rounded-xl border bg-white p-2 flex flex-wrap gap-2 items-center"><button type="button" disabled={mapImportBusy} onClick={()=>void importMapPlaces()} className="min-h-[44px] px-3 rounded-xl bg-emerald-900 text-white text-xs font-bold disabled:opacity-50">{mapImportBusy?'Đang đối chiếu…':'Nhập điểm đã chọn vào Travel Plan'}</button><button type="button" onClick={openSavedPlaces} className="min-h-[44px] px-3 border rounded-xl text-xs font-bold">Mở lịch trình của tôi</button>{mapImportNotice&&<p role="status" className="text-xs w-full text-stone-700">{mapImportNotice}</p>}</div><iframe title="Bản đồ du lịch Mộc Châu V19.3" src="/ban-do-du-lich/index.html?v=193" allow="geolocation; clipboard-read; clipboard-write" className="w-full rounded-2xl border border-emerald-200 bg-white" style={{height:"max(240px, calc(100dvh - 175px))"}}/></main>}
      {activeTab==="review"&&<Suspense fallback={<div role="status" className="p-3 text-xs text-stone-500">Đang tải…</div>}><CommunityReview onHome={()=>switchTab("home")} onMap={()=>switchTab("map")}/></Suspense>}
      {activeTab === 'home' && (
        <main id="mc-signature-home" className="mx-auto max-w-[1320px] px-3 pt-4 space-y-6 sm:px-6 sm:pt-7 sm:space-y-10 lg:px-9">
          <style>{`
            #mc-signature-home{--mc-ink:#173d2d;--mc-paper:#f8f6ef;--mc-line:#dcded2}
            #mc-signature-home .mc-display{font-family:Georgia,"Times New Roman",serif;font-weight:400;letter-spacing:-.04em;text-wrap:balance}
            #mc-signature-home .mc-masthead{display:grid;grid-template-columns:minmax(0,1fr);background:#e9eee1;color:var(--mc-ink);border:1px solid var(--mc-line);border-radius:8px 8px 34px 8px;overflow:hidden}
            #mc-signature-home .mc-masthead-copy{padding:clamp(22px,3.5vw,48px);min-width:0}
            #mc-signature-home .mc-masthead-image{position:relative;min-height:190px;isolation:isolate;overflow:hidden;background:#294d3a}
            #mc-signature-home .mc-masthead-image img,#mc-signature-home .mc-journey-card img{position:absolute;inset:0;height:100%;width:100%;object-fit:cover}
            #mc-signature-home .mc-masthead-image::after,#mc-signature-home .mc-journey-card::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(0deg,rgba(8,32,21,.82),transparent 64%)}
            #mc-signature-home .mc-journey-card{display:block;position:relative;isolation:isolate;min-height:160px;aspect-ratio:4/3;overflow:hidden;border-radius:6px 6px 20px 6px;background:#294d3a;text-align:left;color:white}
            #mc-signature-home .mc-journey-card span{position:absolute;z-index:1;left:1rem;right:1rem;bottom:1rem}
            #mc-signature-home :is(button,a,input,select):focus-visible{outline:3px solid #a25c20;outline-offset:2px}
            #mc-signature-home .mc-tools button{border-color:var(--mc-line);border-radius:8px}
            #mc-signature-home .mc-tools button>span:first-child{background:#e9eee1;color:#173d2d;border-radius:8px}
            @media(min-width:768px){#mc-signature-home .mc-masthead{grid-template-columns:minmax(0,1fr) minmax(0,1.05fr)}#mc-signature-home .mc-masthead-image{min-height:315px}}
            @media(prefers-reduced-motion:no-preference){#mc-signature-home .mc-journey-card img{transition:transform 350ms ease}#mc-signature-home .mc-tools button{transition:background-color 180ms ease,border-color 180ms ease} @media(hover:hover){#mc-signature-home .mc-journey-card:hover img{transform:scale(1.035)}#mc-signature-home .mc-tools button:hover{background:#e9eee1}}}
          `}</style>
          <section aria-labelledby="mc-signature-title" className="mc-masthead">
            <div className="mc-masthead-copy flex flex-col justify-center">
              <p className="flex items-center gap-2 text-[10px] font-bold tracking-[.19em] uppercase"><span className="h-px w-7 bg-[#52705b]" aria-hidden="true"/> Nhật ký cao nguyên · 01</p>
              <h1 id="mc-signature-title" className="mc-display mt-3 text-[clamp(2.4rem,4.9vw,4.5rem)] leading-[1.04]">Mộc Châu,<br/><em>mình đi thôi.</em></h1>
              <p className="mt-4 max-w-[42ch] text-[14px] sm:text-base leading-relaxed text-[#365345]">Từ Hà Nội đến những đồi chè, bản làng và mùa hoa Tây Bắc. Tìm chuyến xe và tự viết hành trình của riêng bạn.</p>
              <div className="mt-5 flex flex-wrap gap-2.5">
                <button type="button" onClick={()=>document.getElementById("home-booking-card")?.scrollIntoView({block:"start"})} className="min-h-[46px] px-4 rounded-md bg-[#173d2d] text-white font-bold text-sm inline-flex items-center gap-2"><Bus size={18} aria-hidden="true"/> Tìm chuyến xe</button>
                <button type="button" onClick={()=>switchTab("travel_plan")} className="min-h-[46px] px-4 rounded-md border border-[#75907b] font-bold text-sm inline-flex items-center gap-2"><Calendar size={17} aria-hidden="true"/> Lập lịch trình</button>
              </div>
            </div>
            <div className="mc-masthead-image"><img src="/mocchau-tea-v5.jpg" alt="Đồi chè cao nguyên Mộc Châu" width={1280} height={720} fetchPriority="high" decoding="async"/><div className="absolute bottom-4 left-4 right-4 z-10 text-white"><p className="text-[10px] font-bold uppercase tracking-[.18em]">Sơn La · Tây Bắc</p><p className="text-sm mt-1">Một chuyến đi, nhiều câu chuyện.</p></div></div>
          </section>
          <section aria-label="Đặt xe Hà Nội – Mộc Châu" className="relative isolate w-full min-w-0">
            <div className="rounded-t-lg bg-[#173d2d] px-4 py-4 sm:px-7 sm:py-5 text-white space-y-2"><p className="text-xs font-bold tracking-wide text-emerald-100">QT LIMOUSINE · ĐẶT XE TRỰC TUYẾN</p><h2 className="mc-display text-2xl sm:text-4xl leading-tight">Hà Nội ⇄ Mộc Châu</h2><p className="text-sm text-emerald-50">Chọn ngày đi, số ghế và xem chuyến phù hợp trước khi đặt.</p></div>
          <section aria-label="Tìm chuyến xe" id="home-booking-card" className="relative z-10 rounded-b-lg border border-emerald-100 bg-white p-4 sm:p-5 shadow-sm space-y-3 scroll-mt-20">
            <h2 className="text-base font-black text-emerald-950">Tìm chuyến xe của bạn</h2>
            <form className="space-y-3" onSubmit={e=>{e.preventDefault();if(serviceType!=="limousine")setIsRoundTrip(false);else if(isRoundTrip)setRetSeats(outSeats);setOutTimeBand("ALL");setOutTime("09:00");setTripRefresh(n=>n+1);switchTab("booking");}}>
              <div className="grid grid-cols-3 gap-2">{[{id:"limousine",label:"Limousine",icon:Bus},{id:"shared",label:"Xe ghép",icon:Car},{id:"charter",label:"Bao xe riêng",icon:Car}].map(item=><button key={item.id} type="button" aria-pressed={serviceType===item.id} onClick={()=>handleSelectService(item.id)} className={`min-h-[48px] flex items-center justify-center gap-1.5 border-b-[3px] px-1 text-[11px] sm:text-sm font-extrabold transition ${serviceType===item.id?"bg-emerald-50 text-emerald-900 border-emerald-700":"bg-white text-stone-600 border-stone-100 hover:bg-emerald-50"}`}><item.icon size={17}/>{item.label}</button>)}</div>
              {serviceType==="limousine"&&<div className="flex flex-wrap gap-2" aria-label="Loại hành trình">{[{label:"Một chiều",round:false},{label:"Khứ hồi",round:true}].map(x=><button key={x.label} type="button" aria-pressed={isRoundTrip===x.round} onClick={()=>{setIsRoundTrip(x.round);if(x.round){setRetSeats(outSeats);if(retDate<outDate)setRetDate(outDate);}}} className={"min-h-[44px] px-4 rounded-full border text-xs font-bold "+(isRoundTrip===x.round?"bg-emerald-100 border-emerald-500 text-emerald-950":"bg-white border-stone-200 text-stone-600")}>{x.label}</button>)}</div>}
              <div className={"grid grid-cols-2 gap-2 items-end "+(serviceType==="limousine"&&isRoundTrip?"lg:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,.75fr)_minmax(0,1.1fr)]":"lg:grid-cols-[minmax(0,2.2fr)_minmax(0,1.1fr)_minmax(0,.8fr)_minmax(0,1.2fr)]")}>
                {serviceType!=="charter"?<div className="col-span-2 lg:col-span-1 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
                  <div className="min-w-0"><span className="block text-xs font-bold text-stone-600 mb-1">Điểm đi</span><div className="rounded-xl border border-stone-200 min-h-[48px] px-3 flex items-center text-sm font-bold text-emerald-950">{outDirection==="HN_MC"?"Hà Nội":"Mộc Châu"}</div></div>
                  <button type="button" aria-label="Đảo chiều tuyến xe" onClick={()=>setOutDirection(v=>v==="HN_MC"?"MC_HN":"HN_MC")} className="rounded-xl border border-emerald-200 bg-emerald-50 w-10 h-12 text-emerald-900 font-black text-xl">⇄</button>
                  <div className="min-w-0"><span className="block text-xs font-bold text-stone-600 mb-1">Điểm đến</span><div className="rounded-xl border border-stone-200 min-h-[48px] px-3 flex items-center text-sm font-bold text-emerald-950">{outDirection==="HN_MC"?"Mộc Châu":"Hà Nội"}</div></div>
                </div>:<div className="col-span-2 lg:col-span-1 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 flex items-center">Bao xe theo điểm đón/trả và lịch trình riêng. Nhập chi tiết ở bước tiếp theo.</div>}
                <label className="text-xs font-bold text-stone-600 min-w-0">Ngày đi<input required type="date" min={getTodayStr()} value={outDate} onChange={e=>{setOutDate(e.target.value);if(retDate<e.target.value)setRetDate(e.target.value);}} className="block mt-1 w-full min-w-0 max-w-full h-12 min-h-[48px] box-border appearance-none rounded-xl border border-stone-200 bg-white px-2 text-sm font-bold text-emerald-950"/></label>
                {serviceType!=="charter"?<label className="min-w-0 text-xs font-bold text-stone-600">Số ghế<select aria-label="Số ghế" value={outSeats} onChange={e=>setOutSeats(Number(e.target.value))} className="block mt-1 w-full min-w-0 max-w-full h-12 min-h-[48px] box-border appearance-none rounded-xl border border-stone-200 bg-white px-2 text-sm font-bold text-emerald-950">{Array.from({length:serviceType==="shared"?6:9},(_,i)=>i+1).map(n=><option key={n} value={n}>{n} ghế</option>)}</select></label>:<div className="text-xs text-stone-600 flex items-end pb-2">Chọn loại xe và nhận báo giá</div>}
              {serviceType==="limousine"&&isRoundTrip&&<label className="block min-w-0 text-xs font-bold text-stone-600">Ngày về<input required type="date" min={outDate} value={retDate} onChange={e=>setRetDate(e.target.value)} className="block mt-1 w-full min-w-0 max-w-full h-12 min-h-[48px] box-border appearance-none rounded-xl border border-stone-200 bg-white px-3 text-sm font-bold text-emerald-950"/></label>}
              <button type="submit" className="col-span-2 lg:col-span-1 w-full min-h-[48px] flex items-center justify-center gap-1.5 rounded-xl bg-amber-300 hover:bg-amber-400 text-emerald-950 text-sm sm:text-base font-black"><Search size={20}/>{serviceType==="charter"?"YÊU CẦU BÁO GIÁ":"TÌM CHUYẾN XE"}</button>
              </div>
            </form>
            <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs font-bold text-stone-600"><span className="flex items-center gap-1"><Ticket size={15} className="text-emerald-700"/> Vé điện tử</span><span className="flex items-center gap-1"><Phone size={15} className="text-emerald-700"/> Hỗ trợ đặt xe</span><span className="flex items-center gap-1"><Calendar size={15} className="text-emerald-700"/> Lịch xe từ máy chủ</span></div>
          </section>
          </section>
          <section aria-label="Hỗ trợ hành khách" className="grid grid-cols-2 sm:grid-cols-4 gap-2">{[{label:"Tra cứu vé",sub:"Xem vé đã đặt",icon:Ticket,go:()=>switchTab("account")},{label:"Bao xe riêng",sub:"Nhận báo giá",icon:Car,go:()=>{handleSelectService("charter");switchTab("booking")}},{label:"Lịch trình",sub:"Lên kế hoạch đi chơi",icon:Calendar,go:()=>switchTab("travel_plan")}].map(x=><button key={x.label} type="button" onClick={x.go} className="text-left flex items-center gap-2 rounded-2xl border border-emerald-100 bg-white p-3 min-h-[72px]"><x.icon size={22} className="text-emerald-800 shrink-0"/><span><b className="block text-sm text-emerald-950">{x.label}</b><span className="block text-xs text-stone-600">{x.sub}</span></span></button>)}<a href={customerContact.zalo} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-2xl border border-emerald-100 bg-white p-3 min-h-[72px]"><MessageCircle size={22} className="text-emerald-800 shrink-0"/><span><b className="block text-sm text-emerald-950">Hỗ trợ Zalo</b><span className="block text-xs text-stone-600">Hỏi nhà xe</span></span></a></section>
          <section aria-label="Thông tin nổi bật"><PremiumHero content={appearance} onTarget={openBannerTarget}/></section>
          <button type="button" onClick={()=>setGlobalSearchOpen(true)} className="w-full flex items-center gap-3 min-h-[50px] rounded-2xl border border-emerald-200 bg-white px-4 text-left text-sm text-stone-600 shadow-sm focus-visible:ring-2 focus-visible:ring-emerald-700"><Search size={20} className="text-emerald-800 shrink-0"/><span className="flex-1 min-w-0">Tìm xe, địa điểm, homestay, cẩm nang…</span><span className="hidden sm:inline font-bold text-emerald-800">Tìm kiếm →</span></button>
          <section aria-label="Lối vào nhanh" className="mc-tools space-y-4">
            <div className="flex items-center justify-between gap-2"><div><p className="text-[10px] uppercase tracking-[.16em] font-bold text-emerald-800">02 / Chuẩn bị hành trình</p><h2 className="mc-display text-2xl sm:text-4xl text-emerald-950">Đi theo cách của bạn.</h2><p className="text-xs sm:text-sm text-stone-600">Chọn nhu cầu của bạn.</p></div><a href={MAGAZINE_PATH} className="shrink-0 min-h-[44px] inline-flex items-center text-xs font-bold text-emerald-800">Tạp chí du lịch →</a></div>
            <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-12 gap-1.5 sm:gap-2">
            {[{label:"Ăn gì?",icon:Utensils,color:"bg-orange-100 text-orange-900",go:()=>openBannerTarget("explore_food")},{label:"Chơi gì?",icon:Mountain,color:"bg-emerald-100 text-emerald-900",go:()=>openBannerTarget("explore_play")},{label:"Ở đâu?",icon:House,color:"bg-amber-100 text-amber-900",go:()=>openBannerTarget("explore_stay")},{label:"Đi bằng gì?",icon:Bus,color:"bg-sky-100 text-sky-900",go:()=>openBannerTarget("explore_transport")},{label:"Mua gì?",icon:ShoppingBag,color:"bg-rose-100 text-rose-900",go:()=>openBannerTarget("explore_shopping")},{label:"Tra cứu vé",icon:Ticket,color:"bg-emerald-100 text-emerald-900",go:()=>switchTab("account")},{label:"Bản đồ",icon:MapPin,color:"bg-sky-100 text-sky-900",go:()=>switchTab("map")},{label:"Lịch trình",icon:Calendar,color:"bg-violet-100 text-violet-900",go:()=>switchTab("travel_plan")},{label:"Thời tiết",icon:Sun,color:"bg-orange-100 text-orange-900",go:()=>document.getElementById("home-weather")?.scrollIntoView({block:"start"})},{label:"Cẩm nang",icon:Star,color:"bg-lime-100 text-lime-900",go:()=>switchTab("guide")},{label:"Cộng đồng",icon:MessageCircle,color:"bg-rose-100 text-rose-900",go:()=>switchTab("review")},{label:"Check uy tín",icon:ShieldCheck,color:"bg-teal-100 text-teal-900",go:()=>switchTab("trust_check")}].map(item=><button key={item.label} type="button" onClick={item.go} className="flex min-w-0 flex-col items-center justify-start gap-1.5 min-h-[72px] text-center rounded-xl border border-stone-100 bg-white px-1 py-2 hover:border-emerald-300 focus-visible:ring-2 focus-visible:ring-emerald-700"><span className={"w-9 h-9 rounded-xl grid place-items-center "+item.color}><item.icon size={19}/></span><span className="text-[11px] sm:text-xs font-bold text-stone-800 leading-tight break-words">{item.label}</span></button>)}
            </div>
          </section>
          <section aria-labelledby="mc-journey-title">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] uppercase tracking-[.16em] font-bold text-emerald-800">03 / Khám phá cao nguyên</p><h2 id="mc-journey-title" className="mc-display mt-1 text-2xl sm:text-4xl text-emerald-950">Có hẹn với Mộc Châu.</h2></div><a href="/dia-diem-du-lich" className="inline-flex min-h-[44px] items-center text-sm font-bold text-emerald-800 underline underline-offset-4">Tất cả điểm đến ↗</a></div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {[{title:"Mùa hoa cao nguyên",note:"01 · Theo mùa",image:"/mocchau-flower-v5.jpg",target:"explore_play"},{title:"Đồi chè xanh",note:"02 · Thiên nhiên",image:"/mocchau-tea-v5.jpg",target:"explore_play"},{title:"Thác Dải Yếm",note:"03 · Trải nghiệm",image:"/mocchau-waterfall-v5.jpg",target:"explore_play"},{title:"Một nơi để nghỉ",note:"04 · Lưu trú",image:"/mocchau-stay-v5.jpg",target:"explore_stay"}].map(item=><button type="button" key={item.title} onClick={()=>openBannerTarget(item.target)} className="mc-journey-card"><img src={item.image} alt="" width={640} height={480} loading="lazy" decoding="async"/><span><small className="block text-[10px] font-bold text-white/90">{item.note}</small><strong className="block mt-1 text-sm sm:text-lg leading-tight">{item.title} ↗</strong></span></button>)}
            </div>
          </section>
          <section aria-label="Hướng dẫn trước chuyến đi" className="rounded-2xl border border-emerald-100 bg-white p-4 sm:p-5 space-y-3"><h2 className="text-base sm:text-xl font-black text-emerald-950">An tâm trước chuyến đi</h2><div className="grid grid-cols-1 sm:grid-cols-3 gap-3">{[{title:"Kiểm tra giá trước khi đặt",body:"Chọn ngày, chuyến và điểm đón trả để xem giá phù hợp với hành trình.",icon:Ticket},{title:"Chuẩn bị lên xe",body:"Có mặt tại điểm đón trước giờ khởi hành 30 phút, giữ điện thoại để nhà xe liên hệ.",icon:MapPin},{title:"Thay đổi hành trình",body:"Liên hệ nhà xe sớm nếu cần đổi giờ, ngày đi hoặc hủy vé để được hướng dẫn xử lý tiền cọc.",icon:Phone}].map(item=><div key={item.title} className="flex gap-3 items-start rounded-xl bg-stone-50 p-3"><item.icon size={20} className="text-emerald-800 shrink-0 mt-0.5"/><div><h3 className="font-bold text-sm text-emerald-950">{item.title}</h3><p className="text-sm text-stone-600 mt-1">{item.body}</p></div></div>)}</div></section>
          <div id="home-weather" className="scroll-mt-20"><Suspense fallback={<div role="status" className="rounded-2xl border bg-white p-4 text-xs text-stone-600">Đang tải dự báo thời tiết…</div>}><TravelWeatherCard/></Suspense></div>
          <section className="border-t border-emerald-100 pt-4 pb-2 text-sm text-stone-600 space-y-2"><h2 className="font-bold text-emerald-950">Đồng hành cùng QT Limousine</h2><p>QT Limousine phục vụ tuyến Hà Nội – Mộc Châu và chiều ngược lại. Chọn Limousine, xe ghép hoặc gửi yêu cầu bao xe riêng; kiểm tra giá, giờ chạy và điểm đón trả trước khi xác nhận.</p><nav aria-label="Thông tin tuyến xe" className="flex flex-wrap gap-x-4 gap-y-2 text-emerald-800 font-medium text-sm"><a href="/dich-vu/xe-limousine-ha-noi-moc-chau">Limousine Hà Nội – Mộc Châu</a><a href="/dich-vu/xe-limousine-moc-chau-ha-noi">Limousine Mộc Châu – Hà Nội</a><a href="/dich-vu/xe-ghep-ha-noi-moc-chau">Xe ghép Hà Nội – Mộc Châu</a><a href="/dich-vu/bao-xe-rieng-ha-noi-moc-chau">Bao xe riêng</a></nav><nav aria-label="Khám phá và lập lịch trình" className="flex flex-wrap gap-x-4 gap-y-2 text-emerald-800 font-medium"><a href="/lap-lich-trinh-moc-chau">Lập lịch trình</a><a href="/dia-diem-ban-do">Địa điểm trên bản đồ</a><a href="/cam-nang">Cẩm nang du lịch</a><a href="/dich-vu">Dịch vụ xe</a><a href="/dia-diem-du-lich">Điểm đến</a><a href="/luu-tru">Lưu trú</a><a href="/kham-pha/destinations">Điểm đến mới</a><a href="/kham-pha/explore">Dịch vụ &amp; đối tác</a></nav></section>
        </main>
      )}
      {activeTab==="guide"&&<Suspense fallback={<p role="status" className="p-4 text-sm">Đang tải tạp chí…</p>}><GuideLibrary all openArticleId={guideArticleId} onArticleClosed={clearGuideArticle} onAll={()=>switchTab("guide")} onHome={()=>switchTab("home")} onBooking={()=>switchTab("booking")} onMap={()=>switchTab("map")}/></Suspense>}

      {/* =============================================================== */}
      {/* TAB 2: ĐẶT VÉ XE (GỌN THẺ VÉ SAU ĐẶT + STICKY BOTTOM BAR)       */}
      {/* =============================================================== */}
      {activeTab === 'booking' && (
        <main className="max-w-6xl mx-auto px-3 sm:px-5 pt-3 space-y-4 text-xs">
          <div className="rounded-2xl border border-emerald-100 bg-white p-4"><h1 className="text-lg font-black text-emerald-950">Đặt xe trực tuyến</h1><p className="mt-1 text-sm text-stone-600">Chọn chuyến → Thông tin hành khách → Kiểm tra giá và thanh toán.</p></div>
          {recentCharterRequestCode && (
            <div className="mb-4 p-4 rounded-2xl border border-amber-300 bg-amber-50 space-y-2">
              <p className="font-black text-amber-950">Đã nhận yêu cầu báo giá bao xe riêng</p>
              <p className="text-sm text-amber-900">Mã yêu cầu: <strong className="text-lg">{recentCharterRequestCode}</strong></p>
              <p className="text-xs text-amber-800">Lưu mã này. Khi nhà xe báo giá, nhập mã yêu cầu và số điện thoại ở mục Tra cứu vé để xem giá và xác nhận. Chưa có vé và chưa phát sinh thanh toán.</p>
              <button type="button" onClick={() => switchTab('account')} className="px-3 py-2 rounded-xl bg-amber-900 text-white text-xs font-bold">Tra cứu yêu cầu / báo giá</button>
            </div>
          )}
          {recentTicketCodes.length > 0 ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h1 className="text-base font-black text-[#064E3B]">
                  Thông tin vé của quý khách ({recentTicketCodes.length} vé)
                </h1>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRecentTicketCodes([]);
                      resetTransientInputs(false);
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white border border-stone-300 font-extrabold"
                  >
                    + Đặt vé khác
                  </button>
                  <button
                    type="button"
                    onClick={() => switchTab('account')}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#064E3B] text-white font-extrabold"
                  >
                    Mở mục Vé điện tử →
                  </button>
                </div>
              </div>
              {tickets
                .filter((t) => recentTicketCodes.includes(t.ticketCode))
                .map((t) => renderTicketCard(t, { showPostActions: true }))}
            </div>
          ) : (
            <>
              {/* CHỌN LOẠI DỊCH VỤ XE */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'limousine', title: 'QT Limousine VIP', sub: '23 chuyến/ngày' },
                  { id: 'shared', title: 'Xe ghép 24/24', sub: 'Cách 1h/chuyến' },
                  { id: 'charter', title: 'Bao xe riêng', sub: '4 – 16 chỗ trọn gói' },
                ].map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => handleSelectService(svc.id)}
                    className={`p-3 rounded-2xl border text-left transition ${
                      serviceType === svc.id
                        ? 'bg-[#064E3B] border-[#064E3B] text-white shadow-sm'
                        : 'bg-white border-stone-200 text-stone-800'
                    }`}
                  >
                    <p className="font-black text-xs sm:text-sm">{svc.title}</p>
                    <p className={`text-[10px] ${serviceType === svc.id ? 'text-emerald-200' : 'text-stone-500'}`}>{svc.sub}</p>
                  </button>
                ))}
              </div>

              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-stone-800">
                {serviceType === 'limousine' && (
                  <p>
                    <strong className="text-[#064E3B]">QT Limousine VIP:</strong> Ngày thường {formatVND(pricing.limousine.weekday)}, cuối tuần/Lễ Tết {formatVND(pricing.limousine.weekend)}. Đón/trả <strong>Sân bay Nội Bài cố định {formatVND(pricing.limousine.airport)}/khách</strong>.
                  </p>
                )}
                {serviceType === 'shared' && (
                  <p>
                    <strong className="text-[#064E3B]">Xe ghép 24/24:</strong> Chạy cách 1h/chuyến (00:00–24:00). Đón/trả tận cửa nội thành Hà Nội <strong>0đ phụ thu</strong>. Sân bay Nội Bài <strong>{formatVND(pricing.shared.airport)}/khách</strong>.
                  </p>
                )}
                {serviceType === 'charter' && (
                  <p>
                    <strong className="text-[#064E3B]">Bao xe riêng 4–16 chỗ:</strong> Đưa đón tận nơi theo giờ riêng. Nhập lịch trình để gửi yêu cầu. Nhà xe sẽ báo giá và chờ bạn xác nhận trước khi phát hành vé.
                  </p>
                )}
              </div>

              <form id="booking-form" onSubmit={handleSubmitBooking} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                <section className="lg:col-span-12 rounded-2xl border border-emerald-100 bg-white p-3 space-y-2" aria-label="Lưu hành trình">
                  <div className="flex items-center justify-between flex-wrap gap-2"><div><h3 className="font-black text-xs text-emerald-900">Lưu lựa chọn hành trình</h3><p className="text-[11px] text-stone-600">Chỉ lưu tuyến, ngày và số ghế trong phiên trình duyệt; không lưu tên, điện thoại, địa chỉ hoặc thông tin thanh toán.</p></div><button type="button" disabled={bookingBusy} onClick={saveItinerary} className="min-h-[44px] px-3 rounded-xl border font-bold text-xs text-emerald-900">Lưu để đặt tiếp</button></div>
                  {savedItinerary&&<div className="flex flex-wrap gap-2 items-center"><span className="text-xs text-stone-700">{savedItinerary.outDate} · {savedItinerary.service==="charter"?"Bao xe":savedItinerary.outSeats+" ghế"}{savedItinerary.roundTrip?" · Khứ hồi":""}</span><button type="button" disabled={bookingBusy} onClick={restoreItinerary} className="min-h-[44px] px-3 rounded-xl bg-emerald-800 text-white font-bold text-xs">Dùng hành trình đã lưu</button><button type="button" disabled={bookingBusy} onClick={clearItinerary} className="min-h-[44px] px-2 text-xs underline">Xóa lựa chọn</button></div>}
                  {draftNotice&&<p role="status" className="text-xs text-emerald-800">{draftNotice}</p>}
                </section>
                {tripLoadError && serviceType !== "charter" && <div role="alert" className="lg:col-span-12 bg-amber-50 border border-amber-300 p-3 rounded-xl text-sm text-amber-900">{tripLoadError} <button type="button" onClick={() => setTripRefresh(n=>n+1)} className="underline font-bold">Tải lại lịch xe</button></div>}
                {bookingError && <div id="booking-error" role="alert" tabIndex={-1} className="lg:col-span-12 bg-red-50 border border-red-200 p-3 rounded-xl text-sm text-red-900">{bookingError}</div>}
                {serviceType !== "charter" && !outTrips.length && !tripLoadError && <div role="status" className="lg:col-span-12 p-3 rounded-xl bg-emerald-50 text-emerald-900">{liveTrips[serviceType+':'+outDate+':'+outDirection] ? 'Không có chuyến trong ngày đã chọn. Hãy đổi ngày đi hoặc liên hệ nhà xe.' : 'Đang tải lịch xe từ máy chủ…'}</div>}
                <div className="lg:col-span-8 space-y-4">
                  {/* BƯỚC 1 */}
                  <div className="bg-white rounded-3xl border border-stone-200 p-4 shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2">
                      <h2 className="text-sm font-black text-[#064E3B]">1. Chọn chuyến & khung giờ</h2>
                      {serviceType === 'limousine' && (
                        <button
                          type="button"
                          onClick={() => { if (!isRoundTrip) { setRetSeats(outSeats); setRetDate(retDate < outDate ? outDate : retDate); setRetTime(""); } setIsRoundTrip(v => !v); }}
                          className={`min-h-[34px] px-3 rounded-xl font-extrabold border ${
                            isRoundTrip ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-[#FAFAF7] text-stone-700 border-stone-300'
                          }`}
                        >
                          {isRoundTrip ? '✓ Khứ hồi (2 vé độc lập)' : '+ Thêm chiều về (Khứ hồi)'}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="font-bold text-stone-600 block mb-1">{serviceType === 'charter' ? 'Lộ trình bao xe' : 'Tuyến đường'}</label>
                        {serviceType === 'charter' ? (
                          <div className="w-full min-h-[40px] px-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 font-bold flex items-center">Theo điểm đón và điểm trả bạn nhập</div>
                        ) : (
                          <select value={outDirection} onChange={(e) => setOutDirection(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7] font-bold">
                            <option value="HN_MC">Hà Nội → Mộc Châu</option>
                            <option value="MC_HN">Mộc Châu → Hà Nội</option>
                          </select>
                        )}
                      </div>
                      <div>
                        <label className="font-bold text-stone-600 block mb-1">Ngày đi ({outCalc.peakLabel})</label>
                        <input
                          type="date"
                          min={TODAY}
                          value={outDate}
                          onChange={(e) => {
                            const nd = e.target.value < TODAY ? TODAY : e.target.value;
                            setOutDate(nd);
                            if (retDate < nd) setRetDate(nd);
                          }}
                          className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7] font-bold"
                        />
                      </div>
                      <div>
                        <label className="font-bold text-stone-600 block mb-1">{serviceType === 'charter' ? 'Dòng xe' : 'Số ghế'}</label>
                        {serviceType === 'charter' ? (
                          <select value={charterVehicle} onChange={(e) => setCharterVehicle(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7] font-bold">
                            <option>Xe 4 chỗ riêng</option>
                            <option>Xe 7 chỗ riêng</option>
                            <option>Limousine VIP 9–11 chỗ</option>
                            <option>Xe 16 chỗ riêng</option>
                          </select>
                        ) : (
                          <select value={outSeats} onChange={(e) => setOutSeats(Number(e.target.value))} className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7] font-bold">
                            {(serviceType === 'shared' ? [1,2,3,4,5,6] : [1,2,3,4,5,6,7,8,9]).map((n) => (
                              <option key={n} value={n}>{n} ghế</option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>

                    {serviceType === 'charter' && (
                      <div>
                        <label className="font-bold text-stone-600 block mb-1">Giờ khởi hành dự kiến</label>
                        <input type="time" value={outTime} onChange={(e) => setOutTime(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7] font-bold" />
                      </div>
                    )}
                    {serviceType !== 'charter' && (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="font-bold text-stone-600">Khung giờ chiều đi</span>
                          {serviceType === 'shared' && (
                            <div className="flex gap-1">
                              {[{ id: 'ALL', l: '24h' }, { id: 'NIGHT', l: '00–06h' }, { id: 'DAY', l: '07–17h' }, { id: 'EVENING', l: '18–23h' }].map((b) => (
                                <button key={b.id} type="button" onClick={() => setOutTimeBand(b.id)} className={`px-2 py-0.5 rounded-lg text-[10px] font-extrabold ${outTimeBand === b.id ? 'bg-[#064E3B] text-white' : 'bg-stone-100 text-stone-600'}`}>{b.l}</button>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                          {outTrips
                            .filter((t) => (serviceType === 'shared' ? filterBand(t.time, outTimeBand) : true))
                            .map((trip) => {
                              const past = isPastSlot(outDate, trip.time);
                              const choice=tripChoice(trip,outDate,outSeats,tripNow);const off=!choice.available||!!tripLoadError;
                              return (
                                <button
                                  key={trip.id}
                                  type="button"
                                  disabled={off}
                                  onClick={() => setOutTime(trip.time)}
                                  className={`min-h-[38px] rounded-xl border font-black transition ${
                                    off
                                      ? 'bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed'
                                      : outTime === trip.time
                                      ? 'bg-[#064E3B] border-[#064E3B] text-white'
                                      : 'bg-white border-stone-300 text-stone-800 hover:border-[#064E3B]'
                                  }`}
                                >
                                  {trip.time}
                                  <span className="block text-[9px] font-normal">{choice.label}</span>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    {serviceType!=="charter"&&!tripLoadError&&!canOut&&outTrips.length>0&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs space-y-1"><p className="font-bold">Chọn chuyến chiều đi đủ {outSeats} chỗ</p>{altOut.length?<div className="flex flex-wrap gap-2">{altOut.map(t=><button type="button" key={t.id} onClick={()=>{setOutTime(t.time);setOutTimeBand("ALL")}} className="min-h-[44px] rounded-lg bg-white border border-emerald-200 px-2 font-bold text-emerald-900">{t.time} · còn {t.remaining}</button>)}</div>:<p>Chưa có chuyến phù hợp trong ngày. Hãy thử đổi ngày hoặc số ghế.</p>}</div>}
                    {serviceType!=="charter"&&isRoundTrip&&!tripLoadError&&!canRet&&retTrips.length>0&&<div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs space-y-1"><p className="font-bold">Chọn chuyến về sau giờ đi, đủ {retSeats} chỗ</p>{altRet.length?<div className="flex flex-wrap gap-2">{altRet.map(t=><button type="button" key={t.id} onClick={()=>{setRetTime(t.time);setRetTimeBand("ALL")}} className="min-h-[44px] rounded-lg border bg-white px-2 font-bold text-emerald-900">{t.time} · còn {t.remaining}</button>)}</div>:<p>Hãy đổi ngày hoặc giờ chiều về.</p>}</div>}
                    {isRoundTrip && serviceType !== 'charter' && (
                      <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2.5">
                        <p className="font-black text-amber-950">Chiều về ({retDirectionAuto === 'HN_MC' ? 'Hà Nội → Mộc Châu' : 'Mộc Châu → Hà Nội'})</p>
                        <div className="grid grid-cols-2 gap-2">
                          <input type="date" min={outDate} value={retDate} onChange={(e) => setRetDate(e.target.value < outDate ? outDate : e.target.value)} className="min-h-[38px] px-3 rounded-xl border border-stone-300 bg-white font-bold" />
                          <select value={retSeats} onChange={(e) => setRetSeats(Number(e.target.value))} className="min-h-[38px] px-3 rounded-xl border border-stone-300 bg-white font-bold">
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <option key={n} value={n}>{n} ghế</option>)}
                          </select>
                        </div>
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                          {retTrips
                            .filter((t) => (serviceType === 'shared' ? filterBand(t.time, retTimeBand) : true))
                            .map((trip) => {
                              const choice=tripChoice(trip,retDate,retSeats,tripNow,Number.isFinite(afterOutbound)?afterOutbound:undefined);const off=!choice.available||!!tripLoadError;
                              return (
                                <button
                                  key={trip.id}
                                  type="button"
                                  disabled={off}
                                  onClick={() => setRetTime(trip.time)}
                                  className={`min-h-[36px] rounded-xl border font-black ${
                                    off ? 'bg-stone-100 text-stone-400' : retTime === trip.time ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-white border-stone-300'
                                  }`}
                                >
                                  {trip.time}<span className="block text-[9px] font-normal">{choice.label}</span>
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* BƯỚC 2: ĐIỂM ĐÓN / TRẢ TỰ ĐẢO CHIỀU */}
                  <div className="bg-white rounded-3xl border border-stone-200 p-4 shadow-sm space-y-3">
                    <h2 className="text-sm font-black text-[#064E3B] border-b border-stone-100 pb-2">2. Điểm đón & Điểm trả</h2>
                    {serviceType === 'charter' ? (
                      <div className="space-y-2">
                        <p className="text-xs text-stone-500">Không giới hạn Hà Nội – Mộc Châu. Bạn có thể nhập địa chỉ ở bất kỳ tỉnh/thành nào và ghi nhiều điểm theo thứ tự.</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <textarea rows={3} placeholder="Điểm đón: địa chỉ, tỉnh/thành phố; có thể ghi nhiều điểm..." value={charterPickup} onChange={(e) => setCharterPickup(e.target.value)} className="w-full min-h-[82px] p-3 rounded-xl border border-stone-300 bg-[#FAFAF7] resize-y" />
                          <textarea rows={3} placeholder="Điểm trả: địa chỉ, tỉnh/thành phố; có thể ghi nhiều điểm..." value={charterDropoff} onChange={(e) => setCharterDropoff(e.target.value)} className="w-full min-h-[82px] p-3 rounded-xl border border-stone-300 bg-[#FAFAF7] resize-y" />
                        </div>
                      </div>
                    ) : (
                      (() => {
                        const hnFirst = outDirection === 'HN_MC';
                        const hnBox = (
                          <div key="hn" className="p-3 rounded-2xl bg-[#FAFAF7] border border-stone-200 space-y-2">
                            <p className="font-black text-[#064E3B]">{hnFirst ? 'Điểm đón tại Hà Nội / Sân bay / Tỉnh' : 'Điểm trả tại Hà Nội / Sân bay / Tỉnh'}</p>
                            <div className="flex flex-wrap gap-1.5">
                              {(serviceType === 'shared'
                                ? [
                                    { id: 'HN_DOOR', l: 'Nội thành HN tận nơi (0đ)' },
                                    { id: 'AIRPORT', l: 'Sân bay Nội Bài (450k/khách)' },
                                    { id: 'PROVINCE', l: 'Tỉnh khác (Admin báo phí)' },
                                  ]
                                : [
                                    { id: 'FIXED', l: 'Ngõ 90 Nguyễn Tuân (0đ)' },
                                    { id: 'HN_DOOR', l: 'Nội thành HN (+50k/ghế)' },
                                    { id: 'AIRPORT', l: 'Sân bay Nội Bài (450k/khách)' },
                                    { id: 'PROVINCE', l: 'Tỉnh khác (Admin báo phí)' },
                                  ]
                              ).map((o) => (
                                <button key={o.id} type="button" onClick={() => setOutHnMode(o.id)} className={`min-h-[34px] px-2.5 rounded-xl font-extrabold border ${outHnMode === o.id ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-white border-stone-300 text-stone-700'}`}>
                                  {o.l}
                                </button>
                              ))}
                            </div>
                            {outHnMode === 'HN_DOOR' && (
                              <div className="space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  <select value={outHnDistrict} onChange={(e) => setOutHnDistrict(e.target.value)} className="min-h-[38px] px-3 rounded-xl border border-stone-300 bg-white font-bold">
                                    {HN_DISTRICTS.map((d) => <option key={d} value={d}>Quận {d}</option>)}
                                  </select>
                                  <input type="text" placeholder="Số nhà, ngõ, đường..." value={outHnAddress} onChange={(e) => setOutHnAddress(e.target.value)} className="sm:col-span-2 min-h-[38px] px-3 rounded-xl border border-stone-300 bg-white" />
                                </div>
                                {serviceType === 'limousine' && (
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <button type="button" onClick={() => { setOutHnUnknownKm(false); setOutHnKm('4'); }} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${!outHnUnknownKm && Number(outHnKm) <= 5 ? 'bg-emerald-100 border-emerald-400 text-[#064E3B]' : 'bg-white border-stone-300'}`}>Gần Ngõ 90 (≤ 5km)</button>
                                    <button type="button" onClick={() => setOutHnUnknownKm(true)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${outHnUnknownKm ? 'bg-amber-100 border-amber-400 text-amber-900' : 'bg-white border-stone-300'}`}>Chưa rõ km (Admin báo)</button>
                                    {!outHnUnknownKm && (
                                      <input type="number" min="1" max="40" value={outHnKm} onChange={(e) => setOutHnKm(e.target.value)} className="w-20 min-h-[30px] px-2 rounded-lg border border-stone-300 bg-white font-bold" />
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                            {outHnMode === 'PROVINCE' && (
                              <input type="text" placeholder="Nhập Tỉnh/Thành phố & địa chỉ..." value={outProvince} onChange={(e) => setOutProvince(e.target.value)} className="w-full min-h-[38px] px-3 rounded-xl border border-amber-300 bg-white" />
                            )}
                          </div>
                        );

                        const mcBox = (
                          <div key="mc" className="p-3 rounded-2xl bg-[#FAFAF7] border border-stone-200 space-y-2">
                            <p className="font-black text-[#064E3B]">{hnFirst ? 'Điểm trả tại Mộc Châu' : 'Điểm đón tại Mộc Châu'}</p>
                            <div className="flex flex-wrap gap-1.5">
                              {[
                                { id: 'MC_CENTER', l: 'Trung tâm Mộc Châu (Miễn phí)' },
                                { id: 'MC_OUTSIDE', l: 'Ngoài trung tâm (Admin kiểm tra)' },
                              ].map((o) => (
                                <button key={o.id} type="button" onClick={() => setOutMcMode(o.id)} className={`min-h-[34px] px-2.5 rounded-xl font-extrabold border ${outMcMode === o.id ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-white border-stone-300 text-stone-700'}`}>
                                  {o.l}
                                </button>
                              ))}
                            </div>
                            <input list="mc-sugg" type="text" value={outMcAddress} onChange={(e) => setOutMcAddress(e.target.value)} placeholder="Tên Homestay / Khách sạn tại Mộc Châu..." className="w-full min-h-[38px] px-3 rounded-xl border border-stone-300 bg-white" />
                            <datalist id="mc-sugg">{MC_SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
                          </div>
                        );

                        return hnFirst ? [hnBox, mcBox] : [mcBox, hnBox];
                      })()
                    )}
                  </div>

                  {/* BƯỚC 3: THÔNG TIN HÀNH KHÁCH & XÁC THỰC NGẪU NHIÊN */}
                  <div className="bg-white rounded-3xl border border-stone-200 p-4 shadow-sm space-y-3">
                    <h2 className="text-sm font-black text-[#064E3B] border-b border-stone-100 pb-2">3. Thông tin hành khách & Xác thực</h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input type="text" aria-label="Họ và tên hành khách" autoComplete="name" placeholder="Họ và tên *" value={passengerName} onChange={(e) => setPassengerName(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7]" />
                      <input type="tel" aria-label="Số điện thoại hành khách" autoComplete="tel" inputMode="tel" placeholder="Số điện thoại (Zalo) *" value={passengerPhone} onChange={(e) => setPassengerPhone(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7]" />
                    </div>
                    {serviceType !== 'charter' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="flex gap-1.5">
                          <input type="text" placeholder="Mã khuyến mãi (VD: QTNHOM4)..." value={promoInput} onChange={(e) => setPromoInput(e.target.value.toUpperCase())} className="flex-1 min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7] uppercase font-bold" />
                          <button
                            type="button"
                            onClick={() => {
                              const f = memberCoupons.find(p=>p.code.toUpperCase()===promoInput.trim().toUpperCase());
                              if (!f) return showToast('error', 'Mã khuyến mãi không hợp lệ.');
                              if(selectedVoucher) return showToast('error','Bỏ voucher điểm trước khi dùng mã ưu đãi.');
                              setAppliedPromo(f.code);
                              showToast('success', `Đã áp dụng mã ${f.code}!`);
                            }}
                            className="min-h-[40px] px-3 rounded-xl bg-stone-900 text-white font-extrabold"
                          >
                            Áp dụng
                          </button>
                        </div>
                        <select value={selectedVoucher} onChange={(e) => setSelectedVoucher(e.target.value)} className="min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7] font-bold">
                          <option value="">{memberWallet?.ready ? '-- Chọn Voucher Hội viên --' : '-- Đăng nhập / đối soát ví để dùng Voucher --'}</option>
                          {(memberWallet?.vouchers || []).filter(v=>v.status==='available').map((v) => (
                            <option key={v.code} value={v.code}>{v.code} (-{formatVND(v.value)})</option>
                          ))}
                        </select>
                      </div>
                    )}
                    <input type="text" placeholder="Ghi chú hành lý, trẻ em..." value={passengerNote} onChange={(e) => setPassengerNote(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 bg-[#FAFAF7]" />
                    <div className="p-3 rounded-2xl bg-[#FAFAF7] border border-stone-200 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-stone-800">Xác thực nhanh: {captcha.a} + {captcha.b} = ?</span>
                        <button type="button" onClick={() => setCaptcha((c) => randomCaptcha(c.a, c.b))} className="text-[11px] font-extrabold text-[#064E3B] inline-flex items-center gap-1">
                          <RefreshCw className="w-3.5 h-3.5" /> Đổi phép tính
                        </button>
                      </div>
                      <input type="number" placeholder="Nhập kết quả..." value={captchaInput} onChange={(e) => setCaptchaInput(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl border border-stone-300 bg-white font-bold" />
                    </div>
                  </div>
                </div>

                {/* CỘT PHẢI: TÓM TẮT CHI PHÍ */}
                <div className="lg:col-span-4 bg-white rounded-3xl border border-stone-200 p-4 shadow-sm space-y-3 lg:sticky lg:top-16">
                  <h3 className="text-sm font-black text-[#064E3B] border-b border-stone-100 pb-2">Tóm tắt chi phí</h3>
                  {serviceType === 'charter' ? (
                    <button type="submit" disabled={bookingBusy} className="w-full min-h-[44px] rounded-2xl bg-[#064E3B] text-white font-black disabled:opacity-50">
                      Gửi yêu cầu báo giá Bao xe
                    </button>
                  ) : (
                    <>
                      <div className="space-y-1.5 text-stone-700">
                        <div className="flex justify-between"><span>Chiều đi ({outSeats} ghế):</span><strong>{formatVND(outCalc.base + outCalc.surcharge)}</strong></div>
                        {isRoundTrip && <div className="flex justify-between"><span>Chiều về ({retSeats} ghế):</span><strong>{formatVND(retCalc.base + retCalc.surcharge)}</strong></div>}
                        {promoCut + voucherCut > 0 && <div className="flex justify-between text-[#064E3B] font-bold"><span>Giảm giá:</span><strong>-{formatVND(promoCut + voucherCut)}</strong></div>}
                      </div>
                      <div className="p-3 rounded-2xl bg-[#FAFAF7] border border-stone-200 space-y-1">
                        <div className="flex justify-between"><span>Tổng tiền vé:</span><strong className="text-sm">{formatVND(finalTotal)}</strong></div>
                        <div className="flex justify-between text-[#064E3B] font-extrabold"><span>Tiền cọc (50%):</span><strong className="text-sm">{formatVND(deposit50)}</strong></div>
                        <div className="flex justify-between text-amber-900 font-bold pt-1 border-t border-stone-200"><span>Còn lại thanh toán:</span><strong>{formatVND(remaining50)}</strong></div>
                      </div>
                      <button type="submit" disabled={bookingBusy || (serviceType !== "charter" && (!canOut||!canRet||!!tripLoadError))} className="w-full min-h-[46px] rounded-2xl bg-[#064E3B] hover:bg-emerald-900 text-white font-black text-sm disabled:opacity-50">
                        {bookingBusy ? 'Đang lưu vé trên máy chủ…' : 'Đặt vé & Thanh toán cọc 50%'}
                      </button>
                    </>
                  )}
                </div>
              </form>

              {/* STICKY BOTTOM BAR TRÊN MOBILE KHI ĐẶT VÉ */}
              {serviceType !== 'charter' && (
                <div className="fixed bottom-14 left-0 right-0 z-20 md:hidden bg-white/95 backdrop-blur border-t border-stone-200 px-3 py-2 flex items-center justify-between gap-2 shadow-lg">
                  <div>
                    <p className="text-[10px] text-stone-500 font-bold">Tổng: {formatVND(finalTotal)}</p>
                    <p className="text-xs font-black text-[#064E3B]">Cọc 50%: {formatVND(deposit50)}</p>
                  </div>
                  <button
                    type="submit"
                    form="booking-form"
                    disabled={bookingBusy||!canOut||!canRet||!!tripLoadError}
                    className="min-h-[44px] px-5 rounded-xl bg-[#064E3B] text-white font-black text-xs disabled:opacity-50"
                  >
                    {bookingBusy?"Đang tạo vé…":"Đặt vé ngay"}
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      )}

      {/* =============================================================== */}
      {/* TAB 3: KHÁM PHÁ • DỊCH VỤ • TRAVEL PLAN • CHECK UY TÍN          */}
      {/* =============================================================== */}
      {['explore','travel_plan','trust_check'].includes(activeTab) && (
        <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-3 space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'services', title: 'Khám phá Mộc Châu', sub: 'Ăn gì · Chơi gì · Ở đâu' },
              { id: 'plan', title: 'Lịch trình của tôi', sub: 'Travel Plan · Kế hoạch chuyến đi' },
              { id: 'trust', title: 'Đối tác uy tín', sub: 'Tra cứu thông tin xác nhận' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {setExploreSubTab(s.id);switchTab(s.id==='plan'?'travel_plan':s.id==='trust'?'trust_check':'explore')}}
                className={`p-3 rounded-2xl border text-left transition ${
                  (activeTab==='travel_plan'?'plan':activeTab==='trust_check'?'trust':'services') === s.id ? 'bg-[#064E3B] text-white border-[#064E3B] shadow-sm' : 'bg-white border-stone-200 text-stone-800'
                }`}
              >
                <p className="font-black text-xs sm:text-sm">{s.title}</p>
                <p className={`text-[10px] ${(activeTab==='travel_plan'?'plan':activeTab==='trust_check'?'trust':'services') === s.id ? 'text-emerald-200' : 'text-stone-500'}`}>{s.sub}</p>
              </button>
            ))}
          </div>

          {/* 3A: DỊCH VỤ & LƯU TRÚ (KHÔNG CÓ STK TỰ BỊA) */}
          {activeTab === 'explore' && <Suspense fallback={<div role="status" className="p-4 text-sm">Đang tải Khám phá…</div>}><ExplorePanel ecosystem={ecosystem} managedDestinations={managedDestinations} exploreError={exploreError} serviceCat={serviceCat} setServiceCat={selectExploreCategory} exploreQuery={exploreQuery} setExploreQuery={setExploreQuery} exploreFilters={exploreFilters} setExploreFilters={setExploreFilters} exploreFavorites={exploreFavorites} toggleFavorite={toggleFavorite} favoriteError={favoriteError} banners={appearance.exploreBanners} zalo={customerContact.zalo} saveCatalogPlaces={saveCatalogPlaces} notify={message=>showToast('success',message)} switchTab={switchTab} handleSelectService={handleSelectService} requestService={setServiceRequest}/></Suspense>}
          {/* 3B: TRAVEL PLAN MỘC CHÂU (PASTEL MOBILE APP • THÊM/SỬA/XÓA • LƯỚI 3×3 • STORY 9:16) */}
          {activeTab === 'travel_plan' && (
            <div className="max-w-3xl mx-auto space-y-3">
              <p className="text-xs text-stone-600">Lịch trình lưu trên trình duyệt này; ảnh riêng lưu IndexedDB trên thiết bị, không gửi máy chủ. {planSaveError?"Không lưu được thay đổi; hãy sao chép lịch trình trước khi đóng trang.":"Không đồng bộ giữa các thiết bị."}</p>
              {/* HEADER PASTEL ĐẾM NGƯỢC */}
              <div className="rounded-3xl bg-gradient-to-br from-emerald-50 via-amber-50 to-rose-50 border border-emerald-200 p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#064E3B] text-white text-[10px] font-black">
                    ⏳ {daysLeft}
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        downloadStory916PNG(plan, daysLeft);
                        showToast('success', 'Đã xuất ảnh tóm tắt Story 9:16. Dùng Copy gửi Zalo để chia sẻ lịch đầy đủ.');
                      }}
                      className="min-h-[34px] px-3 rounded-xl bg-[#064E3B] text-white font-black text-[11px] inline-flex items-center gap-1"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Story tóm tắt 9:16
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const txt = `${plan.tripTitle} (${formatDisplayDate(plan.startDate)} • ${plan.peopleCount} người)\n` +
                          plan.days.map((d) => `\n${d.title}\n` + d.items.map((i) => `- ${i.time}: ${i.title}`).join('\n')).join('\n') +
                          `\n\nDự toán: ${formatVND(planTotalBudget)} (~${formatVND(Math.round(planTotalBudget / Math.max(1, plan.peopleCount)))}/người)\nĐặt xe QT Limousine tại xedimocchau.com`;
                        copyOneTap('plan', txt, 'Lịch trình gửi nhóm Zalo');
                      }}
                      className="min-h-[34px] px-3 rounded-xl bg-white border border-stone-300 font-bold text-[11px] inline-flex items-center gap-1"
                    >
                      <Copy className="w-3.5 h-3.5" /> Copy gửi Zalo
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={plan.tripTitle}
                  onChange={(e) => setPlan((p) => ({ ...p, tripTitle: e.target.value }))}
                  className="w-full text-base sm:text-lg font-black text-stone-900 bg-transparent border-b border-dashed border-stone-300 focus:outline-none pb-1"
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="bg-white/80 rounded-2xl p-2 border border-white">
                    <span className="text-[10px] text-stone-500 block font-bold">Ngày đi</span>
                    <input type="date" value={plan.startDate} onChange={(e) => setPlan((p) => ({ ...p, startDate: e.target.value }))} className="w-full font-black text-xs bg-transparent" />
                  </div>
                  <div className="bg-white/80 rounded-2xl p-2 border border-white">
                    <span className="text-[10px] text-stone-500 block font-bold">Ngày về (theo số ngày)</span><p className="font-black text-xs">{travelStatus.end?formatDisplayDate(travelStatus.end):'—'}</p></div><div className="bg-white/80 rounded-2xl p-2 border border-white"><span className="text-[10px] text-stone-500 block font-bold">Số người</span>
                    <input type="number" min="1" max="30" value={plan.peopleCount} onChange={(e) => setPlan((p) => ({ ...p, peopleCount: Math.max(1, Math.min(30,Math.floor(Number(e.target.value)||1))) }))} className="w-full font-black text-xs bg-transparent" />
                  </div>
                  <div className="bg-white/80 rounded-2xl p-2 border border-white">
                    <span className="text-[10px] text-stone-500 block font-bold">Bình quân/người</span>
                    <p className="font-black text-xs text-[#064E3B]">{formatVND(Math.round(planTotalBudget / Math.max(1, plan.peopleCount)))}</p>
                  </div>
                </div>
              </div>

              {/* 4 TAB CON CỦA TRAVEL PLAN */}
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { id: 'today', label: 'Hôm nay' },
                  { id: 'schedule', label: 'Lịch trình' },
                  { id: 'content', label: 'Nội dung' },
                  { id: 'prep', label: 'Chuẩn bị' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPlanTab(t.id)}
                    className={`min-h-[38px] rounded-2xl font-black border ${
                      planTab === t.id ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-white border-stone-200 text-stone-700'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {planTab === 'today' && (
                <div className="space-y-3"><div className="grid grid-cols-2 gap-2">{[{label:'Chuẩn bị hành lý',p:prepProgress},{label:'Hoạt động hoàn thành',p:activityProgress}].map(({label,p})=><div key={label} className="rounded-2xl border bg-white p-3 space-y-2"><p className="font-bold">{label}</p><p className="text-xs">{p.done}/{p.total} {p.total?'· '+p.percent+'%':'· Chưa có mục'}</p><div className="h-2 bg-stone-100 rounded-full"><div className="h-2 rounded-full bg-emerald-600" style={{width:p.percent+'%'}}/></div></div>)}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { title: Number(plan.peopleCount)>9?'Tư vấn bao xe riêng':'Vé xe QT Limousine', sub: 'Chuyển ngày đi/về · kiểm tra chỗ thật', cls: 'bg-emerald-50 border-emerald-200', onClick: () => {const draft=tripBookingDraft(plan.startDate,plan.days.length,Number(plan.peopleCount),vietnamDay());if(!draft){showToast('error','Kiểm tra ngày đi và số người; không chuyển lịch đã qua sang ngày khác.');return;}switchTab('booking');handleSelectService(draft.service);setOutDirection('HN_MC');setIsRoundTrip(draft.roundTrip);setOutDate(draft.outDate);setRetDate(draft.retDate);setOutTime('');setRetTime('');if(draft.service==='limousine'){setOutSeats(draft.people);setRetSeats(draft.people);}else{setPassengerNote('Nhóm '+draft.people+' người; ngày đi '+draft.outDate+'; ngày về '+draft.retDate+'. Cần tư vấn xe phù hợp.');}setTripRefresh(n=>n+1); } },
                      { title: 'Checklist Hành lý', sub: `${plan.checklist.filter((c) => c.done).length}/${plan.checklist.length} món xong`, cls: 'bg-amber-50 border-amber-200', onClick: () => { setPlanTab('prep'); setPlanPrepSub('checklist'); } },
                      { title: 'Lên Outfit từng ngày', sub: `${plan.outfits.length} bộ trang phục`, cls: 'bg-rose-50 border-rose-200', onClick: () => { setPlanTab('prep'); setPlanPrepSub('outfit'); } },
                      { title: 'Nội dung & góc chụp', sub: `${plan.contentIdeas.length} ý tưởng + lưới 3×3`, cls: 'bg-purple-50 border-purple-200', onClick: () => setPlanTab('content') },
                      { title: 'Ví tiền & Ngân sách', sub: formatVND(planTotalBudget), cls: 'bg-sky-50 border-sky-200', onClick: () => { setPlanTab('prep'); setPlanPrepSub('budget'); } },
                      { title:'Nơi lưu trú',sub:(plan.stays||[]).length+' nơi đã lưu',cls:'bg-rose-50 border-rose-200',onClick:()=>{setPlanTab('prep');setPlanPrepSub('stay')} },
                      { title:'Thời tiết',sub:'Dự báo đang cập nhật',cls:'bg-sky-50 border-sky-200',onClick:()=>{switchTab('home');requestAnimationFrame(()=>document.getElementById('home-weather')?.scrollIntoView({block:'start'}))} },
                      { title:'Bản đồ',sub:'Xem địa điểm trên bản đồ',cls:'bg-emerald-50 border-emerald-200',onClick:()=>switchTab('map') },
                      { title: 'Khẩn cấp Mộc Châu', sub: `Zalo ${BRAND.zaloPhone} • 113/115`, cls: 'bg-stone-100 border-stone-200', onClick: () => { setPlanTab('prep'); setPlanPrepSub('emergency'); } },
                    ].map((tile) => (
                      <button key={tile.title} type="button" onClick={tile.onClick} className={`p-3 rounded-2xl border text-left ${tile.cls}`}>
                        <p className="font-black text-stone-900">{tile.title}</p>
                        <p className="text-[10px] text-stone-600 mt-0.5">{tile.sub}</p>
                      </button>
                    ))}
                  </div>
                  <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-2">
                    <div className="flex justify-between items-center">
                      <p className="font-black text-[#064E3B]">{travelStatus.label.startsWith('Còn')?'Xem trước':travelStatus.label==='Chuyến đi đã kết thúc'?'Ngày cuối':'Lịch trong ngày'} · {activePlanDay?.title} · {(planDate(plan.startDate,travelStatus.index)?formatDisplayDate(planDate(plan.startDate,travelStatus.index)):'Chưa chọn ngày')}</p>
                      <button type="button" onClick={() => setPlanTab('schedule')} className="text-[11px] font-bold text-[#064E3B] underline">Sửa lịch →</button>
                    </div>
                    {!activePlanDay?.items?.length&&<p className="text-xs text-stone-600">Chưa có hoạt động. Chọn Sửa lịch để thêm kế hoạch của bạn.</p>}
                    {sortPlanItems<PlanActivity>(activePlanDay?.items || []).map((it) => (
                      <div key={it.id} className="flex gap-2.5 items-start py-1 border-b border-stone-100 last:border-0">
                        <span className="px-2 py-0.5 rounded-lg bg-emerald-50 text-[#064E3B] font-black shrink-0">{it.time}</span>
                        <div>
                          <p className="font-bold text-stone-900">{it.done?'✓ ':''}{it.title}</p>
                          {it.note && <p className="text-[10px] text-stone-500">{it.note}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {planTab === 'schedule' && (
                <div className="space-y-3">
                  <div className="flex gap-1.5">
                    {[{ id: 'days', l: 'Theo ngày' }, { id: 'spots', l: 'Điểm muốn đến' }, { id: 'foods', l: 'Ăn uống' }].map((s) => (
                      <button key={s.id} type="button" onClick={() => setPlanScheduleSub(s.id)} className={`px-3 py-1.5 rounded-xl font-extrabold border ${planScheduleSub === s.id ? 'bg-stone-900 text-white' : 'bg-white border-stone-200'}`}>{s.l}</button>
                    ))}
                  </div>

                  {planScheduleSub === 'days' && (
                    <div className="space-y-3">
                      {plan.days.map((d,dayIndex) => (
                        <div key={d.day} className="bg-white rounded-3xl border border-stone-200 p-4 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-black text-[#064E3B]">Ngày {dayIndex+1} · {(planDate(plan.startDate,dayIndex)?formatDisplayDate(planDate(plan.startDate,dayIndex)):'Chưa chọn ngày')}</p><div className="flex gap-1"><button type="button" aria-label={'Chuyển ngày '+(dayIndex+1)+' lên'} disabled={dayIndex===0} onClick={()=>{setEditingPlanItem(null);setPlan(p=>({...p,days:movePlanDay(p.days,dayIndex,-1)}))}} className="min-h-[44px] px-3 border rounded-xl disabled:opacity-30">↑</button><button type="button" aria-label={'Chuyển ngày '+(dayIndex+1)+' xuống'} disabled={dayIndex===plan.days.length-1} onClick={()=>{setEditingPlanItem(null);setPlan(p=>({...p,days:movePlanDay(p.days,dayIndex,1)}))}} className="min-h-[44px] px-3 border rounded-xl disabled:opacity-30">↓</button></div>{plan.days.length>1&&d.day===plan.days[plan.days.length-1].day&&<button type="button" onClick={()=>{if(d.items.length&&!window.confirm("Xóa ngày cuối và các hoạt động trong ngày?"))return;setPlan(p=>({...p,days:p.days.filter(x=>x.day!==d.day)}));setNewPlanItem(p=>({...p,day:1}));}} className="min-h-[44px] text-rose-700 text-xs font-bold">Xóa ngày cuối</button>}</div>
                          {sortPlanItems<PlanActivity>(d.items).map((it) =>
                            editingPlanItem?.id === it.id ? (
                              <div key={it.id} className="p-2.5 rounded-2xl bg-emerald-50 space-y-2">
                                <div className="grid grid-cols-3 gap-2">
                                  <input type="time" aria-label="Giờ bắt đầu" value={editingPlanItem.time} onChange={(e) => setEditingPlanItem({ ...editingPlanItem, time: e.target.value })} className="px-2 py-1.5 rounded-lg border bg-white font-bold" />
                                  <input value={editingPlanItem.title} onChange={(e) => setEditingPlanItem({ ...editingPlanItem, title: e.target.value })} className="col-span-2 px-2 py-1.5 rounded-lg border bg-white" />
                                </div>
                                <div className="grid grid-cols-2 gap-2"><label>Giờ kết thúc<input type="time" value={editingPlanItem.endTime||''} onChange={e=>setEditingPlanItem({...editingPlanItem,endTime:e.target.value})} className="w-full min-h-[44px] border rounded-xl"/></label><label>Loại hoạt động<select value={editingPlanItem.category||'Khác'} onChange={e=>setEditingPlanItem({...editingPlanItem,category:e.target.value})} className="w-full min-h-[44px] border rounded-xl">{PLAN_ACTIVITY_TYPES.map(x=><option key={x}>{x}</option>)}</select></label><label>Chi phí dự kiến (đ)<input type="number" min="0" max="1000000000" value={editingPlanItem.cost??''} onChange={e=>setEditingPlanItem({...editingPlanItem,cost:e.target.value===''?null:Number(e.target.value)})} className="w-full min-h-[44px] border rounded-xl"/></label></div><input value={editingPlanItem.note} onChange={(e) => setEditingPlanItem({ ...editingPlanItem, note: e.target.value })} placeholder="Ghi chú..." className="w-full px-2 py-1.5 rounded-lg border bg-white" />
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if(!validActivity(editingPlanItem)){showToast('error','Kiểm tra tên, giờ và chi phí hoạt động.');return;}
                                      setPlan((p) => ({
                                        ...p,
                                        days: p.days.map((dayObj) =>
                                          dayObj.day === d.day
                                            ? { ...dayObj, items: sortPlanItems(dayObj.items.map((x) => (x.id === it.id ? editingPlanItem : x))) }
                                            : dayObj
                                        ),
                                      }));
                                      setEditingPlanItem(null);
                                    }}
                                    className="px-3 py-1 rounded-lg bg-[#064E3B] text-white font-bold"
                                  >
                                    Lưu
                                  </button>
                                  <button type="button" onClick={() => setEditingPlanItem(null)} className="px-3 py-1 rounded-lg bg-white border">Hủy</button>
                                </div>
                              </div>
                            ) : (
                              <div key={it.id} className="flex items-start justify-between gap-2 p-2.5 rounded-2xl bg-[#FAFAF7] border border-stone-100">
                                <div className="flex gap-2">
                                  <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-[#064E3B] font-black h-fit">{it.time}{it.endTime?'–'+it.endTime:''}</span>
                                  <div>
                                    <p className={'font-bold '+(it.done?'line-through text-stone-500':'text-stone-900')}>{it.title}</p><p className="text-[10px] text-emerald-800">{it.category||'Khác'}{typeof it.cost==='number'?' · Dự kiến '+formatVND(it.cost):''}</p>
                                    {it.note && <p className="text-[10px] text-stone-500">{it.note}</p>}
                                  </div>
                                </div>
                                <div className="flex gap-1 shrink-0">
                                  <button type="button" aria-label={it.done?'Bỏ hoàn thành':'Đánh dấu hoàn thành'} aria-pressed={!!it.done} onClick={()=>setPlan(p=>({...p,days:p.days.map(day=>day.day===d.day?{...day,items:day.items.map(x=>x.id===it.id?{...x,done:!x.done}:x)}:day)}))} className="min-h-[44px] px-2 rounded-xl border text-emerald-800">{it.done?'✓':'○'}</button><button type="button" onClick={() => setEditingPlanItem({ ...it })} className="p-1.5 rounded-lg bg-white border border-stone-200 text-stone-600"><Edit3 className="w-3.5 h-3.5" /></button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPlan((p) => ({
                                        ...p,
                                        days: p.days.map((dayObj) =>
                                          dayObj.day === d.day ? { ...dayObj, items: dayObj.items.filter((x) => x.id !== it.id) } : dayObj
                                        ),
                                      }))
                                    }
                                    className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      ))}

                      <button type="button" disabled={plan.days.length>=30} onClick={()=>setPlan(p=>{const day=nextPlanDay(p.days);return {...p,days:[...p.days,{day,title:"Ngày "+day,items:[]}]}})} className="min-h-[44px] px-3 rounded-xl border font-bold">+ Thêm ngày</button>
                      {/* THÊM HOẠT ĐỘNG MỚI */}
                      <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-2">
                        <p className="font-black text-[#064E3B]">+ Thêm mốc lịch trình mới</p>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <select value={newPlanItem.day} onChange={(e) => setNewPlanItem({ ...newPlanItem, day: Number(e.target.value) })} className="min-h-[38px] px-2.5 rounded-xl border bg-[#FAFAF7] font-bold">
                            {plan.days.map((d) => <option key={d.day} value={d.day}>Ngày {d.day}</option>)}
                          </select>
                          <input type="time" value={newPlanItem.time} onChange={(e) => setNewPlanItem({ ...newPlanItem, time: e.target.value })} className="min-h-[38px] px-2.5 rounded-xl border bg-[#FAFAF7] font-bold" />
                          <input type="text" placeholder="Tên hoạt động..." value={newPlanItem.title} onChange={(e) => setNewPlanItem({ ...newPlanItem, title: e.target.value })} className="sm:col-span-2 min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7]" />
                        </div><div className="grid grid-cols-2 gap-2"><label>Giờ kết thúc (tùy chọn)<input type="time" value={newPlanItem.endTime} onChange={e=>setNewPlanItem(p=>({...p,endTime:e.target.value}))} className="w-full min-h-[44px] rounded-xl border px-2"/></label><label>Loại hoạt động<select value={newPlanItem.category} onChange={e=>setNewPlanItem(p=>({...p,category:e.target.value}))} className="w-full min-h-[44px] rounded-xl border px-2">{PLAN_ACTIVITY_TYPES.map(x=><option key={x}>{x}</option>)}</select></label><label>Chi phí dự kiến (đ)<input type="number" min="0" max="1000000000" value={newPlanItem.cost} onChange={e=>setNewPlanItem(p=>({...p,cost:e.target.value}))} className="w-full min-h-[44px] rounded-xl border px-2"/></label><label>Ghi chú<input value={newPlanItem.note} onChange={e=>setNewPlanItem(p=>({...p,note:e.target.value}))} className="w-full min-h-[44px] rounded-xl border px-2"/></label></div>
                        <button
                          type="button"
                          onClick={() => {
                            const cost=newPlanItem.cost===''?null:Number(newPlanItem.cost);if(!validActivity({...newPlanItem,cost})||!plan.days.some(d=>d.day===newPlanItem.day)){showToast('error','Kiểm tra tên, ngày, giờ và chi phí.');return;}
                            setPlan((p) => ({
                              ...p,
                              days: p.days.map((d) =>
                                d.day === newPlanItem.day
                                  ? { ...d, items: [...d.items, { id: planId(), time: newPlanItem.time,endTime:newPlanItem.endTime,category:newPlanItem.category,cost,done:false, title: newPlanItem.title.trim(), note: newPlanItem.note.trim() }].sort((a, b) => a.time.localeCompare(b.time)) }
                                  : d
                              ),
                            }));
                            setNewPlanItem({ ...newPlanItem, title: '',note:'',endTime:'',cost:'' });
                            showToast('success', 'Đã thêm vào lịch trình!');
                          }}
                          className="min-h-[38px] px-4 rounded-xl bg-[#064E3B] text-white font-black"
                        >
                          Thêm vào ngày {newPlanItem.day}
                        </button>
                      </div>
                    </div>
                  )}

                  {planScheduleSub === 'spots' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="sm:col-span-2 rounded-xl border bg-white p-3 space-y-2"><p className="font-black">Thêm điểm muốn đến</p><div className="flex flex-wrap gap-2"><button type="button" onClick={()=>switchTab('explore')} className="min-h-[44px] px-3 border rounded-xl">Chọn từ Khám phá</button><button type="button" disabled={mapImportBusy} onClick={()=>void importMapPlaces()} className="min-h-[44px] px-3 bg-emerald-900 rounded-xl text-white disabled:opacity-40">{mapImportBusy?'Đang đối chiếu…':'Nhập điểm đã chọn trên bản đồ'}</button></div>{mapImportNotice&&<p role="status" className="text-xs">{mapImportNotice}</p>}<p className="text-xs text-stone-600">Tên từ danh mục công khai hoặc do bạn nhập; không tự điền giá vé, ảnh hay giờ mở cửa.</p><select aria-label="Chọn điểm từ danh mục" value="" onChange={e=>{const d=managedDestinations.find(x=>x.id===e.target.value);if(d)saveCatalogPlaces([{sourceKey:'destination:'+d.id,name:d.name,area:d.area||'',category:'Tham quan',...(coordinates(d)||{})}])}} className="w-full min-h-[44px] border rounded-xl"><option value="">Chọn tên điểm từ danh mục</option>{managedDestinations.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select><input aria-label="Tên điểm đến" placeholder="Tên điểm đến" value={newSpot.name} onChange={e=>setNewSpot(p=>({...p,name:e.target.value}))} className="w-full min-h-[44px] border rounded-xl px-2"/><input placeholder="Địa chỉ / ghi chú" value={newSpot.area} onChange={e=>setNewSpot(p=>({...p,area:e.target.value}))} className="w-full min-h-[44px] border rounded-xl px-2"/><button type="button" onClick={()=>addSpotToPlan(newSpot.name,newSpot.area)} className="min-h-[44px] bg-emerald-900 text-white rounded-xl px-3">Thêm điểm</button><button type="button" onClick={()=>switchTab("map")} className="min-h-[44px] px-3 underline">Mở bản đồ du lịch</button></div>
                      <label className="sm:col-span-2 text-xs font-bold">Thêm vào ngày <select value={newPlanItem.day} onChange={e=>setNewPlanItem(p=>({...p,day:Number(e.target.value)}))} className="min-h-[44px] border rounded-xl px-2">{plan.days.map(d=><option key={d.day} value={d.day}>{d.title}</option>)}</select> <input aria-label="Giờ tham quan" type="time" value={newPlanItem.time} onChange={e=>setNewPlanItem(p=>({...p,time:e.target.value}))} className="min-h-[44px] border rounded-xl px-2"/></label>{plan.spots.map((sp) => (
                        <div key={sp.id} className="bg-white rounded-2xl border border-stone-200 p-3.5 space-y-1.5">
                          <div className="flex justify-between items-start gap-2">
                            <p className="font-black text-stone-900">{sp.name}</p>
                            <span className="text-[10px] font-bold text-[#064E3B] bg-emerald-50 px-2 py-0.5 rounded-lg">{sp.cost?"Giá chưa xác minh":"Chưa có giá"}</span>
                          </div>
                          <button type="button" onClick={()=>setPlan(p=>({...p,spots:p.spots.filter(x=>x.id!==sp.id)}))} className="min-h-[44px] text-rose-700">Xóa điểm</button><p className="text-[11px] text-stone-500">{sp.area} · {sp.best} · Chi phí cần tự xác nhận</p>{mapLink(sp)&&<a href={mapLink(sp)} target="_blank" rel="noreferrer" className="block min-h-[44px] py-2 underline text-emerald-800">Xem vị trí</a>}
                          <button
                            type="button"
                            onClick={() => {
                              if(!validActivity({title:sp.name,time:newPlanItem.time})||!plan.days.some(d=>d.day===newPlanItem.day)){showToast('error','Chọn ngày và giờ hợp lệ.');return;}
                              setPlan((p) => ({
                                ...p,
                                days: p.days.map((d, idx) =>
                                  d.day === newPlanItem.day ? { ...d, items: [...d.items, { id: planId(), time: newPlanItem.time, title: sp.name, note: sp.area,category:sp.category||'Tham quan',sourceKey:sp.sourceKey,lat:sp.lat,lng:sp.lng,done:false }].sort((a,b)=>a.time.localeCompare(b.time)) } : d
                                ),
                              }));
                              showToast('success', `Đã thêm ${sp.name} vào Ngày ${newPlanItem.day}!`);
                            }}
                            className="px-3 py-1 rounded-lg bg-[#064E3B] text-white font-bold text-[11px]"
                          >
                            + Đưa vào Ngày {newPlanItem.day}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {planScheduleSub === 'foods' && (
                    <div className="space-y-2">
                      <p className="text-xs text-stone-600">Gợi ý món ăn, chưa xác minh giá và nơi bán. Tự nhập dự toán ở Ví tiền.</p>{FOOD_IDEAS.map(name=><div key={name} className="bg-white rounded-xl border p-3 font-bold">{name}</div>)}
                    </div>
                  )}
                </div>
              )}

              {planTab === 'content' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2 border rounded-2xl bg-white p-3 space-y-2"><p className="font-black">Thêm ý tưởng chụp ảnh / quay video</p><input aria-label="Tên ý tưởng" placeholder="Tên ý tưởng" value={newContent.title} onChange={e=>setNewContent(p=>({...p,title:e.target.value}))} className="w-full min-h-[44px] border rounded-xl px-3"/><select aria-label="Chọn điểm từ lịch trình" value="" onChange={e=>setNewContent(p=>({...p,spot:e.target.value}))} className="w-full min-h-[44px] border rounded-xl"><option value="">Chọn hoạt động từ lịch trình (tùy chọn)</option>{[...new Set<string>(plan.days.flatMap(d=>d.items.map(it=>String(it.title))))].map(t=><option key={t}>{t}</option>)}</select><input placeholder="Địa điểm" value={newContent.spot} onChange={e=>setNewContent(p=>({...p,spot:e.target.value}))} className="w-full min-h-[44px] border rounded-xl px-3"/><select value={newContent.type} onChange={e=>setNewContent(p=>({...p,type:e.target.value}))} className="min-h-[44px] border rounded-xl px-3"><option value="pose">Pose dáng</option><option value="trend">Quay video</option></select><input id="plan-photo-input" type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setNewPhoto(e.target.files?.[0]||null)} className="block max-w-full text-xs"/><button type="button" disabled={photoBusy||!newContent.title.trim()} onClick={()=>void addContentIdea()} className="min-h-[44px] px-3 rounded-xl bg-emerald-900 text-white font-bold disabled:opacity-50">{photoBusy?"Đang lưu…":"Thêm ý tưởng"}</button></div>
                  {plan.contentIdeas.map((ct) => (
                    <div key={ct.id} className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-sm">
                      <div
                        onClick={() => {if(ct.photoId||ct.img)setLightboxImg(ct)}}
                        className="aspect-[4/3] bg-stone-200 relative cursor-pointer overflow-hidden"
                      >
                        <Suspense fallback={null}><PlanLocalPhoto photoId={ct.photoId} legacyUrl={ct.img} alt={ct.title} className="w-full h-full object-cover"/></Suspense>
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-black/60 text-white text-[10px] font-black">
                          {ct.type === 'trend' ? '🔥 Trend' : '📸 Pose dáng'} • {ct.spot}
                        </span>
                        <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-white/90 text-[#064E3B] text-[10px] font-black inline-flex items-center gap-1">
                          <Grid className="w-3 h-3" /> Mở lưới 3×3
                        </span>
                      </div>
                      <div className="p-3.5 flex items-center justify-between gap-2">
                        <p className="font-bold text-stone-800">{ct.title}</p><button type="button" onClick={async()=>{if(!window.confirm("Xóa ý tưởng và ảnh trên thiết bị?"))return;try{if(ct.photoId)await deletePlanPhoto(ct.photoId);setPlan(p=>({...p,contentIdeas:p.contentIdeas.filter(x=>x.id!==ct.id)}))}catch{showToast("error","Không xóa được ảnh.")}}} className="min-h-[44px] text-rose-700 text-xs">Xóa</button>
                        <button
                          type="button"
                          onClick={() =>
                            setPlan((p) => ({
                              ...p,
                              contentIdeas: p.contentIdeas.map((x) => (x.id === ct.id ? { ...x, done: !x.done } : x)),
                            }))
                          }
                          className={`px-2.5 py-1 rounded-xl font-black text-[10px] shrink-0 ${ct.done ? 'bg-emerald-100 text-[#064E3B]' : 'bg-stone-100 text-stone-600'}`}
                        >
                          {ct.done ? '✓ Đã quay' : 'Chưa quay'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {planTab === 'prep' && (
                <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {[{ id: 'checklist', l: 'Hành lý' }, { id: 'outfit', l: 'Outfit' }, { id: 'budget', l: 'Ngân sách' }, {id:'stay',l:'Vé & lưu trú'}, { id: 'emergency', l: 'Liên hệ' }].map((s) => (
                      <button key={s.id} type="button" onClick={() => setPlanPrepSub(s.id)} className={`px-3 py-1.5 rounded-xl font-extrabold border ${planPrepSub === s.id ? 'bg-[#064E3B] text-white' : 'bg-[#FAFAF7] border-stone-200'}`}>{s.l}</button>
                    ))}
                  </div>

                  {planPrepSub === 'checklist' && (
                    <div className="space-y-2">
                      {plan.checklist.map((ck) => (
                        <label key={ck.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFAF7] border border-stone-100 cursor-pointer">
                          <span className={`flex items-center gap-2 font-bold ${ck.done ? 'line-through text-stone-400' : 'text-stone-800'}`}>
                            <input
                              type="checkbox"
                              checked={ck.done}
                              onChange={() =>
                                setPlan((p) => ({ ...p, checklist: p.checklist.map((x) => (x.id === ck.id ? { ...x, done: !x.done } : x)) }))
                              }
                            />
                            {ck.text}
                          </span>
                          <button type="button" onClick={() => setPlan((p) => ({ ...p, checklist: p.checklist.filter((x) => x.id !== ck.id) }))} className="text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                        </label>
                      ))}
                      <div className="flex gap-2">
                        <input value={newCheckText} onChange={(e) => setNewCheckText(e.target.value)} placeholder="Thêm đồ cần mang..." className="flex-1 min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7]" />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newCheckText.trim()) return;
                            setPlan((p) => ({ ...p, checklist: [...p.checklist, { id: `ck-${Date.now()}`, group: 'Khác', text: newCheckText.trim(), done: false }] }));
                            setNewCheckText('');
                          }}
                          className="px-4 rounded-xl bg-[#064E3B] text-white font-black"
                        >
                          Thêm
                        </button>
                      </div>
                    </div>
                  )}

                  {planPrepSub === 'outfit' && (
                    <div className="space-y-2">
                      <div className="space-y-2"><select value={newOutfit.day} onChange={e=>setNewOutfit(p=>({...p,day:e.target.value}))} className="min-h-[44px] border rounded-xl px-2">{plan.days.map(d=><option key={d.day}>{d.title}</option>)}</select><textarea placeholder="Trang phục dự định" value={newOutfit.desc} onChange={e=>setNewOutfit(p=>({...p,desc:e.target.value}))} className="w-full border rounded-xl p-2"/><button type="button" disabled={!newOutfit.desc.trim()} onClick={()=>{setPlan(p=>({...p,outfits:[...p.outfits,{id:planId(),day:newOutfit.day,desc:newOutfit.desc.trim()}]}));setNewOutfit(p=>({...p,desc:''}));}} className="min-h-[44px] bg-emerald-900 text-white rounded-xl px-3 disabled:opacity-50">Thêm outfit</button></div>
                      {plan.outfits.map((o) => (
                        <div key={o.id} className="p-3 rounded-2xl bg-rose-50/60 border border-rose-200">
                          <p className="font-black text-rose-950">{plan.days.findIndex(d=>d.title===o.day)>=0?'Ngày '+(plan.days.findIndex(d=>d.title===o.day)+1):o.day}</p>
                          <p className="text-stone-700 mt-0.5">{o.desc}</p><button type="button" onClick={()=>setPlan(p=>({...p,outfits:p.outfits.filter(x=>x.id!==o.id)}))} className="min-h-[44px] text-rose-700">Xóa</button>
                        </div>
                      ))}
                    </div>
                  )}

                  {planPrepSub === 'budget' && (
                    <div className="space-y-2.5"><div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{[['Dự kiến',formatVND(budgetSummary.planned)],['Thực chi đã nhập',budgetSummary.recorded?formatVND(budgetSummary.actual):'Chưa nhập'],['Còn lại theo khoản đã ghi',budgetSummary.recorded?formatVND(budgetSummary.remaining):'—']].map(([label,v])=><div key={label} className="rounded-xl border bg-sky-50 p-3"><p className="text-xs">{label}</p><b>{v}</b></div>)}</div><p className="text-xs text-stone-600">{budgetSummary.recorded}/{plan.budget.length} khoản đã nhập thực chi. Dự toán từng hoạt động không cộng tự động vào ví để tránh tính trùng.</p>
                      {plan.budget.map((b) => (
                        <div key={b.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#FAFAF7] border border-stone-100">
                          <div><span className="font-bold text-stone-800">{b.name}</span><p className="text-xs">{b.group||'Khác'}</p><label className="text-xs">Thực chi (đ)<input aria-label={'Thực chi '+b.name} type="number" min="0" max="1000000000" value={b.actual??''} onChange={e=>{const raw=e.target.value,n=Number(raw);if(raw!==''&&(!Number.isSafeInteger(n)||n<0||n>1000000000))return;setPlan(p=>({...p,budget:p.budget.map(x=>x.id===b.id?{...x,actual:raw===''?null:n}:x)}))}} className="block w-full min-h-[44px] border rounded-xl px-2"/></label></div>
                          <div className="flex items-center gap-2">
                            <strong className="text-[#064E3B]">{formatVND(b.amount)}</strong>
                            <button type="button" onClick={() => setPlan((p) => ({ ...p, budget: p.budget.filter((x) => x.id !== b.id) }))} className="text-rose-500"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>
                      ))}
                      <div className="grid grid-cols-3 gap-2">
                        <input value={newBudget.name} onChange={(e) => setNewBudget({ ...newBudget, name: e.target.value })} placeholder="Khoản chi..." className="col-span-2 min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7]" />
                        <input type="number" value={newBudget.amount} onChange={(e) => setNewBudget({ ...newBudget, amount: e.target.value })} placeholder="Dự kiến (đ)" className="min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7]" />
                      </div>
                      <div className="grid grid-cols-2 gap-2"><label>Nhóm chi<select value={newBudget.group} onChange={e=>setNewBudget(p=>({...p,group:e.target.value}))} className="w-full min-h-[44px] rounded-xl border">{PLAN_BUDGET_GROUPS.map(x=><option key={x}>{x}</option>)}</select></label><label>Thực chi (đ, tùy chọn)<input type="number" min="0" max="1000000000" value={newBudget.actual} onChange={e=>setNewBudget(p=>({...p,actual:e.target.value}))} className="w-full min-h-[44px] rounded-xl border px-2"/></label></div><button
                        type="button"
                        onClick={() => {
                          if (!newBudget.name.trim() || !planBudgetAmount(newBudget.amount)) {showToast('error','Nhập khoản chi nguyên dương, tối đa 1 tỷ đồng.');return;}
                          const actual=newBudget.actual===''?null:Number(newBudget.actual);if(actual!==null&&(!Number.isSafeInteger(actual)||actual<0||actual>1000000000)){showToast('error','Thực chi không hợp lệ.');return;}setPlan((p) => ({ ...p, budget: [...p.budget, { id: planId(), name: newBudget.name.trim(), amount: planBudgetAmount(newBudget.amount),actual,group:newBudget.group }] }));
                          setNewBudget({ name: '', amount: '',actual:'',group:'Khác' });
                        }}
                        className="min-h-[36px] px-4 rounded-xl bg-[#064E3B] text-white font-black"
                      >
                        + Thêm khoản chi
                      </button>
                    </div>
                  )}

                  {planPrepSub==='stay'&&<div className="space-y-2"><h3 className="font-black">Vé xe và thông tin lưu trú</h3><button type="button" onClick={()=>switchTab('account')} className="min-h-[44px] px-3 rounded-xl bg-emerald-900 text-white font-bold">Tra cứu vé đã đặt</button><p className="text-xs text-stone-600">Lưu ghi chú phòng trên thiết bị. Không phải xác nhận đặt phòng.</p>{(plan.stays||[]).map(x=><div key={x.id} className="rounded-xl border p-3 space-y-1"><b>{x.name}</b><p>{x.address}</p><p>{x.reference}</p><button type="button" onClick={()=>setPlan(p=>({...p,stays:(p.stays||[]).filter(r=>r.id!==x.id)}))} className="min-h-[44px] text-rose-700">Xóa ghi chú</button></div>)}<input aria-label="Tên nơi lưu trú" placeholder="Tên nơi lưu trú" value={newStay.name} onChange={e=>setNewStay(p=>({...p,name:e.target.value}))} className="w-full min-h-[44px] rounded-xl border px-2"/><input placeholder="Địa chỉ" value={newStay.address} onChange={e=>setNewStay(p=>({...p,address:e.target.value}))} className="w-full min-h-[44px] rounded-xl border px-2"/><textarea placeholder="Thông tin đặt phòng / ghi chú" value={newStay.reference} onChange={e=>setNewStay(p=>({...p,reference:e.target.value}))} className="w-full rounded-xl border p-2"/><button type="button" disabled={!newStay.name.trim()} onClick={()=>{setPlan(p=>({...p,stays:[...(p.stays||[]),{id:planId(),name:newStay.name.trim(),address:newStay.address.trim(),reference:newStay.reference.trim()}]}));setNewStay({name:'',address:'',reference:''})}} className="min-h-[44px] rounded-xl bg-emerald-900 text-white px-3 disabled:opacity-40">Lưu ghi chú phòng</button></div>}{planPrepSub === 'emergency' && (
                    <div className="space-y-2 text-stone-700">
                      <p className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 font-bold text-[#064E3B]">
                        Hotline & Zalo điều hành QT Limousine 24/7: {BRAND.zaloPhone}
                      </p>
                      <p className="p-3 rounded-2xl bg-[#FAFAF7] border border-stone-200">
                        Công an: <strong>113</strong> • Cứu hỏa: <strong>114</strong> • Cấp cứu Y tế: <strong>115</strong> • Bệnh viện Đa khoa Mộc Châu (Tiểu khu 4, TT Mộc Châu).
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3C: CHECK UY TÍN (CHỈ ĐỐI TÁC ADMIN XÁC NHẬN + NÚT GỬI XÁC MINH KHI KHÔNG TÌM THẤY) */}
          {activeTab === 'trust_check' && (
            <div className="max-w-4xl mx-auto space-y-3">
              <div className="bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 shadow-sm space-y-3">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] text-[10px] font-black">
                  <ShieldCheck className="w-3.5 h-3.5" /> ĐỐI TÁC ĐÃ ĐƯỢC ADMIN XÁC NHẬN
                </span>
                <h2 className="text-base font-black text-stone-900">Tra cứu Uy tín Page • Sale • Nhà hàng • Homestay • STK</h2>
                <div className="relative">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={trustQuery}
                    onChange={(e) => {resetTrust();setTrustQuery(e.target.value)}}
                    onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();void searchTrust()}}}
                    placeholder="Nhập SĐT, tên Fanpage, Homestay, Nhà hàng hoặc Số tài khoản..."
                    className="w-full min-h-[42px] pl-9 pr-3 rounded-2xl border border-stone-300 bg-[#FAFAF7] font-semibold"
                  />
                </div>
              </div>

              <button type="button" disabled={trustBusy||trustQuery.trim().length<3} onClick={()=>void searchTrust()} className="w-full min-h-[44px] rounded-xl bg-[#064E3B] text-white font-black disabled:opacity-50">{trustBusy?'Đang kiểm tra...':'Kiểm tra uy tín'}</button>
              {trustError&&<p role="alert" className="text-red-700">{trustError}</p>}
              {trustResults===null&&!trustBusy&&!trustError&&<p className="text-center text-stone-500">Nhập đầy đủ tên, mã xác thực, số điện thoại, số tài khoản hoặc địa chỉ trang để tra cứu.</p>}
              {trustResults!==null&&(() => {
                const matched = trustResults;
                if (matched.length === 0) {
                  return (
                    <div className="bg-amber-50 rounded-3xl border border-amber-200 p-5 text-center space-y-2.5">
                      <AlertTriangle className="w-7 h-7 text-amber-600 mx-auto" />
                      <p className="font-black text-amber-950 text-sm">Chưa tìm thấy “{trustQuery}” trong danh sách đã xác nhận</p>
                      <p className="text-stone-600">Hãy cẩn trọng trước khi chuyển khoản đặt cọc. Liên hệ Admin để được hỗ trợ xác minh. Không tìm thấy không đồng nghĩa với lừa đảo.</p>
                      <a href={BRAND.zaloLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 min-h-[40px] px-5 rounded-2xl bg-[#064E3B] text-white font-black">
                        <MessageCircle className="w-4 h-4" /> Gửi Admin xác minh miễn phí qua Zalo
                      </a>
                    </div>
                  );
                }
                return matched.map((tp) => (
                  <div key={tp.id} className="bg-white rounded-3xl border border-emerald-200 p-4 shadow-sm space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] text-[10px] font-black">✓ ĐÃ XÁC THỰC • {tp.code}</span>
                      <span className="px-2 py-0.5 rounded-lg bg-stone-100 text-stone-600 text-[10px] font-bold">{tp.category}</span>
                    </div>
                    <p className="text-sm font-black text-stone-900">{tp.name}</p>
                    <p className="text-stone-700"><strong>SĐT / Zalo:</strong> {tp.phone} • <strong>Kênh:</strong> {tp.page}</p>
                    {tp.bank && <p className="text-[#064E3B] font-bold">STK chính chủ: {tp.bank}</p>}
                    <p className="text-stone-500">{tp.note}</p>
                  </div>
                ));
              })()}
            </div>
          )}
        </main>
      )}

      {/* =============================================================== */}
      {/* TAB 4: VÉ & TÀI KHOẢN (ĐĂNG NHẬP CHUNG ADMIN/HỘI VIÊN + TRA 1/2)*/}
      {/* =============================================================== */}
      {serviceRequest&&<Suspense fallback={<div role="status" className="p-3 text-xs">Đang tải biểu mẫu dịch vụ…</div>}><ServiceRequestForm name={serviceRequest.name} kind={serviceRequest.kind} onClose={()=>setServiceRequest(null)}/></Suspense>}
      {activeTab === 'account' && (
        <main className="max-w-5xl mx-auto px-3 sm:px-5 pt-3 space-y-4 text-xs">

          {secureLinkToken ? <section className="max-w-xl mx-auto rounded-3xl border bg-white p-4 sm:p-6 space-y-3"><h1 className="text-xl font-black text-emerald-900">PHIẾU VÉ ĐIỆN TỬ QT LIMOUSINE</h1>{guestLookupLoading?<p role="status">Đang xác minh mã QR và tải vé…</p>:guestLookupError?<p role="alert" className="text-red-700">{guestLookupError}</p>:!guestLookupTickets.length?<p role="status">Đang mở vé…</p>:guestLookupTickets.map(t=><div key={t.id} className="space-y-2">{renderTicketCard(t,{hideAddress:false})}<button type="button" className="w-full rounded-xl bg-emerald-800 text-white p-3 font-bold" onClick={async()=>{try{const r=await lookupBookingsApi({lookupToken:secureLinkToken});const b=r.bookings.find(b=>b.id===t.id);if(!b)throw Error("Không tìm thấy vé");const a=document.createElement("a");a.href=await (await import('../lib/manualTicketPng')).createTicketPng(b);a.download="Phieu-ve-"+b.ticketCode+".png";a.click();}catch{showToast("error","Không tải được ảnh vé.");}}}>Tải ảnh vé PNG</button></div>)}<button type="button" className="w-full border rounded-xl p-3 font-bold" onClick={()=>{setSecureLinkToken("");window.history.replaceState(null,"","/#account");}}>Về mục tra cứu vé</button></section> : !activeCustomer ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* ĐĂNG NHẬP / ĐĂNG KÝ / QUÊN MK */}
              <div className="lg:col-span-5 bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 shadow-sm space-y-3">
                <h2 className="text-lg font-black text-[#064E3B]">Hội viên QT Limousine</h2>
                <p className="text-stone-600 leading-relaxed">Đăng nhập hoặc đăng ký tài khoản chính thức để quản lý hồ sơ, chỉnh sửa thông tin liên hệ và xem lịch sử vé.</p>
                <button type="button" onClick={() => switchTab('member')} className="w-full block text-center min-h-[44px] py-3 rounded-xl bg-[#064E3B] text-white font-black">{role === 'member' ? 'Mở hồ sơ hội viên' : 'Đăng nhập / Đăng ký hội viên'}</button>
                <button type="button" onClick={() => switchTab("admin")} className="w-full block text-center py-3 rounded-xl border border-emerald-200 text-[#064E3B] font-bold">{role === 'admin' ? 'Mở trang quản lý nhà xe' : 'Đăng nhập quản lý nhà xe'}</button>
              </div>

              {/* TRA CỨU VÉ 1 TRONG 2 (MÃ VÉ HOẶC SĐT) */}
              <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200 p-4 sm:p-5 shadow-sm space-y-3">
                <div>
                  <h2 className="text-sm font-black text-[#064E3B]">Tra cứu vé điện tử (Không cần đăng nhập)</h2>
                  <p className="text-[11px] text-stone-500">Nhập <strong>mã vé hoặc số điện thoại</strong> trên thiết bị đã xác minh. Thiết bị mới: mở link QR riêng hoặc nhập cả hai để bảo mật.</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input type="text" placeholder="Mã vé / mã yêu cầu (QT, YC, DV, DVV...)" value={guestCodeLookup} onChange={(e) => {setSecureLinkToken("");setGuestCodeLookup(e.target.value.toUpperCase());}} aria-label="Mã vé hoặc mã yêu cầu" className="min-h-[48px] text-base px-3 rounded-xl border bg-[#FAFAF7] uppercase font-bold" />
                  <input type="tel" placeholder="Nhập số điện thoại đã gửi yêu cầu / đặt vé..." value={guestPhoneLookup} onChange={(e) => {setSecureLinkToken("");setGuestPhoneLookup(e.target.value);}} aria-label="Số điện thoại đặt vé" className="min-h-[48px] text-base px-3 rounded-xl border bg-[#FAFAF7] font-bold" />
                </div>
                <button type="button" disabled={guestLookupLoading} onClick={() => {if(!guestCodeLookup.trim() && !guestPhoneLookup.trim() && !secureLinkToken){setGuestLookupError('Vui lòng nhập mã vé hoặc số điện thoại.');return;} if(guestPhoneLookup.trim() && !/^0[35789]\d{8}$/.test(normalizeBookingPhone(guestPhoneLookup))){setGuestLookupError('Số điện thoại chưa đúng định dạng.');return;}setGuestLookupAttempt(n=>n+1);}} className="w-full py-3 rounded-xl bg-[#064E3B] text-white font-black disabled:opacity-50">{guestLookupLoading ? 'Đang tra cứu…' : 'Tra cứu vé'}</button>
                {guestLookupError && <p role="alert" className="p-3 rounded-xl bg-red-50 text-red-800 border border-red-200">{guestLookupError}</p>}
                {guestLookupPreviews.length > 0 ? (<div className="space-y-2"><p className="text-xs text-stone-500">Tìm thấy vé. Thông tin riêng tư được ẩn khi chỉ nhập một thông tin.</p>{guestLookupPreviews.map(p => <div key={p.key} className="p-3 rounded-xl border border-emerald-100 bg-emerald-50 flex flex-wrap justify-between gap-2"><div><strong className="text-emerald-900">{p.displayCode}</strong><p className="text-xs text-stone-600">{p.type === 'shared_car' ? 'Xe ghép' : p.type === 'private_charter' ? 'Bao xe riêng' : 'Limousine'}</p></div><span className="font-bold text-sm text-emerald-900">{p.type === 'private_charter' && p.charterQuoteStatus === 'quoted' ? 'Đã có báo giá' : ({awaiting_payment:'Chờ thanh toán',pending_admin_confirmation:'Chờ Admin xác nhận',payment_invalid:'Cần đối chiếu cọc',confirmed:'Đã xác nhận',completed:'Đã hoàn thành',cancelled:'Đã hủy',no_show:'Không đến'}[p.status] || 'Đang xử lý')}</span></div>)}</div>) : guestLookupResult.list.length === 0 ? (
                  <p className="p-4 rounded-2xl bg-[#FAFAF7] border border-stone-200 text-center text-stone-500">
                    {guestLookupLoading ? 'Đang tra cứu dữ liệu vé trên máy chủ…' : guestServiceOrders.length ? 'Tìm thấy đơn dịch vụ bên dưới.' : 'Nhập mã vé hoặc số điện thoại đã đặt để tra cứu.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {guestLookupResult.list.map((t) => <div key={t.id}>{renderTicketCard(t, { hideAddress: false })}<button type="button" className="w-full rounded-xl border p-3 font-bold" onClick={async()=>{try{const token=getGuestLookupToken(t.serverBookingId||t.id);const r=await lookupBookingsApi(token?{lookupToken:token}:{ticketCode:t.ticketCode,phone:t.passengerPhone});const b=r.bookings.find(b=>b.id===t.id);if(!b)throw Error("Không tìm thấy vé");const a=document.createElement("a");a.href=await (await import('../lib/manualTicketPng')).createTicketPng(b);a.download="Phieu-ve-"+b.ticketCode+".png";a.click();}catch{setGuestLookupError("Chưa tải được ảnh vé.");}}}>Tải ảnh vé PNG</button></div>)}
                  </div>
                )}
                {guestServiceOrders.length>0&&<div className="space-y-2"><h3 className="font-black text-emerald-900">Đơn và vé dịch vụ</h3><Suspense fallback={<div role="status" className="text-xs">Đang tải vé dịch vụ…</div>}>{guestServiceOrders.map((o,i)=><ServiceTicket key={o.id+":"+i} order={o}/>)}</Suspense></div>}
              </div>
              {tickets.length>0&&<section className="lg:col-span-12 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-base font-black text-[#064E3B]">Vé & yêu cầu của bạn</h2><button type="button" disabled={ticketSyncBusy} onClick={()=>setTicketRefresh(n=>n+1)} className="min-h-[44px] rounded-xl border bg-white px-3 text-xs font-bold text-emerald-900">{ticketSyncBusy?"Đang đồng bộ…":"Cập nhật trạng thái"}</button></div>{ticketSyncAt&&<p className="text-[11px] text-stone-500">Đồng bộ lúc {ticketSyncAt}</p>}{ticketSyncError&&<p role="alert" className="text-xs text-red-800 bg-red-50 rounded-xl p-2">{ticketSyncError}</p>}<div className="space-y-2">{tickets.filter(t=>!isClosedTicket(t)).map(t=>renderTicketCard(t))}</div><details className="rounded-2xl border bg-white p-3"><summary className="cursor-pointer font-black text-emerald-900 py-2">Lịch sử vé cũ ({tickets.filter(t=>isClosedTicket(t)&&!hiddenHistory.includes(t.id)).length})</summary><div className="space-y-2 mt-2">{tickets.filter(t=>isClosedTicket(t)&&(showHiddenHistory||!hiddenHistory.includes(t.id))).map(t=><details key={t.id} className="border rounded-xl p-2"><summary className="cursor-pointer text-sm font-bold py-2">{t.ticketCode} · {t.status} · {t.date}</summary>{renderTicketCard(t)}<button type="button" onClick={()=>hiddenHistory.includes(t.id)?restoreHistory(t):hideHistory(t)} className="min-h-[44px] px-3 text-xs font-bold text-stone-700 underline">{hiddenHistory.includes(t.id)?"Khôi phục hiển thị":"Ẩn vé khỏi lịch sử thiết bị"}</button></details>)}<button type="button" onClick={()=>setShowHiddenHistory(v=>!v)} className="min-h-[44px] text-xs font-bold underline text-emerald-900">{showHiddenHistory?"Ẩn các vé đã ẩn":"Xem vé đã ẩn"}</button></div></details></section>}
            </div>
          ) : (
            /* TRANG HỘI VIÊN CÁ NHÂN NÂNG CẤP */
            (() => {
              const tier = getMemberTier(activeCustomer.completedTripsCount);
              const myTickets = tickets.filter((t) => t.passengerPhone.replace(/\D/g, '') === activeCustomer.phone.replace(/\D/g, ''));
              return (
                <div className="space-y-4">
                  <div className="rounded-3xl bg-gradient-to-br from-[#064E3B] to-teal-900 text-white p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[10px] text-emerald-200 font-bold uppercase">Thẻ Hội Viên Điện Tử</p>
                        <h2 className="text-lg font-black">{activeCustomer.name}</h2>
                        <p className="text-xs text-emerald-100">SĐT: {activeCustomer.phone}</p>
                      </div>
                      <span className="px-3 py-1 rounded-full bg-amber-400 text-stone-950 font-black">Hạng {tier.name}</span>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span>Tiến độ thăng hạng ({activeCustomer.completedTripsCount} chuyến hoàn thành)</span>
                        <span>{tier.next ? `Mốc tiếp: ${tier.next} chuyến` : 'Hạng cao nhất'}</span>
                      </div>
                      <div className="h-2 rounded-full bg-white/20 overflow-hidden">
                        <div className="h-full bg-amber-300" style={{ width: `${tier.pct}%` }} />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="p-2.5 rounded-2xl bg-white/10"><p className="text-base font-black">{activeCustomer.points}</p><p className="text-[10px] text-emerald-200">Điểm thưởng</p></div>
                      <div className="p-2.5 rounded-2xl bg-white/10"><p className="text-base font-black">{myTickets.length}</p><p className="text-[10px] text-emerald-200">Vé đã đặt</p></div>
                      <div className="p-2.5 rounded-2xl bg-white/10"><p className="text-base font-black">{(activeCustomer.vouchers || []).filter((v) => !v.used).length}</p><p className="text-[10px] text-emerald-200">Voucher sẵn dùng</p></div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {[{ id: 'tickets', l: 'Vé của tôi' }, { id: 'rewards', l: 'Điểm & Voucher' }, { id: 'profile', l: 'Hồ sơ & Nhắc chuyến' }].map((t) => (
                      <button key={t.id} type="button" onClick={() => setMemberSubTab(t.id)} className={`min-h-[38px] rounded-2xl font-black border ${memberSubTab === t.id ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-white border-stone-200'}`}>{t.l}</button>
                    ))}
                  </div>

                  {memberSubTab === 'tickets' && (
                    <div className="space-y-3">
                      {myTickets.length === 0 ? (
                        <p className="p-6 bg-white rounded-3xl border text-center text-stone-500">Bạn chưa có vé nào. Đặt vé ngay để tích điểm!</p>
                      ) : (
                        myTickets.map((t) => renderTicketCard(t))
                      )}
                    </div>
                  )}

                  {memberSubTab === 'rewards' && (
                    <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-3">
                      <p className="font-black text-[#064E3B]">Đổi điểm lấy Voucher giảm giá</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {[{ pts: 5, disc: 30000, title: 'Voucher Giảm 30.000đ' }, { pts: 8, disc: 50000, title: 'Voucher Giảm 50.000đ' }].map((rw) => (
                          <div key={rw.pts} className="p-3 rounded-2xl bg-[#FAFAF7] border border-stone-200 flex items-center justify-between gap-2">
                            <div>
                              <p className="font-black text-stone-900">{rw.title}</p>
                              <p className="text-[11px] text-stone-500">Cần {rw.pts} điểm</p>
                            </div>
                            <button
                              type="button"
                              disabled={activeCustomer.points < rw.pts}
                              onClick={() => {
                                const code = `VCH-${Date.now().toString().slice(-4)}`;
                                setCustomers((prev) =>
                                  prev.map((c) =>
                                    c.phone === activeCustomer.phone
                                      ? {
                                          ...c,
                                          points: c.points - rw.pts,
                                          vouchers: [{ code, title: rw.title, discount: rw.disc, used: false }, ...(c.vouchers || [])],
                                          pointHistory: [{ at: 'Vừa xong', reason: `Đổi ${rw.title}`, delta: -rw.pts }, ...(c.pointHistory || [])],
                                        }
                                      : c
                                  )
                                );
                                showToast('success', `Đổi thành công mã ${code}!`);
                              }}
                              className="min-h-[34px] px-3 rounded-xl bg-[#064E3B] disabled:bg-stone-300 text-white font-black"
                            >
                              Đổi ngay
                            </button>
                          </div>
                        ))}
                      </div>
                      <p className="font-black text-stone-800 pt-2">Lịch sử tích & đổi điểm</p>
                      {(activeCustomer.pointHistory || []).map((h, i) => (
                        <div key={i} className="flex justify-between py-1.5 border-b border-stone-100">
                          <span>{h.at} • {h.reason}</span>
                          <strong className={h.delta >= 0 ? 'text-[#064E3B]' : 'text-rose-600'}>{h.delta >= 0 ? `+${h.delta}` : h.delta} điểm</strong>
                        </div>
                      ))}
                    </div>
                  )}

                  {memberSubTab === 'profile' && (
                    <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-2.5">
                      <p className="font-black text-[#064E3B]">Nhắc chuyến tự động</p>
                      <p className="p-3 rounded-2xl bg-emerald-50 text-emerald-900 font-semibold">
                        Hệ thống sẽ nhắc lịch qua Zalo {activeCustomer.phone} trước giờ khởi hành 24 giờ và 2 giờ. Quý khách vui lòng có mặt trước giờ xe chạy 30 phút.
                      </p>
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </main>
      )}

      {/* =============================================================== */}
      {/* TAB 5: QUẢN TRỊ ADMIN (CHỈ MỞ KHI ĐĂNG NHẬP 0971050324)         */}
      {/* =============================================================== */}
      {(activeTab === 'admin' || activeTab === 'member') && <section className="w-full min-h-[65vh]">{renderPortal(activeTab, switchTab)}</section>}
      {false && activeTab === 'admin' && adminUnlocked && (
        <main className="max-w-7xl mx-auto px-3 sm:px-5 pt-3 space-y-4 text-xs">
          <div className="bg-[#064E3B] text-white rounded-3xl p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] text-emerald-200 font-bold">BẢNG ĐIỀU HÀNH QUẢN TRỊ • {BRAND.adminPhone}</p>
              <h1 className="text-base font-black">Quản trị Vận hành {BRAND.name}</h1>
            </div>
            <button
              type="button"
              onClick={() => {
                setAdminUnlocked(false);
                switchTab('home');
              }}
              className="min-h-[36px] px-3.5 rounded-xl bg-white/15 hover:bg-white/25 font-black inline-flex items-center gap-1"
            >
              <LogOut className="w-3.5 h-3.5" /> Đăng xuất quản trị
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'overview', l: `Tổng quan & Vé (${pendingAdminCount} chờ)` },
              { id: 'schedule', l: 'Lịch chạy & Khóa ghế' },
              { id: 'pricing', l: 'Bảng giá & Lễ/Tết' },
              { id: 'members', l: 'Khách hàng & Xếp hạng' },
              { id: 'promos', l: 'Mã khuyến mãi' },
              { id: 'trust', l: 'Check Uy Tín Đối Tác' },
            ].map((s) => (
              <button key={s.id} type="button" onClick={() => setAdminSection(s.id)} className={`min-h-[36px] px-3 rounded-xl font-extrabold border ${adminSection === s.id ? 'bg-[#064E3B] text-white border-[#064E3B]' : 'bg-white border-stone-200 text-stone-700'}`}>
                {s.l}
              </button>
            ))}
          </div>

          {adminSection === 'overview' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-white rounded-2xl border p-3.5"><p className="text-stone-500">Tổng vé</p><p className="text-lg font-black">{tickets.length}</p></div>
                <div className="bg-amber-50 rounded-2xl border border-amber-200 p-3.5"><p className="text-amber-800">Chờ duyệt bill</p><p className="text-lg font-black text-amber-900">{pendingAdminCount}</p></div>
                <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-3.5"><p className="text-[#064E3B]">Thực thu cọc 50%</p><p className="text-lg font-black text-[#064E3B]">{formatVND(confirmedDepositSum)}</p></div>
                <div className="bg-white rounded-2xl border p-3.5"><p className="text-stone-500">Hội viên đăng ký</p><p className="text-lg font-black">{customers.length}</p></div>
              </div>

              <div className="space-y-2.5">
                {tickets.map((t) => (
                  <div key={t.ticketCode} className="bg-white rounded-3xl border border-stone-200 p-4 space-y-2">
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="font-black text-[#064E3B]">{t.ticketCode} • {t.passengerName} ({t.passengerPhone})</p>
                      <span className="px-2.5 py-0.5 rounded-full bg-stone-100 font-bold">{t.status}</span>
                    </div>
                    <p>{t.serviceType === 'shared' ? 'Xe ghép 24/24' : 'QT Limousine'} • {t.routeLabel} • {t.time} ({formatDisplayDate(t.date)}) • {t.seats} ghế</p>
                    <p className="text-stone-600">Tổng: <strong>{formatVND(t.finalTotal)}</strong> • Cọc 50%: <strong>{formatVND(t.depositRequired)}</strong> • Đã ghi nhận cọc: <strong className="text-[#064E3B]">{formatVND(t.depositPaid)}</strong></p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {t.status !== TICKET_STATUSES.CONFIRMED && t.status !== TICKET_STATUSES.COMPLETED && (
                        <button
                          type="button"
                          onClick={() => {
                            setTickets((prev) =>
                              prev.map((x) =>
                                x.ticketCode === t.ticketCode
                                  ? { ...x, status: TICKET_STATUSES.CONFIRMED, depositPaid: x.depositRequired || Math.round(x.finalTotal * 0.5) }
                                  : x
                              )
                            );
                            showToast('success', `Đã duyệt cọc 50% cho vé ${t.ticketCode}!`);
                          }}
                          className="min-h-[34px] px-3 rounded-xl bg-[#064E3B] text-white font-black"
                        >
                          ✓ Duyệt cọc 50%
                        </button>
                      )}
                      {t.status === TICKET_STATUSES.CONFIRMED && (
                        <button
                          type="button"
                          onClick={() => {
                            setTickets((prev) => prev.map((x) => (x.ticketCode === t.ticketCode ? { ...x, status: TICKET_STATUSES.COMPLETED } : x)));
                            showToast('success', `Đã hoàn thành chuyến ${t.ticketCode}!`);
                          }}
                          className="min-h-[34px] px-3 rounded-xl bg-sky-700 text-white font-black"
                        >
                          Hoàn thành chuyến
                        </button>
                      )}
                      {t.status !== TICKET_STATUSES.CANCELLED && (
                        <button
                          type="button"
                          onClick={() => {
                            setTickets((prev) => prev.map((x) => (x.ticketCode === t.ticketCode ? { ...x, status: TICKET_STATUSES.CANCELLED } : x)));
                            showToast('info', `Đã hủy vé ${t.ticketCode}.`);
                          }}
                          className="min-h-[34px] px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold"
                        >
                          Hủy vé
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminSection === 'schedule' && (
            <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="date" value={adminDate} onChange={(e) => setAdminDate(e.target.value)} className="min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7] font-bold" />
                <select value={adminService} onChange={(e) => setAdminService(e.target.value)} className="min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7] font-bold">
                  <option value="limousine">QT Limousine VIP (23 chuyến)</option>
                  <option value="shared">Xe ghép 24/24 (25 khung giờ)</option>
                </select>
                <select value={adminDir} onChange={(e) => setAdminDir(e.target.value)} className="min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7] font-bold">
                  <option value="HN_MC">Hà Nội → Mộc Châu</option>
                  <option value="MC_HN">Mộc Châu → Hà Nội</option>
                </select>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2">
                {getTripsFor(adminDate, adminService, adminDir).map((tr) => (
                  <div key={tr.id} className={`p-2.5 rounded-2xl border space-y-1.5 ${tr.locked ? 'bg-rose-50 border-rose-200' : 'bg-[#FAFAF7] border-stone-200'}`}>
                    <div className="flex justify-between items-center">
                      <span className="font-black text-sm">{tr.time}</span>
                      <span className="text-[10px] font-bold text-[#064E3B]">Còn {tr.remaining}/{tr.capacity}</span>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => setTripOverrides((p) => ({ ...p, [tr.id]: { ...(p[tr.id] || {}), locked: !tr.locked } }))}
                        className={`flex-1 py-1 rounded-lg text-[10px] font-black ${tr.locked ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}`}
                      >
                        {tr.locked ? 'Mở' : 'Khóa'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOfflineLocks((p) => ({ ...p, [tr.id]: (Number(p[tr.id]) || 0) + 1 }))}
                        className="px-2 py-1 rounded-lg bg-stone-800 text-white text-[10px] font-black"
                      >
                        -1 chỗ
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminSection === 'pricing' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-3">
                <p className="font-black text-[#064E3B]">Chỉnh bảng giá vé trực tiếp (Áp dụng ngay)</p>
                {['limousine', 'shared'].map((svc) => (
                  <div key={svc} className="p-3 rounded-2xl bg-[#FAFAF7] border border-stone-200 space-y-2">
                    <p className="font-black">{svc === 'limousine' ? 'QT Limousine VIP' : 'Xe ghép 24/24'}</p>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] text-stone-500">Ngày thường</label>
                        <input type="number" value={pricing[svc].weekday} onChange={(e) => setPricing((p) => ({ ...p, [svc]: { ...p[svc], weekday: Number(e.target.value) || 0 } }))} className="w-full min-h-[36px] px-2 rounded-xl border bg-white font-bold" />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500">Cuối tuần/Lễ</label>
                        <input type="number" value={pricing[svc].weekend} onChange={(e) => setPricing((p) => ({ ...p, [svc]: { ...p[svc], weekend: Number(e.target.value) || 0 } }))} className="w-full min-h-[36px] px-2 rounded-xl border bg-white font-bold" />
                      </div>
                      <div>
                        <label className="text-[10px] text-stone-500">Nội Bài (450k)</label>
                        <input type="number" value={pricing[svc].airport} onChange={(e) => setPricing((p) => ({ ...p, [svc]: { ...p[svc], airport: Number(e.target.value) || 0 } }))} className="w-full min-h-[36px] px-2 rounded-xl border bg-white font-bold" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-3">
                <p className="font-black text-[#064E3B]">Danh sách Ngày Lễ / Tết (Tự áp giá cao điểm)</p>
                <div className="flex gap-2">
                  <input type="date" value={newHoliday.date} onChange={(e) => setNewHoliday({ ...newHoliday, date: e.target.value })} className="min-h-[36px] px-2 rounded-xl border bg-[#FAFAF7]" />
                  <input type="text" placeholder="Tên dịp lễ..." value={newHoliday.name} onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })} className="flex-1 min-h-[36px] px-2 rounded-xl border bg-[#FAFAF7]" />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newHoliday.date || !newHoliday.name.trim()) return;
                      setHolidays((p) => [...p, { date: newHoliday.date, name: newHoliday.name.trim() }]);
                      setNewHoliday({ date: '', name: '' });
                      showToast('success', 'Đã thêm ngày Lễ/Tết!');
                    }}
                    className="px-3 rounded-xl bg-[#064E3B] text-white font-black"
                  >
                    Thêm
                  </button>
                </div>
                <div className="space-y-1.5">
                  {holidays.map((h) => (
                    <div key={h.date} className="flex justify-between items-center p-2 rounded-xl bg-[#FAFAF7] border">
                      <span><strong>{formatDisplayDate(h.date)}</strong> • {h.name}</span>
                      <button type="button" onClick={() => setHolidays((p) => p.filter((x) => x.date !== h.date))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {adminSection === 'members' && (
            <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-3">
              <p className="font-black text-[#064E3B]">Bảng xếp hạng & Hồ sơ Hội viên (Chỉ hiển thị trong Quản trị)</p>
              {[...customers]
                .sort((a, b) => (b.completedTripsCount || 0) - (a.completedTripsCount || 0))
                .map((c, idx) => (
                  <div key={c.phone} className="p-3 rounded-2xl bg-[#FAFAF7] border flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-black">#{idx + 1} {c.name} • {c.phone}</p>
                      <p className="text-stone-500">{c.completedTripsCount} chuyến • {c.points} điểm • Hạng {getMemberTier(c.completedTripsCount).name}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomers((p) => p.map((x) => (x.phone === c.phone ? { ...x, password: '123456' } : x)));
                        showToast('success', `Đã cấp lại mật khẩu mặc định 123456 cho ${c.phone}`);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white border border-stone-300 font-bold"
                    >
                      Cấp lại MK (123456)
                    </button>
                  </div>
                ))}
            </div>
          )}

          {adminSection === 'promos' && (
            <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-3">
              <p className="font-black text-[#064E3B]">Quản lý Mã khuyến mãi</p>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <input placeholder="Mã (VD: HE2027)" value={newPromoForm.code} onChange={(e) => setNewPromoForm({ ...newPromoForm, code: e.target.value.toUpperCase() })} className="min-h-[36px] px-2.5 rounded-xl border bg-[#FAFAF7] uppercase font-bold" />
                <input placeholder="Mô tả..." value={newPromoForm.title} onChange={(e) => setNewPromoForm({ ...newPromoForm, title: e.target.value })} className="min-h-[36px] px-2.5 rounded-xl border bg-[#FAFAF7]" />
                <select value={newPromoForm.type} onChange={(e) => setNewPromoForm({ ...newPromoForm, type: e.target.value })} className="min-h-[36px] px-2 rounded-xl border bg-[#FAFAF7]">
                  <option value="fixed">Giảm VNĐ</option>
                  <option value="percent">Giảm %</option>
                </select>
                <input type="number" placeholder="Giá trị" value={newPromoForm.value} onChange={(e) => setNewPromoForm({ ...newPromoForm, value: e.target.value })} className="min-h-[36px] px-2.5 rounded-xl border bg-[#FAFAF7]" />
                <button
                  type="button"
                  onClick={() => {
                    if (!newPromoForm.code.trim()) return;
                    setPromos((p) => [{ id: `pr-${Date.now()}`, code: newPromoForm.code.trim(), title: newPromoForm.title.trim() || 'Ưu đãi mới', type: newPromoForm.type, value: Number(newPromoForm.value) || 0, minSeats: 1, active: true }, ...p]);
                    setNewPromoForm({ code: '', title: '', type: 'fixed', value: '50000', minSeats: '2' });
                    showToast('success', 'Đã thêm mã khuyến mãi!');
                  }}
                  className="rounded-xl bg-[#064E3B] text-white font-black"
                >
                  + Thêm mã
                </button>
              </div>
              {promos.map((pr) => (
                <div key={pr.id} className="flex justify-between items-center p-2.5 rounded-2xl bg-[#FAFAF7] border">
                  <span><strong>{pr.code}</strong> • {pr.title} ({pr.type === 'percent' ? `${pr.value}%` : formatVND(pr.value)})</span>
                  <button type="button" onClick={() => setPromos((p) => p.filter((x) => x.id !== pr.id))} className="text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          )}

          {adminSection === 'trust' && (
            <div className="bg-white rounded-3xl border border-stone-200 p-4 space-y-3">
              <p className="font-black text-[#064E3B]">Quản lý Đối tác Đã Xác Nhận (Check Uy Tín)</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input placeholder="Tên đối tác / Page / Homestay *" value={newPartner.name} onChange={(e) => setNewPartner({ ...newPartner, name: e.target.value })} className="min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7]" />
                <input placeholder="SĐT / Zalo *" value={newPartner.phone} onChange={(e) => setNewPartner({ ...newPartner, phone: e.target.value })} className="min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7]" />
                <input placeholder="STK ngân hàng chính chủ..." value={newPartner.bank} onChange={(e) => setNewPartner({ ...newPartner, bank: e.target.value })} className="min-h-[38px] px-3 rounded-xl border bg-[#FAFAF7]" />
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!newPartner.name.trim() || !newPartner.phone.trim()) return;
                  setTrustPartners((p) => [
                    { id: `tp-${Date.now()}`, code: `QT-VER-${p.length + 1}`, category: newPartner.category, name: newPartner.name.trim(), phone: newPartner.phone.trim(), page: newPartner.page || 'Đã xác minh', bank: newPartner.bank, note: 'Đối tác được Admin xác nhận uy tín.' },
                    ...p,
                  ]);
                  setNewPartner({ name: '', category: 'Homestay & Khách sạn', phone: '', page: '', bank: '', note: '' });
                  showToast('success', 'Đã thêm đối tác xác thực!');
                }}
                className="min-h-[38px] px-4 rounded-xl bg-[#064E3B] text-white font-black"
              >
                + Thêm đối tác uy tín
              </button>
              {trustPartners.map((tp) => (
                <div key={tp.id} className="flex justify-between items-center p-3 rounded-2xl bg-[#FAFAF7] border">
                  <div>
                    <p className="font-black">{tp.name} ({tp.phone})</p>
                    <p className="text-[11px] text-stone-500">{tp.bank}</p>
                  </div>
                  <button type="button" onClick={() => setTrustPartners((p) => p.filter((x) => x.id !== tp.id))} className="text-rose-600"><Trash2 className="w-4 h-4" /></button>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {/* =============================================================== */}
      {/* MODAL THANH TOÁN CỌC 50% (LƯU QR + COPY 1 CHẠM + 2 LUỒNG CHUẨN) */}
      {/* =============================================================== */}
      {paymentModalTickets.length > 0 && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl space-y-3 text-xs my-auto">
            <div className="flex items-center justify-between border-b border-stone-100 pb-2">
              <h3 className="text-sm font-black text-[#064E3B]">Thanh toán cọc 50% giữ chỗ</h3>
              <button type="button" onClick={() => choosePayLater(paymentModalCodes)} className="p-1 rounded-lg bg-stone-100"><X className="w-4 h-4" /></button>
            </div>

            <div className="bg-[#FAFAF7] rounded-2xl border border-stone-200 p-3 flex flex-col items-center space-y-2">
              <img
                src={getVietQrUrl(modalTotalDeposit, modalTransferContent)}
                alt="QR MB Bank cọc 50%"
                className="w-48 h-48 object-contain rounded-xl bg-white p-1 border"
              />
              <a
                href={getVietQrUrl(modalTotalDeposit, modalTransferContent)}
                download={`QR-Coc-${paymentModalCodes[0]}.png`}
                target="_blank"
                rel="noreferrer"
                className="min-h-[34px] px-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#064E3B] font-black inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> Lưu ảnh QR về máy (Dùng cho 1 điện thoại)
              </a>
            </div>

            <div className="space-y-1.5">
              {[
                { k: 'stk', label: `${BRAND.bankName} • ${BRAND.accountHolder}`, val: BRAND.accountNumber, display: BRAND.accountNumber },
                { k: 'amt', label: 'Số tiền cọc 50%', val: String(modalTotalDeposit), display: formatVND(modalTotalDeposit) },
                { k: 'msg', label: 'Nội dung chuyển khoản', val: modalTransferContent, display: modalTransferContent },
              ].map((row) => (
                <div key={row.k} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#FAFAF7] border border-stone-200">
                  <div className="min-w-0">
                    <p className="text-[10px] text-stone-500 font-bold">{row.label}</p>
                    <p className="font-black text-stone-900 truncate">{row.display}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyOneTap(row.k, row.val, row.label)}
                    className={`min-h-[32px] px-2.5 rounded-lg font-black shrink-0 ${copiedKey === row.k ? 'bg-emerald-600 text-white' : 'bg-white border border-stone-300 text-[#064E3B]'}`}
                  >
                    {copiedKey === row.k ? '✓ Đã copy' : 'Copy'}
                  </button>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] leading-relaxed text-emerald-900">
              Sau khi chuyển khoản, bấm xác nhận để mở Zalo QT Limousine và gửi ảnh bill.
              Vé chỉ được xác nhận chính thức sau khi Admin đối chiếu tiền về tài khoản.
              <a href={BRAND.zaloLink} target="_blank" rel="noreferrer" className="mt-1 inline-flex font-black underline underline-offset-2">
                Mở Zalo QT Limousine để gửi bill
              </a>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => confirmBillSent(paymentModalCodes)}
                className="min-h-[44px] rounded-2xl bg-[#064E3B] text-white font-black"
              >
                Xác nhận & gửi bill Zalo
              </button>
              <button
                type="button"
                onClick={() => choosePayLater(paymentModalCodes)}
                className="min-h-[44px] rounded-2xl bg-stone-100 text-stone-800 font-extrabold"
              >
                Thanh toán sau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ĐỌC BÀI VIẾT */}
      {readingArticle && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl">
            <img src={readingArticle.cover} decoding="async" alt={readingArticle.title} className="w-full aspect-video object-cover" />
            <div className="p-5 space-y-3 text-xs">
              <div className="flex justify-between items-start gap-2">
                <h3 className="text-base font-black text-[#064E3B]">{readingArticle.title}</h3>
                <button type="button" onClick={() => setReadingArticle(null)} className="p-1 rounded-lg bg-stone-100"><X className="w-4 h-4" /></button>
              </div>
              <p className="text-stone-700 whitespace-pre-line leading-relaxed">{readingArticle.content}</p>
              <button type="button" onClick={() => { setReadingArticle(null); switchTab('booking'); }} className="w-full min-h-[40px] rounded-2xl bg-[#064E3B] text-white font-black">
                Đặt vé QT Limousine đi Mộc Châu ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX POSE DÁNG + LƯỚI 3×3 CĂN GÓC */}
      {lightboxImg && (
        <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-3">
          <div className="max-w-md w-full space-y-3">
            <div className="flex justify-between items-center text-white text-xs">
              <span className="font-black">{lightboxImg.spot}</span>
              <div className="flex gap-2">
                <button type="button" onClick={() => setShowGrid3x3((v) => !v)} className="px-3 py-1 rounded-xl bg-white/20 font-bold">
                  {showGrid3x3 ? 'Ẩn lưới 3×3' : 'Hiện lưới 3×3'}
                </button>
                <button type="button" onClick={() => setLightboxImg(null)} className="p-1.5 rounded-xl bg-white/20"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="relative rounded-2xl overflow-hidden aspect-[3/4] bg-black">
              <Suspense fallback={null}><PlanLocalPhoto photoId={lightboxImg.photoId} legacyUrl={lightboxImg.img} alt={lightboxImg.title} className="w-full h-full object-contain"/></Suspense>
              {showGrid3x3 && (
                <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <div key={i} className="border border-white/45" />
                  ))}
                </div>
              )}
            </div>
            <p className="text-center text-white/90 text-xs font-semibold">{lightboxImg.title}</p>
          </div>
        </div>
      )}

      {["home","guide","explore","travel_plan","trust_check","review","account"].includes(activeTab)&&<TravelFooter/>}
      {role!=="admin"&&["home","guide","explore","travel_plan","trust_check","review","account"].includes(activeTab)&&<QuickContact/>}
      {/* MOBILE BOTTOM NAVIGATION: five fixed public tabs; admin uses its own workspace. */}
      {activeTab!=="admin"&&<nav aria-label="Điều hướng chính" className="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-white border-t border-stone-200 grid grid-cols-5 min-h-[56px] pb-[env(safe-area-inset-bottom,0px)] text-[11px] font-extrabold">
        {PUBLIC_NAV.map(item=>{
          const Icon={home:Sun,booking:Bus,explore:Compass,map:MapPin,account:User}[item.id];
          const active=publicNavGroup(activeTab)===item.id;
          return <button key={item.id} type="button" aria-current={active?"page":undefined} onClick={()=>switchTab(item.id)} className={`flex min-w-0 min-h-[56px] flex-col items-center justify-center gap-0.5 px-0.5 text-center leading-tight ${active?'text-[#064E3B] bg-emerald-50':'text-stone-600'}`}><Icon className="w-5 h-5"/><span>{item.label}</span></button>;
        })}
      </nav>}
    </div>
  );
}