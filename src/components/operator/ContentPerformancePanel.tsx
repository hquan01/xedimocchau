import React,{useEffect,useState} from "react";
import {fetchContentPerformanceApi} from "../../lib/bookingApi";
type Report=Awaited<ReturnType<typeof fetchContentPerformanceApi>>;
export default function ContentPerformancePanel(){
 const [days,setDays]=useState<7|30>(7),[report,setReport]=useState<Report|null>(null),[error,setError]=useState(""),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;setReport(null);setError("");fetchContentPerformanceApi(days).then(r=>{if(active)setReport(r)}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Chưa tải được báo cáo.")});return()=>{active=false}},[days,revision]);
 return <section className="rounded-2xl bg-white border p-4 space-y-3">
 <div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-black text-lg text-emerald-900">Hiệu quả nội dung · 7.9</h3><p className="text-xs text-stone-600">Chỉ số tương tác đã ghi nhận trong kho dữ liệu hiện tại. Không phải lượt xem Google hoặc số khách duy nhất.</p></div><div className="flex gap-2">{([7,30] as const).map(d=><button key={d} type="button" aria-pressed={days===d} onClick={()=>setDays(d)} className="min-h-[44px] border rounded-xl px-3 text-xs font-bold">{d} ngày</button>)}<button type="button" onClick={()=>setRevision(v=>v+1)} className="min-h-[44px] border rounded-xl px-3 text-xs font-bold">Làm mới</button></div></div>
 {error?<p role="alert" className="text-sm text-red-800">{error}</p>:!report?<p role="status" className="text-sm text-stone-500">Đang tải thống kê…</p>:<>
 <p className="text-xs text-stone-600">{report.start} – {report.end} (UTC) · {report.items.length} bài đang công khai · {report.articlesWithEvents} bài có tương tác ghi nhận.</p>
 <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">{([["view","Lượt đọc ghi nhận"],["like","Thích"],["save","Lưu"],["share","Chia sẻ"],["booking_click","Bấm đặt xe"]] as const).map(([key,label])=><div key={key} className="rounded-xl border bg-stone-50 p-3"><p className="text-xs text-stone-600">{label}</p><b className="text-lg text-emerald-950">{report.totals[key].toLocaleString("vi-VN")}</b></div>)}</div>
 <p className="text-xs text-stone-600">Ghi nhận tương tác trong cẩm nang ứng dụng và lượt bấm nút đặt xe chính trên bài SEO (từ khi bật). Lượt xem trang SEO theo Vercel Web Analytics là chỉ số riêng. Bấm đặt xe không đồng nghĩa đã đặt vé thành công. Không tính tỷ lệ chuyển đổi từ các bộ đếm độc lập; số 0 chỉ là chưa có sự kiện được lưu trong kỳ.</p>
 <div className="overflow-x-auto"><table className="w-full text-xs"><thead><tr>{["Bài viết","Đọc","Thích","Lưu","Chia sẻ","Bấm đặt xe"].map(h=><th key={h} className="p-2 border-b text-left">{h}</th>)}</tr></thead><tbody>{report.items.map(r=><tr key={r.id} className="border-b"><td className="p-2 min-w-[180px]">{r.title}<span className="block text-stone-500">{r.category}</span></td>{[r.view,r.like,r.save,r.share,r.booking_click].map((n,i)=><td key={i} className="p-2">{n.toLocaleString("vi-VN")}</td>)}</tr>)}</tbody></table></div>
 <p className="text-xs text-stone-500">{report.excludedDailyRows} dòng thống kê thuộc bài không còn công khai hoặc không đối chiếu được đã loại khỏi báo cáo.</p>
 </>}
 </section>
}
