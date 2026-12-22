import type {Booking} from "../types";
import {normalizeBookingStatus} from "./bookingStatus";
export type DayMode="departure"|"created";
export function vietnamDay(now=Date.now()){return new Date(now+7*3600000).toISOString().slice(0,10);}
export function shiftDay(day:string,offset:number){return new Date(Date.parse(day+"T00:00:00Z")+offset*86400000).toISOString().slice(0,10);}
function validDate(y:string,m:string,d:string){
 const v=y+"-"+m.padStart(2,"0")+"-"+d.padStart(2,"0");
 const t=Date.parse(v+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v?v:"";
}
export function bookingDay(raw?:string,instant=false){
 const s=String(raw||"").trim();
 if(instant&&/^\d{4}-\d{2}-\d{2}T/.test(s)){
  const t=Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)?s:s+"+07:00");
  return Number.isFinite(t)?vietnamDay(t):"";
 }
 let m=/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:$|T| )/.exec(s);
 if(m)return validDate(m[1],m[2],m[3]);
 m=/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:$| )/.exec(s);
 return m?validDate(m[3],m[2],m[1]):"";
}
export function bookingTime(raw?:string){
 const m=/^(\d{1,2}):(\d{2})$/.exec(String(raw||"").trim());
 return m&&Number(m[1])<24&&Number(m[2])<60?m[1].padStart(2,"0")+":"+m[2]:"";
}
export function bookedSeats(b:Pick<Booking,"seatCount"|"seatNumbers">){
 const n=Number(b.seatCount);if(Number.isInteger(n)&&n>0)return n;
 return b.seatNumbers?.filter(Boolean).length||0;
}
export function money(n:unknown){const v=Number(n);return Number.isFinite(v)&&v>0?Math.round(v):0;}
export function remainingMoney(b:Booking){return Math.max(0,money(b.totalPrice)-money(b.depositAmount??b.actualAmountReceived));}
export function isCarTicket(b:Booking){return ["limousine","shared_car","private_charter"].includes(b.type)&&!(b.type==="private_charter"&&!b.ticketCode);}
export function activeDailyTicket(b:Booking){return !["cancelled","no_show"].includes(normalizeBookingStatus(b.status,b.paymentReported));}
export function routeLabel(b:Booking){
 const route=String(b.routeSelection||"").trim();
 if(b.type==="private_charter")return [b.pickupPoint,b.dropoffPoint].filter(Boolean).join(" → ")||"Hành trình theo yêu cầu";
 if(route==="HN_MC")return "Hà Nội → Mộc Châu";
 if(route==="MC_HN")return "Mộc Châu → Hà Nội";
 return route.replace(/\s*(?:➔|→|->| - )\s*/g," → ")||"Chưa có tuyến";
}
export function dayDispatch(bookings:Booking[],day:string,mode:DayMode){
 const seen=new Set<string>();const groups=new Map<string,{id:string;date:string;time:string;route:string;type:Booking["type"];rows:Booking[]}>();
 const rows:Booking[]=[];
 for(const b of bookings){
  if(!b.id||seen.has(b.id)||b.adminArchivedAt||!isCarTicket(b))continue;
  seen.add(b.id);
  if(bookingDay(mode==="departure"?b.travelDate:b.bookingDate,mode==="created")!==day)continue;
  rows.push(b);
  const date=bookingDay(b.travelDate),time=bookingTime(b.departureTime),route=routeLabel(b);
  // A private charter is an individual vehicle booking, even if route and time match.
  const id=JSON.stringify([date,time,route,b.type,b.type==="private_charter"?b.id:""]);
  let g=groups.get(id);if(!g){g={id,date,time,route,type:b.type,rows:[]};groups.set(id,g)}g.rows.push(b);
 }
 const active=rows.filter(activeDailyTicket);
 const confirmed=active.filter(b=>["confirmed","completed"].includes(normalizeBookingStatus(b.status,b.paymentReported)));
 const seats=confirmed.filter(b=>b.type!=="private_charter").reduce((s,b)=>s+bookedSeats(b),0);
 const sorted=[...groups.values()].sort((a,b)=>(a.date||"9999").localeCompare(b.date||"9999")||(a.time||"99:99").localeCompare(b.time||"99:99")||a.route.localeCompare(b.route,"vi"));
 return {rows,groups:sorted,active:active.length,confirmed:confirmed.length,pending:active.length-confirmed.length,seats,charters:confirmed.filter(b=>b.type==="private_charter").length,remaining:confirmed.filter(b=>normalizeBookingStatus(b.status,b.paymentReported)==="confirmed").reduce((s,b)=>s+remainingMoney(b),0),activeGroups:sorted.filter(g=>g.rows.some(activeDailyTicket)).length};
}

/** A booking record may cover several passenger tickets, or one whole charter vehicle. */
export function dispatchTicketCounts(rows:Booking[]){
 const active=rows.filter(activeDailyTicket);
 const confirmed=active.filter(b=>["confirmed","completed"].includes(normalizeBookingStatus(b.status,b.paymentReported)));
 const seats=(list:Booking[])=>list.filter(b=>b.type==="limousine"||b.type==="shared_car").reduce((n,b)=>n+bookedSeats(b),0);
 return {orders:rows.length,activeOrders:active.length,confirmedOrders:confirmed.length,seatTickets:seats(active),confirmedSeatTickets:seats(confirmed),charters:active.filter(b=>b.type==="private_charter").length,confirmedCharters:confirmed.filter(b=>b.type==="private_charter").length,unknownSeatOrders:active.filter(b=>b.type!=="private_charter"&&!bookedSeats(b)).length};
}
export function dispatchTicketLabel(rows:Booking[]){
 const c=dispatchTicketCounts(rows);
 const parts=[c.seatTickets+" vé ghế",c.charters?c.charters+" xe riêng":"",c.unknownSeatOrders?c.unknownSeatOrders+" đơn chưa rõ số ghế":"",c.orders+" đơn đặt"].filter(Boolean);
 return parts.join(" · ");
}

/** Classify the two primary routes without counting private charter vehicles as passenger seats. */
export function dispatchDirection(b:Booking):"HN_MC"|"MC_HN"|"other"|"charter"{
 if(b.type==="private_charter")return "charter";
 const route=routeLabel(b).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\s+/g,"");
 if(route==="hanoi→mocchau")return "HN_MC";
 if(route==="mocchau→hanoi")return "MC_HN";
 return "other";
}
export function dispatchDirectionCounts(rows:Booking[]){
 const active=rows.filter(activeDailyTicket);
 return {HN_MC:dispatchTicketCounts(active.filter(b=>dispatchDirection(b)==="HN_MC")),MC_HN:dispatchTicketCounts(active.filter(b=>dispatchDirection(b)==="MC_HN")),other:dispatchTicketCounts(active.filter(b=>dispatchDirection(b)==="other")),charter:dispatchTicketCounts(active.filter(b=>dispatchDirection(b)==="charter"))};
}
