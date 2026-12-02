import type {Booking} from "../types";
import {normalizeBookingStatus} from "../lib/bookingStatus";
import {rewardPointsForBooking,POINT_VALUE_VND} from "../lib/loyalty";

export const WELCOME_POINTS=10;
export const VOUCHER_VALUES=[10000,20000,30000,50000,100000,200000] as const;
export interface WalletEntry {id:string;delta:number;reason:string;at:string;bookingId?:string;voucherCode?:string}
export interface WalletVoucher {code:string;value:number;points:number;createdAt:string;status:"available"|"used";bookingId?:string}
export interface MemberWallet {uid:string;entries:WalletEntry[];bookingAwards:Record<string,number>;vouchers:Record<string,WalletVoucher>}
function fail(message:string,statusCode=400):never{throw Object.assign(new Error(message),{statusCode})}
function integer(n:unknown,min=0,max=1000000):n is number{return typeof n==="number"&&Number.isSafeInteger(n)&&n>=min&&n<=max}
function append(w:MemberWallet,entry:WalletEntry){if(w.entries.some(x=>x.id===entry.id))return false;w.entries.push(entry);return true}
export function walletBalance(w:MemberWallet){return w.entries.reduce((sum,e)=>sum+e.delta,0)}
export function initializeWallet(uid:string,openingPoints:number,previousAwards:Record<string,number>,now:string,welcome:boolean):MemberWallet{
 if(!uid||!integer(openingPoints))fail("Số dư mở ví không hợp lệ.");
 const awards:Record<string,number>={};
 for(const [id,n] of Object.entries(previousAwards)){if(!id||!integer(n,1,200))fail("Điểm vé cũ không hợp lệ.");awards[id]=n;}
 const w:MemberWallet={uid,entries:[],bookingAwards:awards,vouchers:{}};
 append(w,{id:"opening",delta:openingPoints,reason:"Số dư đã đối soát",at:now});
 if(welcome)append(w,{id:"welcome",delta:WELCOME_POINTS,reason:"Thưởng đăng ký hội viên",at:now});
 return w;
}
// Previously credited tickets retain the exact imported credit. Do not top up old
// orders automatically: the legacy balance may already include that adjustment.
export function reconcileWallet(w:MemberWallet,bookings:Booking[],now:string){
 for(const b of bookings){
  if(b.userId!==w.uid)continue;
  const status=normalizeBookingStatus(b.status,b.paymentReported);
  const previous=w.bookingAwards[b.id]||0;
  if(status==="confirmed"||status==="completed"){
   if(previous)continue;
   const n=rewardPointsForBooking(b);
   if(!n)continue;
   const cycle=w.entries.filter(e=>e.bookingId===b.id&&e.delta>0&&e.reason==="Thưởng ghế đã xác nhận").length;
   if(append(w,{id:"award:"+b.id+":"+cycle,delta:n,reason:"Thưởng ghế đã xác nhận",at:now,bookingId:b.id}))w.bookingAwards[b.id]=n;
  }else if(previous&&["cancelled","no_show","payment_invalid"].includes(status)){
   const cycle=w.entries.filter(e=>e.bookingId===b.id&&e.reason==="Thu hồi điểm vé").length;
   if(append(w,{id:"reverse:"+b.id+":"+cycle,delta:-previous,reason:"Thu hồi điểm vé",at:now,bookingId:b.id}))delete w.bookingAwards[b.id];
  }
 }
 return w;
}
export function redeemWalletVoucher(w:MemberWallet,value:number,code:string,now:string){
 if(!(VOUCHER_VALUES as readonly number[]).includes(value))fail("Mệnh giá voucher không hợp lệ.");
 const points=value/POINT_VALUE_VND;
 if(walletBalance(w)<points)fail("Không đủ điểm để đổi voucher.",409);
 if(Object.keys(w.bookingAwards).length===0)fail("Voucher dùng từ lần đặt vé tiếp theo sau vé đầu đã xác nhận.",409);
 if(!/^QTPOINT-[A-F0-9]{24}$/.test(code)||w.vouchers[code])fail("Mã voucher không hợp lệ.",409);
 const voucher:WalletVoucher={code,value,points,createdAt:now,status:"available"};
 w.vouchers[code]=voucher;
 append(w,{id:"redeem:"+code,delta:-points,reason:"Đổi voucher "+value.toLocaleString("vi-VN")+"đ",at:now,voucherCode:code});
 return voucher;
}
export function walletSummary(w:MemberWallet){
 const balance=walletBalance(w);
 return {points:Math.max(0,balance),pendingRecovery:Math.max(0,-balance),rewardedBookingIds:Object.keys(w.bookingAwards),entries:w.entries,vouchers:Object.values(w.vouchers)};
}
