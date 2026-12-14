// Only non-personal itinerary choices may be saved. A draft is never a reservation.
export const BOOKING_DRAFT_KEY="qt-booking-itinerary-v3";
export type BookingDraft={version:1;savedAt:number;service:"limousine"|"shared"|"charter";direction:"HN_MC"|"MC_HN";outDate:string;outSeats:number;roundTrip:boolean;retDate:string;retSeats:number};
export function validTripDay(value:unknown):value is string{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value;
}
export function sanitizeBookingDraft(raw:unknown,today:string,now=Date.now()):BookingDraft|null{
 if(!raw||typeof raw!=="object"||!validTripDay(today))return null;
 const r=raw as Record<string,unknown>;
 if(r.version!==1||typeof r.savedAt!=="number"||!Number.isFinite(r.savedAt)||r.savedAt>now||now-r.savedAt>24*3600000)return null;
 const service=r.service;
 if(service!=="limousine"&&service!=="shared"&&service!=="charter")return null;
 if(r.direction!=="HN_MC"&&r.direction!=="MC_HN")return null;
 if(!validTripDay(r.outDate)||r.outDate<today)return null;
 const seats=(n:unknown,max:number)=>typeof n==="number"&&Number.isInteger(n)&&n>=1&&n<=max?n:1;
 const roundTrip=service==="limousine"&&r.roundTrip===true&&validTripDay(r.retDate)&&r.retDate>=r.outDate;
 return {version:1,savedAt:r.savedAt,service,direction:r.direction,outDate:r.outDate,outSeats:seats(r.outSeats,service==="shared"?6:9),roundTrip,retDate:roundTrip&&validTripDay(r.retDate)?r.retDate:r.outDate,retSeats:seats(r.retSeats,9)};
}
export function isFutureTripTime(day:string,time:string,now=Date.now()){
 if(!validTripDay(day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return false;
 return Date.parse(day+"T"+time+":00+07:00")>now;
}
