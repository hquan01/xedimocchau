import test from "node:test";import assert from "node:assert/strict";
import {dayDispatch,bookingDay,bookingTime,bookedSeats,vietnamDay,shiftDay,dispatchTicketCounts,dispatchTicketLabel,dispatchDirectionCounts} from "../src/lib/dayDispatch.ts";
const base={id:"a",type:"limousine",ticketCode:"QT1",bookingDate:"2026-12-13T18:00:00Z",travelDate:"14/12/2026",departureTime:"6:00",routeSelection:"HN_MC",status:"confirmed",seatCount:6,seatNumbers:["s1"],totalPrice:1800000,depositAmount:900000};
test("Vietnam date and legacy date formats, strict calendar",()=>{assert.equal(vietnamDay(Date.parse("2026-12-13T18:00:00Z")),"2026-12-14");assert.equal(bookingDay(base.bookingDate,true),"2026-12-14");assert.equal(bookingDay("14/12/2026"),"2026-12-14");assert.equal(bookingDay("31/02/2026"),"");assert.equal(shiftDay("2026-12-31",1),"2027-01-01");assert.equal(bookingTime("6:00"),"06:00");assert.equal(bookingTime("25:00"),"");});
test("seat count takes precedence over partial assigned seat list",()=>{assert.equal(bookedSeats(base),6);assert.equal(bookedSeats({seatNumbers:["s1","s2"]}),2);assert.equal(bookedSeats({}),0);});
test("departure day differs from booking day; all times including past are visible",()=>{const b={...base,id:"b",travelDate:"2026-12-15",departureTime:"19:00"};assert.equal(dayDispatch([base,b],"2026-12-14","departure").rows.length,1);const s=dayDispatch([base,b],"2026-12-14","created");assert.equal(s.rows.length,2);assert.equal(s.groups[0].time,"06:00");});
test("do not inflate confirmed seats or mix private vehicle capacity, cancelled orders, duplicates and archived bookings",()=>{const rows=[base,base,{...base,id:"b",status:"cancelled"},{...base,id:"c",status:"awaiting_payment"},{...base,id:"d",type:"private_charter",seatCount:9},{...base,id:"e",type:"private_charter",ticketCode:undefined},{...base,id:"f",adminArchivedAt:"x"},{...base,id:"g",type:"combo"}];const s=dayDispatch(rows,"2026-12-14","departure");assert.equal(s.rows.length,4);assert.equal(s.active,3);assert.equal(s.confirmed,2);assert.equal(s.pending,1);assert.equal(s.seats,6);assert.equal(s.charters,1);assert.equal(s.remaining,1800000);assert.equal(s.groups.length,2);});
test("same time opposite routes and separate charter orders do not merge",()=>{const s=dayDispatch([base,{...base,id:"b",routeSelection:"MC_HN"},{...base,id:"c",type:"private_charter"},{...base,id:"d",type:"private_charter"}],"2026-12-14","departure");assert.equal(s.groups.length,4);});

test("six passenger tickets in one order are not labelled one ticket",()=>{const c=dispatchTicketCounts([base]);assert.equal(c.seatTickets,6);assert.equal(c.orders,1);assert.equal(c.confirmedSeatTickets,6);assert.equal(dispatchTicketLabel([base]),"6 vé ghế · 1 đơn đặt");});
test("charter capacity and cancelled orders are not passenger tickets",()=>{const rows=[base,{...base,id:"b",type:"private_charter",seatCount:9},{...base,id:"c",status:"cancelled",seatCount:5},{...base,id:"d",status:"pending_admin_confirmation",seatCount:2}];const c=dispatchTicketCounts(rows);assert.equal(c.seatTickets,8);assert.equal(c.confirmedSeatTickets,6);assert.equal(c.charters,1);assert.equal(c.orders,4);assert.equal(c.activeOrders,3);assert.equal(dispatchTicketLabel(rows),"8 vé ghế · 1 xe riêng · 4 đơn đặt");});

import {dispatchConflicts} from "../src/lib/dispatchConflicts.ts";
const op=(key,date,time,vehicleId="v1",driverId="d1",tripStatus="open")=>({tripKey:key,travelDate:date,departureTime:time,vehicleId,driverId,tripStatus,capacity:9,driverPublished:false,routeSelection:"HN_MC"});
test("dispatch buffer detects same slot, adjacent slots, midnight crossings and independent driver conflicts",()=>{
 const ops={current:op("current","2026-12-15","01:00"),same:op("same","2026-12-15","01:00"),prior:op("prior","2026-12-14","23:00"),next:op("next","2026-12-15","04:00"),driver:op("driver","2026-12-15","03:00","v2","d1"),boundary:op("boundary","2026-12-15","07:00"),cancelled:op("cancelled","2026-12-15","02:00","v1","d1","cancelled"),other:op("other","2026-12-15","02:00","v2","d2"),bad:op("bad","2026-12-15","invalid")};
 const keys=(vehicle,driver,hours)=>dispatchConflicts(ops,"current","2026-12-15","01:00",vehicle,driver,hours).map(x=>x.tripKey);
 assert.deepEqual(keys("v1","d1",6),["same","prior","next","driver","bad"]);
 assert.deepEqual(keys("v1","",6),["same","prior","next","bad"]);
 assert.deepEqual(keys("","d1",2),["same","bad"]);
 assert.deepEqual(keys("","",6),[]);
 assert.ok(keys("v1","",7).includes("boundary"));
});

test("seven-day direction totals separate reverse routes, other routes, charters and inactive orders",()=>{
 const rows=[base,{...base,id:"return",routeSelection:"Mộc Châu ➔ Hà Nội",seatCount:3},{...base,id:"other",routeSelection:"Hà Nội ➔ Vân Hồ",seatCount:2},{...base,id:"charter",type:"private_charter",seatCount:9},{...base,id:"cancel",status:"cancelled",seatCount:5},{...base,id:"tomorrow",travelDate:"2026-12-15",seatCount:1},base];
 const day=dayDispatch(rows,"2026-12-14","departure"),c=dispatchDirectionCounts(day.rows);
 assert.equal(c.HN_MC.seatTickets,6);assert.equal(c.MC_HN.seatTickets,3);assert.equal(c.other.seatTickets,2);assert.equal(c.charter.charters,1);assert.equal(c.charter.seatTickets,0);assert.equal(c.HN_MC.activeOrders,1);
 assert.equal(c.HN_MC.seatTickets+c.MC_HN.seatTickets+c.other.seatTickets,dispatchTicketCounts(day.rows).seatTickets);
 assert.equal(dispatchDirectionCounts(dayDispatch(rows,"2026-12-15","departure").rows).HN_MC.seatTickets,1);
});

test("new booking alerts reject old documents replayed during sync, departed trips and processed orders",async()=>{
 const {isNewBookingAlertEligible,isRecentAlertTimestamp}=await import("../src/lib/newBookingAlert.ts");
 const now=Date.parse("2026-12-22T07:00:00Z");
 const b={...base,type:"limousine",bookingDate:"2026-12-22T06:55:00Z",travelDate:"2026-12-23",departureTime:"06:00",status:"awaiting_payment",paymentReported:false};
 assert.equal(isNewBookingAlertEligible(b,now),true);
 assert.equal(isNewBookingAlertEligible({...b,travelDate:"2026-12-19"},now),false);
 assert.equal(isNewBookingAlertEligible({...b,bookingDate:"2026-12-19T00:00:00Z"},now),false);
 assert.equal(isNewBookingAlertEligible({...b,travelDate:"2026-12-22",departureTime:"06:00"},now),false);
 for(const status of ["confirmed","completed","cancelled","no_show","payment_invalid"])assert.equal(isNewBookingAlertEligible({...b,status},now),false);
 assert.equal(isNewBookingAlertEligible({...b,bookingChannel:"admin"},now),false);
 assert.equal(isNewBookingAlertEligible({...b,adminArchivedAt:"2026-12-22"},now),false);
 assert.equal(isRecentAlertTimestamp("2026-12-19T00:00:00Z",now),false);
 assert.equal(isRecentAlertTimestamp(undefined,now),false);
 assert.equal(isRecentAlertTimestamp("2026-12-23T00:00:00Z",now),false);
});
