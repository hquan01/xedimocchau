import {normalizeExploreBanners,type ExploreBanner} from './exploreCategories';
import {useEffect,useState} from 'react';
import {validSocialJpeg} from './siteAppearance';
import {cachedPublic,loadPublic,rememberPublic} from './publicContentCache';
import {fetchAdminCmsApi,saveAdminCmsApi,uploadCmsImageApi} from './bookingApi';

export interface HomeTile {id:string; title:string; subtitle:string; icon:string; target:string; visible:boolean}
export interface HeroSlide {id:string; imageUrl:string; title:string; description:string; target:string; visible:boolean; ctaLabel?:string; advertising?:boolean; startDate?:string; endDate?:string}
export interface FeaturedStory {id:string; title:string; description:string; imageUrl:string; label:string; target:string; visible:boolean}
export interface AttractionTicket {id:string; name:string; adultPrice:string; childPrice:string; note:string; sourceUrl:string; visible:boolean}
export interface SiteContent {
  socialImageUrl?:string;
  exploreBanners?:ExploreBanner[];
  siteName:string; tagline:string; logoUrl:string; heroImageUrl:string; heroTitle:string; heroDescription:string; heroTarget?:string; heroVisible?:boolean; heroCtaLabel?:string; heroAdvertising?:boolean; linkVersion?:number;
  hotline:string; zaloUrl:string; messengerUrl:string;
  tiles:HomeTile[]; stories:FeaturedStory[]; heroSlides?:HeroSlide[]; attractionTickets?:AttractionTicket[];
  featuredMode?:'hybrid'|'automatic'|'manual';
  featuredPinTarget?:string;
  featuredPinUntil?:string;
  featuredTrendingDays?:7|30|90;
  tiktokProfileUrl?:string;
  tiktokVideoLinks?:string[];
}
export const defaultSiteContent: SiteContent = {
  siteName:'MỘC CHÂU TRAVEL', tagline:'Cẩm nang & Dịch vụ du lịch Mộc Châu',
  logoUrl:'/brand-xedimocchau-header.png',heroImageUrl:'/mocchau-hero-v5.jpg',
  heroTitle:'Khám phá Mộc Châu',heroDescription:'Thiên nhiên Tây Bắc · Mùa hoa · Những trải nghiệm đáng nhớ',heroTarget:'article:guide-1',heroVisible:true,heroCtaLabel:'Khám phá',heroAdvertising:false,linkVersion:2,
  hotline:'0971050324',zaloUrl:'https://zalo.me/0971050324',messengerUrl:'https://m.me/1277673239073987',
  featuredMode:'hybrid',featuredPinTarget:'',featuredPinUntil:'',
  featuredTrendingDays:30,
  tiktokProfileUrl:'https://www.tiktok.com/@limousinemocchau',
  tiktokVideoLinks:[],
  tiles:[
    {id:'weather',title:'Thời tiết',subtitle:'Mộc Châu hôm nay',icon:'cloud-sun',target:'moc_chau_today',visible:true},
    {id:'community',title:'Cộng đồng',subtitle:'Hỏi đáp · nhóm Zalo',icon:'users',target:'community',visible:true},
    {id:'planner',title:'Lịch trình AI',subtitle:'Gợi ý cá nhân',icon:'sparkles',target:'ai',visible:true},
    {id:'flower',title:'Mùa hoa',subtitle:'Đẹp theo mùa',icon:'flower',target:'moc_chau_today',visible:true},
    {id:'guide',title:'Cẩm nang',subtitle:'Kinh nghiệm hay',icon:'book-open',target:'guide',visible:true},
    {id:'destinations',title:'Địa điểm',subtitle:'Check-in đáng đi',icon:'map-pin',target:'explore_legacy',visible:true},
    {id:'hot',title:'Bài viết Hot',subtitle:'Đang quan tâm',icon:'flame',target:'hot',visible:true},
    {id:'limousine',title:'QT Limousine',subtitle:'Hà Nội – Mộc Châu',icon:'bus',target:'limousine',visible:true},
    {id:'taxi',title:'Taxi du lịch',subtitle:'4 · 7 · 9 · 16 chỗ',icon:'car',target:'explore_transport',visible:true},
    {id:'motorbike',title:'Thuê xe máy',subtitle:'Khám phá tự do',icon:'bike',target:'motorbike',visible:true},
    {id:'stay',title:'Lưu trú',subtitle:'Homestay · Khách sạn',icon:'home',target:'explore_stay',visible:true},
    {id:'food',title:'Ăn uống',subtitle:'Đặc sản · Nhà hàng',icon:'utensils',target:'explore_food',visible:true},
    {id:'tour',title:'Giá vé tham quan',subtitle:'Điểm du lịch Mộc Châu',icon:'ticket',target:'ticket-prices',visible:true},
    {id:'travel-plan',title:'Travel Plan',subtitle:'Tự tạo lịch & Story 9:16',icon:'route',target:'travel_plan',visible:true},
    {id:'trust-check',title:'Check Uy Tín',subtitle:'Page · Homestay · Sale',icon:'shield-check',target:'trust_check',visible:true},
  ],
  // Price ranges are editorial references, not an online ticket-selling service.
  // Reviewed against public ticket pages in November 2026; recheck before travel.
  attractionTickets:[
    {id:'dai-yem',name:'Thác Dải Yếm',adultPrice:'80.000đ',childPrice:'30.000đ (cao 1m–1,3m)',note:'Vé tham quan thác; cầu kính Tình Yêu tính riêng. Trẻ dưới 1m miễn phí theo bảng giá tham khảo.',sourceUrl:'https://mocchaumoc.com/thac-dai-yem-cau-kinh-tinh-yeu/',visible:true},
    {id:'tinh-yeu',name:'Cầu kính Tình Yêu',adultPrice:'100.000đ',childPrice:'50.000đ (theo chiều cao)',note:'Nằm trong khu Thác Dải Yếm; vé riêng, không đồng nghĩa đã gồm vé thác.',sourceUrl:'https://mocchaumoc.com/thac-dai-yem-cau-kinh-tinh-yeu/',visible:true},
    {id:'ban-ang',name:'Rừng thông Bản Áng (Phoenix)',adultPrice:'80.000đ',childPrice:'Miễn phí dưới 1m',note:'Giá tham khảo cho vé tham quan; các dịch vụ trải nghiệm khác có thể thu phí riêng.',sourceUrl:'https://mocchaumoc.com/phoenix-rung-thong-ban-ang/',visible:true},
    {id:'happy-land',name:'Happy Land Mộc Châu',adultPrice:'100.000đ',childPrice:'Kiểm tra theo chiều cao',note:'Gói tham quan cơ bản đang được giới thiệu kèm một số trò chơi; chính sách trẻ em cần xác nhận tại điểm.',sourceUrl:'https://mocchaumoc.com/mua-ve/',visible:true},
    {id:'nang-tien',name:'Thác Nàng Tiên',adultPrice:'30.000đ',childPrice:'Liên hệ điểm tham quan',note:'Giá tham khảo; kiểm tra điều kiện thời tiết và giờ mở cửa trước khi đi.',sourceUrl:'https://mocchaumoc.com/mua-ve/',visible:true},
    {id:'bach-long',name:'Cầu kính Bạch Long – Mộc Châu Island',adultPrice:'650.000đ (Thứ 6–CN và ngày lễ)',childPrice:'350.000đ (cao 1m–1,4m)',note:'Theo bảng giá vé cuối tuần/ngày lễ của đơn vị vận hành; ngày thường và các combo có thể khác.',sourceUrl:'https://mocchauisland.com/en/orderTicket?ticket_type_id=4',visible:true}
  ],
  heroSlides:[
    {id:'flower',imageUrl:'/mocchau-flower-v5.jpg',title:'Mùa hoa Mộc Châu',description:'Tìm mùa hoa và thời điểm ngắm cảnh phù hợp',target:'article:guide-4',visible:true},
    {id:'tea',imageUrl:'/mocchau-tea-v5.jpg',title:'Những đồi chè xanh',description:'Điểm check-in và kinh nghiệm tham quan',target:'article:guide-2',visible:true},
    {id:'waterfall',imageUrl:'/mocchau-waterfall-v5.jpg',title:'Khám phá Thác Dải Yếm',description:'Địa điểm nổi bật tại Mộc Châu',target:'article:guide-2',visible:true}
  ],
  stories:[
    {id:'flower',title:'Mùa hoa mận Mộc Châu có gì đẹp?',description:'Thời điểm tham khảo, địa điểm ngắm hoa và lưu ý khi check-in.',imageUrl:'/mocchau-flower-v5.jpg',label:'Mùa hoa',target:'article:guide-4',visible:true},
    {id:'waterfall',title:'Thác Dải Yếm',description:'Một điểm tham quan nổi tiếng tại Mộc Châu.',imageUrl:'/mocchau-waterfall-v5.jpg',label:'Địa điểm',target:'article:guide-2',visible:true},
    {id:'tea',title:'Đồi chè Mộc Châu',description:'Đường đồi chè xanh và góc chụp đáng nhớ.',imageUrl:'/mocchau-tea-v5.jpg',label:'Đáng chú ý',target:'article:guide-2',visible:true},
    {id:'stay',title:'Homestay được quan tâm',description:'Xem danh sách lưu trú và tìm lựa chọn phù hợp.',imageUrl:'/mocchau-stay-v5.jpg',label:'Lưu trú',target:'explore_stay',visible:true}
  ]
};
function mergePublicSite(raw:Partial<SiteContent>):SiteContent{
 return {...defaultSiteContent,...raw,
      exploreBanners:normalizeExploreBanners(raw.exploreBanners),
      logoUrl:raw.logoUrl === '/mocchau-logo-v4.png'
        ? '/brand-xedimocchau-header.png'
        : (raw.logoUrl || defaultSiteContent.logoUrl),
      linkVersion:raw.linkVersion??1,
      featuredMode:raw.featuredMode||defaultSiteContent.featuredMode,
      featuredTrendingDays:raw.featuredTrendingDays||30,
      tiktokProfileUrl:'https://www.tiktok.com/@limousinemocchau',
      tiktokVideoLinks:Array.isArray(raw.tiktokVideoLinks)?raw.tiktokVideoLinks:[],
      tiles:Array.isArray(raw.tiles)?raw.tiles:defaultSiteContent.tiles,
      stories:Array.isArray(raw.stories)?raw.stories:defaultSiteContent.stories,
      heroSlides:Array.isArray(raw.heroSlides)?raw.heroSlides:defaultSiteContent.heroSlides,
      attractionTickets:Array.isArray(raw.attractionTickets)?raw.attractionTickets:defaultSiteContent.attractionTickets};
}
export function useSiteContent(admin=false){
 const [content,setContent]=useState<SiteContent>(()=>{const raw=cachedPublic("site")?.data?.content;return !admin&&raw?mergePublicSite(raw):defaultSiteContent});
 const [ready,setReady]=useState(false),[error,setError]=useState(""),[revision,setRevision]=useState(""),[readOnly,setReadOnly]=useState(false);
 useEffect(()=>{
  let alive=true;
  const load=async()=>{try{
   if(admin){const s=await deadline(fetchAdminCmsApi("site"),30000,"Không đọc được cấu hình từ máy chủ.");if(!alive)return;setContent(s.content?mergePublicSite(s.content):defaultSiteContent);setRevision(s.revision);setReadOnly(Boolean(s.readOnly));setReady(true);setError("");return;}
   const r=await loadPublic("site");if(!alive)return;setContent(r.data.content?mergePublicSite(r.data.content):defaultSiteContent);setReady(true);setError(r.stale?"Đang sử dụng nội dung đã lưu gần nhất.":"");
  }catch{if(!alive)return;setError("Chưa đọc được cấu hình đã xuất bản.");setReady(false);}};
  void load();window.addEventListener("site-content-published",load);
  return()=>{alive=false;window.removeEventListener("site-content-published",load)};
 },[admin]);
 return {content,error,ready,revision,readOnly};
}

/** Legacy inline photos are migrated to individual image documents on publication.
 * Keep the single site-content document below the Firestore 1 MiB limit.
 */
const INLINE_IMAGE_MAX_CHARS = 170_000;
const PUBLISHED_CONFIG_MAX_BYTES = 850_000;
const embeddedImage = (url:string) =>
  /^data:image\/(?:webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(url) &&
  url.length <= INLINE_IMAGE_MAX_CHARS;
const safeImageSource = (url:string) => url.startsWith('/') ||
  /^https:\/\//i.test(url) || embeddedImage(url);

async function persistCompactImage(data:string):Promise<string>{
  if(!embeddedImage(data))throw new Error('Ảnh nén không hợp lệ hoặc quá lớn.');
  const saved=await deadline(uploadCmsImageApi(data),30000,'Không xác nhận được ảnh trên máy chủ.');
  if(!/^\/api\/site-media\/cms_image_[a-f0-9]{64}$/.test(saved.url))throw Error('Liên kết ảnh không hợp lệ.');
  return saved.url;
}

export async function publishSiteContent(content:SiteContent,revision:string){
  if(!revision)throw Error("Chưa tải được phiên bản dữ liệu.");
  const allImages=[content.logoUrl,content.heroImageUrl,
    ...(content.socialImageUrl?[content.socialImageUrl]:[]),...content.stories.map(x=>x.imageUrl),
    ...(content.heroSlides||[]).map(x=>x.imageUrl),...(content.exploreBanners||[]).map(x=>x.image)];
  if(allImages.some(src=>src && !safeImageSource(src)) ||
    content.attractionTickets?.some(x=>x.sourceUrl&&!/^https:\/\//i.test(x.sourceUrl))){
    throw new Error('Ảnh phải là đường dẫn nội bộ, HTTPS hoặc ảnh đã tải từ thiết bị.');
  }
  // Migrate older inline pictures on the next publish; deduplicate identical images.
  const cache=new Map<string,string>();
  const externalize=async(src:string)=>{
    if(!src.startsWith('data:'))return src;
    const existing=cache.get(src);if(existing)return existing;
    const url=await persistCompactImage(src);
    cache.set(src,url);return url;
  };
  const next:SiteContent={...content,logoUrl:await externalize(content.logoUrl),heroImageUrl:await externalize(content.heroImageUrl),stories:[]};
  if(content.heroSlides)next.heroSlides=[];
  if(content.socialImageUrl)next.socialImageUrl=await externalize(content.socialImageUrl);
  for(const story of content.stories)next.stories.push({...story,imageUrl:await externalize(story.imageUrl)});
  for(const slide of content.heroSlides||[])next.heroSlides!.push({...slide,imageUrl:await externalize(slide.imageUrl)});
  if(content.exploreBanners)next.exploreBanners=await Promise.all(normalizeExploreBanners(content.exploreBanners).map(async b=>({...b,image:await externalize(b.image)})));
  const bytes=new TextEncoder().encode(JSON.stringify(next)).byteLength;
  if(bytes>PUBLISHED_CONFIG_MAX_BYTES)throw new Error('Nội dung văn bản vượt giới hạn lưu trữ. Vui lòng rút gọn nội dung.');
  const saved=await deadline(saveAdminCmsApi('site',{content:{...next,linkVersion:2},revision}),30000,'Chưa xác nhận lưu thành công.');
  rememberPublic('site',{content:saved.content});
  return saved;
}

// Every image stage is bounded. A rejected Storage request or a hanging
// refresh must not leave the admin upload control spinning indefinitely.
const IMAGE_READ_TIMEOUT_MS = 8_000;
const STORAGE_UPLOAD_TIMEOUT_MS = 15_000;
const STORAGE_URL_TIMEOUT_MS = 8_000;
function deadline<T>(work:Promise<T>,timeoutMs:number,message:string):Promise<T>{
  return new Promise<T>((resolve,reject)=>{
    const timer=globalThis.setTimeout(()=>reject(new Error(message)),timeoutMs);
    work.then(
      value=>{clearTimeout(timer);resolve(value)},
      error=>{clearTimeout(timer);reject(error)}
    );
  });
}

async function makeCompactImage(file:File):Promise<string>{
  const objectUrl=URL.createObjectURL(file);
  try{
    const image=new Image();
    image.src=objectUrl;
    await deadline(image.decode(),IMAGE_READ_TIMEOUT_MS,'Ảnh không phản hồi khi xử lý. Vui lòng chọn ảnh JPG hoặc WebP khác.');
    if(!image.naturalWidth||!image.naturalHeight)throw new Error('Không thể đọc ảnh. Vui lòng chọn ảnh khác.');
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    if(!ctx)throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
    // Work on a bounded canvas, never the original huge smartphone photo.
    // Generate a Firestore-compatible preview before touching the network.
    for(const width of [1300,1050,850,650,500]){
      const scale=Math.min(1,width/image.naturalWidth,750/image.naturalHeight);
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      for(const quality of [0.82,0.70,0.54,0.38]){
        const data=canvas.toDataURL('image/webp',quality);
        if(embeddedImage(data))return data;
      }
    }
    throw new Error('Ảnh có quá nhiều chi tiết để nén an toàn. Hãy chọn ảnh JPG/WebP dung lượng nhỏ hơn.');
  }finally{URL.revokeObjectURL(objectUrl)}
}

/**
 * Returns a usable URL even if Firebase Storage rejects or stalls.
 * The callback is a local preview only; publishing is still an explicit action.
 */
// Facebook/X preview: contain original artwork inside an exact JPEG canvas.
export async function uploadSocialImage(file:File,onLocalPreview?:(dataUrl:string)=>void):Promise<string>{
 if(!["image/jpeg","image/png","image/webp"].includes(file.type)||file.size>15*1024*1024)throw Error("Chọn ảnh JPG, PNG hoặc WebP dưới 15 MB.");
 const objectUrl=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=objectUrl;await deadline(image.decode(),8000,"Không đọc được ảnh.");
  const canvas=document.createElement("canvas");canvas.width=1200;canvas.height=630;
  const ctx=canvas.getContext("2d");if(!ctx||!image.naturalWidth||!image.naturalHeight)throw Error("Không xử lý được ảnh.");
  ctx.fillStyle="#103d31";ctx.fillRect(0,0,1200,630);
  const scale=Math.min(1200/image.naturalWidth,630/image.naturalHeight);
  const w=image.naturalWidth*scale,h=image.naturalHeight*scale;ctx.drawImage(image,(1200-w)/2,(630-h)/2,w,h);
  for(const q of [0.85,0.72,0.58,0.45,0.32,0.2]){
   const data=canvas.toDataURL("image/jpeg",q);
   if(validSocialJpeg(data)){onLocalPreview?.(data);return persistCompactImage(data);}
  }
  throw Error("Ảnh không thể nén dưới giới hạn kho lưu trữ.");
 }finally{URL.revokeObjectURL(objectUrl)}
}

export async function uploadSiteImage(file:File,onLocalPreview?:(dataUrl:string)=>void):Promise<string>{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))
    throw new Error('Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.');
  if(file.size>15*1024*1024)
    throw new Error('Ảnh lớn hơn 15 MB. Vui lòng nén ảnh trước khi tải.');
  // Save the real customer-supplied image locally before any network request;
  // never block the preview on a token refresh or Storage upload.
  const compact=await makeCompactImage(file);
  onLocalPreview?.(compact);

  return persistCompactImage(compact);
}
