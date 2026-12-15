import type {Booking} from "../types";
import {normalizeBookingStatus,isHoldExpired} from "./bookingStatus";
import {dayDispatch,dispatchTicketCounts,bookingDay,bookingTime,bookedSeats,isCarTicket,money,remainingMoney,shiftDay} from "./dayDispatch";
export type AvailabilityTrip={id:string;time:string;remaining:number;locked:boolean};
export function tripChoice(trip:AvailabilityTrip,date:string,seats:number,now=Date.now(),after?:number){
 const time=bookingTime(trip.time),day=bookingDay(date);
 if(!time||!day)return {available:false,label:"Chưa rõ lịch"};
 const at=Date.parse(day+"T"+time+":00+07:00");
 if(at<=now)return {available:false,label:"Qua giờ"};
 if(after!==undefined&&at<=after)return {available:false,label:"Trước chiều đi"};
 if(trip.locked)return {available:false,label:"Đóng chuyến"};
 if(!Number.isFinite(trip.remaining)||!Number.isInteger(seats)||seats<1)return {available:false,label:"Chưa rõ chỗ"};
 if(trip.remaining<=0)return {available:false,label:"Hết chỗ"};
 if(trip.remaining<seats)return {available:false,label:"Chỉ còn "+trip.remaining+" chỗ"};
 return {available:true,label:"Còn "+trip.remaining+" chỗ"};
}
export function suggestTrips(trips:AvailabilityTrip[],date:string,seats:number,selected:string,now=Date.now(),after?:number){
 const base=bookingTime(selected);
 const mins=(s:string)=>Number(s.slice(0,2))*60+Number(s.slice(3,5));
 return trips.filter(t=>t.time!==selected&&tripChoice(t,date,seats,now,after).available).sort((a,b)=>base?Math.abs(mins(bookingTime(a.time))-mins(base))-Math.abs(mins(bookingTime(b.time))-mins(base))||a.time.localeCompare(b.time):a.time.localeCompare(b.time)).slice(0,3);
}
export function dispatchOverview(bookings:Booking[],today:string,now:number){
 const seen=new Set<string>(),rows=bookings.filter(b=>{if(!b.id||seen.has(b.id)||b.adminArchivedAt||!isCarTicket(b))return false;seen.add(b.id);return true});
 const current=dayDispatch(rows,today,"departure"),tomorrow=dayDispatch(rows,shiftDay(today,1),"departure"),created=dayDispatch(rows,today,"created");
 const confirmed=(b:Booking)=>normalizeBookingStatus(b.status,b.paymentReported)==="confirmed";
 const unresolved=rows.filter(b=>["pending_admin_confirmation","payment_invalid"].includes(normalizeBookingStatus(b.status,b.paymentReported)));
 const missingDriver=[...current.rows,...tomorrow.rows].filter(b=>confirmed(b)&&!(b.driverId||b.driverName));
 const incomplete=[...current.rows,...tomorrow.rows].filter(b=>confirmed(b)&&(!b.passengerName?.trim()||!b.passengerPhone?.trim()||!b.pickupPoint?.trim()||!b.dropoffPoint?.trim()||!bookingTime(b.departureTime)||b.type!=="private_charter"&&!bookedSeats(b)));
 const unpaid=created.rows.filter(b=>normalizeBookingStatus(b.status,b.paymentReported)==="awaiting_payment"&&Number.isFinite(Date.parse(b.holdExpiresAt||""))&&!isHoldExpired(b,now));
 const completed=current.rows.filter(b=>normalizeBookingStatus(b.status,b.paymentReported)==="completed");
 return {today:dispatchTicketCounts(current.rows),tomorrow:dispatchTicketCounts(tomorrow.rows),created:created.rows.length,unresolved,missingDriver,incomplete,unpaid,remaining:current.remaining,completedValue:completed.reduce((n,b)=>n+money(b.totalPrice),0),completedCount:completed.length};
}
export const csvCell=(value:unknown)=>{let s=String(value??"");if(/^[\s]*[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
export function safeSeoPath(path:string){return /^\/(?!\/)[^\\?#\s]*$/.test(path)&&!/%(?:2e|2f|5c)/i.test(path)&&!path.split("/").some(p=>p==="."||p==="..")&&!/^\/(admin|member|api)(\/|$)/i.test(path);}
