import {useCallback,useEffect,useRef,useState} from "react";
import {getEcosystemArchiveApi,writeEcosystemArchiveApi} from "./bookingApi";
import {validEcosystemRows,type EcosystemKind} from "./ecosystemArchive";
// Private records must never fall back to fabricated or device-only data.
export function usePrivateEcosystem<T>(kind:EcosystemKind){
 const [items,setItems]=useState<T[]>([]),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(""),[readOnly,setReadOnly]=useState(true);
 const revision=useRef(""),locked=useRef(false),mounted=useRef(false);
 const reload=useCallback(async()=>{
  if(locked.current)return;
  locked.current=true;revision.current="";setLoading(true);setError("");setItems([]);
  try{
   const result=await getEcosystemArchiveApi<T>(kind);
   if(!result.revision||!validEcosystemRows(kind,result.items))throw Error("Kho dữ liệu không hợp lệ. Không được chỉnh sửa.");
   if(!mounted.current)return;
   revision.current=result.revision;setItems(result.items);setReadOnly(result.readOnly!==false);
  }catch(e){if(mounted.current){setReadOnly(true);setError((e as Error).message||"Không đọc được kho dữ liệu riêng.");}}
  finally{locked.current=false;if(mounted.current)setLoading(false);}
 },[kind]);
 useEffect(()=>{mounted.current=true;void reload();return()=>{mounted.current=false;}},[reload]);
 const save=async(next:T[])=>{
  if(locked.current||readOnly||!revision.current)throw Error("Kho chưa sẵn sàng hoặc đang lưu. Hãy kiểm tra lại.");
  if(!validEcosystemRows(kind,next))throw Error("Dữ liệu không hợp lệ. Chưa gửi lên máy chủ.");
  locked.current=true;setSaving(true);
  try{
   const result=await writeEcosystemArchiveApi(kind,next,"save",revision.current);
   if(result.status!=="saved"||!result.revision||!validEcosystemRows(kind,result.items))throw Error("Chưa xác nhận được kết quả lưu.");
   revision.current=result.revision;
   if(mounted.current){setItems(result.items!);setError("");}
  }catch(e){
   revision.current="";
   if(mounted.current){setReadOnly(true);setError((e as Error).message+" — Tải lại kho trước khi sửa tiếp.");}
   throw e;
  }finally{locked.current=false;if(mounted.current)setSaving(false);}
 };
 return {items,loading,saving,error,readOnly,save,reload};
}
