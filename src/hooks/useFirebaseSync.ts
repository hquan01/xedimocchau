import { useRef, useState, useEffect, useCallback } from "react";
import { collection, doc, onSnapshot, setDoc, query, where } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { hasOperatorAccess } from "../lib/simpleAuth";
import { ensureMemberWelcomeBonus } from "../lib/memberWelcomeBonus";
import { db, auth } from "../firebase";
import {
  AdminAuditLogEntry,
  AppNotification,
  BlockedSeat,
  Booking,
  Coupon,
  DebtRecord,
  Destination,
  Driver,
  FinancialTransaction,
  GuideArticle,
  LimousineConfig,
  LocationPoint,
  ReservedDepositCredit,
  SharedCarConfig,
  TourCombo,
  TripOperationConfig,
  User,
  VehicleItem,
  ZaloGroup,
  Accommodation,
} from "../types";
import type { CustomerProfileNoteRecord } from "../lib/customerProfiles";
import { INITIAL_COMBOS } from "../data/combos";
import { INITIAL_ACCOMMODATIONS } from "../data/accommodations";
import { DEFAULT_LIMOUSINE_CONFIG, DEFAULT_SHARED_CAR_CONFIG, INITIAL_COUPONS, INITIAL_LOCATIONS, INITIAL_VEHICLES } from "../data/config";
import { INITIAL_DESTINATIONS } from "../data/destinations";
import { INITIAL_ARTICLES } from "../data/articles";
import { INITIAL_DRIVERS } from "../data/drivers";
import { INITIAL_ZALO_GROUPS } from "../data/zaloGroups";
import {
  INITIAL_RESTAURANTS,
  INITIAL_FLOWER_SEASONS,
  INITIAL_PARTNERS,
  INITIAL_TAXI_FLEET,
  INITIAL_MOTORBIKES,
  INITIAL_AI_FAQS,
} from "../data/operatorDefaults";
import { RestaurantItem } from "../components/operator/RestaurantManagement";
import { FlowerSeasonItem } from "../components/operator/FlowerSeasonManagement";
import { PartnerItem } from "../components/operator/PartnerManagement";
import { TaxiVehicle, TaxiRequest } from "../components/operator/TaxiFleetManagement";
import { MotorbikeVehicle, MotorbikeBookingRequest } from "../components/operator/MotorbikeManagement";
import { AIKnowledgeItem } from "../components/operator/AIAssistantManagement";
import { getLocalList, setLocalList, getDeviceId } from "../lib/firebaseUtils";
import {
  AdminAuthStatus,
  bootstrapSyncAdminApi,
  fetchAdminAuthStatusApi,
  fetchAdminStateApi,
  fetchMyBookingsApi,
  fetchMemberProfileApi,
} from "../lib/bookingApi";

const SEED_KEY = "xemc_seed_completed_v1";

export interface AdminSessionState extends AdminAuthStatus {
  checked: boolean;
}

export function useFirebaseSync() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminSessionAuth, setAdminSessionAuth] = useState<AdminSessionState>({
    checked: false,
    authenticated: false,
    passwordConfigured: true,
    email: null,
    persistentDays: 30,
  });

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [serverSyncError, setServerSyncError] = useState("");
  const [lastServerSync, setLastServerSync] = useState("");
  const [blockedSeats, setBlockedSeats] = useState<BlockedSeat[]>(() => getLocalList<BlockedSeat>("blocked_seats", []));
  const [users, setUsers] = useState<User[]>([]);
  const serverMembersRef = useRef<NonNullable<Awaited<ReturnType<typeof fetchAdminStateApi>>["members"]>>([]);
  const legacyBookingBootstrapDoneRef = useRef(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [vehicles, setVehicles] = useState<VehicleItem[]>(INITIAL_VEHICLES);
  const [tripOps, setTripOps] = useState<Record<string, TripOperationConfig>>({});
  const [customerNotes, setCustomerNotes] = useState<Record<string, CustomerProfileNoteRecord>>({});
  const [reservedCredits, setReservedCredits] = useState<ReservedDepositCredit[]>([]);
  const [transactions, setTransactions] = useState<FinancialTransaction[]>([]);
  const [debts, setDebts] = useState<DebtRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>([]);

  const [combos, setCombos] = useState<TourCombo[]>(INITIAL_COMBOS);
  const [accommodations, setAccommodations] = useState<Accommodation[]>(INITIAL_ACCOMMODATIONS);
  const [limousineConfig, setLimousineConfig] = useState<LimousineConfig>(DEFAULT_LIMOUSINE_CONFIG);
  const [sharedCarConfig, setSharedCarConfig] = useState<SharedCarConfig>(DEFAULT_SHARED_CAR_CONFIG);
  const [coupons, setCoupons] = useState<Coupon[]>(INITIAL_COUPONS);
  const [locations, setLocations] = useState<LocationPoint[]>(INITIAL_LOCATIONS);
  const [destinations, setDestinations] = useState<Destination[]>(INITIAL_DESTINATIONS);
  const [articles, setArticles] = useState<GuideArticle[]>(INITIAL_ARTICLES);
  const [drivers, setDrivers] = useState<Driver[]>(() => getLocalList<Driver>("drivers", INITIAL_DRIVERS));
  const [zaloGroups, setZaloGroups] = useState<ZaloGroup[]>(() => getLocalList<ZaloGroup>("zalo_groups", INITIAL_ZALO_GROUPS));

  // Additional operator entities persistent in Firestore
  const [restaurants, setRestaurants] = useState<RestaurantItem[]>(() => getLocalList("restaurants", INITIAL_RESTAURANTS));
  const [flowerSeasons, setFlowerSeasons] = useState<FlowerSeasonItem[]>(() => getLocalList("flower_seasons", INITIAL_FLOWER_SEASONS));
  const [partners, setPartners] = useState<PartnerItem[]>(() => getLocalList("partners", INITIAL_PARTNERS));
  const [taxiFleet, setTaxiFleet] = useState<TaxiVehicle[]>(() => getLocalList("taxi_fleet", INITIAL_TAXI_FLEET));
  const [taxiRequests, setTaxiRequests] = useState<TaxiRequest[]>(() => getLocalList("taxi_requests", []));
  const [motorbikeFleet, setMotorbikeFleet] = useState<MotorbikeVehicle[]>(() => getLocalList("motorbike_fleet", INITIAL_MOTORBIKES));
  const [motorbikeRequests, setMotorbikeRequests] = useState<MotorbikeBookingRequest[]>(() => getLocalList("motorbike_requests", []));
  const [aiFaqs, setAiFaqs] = useState<AIKnowledgeItem[]>(() => getLocalList("ai_faqs", INITIAL_AI_FAQS));

  const refreshAdminAuthStatus = useCallback(async () => {
    try {
      const status = await fetchAdminAuthStatusApi();
      setAdminSessionAuth({ ...status, checked: true });
      return status;
    } catch {
      setAdminSessionAuth((prev) => ({ ...prev, checked: true, authenticated: false }));
      return null;
    }
  }, []);

  useEffect(() => {
    void refreshAdminAuthStatus();
    const unsub = onAuthStateChanged(auth, () => { void refreshAdminAuthStatus(); });
    return unsub;
  }, [refreshAdminAuthStatus]);

  useEffect(() => {
    let unsubscribeProfile = () => {};
    let generation = 0;
    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      const gen = ++generation;
      unsubscribeProfile();
      if (!firebaseUser) {
        setCurrentUser(null);
        setBookings([]);
        setAllBookings([]);
        setAuthReady(true);
        return;
      }
      const base: User = {
        id: firebaseUser.uid, email: firebaseUser.email || "", name: firebaseUser.displayName || "Thành viên",
        phone: firebaseUser.phoneNumber || "", role:"customer", points:0
      };
      setCurrentUser(prev => prev?.id === base.id ? prev : base);
      setAuthReady(true);
      let hasClaim = false;
      try {
        const token = await firebaseUser.getIdTokenResult();
        const status = await fetchAdminAuthStatusApi();
        hasClaim = status.authenticated;
        if (gen === generation) setAdminSessionAuth({...status,checked:true});
      } catch (error) { console.warn("Auth claim lookup failed", error); }
      if(gen !== generation) return;
      const role = hasClaim ? "operator" : "customer";
      let savedProfile: Partial<User> = {};
      setCurrentUser(prev => prev?.id === base.id ? {...prev,role} : {...base,role});
      void fetchMemberProfileApi().then(result => {
        if(gen !== generation) return;
        savedProfile = result.profile || {};
        setCurrentUser(prev=>prev?.id===base.id?{...prev,...savedProfile,id:base.id,email:base.email,role}:prev);
      }).catch(error=>console.warn("Member profile sync:",error?.message));
      unsubscribeProfile = onSnapshot(doc(db,"users",firebaseUser.uid), snap => {
        if(gen !== generation || !snap.exists()) return;
        const profile = snap.data() as User;
        setCurrentUser(prev=>({...base,...profile,...savedProfile,id:base.id,email:base.email,role}));
      }, error=>console.warn("Legacy profile read unavailable",error?.code));
      if(!hasClaim) void ensureMemberWelcomeBonus(firebaseUser).catch(error=>console.warn("Member reward sync:",error?.code));
    });
    return () => { generation++; unsubAuth(); unsubscribeProfile(); };
  }, []);

  useEffect(() => {
    const handleDbUpdate = () => {
      setBlockedSeats(getLocalList<BlockedSeat>("blocked_seats", []));
    };
    window.addEventListener("xedimocchau_db_update", handleDbUpdate);
    return () => window.removeEventListener("xedimocchau_db_update", handleDbUpdate);
  }, []);

  const isOperatorAuthenticated = adminSessionAuth.authenticated;

  useEffect(() => {
    if (!authReady) return;

    const isSeeded = localStorage.getItem(SEED_KEY) === "true";

    const handleEmptyCollection = <T>(
      snapEmpty: boolean,
      docs: T[],
      initialData: T[],
      colName: string,
      setter: (val: T[]) => void
    ) => {
      if (snapEmpty) {
        if (!isSeeded && currentUser?.role === "operator" && auth.currentUser) {
          console.log(`Seeding initial data for ${colName}...`);
          initialData.forEach((item: any) => {
            if (item.id) {
              setDoc(doc(db, colName, item.id), item).catch(console.error);
            }
          });
          setter(initialData);
        } else if (isSeeded) {
          setter([]);
        } else {
          setter(initialData);
        }
      } else {
        setter(docs);
        localStorage.setItem(SEED_KEY, "true");
      }
    };

    const deviceId = getDeviceId();
    const localBookings = getLocalList<Booking>("bookings", []).filter(
      (b) => b && typeof b.id === "string" && (!b.deviceId || b.deviceId === deviceId)
    );
    const mergeLocalAndCloud = (cloud: Booking[]) => {
      const items = new Map<string, Booking>(localBookings.map((b) => [b.id, b]));
      for (const row of cloud) items.set(row.id, row);
      return [...items.values()];
    };

    let unsubBookings = () => {};
    const onBookingError = (error: Error) => {
      console.warn("Booking listener failed; retaining trusted local history:", error);
      setAllBookings(prev => isOperatorAuthenticated ? mergeBookingsPreferServer(localBookings, prev.filter(b => Boolean(b.ticketCode||b.charterRequestCode))) : []);
      setBookings(prev => mergeBookingsPreferServer(localBookings, prev.filter(b => Boolean(b.ticketCode||b.charterRequestCode) && (isOperatorAuthenticated || b.userId === currentUser?.id))));
    };
    if (currentUser?.role === "operator" && auth.currentUser) {
      unsubBookings = onSnapshot(
        collection(db, "bookings"),
        (snap) => {
          const rows = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Booking);
          setAllBookings(prev => mergeBookingsPreferServer(rows, prev.filter(b => Boolean(b.ticketCode||b.charterRequestCode))));
          setBookings(prev => mergeBookingsPreferServer(rows, prev.filter(b => Boolean(b.ticketCode||b.charterRequestCode))));

          // The admin UI still receives older bookings from Firestore. Copy missing records
          // into the encrypted server store so every later payment/dispatch mutation has one source of truth.
          if (rows.length > 0 && !legacyBookingBootstrapDoneRef.current) {
            legacyBookingBootstrapDoneRef.current = true;
            void (async () => {
              for (let start = 0; start < rows.length; start += 100) {
                await bootstrapSyncAdminApi({ bookings: rows.slice(start, start + 100) });
              }
              const state = await fetchAdminStateApi();
              const synced = state.bookings || [];
              setAllBookings(prev => mergeBookingsPreferServer(prev, synced));
              setBookings(prev => mergeBookingsPreferServer(prev, synced));
            })().catch(error => {
              legacyBookingBootstrapDoneRef.current = false;
              console.warn("[ServerSync] Legacy bookings could not be migrated yet:", error);
            });
          }
        },
        onBookingError
      );
    } else if (currentUser?.role === "customer" && currentUser.id && auth.currentUser) {
      unsubBookings = onSnapshot(
        query(collection(db, "bookings"), where("userId", "==", currentUser.id)),
        (snap) => {
          const rows = snap.docs.map((d) => ({ ...d.data(), id: d.id }) as Booking);
          setAllBookings(prev => mergeBookingsPreferServer(rows, prev.filter(b => b.userId === currentUser.id && Boolean(b.ticketCode||b.charterRequestCode))));
          setBookings(prev => mergeBookingsPreferServer(mergeLocalAndCloud(rows), prev.filter(b => b.userId === currentUser.id && Boolean(b.ticketCode||b.charterRequestCode))));
        },
        onBookingError
      );
    } else {
      setAllBookings([]);
      setBookings(localBookings);
    }

    const unsubCombos = onSnapshot(
      collection(db, "tour_combos"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as TourCombo), INITIAL_COMBOS, "tour_combos", setCombos);
      },
      () => setCombos(getLocalList("combos", INITIAL_COMBOS))
    );

    const unsubAcc = onSnapshot(
      collection(db, "accommodations"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as Accommodation), INITIAL_ACCOMMODATIONS, "accommodations", setAccommodations);
      },
      () => setAccommodations(getLocalList("accommodations", INITIAL_ACCOMMODATIONS))
    );

    const unsubArticles = onSnapshot(
      collection(db, "guide_articles"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as GuideArticle), INITIAL_ARTICLES, "guide_articles", setArticles);
      },
      () => setArticles(getLocalList("articles", INITIAL_ARTICLES))
    );

    const unsubCoupons = onSnapshot(
      collection(db, "coupons"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as Coupon), INITIAL_COUPONS, "coupons", setCoupons);
      },
      () => setCoupons(getLocalList("coupons", INITIAL_COUPONS))
    );

    const unsubDestinations = onSnapshot(
      collection(db, "destinations"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as Destination), INITIAL_DESTINATIONS, "destinations", setDestinations);
      },
      () => setDestinations(getLocalList("destinations", INITIAL_DESTINATIONS))
    );

    const unsubRestaurants = onSnapshot(
      collection(db, "restaurants"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as RestaurantItem), INITIAL_RESTAURANTS, "restaurants", setRestaurants);
      },
      () => setRestaurants(getLocalList("restaurants", INITIAL_RESTAURANTS))
    );

    const unsubFlowerSeasons = onSnapshot(
      collection(db, "flower_seasons"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as FlowerSeasonItem), INITIAL_FLOWER_SEASONS, "flower_seasons", setFlowerSeasons);
      },
      () => setFlowerSeasons(getLocalList("flower_seasons", INITIAL_FLOWER_SEASONS))
    );

    const unsubPartners = onSnapshot(
      collection(db, "partners"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as PartnerItem), INITIAL_PARTNERS, "partners", setPartners);
      },
      () => setPartners(getLocalList("partners", INITIAL_PARTNERS))
    );

    const unsubTaxiFleet = onSnapshot(
      collection(db, "taxi_fleet"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as TaxiVehicle), INITIAL_TAXI_FLEET, "taxi_fleet", setTaxiFleet);
      },
      () => setTaxiFleet(getLocalList("taxi_fleet", INITIAL_TAXI_FLEET))
    );

    const unsubTaxiReqs = onSnapshot(
      collection(db, "taxi_requests"),
      (snap) => {
        setTaxiRequests(snap.docs.map((d) => d.data() as TaxiRequest));
      },
      () => setTaxiRequests(getLocalList("taxi_requests", []))
    );

    const unsubMotorbikeFleet = onSnapshot(
      collection(db, "motorbike_fleet"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as MotorbikeVehicle), INITIAL_MOTORBIKES, "motorbike_fleet", setMotorbikeFleet);
      },
      () => setMotorbikeFleet(getLocalList("motorbike_fleet", INITIAL_MOTORBIKES))
    );

    const unsubMotorbikeReqs = onSnapshot(
      collection(db, "motorbike_requests"),
      (snap) => {
        setMotorbikeRequests(snap.docs.map((d) => d.data() as MotorbikeBookingRequest));
      },
      () => setMotorbikeRequests(getLocalList("motorbike_requests", []))
    );

    const unsubAiFaqs = onSnapshot(
      collection(db, "ai_faqs"),
      (snap) => {
        handleEmptyCollection(snap.empty, snap.docs.map((d) => d.data() as AIKnowledgeItem), INITIAL_AI_FAQS, "ai_faqs", setAiFaqs);
      },
      () => setAiFaqs(getLocalList("ai_faqs", INITIAL_AI_FAQS))
    );

    const unsubBlocked = onSnapshot(
      collection(db, "blocked_seats"),
      (snap) => {
        if (!snap.empty) {
          const remote = snap.docs.map((d) => d.data() as BlockedSeat);
          setBlockedSeats(remote);
          setLocalList("blocked_seats", remote);
        }
      },
      (error) => {
        console.warn("Blocked seats snapshot error:", error);
        setBlockedSeats(getLocalList("blocked_seats", []));
      }
    );

    const unsubConfigs = onSnapshot(
      collection(db, "configs"),
      (snap) => {
        if (!snap.empty) {
          snap.docs.forEach((docSnap) => {
            const data = docSnap.data();
            if (data.limousineConfig) setLimousineConfig({ ...DEFAULT_LIMOUSINE_CONFIG, ...data.limousineConfig });
            if (data.sharedCarConfig) setSharedCarConfig({ ...DEFAULT_SHARED_CAR_CONFIG, ...data.sharedCarConfig });
            if (data.locations) setLocations(data.locations);
            if (data.drivers && Array.isArray(data.drivers)) setDrivers(data.drivers);
          });
        }
      },
      (error) => console.warn("Configs snapshot error (using defaults):", error)
    );

    // Strictly scoped notifications query matching hardened Firestore rules
    let unsubNotifications = () => {};
    if (currentUser?.role === "operator" && auth.currentUser) {
      unsubNotifications = onSnapshot(
        collection(db, "notifications"),
        (snap) => {
          const allNotifs = snap.docs.map((d) => d.data() as AppNotification);
          setNotifications(allNotifs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
        },
        (error) => {
          console.warn("Notifications snapshot error:", error);
          setNotifications(getLocalList("notifications", []));
        }
      );
    } else if (auth.currentUser && currentUser?.id) {
      unsubNotifications = onSnapshot(
        query(collection(db, "notifications"), where("userId", "==", currentUser.id)),
        (snap) => {
          const myNotifs = snap.docs.map((d) => d.data() as AppNotification);
          setNotifications(myNotifs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()));
        },
        (error) => {
          console.warn("Customer notifications snapshot error:", error);
          setNotifications(getLocalList("notifications", []));
        }
      );
    } else {
      setNotifications(getLocalList("notifications", []));
    }

    const unsubZaloGroups = onSnapshot(
      collection(db, "zalo_groups"),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as ZaloGroup);
          setZaloGroups(list.sort((a, b) => (a.order || 0) - (b.order || 0)));
        }
      },
      (error) => {
        console.warn("Zalo groups snapshot error:", error);
        setZaloGroups(getLocalList("zalo_groups", INITIAL_ZALO_GROUPS));
      }
    );

    let unsubUsers = () => {};
    if (currentUser?.role === "operator" && auth.currentUser) {
      unsubUsers = onSnapshot(
        collection(db, "users"),
        (snap) => {
          const legacy=snap.docs.map(d=>d.data() as User);const map=new Map(legacy.map(u=>[u.id,u]));for(const member of serverMembersRef.current)map.set(member.id,{points:0,...map.get(member.id),...member});setUsers([...map.values()]);
        },
        () => setUsers(prev=>prev.length?prev:serverMembersRef.current.map(member=>({points:0,...member})))
      );
    }

    return () => {
      unsubBookings();
      unsubCombos();
      unsubAcc();
      unsubArticles();
      unsubCoupons();
      unsubDestinations();
      unsubRestaurants();
      unsubFlowerSeasons();
      unsubPartners();
      unsubTaxiFleet();
      unsubTaxiReqs();
      unsubMotorbikeFleet();
      unsubMotorbikeReqs();
      unsubAiFaqs();
      unsubBlocked();
      unsubConfigs();
      unsubNotifications();
      unsubZaloGroups();
      unsubUsers();
    };
  }, [authReady, currentUser?.role, currentUser?.id, isOperatorAuthenticated]);

  const mergeBookingsPreferServer = (prev: Booking[], incoming: Booking[]): Booking[] => {
    const map = new Map<string, Booking>();
    for (const b of prev) map.set(b.id, b);
    for (const b of incoming) {
      const existing = map.get(b.id);
      map.set(b.id, existing ? { ...existing, ...b } : b);
    }
    return Array.from(map.values()).sort((a, b) =>
      (b.bookingDate || "").localeCompare(a.bookingDate || "")
    );
  };

  const applyAdminServerState = (state: Awaited<ReturnType<typeof fetchAdminStateApi>>) => {
    setServerSyncError("");
    setLastServerSync(new Date().toLocaleTimeString("vi-VN",{timeZone:"Asia/Ho_Chi_Minh"}));
    setVehicles(state.vehicles || INITIAL_VEHICLES);
    setTripOps(state.tripOps || {});
    setCustomerNotes(state.customerNotes || {});
    if(Array.isArray(state.coupons))setCoupons(state.coupons);
    if(Array.isArray(state.members)){serverMembersRef.current=state.members;setUsers(prev=>{const map=new Map(prev.map(u=>[u.id,u]));for(const member of state.members!)map.set(member.id,{points:0,...map.get(member.id),...member});return [...map.values()];});}
    setReservedCredits(state.reservedCredits || []);
    if (state.drivers?.length) setDrivers(state.drivers);
    if (state.limousineConfig) setLimousineConfig((prev) => ({ ...prev, ...state.limousineConfig }));
    if (state.sharedCarConfig) setSharedCarConfig((prev) => ({ ...prev, ...state.sharedCarConfig }));
    if (Array.isArray(state.transactions)) setTransactions(state.transactions);
    if (Array.isArray(state.debts)) setDebts(state.debts);
    if (Array.isArray(state.auditLogs)) setAuditLogs(state.auditLogs);
    if (state.bookings) {
      setAllBookings((prev) => mergeBookingsPreferServer(prev, state.bookings));
      setBookings((prev) => mergeBookingsPreferServer(prev, state.bookings));
    }
  };

  const refreshServerState = async () => {
    try {
      if (isOperatorAuthenticated) {
        const state = await fetchAdminStateApi();
        applyAdminServerState(state);
      } else if (auth.currentUser && currentUser) {
        const res = await fetchMyBookingsApi();
        setReservedCredits(res.reservedCredits || []);
        if (res.bookings?.length) {
          setBookings((prev) => mergeBookingsPreferServer(prev, res.bookings));
        }
      }
    } catch (err) {
      setServerSyncError((err as Error)?.message || "Không đồng bộ được dữ liệu đặt vé.");
      console.warn("[ServerSync] Could not sync booking engine state:", (err as Error)?.message);
    }
  };

  useEffect(() => {
    if (!adminSessionAuth.checked || (!isOperatorAuthenticated && (!authReady || !currentUser?.id))) return;
    let active = true;
    let busy = false;
    let seen: Map<string,string> | null = null;
    const poll = async () => {
      if (busy || !active) return;
      busy = true;
      try {
        if (isOperatorAuthenticated) {
          const state = await fetchAdminStateApi();
          if (!active) return;
          applyAdminServerState(state);
          const next = new Map((state.bookings || []).map(b => [b.id, b.status]));
          if (seen) {
            const incoming = (state.bookings || []).find(b => !seen!.has(b.id) || (seen!.get(b.id) !== b.status && b.status === "pending_admin_confirmation"));
            if (incoming) {
              const notice: AppNotification = { id: "server-booking-" + incoming.id + "-" + incoming.status, title: incoming.paymentReported ? "Khách báo đã chuyển cọc" : "Có khách đặt xe mới", message: `${incoming.ticketCode || incoming.id} · ${incoming.travelDate} ${incoming.departureTime || ""} · ${incoming.passengerName} · ${incoming.seatCount || 1} ghế`, timestamp: new Date().toISOString(), type: "booking_new", isRead: false, deviceId: getDeviceId(), metadata: { bookingId: incoming.id, travelDate: incoming.travelDate, departureTime: incoming.departureTime, customerName: incoming.passengerName, totalPrice: incoming.totalPrice } };
              setNotifications(prev => [notice, ...prev.filter(n => n.id !== notice.id)].slice(0, 50));
              if ("Notification" in window && Notification.permission === "granted") { try { new Notification(notice.title, {body: notice.message}); } catch {} }
            }
          }
          seen = next;
        } else if (auth.currentUser) {
          const result = await fetchMyBookingsApi();
          if (!active) return;
          setReservedCredits(result.reservedCredits || []);
          setBookings(prev => mergeBookingsPreferServer(prev, result.bookings || []));
        }
      } catch (error) { if(active) setServerSyncError((error as Error)?.message || "Không đồng bộ được dữ liệu đặt vé."); console.warn("[ServerSync] Could not refresh tickets", error); }
      finally { busy = false; }
    };
    void poll();
    const timer = window.setInterval(poll, 15000);
    window.addEventListener("focus", poll);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", poll); };
  }, [authReady, adminSessionAuth.checked, isOperatorAuthenticated, currentUser?.id]);

  return {
    currentUser,
    setCurrentUser,
    authReady,
    adminSessionAuth,
    setAdminSessionAuth,
    refreshAdminAuthStatus,
    isOperatorAuthenticated,
    bookings,
    setBookings,
    allBookings,
    setAllBookings,
    serverSyncError,
    lastServerSync,
    blockedSeats,
    setBlockedSeats,
    users,
    setUsers,
    notifications,
    setNotifications,
    vehicles,
    setVehicles,
    tripOps,
    setTripOps,
    customerNotes,
    setCustomerNotes,
    reservedCredits,
    setReservedCredits,
    transactions,
    setTransactions,
    debts,
    setDebts,
    auditLogs,
    setAuditLogs,
    refreshServerState,
    combos,
    setCombos,
    accommodations,
    setAccommodations,
    limousineConfig,
    setLimousineConfig,
    sharedCarConfig,
    setSharedCarConfig,
    coupons,
    setCoupons,
    locations,
    setLocations,
    destinations,
    setDestinations,
    articles,
    setArticles,
    drivers,
    setDrivers,
    zaloGroups,
    setZaloGroups,
    restaurants,
    setRestaurants,
    flowerSeasons,
    setFlowerSeasons,
    partners,
    setPartners,
    taxiFleet,
    setTaxiFleet,
    taxiRequests,
    setTaxiRequests,
    motorbikeFleet,
    setMotorbikeFleet,
    motorbikeRequests,
    setMotorbikeRequests,
    aiFaqs,
    setAiFaqs,
  };
}
