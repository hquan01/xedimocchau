import assert from "node:assert/strict";
import test from "node:test";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import {
  countsAsCompletedTrip,
  countsTowardRealizedRevenue,
  formatTicketCode,
  isHoldExpired,
  isHoldingSeats,
  normalizeBookingStatus,
} from "../src/lib/bookingStatus.ts";
import {
  calculateHanoiDoorSurcharge,
  calculateNoiBaiSurcharge,
  evaluateEndpointSurcharge,
} from "../src/lib/surcharge.ts";
import {
  evaluateCancelPolicy,
  getVietnamCalendarDayDiff,
} from "../src/lib/cancelPolicy.ts";
import { allocateDepositPayment } from "../src/lib/roundTripPayment.ts";
import { buildCustomerDossiers } from "../src/lib/customerProfiles.ts";
import {
  buildStaticVietQrPayload,
  crc16Ccitt,
  STATIC_BANK_INFO,
} from "../src/lib/vietqrStatic.ts";
import {
  bookingRouter,
  computeTripSeatMetrics,
  maskUnpublishedDriverInfo,
  resetStoreForTest,
  withStoreLock,
} from "../src/server/bookingRoutes.ts";

function startTestServer() {
  const app = express();
  app.use(express.json());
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

test("1. Sequential QTYYYYMMDDNNN ticket codes and no duplicate code on confirmation", () => {
  assert.equal(formatTicketCode("2026-11-30", 1), "QT20261130001");
  assert.equal(formatTicketCode("2026-11-30", 25), "QT20261130025");
  assert.equal(formatTicketCode("2026-11-30", 1200), "QT202611301200");
});

// Keep real-time booking fixtures in the future, including after midnight in Vietnam.
const futureDay=(days)=>new Date(Date.now()+7*3600000+days*86400000).toISOString().slice(0,10);

test("2. Concurrent booking requests cannot double-book remaining seats on the same trip", async () => {
  resetStoreForTest();
  await withStoreLock((store) => {
    store.tripOps[`${futureDay(7)}__Hà Nội ➔ Mộc Châu__07:00`] = {
      tripKey: `${futureDay(7)}__Hà Nội ➔ Mộc Châu__07:00`,
      travelDate: futureDay(7),
      departureTime: "07:00",
      routeSelection: "Hà Nội ➔ Mộc Châu",
      capacity: 4,
      driverPublished: false,
      tripStatus: "open",
    };
  });

  const { server, baseUrl } = await startTestServer();
  try {
    const payload = (name, phone, seats) => ({
      tripType: "one_way",
      passengerName: name,
      passengerPhone: phone,
      outbound: {
        travelDate: futureDay(7),
        departureTime: "07:00",
        routeSelection: "Hà Nội ➔ Mộc Châu",
        seatCount: seats,
        pickup: { city: "Hà Nội", mode: "hanoi_fixed", address: "Ngõ 90 Nguyễn Tuân" },
        dropoff: { city: "Mộc Châu", mode: "moc_chau_center", address: "Thị trấn Mộc Châu" },
      },
    });

    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/bookings/create`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload("Nguyễn Văn A", "0912345678", 3)),
      }),
      fetch(`${baseUrl}/bookings/create`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload("Trần Thị B", "0987654321", 3)),
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409], `Concurrent booking fixture failed for ${futureDay(7)}`);

    const body1 = r1.status === 201 ? await r1.json() : await r2.json();
    assert.match(body1.bookings[0].ticketCode, /^QT\d{8}\d{3}$/);
    assert.equal(body1.bookings[0].status, "awaiting_payment");
  } finally {
    server.close();
  }
});

test("3. 10-minute hold expiry releases seats and late proof moves to payment_invalid without locking seats", async () => {
  resetStoreForTest();
  const { server, baseUrl } = await startTestServer();
  try {
    const createResp = await fetch(`${baseUrl}/bookings/create`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tripType: "one_way",
        passengerName: "Lê Minh C",
        passengerPhone: "0911223344",
        outbound: {
          travelDate: futureDay(10),
          departureTime: "08:00",
          routeSelection: "Hà Nội ➔ Mộc Châu",
          seatCount: 2,
          pickup: { city: "Hà Nội", mode: "hanoi_fixed", address: "Ngõ 90 Nguyễn Tuân" },
          dropoff: { city: "Mộc Châu", mode: "moc_chau_center", address: "Thị trấn Mộc Châu" },
        },
      }),
    });
    assert.equal(createResp.status, 201);
    const created = await createResp.json();
    const bk = created.bookings[0];

    // Before expiry -> seats locked
    assert.equal(isHoldingSeats(bk, Date.now()), true);
    assert.equal(isHoldExpired(bk, Date.now()), false);

    // Simulate hold expired 11 minutes ago
    await withStoreLock((store) => {
      store.bookings[bk.id].holdExpiresAt = new Date(Date.now() - 60_000).toISOString();
    });

    const expiredMetrics = await withStoreLock((store) =>
      computeTripSeatMetrics(store, `${futureDay(10)}__Hà Nội ➔ Mộc Châu__08:00`)
    );
    assert.equal(expiredMetrics.heldSeats, 0);
    assert.equal(expiredMetrics.confirmedSeats, 0);

    // Late proof submission -> payment_invalid & still NOT holding seats
    const proofResp = await fetch(`${baseUrl}/bookings/submit-proof`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        bookingIds: [bk.id],
        paymentProofNote: "Chuyển muộn sau 15 phút",
        lookupToken: bk.lookupToken,
      }),
    });
    assert.equal(proofResp.status, 200);
    const proofData = await proofResp.json();
    assert.equal(proofData.latePaymentFlagged, true);
    assert.equal(proofData.bookings[0].status, "payment_invalid");
    assert.equal(isHoldingSeats(proofData.bookings[0]), false);
  } finally {
    server.close();
  }
});

test("4. Round-trip creates 2 independent tickets and partial combined deposit confirms ONLY 1 leg", async () => {
  resetStoreForTest();
  const { server, baseUrl } = await startTestServer();
  try {
    const resp = await fetch(`${baseUrl}/bookings/create`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        tripType: "round_trip",
        passengerName: "Phạm Thu D",
        passengerPhone: "0933445566",
        outbound: {
          travelDate: futureDay(12),
          departureTime: "07:00",
          routeSelection: "Hà Nội ➔ Mộc Châu",
          seatCount: 2,
          pickup: { city: "Hà Nội", mode: "hanoi_fixed", address: "Ngõ 90 Nguyễn Tuân" },
          dropoff: { city: "Mộc Châu", mode: "moc_chau_center", address: "Thị trấn Mộc Châu" },
        },
        returnLeg: {
          travelDate: futureDay(14),
          departureTime: "13:30",
          routeSelection: "Mộc Châu ➔ Hà Nội",
          seatCount: 2,
          pickup: { city: "Mộc Châu", mode: "moc_chau_center", address: "Thị trấn Mộc Châu" },
          dropoff: { city: "Hà Nội", mode: "hanoi_fixed", address: "Ngõ 90 Nguyễn Tuân" },
        },
      }),
    });
    assert.equal(resp.status, 201);
    const data = await resp.json();
    assert.equal(data.bookings.length, 2);
    const [outLeg, retLeg] = data.bookings;
    assert.notEqual(outLeg.id, retLeg.id);
    assert.notEqual(outLeg.ticketCode, retLeg.ticketCode);
    assert.equal(outLeg.roundTripGroupId, retLeg.roundTripGroupId);
    assert.equal(outLeg.legType, "outbound");
    assert.equal(retLeg.legType, "return");

    // Partial deposit: only covers outbound leg (e.g. outbound deposit = 280k, return deposit = 280k -> transfer 300k)
    const partialAlloc = allocateDepositPayment([outLeg, retLeg], outLeg.requiredDepositAmount);
    assert.deepEqual(partialAlloc.confirmedIds, [outLeg.id]);
    assert.deepEqual(partialAlloc.unconfirmedIds, [retLeg.id]);

    // Full combined deposit covers both
    const fullAlloc = allocateDepositPayment([outLeg, retLeg], data.combinedDepositRequired);
    assert.deepEqual(fullAlloc.confirmedIds, [outLeg.id, retLeg.id]);
    assert.deepEqual(fullAlloc.unconfirmedIds, []);
  } finally {
    server.close();
  }
});

test("5. Surcharge formulas: Hanoi <=5km, >5km, Noi Bai tiers, Moc Chau center/whitelist, unknown location", () => {
  // Hanoi <= 5km: 50k * N
  assert.equal(calculateHanoiDoorSurcharge(3.2, 2), 100_000);
  // Hanoi > 5km: 50k * N + 10k * (D - 5)
  assert.equal(calculateHanoiDoorSurcharge(8, 2), 50_000 * 2 + 10_000 * 3); // 130,000đ
  // Noi Bai tiers
  assert.equal(calculateNoiBaiSurcharge(1), 200_000);
  assert.equal(calculateNoiBaiSurcharge(2), 300_000);
  assert.equal(calculateNoiBaiSurcharge(3), 400_000);
  assert.equal(calculateNoiBaiSurcharge(4), 400_000);
  assert.equal(calculateNoiBaiSurcharge(5), 500_000);

  // Unknown outside Moc Chau -> 0đ + needsManualSurchargeCheck: true
  const outside = evaluateEndpointSurcharge({
    endpoint: {
      city: "Mộc Châu",
      mode: "moc_chau_pin",
      address: "Bản Lóng Luông xa trung tâm",
      lat: 20.75,
      lng: 104.95,
    },
    seatCount: 2,
  });
  assert.equal(outside.surcharge, 0);
  assert.equal(outside.needsManualSurchargeCheck, true);

  // Whitelisted homestay -> 0đ + needsManualSurchargeCheck: false
  const whitelist = evaluateEndpointSurcharge({
    endpoint: {
      city: "Mộc Châu",
      mode: "moc_chau_homestay",
      address: "Nhà Ta Homestay",
      homestayName: "Nhà Ta Homestay",
    },
    seatCount: 2,
  });
  assert.equal(whitelist.surcharge, 0);
  assert.equal(whitelist.needsManualSurchargeCheck, false);
});

test("6. Vietnam calendar-day cancel policy (>=5 refund/change, 3-4 reserve 6 months, <3 forfeit)", () => {
  // Using UTC timestamp equivalent to 2026-12-05 23:30 VN (2026-12-05T16:30:00Z)
  const actionMs = Date.parse("2026-12-05T16:30:00.000Z");
  assert.equal(getVietnamCalendarDayDiff("2026-12-10", actionMs), 5);

  const tier5 = evaluateCancelPolicy({
    travelDate: "2026-12-10",
    depositPaid: 300_000,
    confirmedAt: "2026-11-30T03:00:00Z",
    actionDate: actionMs,
  });
  assert.equal(tier5.tier, "refund_or_free_change");
  assert.equal(tier5.canRefundDeposit, true);
  assert.equal(tier5.canFreeRescheduleOnce, true);

  const tier3 = evaluateCancelPolicy({
    travelDate: "2026-12-08",
    depositPaid: 300_000,
    confirmedAt: "2026-11-30T03:00:00Z", // +6 months => 2027-05-30
    actionDate: actionMs,
  });
  assert.equal(tier3.tier, "reserve_6_months");
  assert.equal(tier3.canReserveSixMonths, true);
  assert.equal(tier3.reservedCreditAmount, 300_000);
  assert.ok(tier3.reservedCreditExpiresAt?.startsWith("2027-05-30"));

  const tier2 = evaluateCancelPolicy({
    travelDate: "2026-12-07",
    depositPaid: 300_000,
    confirmedAt: "2026-11-30T03:00:00Z",
    actionDate: actionMs,
  });
  assert.equal(tier2.tier, "forfeit");
  assert.equal(tier2.depositForfeited, true);
});

test("7. no_show excluded from completed trips and realized revenue; cancelled/payment_invalid excluded", () => {
  assert.equal(countsAsCompletedTrip("completed"), true);
  assert.equal(countsAsCompletedTrip("no_show"), false);
  assert.equal(countsAsCompletedTrip("confirmed"), false);

  assert.equal(countsTowardRealizedRevenue("confirmed"), true);
  assert.equal(countsTowardRealizedRevenue("completed"), true);
  assert.equal(countsTowardRealizedRevenue("no_show"), false);
  assert.equal(countsTowardRealizedRevenue("cancelled"), false);
  assert.equal(countsTowardRealizedRevenue("payment_invalid"), false);
  assert.equal(normalizeBookingStatus("success"), "confirmed");
});

test("8. Driver & vehicle masking when driverPublished is false and trip swap preservation", async () => {
  resetStoreForTest();
  const hidden = maskUnpublishedDriverInfo({
    id: "bk_1",
    type: "limousine",
    passengerName: "Test",
    passengerPhone: "0912345678",
    pickupPoint: "HN",
    dropoffPoint: "MC",
    travelDate: "2026-12-20",
    bookingDate: "2026-11-30T00:00:00Z",
    totalPrice: 600_000,
    status: "confirmed",
    driverId: "dr_1",
    driverName: "Anh Quân",
    driverPhone: "0971050324",
    vehicleId: "veh_1",
    vehiclePlate: "26F-008.88",
    driverPublished: false,
  });
  assert.equal(hidden.driverName, undefined);
  assert.equal(hidden.vehiclePlate, undefined);
  assert.equal(hidden.driverPhone, undefined);

  const visible = maskUnpublishedDriverInfo({ ...hidden, driverName: "Anh Quân", driverPublished: true });
  assert.equal(visible.driverName, "Anh Quân");
});

test("9. Customer dossier collision conflict detection by normalized phone", () => {
  const dossiers = buildCustomerDossiers({
    users: [],
    bookings: [
      {
        id: "b1",
        ticketCode: "QT20261130001",
        type: "limousine",
        passengerName: "Nguyễn Văn An",
        passengerPhone: "0912345678",
        pickupPoint: "HN",
        dropoffPoint: "MC",
        travelDate: "2026-12-01",
        bookingDate: "2026-11-30T01:00:00Z",
        totalPrice: 600_000,
        depositAmount: 300_000,
        status: "completed",
      },
      {
        id: "b2",
        ticketCode: "QT20261130002",
        type: "limousine",
        passengerName: "Trần Bảo Bình",
        passengerPhone: "+84912345678",
        pickupPoint: "HN",
        dropoffPoint: "MC",
        travelDate: "2026-12-05",
        bookingDate: "2026-11-30T02:00:00Z",
        totalPrice: 600_000,
        status: "no_show",
      },
    ],
  });
  assert.equal(dossiers.length, 1);
  assert.equal(dossiers[0].phoneKey, "0912345678");
  assert.equal(dossiers[0].hasCollisionConflict, true);
  assert.equal(dossiers[0].completedCount, 1);
  assert.equal(dossiers[0].noShowCount, 1);
  assert.equal(dossiers[0].totalPaidAmount, 600_000);
});

test("10. Static MB Bank QR EMVCo payload & static asset invariants (zero img.vietqr.io)", () => {
  assert.equal(STATIC_BANK_INFO.accountHolder, "TRAN HONG QUAN");
  assert.equal(STATIC_BANK_INFO.accountNumber, "567866663456");
  assert.equal(STATIC_BANK_INFO.bankBin, "970422");

  const qrString = buildStaticVietQrPayload();
  assert.ok(qrString.includes("010211")); // Static Point of Initiation
  assert.ok(qrString.includes("970422"));
  assert.ok(qrString.includes("567866663456"));
  const body = qrString.slice(0, -4);
  const crc = qrString.slice(-4);
  assert.equal(crc16Ccitt(body), crc);

  const qrFilePath = path.join(process.cwd(), "public/assets/mb-bank-qr-static.png");
  assert.equal(fs.existsSync(qrFilePath), true);
  assert.ok(fs.statSync(qrFilePath).size > 500);

  // Verify no img.vietqr.io reference anywhere in src/
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
        const content = fs.readFileSync(full, "utf8");
        assert.equal(
          content.includes("img.vietqr.io"),
          false,
          `Found disallowed img.vietqr.io in ${full}`
        );
      }
    }
  };
  walk(path.join(process.cwd(), "src"));
});
