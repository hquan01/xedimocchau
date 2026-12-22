import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import express from "express";

// Use an isolated temporary data directory for every test run
const TEMP_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "qt-limo-finance-sec-"));
process.env.QT_DATA_DIR = TEMP_DATA_DIR;

const {
  computeBookingLedgerBreakdown,
  computeFinancialOverview,
  buildTripReconciliationRows,
  summarizeDebts,
} = await import("../src/lib/financialReconciliation.ts");

const {
  bookingRouter,
  resetStoreForTest,
  withStoreLock,
} = await import("../src/server/bookingRoutes.ts");

function startTestServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));
  app.use("/api", bookingRouter);
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}/api`,
      });
    });
  });
}

function extractSessionCookie(resp) {
  const setCookies =
    typeof resp.headers.getSetCookie === "function"
      ? resp.headers.getSetCookie()
      : [resp.headers.get("set-cookie")].filter(Boolean);
  for (const raw of setCookies) {
    const m = /qt_admin_session=([^;]+)/.exec(raw);
    if (m) return `qt_admin_session=${m[1]}`;
  }
  return "";
}

test.after(() => {
  try {
    fs.rmSync(TEMP_DATA_DIR, { recursive: true, force: true });
  } catch {
    // ignore cleanup error
  }
});

test("1. Financial reconciliation avoids double counting deposits, handles refunds/forfeits, and isolates thu hộ", () => {
  const bookings = [
    {
      id: "bk_1",
      ticketCode: "QT20261201001",
      type: "limousine",
      bookingDate: "2026-12-01T08:00:00.000Z",
      travelDate: "2026-12-10",
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      passengerName: "Nguyễn A",
      passengerPhone: "0912345678",
      seatCount: 2,
      totalPrice: 600000,
      requiredDepositAmount: 300000,
      depositAmount: 300000,
      actualAmountReceived: 300000,
      status: "completed",
    },
    {
      id: "bk_2",
      ticketCode: "QT20261201002",
      type: "limousine",
      bookingDate: "2026-12-01T09:00:00.000Z",
      travelDate: "2026-12-10",
      departureTime: "07:00",
      routeSelection: "Mộc Châu ➔ Hà Nội",
      passengerName: "Trần B",
      passengerPhone: "0987654321",
      seatCount: 1,
      totalPrice: 300000,
      requiredDepositAmount: 150000,
      depositAmount: 150000,
      actualAmountReceived: 150000,
      status: "confirmed",
    },
    {
      id: "bk_3",
      ticketCode: "QT20261201003",
      type: "limousine",
      bookingDate: "2026-12-01T10:00:00.000Z",
      travelDate: "2026-12-10",
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      passengerName: "Lê C",
      passengerPhone: "0911112222",
      seatCount: 1,
      totalPrice: 300000,
      requiredDepositAmount: 150000,
      depositAmount: 0,
      actualAmountReceived: 0,
      status: "cancelled",
      cancelPolicyAction: "forfeit",
    },
    {
      id: "bk_4",
      ticketCode: "QT20261201004",
      type: "limousine",
      bookingDate: "2026-12-01T11:00:00.000Z",
      travelDate: "2026-12-10",
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      passengerName: "Phạm D",
      passengerPhone: "0933334444",
      seatCount: 1,
      totalPrice: 300000,
      requiredDepositAmount: 150000,
      depositAmount: 150000,
      actualAmountReceived: 150000,
      status: "cancelled",
      cancelPolicyAction: "reserve_6_months",
    },
  ];

  const transactions = [
    {
      id: "tx_1",
      bookingId: "bk_1",
      ticketCode: "QT20261201001",
      tripKey: "2026-12-10__Hà Nội ➔ Mộc Châu__07:00",
      travelDate: "2026-12-10",
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      transactionCode: "MB_DEP_001",
      type: "deposit",
      method: "bank_transfer",
      amount: 300000,
      signedAmount: 300000,
      status: "confirmed",
      timestamp: "2026-12-01T08:10:00.000Z",
      confirmedBy: "admin",
      immutable: true,
    },
    {
      id: "tx_2",
      bookingId: "bk_1",
      ticketCode: "QT20261201001",
      tripKey: "2026-12-10__Hà Nội ➔ Mộc Châu__07:00",
      travelDate: "2026-12-10",
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      transactionCode: "CASH_REM_001",
      type: "remaining_on_boarding",
      method: "cash",
      amount: 300000,
      signedAmount: 300000,
      status: "confirmed",
      timestamp: "2026-12-10T07:05:00.000Z",
      confirmedBy: "admin",
      immutable: true,
    },
    {
      id: "tx_3",
      bookingId: "bk_2",
      ticketCode: "QT20261201002",
      tripKey: "2026-12-10__Mộc Châu ➔ Hà Nội__07:00",
      travelDate: "2026-12-10",
      departureTime: "07:00",
      routeSelection: "Mộc Châu ➔ Hà Nội",
      transactionCode: "MB_DEP_002",
      type: "deposit",
      method: "bank_transfer",
      amount: 150000,
      signedAmount: 150000,
      status: "confirmed",
      timestamp: "2026-12-01T09:10:00.000Z",
      confirmedBy: "admin",
      immutable: true,
    },
    {
      id: "tx_4",
      bookingId: "bk_3",
      ticketCode: "QT20261201003",
      tripKey: "2026-12-10__Hà Nội ➔ Mộc Châu__07:00",
      travelDate: "2026-12-10",
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      transactionCode: "MB_DEP_003",
      type: "deposit",
      method: "bank_transfer",
      amount: 150000,
      signedAmount: 150000,
      status: "confirmed",
      timestamp: "2026-12-01T10:10:00.000Z",
      confirmedBy: "admin",
      immutable: true,
    },
    {
      id: "tx_4_forfeit",
      bookingId: "bk_3",
      ticketCode: "QT20261201003",
      tripKey: "2026-12-10__Hà Nội ➔ Mộc Châu__07:00",
      travelDate: "2026-12-10",
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      transactionCode: "FORFEIT_QT20261201003",
      type: "forfeit",
      method: "bank_transfer",
      amount: 150000,
      signedAmount: 0,
      status: "confirmed",
      timestamp: "2026-12-09T10:10:00.000Z",
      confirmedBy: "admin",
      immutable: true,
    },
  ];

  const reservedCredits = [
    {
      id: "rc_1",
      sourceBookingId: "bk_4",
      sourceTicketCode: "QT20261201004",
      passengerPhone: "0933334444",
      originalAmount: 150000,
      remainingAmount: 150000,
      createdAt: "2026-12-02T00:00:00.000Z",
      expiresAt: "2027-06-02T00:00:00.000Z",
      status: "active",
    },
  ];

  const debts = [
    {
      id: "debt_thuho",
      group: "partner",
      partyName: "Homestay Đối Tác X",
      direction: "payable",
      category: "partner_collected_on_behalf",
      totalAmount: 1200000,
      paidAmount: 0,
      remainingAmount: 1200000,
      isPartnerCollectedOnBehalf: true,
      incurredDate: "2026-12-01",
      dueDate: "2026-12-15",
      status: "pending",
      payments: [],
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
    },
  ];

  const ledger1 = computeBookingLedgerBreakdown(bookings[0], transactions);
  assert.equal(ledger1.depositPaid, 300000);
  assert.equal(ledger1.onBoardingPaid, 300000);
  assert.equal(ledger1.netCashCollected, 600000);
  assert.equal(ledger1.remainingDue, 0);

  const overview = computeFinancialOverview({ bookings, transactions, reservedCredits, debts });
  // Only bk_1 (600k) + bk_2 (300k) count toward active booked ticket value; cancelled bk_3 & bk_4 excluded!
  assert.equal(overview.totalBookedTicketValue, 900000);
  // Realized revenue: bk_1 (600k) + bk_2 (150k) = 750k trip revenue; + bk_3 forfeited (150k) = 900k net cash (NOT double-counted, NOT including thu hộ 1.2M!)
  assert.equal(overview.totalDepositReceived, 750000);
  assert.equal(overview.totalCollectedOnBoarding, 300000);
  assert.equal(overview.totalRemainingReceivable, 150000); // only bk_2 owes 150k
  assert.equal(overview.totalForfeitedDeposits, 150000);
  assert.equal(overview.totalReservedDeposits6Months, 150000);
  assert.equal(overview.realizedTripRevenue, 750000);
  assert.equal(overview.totalRealizedCashNet, 900000);
  assert.equal(overview.partnerCollectedOnBehalfTotal, 1200000);

  const tripRows = buildTripReconciliationRows({ bookings, transactions });
  assert.equal(tripRows.length, 2); // Two separate directions!
  const outbound = tripRows.find((r) => r.routeSelection === "Hà Nội ➔ Mộc Châu");
  const inbound = tripRows.find((r) => r.routeSelection === "Mộc Châu ➔ Hà Nội");
  assert.ok(outbound && inbound);
  assert.equal(outbound.totalTicketValue, 600000);
  assert.equal(outbound.totalCashCollected, 600000); // 600k from bk_1; cancelled bk_3 tracked separately in forfeitedAmount
  assert.equal(outbound.forfeitedAmount, 150000);
  assert.equal(outbound.cancelledCount, 2);
  assert.equal(inbound.totalTicketValue, 300000);
  assert.equal(inbound.remainingDue, 150000);
});

test("2. Server Admin Auth (scrypt + 30-day cookie + epoch revocation), Finance API, Debt partial payment, and Backup Safe Pre-Restore", async () => {
  resetStoreForTest();
  // Seed a confirmed booking inside store
  await withStoreLock((store) => {
    store.bookings["bk_srv_1"] = {
      id: "bk_srv_1",
      ticketCode: "QT20261220001",
      type: "limousine",
      bookingDate: "2026-12-01T08:00:00.000Z",
      travelDate: "2026-12-20",
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      passengerName: "Phạm Test",
      passengerPhone: "0912345678",
      seatCount: 2,
      totalPrice: 600000,
      requiredDepositAmount: 300000,
      depositAmount: 300000,
      actualAmountReceived: 300000,
      status: "confirmed",
    };
    store.transactions.push({
      id: "tx_seed_1",
      bookingId: "bk_srv_1",
      ticketCode: "QT20261220001",
      tripKey: "2026-12-20__Hà Nội ➔ Mộc Châu__07:00",
      travelDate: "2026-12-20",
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      transactionCode: "MB_SEED_001",
      type: "deposit",
      method: "bank_transfer",
      amount: 300000,
      signedAmount: 300000,
      status: "confirmed",
      timestamp: "2026-12-01T08:05:00.000Z",
      confirmedBy: "admin",
      immutable: true,
    });
  });

  const { server, baseUrl } = await startTestServer();
  try {
    // 2a. Unauthenticated caller must be blocked (401) from admin & private customer endpoints
    const unauthAdmin = await fetch(`${baseUrl}/admin/finance/report`);
    assert.equal(unauthAdmin.status, 401);
    const unauthMyBookings = await fetch(`${baseUrl}/bookings/my?phone=0912345678`);
    assert.equal(unauthMyBookings.status, 401);

    // 2b. Production-style server-side password login -> HttpOnly session cookie.
    // Initial password setup is intentionally restricted to a verified Firebase owner.
    process.env.GITHUB_ADMIN_PASSWORD = "MocChauSecure#2026";
    const loginRes = await fetch(`${baseUrl}/admin/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: "MocChauSecure#2026" }),
    });
    assert.equal(loginRes.status, 200);
    const adminCookie1 = extractSessionCookie(loginRes);
    assert.ok(adminCookie1.startsWith("qt_admin_session="));

    // 2c. Duplicate payment recording blocked (409), valid on-boarding cash succeeds
    const dupPay = await fetch(`${baseUrl}/admin/finance/record-payment`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Admin-Session": "1", Cookie: adminCookie1 },
      body: JSON.stringify({
        bookingId: "bk_srv_1",
        amount: 300000,
        method: "bank_transfer",
        type: "remaining_on_boarding",
        transactionCode: "MB_SEED_001",
      }),
    });
    assert.equal(dupPay.status, 409);

    const cashPay = await fetch(`${baseUrl}/admin/finance/record-payment`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Admin-Session": "1", Cookie: adminCookie1 },
      body: JSON.stringify({
        bookingId: "bk_srv_1",
        amount: 300000,
        method: "cash",
        type: "remaining_on_boarding",
        notes: "Tài xế thu đủ khi khách lên xe",
      }),
    });
    assert.equal(cashPay.status, 201);

    // 2d. Debt CRUD + partial payment + prevent deletion after payment
    const createDebt = await fetch(`${baseUrl}/admin/debts`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Admin-Session": "1", Cookie: adminCookie1 },
      body: JSON.stringify({
        group: "agent",
        partyName: "Đại lý Du Lịch Sơn La",
        direction: "receivable",
        category: "partner_settlement",
        totalAmount: 1000000,
        dueDate: "2026-12-30",
      }),
    });
    assert.equal(createDebt.status, 201);
    const createdDebtJson = await createDebt.json();
    const debtId = createdDebtJson.debt.id;

    const payPartial = await fetch(`${baseUrl}/admin/debts/${debtId}/pay`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Admin-Session": "1", Cookie: adminCookie1 },
      body: JSON.stringify({ amount: 400000, method: "bank_transfer", transactionCode: "DEBT_TX_1" }),
    });
    assert.equal(payPartial.status, 200);
    const paidJson = await payPartial.json();
    assert.equal(paidJson.debt.remainingAmount, 600000);
    assert.equal(paidJson.debt.status, "partial");

    const delBlocked = await fetch(`${baseUrl}/admin/debts/${debtId}`, {
      method: "DELETE",
      headers: { "X-Admin-Session": "1", Cookie: adminCookie1 },
    });
    assert.equal(delBlocked.status, 400);

    // 2e. Versioned Backup + Preview + Safe Pre-Restore Snapshot
    const bkp1 = await fetch(`${baseUrl}/admin/backups/create`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Admin-Session": "1", Cookie: adminCookie1 },
      body: JSON.stringify({}),
    });
    assert.equal(bkp1.status, 201);
    const bkp1Json = await bkp1.json();
    const snap1Id = bkp1Json.snapshot.id;

    // Mutate live store with an extra booking
    await withStoreLock((store) => {
      store.bookings["bk_temp_extra"] = {
        ...store.bookings["bk_srv_1"],
        id: "bk_temp_extra",
        ticketCode: "QT20261220099",
      };
    });

    const bkp2 = await fetch(`${baseUrl}/admin/backups/create`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Admin-Session": "1", Cookie: adminCookie1 },
      body: JSON.stringify({}),
    });
    assert.equal(bkp2.status, 201);
    const bkp2Json = await bkp2.json();
    // Snapshot 1 MUST still exist alongside Snapshot 2 (no overwrite!)
    assert.ok(bkp2Json.backups.length >= 2);
    assert.ok(bkp2Json.backups.some((b) => b.id === snap1Id));

    const previewRes = await fetch(`${baseUrl}/admin/backups/${snap1Id}/preview`, {
      headers: { Cookie: adminCookie1 },
    });
    assert.equal(previewRes.status, 200);
    const previewJson = await previewRes.json();
    assert.equal(previewJson.liveCounts.bookings, 2);
    assert.equal(previewJson.snapshotCounts.bookings, 1);

    // Restore must fail without confirmRestore: true
    const restoreNoConfirm = await fetch(`${baseUrl}/admin/backups/${snap1Id}/restore`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Admin-Session": "1", Cookie: adminCookie1 },
      body: JSON.stringify({ confirmRestore: false }),
    });
    assert.equal(restoreNoConfirm.status, 400);

    // Restore with confirmRestore: true creates pre_restore snapshot and reverts bookings to 1
    const restoreOk = await fetch(`${baseUrl}/admin/backups/${snap1Id}/restore`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Admin-Session": "1", Cookie: adminCookie1 },
      body: JSON.stringify({ confirmRestore: true }),
    });
    assert.equal(restoreOk.status, 200);
    const restoreJson = await restoreOk.json();
    assert.equal(restoreJson.preRestoreBackup.reason, "pre_restore");
    assert.equal(restoreJson.preRestoreBackup.counts.bookings, 2);

    // Admin-only payer directory, ticket edits, and single-ledger settlement.
    const headers={"content-type":"application/json","X-Admin-Session":"1",Cookie:adminCookie1};
    const post=(url,body)=>fetch(baseUrl+url,{method:"POST",headers,body:JSON.stringify(body)});
    const day=new Date(Date.now()+7*3600000+9*86400000).toISOString().slice(0,10);
    const payer={name:"CTV kiểm thử",kind:"ctv"};
    assert.equal((await fetch(baseUrl+"/admin/ticket-payers")).status,401);
    const createdTicket=await post("/admin/bookings/manual-create",{type:"limousine",passengerName:"Khách kiểm thử",passengerPhone:"0912345678",travelDate:day,departureTime:"09:00",routeSelection:"Hà Nội ➔ Mộc Châu",pickupPoint:"Đón thử",dropoffPoint:"Trả thử",totalPrice:300000,depositAmount:0,seatCount:1,seatNumbers:["A1"],payer});
    assert.equal(createdTicket.status,201);
    const ticket=(await createdTicket.json()).booking;
    assert.equal(ticket.payer,undefined,"private payer must not be embedded in customer ticket");
    const lookupPayers=async()=>await (await fetch(baseUrl+"/admin/ticket-payers",{headers})).json();
    let p=await lookupPayers();assert.equal(p.rows.find(r=>r.bookingId===ticket.id).remaining,300000);assert.equal(p.partners[0].name,payer.name);
    const edit=await post("/admin/bookings/edit-details",{bookingId:ticket.id,patch:{passengerPhone:"0987654321",pickupPoint:"Đón mới",departureTime:"10:00"},expected:{passengerPhone:"0912345678",pickupPoint:"Đón thử",departureTime:"09:00"}});
    assert.equal(edit.status,200);const edited=(await edit.json()).booking;assert.equal(edited.ticketCode,ticket.ticketCode);assert.equal(edited.pickupPoint,"Đón mới");assert.equal(edited.departureTime,"10:00");assert.equal(edited.totalPrice,300000);
    const stale=await post("/admin/bookings/edit-details",{bookingId:ticket.id,patch:{pickupPoint:"Không ghi đè"},expected:{pickupPoint:"Đón thử"}});assert.equal(stale.status,409);
    const seat=(count,totalPrice,expectedCount,expectedPrice,expectedSeatNumbers,seatNumbers)=>post("/admin/bookings/edit-details",{bookingId:ticket.id,patch:{},expected:{},seatEdit:{count,totalPrice,expectedCount,expectedPrice,expectedSeatNumbers,seatNumbers}});
    const resize=await seat(3,900000,1,300000,["A1"],["A1","A2","A3"]);assert.equal(resize.status,200);const resized=(await resize.json()).booking;assert.equal(resized.seatCount,3);assert.equal(resized.totalPrice,900000);assert.equal(resized.ticketCode,ticket.ticketCode);assert.equal(resized.depositAmount,0);assert.equal(resized.requiredDepositAmount,450000);
    p=await lookupPayers();assert.equal(p.rows.find(r=>r.bookingId===ticket.id).remaining,900000);assert.equal(p.rows.find(r=>r.bookingId===ticket.id).seatCount,3);
    assert.equal((await seat(2,600000,1,300000,["A1"],["A1","A2"])).status,409,"stale quantity must be rejected");
    assert.equal((await seat(10,3000000,3,900000,["A1","A2","A3"],Array.from({length:10},(_,i)=>"A"+(i+1)))).status,409,"capacity exceeded");
    assert.equal((await seat(2,600000,3,900000,["A1","A2","A3"],["A1","A1"])).status,409,"duplicate assigned codes");
    const pay=await post("/admin/finance/record-payment",{bookingId:ticket.id,amount:900000,method:"cash",type:"remaining_on_boarding",notes:"Đối soát kiểm thử"});assert.equal(pay.status,201);
    p=await lookupPayers();assert.equal(p.rows.find(r=>r.bookingId===ticket.id).remaining,0);assert.equal(p.rows.find(r=>r.bookingId===ticket.id).paid,900000);
    const duplicate=await post("/admin/finance/record-payment",{bookingId:ticket.id,amount:900000,method:"cash",type:"remaining_on_boarding"});assert.equal(duplicate.status,400);
    const paidResize=await seat(2,600000,3,900000,["A1","A2","A3"],["A1","A2"]);const savedResize=await paidResize.json();assert.equal(paidResize.status,200,JSON.stringify(savedResize));assert.equal(savedResize.booking.seatCount,2);assert.equal(savedResize.booking.totalPrice,600000);assert.equal(savedResize.overpaidAmount,300000);assert.equal(savedResize.remainingDue,0);
    p=await lookupPayers();let excess=p.rows.find(r=>r.bookingId===ticket.id);assert.equal(excess.paid,900000);assert.equal(excess.remaining,0);assert.equal(excess.overpaid,300000);assert.equal(excess.refundableCash,300000);
    const refund=()=>post("/admin/finance/adjust",{bookingId:ticket.id,type:"refund",method:"cash",amount:300000,expectedRefundDue:300000,notes:"Hoàn khoản thu thừa kiểm thử"});
    assert.equal((await refund()).status,201);p=await lookupPayers();excess=p.rows.find(r=>r.bookingId===ticket.id);assert.equal(excess.paid,600000);assert.equal(excess.overpaid,0);assert.equal((await refund()).status,409,"duplicate refund cannot be recorded");

    const oldDay=new Date(Date.now()-3*86400000).toISOString().slice(0,10);
    await withStoreLock(store=>{
      const fixture={...store.bookings[ticket.id],bookingChannel:"online",status:"awaiting_payment",paymentReported:false,bookingDate:new Date().toISOString(),needsManualSurchargeCheck:false};
      store.bookings["fixture-departed"]={...fixture,id:"fixture-departed",travelDate:oldDay};
      store.bookings["fixture-future"]={...fixture,id:"fixture-future"};
    });
    const alertRes=await fetch(baseUrl+"/admin/alerts",{headers});assert.equal(alertRes.status,200);
    const alertRows=(await alertRes.json()).alerts;
    assert.equal(alertRows.some(a=>a.type==="booking_new"&&a.relatedId==="fixture-departed"),false);
    assert.equal(alertRows.some(a=>a.type==="booking_new"&&a.relatedId==="fixture-future"),true);

    // 2f. Change Admin Password -> immediately revokes old cookie!
    const changePw = await fetch(`${baseUrl}/admin/auth/change-password`, {
      method: "POST",
      headers: { "content-type": "application/json", "X-Admin-Session": "1", Cookie: adminCookie1 },
      body: JSON.stringify({
        currentPassword: "MocChauSecure#2026",
        newPassword: "NewStrongPassword#2027",
      }),
    });
    assert.equal(changePw.status, 200);
    const adminCookie2 = extractSessionCookie(changePw);
    assert.ok(adminCookie2 && adminCookie2 !== adminCookie1);

    const oldCookieAttempt = await fetch(`${baseUrl}/admin/finance/report`, {
      headers: { Cookie: adminCookie1 },
    });
    assert.equal(oldCookieAttempt.status, 401);

    const newCookieAttempt = await fetch(`${baseUrl}/admin/finance/report`, {
      headers: { Cookie: adminCookie2 },
    });
    assert.equal(newCookieAttempt.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
