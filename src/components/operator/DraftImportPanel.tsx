import React,{useState} from "react";
import {draftImportRows} from "../../lib/draftImport.js";
import {importArticleDraftsApi} from "../../lib/bookingApi";
export default function DraftImportPanel(){
 const [rows,setRows]=useState<any[]>([]),[status,setStatus]=useState(""),[preview,setPreview]=useState(false),[busy,setBusy]=useState(false);
 const pick=async(file?:File)=>{setPreview(false);setRows([]);setStatus("");if(!file)return;try{if(file.size>250000)throw Error("Gói quá lớn; chọn từng tệp đợt.");const raw=JSON.parse(await file.text());const clean=draftImportRows(Array.isArray(raw)?raw:raw.changes);setRows(clean);setStatus("Đã đọc "+clean.length+" bài nháp. Chưa lưu.");}catch(e){setStatus(e instanceof Error?e.message:"Không đọc được tệp.");}};
 const run=async(check:boolean)=>{if(busy||!rows.length)return;setBusy(true);try{const r=await importArticleDraftsApi(rows,check);if(check){setPreview(r.preview===true);setStatus("Kiểm tra kho: "+r.count+" bài mới, dự kiến "+r.projectedBytes+" byte nội dung. Chưa lưu.");}else{setPreview(false);setRows([]);setStatus("Đã lưu gói dưới dạng bản nháp, chưa xuất bản.");window.dispatchEvent(new Event("travel-content-updated"));}}catch(e){setPreview(false);setStatus(e instanceof Error?e.message:"Không xử lý được gói.");}finally{setBusy(false);}};
 return <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 space-y-2">
 <h4 className="font-bold text-sm text-emerald-950">Nhập gói bài nháp Smart Content</h4><p className="text-xs">Kiểm tra toàn bộ kho (kể cả nháp và URL cũ), dung lượng và trùng ID/tiêu đề. Chỉ thêm bài mới ở trạng thái ẩn; loại ảnh và lượt tương tác nhập sẵn. Không ghi đè, không tự đăng.</p>
 <input type="file" accept=".json,application/json" disabled={busy} aria-label="Chọn gói bài nháp JSON" onChange={e=>void pick(e.target.files?.[0])}/>
 {rows.length>0&&<div className="max-h-48 overflow-auto text-xs space-y-1">{rows.map(r=><p key={r.id}>{r.categoryLabel} · {r.title}</p>)}</div>}
 <div className="flex flex-wrap gap-2"><button type="button" disabled={busy||!rows.length} onClick={()=>void run(true)} className="border rounded-lg min-h-[44px] px-3 font-bold text-xs disabled:opacity-40">Kiểm tra trước khi nhập</button><button type="button" disabled={busy||!preview} onClick={()=>{if(confirm("Lưu các bài mới ở trạng thái bản nháp, không xuất bản?"))void run(false)}} className="bg-emerald-900 text-white rounded-lg min-h-[44px] px-3 font-bold text-xs disabled:opacity-40">Lưu bản nháp</button></div>
 <p role="status" className="text-xs">{status}</p></section>
}
