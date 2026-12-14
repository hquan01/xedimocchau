import React,{useEffect,useMemo,useState} from "react";
import type {Booking} from "../../types";
import {summarizeBookingChannels} from "../../lib/bookingChannelAnalytics";
import {getContentMetrics,type MetricsSnapshot,EMPTY_METRICS} from "../../lib/growthMetrics";
import {useManagedContent} from "../../lib/managedContent";
import {INITIAL_ARTICLES} from "../../data/articles";
import {NEW_TRAVEL_GUIDES} from "../../data/travelGuides";
import type {GuideArticle} from "../../types";
const DEFAULT_ARTICLES=[...INITIAL_ARTICLES,...NEW_TRAVEL_GUIDES];
export default function BookingConversionAnalytics({bookings}:{bookings:Booking[]}){
 const [days,setDays]=useState<7|30|90>(30),[metrics,setMetrics]=useState<MetricsSnapshot>(EMPTY_METRICS),[loaded,setLoaded]=useState(false);
 const {items:articles}=useManagedContent<GuideArticle>("articles",DEFAULT_ARTICLES);
 const result=useMemo(()=>summarizeBookingChannels(bookings,days),[bookings,days]);
 useEffect(()=>{let active=true;getContentMetrics(30).then(r=>{if(active){setMetrics(r);setLoaded(true)}});return()=>{active=false}},[]);
 const names=new Map(articles.map(a=>[a.id,a.title]));
 const rows=Object.entries(metrics.stats).filter(([id,s])=>names.has(id)&&(s.booking_click>0||s.view>0)).sort((a,b)=>b[1].booking_click-a[1].booking_click||b[1].view-a[1].view).slice(0,10);
 const labels={online:"Khách tự đặt online",admin:"Admin nhập trực tiếp",unknown:"Chưa xác định nguồn tạo"};
 return <section className="rounded-2xl border border-emerald-100 bg-white p-4 space-y-4"><div className="flex items-start justify-between gap-2 flex-wrap"><div><h3 className="font-black text-emerald-900">Smart Analytics – Hiệu quả đặt xe</h3><p className="text-xs text-stone-600">Dựa trên vé và yêu cầu đã ghi nhận; ngày tạo theo múi giờ Việt Nam.</p></div><div className="flex gap-1">{([7,30,90] as const).map(d=><button type="button" key={d} aria-pressed={days===d} onClick={()=>setDays(d)} className={"min-h-[44px] rounded-lg px-3 text-xs font-bold border "+(days===d?"bg-emerald-900 text-white":"bg-white")}>{d} ngày</button>)}</div></div><p className="text-xs text-stone-500">{result.start} đến {result.end} · Mỗi mã đặt là một bản ghi, không phải số ghế. Vé khứ hồi tính theo từng chiều; yêu cầu báo giá chưa có vé được tách riêng.</p>
 <div className="grid grid-cols-1 md:grid-cols-3 gap-2">{(Object.entries(result.groups) as [keyof typeof labels,typeof result.groups.online][]).map(([key,g])=><div key={key} className="rounded-xl border p-3 space-y-1"><h4 className="font-bold text-sm">{labels[key]}</h4><p className="text-2xl font-black text-emerald-900">{g.tickets} mã đặt</p><p className="text-xs">Đã xác nhận / hoàn tất: {g.confirmed}</p><p className="text-xs">Hoàn tất: {g.completed} · Hủy: {g.cancelled}</p><p className="text-xs">Tỷ lệ xác nhận trên mã đặt: <b>{g.tickets?Math.round(g.confirmed/g.tickets*100)+"%":"—"}</b></p><p className="text-xs">Yêu cầu bao xe chưa có vé: {g.quotes}</p>{g.other>0&&<p className="text-xs">Bản ghi khác chưa có mã vé: {g.other}</p>}</div>)}</div>
 <p className="text-xs text-stone-600">Nguồn tạo được ghi tại máy chủ hoặc dựa vào nhật ký tạo vé rõ ràng. Không suy diễn dữ liệu cũ thiếu căn cứ. {result.invalidDates>0?result.invalidDates+" bản ghi thiếu ngày hợp lệ bị loại khỏi kỳ thống kê.":""}</p>
 <div className="border-t pt-4 space-y-2"><h4 className="font-bold text-sm text-emerald-900">Cẩm nang dẫn khách tới đặt xe · 30 ngày</h4><p className="text-xs text-stone-600">Số lượt xem và bấm đặt xe đã được hệ thống ghi nhận, không phải số khách duy nhất hoặc số đơn thành công. Chưa gắn lượt bấm với vé đã thanh toán.</p>{!loaded?<p className="text-sm">Đang đọc tương tác…</p>:!metrics.enabled?<p className="text-sm text-amber-800">Chưa đọc được dữ liệu tương tác.</p>:!rows.length?<p className="text-sm text-stone-500">Chưa có tương tác được ghi nhận.</p>:rows.map(([id,s])=><div key={id} className="border rounded-xl p-3 flex flex-wrap items-center justify-between gap-2"><span className="font-bold text-xs flex-1 min-w-[150px]">{names.get(id)}</span><span className="text-xs">{s.view} xem · {s.booking_click} bấm đặt xe</span></div>)}</div>
 <div className="bg-stone-50 rounded-xl p-3 text-xs text-stone-700">Chưa tính tỷ lệ khách truy cập thành người mua khi thiếu nguồn lưu lượng hoặc liên kết phiên đặt vé. Không ghép các bộ đếm khác nhau để tạo tỷ lệ giả.</div></section>
}
