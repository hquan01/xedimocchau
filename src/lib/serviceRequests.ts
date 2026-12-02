/** Public inquiries are stored in Firestore; never pretend a browser-only draft reached Admin. */
import { auth } from '../firebase';

export type ServiceKind = 'taxi' | 'motorbike' | 'other';
export type InquiryStatus = 'pending' | 'contacted' | 'confirmed' | 'completed' | 'cancelled';
export interface ServiceInquiry {
  id: string;
  kind: ServiceKind;
  customerName: string;
  customerPhone: string;
  status: InquiryStatus;
  createdAt: string;
  pickupPoint?: string;
  dropoffPoint?: string;
  travelDate?: string;
  departureTime?: string;
  seats?: number;
  bikeType?: string;
  quantity?: number;
  startDate?: string;
  endDate?: string;
  deliveryLocation?: string;
  notes?: string;
  quotedPrice?: number;
  serviceName?:string;
  ticketCode?:string;
  confirmedAt?:string;
}

export const validVietnamPhone = (v: string) => /^(?:\+84|84|0)[35789]\d{8}$/.test(v.replace(/[\s.\-]/g, ''));

async function serviceApi<T>(path:string,body?:unknown):Promise<T>{
  const token=await auth.currentUser?.getIdToken();
  const r=await fetch("/api"+path,{method:body===undefined?"GET":"POST",cache:"no-store",credentials:"include",headers:{"Content-Type":"application/json","X-Admin-Session":"1",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const j=await r.json().catch(()=>null);if(!r.ok||!j)throw new Error(j?.error||"Không đồng bộ được đơn dịch vụ.");
  return j;
}
export async function submitServiceInquiry(input:Omit<ServiceInquiry,"id"|"createdAt"|"status">):Promise<string>{
  const r=await serviceApi<{order:ServiceInquiry}>("/services/request",input);return r.order.id;
}
export function subscribeServiceInquiries(onChange:(orders:ServiceInquiry[])=>void,onError:(error:Error)=>void){
  let active=true,busy=false;
  const poll=async()=>{if(busy||!active)return;busy=true;try{const r=await serviceApi<{orders:ServiceInquiry[]}>("/admin/services");if(active)onChange(r.orders)}catch(e:any){if(active)onError(e)}finally{busy=false}};
  void poll();const timer=window.setInterval(poll,10000);window.addEventListener("focus",poll);return()=>{active=false;window.clearInterval(timer);window.removeEventListener("focus",poll)};
}
export async function updateServiceInquiryStatus(id:string,status:InquiryStatus,quotedPrice?:number){
  return serviceApi<{order:ServiceInquiry}>("/admin/services/status",{id,status,quotedPrice});
}
export function fetchMyServiceOrders(){return serviceApi<{orders:ServiceInquiry[]}>("/members/services");}
export function lookupServiceOrders(code:string,phone:string){return serviceApi<{orders:ServiceInquiry[]}>("/services/lookup",{code,phone});}
