import {createTicketPng} from "../lib/manualTicketPng";
import React, { useState, useEffect, useMemo } from "react";
import { BlockedSeat, Booking, Seat, LimousineTrip, TourCombo, LimousineConfig, SharedCarConfig, Coupon, LocationPoint, Accommodation, Destination, GuideArticle, User as UserType, AppNotification, Driver, ZaloGroup, VehicleItem, TripOperationConfig } from "../types";
import { Check, X, Shield, Calendar, Clock, ArrowRight, User, Phone, Tag, Trash2, ListFilter, Search, Award, Lock, Unlock, Compass, ShieldCheck, Newspaper, MapPin, Star, Edit3, DollarSign, FileText, Banknote, Calculator, CalendarDays, ArrowUpDown, Layers, Bus, TrendingUp, Car, PhoneCall, UserCheck, MessageSquare, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { motion } from "motion/react";
import { getOfficialSchedulesForRoute } from "./LimousineBooking";
import { getSharedCarSchedules } from "./SharedCarBooking";
import { INITIAL_DRIVERS } from "../data/drivers";
import { INITIAL_VEHICLES } from "../data/config";
import { CustomerProfileNoteRecord, buildCustomerDossiers,filterCustomerDossiers,type CustomerSegment } from "../lib/customerProfiles";
import { countsAsCompletedTrip, countsTowardRealizedRevenue, getBookingStatusMeta, isConfirmedOrCompleted, isHoldingSeats, normalizeBookingStatus, normalizeCharterVehicleLabel } from "../lib/bookingStatus";
import { adminSaveCustomerNoteApi, adminSetBookingStatusApi, adminConfirmPaymentApi, adminProcessCancelApi, adminArchiveBookingsApi, adminManageCharterApi, adminUpdateBookingOperationsApi, adminAdjustConfirmedDepositApi, bootstrapSyncAdminApi, fetchAdminStateApi } from "../lib/bookingApi";
import AdminManualBookingForm from "./AdminManualBookingForm";
import TripOperationsPanel from "./operator/TripOperationsPanel";
import DailyWorkPanel from "./operator/DailyWorkPanel";
import DailyDispatchBoard from "./operator/DailyDispatchBoard";
import SmartDispatchSummary from "./operator/SmartDispatchSummary";
import VerifiedBackupPanel from "./operator/VerifiedBackupPanel";
import PrivateAccommodationStudio from "./operator/PrivateAccommodationStudio";
import TravelMapManagement from "./operator/TravelMapManagement";
import HistoryBookingEditor from "./operator/HistoryBookingEditor";
import MemberAccountActions from "./operator/MemberAccountActions";
import ManagedTravelStudio from "./operator/ManagedTravelStudio";
import MemberDirectory from "./operator/MemberDirectory";
import ComboManagement from "./operator/ComboManagement";
import PricingManagement from "./operator/PricingManagement";
import CouponManagement from "./operator/CouponManagement";
import LocationManagement from "./operator/LocationManagement";
import AccommodationComboManagement from "./operator/AccommodationComboManagement";
import DestinationManagement from "./operator/DestinationManagement";
import ArticleManagement from "./operator/ArticleManagement";
import ScheduleManagement from "./operator/ScheduleManagement";
import ReviewManagement from "./operator/ReviewManagement";
import DriverManagement from "./operator/DriverManagement";
import ZaloCommunityManagement from "./operator/ZaloCommunityManagement";
import AdminSidebar from "./operator/AdminSidebar";
import MobileAdminDrawer from "./operator/MobileAdminDrawer";
import AdminTopBar from "./operator/AdminTopBar";
import AdminQuickAccess from "./operator/AdminQuickAccess";
import EcosystemDataStudio from "./operator/EcosystemDataStudio";
import SeoCenter from "./operator/SeoCenter";
import RestaurantManagement from "./operator/RestaurantManagement";
import FlowerSeasonManagement from "./operator/FlowerSeasonManagement";
import AIAssistantManagement from "./operator/AIAssistantManagement";
import LiveWeatherManagement from "./operator/LiveWeatherManagement";
import PartnerManagement from "./operator/PartnerManagement";
import CommissionDebtManagement from "./operator/CommissionDebtManagement";
import GrowthAnalytics from "./operator/GrowthAnalytics";
import SecurityConfigManagement from "./operator/SecurityConfigManagement";
import TaxiFleetManagement from "./operator/TaxiFleetManagement";
import MotorbikeManagement from "./operator/MotorbikeManagement";
import ServiceInquiryManagement from "./operator/ServiceInquiryManagement";
import PrivateCharterQuotesManagement from "./operator/PrivateCharterQuotesManagement";
import { ServiceInquiry, subscribeServiceInquiries } from "../lib/serviceRequests";
import SiteContentStudio from "./operator/SiteContentStudio";
import TrustManagement from "./operator/TrustManagement";
import FinanceReconciliationManagement from "./operator/FinanceReconciliationManagement";
import type { AdminAuditLogEntry, DebtRecord } from "../types";

// Preset driver fleet for fast selection and autocomplete
export const DEFAULT_DRIVERS = INITIAL_DRIVERS;

// Helper functions for Date Formatting (ngày/tháng/năm: DD/MM/YYYY) and ISO conversion for accurate sorting
export const normalizeToISODate = (dateStr?: string): string => {
  if (!dateStr) return "9999-99-99";
  const trimmed = String(dateStr).trim();
  // YYYY-MM-DD or YYYY-M-D
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(trimmed)) {
    const parts = trimmed.split("T")[0].split(/[-/]/);
    const y = parts[0];
    const m = parts[1].padStart(2, "0");
    const d = parts[2].padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  // DD/MM/YYYY or D/M/YYYY
  if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}/.test(trimmed)) {
    const parts = trimmed.split(/[-/]/);
    const d = parts[0].padStart(2, "0");
    const m = parts[1].padStart(2, "0");
    const y = parts[2];
    return `${y}-${m}-${d}`;
  }
  return trimmed;
};

export const formatDisplayDate = (dateStr?: string): string => {
  if (!dateStr) return "-";
  const iso = normalizeToISODate(dateStr);
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
  }
  return dateStr;
};

export const getDayOfWeekVN = (dateStr?: string): string => {
  if (!dateStr) return "";
  const iso = normalizeToISODate(dateStr);
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return "";
  const dayNames = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  return dayNames[d.getDay()];
};

export interface TripGroupData {
  tripKey: string;
  departureTime: string;
  routeSelection: string;
  serviceType: string;
  bookings: Booking[];
  totalSeats: number;
  allSeatNumbers: string[];
  totalRevenue: number;
  totalDeposit: number;
  totalRemaining: number;
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  assignedVehiclePlate?: string;
}

export interface DateGroupData {
  dateISO: string;
  dateDisplay: string;
  dayOfWeek: string;
  bookingsCount: number;
  totalSeatsCount: number;
  totalRevenue: number;
  totalDeposit: number;
  totalRemaining: number;
  trips: TripGroupData[];
}

interface OperatorPanelProps {
  users: UserType[];
  bookings: Booking[];
  onUpdateBookingStatus: (bookingId: string, status: "pending" | "success" | "completed" | "cancelled") => void;
  onDeleteBooking: (bookingId: string) => void;
  onBulkDeleteBookings: (bookingIds: string[]) => void;
  blockedSeats: BlockedSeat[];
  onToggleBlockedSeat: (seatId: string, travelDate: string, tripId: string, customerPhone?: string) => void;
  onRemoveBlockedSeat: (seat: BlockedSeat) => void;
  combos: TourCombo[];
  onUpdateCombos: (updated: TourCombo[]) => void;
  limousineConfig: LimousineConfig;
  onUpdateLimousineConfig: (updated: LimousineConfig) => void;
  sharedCarConfig: SharedCarConfig;
  onUpdateSharedCarConfig: (updated: SharedCarConfig) => void;
  onSavePricing: (limousine: LimousineConfig, shared: SharedCarConfig) => Promise<void>;
  coupons: Coupon[];
  onUpdateCoupons: (updated: Coupon[]) => void;
  locations: LocationPoint[];
  onUpdateLocations: (updated: LocationPoint[]) => void;
  accommodations: Accommodation[];
  onUpdateAccommodations: (updated: Accommodation[]) => void;
  destinations: Destination[];
  onUpdateDestinations: (updated: Destination[]) => void;
  articles: GuideArticle[];
  onUpdateArticles: (updated: GuideArticle[]) => void;
  notifications: AppNotification[];
  onUpdateNotifications: (updated: AppNotification[]) => void;
  onSendNotification: (title: string, message: string) => void;
  drivers?: Driver[];
  onUpdateDrivers?: (updated: Driver[]) => void;
  zaloGroups?: ZaloGroup[];
  onUpdateZaloGroups?: (updated: ZaloGroup[]) => void;
  vehicles?: VehicleItem[];
  tripOps?: Record<string, TripOperationConfig>;
  customerNotes?: Record<string, CustomerProfileNoteRecord>;
  debts?: DebtRecord[];
  auditLogs?: AdminAuditLogEntry[];
  requestedModuleId?: string | null;
  requestedTarget?:{moduleId:string;relatedId?:string;kind?:string;nonce:number}|null;
  onAdminSignOut?: () => Promise<void> | void;
  onRefreshServerState?: () => Promise<void> | void;
}

const INITIAL_SEATS_TEMPLATE: Seat[] = [
  { id: "s1", number: "A1", type: "front", price: 300000, isBooked: false },
  { id: "s2", number: "A2", type: "front", price: 300000, isBooked: false },
  { id: "s3", number: "A3", type: "vip_massage", price: 330000, isBooked: false },
  { id: "s4", number: "A4", type: "vip_massage", price: 330000, isBooked: false },
  { id: "s5", number: "A5", type: "vip_massage", price: 330000, isBooked: false },
  { id: "s6", number: "A6", type: "vip_massage", price: 330000, isBooked: false },
  { id: "s7", number: "A7", type: "standard", price: 300000, isBooked: false },
  { id: "s8", number: "A8", type: "standard", price: 300000, isBooked: false },
  { id: "s9", number: "A9", type: "standard", price: 300000, isBooked: false },
];

const INITIAL_SEATS_SHARED: Seat[] = [
  { id: "s1", number: "A1", type: "front", price: 350000, isBooked: false },
  { id: "s2", number: "B1", type: "vip_massage", price: 350000, isBooked: false },
  { id: "s3", number: "B2", type: "vip_massage", price: 350000, isBooked: false },
  { id: "s4", number: "B3", type: "vip_massage", price: 350000, isBooked: false },
  { id: "s5", number: "C1", type: "standard", price: 350000, isBooked: false },
  { id: "s6", number: "C2", type: "standard", price: 350000, isBooked: false },
];

export default function OperatorPanel({
  users,
  bookings,
  onUpdateBookingStatus,
  onDeleteBooking,
  onBulkDeleteBookings,
  blockedSeats,
  onToggleBlockedSeat,
  onRemoveBlockedSeat,
  combos,
  onUpdateCombos,
  limousineConfig,
  onUpdateLimousineConfig,
  sharedCarConfig,
  onUpdateSharedCarConfig,
  onSavePricing,
  coupons,
  onUpdateCoupons,
  locations,
  onUpdateLocations,
  accommodations,
  onUpdateAccommodations,
  destinations,
  onUpdateDestinations,
  articles,
  onUpdateArticles,
  drivers = INITIAL_DRIVERS,
  onUpdateDrivers = () => {},
  zaloGroups = [],
  onUpdateZaloGroups = () => {},
  vehicles = INITIAL_VEHICLES,
  tripOps = {},
  customerNotes = {},
  debts = [],
  auditLogs = [],
  requestedModuleId = null,
  requestedTarget=null,
  onAdminSignOut,
  onRefreshServerState = () => {}
}: OperatorPanelProps) {
  // Navigation tabs & 17 Modules inside Operator 2.0
  const [activeModuleId, setActiveModuleId] = useState<string>("limousine_bookings");
  useEffect(() => {
    if (requestedModuleId) {
      setActiveModuleId(requestedModuleId);
    }
  }, [requestedModuleId]);
  const [bookingsSubView, setBookingsSubView] = useState<"daily" | "operations" | "legacy_list">("daily");
  const [paymentRequestBookingId, setPaymentRequestBookingId] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerSegment,setCustomerSegment]=useState<CustomerSegment>("all");
  const [customerLimit,setCustomerLimit]=useState(30);
  const [showConflictsOnly, setShowConflictsOnly] = useState(false);
  const [expandedCustomerPhone, setExpandedCustomerPhone] = useState<string | null>(null);
  const [customerNoteDrafts, setCustomerNoteDrafts] = useState<Record<string, string>>({});
  const [savingCustomerNotePhone, setSavingCustomerNotePhone] = useState<string | null>(null);
  const [customerDossierNotice, setCustomerDossierNotice] = useState("");
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const workspaceRef = React.useRef<HTMLDivElement>(null);
  const [serviceInquiries, setServiceInquiries] = useState<ServiceInquiry[]>([]);
  const [serviceInquiriesError, setServiceInquiriesError] = useState("");
  const [incomingServiceInquiry, setIncomingServiceInquiry] = useState<ServiceInquiry | null>(null);
  const knownServiceInquiryIds = React.useRef<Set<string> | null>(null);

  // One live Firestore subscription feeds all service dashboards and their badges.
  // A browser-only draft must never be counted as a submitted order.
  useEffect(() => subscribeServiceInquiries(
    (orders) => {
      setServiceInquiries(orders);
      setServiceInquiriesError("");
      const known = knownServiceInquiryIds.current;
      if (known !== null) {
        const newest = orders.find(item =>
          item.status === "pending" && !known.has(item.id) &&
          Date.parse(item.createdAt) > Date.now() - 10 * 60 * 1000
        );
        if (newest) {
          setIncomingServiceInquiry(newest);
          if (typeof window !== "undefined" && "Notification" in window &&
              window.Notification.permission === "granted" && document.hidden) {
            try {
              new window.Notification("Có yêu cầu dịch vụ mới", {
                body: `${newest.kind === "taxi" ? "Taxi" : "Thuê xe máy"} • ${newest.customerName}`,
                icon: "/brand-xedimocchau-icon-192.png"
              });
            } catch { /* Browser notifications may be blocked; in-app alert remains. */ }
          }
        }
      }
      knownServiceInquiryIds.current = new Set(orders.map(item => item.id));
    },
    error => setServiceInquiriesError("Không thể đồng bộ yêu cầu dịch vụ: " + error.message)
  ), []);
  const pendingServiceInquiries = serviceInquiries.filter(item => item.status === "pending");
  const pendingServiceInquiriesCount = pendingServiceInquiries.length;
  // The visible workspace is DERIVED from the selected sidebar module.
  // Keeping an independent panelTab previously rendered stale modules
  // (e.g. seat charts underneath the restaurant editor).
  const modulePanels = {
    overview:"overview",
    limousine_bookings:"bookings",
    limousine_seatlock:"seatLock",
    limousine_customers:"customers",
    limousine_schedules:"schedules",
    limousine_pricing:"pricing",
    limousine_drivers:"drivers",
    limousine_locations:"locations",
    limousine_coupons:"coupons",
    accommodations_combos:"travelServices",
    destinations:"content",
    articles_guide:"content",
    customer_reviews:"reviews",
    community_zalo:"zaloCommunity"
  } as const;
  const panelTab = modulePanels[activeModuleId as keyof typeof modulePanels] ?? null;
  const [activeContentTab, setActiveContentTab] = useState<"destinations" | "articles" | "explore">("explore");
  const [userToDelete, setUserToDelete] = useState<any>(null);

  const handleSelectModule = (modId: string) => {
    setActiveModuleId(modId);setFocusedService("");setFocusedCharter("");
    if (modId === "destinations") setActiveContentTab("explore");
    if (modId === "articles_guide") setActiveContentTab("articles");
    // Each selection begins at the heading of its own workspace.
    workspaceRef.current?.scrollTo({top:0,behavior:"auto"});
  };

  // Selection states for bulk actions
  const [selectedBookingIds, setSelectedBookingIds] = useState<string[]>([]);
  // Dual-state verification for deletions to avoid window.confirm
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);

  // Booking filtering states
  const [searchTerm, setSearchTerm] = useState("");
  const [globalTicketQuery,setGlobalTicketQuery]=useState("");
  const [focusedTrip,setFocusedTrip]=useState<{date:string;time:string;route:string;type?:string}|null>(null);
  const [pendingOnly,setPendingOnly]=useState(false);
  const [focusNotice,setFocusNotice]=useState("");
  const [focusedService,setFocusedService]=useState("");
  const [focusedCharter,setFocusedCharter]=useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "awaiting_payment" | "pending_admin_confirmation" | "payment_invalid" | "confirmed" | "completed" | "no_show" | "cancelled">("all");
  const [typeFilter, setTypeFilter] = useState<"all" | "limousine" | "shared_car" | "private_charter" | "combo">("all");
  const [dateFilter, setDateFilter] = useState("");
  const [ticketScope, setTicketScope] = useState<"upcoming" | "history" | "all" | "trash">("upcoming");
  const [archiveBusy,setArchiveBusy]=useState(false);
  const [historyEdit,setHistoryEdit]=useState<Booking|null>(null);
  const [archiveMessage,setArchiveMessage]=useState("");
  const [archiveOverrides,setArchiveOverrides]=useState<Record<string,string|null>>({});
  const [clockNow, setClockNow] = useState(Date.now());
  useEffect(() => { const timer = window.setInterval(() => setClockNow(Date.now()), 30000); return () => window.clearInterval(timer); }, []);
  const [viewMode, setViewMode] = useState<"grouped" | "table">("grouped");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Seat Locking custom states
  const [lockService, setLockService] = useState<"limousine" | "shared_car">("limousine");
  const [lockFrom, setLockFrom] = useState("Hà Nội");
  const [lockTo, setLockTo] = useState("Mộc Châu");
  const [lockDate, setLockDate] = useState(() => new Date().toISOString().substring(0, 10));
  
  const activeDepartureHours = lockService === "limousine"
    ? getOfficialSchedulesForRoute(lockFrom, lockTo, lockDate, limousineConfig)
    : getSharedCarSchedules();
  const [lockTime, setLockTime] = useState("06:00");
  const [lockPhone, setLockPhone] = useState("");

  // Seat editing/details state
  const [selectedSeatForEdit, setSelectedSeatForEdit] = useState<{
    seat: Seat;
    isVip: boolean;
  } | null>(null);

  const [seatPassengerName, setSeatPassengerName] = useState("");
  const [seatPassengerPhone, setSeatPassengerPhone] = useState("");
  const [seatPickupPoint, setSeatPickupPoint] = useState("");
  const [seatDropoffPoint, setSeatDropoffPoint] = useState("");
  const [seatNotes, setSeatNotes] = useState("");
  const [isUpdatingSeat, setIsUpdatingSeat] = useState(false);

  // Deposit, Driver & Operator Notes Editing States
  const [editingDepositBooking, setEditingDepositBooking] = useState<Booking | null>(null);
  const [editDepositAmount, setEditDepositAmount] = useState<number>(0);
  const [editTransactionCode, setEditTransactionCode] = useState("");
  const [editManualVerified,setEditManualVerified]=useState(false);
  const [editOperatorNotes, setEditOperatorNotes] = useState<string>("");
  const [editDepositAdjustmentReason, setEditDepositAdjustmentReason] = useState<string>("");
  const [editDriverName, setEditDriverName] = useState<string>("");
  const [editDriverPhone, setEditDriverPhone] = useState<string>("");
  const [editVehiclePlate, setEditVehiclePlate] = useState<string>("");
  const [applyDriverToEntireTrip, setApplyDriverToEntireTrip] = useState<boolean>(false);
  const [isSavingDepositNotes, setIsSavingDepositNotes] = useState(false);

  // Trip-level batch driver assignment
  const [assigningTripGroup, setAssigningTripGroup] = useState<TripGroupData | null>(null);
  const [tripDriverName, setTripDriverName] = useState<string>("");
  const [tripDriverPhone, setTripDriverPhone] = useState<string>("");
  const [tripVehiclePlate, setTripVehiclePlate] = useState<string>("");
  const [isSavingTripDriver, setIsSavingTripDriver] = useState<boolean>(false);

  // Legacy Firebase bookings are copied into the encrypted server store before an admin mutation.
  const ensureServerBookings = async (items: Booking[]): Promise<Booking[]> => {
    if (!items.length) return [];
    let state = await fetchAdminStateApi();
    const known = new Set((state.bookings || []).map((item) => item.id));
    const missing = items.filter((item) => item?.id && !known.has(item.id));
    if (missing.length) state = await bootstrapSyncAdminApi({ bookings: missing });
    const serverById = new Map((state.bookings || []).map((item) => [item.id, item]));
    return items.map((item) => serverById.get(item.id) || item);
  };

  const handleOpenDepositModal = (bk: Booking) => {
    if(bk.type==="private_charter"&&!bk.ticketCode){setFocusedCharter(bk.id);setActiveModuleId("charter_quotes");return;}
    setEditingDepositBooking(bk);
    setEditDepositAmount(bk.depositAmount || bk.actualAmountReceived || bk.requiredDepositAmount || Math.round((bk.totalPrice||0)*0.5));
    setEditTransactionCode(bk.transactionCode||"");setEditManualVerified(false);
    setEditDepositAdjustmentReason("");
    setEditOperatorNotes(bk.operatorNotes || "");
    setEditDriverName(bk.driverName || "");
    setEditDriverPhone(bk.driverPhone || "");
    setEditVehiclePlate(bk.vehiclePlate || "");
    setApplyDriverToEntireTrip(false);
  };

  const handleSaveDepositAndNotes = async () => {
    if (!editingDepositBooking) return;
    setIsSavingDepositNotes(true);
    try {
      const amount = Math.max(0, Math.round(Number(editDepositAmount) || 0));

      if (editingDepositBooking.ticketCode) {
        const [serverBooking] = await ensureServerBookings([editingDepositBooking]);
        const currentAmount = Math.max(0, Math.round(Number(serverBooking.depositAmount || serverBooking.actualAmountReceived || 0)));
        const status = normalizeBookingStatus(serverBooking.status, serverBooking.paymentReported);
        const settled = status === "confirmed" || status === "completed";

        if (settled) {
          // Preserve the original deposit transaction and record any correction as an immutable
          // signed adjustment. The booking balance shown to the customer follows this new amount.
          if (amount !== currentAmount) {
            if (!editDepositAdjustmentReason.trim()) {
              throw new Error("Vui lòng nhập lý do điều chỉnh tiền cọc.");
            }
            await adminAdjustConfirmedDepositApi({
              bookingId: editingDepositBooking.id,
              depositAmount: amount,
              notes: editDepositAdjustmentReason.trim(),
            });
          }
          if (editOperatorNotes.trim() !== String(serverBooking.operatorNotes || "").trim()) {
            await adminUpdateBookingOperationsApi({
              bookingId: editingDepositBooking.id,
              operatorNotes: editOperatorNotes.trim(),
            });
          }
        } else if (!editTransactionCode.trim() && !editManualVerified) {
          if (amount !== currentAmount) {
            throw new Error("Muốn ghi nhận tiền cọc cho vé đã phát hành, hãy nhập mã giao dịch hoặc tích xác nhận đã đối chiếu tiền thực nhận.");
          }
          await adminUpdateBookingOperationsApi({
            bookingId: editingDepositBooking.id,
            operatorNotes: editOperatorNotes.trim(),
          });
        } else {
          if (amount <= 0) throw new Error("Số tiền thực nhận phải lớn hơn 0.");
          await adminConfirmPaymentApi({
            bookingIds: [editingDepositBooking.id],
            transactionCode: editTransactionCode.trim(),
            manualVerified: editManualVerified,
            actualAmountReceived: amount,
            operatorNotes: editOperatorNotes.trim(),
          });
        }

        await onRefreshServerState();
        setEditingDepositBooking(null);
        return;
      }

      const sameTripBookings = applyDriverToEntireTrip
        ? bookings.filter((b) =>
            b.travelDate === editingDepositBooking.travelDate &&
            b.departureTime === editingDepositBooking.departureTime &&
            b.type === editingDepositBooking.type &&
            (b.routeSelection || "Hà Nội ➔ Mộc Châu") === (editingDepositBooking.routeSelection || "Hà Nội ➔ Mộc Châu")
          )
        : [editingDepositBooking];
      if (!sameTripBookings.some((b) => b.id === editingDepositBooking.id)) {
        sameTripBookings.unshift(editingDepositBooking);
      }
      await ensureServerBookings(sameTripBookings);
      await adminUpdateBookingOperationsApi({
        bookingId: editingDepositBooking.id,
        depositAmount: amount,
        operatorNotes: editOperatorNotes.trim(),
        driverName: editDriverName.trim(),
        driverPhone: editDriverPhone.trim(),
        vehiclePlate: editVehiclePlate.trim(),
        applyDriverToEntireTrip,
      });
      await onRefreshServerState();
      setEditingDepositBooking(null);
    } catch (err) {
      console.error("Error saving deposit, driver and notes:", err);
      alert((err as Error)?.message || "Không lưu được thông tin cọc, lái xe và ghi chú. Vui lòng thử lại.");
    } finally {
      setIsSavingDepositNotes(false);
    }
  };

  const handleOpenAssignTripDriver = (trip: TripGroupData) => {
    setAssigningTripGroup(trip);
    setTripDriverName(trip.assignedDriverName || "");
    setTripDriverPhone(trip.assignedDriverPhone || "");
    setTripVehiclePlate(trip.assignedVehiclePlate || "");
  };

  const handleSaveTripDriver = async () => {
    if (!assigningTripGroup || assigningTripGroup.bookings.length === 0) return;
    setIsSavingTripDriver(true);
    try {
      const firstBooking = assigningTripGroup.bookings[0];
      await ensureServerBookings(assigningTripGroup.bookings);
      await adminUpdateBookingOperationsApi({
        bookingId: firstBooking.id,
        driverName: tripDriverName.trim(),
        driverPhone: tripDriverPhone.trim(),
        vehiclePlate: tripVehiclePlate.trim(),
        applyDriverToEntireTrip: true,
      });
      await onRefreshServerState();
      setAssigningTripGroup(null);
    } catch (err) {
      console.error("Error saving trip driver:", err);
      alert((err as Error)?.message || "Không lưu được phân công lái xe cho chuyến. Vui lòng thử lại.");
    } finally {
      setIsSavingTripDriver(false);
    }
  };

  // Dynamic feedback update on hour change mapping safety
  useEffect(() => {
    const hours = lockService === "limousine"
      ? getOfficialSchedulesForRoute(lockFrom, lockTo, lockDate, limousineConfig)
      : getSharedCarSchedules();
    if (!hours.includes(lockTime)) {
      setLockTime(hours[0] || "06:00");
    }
  }, [lockFrom, lockTo, lockService, lockDate, limousineConfig]);

  // Statistics calculation helpers
  const today = new Date(Date.now()+7*3600000).toISOString().substring(0,10);
  
  const todayBookings = bookings.filter(b => normalizeToISODate(b.travelDate)===today && !["cancelled","completed","no_show"].includes(normalizeBookingStatus(b.status,b.paymentReported)));
  const confirmedTodayCount = todayBookings.length;
  const todayLimousine = todayBookings.filter(b => b.type === "limousine" || b.type === "shared_car");
  const todayCombos = todayBookings.filter(b => b.type === "combo");

  // Group limousine by trip for reminder
  const tripGroups: Record<string,{count:number;time:string;route:string;type:string;orders:number;confirmed:number}> = {};
  todayLimousine.forEach(b => {
    const key = `${b.type}_${b.routeSelection}_${b.departureTime}`;
    if (!tripGroups[key]) {
      tripGroups[key] = {count:0,time:b.departureTime||"",route:b.routeSelection||"",type:b.type,orders:0,confirmed:0};
    }
    tripGroups[key].count += Number(b.seatCount||b.seatNumbers?.length||1);tripGroups[key].orders++;if(normalizeBookingStatus(b.status,b.paymentReported)==="confirmed")tripGroups[key].confirmed+=Number(b.seatCount||b.seatNumbers?.length||1);
  });

  const totalRevenue = bookings
    .filter((b) => countsTowardRealizedRevenue(b.status))
    .reduce((val, b) => val + b.totalPrice, 0);

  const pendingBookingsCount = bookings.filter((b) => {
    const c = normalizeBookingStatus(b.status, b.paymentReported);
    return c === "awaiting_payment" || c === "pending_admin_confirmation" || c === "payment_invalid";
  }).length;
  const activeBookedSeatsCount = bookings
    .filter((b) => isConfirmedOrCompleted(b.status))
    .reduce((sum, b) => sum + (b.seatCount || b.seatNumbers?.length || 1), 0);

  // Directional Booking count metrics (Professional Bento statistics)
  const hnMcCount = bookings.filter(b => b.type === "limousine" && (b.routeSelection || "").includes("Hà Nội") && isConfirmedOrCompleted(b.status)).length;
  const mcHnCount = bookings.filter(b => b.type === "limousine" && (b.routeSelection || "").includes("Mộc Châu") && isConfirmedOrCompleted(b.status)).length;
  const comboCount = bookings.filter(b => b.type === "combo" && isConfirmedOrCompleted(b.status)).length;

  const resolveDynamicTripCapacity = (date: string, route: string, time: string): number => {
    const canonRoute = route.replace(" - ", " ➔ ");
    const op = tripOps[`${date}__${canonRoute}__${time}`] || tripOps[`${date}__${route}__${time}`];
    if (op?.capacity && op.capacity > 0) return op.capacity;
    if (op?.vehicleId) {
      const v = vehicles.find((item) => item.id === op.vehicleId);
      if (v?.capacity) return v.capacity;
    }
    return 11;
  };

  const customerDossiers = useMemo(
    () => buildCustomerDossiers({ bookings, users, profileNotes: customerNotes }),
    [bookings, users, customerNotes]
  );
  const filteredCustomers=useMemo(()=>filterCustomerDossiers(customerDossiers,customerSearch,customerSegment,showConflictsOnly),[customerDossiers,customerSearch,customerSegment,showConflictsOnly]);
  useEffect(()=>setCustomerLimit(30),[customerSearch,customerSegment,showConflictsOnly]);

  // Keep history intact; the daily operating list contains only actionable upcoming tickets.
  const isQuoteRequest=(bk:Booking)=>bk.type==="private_charter"&&!bk.ticketCode;
  const isUpcomingTicket = (bk: Booking) => {
    if(isQuoteRequest(bk))return false;
    const status = normalizeBookingStatus(bk.status, bk.paymentReported);
    if (["completed", "no_show", "cancelled"].includes(status)) return false;
    const date = normalizeToISODate(bk.travelDate);
    const time = /^\d{1,2}:\d{2}$/.test(bk.departureTime || "") ? (bk.departureTime || "").padStart(5, "0") : "23:59";
    const route = String(bk.routeSelection || "").startsWith("Mộc Châu") || bk.routeSelection === "MC_HN" ? "Mộc Châu ➔ Hà Nội" : "Hà Nội ➔ Mộc Châu";
    const trip = tripOps[`${date}__${route}__${time}`];
    if (bk.type === "limousine" && ["departed", "completed", "cancelled"].includes(String(trip?.tripStatus))) return false;
    const departure = Date.parse(date + "T" + time + ":00+07:00");
    // Old confirmed or unresolved tickets stay in History, never in the active departure list.
    return Number.isFinite(departure) && departure > clockNow;
  };
  const closedTicket=(b:Booking)=>["completed","no_show","cancelled"].includes(normalizeBookingStatus(b.status,b.paymentReported));
  const archivedTicket=(b:Booking)=>Boolean(Object.prototype.hasOwnProperty.call(archiveOverrides,b.id)?archiveOverrides[b.id]:b.adminArchivedAt);
  const unpaidTicket=(b:Booking)=>["awaiting_payment","payment_invalid"].includes(normalizeBookingStatus(b.status,b.paymentReported))&&!b.paymentReported&&Number(b.depositAmount||0)===0&&Number(b.actualAmountReceived||0)===0;
  const archiveEligible=(b:Booking)=>ticketScope==="trash"?archivedTicket(b):(closedTicket(b)||unpaidTicket(b))&&!archivedTicket(b);
  useEffect(()=>{setSelectedBookingIds([]);setBulkDeleteConfirm(false);setDeleteConfirmId(null)},[ticketScope,searchTerm,statusFilter,typeFilter,dateFilter]);
  useEffect(()=>{setArchiveOverrides(prev=>{const next={...prev};let changed=false;for(const b of bookings){if(Object.prototype.hasOwnProperty.call(next,b.id)&&(next[b.id]??null)===(b.adminArchivedAt??null)){delete next[b.id];changed=true;}}return changed?next:prev;})},[bookings]);
  const scopedBookings = bookings.filter(bk => !isQuoteRequest(bk)&&(pendingOnly||focusedTrip ? !archivedTicket(bk) : ticketScope === "trash" ? archivedTicket(bk) : !archivedTicket(bk)&&(ticketScope === "all" || (ticketScope === "upcoming" ? isUpcomingTicket(bk) : !isUpcomingTicket(bk)))));
  const openBooking=(id:string)=>{const b=bookings.find(x=>x.id===id||x.ticketCode===id||x.charterRequestCode===id);if(b&&isQuoteRequest(b)){setFocusedCharter(b.id);setActiveModuleId("charter_quotes");return;}setActiveModuleId("limousine_bookings");setBookingsSubView("legacy_list");setSearchTerm(b?.ticketCode||id);setTypeFilter("all");setStatusFilter("all");setDateFilter("");setPendingOnly(false);setFocusedTrip(null);setTicketScope(b&&archivedTicket(b)?"trash":b&&!isUpcomingTicket(b)?"history":"upcoming");setFocusNotice(b?"Đang mở vé "+(b.ticketCode||b.id):"Chưa tìm thấy vé "+id+". Bấm đồng bộ để kiểm tra.");};
  const routeKey=(v:string)=>v==="MC_HN"||String(v).startsWith("Mộc Châu")?"MC_HN":"HN_MC";
  const openTrip=(date:string,time:string,route:string,type?:string)=>{setActiveModuleId("limousine_bookings");setBookingsSubView("legacy_list");setSearchTerm("");setStatusFilter("all");setTypeFilter("all");setDateFilter(date);setPendingOnly(false);setFocusedTrip({date,time,route,type});setFocusNotice("Chi tiết chuyến "+route+" · "+time+" · "+date);};
  const openPending=(status?:"pending_admin_confirmation"|"payment_invalid")=>{setActiveModuleId("limousine_bookings");setBookingsSubView("legacy_list");setSearchTerm("");setTypeFilter("all");setDateFilter("");setStatusFilter(status||"all");setFocusedTrip(null);setPendingOnly(true);setFocusNotice("Đơn cần xử lý (bao gồm cả vé đã quá giờ chưa đối chiếu)");};
  const openWork=(id:string)=>{if(id.startsWith("service_")){setFocusedService(id.slice(8));setActiveModuleId("service_orders");return;}if(id.startsWith("quote_")){setFocusedCharter(id.slice(6));setActiveModuleId("charter_quotes");setFocusNotice("");return;}if(/^(proof_|change_)/.test(id)){openBooking(id.replace(/^(proof_|change_)/,""));return;}if(/^(manifest_|dispatch_|publish_)/.test(id)){const [type,date,route,time]=id.replace(/^(manifest_|dispatch_|publish_)/,"").split("__");if(date&&route&&time){openTrip(date,time,route,type);if(type==="limousine"&&/^(dispatch_|publish_)/.test(id))setBookingsSubView("operations");}}};
  useEffect(()=>{if(!requestedTarget)return;const {moduleId,relatedId,kind}=requestedTarget;if(moduleId==="limousine_bookings"&&relatedId){if(kind==="trip_upcoming_24h"){const [date,route,time]=relatedId.split("__");if(date&&route&&time)openTrip(date,time,route);}else openBooking(relatedId);}else{if(moduleId==="service_orders")setFocusedService(relatedId||"");if(moduleId==="charter_quotes")setFocusedCharter(relatedId||"");setActiveModuleId(moduleId);}},[requestedTarget]);
  const resetFocus=()=>{setFocusedTrip(null);setPendingOnly(false);setFocusNotice("");setSearchTerm("");setDateFilter("");setTypeFilter("all");setStatusFilter("all");};
  // Filtered booking lists
  const filteredBookings = scopedBookings.filter((bk) => {
    const sTerm = searchTerm.trim().toLowerCase();
    const matchesSearch =
      (bk.passengerName || "").toLowerCase().includes(sTerm) ||
      (bk.passengerPhone || "").includes(sTerm) ||
      (bk.seatNumbers && bk.seatNumbers.join(", ").toLowerCase().includes(sTerm)) ||
      ((bk.ticketCode || "").toLowerCase().replace(/\s/g,"").includes(sTerm.replace(/^#/,"").replace(/\s/g,""))) ||
      ((bk.id || "").toLowerCase().includes(sTerm)) ||
      ((bk.driverName || "").toLowerCase().includes(sTerm)) ||
      ((bk.driverPhone || "").includes(sTerm)) ||
      ((bk.vehiclePlate || "").toLowerCase().includes(sTerm)) ||
      ((bk.operatorNotes || "").toLowerCase().includes(sTerm));

    const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
    const matchesStatus = statusFilter === "all" || canonical === statusFilter;
    const matchesType = typeFilter === "all" || bk.type === typeFilter;
    const matchesDate = !dateFilter || normalizeToISODate(bk.travelDate) === dateFilter;

    const matchesTrip=!focusedTrip||(normalizeToISODate(bk.travelDate)===focusedTrip.date&&String(bk.departureTime||"").padStart(5,"0")===String(focusedTrip.time||"").padStart(5,"0")&&routeKey(bk.routeSelection||"")===routeKey(focusedTrip.route)&&(!focusedTrip.type||bk.type===focusedTrip.type));
    const matchesPending=!pendingOnly||["awaiting_payment","pending_admin_confirmation","payment_invalid"].includes(canonical);
    return matchesSearch && matchesStatus && matchesType && matchesDate && matchesTrip && matchesPending;
  });

  // 1. Sort bookings strictly by Travel Date (Ngày khởi hành) then by Trip (Giờ chạy + Tuyến đường)
  const sortedBookings = [...filteredBookings].sort((a, b) => {
    const dateA = normalizeToISODate(a.travelDate);
    const dateB = normalizeToISODate(b.travelDate);
    
    if (dateA !== dateB) {
      return sortOrder === "asc" ? dateA.localeCompare(dateB) : dateB.localeCompare(dateA);
    }
    
    // Same date -> Sort by departure time (06:00, 07:00, 13:00, 14:00, 16:00...)
    const timeA = (a.departureTime || "00:00").padStart(5, "0");
    const timeB = (b.departureTime || "00:00").padStart(5, "0");
    if (timeA !== timeB) {
      return timeA.localeCompare(timeB);
    }
    
    // Same time -> Sort by route
    const routeA = a.routeSelection || "";
    const routeB = b.routeSelection || "";
    if (routeA !== routeB) {
      return routeA.localeCompare(routeB);
    }

    return (b.id || "").localeCompare(a.id || "");
  });

  // 2. Group into DateGroups -> TripGroups for crystal-clear visual hierarchy
  const groupedByDateAndTrip: DateGroupData[] = [];

  sortedBookings.forEach((bk) => {
    const dateISO = normalizeToISODate(bk.travelDate);
    let dateGroup = groupedByDateAndTrip.find((g) => g.dateISO === dateISO);

    if (!dateGroup) {
      dateGroup = {
        dateISO,
        dateDisplay: formatDisplayDate(bk.travelDate),
        dayOfWeek: getDayOfWeekVN(bk.travelDate),
        bookingsCount: 0,
        totalSeatsCount: 0,
        totalRevenue: 0,
        totalDeposit: 0,
        totalRemaining: 0,
        trips: [],
      };
      groupedByDateAndTrip.push(dateGroup);
    }

    // Calculate Date Group aggregates
    const seatsInBooking = bk.seatCount || bk.seatNumbers?.length || 1;
    const deposit = Number(bk.depositAmount ?? bk.actualAmountReceived ?? 0);
    const remaining = Math.max(0, bk.totalPrice - deposit);

    dateGroup.bookingsCount += 1;
    dateGroup.totalSeatsCount += seatsInBooking;
    dateGroup.totalRevenue += bk.totalPrice;
    dateGroup.totalDeposit += deposit;
    dateGroup.totalRemaining += remaining;

    // Find or create trip in dateGroup
    const tripTime = bk.departureTime || "Chưa định giờ";
    const tripRoute = bk.routeSelection || (bk.type === "combo" ? bk.accommodationName : "Theo yêu cầu") || "Mộc Châu ➔ Hà Nội";
    const tripKey = `${tripTime}___${tripRoute}___${bk.type}`;

    let tripGroup = dateGroup.trips.find((t) => t.tripKey === tripKey);
    if (!tripGroup) {
      tripGroup = {
        tripKey,
        departureTime: tripTime,
        routeSelection: tripRoute,
        serviceType: bk.type,
        bookings: [],
        totalSeats: 0,
        allSeatNumbers: [],
        totalRevenue: 0,
        totalDeposit: 0,
        totalRemaining: 0,
        assignedDriverName: bk.driverName,
        assignedDriverPhone: bk.driverPhone,
        assignedVehiclePlate: bk.vehiclePlate,
      };
      dateGroup.trips.push(tripGroup);
    }

    tripGroup.bookings.push(bk);
    tripGroup.totalSeats += seatsInBooking;
    if (bk.seatNumbers && bk.seatNumbers.length > 0) {
      tripGroup.allSeatNumbers.push(...bk.seatNumbers);
    }
    tripGroup.totalRevenue += bk.totalPrice;
    tripGroup.totalDeposit += deposit;
    tripGroup.totalRemaining += remaining;

    // If tripGroup didn't have driver assigned yet, take from booking if present
    if (!tripGroup.assignedDriverName && bk.driverName) {
      tripGroup.assignedDriverName = bk.driverName;
      tripGroup.assignedDriverPhone = bk.driverPhone;
      tripGroup.assignedVehiclePlate = bk.vehiclePlate;
    }
  });

  // Handle professional dispatch sheet export (UTF-8 Excel CSV Compatible)
  const handleExportCSV = () => {
    const activeBookings = sortedBookings.filter((b) => {
      const c = normalizeBookingStatus(b.status, b.paymentReported);
      return c !== "cancelled" && c !== "no_show" && c !== "payment_invalid";
    });
    if (activeBookings.length === 0) {
      alert("Không có dữ liệu hành khách hoạt động trong bộ lọc hiện tại để xuất danh sách!");
      return;
    }
    
    let csvContent = "\uFEFF"; // UTF-8 BOM so Vietnamese displays perfectly in Excel!
    csvContent += "Mã Vé,Họ Tên Khách,Số Điện Thoại,Loại Hình,Hành Trình,Chi Tiết Ghế/Phòng,Ngày Khởi Hành,Giờ Chạy,Lái Xe Phụ Trách,SĐT Lái Xe,Biển Số Xe,Điểm Đón,Điểm Trả,Tổng Tiền (VNĐ),Đã Cọc (VNĐ),Còn Phải Thu (VNĐ),Ghi Chú Nhà Xe,Ghi Chú Khách,Trạng Thái\n";
    
    activeBookings.forEach(b => {
      const seatOrRooms = b.type === "limousine"
        ? `${b.seatCount || b.seatNumbers?.length || 1} chỗ Limousine`
        : b.type === "shared_car"
        ? (b.seatNumbers?.join("; ") || `${b.seatCount || 1} ghế`)
        : b.type === "private_charter"
        ? "Bao nguyên xe · " + (normalizeCharterVehicleLabel(b.charterVehicle) || "Xe riêng")
        : `${b.roomTypeName} (${b.roomQuantity} phòng)`;
      const route = (b.type === "limousine" || b.type === "shared_car") ? b.routeSelection : b.type === "private_charter" ? `${b.pickupPoint} - ${b.dropoffPoint}` : `${b.accommodationName}`;
      const serviceType = b.type === "limousine" ? "Xe Limousine VIP" : b.type === "shared_car" ? "Xe Ghép 7 Chỗ" : b.type === "private_charter" ? "Thuê Xe Riêng" : "Combo Du Lịch";
      
      const deposit = b.depositAmount || 0;
      const remaining = Math.max(0, b.totalPrice - deposit);
      const opNotes = (b.operatorNotes || "").replace(/"/g, '""');
      const custNotes = (b.notes || "").replace(/"/g, '""');
      const drName = (b.driverName || "").replace(/"/g, '""');
      const drPhone = (b.driverPhone || "").replace(/"/g, '""');
      const drPlate = (b.vehiclePlate || "").replace(/"/g, '""');
      const statusLabel = getBookingStatusMeta(b.status, b.paymentReported).shortLabel;
      const code = (b.ticketCode || b.id || "").toUpperCase();

      csvContent += `"${code}","${b.passengerName}","${b.passengerPhone}","${serviceType}","${route}","${seatOrRooms}","${formatDisplayDate(b.travelDate)}","${b.departureTime || '-'}","${drName}","${drPhone}","${drPlate}","${b.pickupPoint}","${b.dropoffPoint}","${b.totalPrice}","${deposit}","${remaining}","${opNotes}","${custNotes}","${statusLabel}"\n`;
    });
    
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Bieu-Khoi-Hanh-LimousineMocChau_${new Date().toISOString().substring(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Handle single status updates (Accept Payment / Cancel / Complete / No-Show)
  const handleUpdateStatus = async (bookingId: string, nextStatus: Booking["status"]) => {
    const ticket = bookings.find(b => b.id === bookingId);
    if(ticket&&isQuoteRequest(ticket)){
      if(nextStatus!=="cancelled"){setFocusedCharter(ticket.id);setActiveModuleId("charter_quotes");return;}
      if(!window.confirm("Hủy yêu cầu báo giá chưa phát hành vé này?"))return;
      try{await adminManageCharterApi({bookingId,action:"cancel"});await onRefreshServerState();setFocusedCharter(bookingId);setActiveModuleId("charter_quotes");}catch(e){alert((e as Error).message||"Không hủy được yêu cầu.");}return;
    }
    if (ticket?.ticketCode) {
      if (nextStatus === "confirmed" || nextStatus === "success") { handleOpenDepositModal(ticket); return; }
      try {
        if (nextStatus === "cancelled") {
          if (!window.confirm("Xử lý hủy vé này theo chính sách tiền cọc?")) return;
          await adminProcessCancelApi({bookingId, action: "auto"});
        } else if (nextStatus === "completed" || nextStatus === "no_show" || nextStatus === "payment_invalid") {
          await adminSetBookingStatusApi({bookingId, status: nextStatus});
        } else { alert("Trạng thái này cần được xử lý trong mục điều phối chuyến."); return; }
        await onRefreshServerState();
      } catch (err) { alert((err as Error)?.message || "Không cập nhật được trạng thái vé."); }
      return;
    }
    if (nextStatus === "no_show" || nextStatus === "confirmed") {
      try {
        await adminSetBookingStatusApi({ bookingId, status: nextStatus });
        await onRefreshServerState();
      } catch (err) {
        alert((err as Error)?.message || "Không cập nhật được trạng thái vé.");
      }
      return;
    }
    onUpdateBookingStatus(bookingId, nextStatus as "pending" | "success" | "completed" | "cancelled");
  };

  // Reversible deletion from the admin list; the canonical booking stays intact.
  const archiveBookings=async(ids:string[],action:"archive"|"restore")=>{
    if(archiveBusy||!ids.length)return;
    if(ids.length>200){alert("Chọn tối đa 200 vé mỗi lần.");return;}
    const targets=ids.map(id=>bookings.find(b=>b.id===id));
    if(targets.some(b=>!b||(action==="archive"?(!closedTicket(b)&&!unpaidTicket(b))||archivedTicket(b):!archivedTicket(b)))){alert("Chỉ vé chưa thanh toán hoặc đã kết thúc mới được thao tác.");return;}
    if(!window.confirm(action==="archive"?`Chuyển ${ids.length} vé vào thùng rác? Đơn chưa thanh toán sẽ được hủy; lịch sử khách hàng, doanh thu và điểm hội viên vẫn giữ nguyên.`:`Khôi phục ${ids.length} vé vào Lịch sử?`))return;
    setArchiveBusy(true);setArchiveMessage("");
    try{
      const result=await adminArchiveBookingsApi(ids,action);
      setArchiveOverrides(prev=>({...prev,...Object.fromEntries(result.bookings.map(b=>[b.id,b.adminArchivedAt??null]))}));
      setArchiveMessage(action==="archive"?`Đã chuyển ${ids.length} vé vào Thùng rác.`:`Đã khôi phục ${ids.length} vé.`);
      setSelectedBookingIds(prev=>prev.filter(id=>!ids.includes(id)));setDeleteConfirmId(null);setBulkDeleteConfirm(false);
      await onRefreshServerState();
    }catch(err){alert((err as Error)?.message||"Không thể cập nhật vé.");}finally{setArchiveBusy(false);}
  };
  const handleDeleteBooking=(bookingId:string)=>void archiveBookings([bookingId],ticketScope==="trash"?"restore":"archive");
  const handleBulkDeleteBookings=()=>void archiveBookings(selectedBookingIds,ticketScope==="trash"?"restore":"archive");
  const cancelAndArchive=async(bk:Booking)=>{
    if(archiveBusy)return;
    if(!window.confirm("Hủy vé "+(bk.ticketCode||bk.id)+" và chuyển vào thùng rác? Ghế sẽ được giải phóng; tiền cọc không tự hoàn hoặc bảo lưu, cần đối soát riêng."))return;
    setArchiveBusy(true);setArchiveMessage("");
    try{const result=await adminProcessCancelApi({bookingId:bk.id,action:"cancel_archive"});setArchiveOverrides(prev=>({...prev,[bk.id]:result.booking.adminArchivedAt??null}));setArchiveMessage("Đã hủy vé và chuyển vào thùng rác.");await onRefreshServerState();}
    catch(err){alert((err as Error)?.message||"Không hủy được vé.");}finally{setArchiveBusy(false);}
  };
  const exportTicketAgain=async(bk:Booking)=>{try{const url=await createTicketPng(bk);const a=document.createElement("a");a.href=url;a.download="Phieu-ve-"+bk.ticketCode+".png";document.body.appendChild(a);a.click();a.remove();}catch{window.alert("Không xuất được ảnh vé. Vui lòng thử lại.");}};
  const archiveControl=(bk:Booking)=><>{!!bk.ticketCode&&bk.type!=="combo"&&<button type="button" onClick={()=>void exportTicketAgain(bk)} className="min-h-[38px] px-3 rounded-xl border border-emerald-200 bg-white text-emerald-900 text-xs font-bold">Tải lại ảnh vé (PNG)</button>}{archiveEligible(bk)&&<><button type="button" disabled={archiveBusy} onClick={()=>handleDeleteBooking(bk.id)} className={"min-h-[38px] px-3 rounded-xl border text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 "+(ticketScope==="trash"?"bg-emerald-50 border-emerald-200 text-emerald-900":"bg-red-50 border-red-200 text-red-700")}>{ticketScope==="trash"?<Check className="w-4 h-4"/>:<Trash2 className="w-4 h-4"/>}{ticketScope==="trash"?"Khôi phục":"Xóa vé"}</button></>}{ticketScope!=="trash"&&!!bk.ticketCode&&bk.type!=="combo"&&!archivedTicket(bk)&&<button type="button" disabled={archiveBusy} onClick={()=>setHistoryEdit(bk)} className="min-h-[38px] px-3 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-900 text-xs font-bold flex items-center gap-1.5"><Edit3 className="w-4 h-4"/>Chỉnh sửa vé</button>}</>;

  // Toggle seat blocking:
  const getBlockedItemForSeat = (seatId: string) => {
    const pathTripId = lockService === "limousine" 
      ? `trip_custom_${lockTime.replace(":", "_")}` 
      : `shared_car_trip_custom_${lockTime.replace(":", "_")}`;
    return blockedSeats.find(
      (b) => b.seatId === seatId && b.travelDate === lockDate && b.tripId === pathTripId
    );
  };

  const isSeatBlocked = (seatId: string) => {
    return !!getBlockedItemForSeat(seatId);
  };

  const getOnlineBookingForSeat = (seatNumber: string) => {
    return bookings.find(
      (b) =>
        b.type === lockService &&
        b.status !== "cancelled" &&
        b.travelDate === lockDate &&
        b.departureTime === lockTime &&
        b.seatNumbers?.includes(seatNumber)
    );
  };

  const handleSaveSeatEdit = async () => {
    if (!selectedSeatForEdit) return;
    const { seat } = selectedSeatForEdit;
    const onlineBooking = getOnlineBookingForSeat(seat.number);

    setIsUpdatingSeat(true);
    try {
      if (onlineBooking) {
        const { db } = await import("../firebase");
        const { doc, updateDoc } = await import("firebase/firestore");
        await updateDoc(doc(db, "bookings", onlineBooking.id), {
          passengerName: seatPassengerName,
          passengerPhone: seatPassengerPhone,
          pickupPoint: seatPickupPoint,
          dropoffPoint: seatDropoffPoint,
          notes: seatNotes,
        });

        const { getLocalList, setLocalList } = await import("../lib/firebaseUtils");
        const current = getLocalList<Booking>("bookings", []);
        const idx = current.findIndex(b => b.id === onlineBooking.id);
        if (idx > -1) {
          current[idx] = {
            ...current[idx],
            passengerName: seatPassengerName,
            passengerPhone: seatPassengerPhone,
            pickupPoint: seatPickupPoint,
            dropoffPoint: seatDropoffPoint,
            notes: seatNotes,
          };
          setLocalList("bookings", current);
        }
      } else {
        const pathTripId = lockService === "limousine" 
          ? `trip_custom_${lockTime.replace(":", "_")}` 
          : `shared_car_trip_custom_${lockTime.replace(":", "_")}`;

        const seatParams = {
          seatId: seat.id,
          travelDate: lockDate,
          tripId: pathTripId,
          customerPhone: seatPassengerPhone,
          customerName: seatPassengerName,
          pickupPoint: seatPickupPoint,
          dropoffPoint: seatDropoffPoint,
          note: seatNotes,
        };

        const { saveBlockedSeatToFirebase } = await import("../lib/firebaseUtils");
        await saveBlockedSeatToFirebase(seatParams);
      }
      setSelectedSeatForEdit(null);
    } catch (e) {
      console.error(e);
      alert("Đã xảy ra lỗi khi lưu thông tin ghế.");
    } finally {
      setIsUpdatingSeat(false);
    }
  };

  const handleUnlockSeatDirect = async () => {
    if (!selectedSeatForEdit) return;
    const { seat } = selectedSeatForEdit;
    
    setIsUpdatingSeat(true);
    try {
      const pathTripId = lockService === "limousine" 
        ? `trip_custom_${lockTime.replace(":", "_")}` 
        : `shared_car_trip_custom_${lockTime.replace(":", "_")}`;

      const { deleteBlockedSeatFromFirebase } = await import("../lib/firebaseUtils");
      await deleteBlockedSeatFromFirebase({
        seatId: seat.id,
        travelDate: lockDate,
        tripId: pathTripId,
      });

      setSelectedSeatForEdit(null);
    } catch (e) {
      console.error(e);
      alert("Đã xảy ra lỗi khi mở khóa ghế.");
    } finally {
      setIsUpdatingSeat(false);
    }
  };

  const handleEditBlockedSeatFromList = (bs: BlockedSeat) => {
    const template = lockService === "limousine" ? INITIAL_SEATS_TEMPLATE : INITIAL_SEATS_SHARED;
    const foundSeat = template.find(s => s.id === bs.seatId) || {
      id: bs.seatId,
      number: bs.seatId.toUpperCase().replace("S", "A"),
      type: "standard",
      price: 300000,
      isBooked: false
    };
    setSelectedSeatForEdit({
      seat: foundSeat,
      isVip: foundSeat.type.includes("vip")
    });
    setSeatPassengerName(bs.customerName || "");
    setSeatPassengerPhone(bs.customerPhone || "");
    setSeatPickupPoint(bs.pickupPoint || "");
    setSeatDropoffPoint(bs.dropoffPoint || "");
    setSeatNotes(bs.note || "");
  };

  const renderSeatMapButton = (seat: Seat, isVip: boolean) => {
    const onlineBooking = getOnlineBookingForSeat(seat.number);
    const blockedItem = getBlockedItemForSeat(seat.id);

    const handleSeatClick = () => {
      setSelectedSeatForEdit({ seat, isVip });
      if (onlineBooking) {
        setSeatPassengerName(onlineBooking.passengerName || "");
        setSeatPassengerPhone(onlineBooking.passengerPhone || "");
        setSeatPickupPoint(onlineBooking.pickupPoint || "");
        setSeatDropoffPoint(onlineBooking.dropoffPoint || "");
        setSeatNotes(onlineBooking.notes || "");
      } else if (blockedItem) {
        setSeatPassengerName(blockedItem.customerName || "");
        setSeatPassengerPhone(blockedItem.customerPhone || "");
        setSeatPickupPoint(blockedItem.pickupPoint || "");
        setSeatDropoffPoint(blockedItem.dropoffPoint || "");
        setSeatNotes(blockedItem.note || "");
      } else {
        setSeatPassengerName("");
        setSeatPassengerPhone(lockPhone.trim());
        setSeatPickupPoint("");
        setSeatDropoffPoint("");
        setSeatNotes("");
      }
    };

    if (onlineBooking) {
      return (
        <button
          key={seat.id}
          type="button"
          onClick={handleSeatClick}
          className={`px-1 rounded-xl border border-indigo-700 bg-indigo-600 hover:bg-indigo-750 hover:scale-[1.02] transition-all text-white font-sans text-center flex flex-col items-center justify-center gap-0.5 shrink-0 select-none shadow-md cursor-pointer ${
            isVip ? "h-24 py-4" : "h-20 py-3"
          }`}
          title={`Đã Đặt Online: ${onlineBooking.passengerName} (${onlineBooking.passengerPhone}). Click để xem/sửa chi tiết.`}
        >
          <User className="w-3.5 h-3.5 text-indigo-200" />
          <span className="text-[10px] font-black block leading-none">Ghế {seat.number} {isVip ? "(VIP)" : ""}</span>
          <span className="text-[9px] bg-indigo-800/80 px-1 py-0.5 rounded-md font-bold truncate max-w-full text-indigo-100 font-mono mt-0.5">
            📞 {onlineBooking.passengerPhone}
          </span>
          <span className="text-[8px] opacity-85 leading-none truncate max-w-full block font-semibold">Khách: {onlineBooking.passengerName}</span>
        </button>
      );
    }

    if (blockedItem) {
      return (
        <button
          key={seat.id}
          type="button"
          onClick={handleSeatClick}
          className={`px-1 rounded-xl border border-red-700 bg-red-600 hover:bg-red-750 hover:scale-[1.02] text-white font-sans text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 shrink-0 shadow-md ${
            isVip ? "h-24 py-4" : "h-20 py-3"
          }`}
          title={`Đã Khóa: Click để xem/sửa thông tin hoặc giải phóng.`}
        >
          <Lock className="w-3.5 h-3.5 text-red-200" />
          <span className="text-[10px] font-black block leading-none">Ghế {seat.number} {isVip ? "(VIP)" : ""}</span>
          {blockedItem.customerPhone ? (
            <span className="text-[9px] bg-red-800/80 px-1 py-0.5 rounded-md font-extrabold text-red-100 font-mono mt-0.5">
              📞 {blockedItem.customerPhone}
            </span>
          ) : (
            <span className="text-[9px] bg-red-800/80 px-1 py-0.5 rounded-md font-bold text-red-200 mt-0.5">
              ĐÃ KHÓA
            </span>
          )}
          {blockedItem.customerName ? (
            <span className="text-[8px] opacity-90 leading-none truncate max-w-full block font-bold text-red-100">
              Khách: {blockedItem.customerName}
            </span>
          ) : (
            <span className="text-[8px] opacity-80 leading-none block font-mono font-bold">Mở Khóa</span>
          )}
        </button>
      );
    }

    return (
      <button
        key={seat.id}
        type="button"
        onClick={handleSeatClick}
        className={`px-1 rounded-xl border font-sans text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 shrink-0 hover:scale-[1.02] ${
          isVip
            ? "border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-950 h-24 py-4"
            : "border-stone-200 bg-white hover:bg-stone-50 text-stone-800 h-20 py-3"
        }`}
        title={`Bấm để nhập thông tin & khóa ghế`}
      >
        <Unlock className={`w-3.5 h-3.5 ${isVip ? "text-emerald-600" : "text-stone-400"}`} />
        <span className="text-[10px] font-extrabold block leading-none">Ghế {seat.number} {isVip ? "(VIP)" : ""}</span>
        <span className="text-[9px] text-stone-500 font-mono font-bold">{seat.price / 1000}k VNĐ</span>
        <span className="text-[8px] text-stone-400 leading-none font-bold">Bấm Khóa</span>
      </button>
    );
  };

  return (
    <div className="flex bg-stone-100 min-h-screen text-stone-900 font-sans text-left" id="operator_dashboard_container">
      {incomingServiceInquiry && (
        <div role="dialog" aria-modal="true" aria-label="Yêu cầu dịch vụ mới"
          className="fixed inset-0 z-[160] bg-black/60 p-4 flex items-center justify-center">
          <div className="w-full max-w-md rounded-3xl bg-white overflow-hidden shadow-2xl">
            <div className="bg-[#1b4332] text-white px-5 py-4 flex justify-between items-start gap-3">
              <div>
                <p className="text-xs font-bold text-emerald-100">🔔 CÓ KHÁCH GỬI YÊU CẦU DỊCH VỤ</p>
                <h3 className="text-xl font-black mt-1">{incomingServiceInquiry.kind === "taxi" ? "Đặt Taxi / Xe Du Lịch" : "Thuê Xe Máy"}</h3>
              </div>
              <button type="button" aria-label="Đóng thông báo" onClick={() => setIncomingServiceInquiry(null)}
                className="rounded-lg bg-white/15 px-3 py-1.5">✕</button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-sm"><strong>{incomingServiceInquiry.customerName}</strong> · {incomingServiceInquiry.customerPhone}</p>
              <p className="text-sm text-stone-700">
                {incomingServiceInquiry.kind === "taxi"
                  ? `${incomingServiceInquiry.seats || "-"} chỗ • ${incomingServiceInquiry.pickupPoint || ""} → ${incomingServiceInquiry.dropoffPoint || ""} • ${incomingServiceInquiry.travelDate || ""} ${incomingServiceInquiry.departureTime || ""}`
                  : `${incomingServiceInquiry.bikeType || "Xe máy"} • ${incomingServiceInquiry.quantity || 1} xe • ${incomingServiceInquiry.startDate || ""} đến ${incomingServiceInquiry.endDate || ""}`}
              </p>
              <p className="text-xs text-amber-800 bg-amber-50 rounded-xl p-3">Đây là yêu cầu chờ liên hệ, chưa phải đơn đã xác nhận.</p>
              <div className="flex gap-2 flex-wrap">
                <button type="button" className="flex-1 rounded-xl bg-[#1b4332] text-white px-4 py-3 text-sm font-bold"
                  onClick={() => { setIncomingServiceInquiry(null); handleSelectModule("service_orders"); }}>
                  Xem và xử lý đơn
                </button>
                <a href={`tel:${incomingServiceInquiry.customerPhone.replace(/[^+0-9]/g, "")}`}
                  className="rounded-xl border border-emerald-700 text-emerald-900 px-4 py-3 text-sm font-bold">Gọi khách</a>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* 1. Desktop Sidebar */}
      <div className="hidden md:flex">
        <AdminSidebar
          activeModuleId={activeModuleId}
          onSelectModule={handleSelectModule}
          pendingBookingsCount={pendingBookingsCount}
          pendingServiceOrdersCount={pendingServiceInquiriesCount}
        />
      </div>

      {/* 2. Mobile Navigation Drawer (< md) */}
      <MobileAdminDrawer
        isOpen={isMobileDrawerOpen}
        onClose={() => setIsMobileDrawerOpen(false)}
        activeModuleId={activeModuleId}
        onSelectModule={handleSelectModule}
        pendingBookingsCount={pendingBookingsCount}
        pendingServiceOrdersCount={pendingServiceInquiriesCount}
      />

      {/* 3. Main Workspace Canvas */}
      <div ref={workspaceRef} className="flex-1 flex flex-col min-w-0 min-h-0 h-[100dvh] overflow-y-auto overscroll-contain">
        <AdminTopBar
          activeModuleId={activeModuleId}
          onOpenMobileDrawer={() => setIsMobileDrawerOpen(true)}
          pendingBookingsCount={pendingBookingsCount}
          pendingServiceOrdersCount={pendingServiceInquiriesCount}
          onRefresh={() => { void onRefreshServerState(); }}
          onSelectModule={handleSelectModule}
          onSignOut={onAdminSignOut}
        />

        <main className="p-3 sm:p-6 lg:p-8 pb-[calc(10rem+env(safe-area-inset-bottom,0px))] sm:pb-[calc(10rem+env(safe-area-inset-bottom,0px))] xl:pb-8 shrink-0 max-w-7xl w-full mx-auto space-y-6">
          <section className="rounded-2xl border border-emerald-100 bg-white p-3 space-y-3" aria-label="Tìm vé toàn hệ thống"><h2 className="font-black text-emerald-950">Tìm vé nhanh</h2><label className="flex items-center gap-2 rounded-xl border px-3"><Search size={19}/><input type="search" aria-label="Tìm tên khách, số điện thoại hoặc mã vé" value={globalTicketQuery} onChange={e=>setGlobalTicketQuery(e.target.value)} placeholder="Tên khách, SĐT, mã vé..." className="w-full min-w-0 min-h-[48px] text-base outline-none"/></label>{globalTicketQuery.trim()&&(()=>{const q=globalTicketQuery.trim().toLowerCase();const digits=q.replace(/\D/g,"");const found=bookings.filter(b=>[b.ticketCode,b.charterRequestCode,b.id,b.passengerName,b.passengerPhone].some(v=>String(v||"").toLowerCase().includes(q))||(digits.length>=4&&/^[+\d\s.()-]+$/.test(q)&&String(b.passengerPhone||"").replace(/\D/g,"").includes(digits)));return <div className="space-y-2"><p className="text-xs text-stone-600">{found.length} kết quả{found.length>20?" · Hiển thị 20 vé đầu, nhập thêm để thu hẹp":""}</p>{found.slice(0,20).map(b=><button type="button" key={b.id} onClick={()=>{openBooking(b.id);setGlobalTicketQuery("");}} className="w-full text-left rounded-xl border p-3 min-h-[48px]"><b>{b.ticketCode||b.charterRequestCode||b.id} · {b.passengerName}</b><p className="text-xs">{b.passengerPhone} · {b.travelDate} {b.departureTime} · {getBookingStatusMeta(b.status,b.paymentReported).shortLabel}{archivedTicket(b)?" · Thùng rác":""}</p></button>)}</div>})()}<div className="grid grid-cols-2 sm:grid-cols-4 gap-2"><button type="button" onClick={()=>{handleSelectModule("limousine_bookings");setBookingsSubView("daily");}} className="rounded-xl bg-emerald-900 text-white p-3 min-h-[48px] font-bold text-sm">Lịch xe / Tạo vé</button><button type="button" onClick={()=>{resetFocus();setActiveModuleId("limousine_bookings");setBookingsSubView("legacy_list");setTicketScope("all");}} className="rounded-xl border p-3 min-h-[48px] font-bold text-sm">Tất cả vé</button><button type="button" onClick={()=>openPending()} className="rounded-xl border p-3 min-h-[48px] font-bold text-sm">Chờ xử lý ({pendingBookingsCount})</button><button type="button" onClick={()=>{handleSelectModule("limousine_bookings");setBookingsSubView("operations");}} className="rounded-xl border p-3 min-h-[48px] font-bold text-sm">Điều phối / Đối soát</button></div></section><details className="rounded-xl border bg-white p-2"><summary className="cursor-pointer p-2 text-sm font-bold text-emerald-900">Các chức năng quản trị khác</summary><AdminQuickAccess active={activeModuleId} onSelect={handleSelectModule}/></details>
          <button type="button" onClick={()=>handleSelectModule("destinations")} className="w-full flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-3 text-left min-h-[48px]"><Compass size={22} className="shrink-0 text-emerald-800"/><span className="flex-1"><strong className="block text-sm text-emerald-950">Quản lý Khám phá</strong><span className="text-xs text-stone-600">Thêm nhà hàng, điểm chơi, nơi ở, dịch vụ, combo, đặc sản</span></span><ArrowRight size={18}/></button>
          {/* Sub Navigation banner on mobile for quick feedback */}
          <div className="md:hidden flex items-center justify-between bg-white px-4 py-2.5 rounded-2xl border border-stone-200 shadow-2xs">
            <span className="text-xs font-bold text-stone-600 truncate">
              Phân hệ: <strong className="text-emerald-800">{activeModuleId}</strong>
            </span>
            <button
              onClick={() => setIsMobileDrawerOpen(true)}
              className="text-xs text-emerald-800 font-extrabold hover:underline cursor-pointer"
            >
              Đổi phân hệ ➔
            </button>
          </div>

          {activeModuleId === "overview" && pendingServiceInquiriesCount > 0 && (
            <button type="button" onClick={() => handleSelectModule("service_orders")}
              className="w-full text-left rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-amber-950 hover:bg-amber-100 flex flex-wrap justify-between items-center gap-2">
              <button type="button" className="text-sm font-bold underline" onClick={()=>{setFocusedService("");handleSelectModule("service_orders")}}>🔔 Có {pendingServiceInquiriesCount} yêu cầu dịch vụ đang chờ xử lý</button>
              <span className="text-xs font-semibold underline">Xem đơn dịch vụ</span>
            </button>
          )}
          {/* Module 1: Tổng quan điều hành (Overview KPI & Route filling) */}
          {(activeModuleId === "overview" || panelTab === "overview") && (
            <div className="space-y-6">
              <SmartDispatchSummary bookings={bookings.filter(b=>!archivedTicket(b))} today={today} now={clockNow} onOpen={openBooking} onPending={()=>openPending()}/>
              {/* Executive Stat Banner */}
              <div className="bg-gradient-to-r from-stone-900 via-emerald-950 to-[#1b4332] rounded-3xl p-5 sm:p-8 text-white shadow-xl border border-emerald-900 overflow-hidden">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-center space-x-3 sm:space-x-4">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 bg-white/10 rounded-2xl flex items-center justify-center border border-white/20">
                      <ShieldCheck className="w-5 h-5 sm:w-6 sm:h-6 text-emerald-400" />
                    </div>
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="text-[10px] bg-emerald-600/80 text-emerald-100 font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                          Điều Hành Trực Tuyến
                        </span>
                        <span className="text-white/60 text-[10px]">• Mộc Châu Travel 2.0</span>
                      </div>
                      <h2 className="text-lg sm:text-xl font-black text-white mt-0.5">Tổng Quan Vận Hành & Doanh Số</h2>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleSelectModule("limousine_bookings")}
                      className="px-3.5 py-2 bg-white text-stone-900 rounded-xl text-xs font-bold hover:bg-stone-100 transition-colors cursor-pointer shadow-sm"
                    >
                      Quản lý đơn đặt ({bookings.length})
                    </button>
                    <button
                      onClick={() => handleSelectModule("limousine_seatlock")}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-sm"
                    >
                      Sơ đồ khóa ghế
                    </button>
                  </div>
                </div>

                {/* 4 Mini Stat cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-6">
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/10 flex flex-col justify-between">
                    <p className="text-white/60 text-[11px] font-medium">Doanh thu vé thành công</p>
                    <h4 className="text-xl sm:text-2xl font-black text-amber-300 mt-1 font-mono">
                      {totalRevenue.toLocaleString()}đ
                    </h4>
                    <div className="w-full bg-white/10 h-1 rounded-full mt-2 overflow-hidden">
                      <div className="bg-amber-400 h-full w-2/3 rounded-full" />
                    </div>
                  </div>
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/10 flex flex-col justify-between">
                    <p className="text-white/60 text-[11px] font-medium">Yêu cầu chưa xác nhận</p>
                    <h4 className="text-xl sm:text-2xl font-black text-emerald-300 mt-1 font-mono">
                      <button type="button" className="underline" onClick={()=>openPending()}>{pendingBookingsCount} đơn mới</button>
                    </h4>
                    <div className="w-full bg-white/10 h-1 rounded-full mt-2 overflow-hidden">
                      <div className="bg-emerald-400 h-full w-1/3 rounded-full" />
                    </div>
                  </div>
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/10 flex flex-col justify-between">
                    <p className="text-white/60 text-[11px] font-medium">Số ghế online đã duyệt</p>
                    <h4 className="text-xl sm:text-2xl font-black text-stone-100 mt-1 font-mono">
                      {activeBookedSeatsCount} ghế xếp
                    </h4>
                    <div className="w-full bg-white/10 h-1 rounded-full mt-2 overflow-hidden">
                      <div className="bg-white h-full w-1/2 rounded-full" />
                    </div>
                  </div>
                  <div className="p-4 bg-white/5 rounded-2xl border border-white/10 flex flex-col justify-between">
                    <p className="text-white/60 text-[11px] font-medium">Số ghế bị khóa offline</p>
                    <h4 className="text-xl sm:text-2xl font-black text-teal-300 mt-1 font-mono">
                      {blockedSeats.length} ghế khóa
                    </h4>
                    <div className="w-full bg-white/10 h-1 rounded-full mt-2 overflow-hidden">
                      <div className="bg-teal-300 h-full w-3/4 rounded-full" />
                    </div>
                  </div>
                </div>
              </div>

              {/* REMINDER & BENTO SUMMARY */}
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 shadow-xs">
                <div className="flex items-center gap-2 mb-4">
                  <div className="p-2 bg-emerald-600 rounded-lg text-white">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-black text-emerald-950 text-sm uppercase tracking-tight">NHẮC NHỞ HÀNH TRÌNH HÔM NAY</h3>
                    <p className="text-[10px] text-emerald-700 font-bold">Ngày {new Date().toLocaleDateString('vi-VN')}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-black text-emerald-900 border-b border-emerald-100 pb-1 flex items-center gap-1.5">
                      <ArrowRight className="w-3 h-3" /> CHUYẾN XE XUẤT PHÁT
                    </h4>
                    {Object.keys(tripGroups).length > 0 ? (
                      Object.values(tripGroups).map((trip, idx) => (
                        <div key={idx} role="button" tabIndex={0} onKeyDown={e=>{if(e.key==="Enter")openTrip(today,trip.time,trip.route,trip.type)}} onClick={()=>openTrip(today,trip.time,trip.route,trip.type)} className="cursor-pointer bg-white/70 p-3 rounded-xl border border-emerald-100 text-xs text-stone-800 flex justify-between items-center">
                          <span>Hôm nay có <strong className="text-emerald-700">{trip.count} ghế</strong> ({trip.confirmed} xác nhận / {trip.orders} đơn · {trip.type==="shared_car"?"Xe ghép":"Limousine"}) chuyến <strong className="text-emerald-900">{trip.route}</strong></span>
                          <span className="font-mono bg-emerald-600 text-white px-2 py-0.5 rounded-md font-bold">{trip.time}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-stone-400 italic py-2">Hôm nay chưa có chuyến limousine nào khởi hành.</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <h4 className="text-[11px] font-black text-amber-900 border-b border-amber-100 pb-1 flex items-center gap-1.5">
                      <Star className="w-3 h-3" /> ĐẶT PHÒNG & COMBO
                    </h4>
                    {todayCombos.length > 0 ? (
                      todayCombos.map((combo, idx) => (
                        <div key={idx} className="bg-white/70 p-3 rounded-xl border border-amber-100 text-xs text-stone-800">
                          Hôm nay có <strong className="text-amber-700">{combo.passengerName}</strong> đặt combo <strong className="text-amber-900">{combo.accommodationName}</strong> ({combo.roomQuantity} phòng) lúc <strong className="text-stone-900 font-mono italic">{combo.departureTime || "Sáng"}</strong>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-stone-400 italic py-2">Hôm nay chưa có lượt khách đặt combo.</p>
                    )}
                  </div>
                </div>
              <DailyWorkPanel onOpenWork={openWork}/>
</div>

              {/* Bento view */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4" id="bento_route_visualizers">
                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 flex flex-col justify-between shadow-xs">
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-black uppercase text-stone-500 tracking-wider">Hà Nội ➔ Mộc Châu</span>
                      <span className="p-1.5 bg-emerald-50 text-emerald-700 rounded-lg">
                        <Bus className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="text-2xl font-black text-stone-900 font-mono">{hnMcCount} đơn vé</div>
                    <p className="text-[11px] text-stone-400 mt-1">Khách khởi hành lên cao nguyên</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-stone-100 flex justify-between text-xs font-bold text-emerald-800">
                    <button onClick={() => { setTypeFilter("limousine"); handleSelectModule("limousine_bookings"); }} className="hover:underline cursor-pointer">
                      Xem danh sách chuyến →
                    </button>
                  </div>
                </div>

                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 flex flex-col justify-between shadow-xs">
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-black uppercase text-stone-500 tracking-wider">Mộc Châu ➔ Hà Nội</span>
                      <span className="p-1.5 bg-teal-50 text-teal-700 rounded-lg">
                        <Bus className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="text-2xl font-black text-stone-900 font-mono">{mcHnCount} đơn vé</div>
                    <p className="text-[11px] text-stone-400 mt-1">Khách về lại thủ đô</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-stone-100 flex justify-between text-xs font-bold text-teal-800">
                    <button onClick={() => { setTypeFilter("limousine"); handleSelectModule("limousine_bookings"); }} className="hover:underline cursor-pointer">
                      Xem danh sách chuyến →
                    </button>
                  </div>
                </div>

                <div className="bg-white p-4 sm:p-5 rounded-2xl border border-stone-200 flex flex-col justify-between shadow-xs">
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-xs font-black uppercase text-stone-500 tracking-wider">Combo Du Lịch</span>
                      <span className="p-1.5 bg-amber-50 text-amber-700 rounded-lg">
                        <Star className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="text-2xl font-black text-stone-900 font-mono">{comboCount} gói</div>
                    <p className="text-[11px] text-stone-400 mt-1">Vé xe Limousine + Phòng Homestay</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-stone-100 flex justify-between text-xs font-bold text-amber-800">
                    <button onClick={() => { setTypeFilter("combo"); handleSelectModule("limousine_bookings"); }} className="hover:underline cursor-pointer">
                      Xem danh sách combo →
                    </button>
                  </div>
                </div>
              </div>

              {/* Trip Overview Table */}
              <div className="bg-white rounded-2xl shadow-xs border border-stone-200 p-6">
                <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                  <h3 className="text-base font-black text-stone-900">Chi Tiết Tải Trọng Từng Khung Giờ Chạy</h3>
                  <input
                    type="date"
                    value={lockDate}
                    onChange={(e) => setLockDate(e.target.value)}
                    className="px-4 py-2 bg-stone-50 rounded-xl text-xs font-bold border border-stone-200 focus:outline-none"
                  />
                </div>

                {[
                  { label: "Chiều HN - Mộc Châu", route: "Hà Nội - Mộc Châu" },
                  { label: "Chiều Mộc Châu - HN", route: "Mộc Châu - Hà Nội" }
                ].map((direction, idx) => (
                  <div key={`dir-row-${direction.route || idx}-${idx}`} className="mb-6">
                    <h4 className="text-xs font-black text-stone-700 uppercase tracking-wider mb-3 border-b border-stone-100 pb-2">{direction.label}</h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                      {getOfficialSchedulesForRoute(direction.route.split(' - ')[0], direction.route.split(' - ')[1], lockDate, limousineConfig).map((time, tIdx) => {
                        const bookedCount = bookings
                          .filter(b => b.type === "limousine" && isHoldingSeats(b) && b.departureTime === time && b.travelDate === lockDate && (b.routeSelection === direction.route || b.routeSelection?.replace(' ➔ ', ' - ') === direction.route))
                          .reduce((sum, b) => sum + (b.seatCount || b.seatNumbers?.length || 1), 0);
                        const blockedCount = blockedSeats.filter(b => b.tripId === `trip_custom_${time.replace(':', '_')}` && b.travelDate === lockDate).length;
                        const total = resolveDynamicTripCapacity(lockDate, direction.route, time);
                        const isFull = bookedCount + blockedCount >= total;
                        return (
                          <div key={`limo-grid-${direction.route}-${time}-${tIdx}`} className={`p-3 rounded-xl border text-center transition-all ${isFull ? 'bg-red-50 border-red-200 text-red-900' : 'bg-stone-50 border-stone-200 text-stone-800'}`}>
                            <p className="text-[11px] font-mono font-bold">{time}</p>
                            <p className="text-xs font-black font-mono mt-0.5">{bookedCount + blockedCount} / {total} ghế</p>
                            <span className="text-[9px] text-stone-400 block mt-0.5">{isFull ? "Hết chỗ" : "Còn chỗ"}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

      {panelTab === "bookings" && (
        <div className="mb-6 space-y-4">
          {/* View Switcher inside Vé & Lịch đặt */}
          <div className="bg-white rounded-2xl border border-stone-200 p-2 flex flex-wrap items-center justify-between gap-2 shadow-xs">
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={()=>{resetFocus();setBookingsSubView("daily");}} className={`px-4 min-h-[44px] rounded-xl text-sm font-black ${bookingsSubView==="daily"?"bg-emerald-900 text-white":"bg-stone-100 text-stone-700"}`}>Lịch xe trong ngày</button>
              <button
                type="button"
                onClick={() => setBookingsSubView("operations")}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  bookingsSubView === "operations"
                    ? "bg-[#1b4332] text-white shadow-xs"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                Điều phối chuyến & Đối chiếu cọc
              </button>
              <button
                type="button"
                onClick={() => setBookingsSubView("legacy_list")}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                  bookingsSubView === "legacy_list"
                    ? "bg-[#1b4332] text-white shadow-xs"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                }`}
              >
                Bảng lọc tổng hợp & Xuất Excel ({scopedBookings.length})
              </button>
            </div>
            <span className="text-[11px] text-stone-500 font-semibold px-2">
              <button type="button" onClick={()=>openPending("pending_admin_confirmation")} className="font-bold text-amber-800 underline">Chờ đối chiếu cọc: {bookings.filter(b=>normalizeBookingStatus(b.status,b.paymentReported)==="pending_admin_confirmation").length}</button> · <button type="button" onClick={()=>openPending("payment_invalid")} className="font-bold text-rose-700 underline">Cần xử lý TT: {bookings.filter(b=>normalizeBookingStatus(b.status,b.paymentReported)==="payment_invalid").length}</button>
            </span>
          </div>

          {bookingsSubView==="daily"?<><SmartDispatchSummary bookings={bookings.filter(b=>!archivedTicket(b))} today={today} now={clockNow} onOpen={openBooking} onPending={()=>openPending()}/><DailyDispatchBoard bookings={bookings.filter(b=>!archivedTicket(b))} today={today} now={clockNow} onOpen={openBooking} onRefresh={onRefreshServerState}/><AdminManualBookingForm onCreated={onRefreshServerState} bookings={bookings} locations={locations} limousineConfig={limousineConfig} sharedCarConfig={sharedCarConfig}/><DailyWorkPanel onOpenWork={openWork}/><button type="button" onClick={()=>handleSelectModule("charter_quotes")} className="min-h-[44px] px-4 rounded-xl border text-sm font-bold text-emerald-900">Yêu cầu báo giá bao xe chưa phát hành vé →</button></>:<>
          <AdminManualBookingForm onCreated={onRefreshServerState} bookings={bookings} locations={locations} limousineConfig={limousineConfig} sharedCarConfig={sharedCarConfig}/>
          <div className="flex flex-wrap items-center gap-2 bg-white rounded-2xl border p-3">
            {([{id:"upcoming",label:"Đơn mới & chưa đi",count:bookings.filter(b=>isUpcomingTicket(b)&&!archivedTicket(b)).length},{id:"all",label:"Tất cả vé",count:bookings.filter(b=>!isQuoteRequest(b)&&!archivedTicket(b)).length},{id:"history",label:"Lịch sử",count:bookings.filter(b=>!isQuoteRequest(b)&&!isUpcomingTicket(b)&&!archivedTicket(b)).length},{id:"trash",label:"Thùng rác",count:bookings.filter(b=>!isQuoteRequest(b)&&archivedTicket(b)).length}] as const).map(t=><button key={t.id} type="button" onClick={()=>{resetFocus();setTicketScope(t.id);setBookingsSubView("legacy_list");}} className={`min-h-[42px] px-3 rounded-xl font-bold text-xs ${ticketScope===t.id?"bg-emerald-800 text-white":"bg-stone-100"}`}>{t.label} ({t.count})</button>)}
            <span className="w-full text-xs text-stone-500">{ticketScope==="trash"?"Vé đã xóa khỏi danh sách quản trị. Có thể khôi phục; doanh thu và lịch sử khách hàng được giữ nguyên.":"Có thể chỉnh sửa hoặc xóa vé hoàn thành, không đến, đã hủy. Vé chưa đi và chờ đối soát được bảo vệ."}</span>
            {archiveMessage&&<p role="status" className="w-full text-xs font-bold text-emerald-800">{archiveMessage}</p>}
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex flex-wrap gap-2 items-center justify-between"><div><p className="font-black text-sm text-emerald-950">Yêu cầu bao xe chưa phát hành vé ({bookings.filter(b=>isQuoteRequest(b)&&!b.charterArchivedAt&&!closedTicket(b)).length})</p><p className="text-xs text-stone-600">Báo giá, chỉnh sửa, hủy, xóa và khôi phục yêu cầu tại đây. Không tính là vé chờ thanh toán.</p></div><button type="button" onClick={()=>handleSelectModule("charter_quotes")} className="min-h-[44px] px-3 rounded-xl bg-emerald-900 text-white text-xs font-bold">Quản lý yêu cầu bao xe →</button></div>
          {focusNotice&&<div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 flex flex-wrap items-center gap-3 text-xs font-bold text-emerald-950"><span>{focusNotice} · {filteredBookings.length} đơn · {filteredBookings.reduce((n,b)=>n+Number(b.seatCount||b.seatNumbers?.length||1),0)} ghế</span><button type="button" onClick={resetFocus} className="underline">Bỏ lọc</button></div>}
          {focusedTrip&&<div className="rounded-xl border bg-white p-3 text-xs space-y-2"><p className="font-black">Danh sách hành khách chuyến này</p>{filteredBookings.map(b=><div key={b.id} className="border-t pt-2"><b>{b.ticketCode||b.id} · {b.passengerName} · {b.seatCount||b.seatNumbers?.length||1} ghế</b><p>{b.passengerPhone} · Đón: {b.pickupPoint||"Chưa có"} · Trả: {b.dropoffPoint||"Chưa có"}</p><p>{getBookingStatusMeta(b.status,b.paymentReported).label} · Xe: {b.vehiclePlate||"Chưa phân công"} · TX: {b.driverName||"Chưa phân công"}</p><button type="button" onClick={()=>openBooking(b.id)} className="underline text-emerald-800">Mở vé</button></div>)}</div>}
          {bookingsSubView === "operations" ? (
            <TripOperationsPanel
              bookings={scopedBookings}
              vehicles={vehicles}
              drivers={drivers}
              tripOps={tripOps}
              limousineConfig={limousineConfig}
              onRefreshServerState={onRefreshServerState}
              defaultDate={lockDate}
              initialTrip={focusedTrip}
              initialPaymentBookingId={paymentRequestBookingId}
              onPaymentRequestConsumed={() => setPaymentRequestBookingId(null)}
              key={focusedTrip?`${focusedTrip.date}-${focusedTrip.time}-${focusedTrip.route}`:"default"}
            />
          ) : (
        /* TAB 1: BOOKING & TICKETS LIST MANAGER */
        <div className="bg-white rounded-2xl shadow-sm border border-stone-200 overflow-hidden" id="bookings_manager_section">
          {/* Controls Bar */}
          <div className="p-4 sm:p-6 bg-stone-50 border-b border-stone-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Tìm tên, SĐT, ghế ngồi, mã vé..."
                value={searchTerm}
                onChange={(e) => {setSearchTerm(e.target.value);if(e.target.value.trim()){setTicketScope("all");setTypeFilter("all");setStatusFilter("all");setDateFilter("");setFocusedTrip(null);setPendingOnly(false);}}}
                className="w-full pl-9 pr-4 py-2 bg-white border border-stone-200 rounded-xl text-xs font-semibold text-stone-800 placeholder-stone-400 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
              <div className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-xl border border-stone-200">
                <ListFilter className="w-3.5 h-3.5 text-stone-500" />
                <span className="text-[11px] text-stone-500 font-bold">Lọc trạng thái:</span>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as any)}
                  className="text-xs font-bold text-stone-700 bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="all">Tất cả ({scopedBookings.length})</option>
                  <option value="awaiting_payment">Chờ thanh toán ({scopedBookings.filter((b) => normalizeBookingStatus(b.status, b.paymentReported) === "awaiting_payment").length})</option>
                  <option value="pending_admin_confirmation">Chờ Admin duyệt ({scopedBookings.filter((b) => normalizeBookingStatus(b.status, b.paymentReported) === "pending_admin_confirmation").length})</option>
                  <option value="payment_invalid">TT không hợp lệ ({scopedBookings.filter((b) => normalizeBookingStatus(b.status, b.paymentReported) === "payment_invalid").length})</option>
                  <option value="confirmed">Đã xác nhận ({scopedBookings.filter((b) => normalizeBookingStatus(b.status, b.paymentReported) === "confirmed").length})</option>
                  <option value="completed">Đã hoàn thành ({scopedBookings.filter((b) => normalizeBookingStatus(b.status, b.paymentReported) === "completed").length})</option>
                  <option value="no_show">Không đến ({scopedBookings.filter((b) => normalizeBookingStatus(b.status, b.paymentReported) === "no_show").length})</option>
                  <option value="cancelled">Đã hủy ({scopedBookings.filter((b) => normalizeBookingStatus(b.status, b.paymentReported) === "cancelled").length})</option>
                </select>
              </div>

              <div className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-xl border border-stone-200">
                <span className="text-[11px] text-stone-500 font-bold">Dịch vụ:</span>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value as any)}
                  className="text-xs font-bold text-stone-700 bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value="all">Tất cả</option>
                  <option value="limousine">Xe Limousine VIP</option>
                  <option value="shared_car">Xe Ghép 7 Chỗ</option>
                  <option value="private_charter">Thuê Xe Riêng</option>
                  <option value="combo">Combo phòng nghỉ</option>
                </select>
              </div>

              <div className="flex items-center space-x-1.5 bg-white px-3 py-1.5 rounded-xl border border-stone-200">
                <span className="text-[11px] text-stone-500 font-bold">Ngày đi:</span>
                <input
                  type="date"
                  value={dateFilter}
                  onChange={(e) => setDateFilter(e.target.value)}
                  className="text-xs font-semibold text-stone-700 bg-transparent focus:outline-none cursor-pointer"
                />
                {dateFilter && (
                  <button 
                    onClick={() => setDateFilter("")} 
                    className="text-[10px] bg-stone-100 hover:bg-stone-200 px-1 rounded text-stone-600 font-bold font-sans"
                    title="Xóa lọc ngày"
                  >
                    X
                  </button>
                )}
              </div>

              {/* View Mode (Phân nhóm Ngày & Chuyến vs Bảng liên tục) */}
              <div className="flex items-center bg-stone-200/70 p-0.5 rounded-xl border border-stone-300">
                <button
                  onClick={() => setViewMode("grouped")}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    viewMode === "grouped"
                      ? "bg-[#1b4332] text-white shadow-xs"
                      : "text-stone-700 hover:text-stone-900"
                  }`}
                  title="Sắp xếp & phân tách rõ ràng theo từng Ngày và từng Chuyến xe"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Phân theo Ngày & Chuyến</span>
                </button>
                <button
                  onClick={() => setViewMode("table")}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    viewMode === "table"
                      ? "bg-[#1b4332] text-white shadow-xs"
                      : "text-stone-700 hover:text-stone-900"
                  }`}
                  title="Xem dạng danh sách phẳng"
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span>Dạng bảng</span>
                </button>
              </div>

              {/* Sort Order Toggle */}
              <button
                onClick={() => setSortOrder(prev => prev === "asc" ? "desc" : "asc")}
                className="px-3 py-1.5 bg-white hover:bg-stone-100 border border-stone-200 rounded-xl text-xs font-bold text-stone-700 flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                title="Thay đổi thứ tự ngày xe chạy"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-[#1b4332]" />
                <span>{sortOrder === "asc" ? "Ngày: Gần nhất trước ⬆" : "Ngày: Mới nhất trước ⬇"}</span>
              </button>

              <button
                onClick={handleExportCSV}
                className="px-3.5 py-1.5 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-xl text-xs font-bold tracking-wide shadow-xs transition-colors cursor-pointer flex items-center space-x-1"
                title="Tải bảng điều vận danh sách hành khách đi xe Excel"
              >
                <span>📥 Xuất Excel</span>
              </button>
            </div>
          </div>

          {/* Financial & Deposit Quick Summary Strip */}
          {(() => {
            const filteredActive = sortedBookings.filter(b => b.status !== 'cancelled');
            const sumTotalMoney = filteredActive.reduce((acc, b) => acc + (b.totalPrice || 0), 0);
            const sumDepositMoney = filteredActive.reduce((acc, b) => acc + (b.depositAmount || 0), 0);
            const sumRemainingMoney = Math.max(0, sumTotalMoney - sumDepositMoney);

            return (
              <div className="bg-stone-50 border-b border-stone-200/80 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-stone-700">
                  <Calculator className="w-4 h-4 text-emerald-700" />
                  <span className="font-bold">Tổng kết danh sách đang lọc ({filteredActive.length} đơn hiệu lực / {groupedByDateAndTrip.length} ngày khởi hành):</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-4">
                  <div className="flex items-center gap-1.5 font-mono bg-white px-2.5 py-1 rounded-lg border border-stone-200 shadow-2xs">
                    <span className="text-stone-500 font-sans text-[11px]">Tổng giá vé:</span>
                    <span className="font-black text-stone-900">{sumTotalMoney.toLocaleString()}đ</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono bg-emerald-50/80 px-2.5 py-1 rounded-lg border border-emerald-200 shadow-2xs">
                    <span className="text-emerald-800 font-sans text-[11px] font-bold">Đã thu cọc:</span>
                    <span className="font-black text-emerald-900">{sumDepositMoney.toLocaleString()}đ</span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono bg-red-50/80 px-2.5 py-1 rounded-lg border border-red-200 shadow-2xs">
                    <span className="text-red-700 font-sans text-[11px] font-bold">Còn phải thu:</span>
                    <span className="font-black text-red-700">{sumRemainingMoney.toLocaleString()}đ</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {(ticketScope==="history"||ticketScope==="trash")&&sortedBookings.some(archiveEligible)&&<div className="px-4 py-3 flex flex-wrap items-center gap-2 border-b bg-stone-50"><button type="button" disabled={archiveBusy} onClick={()=>setSelectedBookingIds(sortedBookings.filter(archiveEligible).slice(0,200).map(b=>b.id))} className="min-h-[40px] px-3 border rounded-xl bg-white text-xs font-bold text-emerald-900">Chọn tất cả vé {ticketScope==="trash"?"đã xóa":"đã kết thúc"} đang lọc (tối đa 200)</button><span className="text-xs text-stone-500">{sortedBookings.filter(archiveEligible).length} vé có thể xử lý</span></div>}
          {/* Bulk actions banner if any is selected */}
          {selectedBookingIds.length > 0 && (
            <div className="p-4 bg-amber-50 border-b border-amber-100 flex flex-col sm:flex-row justify-between items-center gap-3 animate-fadeIn" id="bulk_actions_bar">
              <div className="flex items-center space-x-2 text-xs font-bold text-amber-900">
                <span className="bg-amber-600 text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px]">
                  {selectedBookingIds.length}
                </span>
                <span>đơn đặt chỗ đang được chọn để xử lý hàng loạt</span>
              </div>
              <div className="flex items-center space-x-2">
                {bulkDeleteConfirm ? (
                  <div className="flex items-center bg-white p-1 rounded-xl border border-red-200">
                    <span className="text-[10px] text-red-600 font-bold px-2">{ticketScope==="trash"?"Khôi phục":"Chuyển vào thùng rác"} {selectedBookingIds.length} vé?</span>
                    <button
                      onClick={handleBulkDeleteBookings}
                      className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-extrabold text-[10px] rounded-lg transition-all cursor-pointer"
                    >
                      {ticketScope==="trash"?"Khôi phục":"Đồng ý xóa"}
                    </button>
                    <button
                      onClick={() => setBulkDeleteConfirm(false)}
                      className="ml-1 px-2.5 py-1 text-[10px] font-bold text-stone-500 hover:text-stone-700 hover:underline cursor-pointer"
                    >
                      Hủy bỏ
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setBulkDeleteConfirm(true)}
                    className="px-3.5 py-1.5 bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 font-extrabold text-[11px] rounded-xl flex items-center space-x-1 shadow-xs cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-red-600" />
                    <span>{ticketScope==="trash"?"Khôi phục":"Xóa"} {selectedBookingIds.length} vé đã chọn</span>
                  </button>
                )}
                
                <button
                  onClick={() => setSelectedBookingIds([])}
                  className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-600 font-bold text-[11px] rounded-xl transition-colors cursor-pointer"
                >
                  Bỏ chọn tất cả
                </button>
              </div>
            </div>
          )}

          {/* Bookings Table / Cards on mobile */}
          {sortedBookings.length === 0 ? (
            <div className="p-12 text-center text-stone-400">
              <Trash2 className="w-10 h-10 mx-auto text-stone-300 stroke-1 mb-2.5" />
              <p className="text-sm font-semibold">Không tìm thấy yêu cầu đặt chỗ nào thỏa mãn bộ lọc!</p>
            </div>
          ) : (
            <>
              {/* MOBILE CARD VIEW: Designed specifically for smartphones */}
              <div className="md:hidden p-3 space-y-3 bg-stone-50/70" id="operator_bookings_mobile_list">
                {sortedBookings.map((bk, idx) => {
                  const deposit = bk.depositAmount || 0;
                  const remaining = Math.max(0, bk.totalPrice - deposit);
                  const meta = getBookingStatusMeta(bk.status, bk.paymentReported);
                  const isPendingStage = meta.canonical === "awaiting_payment" || meta.canonical === "pending_admin_confirmation" || meta.canonical === "payment_invalid";
                  const isConfirmedStage = meta.canonical === "confirmed";
                  const displayCode = (bk.ticketCode || bk.id || "").toUpperCase();

                  return (
                    <div 
                      key={`mob-bk-${bk.id || idx}`}
                      className="bg-white rounded-2xl p-4 border border-stone-200/90 shadow-xs space-y-3"
                    >
                      {/* Top Bar: Code, Date & Status */}
                      <div className="flex items-center justify-between text-xs pb-2 border-b border-stone-100">
                        <div className="flex items-center space-x-1.5 font-mono">
                          <span className="font-black text-[#1b4332]">{displayCode}</span>
                          <span className="text-stone-300">·</span>
                          <span className="text-stone-500 text-[11px] font-sans font-medium">{formatDisplayDate(bk.travelDate)} {bk.departureTime}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${meta.badgeClass}`}>
                            {meta.shortLabel}
                          </span>
                        </div>
                      </div>

                      {/* Passenger Details & Direct Call Button */}
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-black text-stone-900 text-sm leading-tight">{bk.passengerName}</h4>
                          <p className="text-xs text-stone-500 font-mono mt-0.5">{bk.passengerPhone}</p>
                        </div>
                        <a 
                          href={`tel:${bk.passengerPhone}`}
                          className="px-3 py-1.5 bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 rounded-xl text-xs font-bold flex items-center space-x-1"
                        >
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Gọi khách</span>
                        </a>
                      </div>

                      {/* Route & Vehicle Info */}
                      <div className="text-xs bg-stone-50 p-2.5 rounded-xl border border-stone-100 space-y-1">
                        <div className="flex justify-between text-stone-700">
                          <span className="font-semibold text-stone-500">Hành trình:</span>
                          <span className="font-bold text-stone-900">{bk.routeSelection || bk.accommodationName || "Mộc Châu"}</span>
                        </div>
                        <div className="flex justify-between text-stone-600 text-[11px]">
                          <span>Chỗ ngồi:</span>
                          <span className="font-bold text-emerald-800">
                            {bk.type === "private_charter"
                              ? "Bao nguyên xe · " + (normalizeCharterVehicleLabel(bk.charterVehicle) || "Xe riêng")
                              : bk.type === "limousine"
                                ? `Khách đã đặt ${bk.seatCount || bk.seatNumbers?.length || 1} chỗ Limousine`
                                : bk.seatNumbers && bk.seatNumbers.length > 0
                                  ? `Ghế: ${bk.seatNumbers.join(", ")}`
                                  : `${bk.seatCount || 1} chỗ`}
                          </span>
                        </div>
                        {bk.pickupPoint && (
                          <div className="text-[11px] text-stone-500 truncate">
                            <span className="font-semibold text-stone-600">Đón:</span> {bk.pickupPoint}
                          </div>
                        )}
                      </div>

                      {/* Financial info */}
                      <div className="flex items-center justify-between text-xs pt-1">
                        <div>
                          <span className="text-stone-400 text-[10px] block">Tổng tiền</span>
                          <span className="font-black text-stone-900 font-mono text-sm">{bk.totalPrice.toLocaleString()}đ</span>
                        </div>
                        <div className="text-right">
                          <span className="text-stone-400 text-[10px] block">Cọc / Còn thu</span>
                          <span className="text-xs font-mono">
                            <span className="text-emerald-700 font-bold">{deposit.toLocaleString()}đ</span>
                            <span className="text-stone-300 mx-1">/</span>
                            <span className="text-red-600 font-bold">{remaining.toLocaleString()}đ</span>
                          </span>
                        </div>
                      </div>

                      {/* Driver info if assigned */}
                      {bk.driverName && (
                        <div className="text-[11px] bg-blue-50/80 p-2 rounded-xl border border-blue-200 text-blue-900 flex items-center justify-between">
                          <span>🚗 Lái xe: <strong>{bk.driverName}</strong> ({bk.vehiclePlate || "QT"})</span>
                          {bk.driverPhone && (
                            <a href={`tel:${bk.driverPhone}`} className="underline font-bold text-blue-700">Gọi TX</a>
                          )}
                        </div>
                      )}

                      {archiveEligible(bk)&&<label className="flex gap-2 items-center text-xs font-bold text-stone-700"><input type="checkbox" disabled={archiveBusy} checked={selectedBookingIds.includes(bk.id)} onChange={e=>setSelectedBookingIds(prev=>e.target.checked?[...new Set([...prev,bk.id])].slice(0,200):prev.filter(id=>id!==bk.id))}/> Chọn vé</label>}
                      {/* Quick Mobile Action Buttons */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-stone-100">
                        {archiveControl(bk)}
                        {isPendingStage && (
                          <button
                            onClick={() => { setPaymentRequestBookingId(bk.id); setBookingsSubView("operations"); }}
                            className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center space-x-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Đối chiếu & Xác nhận cọc</span>
                          </button>
                        )}
                        {isConfirmedStage && (
                          <>
                            <button
                              onClick={() => handleUpdateStatus(bk.id, "completed")}
                              className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center justify-center space-x-1 cursor-pointer"
                            >
                              <span>Hoàn thành</span>
                            </button>
                            <button
                              onClick={() => handleUpdateStatus(bk.id, "no_show")}
                              className="py-2 px-2.5 bg-stone-200 hover:bg-stone-300 text-stone-800 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                            >
                              Không đến
                            </button>
                          </>
                        )}
                        {ticketScope!=="trash"&&<button
                          onClick={() => handleOpenDepositModal(bk)}
                          className="py-2 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                        >
                          Ghi chú & Cọc
                        </button>}
                        {ticketScope!=="trash"&&<button
                          onClick={() => handleUpdateStatus(bk.id, "cancelled")}
                          className="py-2 px-2.5 border border-stone-200 text-stone-500 hover:text-red-600 rounded-xl text-xs transition-colors cursor-pointer"
                          title="Hủy vé"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* DESKTOP TABLE VIEW: Visible only on md+ screens */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full min-w-[980px]">
                <thead>
                  <tr className="bg-stone-100/80 text-left border-b border-stone-200 text-[11px] text-stone-600 font-extrabold uppercase tracking-wider">
                    <th className="py-3 px-4 text-center w-12">
                      <input
                        type="checkbox"
                        disabled={archiveBusy||!sortedBookings.some(archiveEligible)}
                        checked={sortedBookings.some(archiveEligible) && sortedBookings.filter(archiveEligible).every(b => selectedBookingIds.includes(b.id))}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedBookingIds(prev => {
                              const newSelections = [...prev];
                              sortedBookings.filter(archiveEligible).slice(0,200).forEach(b => {
                                if (!newSelections.includes(b.id)) {
                                  newSelections.push(b.id);
                                }
                              });
                              return newSelections;
                            });
                          } else {
                            setSelectedBookingIds(prev => prev.filter(id => !sortedBookings.some(f => f.id === id)));
                          }
                        }}
                        className="w-4 h-4 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-4">Mã đơn & Ngày đặt</th>
                    <th className="py-3 px-6">Hành khách & Liên hệ</th>
                    <th className="py-3 px-6">Hành trình & Ngày giờ đi (ngày/tháng/năm)</th>
                    <th className="py-3 px-6 text-right">Tổng tiền & Cọc / Còn thu</th>
                    <th className="py-3 px-6">Trạng thái</th>
                    <th className="py-3 px-6 text-center">Thao tác duyệt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs text-stone-700">
                  {viewMode === "grouped" ? (
                    groupedByDateAndTrip.map((dateGroup, dIdx) => (
                      <React.Fragment key={`date-group-${dateGroup.dateISO}-${dIdx}`}>
                        {/* Level 1: Date Group Separator Banner */}
                        <tr className="bg-gradient-to-r from-[#1b4332] via-[#24553f] to-emerald-800 text-white shadow-xs">
                          <td colSpan={7} className="py-2.5 px-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <CalendarDays className="w-4 h-4 text-emerald-300" />
                                <span className="font-black text-xs uppercase tracking-wider">
                                  📅 NGÀY ĐI: {dateGroup.dayOfWeek ? `${dateGroup.dayOfWeek}, ` : ""}{dateGroup.dateDisplay}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-white/20 text-white font-bold text-[10px]">
                                  {dateGroup.bookingsCount} đơn đặt ({dateGroup.totalSeatsCount} khách/chỗ)
                                </span>
                              </div>
                              <div className="flex items-center gap-3 text-[11px] font-mono">
                                <span className="text-white/90">Tổng tiền: <strong className="text-white font-black">{dateGroup.totalRevenue.toLocaleString()}đ</strong></span>
                                <span className="text-emerald-200">Đã cọc: <strong className="font-bold">{dateGroup.totalDeposit.toLocaleString()}đ</strong></span>
                                <span className="text-amber-200">Còn thu: <strong className="font-black">{dateGroup.totalRemaining.toLocaleString()}đ</strong></span>
                              </div>
                            </div>
                          </td>
                        </tr>

                        {/* Level 2: Trip Group Separator inside Date */}
                        {dateGroup.trips.map((trip, tIdx) => (
                          <React.Fragment key={`trip-group-${dateGroup.dateISO}-${trip.tripKey}-${tIdx}`}>
                            <tr className="bg-emerald-50/90 border-y border-emerald-200 text-emerald-950">
                              <td colSpan={7} className="py-2 px-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <Clock className="w-3.5 h-3.5 text-emerald-700" />
                                    <span className="font-black text-xs text-emerald-950 bg-white px-2 py-0.5 rounded-md border border-emerald-300 shadow-2xs font-mono">
                                      ⏰ Chuyến {trip.departureTime}
                                    </span>
                                    <span className="font-extrabold text-xs text-stone-800 flex items-center gap-1">
                                      <Bus className="w-3 h-3 text-stone-500" />
                                      {trip.routeSelection}
                                    </span>
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-extrabold text-[9px] uppercase">
                                      {trip.serviceType === "limousine" ? "Limousine 9 chỗ" : trip.serviceType === "shared_car" ? "Xe Ghép 7 Chỗ" : trip.serviceType === "combo" ? "Combo Phòng" : "Thuê Riêng"}
                                    </span>

                                    {/* Lái xe phụ trách chuyến */}
                                    {trip.assignedDriverName ? (
                                      <span className="px-2 py-0.5 rounded-md bg-blue-100/90 text-blue-950 font-bold text-[10px] border border-blue-300 flex items-center gap-1">
                                        <Car className="w-3 h-3 text-blue-700" />
                                        <span>LX: <strong className="font-black text-blue-900">{trip.assignedDriverName}</strong> {trip.assignedDriverPhone ? `(${trip.assignedDriverPhone})` : ""} {trip.assignedVehiclePlate ? `• ${trip.assignedVehiclePlate}` : ""}</span>
                                        <button
                                          onClick={() => handleOpenAssignTripDriver(trip)}
                                          className="ml-1 text-[9px] underline text-blue-700 hover:text-blue-950 font-bold cursor-pointer"
                                          title="Đổi lái xe cho toàn bộ chuyến này"
                                        >
                                          Đổi
                                        </button>
                                      </span>
                                    ) : (
                                      <button
                                        onClick={() => handleOpenAssignTripDriver(trip)}
                                        className="px-2 py-0.5 rounded-md bg-white hover:bg-blue-50 text-blue-700 font-extrabold text-[10px] border border-blue-300 shadow-2xs transition-colors cursor-pointer flex items-center gap-1"
                                        title="Gán lái xe & biển số xe cho toàn bộ khách của chuyến này"
                                      >
                                        <Car className="w-3 h-3 text-blue-600" />
                                        <span>+ Phân Lái Xe Chuyến</span>
                                      </button>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-3 text-[11px] text-stone-600 font-sans flex-wrap">
                                    <span>
                                      <strong className="text-emerald-800 font-bold">{trip.bookings.length}</strong> đơn đặt
                                    </span>
                                    <span>•</span>
                                    <span>
                                      {trip.serviceType === "limousine" ? (
                                        <>Khách đã đặt <strong className="font-mono text-emerald-900">{trip.totalSeats} vé Limousine</strong></>
                                      ) : (
                                        <>Ghế: <strong className="font-mono text-emerald-900">{trip.allSeatNumbers.length > 0 ? trip.allSeatNumbers.join(", ") : `${trip.totalSeats} chỗ`}</strong></>
                                      )}
                                    </span>
                                    <span>•</span>
                                    <span className="text-red-700 font-mono font-bold">
                                      Còn thu: {trip.totalRemaining.toLocaleString()}đ
                                    </span>
                                  </div>
                                </div>
                              </td>
                            </tr>

                            {/* Booking Rows for this Trip */}
                            {trip.bookings.map((bk, bIdx) => {
                              const deposit = bk.depositAmount || 0;
                              const remaining = Math.max(0, bk.totalPrice - deposit);

                              return (
                                <tr key={bk.id ? `bk-row-${bk.id}-${bIdx}` : `bk-row-idx-${bIdx}`} className={`hover:bg-stone-50/50 transition-colors ${selectedBookingIds.includes(bk.id) ? "bg-emerald-50/20" : ""}`}>
                                  <td className="py-3.5 px-4 text-center w-12">
                                    <input
                                      type="checkbox"
                                      disabled={archiveBusy||!archiveEligible(bk)} checked={selectedBookingIds.includes(bk.id)}
                                      onChange={(e) => {
                                        if (e.target.checked) {
                                          setSelectedBookingIds(prev => [...new Set([...prev, bk.id])].slice(0,200));
                                        } else {
                                          setSelectedBookingIds(prev => prev.filter(id => id !== bk.id));
                                        }
                                      }}
                                      className="w-4 h-4 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                                    />
                                  </td>
                                  <td className="py-3.5 px-4 font-mono">
                                    <span className="font-extrabold text-[#1b4332] block">{(bk.ticketCode || bk.id || "").toUpperCase()}</span>
                                    <span className="text-[10px] text-stone-500 mt-0.5 block">Đơn ngày: {formatDisplayDate(bk.bookingDate)}</span>
                                  </td>
                                  <td className="py-3.5 px-6">
                                    <div className="space-y-1">
                                      <p className="font-extrabold text-[#111]">{bk.passengerName}</p>
                                      <p className="font-mono text-[10px] text-stone-500 flex items-center gap-0.5">
                                        <Phone className="w-3 h-3 text-stone-400" />
                                        {bk.passengerPhone}
                                      </p>
                                      <div className="flex items-center gap-1.5 pt-0.5">
                                        <a 
                                          href={`sms:${bk.passengerPhone}?body=${encodeURIComponent(`[Limousine Moc Chau] Xac nhan thanh cong ve xe #${(bk.id||'').replace('bk_','').toUpperCase()} cho quy khach ${bk.passengerName}. Chuyen ${formatDisplayDate(bk.travelDate)} luc ${bk.departureTime||''} (${bk.type === "limousine" ? `Da dat ${bk.seatCount || bk.seatNumbers?.length || 1} cho Limousine` : (bk.seatNumbers||[]).join(', ')}). Hotline: 0971050324`)}`}
                                          className="text-[9px] bg-stone-100 hover:bg-emerald-50 text-stone-600 hover:text-emerald-700 font-bold px-1.5 py-0.5 rounded border border-stone-200 transition-colors"
                                          title="Gửi SMS xác nhận đến điện thoại khách"
                                        >
                                          SMS
                                        </a>
                                        <a 
                                          href={`https://zalo.me/${bk.passengerPhone.replace(/^0/, '84')}`}
                                          target="_blank" 
                                          rel="noreferrer"
                                          className="text-[9px] bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold px-1.5 py-0.5 rounded border border-blue-200 transition-colors"
                                          title="Nhắn tin Zalo cho khách"
                                        >
                                          Zalo
                                        </a>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-6">
                                    {bk.type === "limousine" && (
                                      <div className="space-y-1">
                                        <p className="font-extrabold text-stone-800 flex items-center gap-1.5">
                                          <span className="px-1.5 py-0.5 text-[9px] bg-emerald-100 text-emerald-800 font-bold rounded-md">
                                            XE LIMOUSINE
                                          </span>
                                          <span>Tuyến: {bk.routeSelection}</span>
                                        </p>
                                        <p className="text-stone-600 font-sans text-[11px]">
                                          Ngày đi: <strong className="text-emerald-900 font-extrabold bg-emerald-50 px-1 py-0.5 rounded border border-emerald-200">{formatDisplayDate(bk.travelDate)}</strong> | Giờ: <strong className="text-stone-900 font-extrabold">{bk.departureTime}</strong>
                                        </p>
                                        <p className="text-[10px] text-emerald-700 font-bold">
                                          Khách đã đặt {bk.seatCount || bk.seatNumbers?.length || 1} chỗ Limousine
                                        </p>
                                      </div>
                                    )}
                                    {bk.type === "shared_car" && (
                                      <div className="space-y-1">
                                        <p className="font-extrabold text-stone-800 flex items-center gap-1.5">
                                          <span className="px-1.5 py-0.5 text-[9px] bg-teal-100 text-teal-800 font-bold rounded-md">
                                            XE GHÉP 7 CHỖ
                                          </span>
                                          <span>Tuyến: {bk.routeSelection}</span>
                                        </p>
                                        <p className="text-stone-600 font-sans text-[11px]">
                                          Ngày đi: <strong className="text-teal-900 font-extrabold bg-teal-50 px-1 py-0.5 rounded border border-teal-200">{formatDisplayDate(bk.travelDate)}</strong> | Giờ: <strong className="text-stone-900 font-extrabold">{bk.departureTime}</strong>
                                        </p>
                                        <p className="text-[10px] text-teal-700 font-bold">
                                          Ghế đặt: {bk.seatNumbers?.join(", ")}
                                        </p>
                                      </div>
                                    )}
                                    {bk.type === "private_charter" && (
                                      <div className="space-y-1">
                                        <p className="font-extrabold text-stone-800 flex items-center gap-1.5">
                                          <span className="px-1.5 py-0.5 text-[9px] bg-indigo-100 text-indigo-800 font-bold rounded-md">
                                            THUÊ XE RIÊNG
                                          </span>
                                          <span>Tuyến: {bk.routeSelection || "Theo yêu cầu"}</span>
                                        </p>
                                        <p className="text-stone-600 font-sans text-[11px]">
                                          Ngày đi: <strong className="text-indigo-900 font-extrabold bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{formatDisplayDate(bk.travelDate)}</strong> | Giờ: <strong className="text-stone-900 font-extrabold">{bk.departureTime || '-'}</strong>
                                        </p>
                                        <p className="text-[10px] text-indigo-700 font-bold">
                                          Loại xe / sức chứa: {bk.charterVehicle || "Xe riêng"}
                                        </p>
                                      </div>
                                    )}
                                    {bk.type === "combo" && (
                                      <div className="space-y-1">
                                        <p className="font-extrabold text-stone-800 flex items-center gap-1.5">
                                          <span className="px-1.5 py-0.5 text-[9px] bg-amber-100 text-amber-800 font-bold rounded-md">
                                            COMBO
                                          </span>
                                          <span>{bk.accommodationName}</span>
                                        </p>
                                        <p className="text-stone-500 font-sans">
                                          Loại phòng: {bk.roomTypeName} ({bk.roomQuantity} phòng x {bk.nights} đêm)
                                        </p>
                                        <p className="text-[11px] text-amber-900 font-bold">
                                          Ngày đi xe khứ hồi: <span className="bg-amber-100/80 px-1 py-0.5 rounded border border-amber-300 font-extrabold">{formatDisplayDate(bk.travelDate)}</span>
                                        </p>
                                      </div>
                                    )}
                                    <span className="text-[9px] text-stone-400 block mt-1.5">Đón: {bk.pickupPoint} ➜ Trả: {bk.dropoffPoint}</span>

                                    {/* Thông tin Lái xe phụ trách khách này */}
                                    {bk.driverName ? (
                                      <div className="mt-1.5 p-1.5 bg-blue-50/90 border border-blue-200 rounded-lg text-[10px] text-blue-950 font-medium flex items-center justify-between gap-1 flex-wrap">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                          <span className="font-black text-blue-800 flex items-center gap-1">
                                            <Car className="w-3 h-3 text-blue-700" /> Lái xe:
                                          </span>
                                          <strong className="text-blue-950 font-extrabold">{bk.driverName}</strong>
                                          {bk.driverPhone && (
                                            <a 
                                              href={`tel:${bk.driverPhone}`} 
                                              className="text-blue-700 hover:text-blue-950 underline font-mono flex items-center gap-0.5 font-bold"
                                              title="Gọi điện cho lái xe"
                                            >
                                              📞 {bk.driverPhone}
                                            </a>
                                          )}
                                          {bk.vehiclePlate && (
                                            <span className="px-1.5 py-0.2 bg-white rounded border border-blue-300 font-mono font-bold text-stone-800 text-[9px]">
                                              Biển số: {bk.vehiclePlate}
                                            </span>
                                          )}
                                        </div>
                                        <button
                                          onClick={() => handleOpenDepositModal(bk)}
                                          className="text-[9px] text-blue-700 hover:text-blue-900 font-bold underline cursor-pointer shrink-0 ml-auto"
                                          title="Đổi thông tin lái xe cho khách này"
                                        >
                                          Đổi
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="mt-1 flex items-center gap-1">
                                        <button
                                          onClick={() => handleOpenDepositModal(bk)}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-[10px] font-bold transition-colors cursor-pointer"
                                          title="Phân lái xe và biển số xe đưa đón khách này"
                                        >
                                          <Car className="w-3 h-3 text-blue-600" />
                                          <span>+ Gán Lái Xe</span>
                                        </button>
                                      </div>
                                    )}

                                    {/* Ghi chú điều hành / Nhà xe */}
                                    {bk.operatorNotes && (
                                      <div className="mt-1.5 p-1.5 bg-amber-50/90 border border-amber-200 rounded-lg text-[10px] text-amber-950 font-medium flex items-start gap-1">
                                        <span className="font-black text-amber-800 shrink-0">📌 Nhà xe:</span>
                                        <span>{bk.operatorNotes}</span>
                                      </div>
                                    )}

                                    {/* Ghi chú khách gửi */}
                                    {bk.notes && (
                                      <div className="mt-1 p-1 bg-stone-50 border border-stone-200 rounded text-[10px] text-stone-600">
                                        <span className="font-bold text-stone-700">💬 Khách dặn:</span> {bk.notes}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-6 text-right font-mono">
                                    <div className="space-y-1">
                                      <div className="font-black text-xs text-stone-900">
                                        {bk.totalPrice.toLocaleString()}đ
                                      </div>
                                      
                                      {/* Tiền đã cọc */}
                                      <div>
                                        {deposit > 0 ? (
                                          <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                            Đã cọc: {deposit.toLocaleString()}đ
                                          </span>
                                        ) : (
                                          <span className="inline-block px-1.5 py-0.5 rounded bg-stone-100 text-stone-500 text-[10px]">
                                            Chưa cọc: 0đ
                                          </span>
                                        )}
                                      </div>

                                      {/* Còn phải thu */}
                                      {remaining <= 0 ? (
                                        <span className="block text-[10px] font-extrabold text-emerald-700">
                                          ✓ Đã thu đủ
                                        </span>
                                      ) : (
                                        <span className="block text-[11px] font-black text-red-600">
                                          Còn thu: {remaining.toLocaleString()}đ
                                        </span>
                                      )}

                                      {/* Nút bấm mở pop-up sửa nhanh cọc & ghi chú & lái xe */}
                                      <button
                                        onClick={() => handleOpenDepositModal(bk)}
                                        className="mt-1 inline-flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800 hover:underline font-bold transition-colors cursor-pointer"
                                        title="Cập nhật lái xe, tiền cọc, số tiền phải thu và ghi chú điều hành"
                                      >
                                        <Edit3 className="w-2.5 h-2.5" />
                                        <span>Sửa cọc / Lái xe</span>
                                      </button>
                                    </div>
                                  </td>
                                  <td className="py-3.5 px-6">
                                    {(() => {
                                      const meta = getBookingStatusMeta(bk.status, bk.paymentReported);
                                      return (
                                        <span className={`px-2 py-1 rounded-full font-bold text-[10px] inline-block text-center ${meta.badgeClass}`}>
                                          {meta.shortLabel}
                                        </span>
                                      );
                                    })()}
                                  </td>
                                  <td className="py-3.5 px-6">
                                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                                      {(() => {
                                        const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
                                        if (canonical === "awaiting_payment" || canonical === "pending_admin_confirmation" || canonical === "payment_invalid") {
                                          return (
                                            <>
                                              <button
                                                onClick={() => { setPaymentRequestBookingId(bk.id); setBookingsSubView("operations"); }}
                                                className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[10px] uppercase transition-all flex items-center gap-1 cursor-pointer"
                                                title="Mở bảng đối chiếu ngân hàng & xác nhận cọc"
                                              >
                                                <Check className="w-3.5 h-3.5" />
                                                Đối chiếu cọc
                                              </button>
                                              <button
                                                onClick={() => handleUpdateStatus(bk.id, "cancelled")}
                                                className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-lg font-bold text-[10px] uppercase transition-all flex items-center gap-1 cursor-pointer"
                                                title="Hủy chuyến giữ chỗ này"
                                              >
                                                <X className="w-3.5 h-3.5" />
                                                Hủy Đơn
                                              </button>
                                            </>
                                          );
                                        }
                                        if (canonical === "confirmed") {
                                          return (
                                            <>
                                              <button
                                                onClick={() => handleUpdateStatus(bk.id, "completed")}
                                                className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[10px] font-bold cursor-pointer transition-colors"
                                                title="Đánh dấu chuyến đi đã hoàn thành"
                                              >
                                                Hoàn thành
                                              </button>
                                              <button
                                                onClick={() => handleUpdateStatus(bk.id, "no_show")}
                                                className="px-2 py-1 bg-stone-200 hover:bg-stone-300 text-stone-800 rounded-md text-[10px] font-bold cursor-pointer"
                                                title="Khách không đến đi xe (không tính doanh thu hoàn thành)"
                                              >
                                                Không đến
                                              </button>
                                              <button
                                                disabled={archiveBusy} onClick={() => void cancelAndArchive(bk)}
                                                className="px-2 py-1 border border-stone-200 text-stone-500 rounded-md hover:text-red-600 hover:border-red-200 text-[10px] cursor-pointer"
                                                title="Xử lý hủy/bảo lưu theo chính sách"
                                              >
                                                Hủy / Bảo lưu
                                              </button>
                                            </>
                                          );
                                        }
                                        if (canonical === "completed") {
                                          return (
                                            <button
                                              onClick={() => handleUpdateStatus(bk.id, "confirmed")}
                                              className="px-2 py-1 border border-stone-200 text-stone-500 rounded-md hover:text-[#1b4332] hover:bg-emerald-50 text-[10px] cursor-pointer"
                                              title="Khôi phục trạng thái Đã xác nhận"
                                            >
                                              Khôi phục 'Xác nhận'
                                            </button>
                                          );
                                        }
                                        return null;
                                      })()}
                                      
                                      {archiveControl(bk)}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </React.Fragment>
                        ))}
                      </React.Fragment>
                    ))
                  ) : (
                    sortedBookings.map((bk, idx) => {
                      const deposit = bk.depositAmount || 0;
                      const remaining = Math.max(0, bk.totalPrice - deposit);

                      return (
                        <tr key={bk.id ? `bk-flat-${bk.id}-${idx}` : `bk-flat-idx-${idx}`} className={`hover:bg-stone-50/50 transition-colors ${selectedBookingIds.includes(bk.id) ? "bg-emerald-50/20" : ""}`}>
                          <td className="py-3.5 px-4 text-center w-12">
                            <input
                              type="checkbox"
                              disabled={archiveBusy||!archiveEligible(bk)} checked={selectedBookingIds.includes(bk.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedBookingIds(prev => [...new Set([...prev, bk.id])].slice(0,200));
                                } else {
                                  setSelectedBookingIds(prev => prev.filter(id => id !== bk.id));
                                }
                              }}
                              className="w-4 h-4 text-emerald-600 border-stone-300 rounded focus:ring-emerald-500 cursor-pointer"
                            />
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            <span className="font-extrabold text-[#1b4332] block">{(bk.ticketCode || bk.id || "").toUpperCase()}</span>
                            <span className="text-[10px] text-stone-500 mt-0.5 block">Đơn ngày: {formatDisplayDate(bk.bookingDate)}</span>
                          </td>
                          <td className="py-3.5 px-6">
                            <div className="space-y-1">
                              <p className="font-extrabold text-[#111]">{bk.passengerName}</p>
                              <p className="font-mono text-[10px] text-stone-500 flex items-center gap-0.5">
                                <Phone className="w-3 h-3 text-stone-400" />
                                {bk.passengerPhone}
                              </p>
                              <div className="flex items-center gap-1.5 pt-0.5">
                                <a 
                                  href={`sms:${bk.passengerPhone}?body=${encodeURIComponent(`[Limousine Moc Chau] Xac nhan thanh cong ve xe #${(bk.id||'').replace('bk_','').toUpperCase()} cho quy khach ${bk.passengerName}. Chuyen ${formatDisplayDate(bk.travelDate)} luc ${bk.departureTime||''} (${bk.type === "limousine" ? `Da dat ${bk.seatCount || bk.seatNumbers?.length || 1} cho Limousine` : (bk.seatNumbers||[]).join(', ')}). Hotline: 0971050324`)}`}
                                  className="text-[9px] bg-stone-100 hover:bg-emerald-50 text-stone-600 hover:text-emerald-700 font-bold px-1.5 py-0.5 rounded border border-stone-200 transition-colors"
                                  title="Gửi SMS xác nhận đến điện thoại khách"
                                >
                                  SMS
                                </a>
                                <a 
                                  href={`https://zalo.me/${bk.passengerPhone.replace(/^0/, '84')}`}
                                  target="_blank" 
                                  rel="noreferrer"
                                  className="text-[9px] bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold px-1.5 py-0.5 rounded border border-blue-200 transition-colors"
                                  title="Nhắn tin Zalo cho khách"
                                >
                                  Zalo
                                </a>
                              </div>
                            </div>
                          </td>
                          <td className="py-3.5 px-6">
                            {bk.type === "limousine" && (
                              <div className="space-y-1">
                                <p className="font-extrabold text-stone-800 flex items-center gap-1.5">
                                  <span className="px-1.5 py-0.5 text-[9px] bg-emerald-100 text-emerald-800 font-bold rounded-md">
                                    XE LIMOUSINE
                                  </span>
                                  <span>Tuyến: {bk.routeSelection}</span>
                                </p>
                                <p className="text-stone-600 font-sans text-[11px]">
                                  Ngày đi: <strong className="text-emerald-900 font-extrabold bg-emerald-50 px-1 py-0.5 rounded border border-emerald-200">{formatDisplayDate(bk.travelDate)}</strong> | Giờ: <strong className="text-stone-900 font-extrabold">{bk.departureTime}</strong>
                                </p>
                                        <p className="text-[10px] text-emerald-700 font-bold">
                                          Khách đã đặt {bk.seatCount || bk.seatNumbers?.length || 1} chỗ Limousine
                                        </p>
                              </div>
                            )}
                            {bk.type === "shared_car" && (
                              <div className="space-y-1">
                                <p className="font-extrabold text-stone-800 flex items-center gap-1.5">
                                  <span className="px-1.5 py-0.5 text-[9px] bg-teal-100 text-teal-800 font-bold rounded-md">
                                    XE GHÉP 7 CHỖ
                                  </span>
                                  <span>Tuyến: {bk.routeSelection}</span>
                                </p>
                                <p className="text-stone-600 font-sans text-[11px]">
                                  Ngày đi: <strong className="text-teal-900 font-extrabold bg-teal-50 px-1 py-0.5 rounded border border-teal-200">{formatDisplayDate(bk.travelDate)}</strong> | Giờ: <strong className="text-stone-900 font-extrabold">{bk.departureTime}</strong>
                                </p>
                                <p className="text-[10px] text-teal-700 font-bold">
                                  Ghế đặt: {bk.seatNumbers?.join(", ")}
                                </p>
                              </div>
                            )}
                            {bk.type === "private_charter" && (
                              <div className="space-y-1">
                                <p className="font-extrabold text-stone-800 flex items-center gap-1.5">
                                  <span className="px-1.5 py-0.5 text-[9px] bg-indigo-100 text-indigo-800 font-bold rounded-md">
                                    THUÊ XE RIÊNG
                                  </span>
                                  <span>Tuyến: {bk.routeSelection || "Theo yêu cầu"}</span>
                                </p>
                                <p className="text-stone-600 font-sans text-[11px]">
                                  Ngày đi: <strong className="text-indigo-900 font-extrabold bg-indigo-50 px-1 py-0.5 rounded border border-indigo-200">{formatDisplayDate(bk.travelDate)}</strong> | Giờ: <strong className="text-stone-900 font-extrabold">{bk.departureTime || '-'}</strong>
                                </p>
                                <p className="text-[10px] text-indigo-700 font-bold">
                                  Sức chứa: {bk.seatCount || "7"} chỗ
                                </p>
                              </div>
                            )}
                            {bk.type === "combo" && (
                              <div className="space-y-1">
                                <p className="font-extrabold text-stone-800 flex items-center gap-1.5">
                                  <span className="px-1.5 py-0.5 text-[9px] bg-amber-100 text-amber-800 font-bold rounded-md">
                                    COMBO
                                  </span>
                                  <span>{bk.accommodationName}</span>
                                </p>
                                <p className="text-stone-500 font-sans">
                                  Loại phòng: {bk.roomTypeName} ({bk.roomQuantity} phòng x {bk.nights} đêm)
                                </p>
                                <p className="text-[11px] text-amber-900 font-bold">
                                  Ngày đi xe khứ hồi: <span className="bg-amber-100/80 px-1 py-0.5 rounded border border-amber-300 font-extrabold">{formatDisplayDate(bk.travelDate)}</span>
                                </p>
                              </div>
                            )}
                            <span className="text-[9px] text-stone-400 block mt-1.5">Đón: {bk.pickupPoint} ➜ Trả: {bk.dropoffPoint}</span>

                            {/* Thông tin Lái xe phụ trách khách này */}
                            {bk.driverName ? (
                              <div className="mt-1.5 p-1.5 bg-blue-50/90 border border-blue-200 rounded-lg text-[10px] text-blue-950 font-medium flex items-center justify-between gap-1 flex-wrap">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-black text-blue-800 flex items-center gap-1">
                                    <Car className="w-3 h-3 text-blue-700" /> Lái xe:
                                  </span>
                                  <strong className="text-blue-950 font-extrabold">{bk.driverName}</strong>
                                  {bk.driverPhone && (
                                    <a 
                                      href={`tel:${bk.driverPhone}`} 
                                      className="text-blue-700 hover:text-blue-950 underline font-mono flex items-center gap-0.5 font-bold"
                                      title="Gọi điện cho lái xe"
                                    >
                                      📞 {bk.driverPhone}
                                    </a>
                                  )}
                                  {bk.vehiclePlate && (
                                    <span className="px-1.5 py-0.2 bg-white rounded border border-blue-300 font-mono font-bold text-stone-800 text-[9px]">
                                      Biển số: {bk.vehiclePlate}
                                    </span>
                                  )}
                                </div>
                                <button
                                  onClick={() => handleOpenDepositModal(bk)}
                                  className="text-[9px] text-blue-700 hover:text-blue-900 font-bold underline cursor-pointer shrink-0 ml-auto"
                                  title="Đổi thông tin lái xe cho khách này"
                                >
                                  Đổi
                                </button>
                              </div>
                            ) : (
                              <div className="mt-1 flex items-center gap-1">
                                <button
                                  onClick={() => handleOpenDepositModal(bk)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-[10px] font-bold transition-colors cursor-pointer"
                                  title="Phân lái xe và biển số xe đưa đón khách này"
                                >
                                  <Car className="w-3 h-3 text-blue-600" />
                                  <span>+ Gán Lái Xe</span>
                                </button>
                              </div>
                            )}

                            {/* Ghi chú điều hành / Nhà xe */}
                            {bk.operatorNotes && (
                              <div className="mt-1.5 p-1.5 bg-amber-50/90 border border-amber-200 rounded-lg text-[10px] text-amber-950 font-medium flex items-start gap-1">
                                <span className="font-black text-amber-800 shrink-0">📌 Nhà xe:</span>
                                <span>{bk.operatorNotes}</span>
                              </div>
                            )}

                            {/* Ghi chú khách gửi */}
                            {bk.notes && (
                              <div className="mt-1 p-1 bg-stone-50 border border-stone-200 rounded text-[10px] text-stone-600">
                                <span className="font-bold text-stone-700">💬 Khách dặn:</span> {bk.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-6 text-right font-mono">
                            <div className="space-y-1">
                              <div className="font-black text-xs text-stone-900">
                                {bk.totalPrice.toLocaleString()}đ
                              </div>
                              
                              {/* Tiền đã cọc */}
                              <div>
                                {deposit > 0 ? (
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                                    Đã cọc: {deposit.toLocaleString()}đ
                                  </span>
                                ) : (
                                  <span className="inline-block px-1.5 py-0.5 rounded bg-stone-100 text-stone-500 text-[10px]">
                                    Chưa cọc: 0đ
                                  </span>
                                )}
                              </div>

                              {/* Còn phải thu */}
                              {remaining <= 0 ? (
                                <span className="block text-[10px] font-extrabold text-emerald-700">
                                  ✓ Đã thu đủ
                                </span>
                              ) : (
                                <span className="block text-[11px] font-black text-red-600">
                                  Còn thu: {remaining.toLocaleString()}đ
                                </span>
                              )}

                              {/* Nút bấm mở pop-up sửa nhanh cọc & ghi chú */}
                              <button
                                onClick={() => handleOpenDepositModal(bk)}
                                className="mt-1 inline-flex items-center gap-1 text-[10px] text-blue-600 hover:text-blue-800 hover:underline font-bold transition-colors cursor-pointer"
                                title="Cập nhật lái xe, tiền cọc, số tiền phải thu và ghi chú điều hành"
                              >
                                <Edit3 className="w-2.5 h-2.5" />
                                <span>Sửa cọc / Lái xe</span>
                              </button>
                            </div>
                          </td>
                          <td className="py-3.5 px-6">
                            {(() => {
                              const meta = getBookingStatusMeta(bk.status, bk.paymentReported);
                              return (
                                <span className={`px-2 py-1 rounded-full font-bold text-[10px] inline-block text-center ${meta.badgeClass}`}>
                                  {meta.shortLabel}
                                </span>
                              );
                            })()}
                          </td>
                          <td className="py-3.5 px-6">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              {(() => {
                                const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
                                if (canonical === "awaiting_payment" || canonical === "pending_admin_confirmation" || canonical === "payment_invalid") {
                                  return (
                                    <>
                                      <button
                                        onClick={() => { setPaymentRequestBookingId(bk.id); setBookingsSubView("operations"); }}
                                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-[10px] uppercase transition-all flex items-center gap-1 cursor-pointer"
                                        title="Mở bảng đối chiếu ngân hàng & xác nhận cọc"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                        Đối chiếu cọc
                                      </button>
                                      <button
                                        onClick={() => handleUpdateStatus(bk.id, "cancelled")}
                                        className="px-2.5 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-lg font-bold text-[10px] uppercase transition-all flex items-center gap-1 cursor-pointer"
                                        title="Hủy chuyến giữ chỗ này"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                        Hủy Đơn
                                      </button>
                                    </>
                                  );
                                }
                                if (canonical === "confirmed") {
                                  return (
                                    <>
                                      <button
                                        onClick={() => handleUpdateStatus(bk.id, "completed")}
                                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-[10px] font-bold cursor-pointer transition-colors"
                                        title="Đánh dấu chuyến đi đã hoàn thành"
                                      >
                                        Hoàn thành
                                      </button>
                                      <button
                                        onClick={() => handleUpdateStatus(bk.id, "no_show")}
                                        className="px-2 py-1 bg-stone-200 hover:bg-stone-300 text-stone-800 rounded-md text-[10px] font-bold cursor-pointer"
                                        title="Khách không đến đi xe"
                                      >
                                        Không đến
                                      </button>
                                      <button
                                        disabled={archiveBusy} onClick={() => void cancelAndArchive(bk)}
                                        className="px-2 py-1 border border-stone-200 text-stone-500 rounded-md hover:text-red-600 hover:border-red-200 text-[10px] cursor-pointer"
                                        title="Xử lý hủy/bảo lưu"
                                      >
                                        Hủy / Bảo lưu
                                      </button>
                                    </>
                                  );
                                }
                                if (canonical === "completed") {
                                  return (
                                    <button
                                      onClick={() => handleUpdateStatus(bk.id, "confirmed")}
                                      className="px-2 py-1 border border-stone-200 text-stone-500 rounded-md hover:text-[#1b4332] hover:bg-emerald-50 text-[10px] cursor-pointer"
                                      title="Khôi phục trạng thái Đã xác nhận"
                                    >
                                      Khôi phục 'Xác nhận'
                                    </button>
                                  );
                                }
                                return null;
                              })()}
                              
                              {archiveControl(bk)}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
        </div>
          )}
          </>}

      {/* Quick Deposit & Operator Notes Modal */}
          {editingDepositBooking && (
            <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[120] animate-fade-in text-left">
              <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-stone-200 flex flex-col animate-scale-up">
                <div className="bg-[#1b4332] text-white p-5 relative">
                  <button 
                    onClick={() => setEditingDepositBooking(null)}
                    className="absolute top-4 right-4 text-white/80 hover:text-white bg-white/10 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold cursor-pointer transition-colors"
                  >
                    ✕
                  </button>
                  <div className="flex items-center gap-2">
                    <Banknote className="w-5 h-5 text-emerald-400" />
                    <span className="text-[10px] bg-emerald-400 text-stone-950 font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      QUẢN LÝ TIỀN CỌC & GHI CHÚ
                    </span>
                  </div>
                  <h3 className="text-lg font-black tracking-tight mt-2 text-white">
                    Vé #{editingDepositBooking.id.replace("bk_", "").toUpperCase()} - {editingDepositBooking.passengerName}
                  </h3>
                  <p className="text-emerald-100 text-xs mt-0.5">
                    SĐT: <strong className="text-white">{editingDepositBooking.passengerPhone}</strong> | Tuyến: {editingDepositBooking.routeSelection || editingDepositBooking.accommodationName || "Xe riêng"} ({editingDepositBooking.travelDate} lúc {editingDepositBooking.departureTime || '-'})
                  </p>
                </div>

                <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                  {/* Financial calculation box */}
                  <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200 space-y-3">
                    <div className="flex justify-between items-center text-xs pb-2 border-b border-stone-200">
                      <span className="text-stone-500 font-bold uppercase tracking-wider text-[10px]">Tổng tiền vé:</span>
                      <span className="font-black text-sm text-stone-900 font-mono">
                        {editingDepositBooking.totalPrice.toLocaleString()}đ
                      </span>
                    </div>

                    {/* Deposit amount input */}
                    <div className="space-y-1.5">
                      <label className="text-[11px] font-extrabold text-stone-700 flex items-center justify-between">
                        <span>💰 Khách đã đặt cọc (VNĐ):</span>
                        <span className="text-[10px] font-bold text-emerald-700 font-mono">
                          {Number(editDepositAmount || 0).toLocaleString()}đ
                        </span>
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min={0}
                          step={10000}
                          max={editingDepositBooking.totalPrice}
                          value={editDepositAmount}
                          onChange={(e) => setEditDepositAmount(Number(e.target.value) || 0)}
                          placeholder="Nhập số tiền khách đã cọc..."
                          className="w-full px-3.5 py-2.5 bg-white border border-stone-300 rounded-xl font-mono text-sm font-extrabold text-stone-800 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 disabled:bg-stone-100 disabled:text-stone-500 disabled:cursor-not-allowed"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-stone-400">
                          VNĐ
                        </span>
                      </div>

                      {<>
                      {/* Quick preset buttons */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditDepositAmount(0)}
                          className="px-2 py-1 bg-stone-200 hover:bg-stone-300 text-stone-700 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          Chưa cọc (0đ)
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditDepositAmount(200000)}
                          className="px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          200.000đ
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditDepositAmount(300000)}
                          className="px-2 py-1 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          300.000đ
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditDepositAmount(Math.round(editingDepositBooking.totalPrice * 0.5))}
                          className="px-2 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          50% ({Math.round(editingDepositBooking.totalPrice * 0.5).toLocaleString()}đ)
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditDepositAmount(editingDepositBooking.totalPrice)}
                          className="px-2 py-1 bg-blue-100 hover:bg-blue-200 text-blue-900 rounded-lg text-[10px] font-bold transition-colors cursor-pointer"
                        >
                          Thu đủ 100% ({editingDepositBooking.totalPrice.toLocaleString()}đ)
                        </button>
                      </div>
                      </>}
                      {editingDepositBooking.ticketCode && ["confirmed", "completed"].includes(normalizeBookingStatus(editingDepositBooking.status, editingDepositBooking.paymentReported)) && (
                        <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-3">
                          <p className="text-[11px] font-bold text-amber-900">Vé đã xác nhận: bạn vẫn có thể điều chỉnh tiền cọc. Hệ thống sẽ giữ giao dịch cũ và ghi thêm bút toán chênh lệch vào sổ tài chính.</p>
                          <label className="block text-[11px] font-black text-amber-950">Lý do điều chỉnh tiền cọc</label>
                          <textarea value={editDepositAdjustmentReason} onChange={e=>setEditDepositAdjustmentReason(e.target.value)} rows={2} maxLength={500} placeholder="VD: Đối chiếu lại sao kê, khách thực tế đã chuyển 800.000đ..." className="w-full rounded-lg border border-amber-300 bg-white p-2.5 text-xs"/>
                        </div>
                      )}
                    </div>

                    {editingDepositBooking.ticketCode && !["confirmed", "completed"].includes(normalizeBookingStatus(editingDepositBooking.status, editingDepositBooking.paymentReported)) && <div className="space-y-1.5"><label className="block text-xs font-black text-emerald-900">Mã giao dịch ngân hàng</label><input value={editTransactionCode} onChange={e=>setEditTransactionCode(e.target.value)} placeholder="Mã giao dịch thực tế" className="w-full rounded-xl border p-3 text-sm"/><label className="flex gap-2 items-start text-xs font-bold text-emerald-900"><input type="checkbox" checked={editManualVerified} onChange={e=>setEditManualVerified(e.target.checked)}/> Tôi đã đối chiếu tiền thực nhận. Nếu không có mã ngân hàng, dùng mã đối soát nội bộ.</label><p className="text-xs text-amber-800">Chỉ xác nhận sau khi đối chiếu tiền đã vào tài khoản. Phân xe/lái xe được thực hiện ở mục điều phối.</p></div>}
                    {/* Remaining Calculation Preview */}
                    <div className="pt-2 border-t border-stone-200 flex justify-between items-center">
                      <div>
                        <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                          Số tiền còn phải thu:
                        </span>
                        <span className="text-[10px] text-stone-400">
                          (Tài xế/Phụ xe thu khi khách lên xe)
                        </span>
                      </div>
                      <div className="text-right">
                        {Math.max(0, editingDepositBooking.totalPrice - (Number(editDepositAmount) || 0)) <= 0 ? (
                          <span className="inline-block px-2 py-1 bg-emerald-100 text-emerald-800 font-extrabold text-xs rounded-lg">
                            ✓ ĐÃ THU ĐỦ 100%
                          </span>
                        ) : (
                          <span className="font-black text-base text-red-600 font-mono">
                            {Math.max(0, editingDepositBooking.totalPrice - (Number(editDepositAmount) || 0)).toLocaleString()}đ
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* LÁI XE & BIỂN SỐ XE PHỤ TRÁCH KHÁCH NÀY */}
                  <div className={editingDepositBooking.ticketCode ? "hidden" : "bg-blue-50/70 rounded-2xl p-4 border border-blue-200 space-y-3"}>
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-black text-blue-950 flex items-center gap-1.5 uppercase tracking-wide">
                        <Car className="w-4 h-4 text-blue-700" />
                        Phân Lái Xe & Xe Đón Khách
                      </label>
                      <span className="text-[10px] text-blue-700 font-medium">Chọn nhanh bên dưới hoặc tự điền</span>
                    </div>

                    {/* Quick selection chips for drivers */}
                    <div className="flex flex-wrap gap-1.5">
                      {drivers.map((dr, idx) => (
                        <button
                          key={`dr-chip-${dr.id || idx}`}
                          type="button"
                          onClick={() => {
                            setEditDriverName(dr.name);
                            setEditDriverPhone(dr.phone);
                            setEditVehiclePlate(dr.plate);
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-blue-100 text-blue-900 border border-blue-300 rounded-lg text-[10px] font-bold transition-all shadow-2xs cursor-pointer text-left"
                        >
                          🚗 <strong>{dr.name}</strong> • {dr.plate}
                        </button>
                      ))}
                      {(editDriverName || editDriverPhone || editVehiclePlate) && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditDriverName("");
                            setEditDriverPhone("");
                            setEditVehiclePlate("");
                          }}
                          className="px-2 py-1 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-lg text-[10px] font-bold cursor-pointer"
                        >
                          Xóa phân công
                        </button>
                      )}
                    </div>

                    {/* Inputs for driver details */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <div>
                        <label className="text-[10px] font-bold text-stone-600 block mb-0.5">Tên lái xe</label>
                        <input
                          type="text"
                          value={editDriverName}
                          onChange={(e) => setEditDriverName(e.target.value)}
                          placeholder="VD: Anh Hải"
                          className="w-full px-3 py-2 bg-white border border-blue-200 rounded-xl text-xs font-bold text-stone-800 focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-stone-600 block mb-0.5">SĐT lái xe</label>
                        <input
                          type="text"
                          value={editDriverPhone}
                          onChange={(e) => setEditDriverPhone(e.target.value)}
                          placeholder="VD: 0971050324"
                          className="w-full px-3 py-2 bg-white border border-blue-200 rounded-xl text-xs font-mono font-bold text-stone-800 focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-bold text-stone-600 block mb-0.5">Biển số xe</label>
                        <input
                          type="text"
                          value={editVehiclePlate}
                          onChange={(e) => setEditVehiclePlate(e.target.value)}
                          placeholder="VD: 26F-008.88"
                          className="w-full px-3 py-2 bg-white border border-blue-200 rounded-xl text-xs font-mono font-bold text-stone-800 focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Operator Notes Field */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-extrabold text-stone-700 flex items-center justify-between">
                      <span className="flex items-center gap-1">
                        <FileText className="w-3.5 h-3.5 text-stone-500" />
                        Ghi chú nội bộ nhà xe / Điều hành:
                      </span>
                    </label>
                    <textarea
                      rows={3}
                      value={editOperatorNotes}
                      onChange={(e) => setEditOperatorNotes(e.target.value)}
                      placeholder="VD: Đã nhận cọc 200k qua VCB. Lái xe đón khách tại BigC Thăng Long..."
                      className="w-full p-3 bg-white border border-stone-300 rounded-xl text-xs text-stone-800 placeholder-stone-400 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600"
                    />

                    {/* Quick template snippets */}
                    <div className="flex flex-wrap gap-1 pt-1">
                      {[
                        "Thu tiền tại xe",
                        "Đã cọc qua VCB",
                        "Đã cọc qua Momo",
                        "Khách dặn gọi trước 30p",
                        "Đã gửi vé qua Zalo",
                        "Đã báo lái xe"
                      ].map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            setEditOperatorNotes(prev => prev ? `${prev}, ${tag}` : tag);
                          }}
                          className="px-2 py-0.5 bg-stone-100 hover:bg-stone-200 text-stone-600 rounded-md text-[10px] font-medium transition-colors cursor-pointer"
                        >
                          + {tag}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Customer original notes (if any) */}
                  {editingDepositBooking.notes && (
                    <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs">
                      <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                        Ghi chú của khách khi đặt vé trực tuyến:
                      </span>
                      <p className="text-stone-700 italic mt-0.5 font-sans">
                        "{editingDepositBooking.notes}"
                      </p>
                    </div>
                  )}

                  {/* Action buttons */}
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      disabled={isSavingDepositNotes}
                      onClick={handleSaveDepositAndNotes}
                      className="flex-1 bg-[#1b4332] hover:bg-emerald-800 text-white py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-colors shadow-md shadow-emerald-900/10 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      {isSavingDepositNotes ? "Đang lưu..." : "Lưu Thông Tin Lái Xe & Tiền Cọc"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingDepositBooking(null)}
                      className="px-4 bg-stone-100 hover:bg-stone-200 text-stone-700 py-3 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TRIP LEVEL DRIVER ASSIGNMENT MODAL (BATCH ASSIGNMENT) */}
          {assigningTripGroup && (
            <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-[120] animate-fade-in text-left">
              <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-stone-200 flex flex-col animate-scale-up">
                <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white p-5 relative">
                  <button 
                    onClick={() => setAssigningTripGroup(null)}
                    className="absolute top-4 right-4 text-white/80 hover:text-white bg-white/10 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold cursor-pointer transition-colors"
                  >
                    ✕
                  </button>
                  <div className="flex items-center gap-2">
                    <Car className="w-5 h-5 text-blue-300" />
                    <span className="text-[10px] bg-blue-400 text-blue-950 font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                      PHÂN LÁI XE TOÀN BỘ CHUYẾN
                    </span>
                  </div>
                  <h3 className="text-lg font-black tracking-tight mt-2 text-white">
                    Chuyến {assigningTripGroup.departureTime} • {assigningTripGroup.routeSelection}
                  </h3>
                  <p className="text-blue-200 text-xs mt-0.5">
                    Áp dụng lái xe & biển số xe cho <strong>{assigningTripGroup.bookings.length} vé đặt</strong> ({assigningTripGroup.serviceType === "limousine" ? `${assigningTripGroup.totalSeats} chỗ Limousine` : assigningTripGroup.allSeatNumbers.length > 0 ? assigningTripGroup.allSeatNumbers.join(", ") : `${assigningTripGroup.totalSeats} khách`})
                  </p>
                </div>

                <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
                  {/* Select from fleet chips */}
                  <div className="space-y-2">
                    <label className="text-xs font-black text-stone-700 uppercase tracking-wide flex items-center justify-between">
                      <span>Chọn nhanh lái xe trong đội xe:</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {drivers.map((dr, idx) => (
                        <button
                          key={`trip-dr-${dr.id || idx}`}
                          type="button"
                          onClick={() => {
                            setTripDriverName(dr.name);
                            setTripDriverPhone(dr.phone);
                            setTripVehiclePlate(dr.plate);
                          }}
                          className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                            tripDriverName === dr.name 
                              ? "bg-blue-100 border-blue-600 text-blue-950 ring-2 ring-blue-500/20" 
                              : "bg-stone-50 hover:bg-blue-50/50 border-stone-200 text-stone-800"
                          }`}
                        >
                          <div className="font-black text-xs text-blue-900 flex items-center justify-between">
                            <span>🚗 {dr.name}</span>
                            <span className="text-[10px] bg-white px-1.5 py-0.5 rounded border border-stone-200 font-mono">{dr.plate}</span>
                          </div>
                          <p className="text-[11px] text-stone-500 font-mono mt-0.5">SĐT: {dr.phone}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Manual / custom edit */}
                  <div className="bg-stone-50 p-4 rounded-2xl border border-stone-200 space-y-3">
                    <span className="text-[11px] font-extrabold text-stone-700 block uppercase tracking-wider">
                      Hoặc tùy chỉnh thông tin tài xế chuyến:
                    </span>
                    <div className="space-y-2">
                      <div>
                        <label className="text-[10px] font-bold text-stone-600 block mb-0.5">Họ tên lái xe:</label>
                        <input
                          type="text"
                          value={tripDriverName}
                          onChange={(e) => setTripDriverName(e.target.value)}
                          placeholder="VD: Anh Hải"
                          className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-bold text-stone-800 focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-stone-600 block mb-0.5">Số điện thoại:</label>
                          <input
                            type="text"
                            value={tripDriverPhone}
                            onChange={(e) => setTripDriverPhone(e.target.value)}
                            placeholder="VD: 0971050324"
                            className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-mono font-bold text-stone-800 focus:outline-none focus:border-blue-600"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-stone-600 block mb-0.5">Biển số xe:</label>
                          <input
                            type="text"
                            value={tripVehiclePlate}
                            onChange={(e) => setTripVehiclePlate(e.target.value)}
                            placeholder="VD: 26F-008.88"
                            className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs font-mono font-bold text-stone-800 focus:outline-none focus:border-blue-600"
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* List of bookings to be updated */}
                  <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-200">
                    <span className="text-[10px] font-bold text-blue-900 uppercase block mb-1">
                      Danh sách {assigningTripGroup.bookings.length} khách trên chuyến sẽ được gán:
                    </span>
                    <div className="space-y-1 max-h-28 overflow-y-auto">
                      {assigningTripGroup.bookings.map((b, idx) => (
                        <div key={`trip-bk-item-${idx}`} className="text-[11px] text-stone-700 flex justify-between">
                          <span>• <strong>{b.passengerName}</strong> ({b.passengerPhone})</span>
                          <span className="font-mono text-emerald-800 font-bold">{b.type === "limousine" ? `${b.seatCount || b.seatNumbers?.length || 1} chỗ Limousine` : b.seatNumbers?.join(", ") || `${b.seatCount || 1} chỗ`}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      disabled={isSavingDepositNotes}
                      onClick={handleSaveTripDriver}
                      className="flex-1 bg-blue-700 hover:bg-blue-800 text-white py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-colors shadow-md shadow-blue-900/10 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      {isSavingDepositNotes ? "Đang cập nhật..." : `Gán Cho Toàn Bộ ${assigningTripGroup.bookings.length} Vé`}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAssigningTripGroup(null)}
                      className="px-4 bg-stone-100 hover:bg-stone-200 text-stone-700 py-3 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      Đóng
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
      {panelTab === "seatLock" && (
        /* TAB 2: SEAT LOCK CONTROL PANEL FOR TRIPS */
        <div className="bg-white rounded-2xl shadow-sm border border-stone-100 p-6 sm:p-8" id="seat_locker_manager_section">
          <div className="max-w-3xl mx-auto">
            <h3 className="text-lg font-black text-stone-800 flex items-center gap-2">
              <Lock className="w-5 h-5 text-emerald-600" />
              Khóa Vé Chỗ Ngồi Cho Từng Chuyến Đi Cố Định
            </h3>
            <p className="text-xs text-stone-500 mt-1">
              * Khách hàng đặt mua vé trực tiếp qua số điện thoại/Zalo, không thanh toán trên web? Quý nhà xe có thể tự chọn khóa vé theo từng lộ trình, ngày di chuyển và khung giờ cụ thể để khách online không thể click chọn giữ trùng!
            </p>

            {/* Selection Form for Seat Locking */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 mt-6 bg-stone-50 p-4 rounded-xl border border-stone-200">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-stone-500 block uppercase">Loại dịch vụ xe</label>
                <select
                  value={lockService}
                  onChange={(e) => {
                    setLockService(e.target.value as any);
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-semibold focus:outline-none"
                >
                  <option value="limousine">Limousine (9 chỗ)</option>
                  <option value="shared_car">Xe Ghép (6 chỗ)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-stone-500 block uppercase">Tuyến xuất phát</label>
                <select
                  value={lockFrom}
                  onChange={(e) => {
                    const val = e.target.value;
                    setLockFrom(val);
                    setLockTo(val === "Hà Nội" ? "Mộc Châu" : "Hà Nội");
                  }}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-semibold focus:outline-none"
                >
                  <option value="Hà Nội">Hà Nội</option>
                  <option value="Mộc Châu">Mộc Châu</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-stone-500 block uppercase">Điểm đến</label>
                <div className="w-full px-2.5 py-1.5 bg-stone-200 border border-stone-200 rounded-lg text-xs font-semibold text-stone-600">
                  {lockTo}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-stone-500 block uppercase">Chọn ngày đi xe</label>
                <input
                  type="date"
                  value={lockDate}
                  onChange={(e) => setLockDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-semibold focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-stone-500 block uppercase">Khung giờ xe xuất bến</label>
                <select
                  value={lockTime}
                  onChange={(e) => setLockTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-semibold focus:outline-none"
                >
                  {activeDepartureHours.map((h, idx) => (
                    <option key={`hour-opt-${h}-${idx}`} value={h}>{h}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* List of currently locked seats */}
            <div className="mt-6 p-4 bg-red-50 rounded-xl border border-red-100">
              <h4 className="text-xs font-bold text-red-900 uppercase mb-3">Ghế đang khóa offline ({blockedSeats.length})</h4>
              {blockedSeats.length > 0 ? (
                <div className="space-y-2">
                  {blockedSeats.map((bs, idx) => (
                    <div key={`blocked-${bs.seatId}-${bs.tripId}-${idx}`} className="flex flex-wrap justify-between items-center gap-2 text-xs bg-white p-3 rounded-lg border border-red-200 shadow-xs">
                      <div>
                        <span className="font-extrabold text-[#1b4332] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-md text-[9px] mr-2">
                          {bs.tripId.includes("shared_car") ? "XE GHÉP 7 CHỖ" : "LIMOUSINE VIP"}
                        </span>
                        <span className="font-bold text-stone-700">
                          Giờ: <strong className="text-stone-900 font-mono">{bs.tripId.replace("shared_car_trip_custom_", "").replace("trip_custom_", "").replace("_", ":")}</strong> | Ngày: {bs.travelDate} | Ghế: {bs.seatId.toUpperCase().replace("S", "A")}
                        </span>
                      </div>
                      <div className="flex items-center space-x-2">
                        {bs.customerPhone && <span className="font-mono text-red-600 bg-red-50 px-2 py-0.5 rounded border border-red-100 font-bold">📞 {bs.customerPhone}</span>}
                        <button 
                          onClick={() => {
                            handleEditBlockedSeatFromList(bs);
                          }}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-md text-[10px] font-extrabold uppercase transition cursor-pointer"
                        >
                          Sửa
                        </button>
                        <button 
                          onClick={() => {
                            onRemoveBlockedSeat(bs);
                          }}
                          className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded-md text-[10px] font-extrabold uppercase transition cursor-pointer"
                        >
                          Mở khóa
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] text-red-600">Không có ghế nào đang bị khóa.</p>
              )}
            </div>

            {/* Custom Input for Client Phone Number to block-lock seats */}
            <div className="mt-4 p-3 bg-emerald-50/50 border border-emerald-200/60 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-3 text-stone-900 shadow-xs max-w-sm sm:max-w-md mx-auto">
              <div className="text-left">
                <span className="text-xs font-bold text-stone-800 block">SĐT khách hàng đặt trực tiếp (tùy chọn)</span>
                <span className="text-[10px] text-stone-500 block sm:max-w-xs leading-normal">Nhập số điện thoại tại đây trước khi bấm chọn ghế để lưu SĐT vào bộ nhớ ghế khóa.</span>
              </div>
              <input
                type="text"
                placeholder="Ví dụ: 0971050324"
                value={lockPhone}
                onChange={(e) => setLockPhone(e.target.value)}
                className="px-3 py-1.5 bg-white border border-stone-200 rounded-lg text-xs font-bold font-mono text-stone-800 focus:outline-none focus:border-emerald-600 w-full sm:w-40 text-center"
              />
            </div>

            {/* Interactive VIP Limousine Interior Mockup */}
            <div className="mt-8 border border-stone-200 rounded-3xl p-5 sm:p-6 max-w-sm mx-auto bg-stone-50 shadow-sm">
              {/* Headboard section */}
              <div className="text-center font-sans">
                <span className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">
                  {lockService === "limousine" ? "Đầu xe Limousine" : "Đầu xe SUV 7 Chỗ"}
                </span>
                <div className="w-24 h-5 bg-stone-300 rounded-full mx-auto mt-2 text-[9px] text-stone-600 flex items-center justify-center font-bold font-mono shadow-xs">
                  LÁI XE / CABIN
                </div>
              </div>

              {lockService === "limousine" ? (
                /* Grid 9 seats layout */
                <div className="mt-6 space-y-3.5">
                  {/* Row 1: Active cabin front row */}
                  <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                    {INITIAL_SEATS_TEMPLATE.slice(0, 2).map((seat) => renderSeatMapButton(seat, false))}
                  </div>

                  {/* Walkway corridor spacer */}
                  <div className="py-1 flex items-center justify-center">
                    <span className="text-[8px] uppercase tracking-wider font-extrabold text-stone-400 bg-stone-100 border border-stone-200/55 px-2.5 py-0.5 rounded-sm">LỐI ĐI HÀNH KHÁCH</span>
                  </div>

                  {/* VIP middle seats rows */}
                  <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                    {INITIAL_SEATS_TEMPLATE.slice(2, 6).map((seat) => renderSeatMapButton(seat, true))}
                  </div>

                  {/* Walkway corridor spacer 2 */}
                  <div className="py-1 flex items-center justify-center">
                    <span className="text-[8.5px] uppercase tracking-wider font-extrabold text-[#113022]/40">Hàng ghế tiêu chuẩn sau</span>
                  </div>

                  {/* Back standard seats row */}
                  <div className="grid grid-cols-3 gap-2.5 max-w-xs mx-auto pt-1">
                    {INITIAL_SEATS_TEMPLATE.slice(6, 9).map((seat) => renderSeatMapButton(seat, false))}
                  </div>
                </div>
              ) : (
                /* Grid 6 seats layout for Shared SUV */
                <div className="mt-6 space-y-3.5">
                  {/* Row 1: Cabin front row (Driver on Left, Seat A1 on Right) */}
                  <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                    <div className="border border-stone-200 bg-stone-200 text-stone-500 flex items-center justify-center text-[10px] font-bold rounded-xl h-20 font-sans uppercase">Lái xe</div>
                    {INITIAL_SEATS_SHARED.slice(0, 1).map((seat) => renderSeatMapButton(seat, false))}
                  </div>

                  {/* Space divisor */}
                  <div className="py-1 flex items-center justify-center">
                    <span className="text-[8px] uppercase tracking-wider font-extrabold text-stone-400 bg-stone-100 border border-stone-200/55 px-2.5 py-0.5 rounded-sm">HÀNG GHẾ 2</span>
                  </div>

                  {/* Row 2: 3 seats */}
                  <div className="grid grid-cols-3 gap-2.5 max-w-xs mx-auto">
                    {INITIAL_SEATS_SHARED.slice(1, 4).map((seat) => renderSeatMapButton(seat, true))}
                  </div>

                  {/* Space divisor 2 */}
                  <div className="py-1 flex items-center justify-center">
                    <span className="text-[8px] uppercase tracking-wider font-extrabold text-stone-400 bg-stone-100 border border-stone-200/55 px-2.5 py-0.5 rounded-sm">HÀNG GHẾ 3</span>
                  </div>

                  {/* Row 3: 2 seats */}
                  <div className="grid grid-cols-2 gap-3 max-w-xs mx-auto">
                    {INITIAL_SEATS_SHARED.slice(4, 6).map((seat) => renderSeatMapButton(seat, false))}
                  </div>
                </div>
              )}

              {/* Lock legends */}
              <div className="mt-6 pt-4 border-t border-stone-200 flex flex-col gap-2 text-[10px] text-stone-500">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-indigo-600 border border-indigo-700 rounded-sm inline-block shadow-xs" />
                    <span className="font-semibold">Đã đặt online (Hiển thị SĐT)</span>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-red-600 border border-red-700 rounded-sm inline-block shadow-xs" />
                    <span className="font-semibold">Đã khóa giữ chỗ (Có SĐT)</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 bg-white border border-stone-200 rounded-sm inline-block shadow-xs" />
                    <span className="font-semibold">Ghế trống</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 text-center text-xs text-stone-500 max-w-md mx-auto leading-relaxed">
              <span className="font-bold text-amber-600 uppercase block mb-1">CẢNH BÁO CHO ĐIỀU HÀNH VIÊN</span>
              Việc bấm trực tiếp vào ô ghế sẽ khóa/mở khóa thực tế trên website cho chuyến đi vào lúc <strong>{lockTime} ngày {lockDate} ({lockFrom} ➔ {lockTo})</strong>. Hãy thận trọng trước mỗi thao tác giữ ghế!
            </div>
          </div>
        </div>
      )}
      {panelTab === "customers" && (
        <div className="space-y-6" id="customers_manager_section">
        <MemberDirectory users={users} onRefresh={onRefreshServerState}/>
          <div className="bg-white rounded-2xl shadow-sm border border-stone-200 p-5 sm:p-7 space-y-5">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h3 className="text-xl font-black text-stone-900">Hồ Sơ Khách Hàng (Theo Số Điện Thoại)</h3>
                <p className="text-xs text-stone-500 mt-1">
                  Tổng hợp lịch sử chuyến đi, giá trị thanh toán theo trạng thái vé, hạng thành viên, voucher và ghi chú nội bộ. Không phải báo cáo đối soát tiền thực thu.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
                <div className="relative flex-1 md:w-64">
                  <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Tìm tên, SĐT, email, mã vé..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-stone-200 text-xs font-semibold focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowConflictsOnly((p) => !p)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    showConflictsOnly
                      ? "bg-amber-600 text-white border-amber-700"
                      : "bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100"
                  }`}
                >
                  ⚠️ Xung đột trùng SĐT ({customerDossiers.filter((d) => d.hasCollisionConflict).length})
                </button>
              </div>
            </div>

            {customerDossierNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-bold">
                {customerDossierNotice}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200">
                <span className="text-[11px] font-bold text-stone-500 uppercase">Tổng hồ sơ SĐT</span>
                <p className="text-xl font-black text-stone-900 font-mono mt-0.5">{customerDossiers.length}</p>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <span className="text-[11px] font-bold text-emerald-800 uppercase">Khách đã hoàn thành chuyến</span>
                <p className="text-xl font-black text-emerald-900 font-mono mt-0.5">
                  {customerDossiers.filter((d) => d.completedCount > 0).length}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200">
                <span className="text-[11px] font-bold text-amber-900 uppercase">Xung đột cần kiểm tra</span>
                <p className="text-xl font-black text-amber-950 font-mono mt-0.5">
                  {customerDossiers.filter((d) => d.hasCollisionConflict).length}
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 items-center"><label className="text-xs font-bold">Nhóm khách hàng <select aria-label="Nhóm khách hàng" value={customerSegment} onChange={e=>setCustomerSegment(e.target.value as CustomerSegment)} className="ml-2 min-h-[44px] rounded-xl border px-3 bg-white">{[["all","Tất cả"],["repeat","Khách quay lại (≥2 chuyến hoàn thành)"],["first","Khách đã đi 1 chuyến"],["no_completed","Chưa hoàn thành chuyến"],["members","Có tài khoản"],["guest","Chưa có tài khoản"],["conflict","Cần rà soát SĐT"]].map(([v,label])=><option key={v} value={v}>{label}</option>)}</select></label><span role="status" className="text-xs text-stone-600">{Math.min(customerLimit,filteredCustomers.length)}/{filteredCustomers.length} hồ sơ</span></div>
              {!filteredCustomers.length&&<p className="p-4 rounded-xl bg-stone-50 text-sm text-stone-600">Không có hồ sơ phù hợp.</p>}
              {filteredCustomers.slice(0,customerLimit)
                .map((dossier) => {
                  const isExpanded = expandedCustomerPhone === dossier.phoneKey;
                  const draftNote =
                    customerNoteDrafts[dossier.phoneKey] !== undefined
                      ? customerNoteDrafts[dossier.phoneKey]
                      : dossier.adminNote;

                  const handleSaveDossierNote = async (resolveConflict = false) => {
                    if(resolveConflict&&!window.confirm("Xác nhận đã kiểm tra hồ sơ dùng chung số điện thoại? Thao tác chỉ ghi nhận đã rà soát, không gộp tài khoản, điểm thưởng hay chuyển quyền sở hữu vé."))return;
                    setSavingCustomerNotePhone(dossier.phoneKey);
                    setCustomerDossierNotice("");
                    try {
                      await adminSaveCustomerNoteApi({
                        phoneKey: dossier.phoneKey,
                        note: draftNote,
                        conflictResolved: resolveConflict ? true : dossier.conflictResolved,
                        resolvedPrimaryName: dossier.primaryName,
                      });
                      await onRefreshServerState();
                      setCustomerDossierNotice(
                        resolveConflict
                          ? `Đã ghi nhận rà soát hồ sơ SĐT ${dossier.displayPhone}.`
                          : `Đã lưu ghi chú cho khách ${dossier.displayPhone}.`
                      );
                    } catch (err) {
                      alert((err as Error)?.message || "Không lưu được ghi chú khách hàng.");
                    } finally {
                      setSavingCustomerNotePhone(null);
                    }
                  };

                  return (
                    <div
                      key={dossier.phoneKey}
                      className={`rounded-2xl border p-4 transition-all ${
                        dossier.hasCollisionConflict
                          ? "border-amber-300 bg-amber-50/40"
                          : "border-stone-200 bg-white"
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-sm text-stone-900">{dossier.primaryName}</span>
                            <span className="font-mono text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                              {dossier.displayPhone}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-stone-900 text-amber-300">
                              {dossier.membershipTier} · {dossier.points}đ
                            </span>
                            {dossier.hasCollisionConflict && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-white inline-flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" />
                                Trùng SĐT khác tên/TK
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-600">
                            <span>Hoàn thành: <strong className="text-blue-700">{dossier.completedCount}</strong></span>
                            <span>Đã XN: <strong className="text-emerald-700">{dossier.confirmedCount}</strong></span>
                            <span>Hủy: <strong className="text-red-600">{dossier.cancelledCount}</strong></span>
                            <span>Không đến: <strong className="text-stone-800">{dossier.noShowCount}</strong></span>
                            <span>Giá trị theo vé: <strong className="font-mono text-stone-900">{dossier.totalPaidAmount.toLocaleString("vi-VN")}đ</strong></span>
                          </div>
                          {dossier.adminNote && (
                            <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg inline-block">
                              📌 Ghi chú: {dossier.adminNote}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={`tel:${dossier.phoneKey}`}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-xs font-bold inline-flex items-center gap-1"
                          >
                            <PhoneCall className="w-3.5 h-3.5" /> Gọi
                          </a>
                          <a
                            href={`https://zalo.me/${dossier.phoneKey.replace(/^0/, "84")}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 text-xs font-bold"
                          >
                            Zalo
                          </a>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCustomerPhone(isExpanded ? null : dossier.phoneKey)
                            }
                            className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                            {isExpanded ? "Thu gọn" : `Chi tiết (${dossier.totalBookings} vé)`}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-4 pt-4 border-t border-stone-200 space-y-4">
                          {dossier.hasCollisionConflict && (
                            <div className="p-3 rounded-xl bg-amber-100/80 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950">
                              <div>
                                <p className="font-black">Cảnh báo xung đột hồ sơ trùng SĐT:</p>
                                <p>{dossier.collisionReason}</p>
                              </div>
                              <button
                                type="button"
                                disabled={savingCustomerNotePhone === dossier.phoneKey}
                                onClick={() => handleSaveDossierNote(true)}
                                className="px-3 py-1.5 bg-amber-700 hover:bg-amber-800 text-white rounded-xl text-xs font-black shrink-0 cursor-pointer"
                              >
                                Xác nhận đã rà soát
                              </button>
                            </div>
                          )}

                          {dossier.voucherHistory.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                              <span className="font-bold text-stone-600">Voucher đã dùng:</span>
                              {dossier.voucherHistory.map((code) => (
                                <span key={code} className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 font-mono font-bold text-[11px]">
                                  {code}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="space-y-2">
                            <label className="block text-xs font-black text-stone-700">
                              Ghi chú nội bộ của Admin cho số {dossier.displayPhone}:
                            </label>
                            <div className="flex flex-col sm:flex-row gap-2">
                              <input
                                type="text"
                                value={draftNote}
                                onChange={(e) =>
                                  setCustomerNoteDrafts((prev) => ({
                                    ...prev,
                                    [dossier.phoneKey]: e.target.value,
                                  }))
                                }
                                placeholder="VD: Khách quen, hay đón tại Ngõ 90 Nguyễn Tuân..."
                                className="flex-1 px-3 py-2 rounded-xl border border-stone-300 text-xs focus:outline-none focus:border-emerald-600"
                              />
                              <button
                                type="button"
                                disabled={savingCustomerNotePhone === dossier.phoneKey}
                                onClick={() => handleSaveDossierNote(false)}
                                className="px-4 py-2 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                              >
                                {savingCustomerNotePhone === dossier.phoneKey ? "Đang lưu..." : "Lưu ghi chú"}
                              </button>
                            </div>
                          </div>

                          {!dossier.linkedUsers.length&&<p className="text-xs text-stone-500">Khách đặt vé chưa có tài khoản đăng nhập liên kết. Có thể quản lý hồ sơ và lịch sử vé; không có mật khẩu để cấp lại.</p>}
                          {dossier.linkedUsers.length > 0 && (
                            <div className="space-y-1.5">
                              <p className="text-xs font-black text-stone-700">Tài khoản đăng nhập liên kết:</p>
                              <div className="flex flex-wrap gap-2">
                                {dossier.linkedUsers.map((u, idx) => (
                                  <div key={`${u.id || u.email || idx}`} className="px-3 py-1.5 rounded-xl bg-stone-50 border border-stone-200 text-xs flex flex-wrap items-center gap-3">
                                    <span>{u.email || u.name} ({u.points || 0}đ)</span>
                                    
                                    <MemberAccountActions user={u} phone={dossier.phoneKey} onRefresh={onRefreshServerState}/>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          <div className="space-y-1.5">
                            <p className="text-xs font-black text-stone-700">Lịch sử vé ({dossier.bookings.length} đơn):</p>
                            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                              {dossier.bookings.map((bk) => {
                                const meta = getBookingStatusMeta(bk.status, bk.paymentReported);
                                return (
                                  <div
                                    key={bk.id}
                                    className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                                  >
                                    <div>
                                      <span className="font-mono font-black text-[#1b4332] mr-2">
                                        {bk.ticketCode || bk.id}
                                      </span>
                                      <span className="font-bold text-stone-800">
                                        {bk.travelDate} {bk.departureTime} · {bk.routeSelection || bk.accommodationName}
                                      </span>
                                      <span className="text-stone-500 ml-2">({bk.seatCount || bk.seatNumbers?.filter(Boolean).length || "Chưa rõ số"} ghế)</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-bold text-stone-900">
                                        {(bk.totalPrice || 0).toLocaleString("vi-VN")}đ
                                      </span>
                                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${meta.badgeClass}`}>
                                        {meta.shortLabel}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              {customerLimit<filteredCustomers.length&&<button type="button" onClick={()=>setCustomerLimit(n=>n+30)} className="min-h-[44px] w-full rounded-xl border font-bold text-emerald-900 text-sm">Xem thêm hồ sơ ({filteredCustomers.length-customerLimit})</button>}
            </div>
          </div>
        </div>
      )}
      {panelTab === "overview" && (
        <div className="bg-white rounded-2xl shadow-sm border border-stone-100 p-6 sm:p-8" id="overview_manager_section">
          <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
            <h3 className="text-xl font-black text-stone-900">Tổng quan chuyến</h3>
            <input
              type="date"
              value={lockDate}
              onChange={(e) => setLockDate(e.target.value)}
              className="px-4 py-2 bg-stone-100 rounded-xl text-sm font-bold border border-stone-200"
            />
          </div>

          {[
            { label: "Chiều HN - Mộc Châu", route: "Hà Nội - Mộc Châu" },
            { label: "Chiều Mộc Châu - HN", route: "Mộc Châu - Hà Nội" }
          ].map((direction, idx) => (
            <div key={`dir-row-${direction.route || idx}-${idx}`} className="mb-8">
              <h4 className="text-lg font-bold text-stone-800 mb-4 border-b pb-2">{direction.label}</h4>
              
              <div className="mb-6">
                <h5 className="text-sm font-bold text-stone-600 mb-2">Xe Limousine (Sức chứa linh hoạt theo xe/chuyến)</h5>
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {getOfficialSchedulesForRoute(direction.route.split(' - ')[0], direction.route.split(' - ')[1], lockDate, limousineConfig).map((time, idx) => {
                    const bookedCount = bookings
                      .filter(b => b.type === "limousine" && isHoldingSeats(b) && b.departureTime === time && b.travelDate === lockDate && (b.routeSelection === direction.route || b.routeSelection?.replace(' ➔ ', ' - ') === direction.route))
                      .reduce((sum, b) => sum + (b.seatCount || b.seatNumbers?.length || 1), 0);
                    const blockedCount = blockedSeats.filter(b => b.tripId === `trip_custom_${time.replace(':', '_')}` && b.travelDate === lockDate).length;
                    const total = resolveDynamicTripCapacity(lockDate, direction.route, time);
                    return (
                      <div key={`limo-grid-${direction.route}-${time}-${idx}`} className={`p-3 rounded-lg border ${bookedCount + blockedCount >= total ? 'bg-red-50 border-red-100' : 'bg-emerald-50 border-emerald-100'}`}>
                        <p className="text-[10px] font-bold">{time}</p>
                        <p className="text-sm font-black">{bookedCount + blockedCount} / {total} ghế</p>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div>
                <h5 className="text-sm font-bold text-stone-600 mb-2">Xe Ghép (6 ghế)</h5>
                <div className="grid grid-cols-3 md:grid-cols-6 lg:grid-cols-9 gap-2">
                  {getSharedCarSchedules().map((time, idx) => {
                    const bookedCount = bookings.filter(b => b.type === "shared_car" && (b.status === "success" || b.status === "completed") && b.departureTime === time && b.travelDate === lockDate && (b.routeSelection === direction.route || b.routeSelection?.replace(' ➔ ', ' - ') === direction.route)).reduce((sum, b) => sum + (b.seatNumbers?.length || 0), 0);
                    const blockedCount = blockedSeats.filter(b => b.tripId === `shared_car_trip_custom_${time.replace(':', '_')}` && b.travelDate === lockDate).length;
                    const total = 6;
                    return (
                      <div key={`shared-grid-${direction.route}-${time}-${idx}`} className={`p-2 rounded-lg border ${bookedCount + blockedCount >= total ? 'bg-red-50 border-red-100' : 'bg-sky-50 border-sky-100'}`}>
                        <p className="text-[9px] font-bold">{time}</p>
                        <p className="text-[11px] font-black">{bookedCount + blockedCount} / {total}</p>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {panelTab === "travelServices" && (
        <><PrivateAccommodationStudio/><details className="rounded-2xl border p-3"><summary className="font-bold text-sm">Trình quản lý dịch vụ cũ (dữ liệu riêng biệt)</summary><p className="text-xs text-stone-600 py-2">Không tự đồng bộ với kho đã khôi phục. Thay đổi tại đây giữ nguyên quy trình cũ.</p><AccommodationComboManagement accommodations={accommodations} onUpdateAccommodations={onUpdateAccommodations} combos={combos} onUpdateCombos={onUpdateCombos}/></details></>
      )}
      {panelTab === "schedules" && (
        <div className="bg-white rounded-2xl shadow-sm border border-stone-100 p-6 sm:p-8" id="schedule_manager_section">
          <ScheduleManagement 
            limousineConfig={limousineConfig} 
            onUpdateLimousineConfig={onUpdateLimousineConfig}
            bookings={bookings}
            tripOps={tripOps}
            onRefreshServerState={onRefreshServerState}
          />
        </div>
      )}
      {activeModuleId === "articles_guide" && <section id="article_manager_section" className="rounded-2xl border bg-white p-3 sm:p-5 space-y-3"><h2 className="font-black text-xl text-emerald-950">Quản lý bài viết</h2><p className="text-xs text-stone-600">Tạp chí du lịch · Biên tập, nhập JSON và kiểm duyệt trước khi xuất bản.</p><ManagedTravelStudio key="articles-direct" initial="articles" articlesOnly/></section>}
      {panelTab === "content" && activeModuleId !== "articles_guide" && (
        <div className="bg-white rounded-3xl border border-stone-200 shadow-sm overflow-hidden" id="content_manager_section">
          <div className="flex border-b border-stone-100 bg-stone-50/50">
            <button
              onClick={() => setActiveContentTab("explore")}
              className={`flex-1 py-4 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest transition-all cursor-pointer ${
                activeContentTab === "explore"
                  ? "bg-white text-emerald-800 border-b-2 border-emerald-600 shadow-sm"
                  : "text-stone-400 hover:text-stone-600"
              }`}
            >
              <MapPin className={`w-4 h-4 ${activeContentTab === "explore" ? "text-emerald-600" : "text-stone-300"}`} />
              Khám phá Mộc Châu
            </button>
            <button
              onClick={() => setActiveContentTab("articles")}
              className={`flex-1 py-4 flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest transition-all cursor-pointer ${
                activeContentTab === "articles"
                  ? "bg-white text-emerald-800 border-b-2 border-emerald-600 shadow-sm"
                  : "text-stone-400 hover:text-stone-600"
              }`}
            >
              <Newspaper className={`w-4 h-4 ${activeContentTab === "articles" ? "text-emerald-600" : "text-stone-300"}`} />
              Cẩm nang du lịch
            </button>
          </div>

          <div className="p-6 sm:p-8">
            <ManagedTravelStudio key={activeContentTab} initial={activeContentTab} onTrust={()=>handleSelectModule("trust_management")}/>
          </div>
        </div>
      )}
      {panelTab === "pricing" && (
        <div className="bg-white rounded-2xl shadow-sm border border-stone-100 p-6 sm:p-8" id="pricing_manager_section">
          <PricingManagement limousineConfig={limousineConfig} sharedCarConfig={sharedCarConfig} onSavePricing={onSavePricing} />
        </div>
      )}
      {panelTab === "coupons" && (
        <div className="bg-white rounded-2xl shadow-sm border border-stone-100 p-6 sm:p-8" id="coupons_manager_section">
          <CouponManagement coupons={coupons} users={users} onUpdateCoupons={onUpdateCoupons} />
        </div>
      )}
      {panelTab === "locations" && (
        <div className="bg-white rounded-2xl shadow-sm border border-stone-100 p-6 sm:p-8" id="locations_manager_section">
          <LocationManagement
            locations={locations}
            onUpdateLocations={onUpdateLocations}
            limousineConfig={limousineConfig}
            onUpdateLimousineConfig={onUpdateLimousineConfig}
            onRefreshServerState={onRefreshServerState}
          />
        </div>
      )}

      {panelTab === "drivers" && (
        <div className="bg-white rounded-2xl shadow-sm border border-stone-100 p-6 sm:p-8" id="drivers_manager_section">
          <DriverManagement
            drivers={drivers}
            onUpdateDrivers={onUpdateDrivers}
            vehicles={vehicles}
            onRefreshServerState={onRefreshServerState}
          />
        </div>
      )}

      {panelTab === "reviews" && (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <ReviewManagement destinations={destinations} />
        </div>
      )}

      {(panelTab === "zaloCommunity" || activeModuleId === "community_zalo") && (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <ZaloCommunityManagement zaloGroups={zaloGroups} onUpdateZaloGroups={onUpdateZaloGroups} />
        </div>
      )}

      {/* Module: Đơn dịch vụ du lịch (Tour, Combo & Thuê xe) */}
      {activeModuleId === "charter_quotes" && <PrivateCharterQuotesManagement bookings={bookings} onRefresh={onRefreshServerState} targetId={focusedCharter} />}
      {activeModuleId === "service_orders" && <ServiceInquiryManagement data={serviceInquiries} error={serviceInquiriesError} targetId={focusedService} />}
      {activeModuleId === "service_orders" && (
        <div className="bg-white rounded-2xl shadow-xs border border-stone-200 p-6 sm:p-8 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-stone-100 pb-4">
            <div>
              <h3 className="text-base font-black text-stone-900">Đơn Dịch Vụ Du Lịch & Combo Trải Nghiệm</h3>
              <p className="text-xs text-stone-500 mt-0.5">Yêu cầu đặt combo xe + homestay, phòng nghỉ dưỡng và tour trải nghiệm</p>
            </div>
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
              Tổng cộng: {bookings.filter(b => b.type === "combo" || b.type === "private_charter").length} đơn
            </span>
          </div>

          <div className="space-y-3">
            {bookings.filter(b => b.type === "combo" || b.type === "private_charter").length > 0 ? (
              bookings.filter(b => b.type === "combo" || b.type === "private_charter").map((b, idx) => (
                <div key={b.id || idx} className="p-4 rounded-2xl border border-stone-200 bg-stone-50/60 hover:bg-white transition-all flex flex-wrap justify-between items-center gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono font-bold text-emerald-800 text-xs">{b.id}</span>
                      <span className="text-[10px] bg-amber-100 text-amber-900 font-black px-2 py-0.5 rounded-full uppercase">
                        {b.type === "combo" ? `Combo: ${b.accommodationName || "Homestay Mộc Châu"}` : "Thuê Xe Riêng"}
                      </span>
                    </div>
                    <p className="text-xs text-stone-700 font-sans">
                      Khách hàng: <strong>{b.passengerName}</strong> (SĐT: <a href={`tel:${b.passengerPhone}`} className="text-emerald-700 font-mono font-bold">{b.passengerPhone}</a>)
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Ngày khởi hành: {b.travelDate} • Giờ: {b.departureTime || "07:00"} • Điểm đón: {b.pickupPoint || "Hà Nội"}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="text-base font-black text-stone-900 font-mono block">{(b.totalPrice || 0).toLocaleString()} đ</span>
                    <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full inline-block mt-1 ${
                      b.status === "completed" || b.status === "success" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
                    }`}>
                      {b.status === "completed" || b.status === "success" ? "Đã xác nhận" : "Chờ điều hành"}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 text-center text-stone-400 text-xs italic">
                Chưa có đơn dịch vụ combo nào.
              </div>
            )}
          </div>
        </div>
      )}

      {activeModuleId === "seo_center" && <SeoCenter onSelectModule={handleSelectModule}/>}
      {activeModuleId === "ecosystem_data" && <EcosystemDataStudio/>}
      {activeModuleId === "travel_map" && <TravelMapManagement/>}
      {activeModuleId === "trust_management" && <TrustManagement />}
      {activeModuleId === "site_appearance" && <SiteContentStudio articles={articles} />}

      {/* Module: Nhà hàng & Ẩm thực */}
      {activeModuleId === "restaurants_culinary" && (
        <RestaurantManagement />
      )}

      {/* Module: Mùa hoa & Trải nghiệm */}
      {activeModuleId === "flower_seasons" && (
        <FlowerSeasonManagement />
      )}

      {/* Module: Trợ lý AI */}
      {activeModuleId === "ai_assistant" && (
        <AIAssistantManagement />
      )}

      {/* Module: Thời tiết Live */}
      {activeModuleId === "live_weather" && (
        <LiveWeatherManagement />
      )}

      {/* Module: Mạng lưới Đối tác */}
      {activeModuleId === "partner_network" && (
        <PartnerManagement />
      )}

      {/* Module: Tài chính & Đối soát chuyến */}
      {activeModuleId === "finance_reconciliation" && (
        <FinanceReconciliationManagement
          bookings={bookings}
          vehicles={vehicles}
          onRefreshAll={onRefreshServerState}
        />
      )}

      {/* Module: Hoa hồng & Công nợ */}
      {activeModuleId === "commissions_debt" && (
        <CommissionDebtManagement
          initialDebts={debts}
          onRefreshAll={onRefreshServerState}
        />
      )}

      {/* Module: Thống kê & Tăng trưởng */}
      {activeModuleId === "growth_analytics" && (
        <GrowthAnalytics bookings={bookings} />
      )}

      {/* Module: Taxi & Xe du lịch 4-7-9-16 chỗ */}
      {activeModuleId === "taxi_tourist_cars" && (
        <div className="space-y-4">
          <ServiceInquiryManagement data={serviceInquiries} error={serviceInquiriesError} kind="taxi" />
          <TaxiFleetManagement />
        </div>
      )}

      {/* Module: Cho thuê xe máy */}
      {activeModuleId === "motorbike_rental" && (
        <div className="space-y-4">
          <ServiceInquiryManagement data={serviceInquiries} error={serviceInquiriesError} kind="motorbike" />
          <MotorbikeManagement />
        </div>
      )}

      {/* Module: Cấu hình & Bảo mật */}
      {activeModuleId === "security_config" && (
        <><VerifiedBackupPanel/><SecurityConfigManagement
          initialAuditLogs={auditLogs}
          onRefreshAll={onRefreshServerState}
          onAdminSignOut={onAdminSignOut}
        /></>
      )}

        </main>
      </div>

      {userToDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm">
            <h3 className="text-xl font-bold text-stone-900 mb-2">Xác nhận</h3>
            <p className="text-stone-600 mb-6">Bạn có chắc chắn muốn xóa tài khoản này không? Hành động này không thể hoàn tác.</p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 font-semibold text-stone-500 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
              >
                Không
              </button>
              <button 
                onClick={() => {
                  import("../lib/firebaseUtils").then(({ getLocalList, setLocalList }) => {
                    const current = getLocalList<any>("users", []);
                    const filtered = current.filter(user => user.id !== userToDelete.id);
                    setLocalList("users", filtered);
                    window.dispatchEvent(new Event("xedimocchau_db_update"));
                  });
                  import("../firebase").then(({ auth, db }) => {
                    import("firebase/firestore").then(({ doc, deleteDoc }) => {
                      if (auth.currentUser) {
                        deleteDoc(doc(db, "users", userToDelete.id)).catch(console.error);
                      }
                    });
                  });
                  alert("Đã xóa tài khoản thành công!");
                  setUserToDelete(null);
                }}
                className="px-4 py-2 font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors cursor-pointer"
              >
                Có
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedSeatForEdit && (
        <div className="fixed inset-0 bg-stone-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 w-full max-w-lg shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex justify-between items-start">
              <div>
                <span className="text-[10px] font-black tracking-widest text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full uppercase">
                  {getOnlineBookingForSeat(selectedSeatForEdit.seat.number) ? "VÉ ĐẶT ONLINE" : getBlockedItemForSeat(selectedSeatForEdit.seat.id) ? "GHẾ ĐANG KHÓA OFFLINE" : "GHẾ TRỐNG"}
                </span>
                <h3 className="text-xl font-black text-[#1b4332] mt-1">
                  Thông tin Ghế {selectedSeatForEdit.seat.number} {selectedSeatForEdit.isVip ? "(VIP)" : ""}
                </h3>
                <p className="text-[11px] text-stone-500 font-bold font-mono mt-0.5">
                  Xe: {lockService === "limousine" ? "Limousine 9 chỗ" : "Xe ghép 7 chỗ"} • Lộ trình: {lockFrom} ➔ {lockTo} • Giờ: {lockTime} • Ngày: {lockDate}
                </p>
              </div>
              <button 
                onClick={() => setSelectedSeatForEdit(null)}
                className="p-1.5 hover:bg-stone-100 rounded-full transition-colors text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Passenger Name Field */}
              <div>
                <label className="text-[10px] font-black text-stone-500 uppercase block tracking-wider mb-1">Khách hàng</label>
                <div className="relative">
                  <User className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Nhập tên khách hàng..."
                    value={seatPassengerName}
                    onChange={(e) => setSeatPassengerName(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-stone-200 rounded-xl text-stone-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-bold"
                  />
                </div>
              </div>

              {/* Passenger Phone Field */}
              <div>
                <label className="text-[10px] font-black text-stone-500 uppercase block tracking-wider mb-1">Số điện thoại</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    placeholder="Nhập SĐT..."
                    value={seatPassengerPhone}
                    onChange={(e) => setSeatPassengerPhone(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-stone-200 rounded-xl text-stone-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono font-bold"
                  />
                </div>
              </div>

              {/* Pickup Point Field */}
              <div>
                <label className="text-[10px] font-black text-stone-500 uppercase block tracking-wider mb-1">Điểm đón</label>
                <input
                  type="text"
                  placeholder="Nhập điểm đón..."
                  value={seatPickupPoint}
                  onChange={(e) => setSeatPickupPoint(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-200 rounded-xl text-stone-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />
                
                {((locations || []).filter(l => l.type === "pickup" && l.city === lockFrom && (l.serviceType === "both" || l.serviceType === (lockService === "limousine" ? "limousine" : "shared"))).length > 0) && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className="text-[9px] text-stone-400 self-center mr-1 font-semibold">Gợi ý:</span>
                    {(locations || [])
                      .filter(l => l.type === "pickup" && l.city === lockFrom && (l.serviceType === "both" || l.serviceType === (lockService === "limousine" ? "limousine" : "shared")))
                      .slice(0, 5)
                      .map((p) => (
                        <button
                          key={`pick-sug-${p.id}`}
                          type="button"
                          onClick={() => setSeatPickupPoint(p.name)}
                          className="px-2 py-0.5 bg-stone-100 hover:bg-emerald-50 hover:text-emerald-700 text-stone-600 border border-stone-200 rounded text-[9px] font-bold transition-colors cursor-pointer"
                        >
                          {p.name}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Dropoff Point Field */}
              <div>
                <label className="text-[10px] font-black text-stone-500 uppercase block tracking-wider mb-1">Điểm trả</label>
                <input
                  type="text"
                  placeholder="Nhập điểm trả..."
                  value={seatDropoffPoint}
                  onChange={(e) => setSeatDropoffPoint(e.target.value)}
                  className="w-full px-3 py-2 border border-stone-200 rounded-xl text-stone-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />

                {((locations || []).filter(l => l.type === "dropoff" && l.city === lockTo && (l.serviceType === "both" || l.serviceType === (lockService === "limousine" ? "limousine" : "shared"))).length > 0) && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    <span className="text-[9px] text-stone-400 self-center mr-1 font-semibold">Gợi ý:</span>
                    {(locations || [])
                      .filter(l => l.type === "dropoff" && l.city === lockTo && (l.serviceType === "both" || l.serviceType === (lockService === "limousine" ? "limousine" : "shared")))
                      .slice(0, 5)
                      .map((d) => (
                        <button
                          key={`drop-sug-${d.id}`}
                          type="button"
                          onClick={() => setSeatDropoffPoint(d.name)}
                          className="px-2 py-0.5 bg-stone-100 hover:bg-emerald-50 hover:text-emerald-700 text-stone-600 border border-stone-200 rounded text-[9px] font-bold transition-colors cursor-pointer"
                        >
                          {d.name}
                        </button>
                      ))}
                  </div>
                )}
              </div>

              {/* Notes / Ghi chú */}
              <div>
                <label className="text-[10px] font-black text-stone-500 uppercase block tracking-wider mb-1">Ghi chú</label>
                <textarea
                  placeholder="Ghi chú thêm thông tin..."
                  value={seatNotes}
                  onChange={(e) => setSeatNotes(e.target.value)}
                  rows={2}
                  className="w-full px-3 py-2 border border-stone-200 rounded-xl text-stone-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>
            </div>

            {/* Actions Footer */}
            <div className="pt-2 border-t border-stone-100 flex flex-wrap justify-between items-center gap-3">
              <div>
                {!getOnlineBookingForSeat(selectedSeatForEdit.seat.number) && getBlockedItemForSeat(selectedSeatForEdit.seat.id) && (
                  <button
                    type="button"
                    disabled={isUpdatingSeat}
                    onClick={handleUnlockSeatDirect}
                    className="px-4 py-2 text-red-600 hover:bg-red-50 border border-red-200 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Mở khóa ghế
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isUpdatingSeat}
                  onClick={() => setSelectedSeatForEdit(null)}
                  className="px-4 py-2 text-stone-500 hover:bg-stone-50 border border-stone-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Đóng
                </button>
                <button
                  type="button"
                  disabled={isUpdatingSeat}
                  onClick={handleSaveSeatEdit}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-extrabold shadow-sm transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  {isUpdatingSeat ? (
                    <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : null}
                  Cập nhật & Lưu
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {historyEdit&&<HistoryBookingEditor key={historyEdit.id} booking={historyEdit} bookings={bookings} onClose={()=>setHistoryEdit(null)} onSaved={async(_,balance)=>{setArchiveMessage(balance?.overpaidAmount?"Đã lưu vé. Thu thừa "+balance.overpaidAmount.toLocaleString("vi-VN")+"đ; đã chuyển sang mục Tài chính → Chờ hoàn tiền.":"Đã lưu thay đổi vé.");await onRefreshServerState()}}/>}
    </div>
  );
}
