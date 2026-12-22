import { auth } from "../firebase";
import {captureMarketingAttribution} from "./marketingAttribution";
const initialMarketingAttribution=captureMarketingAttribution();
import type {
  AdminAlertItem,
  AdminAuditLogEntry,
  BackupSnapshotMetadata,
  Booking,
  Coupon,
  DebtRecord,
  Driver,
  FinancialTransaction,
  FinancialTransactionMethod,
  FinancialTransactionType,
  LimousineConfig,
  SharedCarConfig,
  MocChauZoneConfig,
  PushSubscriptionRecord,
  ReservedDepositCredit,
  TripOperationConfig,
  User,
  VehicleItem,
} from "../types";
import type { EndpointSelection, EndpointSurchargeResult } from "./surcharge";
import type { CustomerProfileNoteRecord } from "./customerProfiles";
import type {
  DebtSummaryMetrics,
  FinanceFilterOptions,
  FinancialOverviewMetrics,
  ReportPeriodFilter,
  RevenueSeriesPoint,
  TripReconciliationRow,
} from "./financialReconciliation";

const GUEST_TOKENS_KEY = "xemc_guest_lookup_tokens_v1";

export function rememberGuestLookupToken(bookingId: string, token?: string): void {
  if (!bookingId || !token) return;
  try {
    const raw = (localStorage.getItem(GUEST_TOKENS_KEY)||sessionStorage.getItem(GUEST_TOKENS_KEY));
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    map[bookingId] = token;
    localStorage.setItem(GUEST_TOKENS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getGuestLookupToken(bookingId: string): string | undefined {
  try {
    const raw = (localStorage.getItem(GUEST_TOKENS_KEY)||sessionStorage.getItem(GUEST_TOKENS_KEY));
    const map: Record<string, string> = raw ? JSON.parse(raw) : {};
    return map[bookingId];
  } catch {
    return undefined;
  }
}

async function getAuthHeaders(requireMode: boolean | "firebase" = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "X-Admin-Session": "1",
  };
  try {
    const current = auth.currentUser;
    if (current) {
      const token = await current.getIdToken();
      if (token) headers["Authorization"] = `Bearer ${token}`;
    } else if (requireMode === "firebase") {
      throw new Error("Vui lòng đăng nhập để thực hiện thao tác này.");
    }
  } catch (err) {
    if (requireMode === "firebase") throw err;
  }
  return headers;
}

async function apiJson<T>(
  url: string,
  options: RequestInit = {},
  requireMode: boolean | "firebase" = false
): Promise<T> {
  const headers = await getAuthHeaders(requireMode);
  const resp = await fetch(url, {
    ...options,
    cache: "no-store",
    credentials: "include",
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  });
  const data = (await resp.json().catch(() => null)) as (T & { error?: string }) | null;
  if (resp.ok && data === null) throw new Error("Máy chủ trả về dữ liệu không hợp lệ. Vui lòng thử lại.");
  if (!resp.ok) {
    throw new Error(data?.error || `Lỗi máy chủ (${resp.status})`);
  }
  return data as T;
}

export interface TripAvailabilityItem {
  tripKey: string;
  travelDate: string;
  routeSelection: string;
  departureTime: string;
  capacity: number;
  confirmedSeats: number;
  heldSeats: number;
  remainingSeats: number;
  tripStatus: TripOperationConfig["tripStatus"];
  driverPublished: boolean;
  vehiclePlate?: string;
  vehicleModel?: string;
  driverName?: string;
  driverPhone?: string;
}

export interface TripAvailabilityResponse {
  date: string;
  route: string;
  trips: TripAvailabilityItem[];
  unitFare?: number;
  mocChauZones: MocChauZoneConfig;
  staticQrUrl: string;
}

export interface SurchargeApiResponse extends EndpointSurchargeResult {
  resolvedCoords?: { lat: number; lng: number };
  geocodedAddress?: string;
}

// Share only concurrent public availability reads for the same identity and query.
// No settled response cache: subsequent reads always reach the server.
const availabilityInFlight = new Map<string,Promise<TripAvailabilityResponse>>();
export function fetchTripAvailability(date: string, route: string, service = "limousine"): Promise<TripAvailabilityResponse> {
  const q = new URLSearchParams({ date, route, service });
  const key=JSON.stringify([auth.currentUser?.uid||null,q.toString()]);
  const existing=availabilityInFlight.get(key);
  if(existing)return existing;
  const request=apiJson<TripAvailabilityResponse>(`/api/trips/availability?${q.toString()}`);
  availabilityInFlight.set(key,request);
  const clear=()=>{if(availabilityInFlight.get(key)===request)availabilityInFlight.delete(key);};
  void request.then(clear,clear);
  return request;
}

export function calculateEndpointSurchargeApi(
  endpoint: EndpointSelection,
  seatCount: number
): Promise<SurchargeApiResponse> {
  return apiJson<SurchargeApiResponse>("/api/locations/calculate-surcharge", {
    method: "POST",
    body: JSON.stringify({ endpoint, seatCount }),
  });
}

export interface CreateBookingPayload {
  tripType: "one_way" | "round_trip";
  passengerName: string;
  passengerPhone: string;
  passengerEmail?: string;
  notes?: string;
  couponCode?: string;
  walletVoucherCode?:string;
  usePoints?: number;
  useReservedCreditId?: string;
  deviceId?: string;
  outbound: {
    travelDate: string;
    departureTime: string;
    routeSelection: string;
    seatCount: number;
    pickup: EndpointSelection;
    dropoff: EndpointSelection;
    pickupSurchargeVerified?: Partial<EndpointSurchargeResult>;
    dropoffSurchargeVerified?: Partial<EndpointSurchargeResult>;
  };
  returnLeg?: {
    travelDate: string;
    departureTime: string;
    routeSelection: string;
    seatCount: number;
    pickup: EndpointSelection;
    dropoff: EndpointSelection;
    pickupSurchargeVerified?: Partial<EndpointSurchargeResult>;
    dropoffSurchargeVerified?: Partial<EndpointSurchargeResult>;
  };
}


export function createCharterQuoteRequest(payload: {
  passengerName: string; passengerPhone: string; travelDate: string; departureTime: string;
  routeSelection: string; charterVehicle: string; pickupPoint: string; dropoffPoint: string; notes?: string;
}): Promise<{ success: boolean; booking: Booking }> {
  return retryableBookingCreate<{success:boolean;booking:Booking}>("/api/bookings/charter-request",payload);
}
export function adminSetCharterQuoteApi(payload: { bookingId: string; quoteAmount: number; quoteMessage?: string }): Promise<{ success: boolean; booking: Booking }> {
  return apiJson("/api/admin/bookings/charter-quote", { method: "POST", body: JSON.stringify(payload) }, true);
}
export async function confirmCharterQuoteApi(payload: { requestCode: string; passengerPhone: string; decision:"accept"|"decline";quoteAmount:number;quoteSentAt?:string }): Promise<{ success: boolean; booking: Booking }> {
  const result = await apiJson<{ success: boolean; booking: Booking }>("/api/bookings/charter-confirm", { method: "POST", body: JSON.stringify(payload) });
  rememberGuestLookupToken(result.booking.id, result.booking.lookupToken);
  return result;
}

export interface CreateBookingResponse {
  success: boolean;
  bookings: Booking[];
  combinedDepositRequired: number;
  holdExpiresAt: string;
}

// Keep only the pending request in memory, never in localStorage. Retrying the
// identical payload after an ambiguous network failure reuses the same key.
const pendingBookingCreates=new Map<string,{body:string;signature:string;key:string}>();
async function retryableBookingCreate<T>(url:string,payload:unknown):Promise<T>{
 const attribution=initialMarketingAttribution||captureMarketingAttribution();
 const original=attribution?{...(payload as object),marketingAttribution:attribution}:payload;
 const signature=JSON.stringify(original);
 let pending=pendingBookingCreates.get(url);
 if(!pending||pending.signature!==signature){
  let contentArticleId:string|null=null;
  try{contentArticleId=(await import("./contentAttribution.js")).browserContentArticleId();}catch{}
  pending=pendingBookingCreates.get(url);
  if(!pending||pending.signature!==signature){
   const body=JSON.stringify(contentArticleId?{...(original as object),contentArticleId}:original);
   const bytes=new Uint8Array(32);globalThis.crypto.getRandomValues(bytes);
   pending={body,signature,key:Date.now()+"."+Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("")};
   pendingBookingCreates.set(url,pending);
  }
 }
 const response=await apiJson<T>(url,{method:"POST",body:pending.body,headers:{"Idempotency-Key":pending.key}});
 if(pendingBookingCreates.get(url)===pending)pendingBookingCreates.delete(url);
 return response;
}

export async function createServerBooking(payload: CreateBookingPayload): Promise<CreateBookingResponse> {
  const res = await retryableBookingCreate<CreateBookingResponse>("/api/bookings/create",payload);
  for (const bk of res.bookings || []) {
    if (bk.lookupToken) rememberGuestLookupToken(bk.id, bk.lookupToken);
  }
  return res;
}

export async function createSharedBookingApi(payload: { passengerName: string; passengerPhone: string; travelDate: string; departureTime: string; routeSelection: string; seatCount: number; pickupPoint: string; dropoffPoint: string; notes?: string; walletVoucherCode?:string; couponCode?:string }): Promise<CreateBookingResponse> {
  const res = await retryableBookingCreate<CreateBookingResponse>("/api/bookings/create-shared",payload);
  for (const b of res.bookings || []) rememberGuestLookupToken(b.id, b.lookupToken);
  return res;
}

export function submitPaymentProofApi(payload: {
  bookingIds: string[];
  paymentProofUrl?: string;
  paymentProofNote?: string;
  lookupToken?: string;
}): Promise<{
  success: boolean;
  latePaymentFlagged: boolean;
  message: string;
  bookings: Booking[];
}> {
  const fallbackToken =
    payload.lookupToken ||
    payload.bookingIds.map((id) => getGuestLookupToken(id)).find(Boolean);
  return apiJson("/api/bookings/submit-proof", {
    method: "POST",
    body: JSON.stringify({ ...payload, lookupToken: fallbackToken, lookupTokens: Object.fromEntries(payload.bookingIds.map(id => [id, getGuestLookupToken(id)]).filter(([, token]) => Boolean(token))) }),
  });
}

export function fetchMemberProfileApi(): Promise<{profile: Partial<User>}> { return apiJson("/api/members/me", {}, "firebase"); }
export function saveMemberProfileApi(profile: Partial<User>): Promise<{profile: Partial<User>}> { return apiJson("/api/members/me", {method:"POST",body:JSON.stringify(profile)}, "firebase"); }

export function fetchMyBookingsApi(): Promise<{
  bookings: Booking[];
  reservedCredits: ReservedDepositCredit[];
}> {
  return apiJson(`/api/bookings/my`, {}, "firebase");
}

export interface TicketLookupPreview {key:string;displayCode:string;type:string;status:string;charterQuoteStatus?:string}
export function adminCreateManualBookingApi(payload: {
  type: "limousine" | "shared_car" | "private_charter";
  passengerName: string; passengerPhone: string; travelDate: string; departureTime: string;
  routeSelection: string; pickupPoint: string; dropoffPoint: string; totalPrice: number;
  depositAmount: number; seatCount: number; seatNumbers: string[]; charterVehicle?: string;
  paymentMethod: "cash" | "bank_transfer"; transactionCode?: string; notes?: string; payer?:TicketPayer|null;
}): Promise<{success:boolean;booking:Booking}> {
  return apiJson("/api/admin/bookings/manual-create", {method:"POST", body:JSON.stringify(payload)}, true);
}

export async function lookupBookingsApi(payload: {
  ticketCode?: string;
  phone?: string;
  lookupToken?: string;
}): Promise<{
  bookings: Booking[];
  reservedCredits: ReservedDepositCredit[];
  lookupLimited?:boolean;
  previews?:TicketLookupPreview[];
}> {
  const result = await apiJson<{ bookings: Booking[]; reservedCredits: ReservedDepositCredit[]; lookupLimited?:boolean; previews?:TicketLookupPreview[] }>("/api/bookings/lookup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  for (const booking of result.bookings || []) rememberGuestLookupToken(booking.id, booking.lookupToken);
  return result;
}

export function requestPassengerChangeApi(payload: {
  bookingId: string;
  requestedName: string;
  requestedPhone: string;
  note?: string;
  verifyPhone?: string;
}): Promise<{ success: boolean; message: string; booking: Booking }> {
  return apiJson("/api/bookings/request-passenger-change", {
    method: "POST",
    body: JSON.stringify({
      ...payload,
      lookupToken: getGuestLookupToken(payload.bookingId),
    }),
  });
}

export interface AdminServerState {
  coupons?:Coupon[];
  members?: Array<Pick<User,"id"|"name"|"phone"|"email"|"role"|"phoneVerifiedAt"|"locked"|"deletionRequestedAt"|"passwordResetAt"|"walletReady"|"walletPoints">>;
  bookings: Booking[];
  tripOps: Record<string, TripOperationConfig>;
  vehicles: VehicleItem[];
  drivers: Driver[];
  customerNotes: Record<string, CustomerProfileNoteRecord>;
  reservedCredits: ReservedDepositCredit[];
  limousineConfig: LimousineConfig;
  sharedCarConfig?: SharedCarConfig;
  transactions?: FinancialTransaction[];
  debts?: DebtRecord[];
  auditLogs?: AdminAuditLogEntry[];
}

export function fetchAdminStateApi(): Promise<AdminServerState> {
  return apiJson<AdminServerState>("/api/admin/state", {}, true);
}

export function bootstrapSyncAdminApi(payload: {
  bookings?: Booking[];
  drivers?: Driver[];
  coupons?: Coupon[];
  limousineConfig?: LimousineConfig;
  sharedCarConfig?: SharedCarConfig;
}): Promise<AdminServerState> {
  return apiJson<AdminServerState>(
    "/api/admin/bootstrap-sync",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminAdjustConfirmedDepositApi(payload: {
  bookingId: string;
  depositAmount: number;
  notes: string;
}): Promise<{ success: boolean; booking: Booking; transaction: FinancialTransaction }> {
  return apiJson(
    "/api/admin/bookings/adjust-deposit",
    { method: "POST", body: JSON.stringify(payload) },
    true
  );
}

export function adminConfirmPaymentApi(payload: {
  bookingIds: string[];
  transactionCode: string;
  actualAmountReceived: number;
  manualVerified?:boolean;
  bankReceivedAt?: string;
  operatorNotes?: string;
}): Promise<{
  success: boolean;
  allocation: {
    confirmedIds: string[];
    unconfirmedIds: string[];
    allocations: Record<string, number>;
    reason: string;
  };
  bookings: Booking[];
}> {
  return apiJson(
    "/api/admin/bookings/confirm-payment",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminUpdateBookingOperationsApi(payload: {
  bookingId: string;
  depositAmount?: number;
  operatorNotes?: string;
  driverName?: string;
  driverPhone?: string;
  vehiclePlate?: string;
  applyDriverToEntireTrip?: boolean;
}): Promise<{ success: boolean; booking: Booking; updatedBookings: Booking[] }> {
  return apiJson(
    "/api/admin/bookings/update-operations",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminSetBookingStatusApi(payload: {
  bookingId: string;
  status: Booking["status"];
  note?: string;
}): Promise<{ success: boolean; booking: Booking }> {
  return apiJson(
    "/api/admin/bookings/set-status",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminProcessCancelApi(payload: {
  bookingId: string;
  action: "cancel_archive" | "auto" | "refund" | "reschedule_free" | "reserve_6_months" | "forfeit";
  newTravelDate?: string;
  newDepartureTime?: string;
  note?: string;
}): Promise<{ success: boolean; booking: Booking }> {
  return apiJson(
    "/api/admin/bookings/process-cancel",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminReviewPassengerChangeApi(payload: {
  bookingId: string;
  decision: "approve" | "reject";
  rejectionReason?: string;
}): Promise<{ success: boolean; booking: Booking }> {
  return apiJson(
    "/api/admin/bookings/approve-passenger-change",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminSetSurchargeApi(payload: {
  bookingId: string;
  pickupSurcharge: number;
  dropoffSurcharge: number;
  note?: string;
}): Promise<{ success: boolean; booking: Booking }> {
  return apiJson(
    "/api/admin/bookings/set-surcharge",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminSaveTripConfigApi(
  payload: Partial<TripOperationConfig>
): Promise<{ success: boolean; tripOp: TripOperationConfig; updatedBookings: Booking[] }> {
  return apiJson(
    "/api/admin/trips/config",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminVehicleActionApi(payload: {
  action: "save" | "delete" | "toggle_hide";
  vehicle: Partial<VehicleItem>;
}): Promise<{ success: boolean; vehicles: VehicleItem[] }> {
  return apiJson(
    "/api/admin/vehicles",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminDriverActionApi(payload: {
  action: "save" | "delete" | "toggle_hide";
  driver: Partial<Driver>;
}): Promise<{ success: boolean; drivers: Driver[] }> {
  return apiJson(
    "/api/admin/drivers",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminSaveCustomerNoteApi(payload: CustomerProfileNoteRecord): Promise<{
  success: boolean;
  customerNotes: Record<string, CustomerProfileNoteRecord>;
}> {
  return apiJson(
    "/api/admin/customer-notes",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function adminSaveMocChauZonesApi(payload: {
  mocChauZones?: MocChauZoneConfig;
  staticQrUrl?: string;
}): Promise<{ success: boolean; limousineConfig: LimousineConfig }> {
  return apiJson(
    "/api/admin/moc-chau-zones",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

// =========================================================================
// ADMIN SERVER AUTHENTICATION
// =========================================================================

export interface AdminAuthStatus {
  passwordConfigured: boolean;
  authenticated: boolean;
  email: string | null;
  persistentDays: number;
}

export function fetchAdminAuthStatusApi(): Promise<AdminAuthStatus> {
  return apiJson<AdminAuthStatus>("/api/admin/auth/status");
}

export function setupAdminPasswordApi(payload: {
  password: string;
  email?: string;
}): Promise<{ success: boolean; authenticated: boolean; email: string }> {
  return apiJson("/api/admin/auth/setup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function loginAdminPasswordApi(password: string): Promise<{
  success: boolean;
  authenticated: boolean;
  email: string;
  persistentDays: number;
}> {
  return apiJson("/api/admin/auth/login", {
    method: "POST",
    body: JSON.stringify({ password }),
  });
}

export function changeAdminPasswordApi(payload: {
  currentPassword?: string;
  newPassword: string;
}): Promise<{ success: boolean; message: string }> {
  return apiJson(
    "/api/admin/auth/change-password",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function logoutAdminApi(): Promise<{ success: boolean }> {
  return apiJson("/api/admin/auth/logout", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

// =========================================================================
// FINANCE, RECONCILIATION & DEBT MANAGEMENT
// =========================================================================

export interface FinanceReportResponse {
  overview: FinancialOverviewMetrics;
  tripRows: TripReconciliationRow[];
  series: RevenueSeriesPoint[];
  transactions: FinancialTransaction[];
  debts: DebtRecord[];
  debtSummary: DebtSummaryMetrics;
}

export function fetchFinanceReportApi(params: FinanceFilterOptions & {
  granularity?: "day" | "month";
}): Promise<FinanceReportResponse> {
  const q = new URLSearchParams();
  if (params.period) q.set("period", params.period as ReportPeriodFilter);
  if (params.referenceDate) q.set("referenceDate", params.referenceDate);
  if (params.routeSelection) q.set("routeSelection", params.routeSelection);
  if (params.vehicleId) q.set("vehicleId", params.vehicleId);
  if (params.status) q.set("status", params.status);
  if (params.granularity) q.set("granularity", params.granularity);
  return apiJson<FinanceReportResponse>(`/api/admin/finance/report?${q.toString()}`, {}, true);
}

export function recordOnBoardingPaymentApi(payload: {
  bookingId: string;
  amount: number;
  method: "cash" | "bank_transfer";
  type: "remaining_on_boarding" | "extra_surcharge";
  transactionCode?: string;
  timestamp?: string;
  proofUrl?: string;
  notes?: string;
}): Promise<{ success: boolean; transaction: FinancialTransaction; booking: Booking }> {
  return apiJson(
    "/api/admin/finance/record-payment",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function recordFinanceAdjustmentApi(payload: {
  bookingId: string;
  type: Extract<FinancialTransactionType, "refund" | "adjustment">;
  method: FinancialTransactionMethod;
  amount: number;
  transactionCode?: string;
  adjustmentOfTransactionId?: string;
  expectedRefundDue?: number;
  notes: string;
}): Promise<{ success: boolean; transaction: FinancialTransaction }> {
  return apiJson(
    "/api/admin/finance/adjust",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function fetchDebtsApi(): Promise<{ debts: DebtRecord[]; summary: DebtSummaryMetrics }> {
  return apiJson("/api/admin/debts", {}, true);
}

export function saveDebtApi(payload: Partial<DebtRecord>): Promise<{
  success: boolean;
  debt: DebtRecord;
  debts: DebtRecord[];
  summary: DebtSummaryMetrics;
}> {
  return apiJson(
    "/api/admin/debts",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function payDebtApi(
  debtId: string,
  payload: {
    amount: number;
    method: "bank_transfer" | "cash";
    transactionCode?: string;
    note?: string;
    proofUrl?: string;
  }
): Promise<{
  success: boolean;
  debt: DebtRecord;
  debts: DebtRecord[];
  summary: DebtSummaryMetrics;
}> {
  return apiJson(
    `/api/admin/debts/${encodeURIComponent(debtId)}/pay`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function deleteDebtApi(debtId: string): Promise<{
  success: boolean;
  debts: DebtRecord[];
  summary: DebtSummaryMetrics;
}> {
  return apiJson(
    `/api/admin/debts/${encodeURIComponent(debtId)}`,
    {
      method: "DELETE",
    },
    true
  );
}

// =========================================================================
// ADMIN ALERTS, AUDIT LOGS, WEB PUSH & VERSIONED BACKUPS
// =========================================================================

export function fetchAdminAlertsApi(): Promise<{ alerts: AdminAlertItem[] }> {
  return apiJson("/api/admin/alerts", {}, true);
}

export function fetchAuditLogsApi(): Promise<{ auditLogs: AdminAuditLogEntry[] }> {
  return apiJson("/api/admin/audit-logs", {}, true);
}

export function fetchVapidPublicKeyApi(): Promise<{ publicKey: string; configured: boolean }> {
  return apiJson("/api/push/vapid-public-key");
}

export function fetchPushSubscriptionsApi(): Promise<{ subscriptions: PushSubscriptionRecord[] }> {
  return apiJson("/api/admin/push/subscriptions", {}, true);
}

export function subscribeAdminPushApi(payload: {
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } };
  deviceLabel?: string;
}): Promise<{
  success: boolean;
  subscription: PushSubscriptionRecord;
  subscriptions: PushSubscriptionRecord[];
}> {
  return apiJson(
    "/api/admin/push/subscribe",
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
    true
  );
}

export function unsubscribeAdminPushApi(endpointOrId: string): Promise<{
  success: boolean;
  subscriptions: PushSubscriptionRecord[];
}> {
  return apiJson(
    "/api/admin/push/unsubscribe",
    {
      method: "DELETE",
      body: JSON.stringify({ endpoint: endpointOrId, id: endpointOrId }),
    },
    true
  );
}

export function testAdminPushApi(): Promise<{
  success: boolean;
  sent: number;
  failed: number;
  pruned: number;
}> {
  return apiJson(
    "/api/admin/push/test",
    {
      method: "POST",
      body: JSON.stringify({}),
    },
    true
  );
}

export interface BackupsListResponse {
  backups: BackupSnapshotMetadata[];
  github: {
    configured: boolean;
    repo: string;
    branch: string;
    hasToken: boolean;
  };
}

export interface BackupPreviewResponse {
  snapshot: BackupSnapshotMetadata;
  liveCounts: BackupSnapshotMetadata["counts"];
  snapshotCounts: BackupSnapshotMetadata["counts"];
  warnings: string[];
}

export function fetchBackupsApi(): Promise<BackupsListResponse> {
  return apiJson<BackupsListResponse>("/api/admin/backups", {}, true);
}

export function createBackupApi(): Promise<{
  success: boolean;
  snapshot: BackupSnapshotMetadata;
  backups: BackupSnapshotMetadata[];
}> {
  return apiJson(
    "/api/admin/backups/create",
    {
      method: "POST",
      body: JSON.stringify({}),
    },
    true
  );
}

export function previewBackupApi(id: string): Promise<BackupPreviewResponse> {
  return apiJson(`/api/admin/backups/${encodeURIComponent(id)}/preview`, {}, true);
}

export function getBackupDownloadUrl(id: string): string {
  return `/api/admin/backups/${encodeURIComponent(id)}/download`;
}

export function restoreBackupApi(id: string): Promise<{
  success: boolean;
  restoredFrom: string;
  preRestoreBackup: BackupSnapshotMetadata;
  backups: BackupSnapshotMetadata[];
}> {
  return apiJson(
    `/api/admin/backups/${encodeURIComponent(id)}/restore`,
    {
      method: "POST",
      body: JSON.stringify({ confirmRestore: true }),
    },
    true
  );
}

export function importBackupJsonApi(payload: unknown): Promise<{
  success: boolean;
  restoredFrom: string;
  preRestoreBackup: BackupSnapshotMetadata;
  backups: BackupSnapshotMetadata[];
}> {
  return apiJson(
    "/api/admin/backups/import",
    {
      method: "POST",
      body: JSON.stringify({ payload, confirmRestore: true }),
    },
    true
  );
}

export interface DailyWorkItem {id:string;title:string;detail:string;time:string;done:boolean;manual?:boolean;updatedAt?:string}
export function fetchDailyWorkApi(date:string){return apiJson<{items:DailyWorkItem[]}>("/api/admin/daily-work?date="+encodeURIComponent(date),{},true);}
export function saveDailyWorkApi(date:string,action:"save"|"delete"|"restore",item:Partial<DailyWorkItem>){return apiJson<{items:DailyWorkItem[]}>("/api/admin/daily-work",{method:"POST",body:JSON.stringify({date,action,item})},true);}

export function adminResetMemberPasswordApi(payload:{uid:string;newPassword:string;currentAdminPassword:string}){return apiJson<{success:boolean;warning?:string}>("/api/admin/members/reset-password",{method:"POST",body:JSON.stringify(payload)},true);}
export function adminVerifyMemberPhoneApi(payload:{uid:string;phone:string;reviewed:true}){return apiJson<{success:boolean;linked:number}>("/api/admin/members/verify-phone",{method:"POST",body:JSON.stringify(payload)},true);}

export function fetchMemberPushSubscriptionsApi(){return apiJson<{subscriptions:PushSubscriptionRecord[]}>("/api/members/push/subscriptions",{},"firebase");}
export function subscribeMemberPushApi(payload:{subscription:{endpoint:string;keys:{p256dh:string;auth:string}};deviceLabel?:string}){return apiJson<{success:boolean;subscriptions:PushSubscriptionRecord[]}>("/api/members/push/subscribe",{method:"POST",body:JSON.stringify(payload)},"firebase");}
export function unsubscribeMemberPushApi(endpoint:string){return apiJson<{success:boolean}>("/api/members/push/unsubscribe",{method:"DELETE",body:JSON.stringify({endpoint})},"firebase");}
export function testMemberPushApi(){return apiJson<{success:boolean;sent:number;failed:number;pruned:number}>("/api/members/push/test",{method:"POST",body:"{}"},"firebase");}

export function requestMemberDeletionApi(requested:boolean){return apiJson<{success:boolean;deletionRequestedAt:string|null}>("/api/members/deletion-request",{method:"POST",body:JSON.stringify({requested})},"firebase");}
export function adminMemberAccountStatusApi(payload:{uid:string;locked:boolean;currentAdminPassword:string}){return apiJson<{success:boolean;locked:boolean;warning?:string}>("/api/admin/members/account-status",{method:"POST",body:JSON.stringify(payload)},true);}

export interface MemberWalletView {ready:boolean;points:number|null;pendingRecovery?:number;rewardedBookingIds:string[];entries:Array<{id:string;delta:number;reason:string;at:string;bookingId?:string;voucherCode?:string}>;vouchers:Array<{code:string;value:number;points:number;createdAt:string;status:"available"|"used";bookingId?:string}>}
export function fetchMemberWalletApi(){return apiJson<MemberWalletView>("/api/members/wallet",{},"firebase");}
export function redeemMemberVoucherApi(value:number){return apiJson<MemberWalletView>("/api/members/wallet/redeem",{method:"POST",body:JSON.stringify({value})},"firebase");}
export function adminOpenMemberWalletApi(payload:{uid:string;openingPoints:number;creditedBookingIds:string[];currentAdminPassword:string}){return apiJson<MemberWalletView>("/api/admin/members/wallet-open",{method:"POST",body:JSON.stringify(payload)},true);}

export function fetchMemberCouponsApi(){return apiJson<{coupons:Coupon[]}>("/api/members/coupons",{},"firebase");}
export function saveAdminCouponsApi(coupons:Coupon[]){return apiJson<{coupons:Coupon[]}>("/api/admin/coupons",{method:"POST",body:JSON.stringify({coupons})},true);}

export function updateAdminAlertStateApi(ids:string[],action:"read"|"delete"){return apiJson<{success:boolean}>("/api/admin/alerts/state",{method:"POST",body:JSON.stringify({ids,action})},true);}

export function fetchTravelMapAdminApi(){return apiJson<{places:any[];revision:number}>("/api/admin/map/places",{},true);}
export function saveTravelMapAdminApi(places:any[],revision:number){return apiJson<{places:any[];revision:number}>("/api/admin/map/places",{method:"POST",body:JSON.stringify({places,revision})},true);}

export function adminArchiveBookingsApi(bookingIds:string[],action:"archive"|"restore"){return apiJson<{success:boolean;bookings:Booking[]}>("/api/admin/bookings/archive",{method:"POST",body:JSON.stringify({bookingIds,action})},true);}

export type HistoryBookingFields=Pick<Booking,"passengerName"|"pickupPoint"|"dropoffPoint"|"operatorNotes">;
export function adminEditHistoryBookingApi(bookingId:string,patch:Partial<HistoryBookingFields>,expected:HistoryBookingFields){return apiJson<{success:boolean;booking:Booking}>("/api/admin/bookings/edit-history",{method:"POST",body:JSON.stringify({bookingId,patch,expected})},true);}

export function adminIssueCharterApi(bookingId:string){return apiJson<{success:boolean;booking:Booking}>("/api/admin/bookings/charter-issue",{method:"POST",body:JSON.stringify({bookingId})},true);}

export type CharterEditFields=Pick<Booking,"passengerName"|"pickupPoint"|"dropoffPoint"|"travelDate"|"departureTime"|"charterVehicle"|"notes">;
export function adminManageCharterApi(payload:{bookingId:string;action:"edit"|"cancel"|"archive"|"restore";patch?:Partial<CharterEditFields>;expected?:CharterEditFields}){return apiJson<{success:boolean;booking:Booking}>("/api/admin/bookings/charter-manage",{method:"POST",body:JSON.stringify(payload)},true);}

export function fetchManagedTravelAdminApi(kind:string){return apiJson<{items:any[]}>("/api/admin/travel-content?kind="+encodeURIComponent(kind),{},true);}
export function importArticleDraftsApi(changes:unknown[],previewOnly:boolean){return apiJson<{preview?:boolean;count?:number;projectedBytes?:number;projectedStoreBytes?:number;items:any[]}>("/api/admin/travel-content",{method:"POST",body:JSON.stringify({kind:"articles",changes,createOnly:true,previewOnly})},true);}
export function saveManagedTravelApi(kind:string,changes:unknown[]){return apiJson<{items:any[]}>("/api/admin/travel-content",{method:"POST",body:JSON.stringify({kind,changes})},true);}
export function fetchMemberDirectoryApi(){return apiJson<{members:User[];warning?:string}>("/api/admin/members/directory",{},true);}

export function adminDeleteMemberApi(payload:{uid:string;currentAdminPassword:string}){return apiJson<{success:boolean}>("/api/admin/members/delete",{method:"POST",body:JSON.stringify(payload)},true);}

export type TrustRecord={id:string;code:string;category:string;name:string;phone:string;page:string;bank:string;note:string;isPublished:boolean};
export function lookupTrustApi(query:string){return apiJson<{items:TrustRecord[]}>("/api/trust/lookup",{method:"POST",body:JSON.stringify({query})});}
export function adminTrustRecordsApi(){return apiJson<{items:TrustRecord[]}>("/api/admin/trust-records",{},true);}
export function adminSaveTrustApi(payload:{action:"save";row:TrustRecord}|{action:"delete";id:string}){return apiJson<{items:TrustRecord[]}>("/api/admin/trust-records",{method:"POST",body:JSON.stringify(payload)},true);}

/** CMS uses the existing verified admin session, never a public write endpoint. */
export function fetchAdminCmsApi(kind:"site"|"community"|"articles"|"destinations"){return apiJson<any>("/api/admin/cms/"+kind);}
export function saveAdminCmsApi(kind:"site"|"community",body:unknown){return apiJson<any>("/api/admin/cms/"+kind,{method:"POST",body:JSON.stringify(body)});}
export function uploadCmsImageApi(image:string){return apiJson<{url:string}>("/api/admin/cms-image",{method:"POST",body:JSON.stringify({image})});}

export interface SiteAnalyticsDashboard {
  enabled: boolean;
  reason?: string;
  periodDays: 7 | 30 | 90;
  timezone?: string;
  today?: string;
  todayStats?: { pageViews: number; uniqueVisitors: number };
  totals?: { pageViews: number; uniqueVisitors: number };
  onlineNow?: number;
  daily?: Array<{ day: string; pageViews: number; uniqueVisitors: number; googleVisitors?:number; recorded?:boolean }>;
  sources?: Record<string, number>;
  devices?: Record<string, number>;
  topPages?: Array<{ path: string; views: number }>;
  generatedAt?: string;
}
export function fetchAdminSiteAnalyticsApi(days: 7 | 30 | 90) {
  return apiJson<SiteAnalyticsDashboard>("/api/admin/site-analytics?days=" + days, {}, true);
}

export function adminChangeScheduleApi(payload:{route:string;dates:string[];time:string;action:"block"|"unblock"|"extra"|"remove_extra"}):Promise<{limousineConfig:LimousineConfig}>{return apiJson("/api/admin/schedule-change",{method:"POST",body:JSON.stringify(payload)},true);}

export function getCmsRestoreStatusApi(){return apiJson<{status:{kind:string;exists:boolean;count:number}[]}>('/api/admin/cms-restore');}
export function restoreCmsBackupApi(kind:string,rows:unknown[]){return apiJson<{kind:string;status:'existing'|'restored';count:number}>('/api/admin/cms-restore',{method:'POST',body:JSON.stringify({kind,rows})});}

export function getEcosystemArchiveStatusApi(){return apiJson<{status:{kind:string;exists:boolean;count:number}[]}>("/api/admin/ecosystem-archive");}
export function getEcosystemArchiveApi<T>(kind:string){return apiJson<{items:T[];revision:string;readOnly:boolean}>("/api/admin/ecosystem-archive/"+kind);}
export function writeEcosystemArchiveApi<T>(kind:string,items:T[],action:"restore"|"save",revision?:string){return apiJson<{status:string;count:number;revision?:string;items?:T[]}>("/api/admin/ecosystem-archive/"+kind,{method:"POST",body:JSON.stringify({items,action,revision})});}

export function fetchAdminSeoAuditApi(){return apiJson<{complete:boolean;generatedAt:string;sitemapCount:number;reviewedCount:number;rows:import("./seoAudit").SeoAuditRow[];mapNeedsContent:{id:string;name:string}[]}>("/api/admin/seo-audit",{},true);}

export type VerifiedBackupInfo={id:string;verified:boolean;bytes:number;sha256:string;createdDay:string};
export function fetchVerifiedBackupsApi(){return apiJson<{snapshots:VerifiedBackupInfo[];checkedDays:string[];readOnly:boolean}>("/api/admin/verified-backups",{},true);}
export function createVerifiedBackupApi(){return apiJson<{snapshot:VerifiedBackupInfo}>("/api/admin/verified-backups",{method:"POST",body:JSON.stringify({confirm:true})},true);}

export function fetchCampaignReportApi(days:7|30|90){return apiJson<ReturnType<typeof import("./marketingAttribution").campaignSummary>&{sources:ReturnType<typeof import("./contentAttribution.js").sourceTotals>}>("/api/admin/marketing/campaigns?days="+days,{},true);}

export function fetchContentPerformanceApi(days:7|30){return apiJson<ReturnType<typeof import("./contentPerformance.js").contentPerformance>&{linked:ReturnType<typeof import("./contentAttribution.js").articleBookingSummary>}>("/api/admin/analytics/content?days="+days,{},true);}
export function fetchBusinessAnalyticsApi(days:7|30|90){return apiJson<ReturnType<typeof import("./businessAnalytics").businessAnalytics>>("/api/admin/analytics/business?days="+days,{},true);}

export type SearchConsoleReport=Awaited<ReturnType<typeof import("../server/searchConsole").getSearchConsoleReport>>|{enabled:false;reason:string};
export function fetchSearchConsoleReportApi(days:7|28|90){return apiJson<SearchConsoleReport>("/api/admin/search-console?days="+days,{},true);}
export function submitSearchConsoleSitemapApi(){return apiJson<{submitted:boolean;sitemap:string}>("/api/admin/search-console/sitemap",{method:"POST"},true);}

export function startSearchConsoleOAuthApi(){return apiJson<{url:string}>("/api/admin/search-console/oauth/start",{method:"POST"},true);}

export function fetchTrafficSnapshotApi(){return apiJson<{snapshot:import("./trafficSnapshot").TrafficSnapshot|null;reason?:string}>("/api/admin/traffic-snapshot",{},true);}

export type TicketPayer={name:string;kind:"ctv"|"homestay"|"other"};
export type TicketPayerRow={bookingId:string;payer:TicketPayer;ticketCode:string;passengerName:string;passengerPhone:string;travelDate:string;departureTime?:string;routeSelection?:string;seatCount:number;type:Booking["type"];status:string;totalPrice:number;paid:number;remaining:number;overpaid:number;refundableCash:number};
export type EditableTicketFields=Record<"passengerName"|"passengerPhone"|"passengerEmail"|"pickupPoint"|"dropoffPoint"|"travelDate"|"departureTime"|"routeSelection"|"notes"|"operatorNotes"|"charterVehicle",string>;
export function fetchTicketPayersApi(){return apiJson<{rows:TicketPayerRow[];partners:TicketPayer[]}>("/api/admin/ticket-payers",{},true);}
export type TicketSeatEdit={count:number;totalPrice:number;seatNumbers:string[];expectedCount:number;expectedPrice:number;expectedSeatNumbers:string[]};
export function adminEditTicketDetailsApi(payload:{seatEdit?:TicketSeatEdit;bookingId:string;patch:Partial<EditableTicketFields>;expected:EditableTicketFields;payer?:TicketPayer|null;expectedPayer?:TicketPayer|null}){return apiJson<{success:boolean;booking:Booking;remainingDue?:number;overpaidAmount?:number}>("/api/admin/bookings/edit-details",{method:"POST",body:JSON.stringify(payload)},true);}

export type TicketAddressOverride={scope:string;name:string;hidden:boolean};
export function fetchTicketAddressesApi(){return apiJson<{items:TicketAddressOverride[]}>("/api/admin/ticket-addresses",{},true);}
export function saveTicketAddressApi(scope:string,name:string,previous?:string){return apiJson<{items:TicketAddressOverride[]}>("/api/admin/ticket-addresses",{method:"POST",body:JSON.stringify({scope,name,previous})},true);}
