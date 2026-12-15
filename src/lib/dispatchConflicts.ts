import type {TripOperationConfig} from "../types";
import {bookingDay,bookingTime} from "./dayDispatch";
export function dispatchConflicts(tripOps:Record<string,TripOperationConfig>,activeTripKey:string,selectedDate:string,selectedTime:string,vehicleId:string,driverId:string,bufferHours:number){
 const start=Date.parse(bookingDay(selectedDate)+"T"+bookingTime(selectedTime)+":00+07:00");
 if(!Number.isFinite(start))return [];
 const buffer=Number.isFinite(bufferHours)&&bufferHours>0?bufferHours:6;
 return Object.entries(tripOps).filter(([key,op])=>{
  if(key===activeTripKey||op.tripStatus==="cancelled"||String(op.tripStatus)==="completed")return false;
  if(!((vehicleId&&op.vehicleId===vehicleId)||(driverId&&op.driverId===driverId)))return false;
  const at=Date.parse(bookingDay(op.travelDate)+"T"+bookingTime(op.departureTime)+":00+07:00");
  return !Number.isFinite(at)||Math.abs(at-start)<buffer*3600000;
 }).map(([,op])=>op);
}
