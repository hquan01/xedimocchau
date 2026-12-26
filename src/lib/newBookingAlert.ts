import type {Booking} from "../types";
import {bookingDay,bookingTime} from "./dayDispatch";
import {normalizeBookingStatus} from "./bookingStatus";
export const NEW_BOOKING_ALERT_AGE=24*3600_000;
export function isRecentAlertTimestamp(value:string|undefined,now=Date.now()){
 const t=Date.parse(value||"");return Number.isFinite(t)&&t<=now+60_000&&now-t<NEW_BOOKING_ALERT_AGE;
}
export function isFutureBookingDeparture(b:Pick<Booking,"travelDate"|"departureTime">,now=Date.now()){
 const day=bookingDay(b.travelDate),time=bookingTime(b.departureTime);
 return !!day&&!!time&&Date.parse(day+"T"+time+":00+07:00")>now;
}
export function isNewBookingAlertEligible(b:Booking|undefined,now=Date.now()){
 if(!b||b.adminArchivedAt||b.charterArchivedAt||b.bookingChannel==="admin"||!["limousine","shared_car","private_charter"].includes(b.type))return false;
 return isRecentAlertTimestamp(b.bookingDate,now)&&isFutureBookingDeparture(b,now)&&["awaiting_payment","pending_admin_confirmation"].includes(normalizeBookingStatus(b.status,b.paymentReported));
}
