import type {Booking,FinancialTransaction} from "../types";
import {bookingDay,vietnamDay,shiftDay,bookedSeats,money} from "./dayDispatch";
import {normalizeBookingStatus,isHoldExpired} from "./bookingStatus";
const car=(b:Booking)=>["limousine","shared_car","private_charter"].includes(b.type);
function route(b:Booking){
 if(b.type==="private_charter")return "Xe riêng / theo yêu cầu";
 const v=String(b.routeSelection||"").trim();
 if(v==="HN_MC"||v.startsWith("Hà Nội")&&v.includes("Mộc Châu"))return "Hà Nội → Mộc Châu";
 if(v==="MC_HN"||v.startsWith("Mộc Châu")&&v.includes("Hà Nội"))return "Mộc Châu → Hà Nội";
 return "Khác / chưa rõ";
}
function bucket(){return {records:0,orders:0,quotes:0,other:0,confirmed:0,completed:0,cancelled:0,noShow:0,awaitingPayment:0,expired:0,needsReview:0,unknownStatus:0,seats:0,unknownSeatOrders:0,charters:0,confirmedValue:0,cashIn:0,cashOut:0,cashNet:0,transactions:0};}
export function businessAnalytics(bookings:Booking[],transactions:FinancialTransaction[],days:number,now=Date.now()){
 const end=vietnamDay(now),start=shiftDay(end,1-days),previousStart=shiftDay(start,-days),previousEnd=shiftDay(start,-1);
 const current=bucket(),previous=bucket(),daily=Array.from({length:days},(_,i)=>({day:shiftDay(start,i),...bucket()})),byDay=new Map(daily.map(d=>[d.day,d])),routes=new Map<string,ReturnType<typeof bucket>>(),services=new Map<string,ReturnType<typeof bucket>>();
 const seen=new Set<string>(),eligible=new Set<string>();let invalidDates=0,duplicateBookings=0,unlinkedTransactions=0,invalidTransactions=0,duplicateTransactions=0;
 function count(g:ReturnType<typeof bucket>,b:Booking){
  g.records++;
  if(b.type==="private_charter"&&!b.ticketCode){g.quotes++;return;}
  if(!b.ticketCode){g.other++;return;}
  g.orders++;
  if(!["awaiting_payment","pending_admin_confirmation","payment_invalid","confirmed","completed","cancelled","no_show","pending","success"].includes(b.status)){g.unknownStatus++;return;}
  const status=normalizeBookingStatus(b.status,b.paymentReported);
  if(status==="confirmed"||status==="completed"){
   g.confirmed++;g.confirmedValue+=money(b.totalPrice);
   if(status==="completed")g.completed++;
   if(b.type==="private_charter")g.charters++;else{const qty=bookedSeats(b);g.seats+=qty;if(!qty)g.unknownSeatOrders++;}
  }else if(status==="cancelled")g.cancelled++;
  else if(status==="no_show")g.noShow++;
  else if(status==="awaiting_payment"){if(isHoldExpired(b,now))g.expired++;else g.awaitingPayment++;}
  else g.needsReview++;
 }
 for(const b of bookings){
  if(!b.id||!car(b))continue;if(seen.has(b.id)){duplicateBookings++;continue;}seen.add(b.id);eligible.add(b.id);
  const date=bookingDay(b.bookingDate,true);if(!date){invalidDates++;continue;}
  if(date<previousStart||date>end)continue;
  if(date<start){count(previous,b);continue;}
  count(current,b);count(byDay.get(date)!,b);
  const r=route(b),service=b.type;for(const [map,key] of [[routes,r],[services,service]] as const){let g=map.get(key);if(!g){g=bucket();map.set(key,g);}count(g,b);}
 }
 const txSeen=new Set<string>();
 function cash(g:ReturnType<typeof bucket>,amount:number){g.cashNet+=amount;g.cashIn+=Math.max(0,amount);g.cashOut+=Math.max(0,-amount);g.transactions++;}
 for(const t of transactions){
  if(!t.id||t.status!=="confirmed"||!["cash","bank_transfer"].includes(t.method))continue;
  if(txSeen.has(t.id)){duplicateTransactions++;continue;}txSeen.add(t.id);
  const date=bookingDay(t.timestamp,true),amount=t.signedAmount;
  if(!date||typeof amount!=="number"||!Number.isFinite(amount)){invalidTransactions++;continue;}
  if(date<previousStart||date>end)continue;
  if(!eligible.has(t.bookingId)){unlinkedTransactions++;continue;}
  if(date<start)cash(previous,amount);else{cash(current,amount);cash(byDay.get(date)!,amount);}
 }
 return {start,end,previousStart,previousEnd,current,previous,daily,routes:[...routes].map(([label,g])=>({label,...g})),services:[...services].map(([label,g])=>({label,...g})),quality:{invalidDates,duplicateBookings,unlinkedTransactions,invalidTransactions,duplicateTransactions}};
}
