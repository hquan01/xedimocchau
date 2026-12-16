import type {ExploreDetails} from "./lib/exploreDetails";
export interface Seat {
  id: string;
  number: string;
  type: 'standard' | 'vip_massage' | 'front';
  price: number;
  isBooked: boolean;
}

export interface LimousineTrip {
  id: string;
  from: string;
  to: string;
  departureTime: string;
  duration: string; // e.g., "4.5 giờ"
  priceStandard: number;
  priceVip: number;
  busCompany: string; // e.g., "Xe Đi Mộc Châu Limousine"
  facilities: string[];
  recommendationLabel?: string;
}

export interface Accommodation {
  id: string;
  name: string;
  rating: number; // 1-5 stars
  type: string; // Khách Sạn, Resort, Homestay, Nhà Nghỉ, Căn Hộ
  description: string;
  images: string[];
  location: string;
  amenities: string[];
  roomTypes: {
    name: string;
    pricePerNight: number;
    capacity: string;
    description: string;
  }[];
}

export interface TourCombo {
  id: string;
  name: string;
  accommodationId: string;
  images: string[];
  slug: string;
  tag: string;
  durationText: string; // e.g., "2N1Đ hoặc 3N2Đ"
  pricePerPerson: number;
  priceWeekday: number;
  priceWeekend: number;
  originalPrice: number;
  highlights: string[];
  description: string;
  itinerary?: {
    day: number;
    title: string;
    content: string;
  }[];
  isActive?: boolean;
}

export interface BookingStatusHistoryEntry {
  status: string;
  at: string;
  by: string;
  note?: string;
}

export interface PassengerChangeRequest {
  requestedName: string;
  requestedPhone: string;
  requestedAt: string;
  requestedByUid?: string;
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedAt?: string;
  reviewedBy?: string;
  rejectionReason?: string;
}

export interface Booking {
  id: string;
  marketingAttribution?: {source:string;campaign:string}; // UTM observed in browser, not verified advertising attribution.
  contentArticleId?: string; // Optional browser CTA attribution, not a verified causal conversion.
  bookingChannel?: "online" | "admin" | "unknown"; // Set by the creation endpoint, never by client attribution.
  adminArchivedAt?: string | null; // Admin list only; preserve financial and customer history
  ticketCode?: string; // Sequential QTYYYYMMDDNNN generated immediately on booking submit
  userId?: string;
  type: 'limousine' | 'combo' | 'shared_car' | 'private_charter';
  charterRequestCode?: string;
  charterVehicle?: string;
  charterQuoteStatus?: 'pending_quote' | 'quoted' | 'customer_accepted' | 'accepted' | 'declined';
  charterQuoteAmount?: number;
  charterQuoteMessage?: string;
  charterQuoteSentAt?: string;
  charterQuoteAcceptedAt?: string;
  charterArchivedAt?: string | null;
  bookingDate: string;
  travelDate: string;
  returnDate?: string;
  passengerName: string;
  passengerPhone: string;
  passengerEmail: string;
  pickupPoint: string;
  dropoffPoint: string;
  totalPrice: number;
  baseFareAmount?: number;
  pickupSurcharge?: number;
  dropoffSurcharge?: number;
  needsManualSurchargeCheck?: boolean;
  surchargeBreakdown?: {
    pickupReason?: string;
    dropoffReason?: string;
    pickupDistanceKm?: number;
    dropoffDistanceKm?: number;
    manualOverrideBy?: string;
    manualOverrideAt?: string;
  };
  pickupMode?: string;
  dropoffMode?: string;
  pickupCoords?: { lat: number; lng: number } | null;
  dropoffCoords?: { lat: number; lng: number } | null;
  requiredDepositAmount?: number; // Exact 50% required deposit
  depositAmount?: number; // Tiền khách đã cọc được Admin xác nhận (VNĐ)
  operatorNotes?: string; // Ghi chú điều hành / thu tiền của nhà xe
  driverId?: string;
  driverName?: string; // Tên tài xế / lái xe đi khách này
  driverPhone?: string; // Số điện thoại lái xe
  vehicleId?: string;
  vehiclePlate?: string; // Biển số xe đưa đón khách
  driverPublished?: boolean; // Chỉ hiển thị xe & tài xế cho khách sau khi Admin công bố
  status:
    | 'awaiting_payment'
    | 'pending_admin_confirmation'
    | 'payment_invalid'
    | 'confirmed'
    | 'no_show'
    | 'pending'
    | 'success'
    | 'completed'
    | 'cancelled';
  holdExpiresAt?: string; // ISO timestamp (10 phút từ lúc giữ chỗ hợp lệ)
  notes?: string;
  couponCode?: string;
  couponId?: string;
  pointsDeducted?: number;
  pointsRefunded?: boolean; // Prevent double refunds when a reservation is cancelled.
  rewardPointsAwarded?: number; // Snapshot of seat-based points actually credited at confirmation; legacy orders have no snapshot.
  discountAmount?: number;
  paymentReported?: boolean; // Khách đã gửi chứng từ chuyển khoản cọc 50%
  paymentReportedAt?: string; // Thời điểm khách gửi chứng từ
  paymentProofUrl?: string; // Ảnh biên lai hoặc link/dataUrl nén
  paymentProofNote?: string;
  transactionCode?: string; // Mã giao dịch ngân hàng do Admin nhập khi đối chiếu
  actualAmountReceived?: number; // Số tiền thực nhận trên sao kê
  bankReceivedAt?: string; // Thời gian tiền về tài khoản
  confirmedAt?: string; // Thời gian Admin xác nhận vé
  confirmedBy?: string; // Email/ID Admin xác nhận
  statusHistory?: BookingStatusHistoryEntry[];
  roundTripGroupId?: string; // Liên kết 2 vé chiều đi & chiều về độc lập
  legType?: 'outbound' | 'return' | 'single';
  combinedPaymentGroupId?: string;
  reservedCreditAmount?: number; // Tiền cọc bảo lưu 6 tháng nếu hủy trước 3 - <5 ngày
  reservedCreditExpiresAt?: string;
  usedReservedCreditId?: string;
  reservedCreditUsedAmount?: number;
  rescheduleCount?: number;
  passengerChangeRequest?: PassengerChangeRequest | null;
  changeAuditLog?: Array<{
    at: string;
    by: string;
    action: string;
    before?: Record<string, any>;
    after?: Record<string, any>;
  }>;
  lookupToken?: string;

  // Limousine specific
  seatNumbers?: string[];
  departureTime?: string;
  routeSelection?: string;

  // Combo specific
  comboId?: string;
  accommodationName?: string;
  roomTypeName?: string;
  roomQuantity?: number;
  nights?: number;
  isReturningCustomer?: boolean;
  isPrepaid?: boolean;
  seatCount?: number;
  deviceId?: string;
}

export interface Review {
  id: string;
  destinationId: string;
  userName: string;
  userEmail?: string;
  userAvatar?: string;
  rating: number; // 1-5
  comment: string;
  timestamp: string;
}

export interface Destination extends ExploreDetails {
  id: string;
  isPublished?:boolean;
  isDeleted?:boolean;
  name: string;
  image: string;
  tag: string;
  distance: string; // e.g., "Cách trung tâm 5km"
  description: string;
  bestTime: string;
  tips: string;
}

export interface GuideArticle {
  seoTitle?:string;
  metaDescription?:string;
  slug?:string;
  imageAlt?:string;
  albumAlts?:string[];
  updatedAt?:string;

  id: string;
  isPublished?:boolean;
  isDeleted?:boolean;
  title: string;
  excerpt: string;
  content: string[]; // Current structure in TravelGuide.tsx uses array of strings
  imageUrl: string;
  category: "checkin" | "food" | "tips" | "season";
  categoryLabel: string;
  readTime: string;
  date: string;
  views: number;
  likes: number;
  saves: number;
  isHot?: boolean;
  albumImages?: string[];
}

export interface User {
  id: string;
  phone: string;
  name: string;
  email?: string;
  role: 'customer' | 'operator';
  points: number; // Available credit; 1 point = 1,000 VND, discounts start on second order
  phoneVerifiedAt?: string | null;
  walletReady?:boolean;
  walletPoints?:number|null;
  locked?:boolean;
  deletionRequestedAt?:string|null;
  passwordResetAt?:string;
  welcomeBonusGranted?: boolean; // True once a new membership receives its 10-point welcome reward
  welcomeBonusPoints?: number;
  welcomeBonusAt?: string;
  rewardedBookingIds?: string[]; // Unique confirmed orders, prevents duplicate seat-based point awards
  completedBookingsCount?: number; // Legacy-safe count, at least rewardedBookingIds.length
  usedCoupons?: string[];
  address?: string;
  favPickup?: string;
  favDropoff?: string;
  avatarDataUrl?: string; // Compressed thumbnail only, never original photograph
  gender?: 'male' | 'female' | 'other' | 'undisclosed';
  birthDate?: string; // Optional YYYY-MM-DD, used for birthday/month and age
  passwordResetToDefault?: boolean;
  customPassword?: string;
}

export interface BlockedSeat {
  tripId: string; // trip.id e.g. "trip_1" or "trip_custom_*"
  travelDate: string; // format "YYYY-MM-DD" or similar
  seatId: string; // s1-s9
  customerPhone?: string;
  customerName?: string;
  pickupPoint?: string;
  dropoffPoint?: string;
  note?: string;
}

export interface LocationPoint {
  id: string;
  name: string;
  type: "pickup" | "dropoff";
  city: "Hà Nội" | "Mộc Châu";
  serviceType: "limousine" | "shared" | "both";
}

export interface DailyScheduleException {
  id: string;
  date: string; // YYYY-MM-DD
  route: string; // "Hà Nội - Mộc Châu" or "Mộc Châu - Hà Nội"
  time: string; // e.g. "07:30"
  type: 'blocked' | 'extra';
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string; // ISO string
  type: 'booking_new' | 'booking_confirmed' | 'system' | 'admin_manual';
  isRead: boolean;
  deviceId?: string;
  targetPhone?: string;
  metadata?: {
    bookingId?: string;
    customerName?: string;
    customerPhone?: string;
    seats?: string[];
    travelDate?: string;
    departureTime?: string;
    route?: string;
    totalPrice?: number;
    pickupPoint?: string;
    dropoffPoint?: string;
  };
}

export interface MocChauZoneConfig {
  centerName: string;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  freeHomestayWhitelist: string[];
}

export interface VehicleItem {
  id: string;
  plate: string;
  model: string;
  capacity: number; // Admin configurable seat capacity (not hardcoded to 9 or 11)
  seatLayout?: string;
  status: 'active' | 'maintenance' | 'off';
  isHidden?: boolean;
  note?: string;
}

export interface TripOperationConfig {
  tripKey: string; // `${travelDate}__${route}__${departureTime}`
  travelDate: string;
  departureTime: string;
  routeSelection: string;
  capacity: number; // Configurable actual capacity per trip
  vehicleId?: string;
  vehiclePlate?: string;
  driverId?: string;
  driverName?: string;
  driverPhone?: string;
  driverPublished: boolean; // Vehicle & driver info only shown to passengers when true
  tripStatus: 'open' | 'full' | 'departed' | 'cancelled';
  updatedAt?: string;
}

export interface ReservedDepositCredit {
  id: string;
  sourceBookingId: string;
  sourceTicketCode: string;
  passengerPhone: string;
  userId?: string;
  amount: number;
  remainingAmount: number;
  confirmedAt: string;
  expiresAt: string;
  status: 'active' | 'used' | 'expired';
  usedOnBookingId?: string;
  createdAt: string;
}

export interface LimousineConfig {
  weekendPriceStandard: number;
  weekendPriceVip: number;
  weekdayPriceStandard?: number;
  weekdayPriceVip?: number;
  weekdayDiscountPercentage: number;
  holidayDates?: string[];
  scheduleExceptions?: DailyScheduleException[];
  mocChauZones?: MocChauZoneConfig;
  staticQrUrl?: string;
}

export interface SharedCarConfig {
  weekendPriceStandard: number;
  weekdayPriceStandard?: number;
  weekdayDiscountPercentage: number;
  holidayDates?: string[];
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  plate: string;
  carType?: string;
  note?: string;
  status?: 'active' | 'busy' | 'off';
  isHidden?: boolean;
  defaultVehicleId?: string;
  avatar?: string;
  experienceYears?: number;
}

export interface Coupon {
  id: string;
  code: string;
  discountPercentage: number;
  isActive?: boolean;
  isPublished?: boolean;
  title?: string;
  audience?: 'all' | 'male' | 'female' | 'birthday' | 'holiday' | 'random' | 'age';
  validFrom?: string; // YYYY-MM-DD in Vietnam
  validUntil?: string;
  birthdayWindow?: 'day' | 'month';
  minAge?: number;
  maxAge?: number;
  assignedUserIds?: string[]; // Explicit one-time random selection by Admin
  usageLimit?: number; // Maximum times this coupon can be redeemed across all members
  usageCount?: number; // Times this coupon has been successfully redeemed
}

export interface ZaloGroup {
  id: string;
  name: string;
  topic: string;
  description: string;
  zaloUrl: string;
  iconEmoji: string;
  imageUrl?: string;
  memberCountNote?: string;
  order: number;
  isActive: boolean;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CommunityQuestion {
  id: string;
  authorId?: string;
  authorName: string;
  authorPhone?: string;
  authorRole?: string;
  topic: string;
  title: string;
  content: string;
  timestamp: string;
  likes: number;
  status: 'published' | 'pending' | 'reported' | 'hidden';
  reportCount?: number;
  comments: {
    id: string;
    authorName: string;
    content: string;
    timestamp: string;
  }[];
}

export type FinancialTransactionType =
  | 'deposit'
  | 'remaining_on_boarding'
  | 'extra_surcharge'
  | 'refund'
  | 'forfeit'
  | 'adjustment';

export type FinancialTransactionMethod = 'bank_transfer' | 'cash' | 'reserved_credit';

export interface FinancialTransaction {
  id: string;
  bookingId: string;
  ticketCode: string;
  tripKey: string;
  travelDate: string;
  departureTime: string;
  routeSelection: string;
  vehicleId?: string;
  vehiclePlate?: string;
  transactionCode: string;
  type: FinancialTransactionType;
  method: FinancialTransactionMethod;
  amount: number; // positive magnitude in VND
  signedAmount: number; // +cash in, -refund out, 0 for non-cash reclassification
  status: 'confirmed' | 'reversed';
  timestamp: string;
  confirmedBy: string;
  proofUrl?: string;
  notes?: string;
  adjustmentOfTransactionId?: string;
  immutable: true;
}

export type DebtGroup = 'agent' | 'sale' | 'partner' | 'affiliate' | 'customer';
export type DebtDirection = 'receivable' | 'payable';
export type DebtCategory =
  | 'qt_commission'
  | 'partner_collected_on_behalf'
  | 'partner_settlement'
  | 'customer_balance'
  | 'other';

export interface DebtPaymentEntry {
  id: string;
  amount: number;
  method: 'bank_transfer' | 'cash';
  paidAt: string;
  confirmedBy: string;
  transactionCode?: string;
  note?: string;
  proofUrl?: string;
}

export interface DebtRecord {
  id: string;
  group: DebtGroup;
  partyName: string;
  partyPhone?: string;
  direction: DebtDirection;
  category: DebtCategory;
  serviceReference?: string;
  bookingIds?: string[];
  ticketCodes?: string[];
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  isPartnerCollectedOnBehalf: boolean; // Thu hộ đối tác — NEVER counted as QT Limousine revenue
  incurredDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  status: 'pending' | 'partial' | 'settled' | 'overdue';
  payments: DebtPaymentEntry[];
  proofNotes?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAuditLogEntry {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  status: 'success' | 'warning' | 'denied';
  detail?: string;
}

export interface PushSubscriptionRecord {
  id: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  deviceLabel: string;
  userAgent?: string;
  createdAt: string;
  lastSuccessAt?: string;
  disabledReason?: string;
}

export interface AdminAlertItem {
  id: string;
  type:
    | 'booking_new'
    | 'payment_proof'
    | 'exception_ticket'
    | 'passenger_change'
    | 'trip_upcoming_24h'
    | 'coupon_expiring';
  severity: 'info' | 'warning' | 'urgent';
  title: string;
  message: string;
  timestamp: string;
  relatedId?: string;
  targetModule?: string;
  isRead?:boolean;
}

export interface BackupSnapshotMetadata {
  id: string;
  createdAt: string;
  createdBy: string;
  reason: 'daily_scheduled' | 'manual' | 'pre_restore';
  githubSynced: boolean;
  githubPath?: string;
  githubError?: string;
  counts: {
    bookings: number;
    transactions: number;
    debts: number;
    tripOps: number;
    vehicles: number;
    drivers: number;
    coupons: number;
    customerNotes: number;
    reservedCredits: number;
  };
}

