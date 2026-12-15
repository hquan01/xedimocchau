import test from "node:test";import assert from "node:assert/strict";
import {tripChoice,suggestTrips,dispatchOverview,csvCell,safeSeoPath} from "../src/lib/smartBusiness.ts";
const now=Date.parse("2026-12-14T00:00:00Z"),date="2026-12-14",trip=(time,remaining,locked=false)=>({id:time,time,remaining,locked});
test("trip options respect requested seats, departure and return chronology",()=>{assert.equal(tripChoice(trip("08:00",2),date,3,now).label,"Chỉ còn 2 chỗ");assert.equal(tripChoice(trip("06:00",9),date,1,now).available,false);assert.equal(tripChoice(trip("08:00",9,true),date,1,now).available,false);assert.equal(tripChoice(trip("09:00",9),date,3,now,Date.parse(date+"T10:00:00+07:00")).available,false);assert.deepEqual(suggestTrips([trip("08:00",1),trip("09:00",4),trip("12:00",6),trip("07:00",9)],date,3,"08:00",now).map(x=>x.time),["09:00","12:00"]);});
test("dashboard separates confirmed passenger tickets, orders, charter and payment status",()=>{const b={id:"a",type:"limousine",ticketCode:"QT1",bookingDate:date,travelDate:date,departureTime:"10:00",status:"confirmed",seatCount:6,totalPrice:1800000,depositAmount:900000,passengerName:"A",passengerPhone:"000",pickupPoint:"A",dropoffPoint:"B"};const s=dispatchOverview([b,b,{...b,id:"b",type:"private_charter",seatCount:9},{...b,id:"c",status:"pending_admin_confirmation"},{...b,id:"d",status:"cancelled"},{...b,id:"e",travelDate:"2026-12-15",driverName:"X"}],date,now);assert.equal(s.today.confirmedSeatTickets,6);assert.equal(s.today.confirmedCharters,1);assert.equal(s.tomorrow.confirmedSeatTickets,6);assert.equal(s.unresolved.length,1);assert.equal(s.remaining,1800000);assert.equal(s.missingDriver.length,2);});
test("CSV escapes quotes and spreadsheet formulas; SEO checks stay on public paths",()=>{assert.equal(csvCell('a"b'),'"a""b"');assert.equal(csvCell("=1+1"),'"\'=1+1"');assert.equal(safeSeoPath("//evil.test"),false);assert.equal(safeSeoPath("/admin"),false);assert.equal(safeSeoPath("/cam-nang/test"),true);});

test("SEO checks reject normalized private paths",()=>{assert.equal(safeSeoPath("/cam-nang/../admin"),false);assert.equal(safeSeoPath("/%2e%2e/admin"),false);});

import {buildCustomerDossiers,filterCustomerDossiers} from "../src/lib/customerProfiles.ts";
test("customer dossier deduplication, Vietnamese search and actual completed-trip segments",()=>{
 const b={id:"a",type:"limousine",ticketCode:"TEST-A",passengerName:"Đỗ Ánh",passengerPhone:"0900000000",travelDate:"14/12/2026",status:"completed",seatCount:3,totalPrice:900000};
 const dossiers=buildCustomerDossiers({bookings:[b,b,{...b,id:"b",ticketCode:"TEST-B",travelDate:"2026-12-15",seatCount:undefined,seatNumbers:[]},{...b,id:"c",passengerName:"Nguyễn B",passengerPhone:"0910000000",status:"cancelled"}],users:[]});
 assert.equal(dossiers.length,2);
 const a=dossiers.find(d=>d.phoneKey==="0900000000");
 assert.equal(a.totalBookings,2);assert.equal(a.completedCount,2);assert.equal(a.totalSeatsBooked,3);assert.equal(a.lastTravelDate,"2026-12-15");
 assert.equal(filterCustomerDossiers(dossiers,"do anh","repeat").length,1);
 assert.equal(filterCustomerDossiers(dossiers,"+84 900 000 000").length,1);
 assert.equal(filterCustomerDossiers(dossiers,"TEST-B").length,1);
 assert.equal(filterCustomerDossiers(dossiers,"","no_completed").length,1);
 assert.equal(filterCustomerDossiers(dossiers,"","members").length,0);
 assert.equal(filterCustomerDossiers(dossiers,"","guest").length,2);
});
test("same phone with conflicting names remains a review flag; no automatic account merge",()=>{
 const b={id:"a",type:"limousine",passengerName:"A",passengerPhone:"0900000000",status:"confirmed"};
 const dossiers=buildCustomerDossiers({bookings:[b,{...b,id:"b",passengerName:"B",passengerPhone:"+84900000000"}],users:[]});
 assert.equal(dossiers.length,1);assert.equal(dossiers[0].hasCollisionConflict,true);
 assert.equal(filterCustomerDossiers(dossiers,"","conflict").length,1);
 assert.equal(dossiers[0].bookings.length,2);
});

import {normalizeMarketingAttribution,campaignSummary} from "../src/lib/marketingAttribution.ts";
test("campaign cohort uses validated UTM, unique orders and confirmed net cash ledger",()=>{
 const now=Date.parse("2026-12-15T03:00:00Z"),tag={source:"facebook",campaign:"hoa-man"},b={id:"a",bookingDate:"2026-12-14T03:00:00Z",ticketCode:"TEST",bookingChannel:"online",status:"confirmed",totalPrice:600000,marketingAttribution:tag};
 const tx={id:"t1",bookingId:"a",status:"confirmed",method:"cash",signedAmount:300000};
 const r=campaignSummary([b,b,{...b,id:"b",marketingAttribution:undefined},{...b,id:"c",bookingChannel:"admin"}],[tx,tx,{...tx,id:"t2",signedAmount:-50000},{...tx,id:"t3",status:"reversed"},{...tx,id:"t4",method:"reserved_credit"}],7,now);
 assert.equal(r.untagged,1);assert.equal(r.groups.length,1);assert.equal(r.groups[0].tickets,1);assert.equal(r.groups[0].cashNet,250000);assert.equal(r.groups[0].transactionCount,2);
 assert.equal(normalizeMarketingAttribution({source:"facebook",campaign:"phone-0901234567"}),null);
 assert.equal(normalizeMarketingAttribution({source:"other",campaign:"a@example.com"}),null);
});

import {businessAnalytics} from "../src/lib/businessAnalytics.ts";
test("business analytics separates orders, seats, charters, quotes and ledger by VN transaction date",()=>{
 const now=Date.parse("2026-12-15T03:00:00Z"),b={id:"a",type:"limousine",ticketCode:"A",routeSelection:"HN_MC",bookingDate:"2026-12-14T18:00:00Z",status:"confirmed",seatCount:6,totalPrice:1800000};
 const rows=[b,b,{...b,id:"c",type:"private_charter",seatCount:9},{...b,id:"q",type:"private_charter",ticketCode:undefined},{...b,id:"h",status:"cancelled"},{...b,id:"old",bookingDate:"2026-12-05T00:00:00Z",status:"success"},{...b,id:"unknown",seatCount:undefined},{...b,id:"bad",bookingDate:"invalid"}];
 const tx={id:"t1",bookingId:"old",timestamp:"2026-12-14T18:30:00Z",status:"confirmed",method:"cash",signedAmount:300000};
 const r=businessAnalytics(rows,[tx,tx,{...tx,id:"t2",signedAmount:-50000},{...tx,id:"t3",method:"reserved_credit"},{...tx,id:"t4",status:"reversed"},{...tx,id:"t5",bookingId:"missing"}],7,now);
 assert.equal(r.current.orders,4);assert.equal(r.current.seats,6);assert.equal(r.current.charters,1);assert.equal(r.current.quotes,1);assert.equal(r.current.cancelled,1);assert.equal(r.current.unknownSeatOrders,1);assert.equal(r.previous.completed,0);assert.equal(r.previous.confirmed,1);assert.equal(r.current.cashNet,250000);assert.equal(r.daily.at(-1).cashNet,250000);assert.equal(r.quality.duplicateBookings,1);assert.equal(r.quality.invalidDates,1);assert.equal(r.quality.duplicateTransactions,1);assert.equal(r.quality.unlinkedTransactions,1);
});

import {planBudgetAmount,nextPlanDay} from "../src/lib/travelPlanLocal.ts";
test("travel plan budgets reject invalid and negative values; adding days keeps existing day numbers",()=>{
 assert.equal(planBudgetAmount("250000"),250000);for(const v of ["",-1,Infinity,3.5,1000000001])assert.equal(planBudgetAmount(v),0);
 assert.equal(nextPlanDay([{day:1},{day:3}]),4);
});
