import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight, Backpack, BookOpen, CalendarDays, Camera, Check,
  CheckCircle2, ChevronDown, ChevronRight, Clock, CloudSun, Compass,
  Download, ExternalLink, FileJson, Hotel, Lock, MapPin, MapPinned,
  Plus, RefreshCw, RotateCcw, Search, ShieldCheck, Sparkles, Trash2,
  Unlock, Upload, Users, Wallet, X, Sun, ListChecks, Route, Pencil,
} from "lucide-react";

export interface TravelPlanStudioProps {
  onBookLimousineWithDate: (departureDate: string) => void;
  embedded?: boolean;
}

type Activity = {
  id: string; time: string; title: string; note: string; category: string;
  placeId?: string; lat?: number; lng?: number; cost?: number | null;
};
type PlanDay = { day: number; title: string; items: Activity[]; reserve: Activity[] };
type HotelStay = { id: string; name: string; address: string; phone: string; map: string };
type EmergencyContact = { id: string; name: string; phone: string; note: string };
type CheckItem = { id: string; group: string; text: string; done: boolean };
type Outfit = { id: string; day: number; title: string; note: string };
type Expense = { id: string; title: string; amount: number; group: string; when: string; date: string };
type ContentNote = { id: string; title: string; body: string; updatedAt: string };
type PlanState = {
  version: number; welcomed: boolean; profile: {
    name: string; mode: "self" | "tour"; tripTitle: string; startDate: string;
    endDate: string; people: number; foodNote: string; tourInfo: string;
    vehicle: string; origin: string;
  };
  mode_locked: boolean; force_prep: boolean; activeTab: "today" | "schedule" | "content" | "prep";
  selectedDay: number; days: PlanDay[]; hotels: HotelStay[]; emergencyContacts: EmergencyContact[]; checklist: CheckItem[];
  outfits: Outfit[]; budget: { planned: number; expenses: Expense[] };
  selectedPlaceIds: string[]; contentIdeas: { title: string; hook: string; shots: string }[];
  contentNotes: ContentNote[]; _travelPlanSavedAt?: number;
};
type PublicPlace = {
  id: string; name: string; category: string; icon?: string; lat: number; lng: number;
  active?: boolean; partner?: boolean; start?: string; end?: string;
  description?: string; highlights?: string; price?: string; hours?: string;
  condition?: string; contact?: string; source?: string;
  photos?: { url: string; caption?: string; credit?: string; source?: string; license?: string; date?: string }[];
};
type WeatherPayload = {
  success: boolean;
  location: { id: string; name: string; shortName: string; lat: number; lon: number; elevation: number };
  fetchedAt: string; updatedAtTimeOnly: string; cached: boolean; source: string; sourceUrl?: string;
  current: {
    time: string; temperature: number | null; apparentTemperature: number | null;
    humidity: number | null; windSpeed: number | null; precipitation: number | null;
    conditionText: string; icon: string; isRain: boolean; rainProbabilityToday: number | null;
  };
  hourly: { time?: string; hourLabel: string; temperature: number; apparentTemperature?: number; precipitationProbability: number; conditionText: string; icon: string }[];
  daily: { date?: string; dayLabel: string; dateLabel: string; tempMin: number; tempMax: number; precipitationProbabilityMax?: number; precipitationMm?: number; conditionText: string; isRain: boolean }[];
  travelAdvice?: { suitabilityText: string; summary: string; recommendedActivities: string[]; cautions: string[] };
  error?: string;
};
type PublicArticle = {
  id: string; title: string; excerpt?: string; category?: string; categoryLabel?: string;
  date?: string; updatedAt?: string; readTime?: string; content?: string[] | string;
};

const STORAGE_KEY = "xedimocchau_travel_plan_demo_v1";
const LEGACY_KEY = "mocchau_travel_plan_studio_v1";
const MAP_CACHE_KEY = "xedimocchau_travel_plan_map_cache_v1";
const ARTICLES_CACHE_KEY = "xedimocchau_travel_plan_articles_cache_v1";
const DB_NAME = "XeDiMocChauTravelPlan";
const DB_STORE = "travel_plan_state";
const MAP_URL = "/#map";

const defaultState = (): PlanState => ({
  version: 3, welcomed: false,
  profile: {
    name: "", mode: "self", tripTitle: "Chuyến đi Mộc Châu của tôi",
    startDate: "", endDate: "", people: 2, foodNote: "", tourInfo: "",
    vehicle: "", origin: "Hà Nội",
  },
  mode_locked: false, force_prep: false, activeTab: "today", selectedDay: 1,
  days: [{ day: 1, title: "Ngày 1", items: [], reserve: [] }],
  hotels: [], emergencyContacts: [],
  checklist: [
    { id: "ck1", group: "Giấy tờ", text: "CCCD / giấy tờ tùy thân", done: false },
    { id: "ck2", group: "Giấy tờ", text: "Xác nhận đặt phòng / vé xe (nếu có)", done: false },
    { id: "ck3", group: "Tiền & thanh toán", text: "Tiền mặt và thẻ ngân hàng", done: false },
    { id: "ck4", group: "Mạng & ứng dụng", text: "Điện thoại, sạc và pin dự phòng", done: false },
    { id: "ck5", group: "Mạng & ứng dụng", text: "Lưu bản đồ và địa chỉ cần thiết", done: false },
    { id: "ck6", group: "Quần áo", text: "Áo khoác phù hợp dự báo thời tiết", done: false },
    { id: "ck7", group: "Quay chụp", text: "Điện thoại / máy ảnh / thẻ nhớ", done: false },
    { id: "ck8", group: "Thuốc & cá nhân", text: "Thuốc cá nhân và đồ dùng vệ sinh", done: false },
  ],
  outfits: [], budget: { planned: 0, expenses: [] }, selectedPlaceIds: [],
  contentIdeas: [
    { title: "Nhật ký một ngày ở Mộc Châu", hook: "Một ngày ở cao nguyên sẽ có những khoảnh khắc nào?", shots: "Mở đầu bằng toàn cảnh; ghi lại hành trình di chuyển; xen cảnh chi tiết và khoảnh khắc đời thường." },
    { title: "Một điểm đến qua góc nhìn của bạn", hook: "Lưu lại trải nghiệm thật tại điểm bạn vừa ghé.", shots: "Quay biển tên / lối vào; toàn cảnh; chi tiết; trải nghiệm thực tế; ghi rõ ngày quay." },
    { title: "Ăn uống trong chuyến đi", hook: "Món ăn, không gian và trải nghiệm thực tế.", shots: "Quay thực đơn và giá được niêm yết; món ăn; không gian; hóa đơn nếu muốn chia sẻ chi phí." },
  ],
  contentNotes: [],
});

const uid = () => {
  try { return "tp_" + crypto.randomUUID(); }
  catch { return "tp_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8); }
};
const safeText = (value: unknown, max = 1000) => String(value ?? "").replace(/\u0000/g, "").slice(0, max);
const safeDate = (value: unknown) => {
  const s = safeText(value, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const d = new Date(s + "T00:00:00Z");
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s ? "" : s;
};
const safeAmount = (value: unknown, max = 1000000000000) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
};
const vietnamToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(new Date());
const fmtDate = (value: string) => value ? new Date(value + "T12:00:00+07:00").toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Asia/Ho_Chi_Minh" }) : "Chưa chọn";
const money = (value: number) => new Intl.NumberFormat("vi-VN").format(Math.round(value || 0)) + "đ";
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const planFingerprint = (state: PlanState) => {
  const copy = clone(state);
  delete copy.activeTab;
  delete copy.selectedDay;
  delete copy._travelPlanSavedAt;
  return JSON.stringify(copy);
};
const fieldClass = "w-full min-h-11 rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-800 outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/10";
const buttonClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50";
const primaryClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#1b4332] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50";
const softClass = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-100 disabled:opacity-50";
const categoryLabels: Record<string, string> = {
  sight: "Tham quan", season: "Theo mùa", stay: "Homestay", hotel: "Khách sạn",
  farm: "Farm", food: "Nhà hàng", cafe: "Cà phê", resort: "Resort", camp: "Camping",
  village: "Bản làng", cloud: "Săn mây", orchard: "Vườn quả", garden: "Vườn hoa",
  nightmarket: "Chợ đêm", walk: "Phố đi bộ", tourpark: "Khu du lịch", cave: "Hang động",
  viewpoint: "Ngắm cảnh", culture: "Văn hóa", forest: "Rừng thông", waterfall: "Thác nước",
  tea: "Đồi chè", bridge: "Cầu kính", marketfair: "Chợ phiên", bordergate: "Cửa khẩu",
  hotspring: "Suối nước nóng", persimmon: "Vườn hồng", plumblossom: "Hoa mận",
  mustardflower: "Hoa cải", plumorchard: "Vườn mận", strawberry: "Vườn dâu",
};
const isFood = (category: string) => ["food", "cafe"].includes(category);
const isStay = (category: string) => ["stay", "hotel", "resort", "camp"].includes(category);
const groupLabel = (category: string) => categoryLabels[category] || "Địa điểm";
const normalizeActivity = (value: any, index: number): Activity => ({
  id: safeText(value?.id, 100) || uid(),
  time: safeText(value?.time, 20),
  title: safeText(value?.title || value?.name || "Hoạt động", 120),
  note: safeText(value?.note || value?.location, 1200),
  category: safeText(value?.category || "other", 40),
  ...(value?.placeId ? { placeId: safeText(value.placeId, 100) } : {}),
  ...(Number.isFinite(Number(value?.lat)) && Number(value.lat) >= -90 && Number(value.lat) <= 90 ? { lat: Number(value.lat) } : {}),
  ...(Number.isFinite(Number(value?.lng)) && Number(value.lng) >= -180 && Number(value.lng) <= 180 ? { lng: Number(value.lng) } : {}),
  ...(value?.cost !== undefined && value?.cost !== null && value?.cost !== "" ? { cost: safeAmount(value.cost) } : {}),
});
function normalizeState(parsed: any): PlanState {
  const base = defaultState();
  const p = parsed && typeof parsed === "object" ? parsed : {};
  const rawProfile = p.profile && typeof p.profile === "object" ? p.profile : {};
  const profile = {
    ...base.profile,
    name: safeText(rawProfile.name, 60),
    mode: rawProfile.mode === "tour" ? "tour" as const : "self" as const,
    tripTitle: safeText(rawProfile.tripTitle || base.profile.tripTitle, 90),
    startDate: safeDate(rawProfile.startDate),
    endDate: safeDate(rawProfile.endDate),
    people: Math.max(1, Math.min(99, Math.round(Number(rawProfile.people) || 2))),
    foodNote: safeText(rawProfile.foodNote, 500),
    tourInfo: safeText(rawProfile.tourInfo, 1500),
    vehicle: safeText(rawProfile.vehicle, 250),
    origin: safeText(rawProfile.origin || "Hà Nội", 180),
  };
  if (profile.startDate && profile.endDate && profile.endDate < profile.startDate) profile.endDate = "";
  const rawDays = Array.isArray(p.days) && p.days.length ? p.days.slice(0, 60) : base.days;
  const days: PlanDay[] = rawDays.map((day: any, i: number) => ({
    day: i + 1,
    title: safeText(day?.title || "Ngày " + (i + 1), 100),
    items: (Array.isArray(day?.items) ? day.items : []).slice(0, 200).map(normalizeActivity),
    reserve: (Array.isArray(day?.reserve) ? day.reserve : []).slice(0, 200).map(normalizeActivity),
  }));
  const rawBudget = p.budget && typeof p.budget === "object" ? p.budget : {};
  return {
    ...base, ...p, version: 3, welcomed: !!p.welcomed, profile,
    mode_locked: !!p.mode_locked, force_prep: !!p.force_prep,
    activeTab: ["today", "schedule", "content", "prep"].includes(p.activeTab) ? p.activeTab : "today",
    selectedDay: Math.max(1, Math.min(days.length, Number(p.selectedDay) || 1)),
    days,
    hotels: (Array.isArray(p.hotels) ? p.hotels : []).slice(0, 100).map((h: any) => ({
      id: safeText(h?.id, 100) || uid(), name: safeText(h?.name, 120),
      address: safeText(h?.address, 1000), phone: safeText(h?.phone, 40), map: safeText(h?.map, 1000),
    })),
    emergencyContacts: (Array.isArray(p.emergencyContacts) ? p.emergencyContacts : []).slice(0, 100).map((c: any) => ({
      id: safeText(c?.id, 100) || uid(), name: safeText(c?.name, 120),
      phone: safeText(c?.phone, 50), note: safeText(c?.note, 500),
    })),
    checklist: (Array.isArray(p.checklist) ? p.checklist : base.checklist).slice(0, 500).map((c: any) => ({
      id: safeText(c?.id, 100) || uid(), group: safeText(c?.group || "Khác", 60),
      text: safeText(c?.text, 240), done: !!c?.done,
    })),
    outfits: (Array.isArray(p.outfits) ? p.outfits : []).slice(0, 200).map((o: any) => ({
      id: safeText(o?.id, 100) || uid(), day: Math.max(1, Math.min(days.length, Number(o?.day) || 1)),
      title: safeText(o?.title, 160), note: safeText(o?.note, 1000),
    })),
    budget: {
      planned: safeAmount(rawBudget.planned),
      expenses: (Array.isArray(rawBudget.expenses) ? rawBudget.expenses : []).slice(0, 1000).map((e: any) => ({
        id: safeText(e?.id, 100) || uid(), title: safeText(e?.title, 180),
        amount: safeAmount(e?.amount), group: safeText(e?.group || "Khác", 60),
        when: safeText(e?.when, 80), date: safeDate(e?.date),
      })),
    },
    selectedPlaceIds: [...new Set((Array.isArray(p.selectedPlaceIds) ? p.selectedPlaceIds : []).map((x: any) => safeText(x, 100)).filter(Boolean))].slice(0, 1000),
    contentIdeas: (Array.isArray(p.contentIdeas) ? p.contentIdeas : base.contentIdeas).slice(0, 100).map((x: any) => ({
      title: safeText(x?.title, 180), hook: safeText(x?.hook, 500), shots: safeText(x?.shots, 1500),
    })),
    contentNotes: (Array.isArray(p.contentNotes) ? p.contentNotes : []).slice(0, 500).map((n: any) => ({
      id: safeText(n?.id, 100) || uid(), title: safeText(n?.title, 160),
      body: safeText(n?.body, 5000), updatedAt: safeText(n?.updatedAt, 40),
    })),
    _travelPlanSavedAt: safeAmount(p._travelPlanSavedAt, Number.MAX_SAFE_INTEGER),
  };
}
function migrateLegacyState(raw: any): PlanState {
  const base = defaultState();
  if (!raw || typeof raw !== "object") return base;
  const oldDays = Array.isArray(raw.days) && raw.days.length ? raw.days : base.days;
  const migrated = {
    ...base,
    welcomed: true,
    profile: {
      ...base.profile,
      tripTitle: safeText(raw.title || base.profile.tripTitle, 90),
      startDate: safeDate(raw.departureDate),
      people: Math.max(1, Math.min(99, Number(raw.members) || 2)),
      mode: "self",
    },
    days: oldDays.map((d: any, i: number) => ({
      day: i + 1, title: safeText(d?.title || "Ngày " + (i + 1), 100),
      items: (Array.isArray(d?.items) ? d.items : []).map((item: any) => normalizeActivity({
        ...item, title: item.title || item.name,
        note: item.note || item.location, category: item.category || "sightseeing",
      }, i)),
      reserve: [],
    })),
    checklist: Array.isArray(raw.checklist) ? raw.checklist.map((c: any) => ({
      id: safeText(c.id, 100) || uid(), group: safeText(c.category || "Khác", 60),
      text: safeText(c.label || c.text, 240), done: !!c.done,
    })) : base.checklist,
    budget: {
      planned: 0,
      expenses: (Array.isArray(raw.extraExpenses) ? raw.extraExpenses : []).map((e: any) => ({
        id: safeText(e.id, 100) || uid(), title: safeText(e.label, 180),
        amount: safeAmount(e.amount), group: "Khác", when: "", date: "",
      })),
    },
  };
  return normalizeState(migrated);
}
function openStateDB(): Promise<IDBDatabase | null> {
  return new Promise(resolve => {
    try {
      if (!("indexedDB" in window)) return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch { resolve(null); }
  });
}
function idbGet(db: IDBDatabase, key: string): Promise<any> {
  return new Promise(resolve => {
    try {
      const req = db.transaction(DB_STORE, "readonly").objectStore(DB_STORE).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}
function idbPut(db: IDBDatabase, key: string, value: any): Promise<boolean> {
  return new Promise(resolve => {
    try {
      const tx = db.transaction(DB_STORE, "readwrite");
      tx.objectStore(DB_STORE).put(value, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch { resolve(false); }
  });
}

export default function TravelPlanStudio({ onBookLimousineWithDate }: TravelPlanStudioProps) {
  const [plan, setPlan] = useState<PlanState>(() => defaultState());
  const [ready, setReady] = useState(false);
  const [storageInfo, setStorageInfo] = useState("Đang khởi tạo bộ nhớ…");
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const [places, setPlaces] = useState<PublicPlace[]>([]);
  const [placesLoading, setPlacesLoading] = useState(true);
  const [placesError, setPlacesError] = useState("");
  const [placesCached, setPlacesCached] = useState(false);
  const [articles, setArticles] = useState<PublicArticle[]>([]);
  const [articlesLoading, setArticlesLoading] = useState(true);
  const [articlesError, setArticlesError] = useState("");
  const [articlesCached, setArticlesCached] = useState(false);
  const [weather, setWeather] = useState<WeatherPayload[]>([]);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState("");
  const [weatherLocation, setWeatherLocation] = useState("moc-chau-center");
  const [activeTab, setActiveTab] = useState<"today" | "schedule" | "content" | "prep">("today");
  const [scheduleSection, setScheduleSection] = useState<"days" | "places" | "reserve">("days");
  const [placeFilter, setPlaceFilter] = useState("all");
  const [placeSearch, setPlaceSearch] = useState("");
  const [contentSection, setContentSection] = useState<"articles" | "seasons" | "ideas" | "notes">("articles");
  const [articleOpen, setArticleOpen] = useState<PublicArticle | null>(null);
  const [activityDraft, setActivityDraft] = useState<(Activity & { day: number }) | null>(null);
  const [hotelDraft, setHotelDraft] = useState<HotelStay | null>(null);
  const [emergencyDraft, setEmergencyDraft] = useState<EmergencyContact | null>(null);
  const [outfitDraft, setOutfitDraft] = useState<Outfit | null>(null);
  const [expenseDraft, setExpenseDraft] = useState<Expense | null>(null);
  const [noteDraft, setNoteDraft] = useState<ContentNote | null>(null);
  const [newCheckText, setNewCheckText] = useState("");
  const [newCheckGroup, setNewCheckGroup] = useState("Khác");
  const [restorePreview, setRestorePreview] = useState<PlanState | null>(null);
  const [restoreUndo, setRestoreUndo] = useState<PlanState | null>(null);
  const [restoreUndoFingerprint, setRestoreUndoFingerprint] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const restoreInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      let dbState: PlanState | null = null;
      const db = await openStateDB();
      if (db) {
        const raw = await idbGet(db, "current");
        if (raw && typeof raw === "object") dbState = normalizeState(raw);
        db.close();
      }
      let localState: PlanState | null = null;
      let legacyState: PlanState | null = null;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) localState = normalizeState(JSON.parse(raw));
      } catch { /* use the other available copy */ }
      if (!localState) {
        try {
          const rawLegacy = localStorage.getItem(LEGACY_KEY);
          if (rawLegacy) legacyState = migrateLegacyState(JSON.parse(rawLegacy));
        } catch { /* malformed legacy data is left untouched */ }
      }
      const localStamp = Number(localState?._travelPlanSavedAt) || 0;
      const dbStamp = Number(dbState?._travelPlanSavedAt) || 0;
      const chosen = localState && (!dbState || localStamp >= dbStamp)
        ? localState : dbState || legacyState || defaultState();
      if (!alive) return;
      setPlan(normalizeState(chosen));
      setStorageInfo(dbState || localState ? "Đã khôi phục kế hoạch trên thiết bị." : legacyState ? "Đã chuyển kế hoạch cũ sang phiên bản mới." : "Chưa có kế hoạch cũ. Bắt đầu chuyến đi mới.");
      setReady(true);
    })();
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!restoreUndo || !restoreUndoFingerprint) return;
    if (planFingerprint(plan) !== restoreUndoFingerprint) {
      setRestoreUndo(null);
      setRestoreUndoFingerprint("");
    }
  }, [plan, restoreUndo, restoreUndoFingerprint]);

  useEffect(() => {
    if (!ready) return;
    const snapshot = { ...clone(plan), _travelPlanSavedAt: Date.now() };
    let localSaved = false;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot)); localSaved = true; }
    catch { /* IndexedDB may still have room */ }
    saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
      const db = await openStateDB();
      let idbSaved = false;
      if (db) { idbSaved = await idbPut(db, "current", snapshot); db.close(); }
      if (idbSaved && localSaved) setStorageInfo("Đã lưu IndexedDB và bản dự phòng localStorage trên thiết bị này.");
      else if (idbSaved) setStorageInfo("Đã lưu IndexedDB trên thiết bị này; localStorage không khả dụng.");
      else if (localSaved) setStorageInfo("Đã lưu localStorage dự phòng trên thiết bị này.");
      else setStorageInfo("Không lưu được. Hãy xuất file sao lưu JSON trong tab Chuẩn bị.");
    });
  }, [plan, ready]);

  const refreshPublicData = async () => {
    setPlacesLoading(true); setArticlesLoading(true); setWeatherLoading(true);
    setPlacesError(""); setArticlesError(""); setWeatherError("");
    const tasks = [
      fetch("/api/map/places", { cache: "no-store", headers: { Accept: "application/json" } })
        .then(async r => { if (!r.ok) throw new Error("HTTP " + r.status); const data = await r.json(); if (!Array.isArray(data)) throw new Error("Dữ liệu bản đồ không đúng định dạng."); setPlaces(data); setPlacesCached(false); try { localStorage.setItem(MAP_CACHE_KEY, JSON.stringify(data)); } catch { /* cache is optional */ } })
        .catch(e => setPlacesError("Chưa tải được dữ liệu bản đồ: " + (e?.message || "Lỗi kết nối"))).finally(() => setPlacesLoading(false)),
      fetch("/api/map/content?kind=articles", { cache: "no-store", headers: { Accept: "application/json" } })
        .then(async r => { if (!r.ok) throw new Error("HTTP " + r.status); const data = await r.json(); if (!Array.isArray(data?.items)) throw new Error("Dữ liệu bài viết không đúng định dạng."); setArticles(data.items.filter((a: any) => a && !a.isDeleted && a.isPublished !== false)); setArticlesCached(false); try { localStorage.setItem(ARTICLES_CACHE_KEY, JSON.stringify(data.items)); } catch { /* cache is optional */ } })
        .catch(e => setArticlesError("Chưa tải được bài viết CMS: " + (e?.message || "Lỗi kết nối"))).finally(() => setArticlesLoading(false)),
      Promise.allSettled(["moc-chau-center", "nong-truong", "van-ho"].map(async location => {
        const r = await fetch("/api/weather?location=" + encodeURIComponent(location), { cache: "no-store", headers: { Accept: "application/json" } });
        const data = await r.json();
        if (!r.ok || !data?.location?.id) throw new Error("Không tải được " + location + " (HTTP " + r.status + ")");
        return data as WeatherPayload;
      })).then(results => {
        const available = results.filter((x): x is PromiseFulfilledResult<WeatherPayload> => x.status === "fulfilled").map(x => x.value);
        setWeather(available);
        if (!available.length) throw new Error("Nguồn thời tiết hiện không trả dữ liệu cho các khu vực.");
        if (available.length < 3) setWeatherError("Một số khu vực chưa có dữ liệu; các khu vực còn lại vẫn hiển thị bình thường.");
      }).catch(e => setWeatherError("Chưa lấy được dự báo thời tiết: " + (e?.message || "Lỗi kết nối"))).finally(() => setWeatherLoading(false)),
    ];
    await Promise.all(tasks);
  };
  useEffect(() => {
    try {
      const cachedPlaces = JSON.parse(localStorage.getItem(MAP_CACHE_KEY) || "null");
      if (Array.isArray(cachedPlaces)) { setPlaces(cachedPlaces); setPlacesCached(true); }
    } catch { /* ignore malformed cache */ }
    try {
      const cachedArticles = JSON.parse(localStorage.getItem(ARTICLES_CACHE_KEY) || "null");
      if (Array.isArray(cachedArticles)) { setArticles(cachedArticles.filter((a: any) => a && !a.isDeleted && a.isPublished !== false)); setArticlesCached(true); }
    } catch { /* ignore malformed cache */ }
    void refreshPublicData();
  }, []);

  const updateProfile = <K extends keyof PlanState["profile"],>(key: K, value: PlanState["profile"][K]) => {
    setPlan(prev => ({ ...prev, profile: { ...prev.profile, [key]: value } }));
  };
  const selectedDay = plan.days.find(d => d.day === plan.selectedDay) || plan.days[0];
  const allActivities = plan.days.reduce((sum, d) => sum + d.items.length, 0);
  const allReserved = plan.days.reduce((sum, d) => sum + d.reserve.length, 0);
  const tripDays = plan.profile.startDate && plan.profile.endDate
    ? Math.max(1, Math.floor((Date.parse(plan.profile.endDate + "T12:00:00+07:00") - Date.parse(plan.profile.startDate + "T12:00:00+07:00")) / 86400000) + 1)
    : plan.days.length;
  const selectedWeather = weather.find(p => p.location?.id === weatherLocation) || weather[0];
  const weatherSlots = selectedWeather?.hourly || [];
  const dailyWeather = selectedWeather?.daily || [];
  const filteredPlaces = useMemo(() => places.filter(p => {
    const q = placeSearch.trim().toLocaleLowerCase("vi");
    if (q && ![p.name, p.description, p.highlights, p.condition, p.category].join(" ").toLocaleLowerCase("vi").includes(q)) return false;
    if (placeFilter === "food" && !isFood(p.category)) return false;
    if (placeFilter === "stay" && !isStay(p.category)) return false;
    if (placeFilter === "farm" && p.category !== "farm") return false;
    if (placeFilter === "cafe" && p.category !== "cafe") return false;
    if (placeFilter === "sight" && (isFood(p.category) || isStay(p.category))) return false;
    return true;
  }), [places, placeSearch, placeFilter]);

  const setTab = (tab: "today" | "schedule" | "content" | "prep") => {
    setActiveTab(tab);
    setPlan(prev => ({ ...prev, activeTab: tab }));
  };
  const addDay = () => {
    if (plan.mode_locked) return;
    const next = Math.max(0, ...plan.days.map(d => d.day)) + 1;
    setPlan(prev => ({ ...prev, days: [...prev.days, { day: next, title: "Ngày " + next, items: [], reserve: [] }], selectedDay: next }));
  };
  const deleteDay = (dayNumber: number) => {
    if (plan.mode_locked || plan.days.length <= 1) return;
    const index = plan.days.findIndex(d => d.day === dayNumber);
    if (index < 0 || !window.confirm("Xóa " + (plan.days[index]?.title || ("Ngày " + dayNumber)) + "? Các hoạt động sẽ được chuyển sang mục dự phòng của ngày liền kề.")) return;
    setPlan(prev => {
      const removed = prev.days.find(d => d.day === dayNumber);
      if (!removed || prev.days.length <= 1) return prev;
      const remaining = prev.days.filter(d => d.day !== dayNumber);
      const destinationIndex = Math.max(0, index - 1);
      const days = remaining.map((d, i) => {
        const nextDay = i + 1;
        const title = d.title === "Ngày " + d.day ? "Ngày " + nextDay : d.title;
        return {
          ...d, day: nextDay, title,
          reserve: i === destinationIndex ? [...d.reserve, ...removed.items, ...removed.reserve] : d.reserve,
        };
      });
      const outfits = prev.outfits.map(o => ({
        ...o,
        day: o.day === dayNumber ? destinationIndex + 1 : o.day > dayNumber ? o.day - 1 : o.day,
      }));
      return { ...prev, days, outfits, selectedDay: destinationIndex + 1 };
    });
  };
  const renameDay = (dayNumber: number) => {
    if (plan.mode_locked) return;
    const day = plan.days.find(d => d.day === dayNumber);
    const title = window.prompt("Tên ngày", day?.title || "Ngày " + dayNumber);
    if (title === null) return;
    setPlan(prev => ({ ...prev, days: prev.days.map(d => d.day === dayNumber ? { ...d, title: safeText(title.trim() || ("Ngày " + dayNumber), 100) } : d) }));
  };
  const saveActivity = () => {
    if (!activityDraft || !activityDraft.title.trim()) { setError("Nhập tên hoạt động trước khi lưu."); return; }
    const { day, ...item } = activityDraft;
    setPlan(prev => ({
      ...prev,
      days: prev.days.map(d => {
        const remaining = d.items.filter(x => x.id !== item.id);
        return d.day === day
          ? { ...d, items: [...remaining, item].sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99")) }
          : { ...d, items: remaining };
      }),
    }));
    setActivityDraft(null); setError("");
  };
  const editActivity = (item: Activity, day: number) => setActivityDraft({ ...item, day });
  const addActivity = () => setActivityDraft({ id: uid(), day: plan.selectedDay, time: "", title: "", note: "", category: "other", cost: null });
  const deleteActivity = (id: string, day: number) => {
    if (!window.confirm("Xóa hoạt động này khỏi lịch trình?")) return;
    setPlan(prev => ({ ...prev, days: prev.days.map(d => d.day === day ? { ...d, items: d.items.filter(x => x.id !== id) } : d) }));
  };
  const moveToReserve = (id: string, day: number) => setPlan(prev => ({
    ...prev, days: prev.days.map(d => d.day === day ? { ...d, items: d.items.filter(x => x.id !== id), reserve: [...d.reserve, ...(d.items.filter(x => x.id === id))] } : d),
  }));
  const restoreReserve = (id: string, day: number) => setPlan(prev => ({
    ...prev, days: prev.days.map(d => d.day === day ? { ...d, reserve: d.reserve.filter(x => x.id !== id), items: [...d.items, ...d.reserve.filter(x => x.id === id)].sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99")) } : d),
  }));
  const addPlaceToDay = (place: PublicPlace) => {
    if (plan.mode_locked) return;
    const item: Activity = {
      id: uid(), time: "", title: place.name,
      note: place.highlights || place.description || "",
      category: isFood(place.category) ? "food" : "sightseeing",
      placeId: place.id, lat: place.lat, lng: place.lng, cost: null,
    };
    setPlan(prev => ({ ...prev, days: prev.days.map(d => d.day === prev.selectedDay ? { ...d, items: [...d.items, item] } : d) }));
    setNotice("Đã thêm " + place.name + " vào " + (selectedDay?.title || "lịch trình") + ". Giá và giờ chưa có nguồn được để trống.");
  };
  const togglePlaceSaved = (id: string) => setPlan(prev => ({
    ...prev, selectedPlaceIds: prev.selectedPlaceIds.includes(id) ? prev.selectedPlaceIds.filter(x => x !== id) : [...prev.selectedPlaceIds, id],
  }));
  const addHotel = () => setHotelDraft({ id: uid(), name: "", address: "", phone: "", map: "" });
  const addEmergencyContact = () => setEmergencyDraft({ id: uid(), name: "", phone: "", note: "" });
  const saveEmergencyContact = () => {
    if (!emergencyDraft || !emergencyDraft.name.trim() || !emergencyDraft.phone.trim()) { setError("Nhập tên liên hệ và số điện thoại."); return; }
    setPlan(prev => ({ ...prev, emergencyContacts: prev.emergencyContacts.some(c => c.id === emergencyDraft.id) ? prev.emergencyContacts.map(c => c.id === emergencyDraft.id ? emergencyDraft : c) : [...prev.emergencyContacts, emergencyDraft] }));
    setEmergencyDraft(null); setError("");
  };
  const saveHotel = () => {
    if (!hotelDraft || !hotelDraft.name.trim()) { setError("Nhập tên nơi lưu trú."); return; }
    setPlan(prev => ({ ...prev, hotels: prev.hotels.some(h => h.id === hotelDraft.id) ? prev.hotels.map(h => h.id === hotelDraft.id ? hotelDraft : h) : [...prev.hotels, hotelDraft] }));
    setHotelDraft(null); setError("");
  };
  const addOutfit = () => setOutfitDraft({ id: uid(), day: plan.selectedDay, title: "", note: "" });
  const saveOutfit = () => {
    if (!outfitDraft || !outfitDraft.title.trim()) { setError("Nhập tên trang phục hoặc hoạt động."); return; }
    setPlan(prev => ({ ...prev, outfits: prev.outfits.some(o => o.id === outfitDraft.id) ? prev.outfits.map(o => o.id === outfitDraft.id ? outfitDraft : o) : [...prev.outfits, outfitDraft] }));
    setOutfitDraft(null); setError("");
  };
  const addExpense = () => setExpenseDraft({ id: uid(), title: "", amount: 0, group: "Khác", when: "", date: vietnamToday() });
  const saveExpense = () => {
    if (!expenseDraft || !expenseDraft.title.trim() || expenseDraft.amount <= 0) { setError("Nhập nội dung và số tiền chi hợp lệ."); return; }
    setPlan(prev => ({ ...prev, budget: { ...prev.budget, expenses: prev.budget.expenses.some(e => e.id === expenseDraft.id) ? prev.budget.expenses.map(e => e.id === expenseDraft.id ? expenseDraft : e) : [...prev.budget.expenses, expenseDraft] } }));
    setExpenseDraft(null); setError("");
  };
  const addNote = () => setNoteDraft({ id: uid(), title: "", body: "", updatedAt: new Date().toISOString() });
  const saveNote = () => {
    if (!noteDraft || !noteDraft.title.trim()) { setError("Nhập tiêu đề ghi chú."); return; }
    const saved = { ...noteDraft, updatedAt: new Date().toISOString() };
    setPlan(prev => ({ ...prev, contentNotes: prev.contentNotes.some(n => n.id === saved.id) ? prev.contentNotes.map(n => n.id === saved.id ? saved : n) : [saved, ...prev.contentNotes] }));
    setNoteDraft(null); setError("");
  };
  const toggleChecklist = (id: string) => setPlan(prev => ({ ...prev, checklist: prev.checklist.map(c => c.id === id ? { ...c, done: !c.done } : c) }));
  const addChecklistItem = () => {
    if (!newCheckText.trim()) return;
    setPlan(prev => ({ ...prev, checklist: [...prev.checklist, { id: uid(), group: newCheckGroup, text: safeText(newCheckText.trim(), 240), done: false }] }));
    setNewCheckText("");
  };
  const removeChecklistItem = (id: string) => setPlan(prev => ({ ...prev, checklist: prev.checklist.filter(c => c.id !== id) }));
  const lockTrip = () => {
    const missing: string[] = [];
    if (!plan.profile.startDate) missing.push("chưa chọn ngày đi");
    if (plan.profile.mode === "self" && !plan.hotels.length) missing.push("chưa thêm nơi lưu trú");
    if (plan.profile.mode === "self" && plan.hotels.some(h => !h.address.trim())) missing.push("có nơi lưu trú chưa nhập địa chỉ");
    const unchecked = plan.checklist.filter(c => !c.done).length;
    if (unchecked) missing.push(unchecked + " mục chuẩn bị chưa đánh dấu");
    const message = missing.length ? "Cần kiểm tra: " + missing.join("; ") + ".\nBạn vẫn có thể chốt chuyến sau khi xem lại." : "Thông tin cơ bản đã sẵn sàng.";
    if (!window.confirm(message + "\nChốt chuyến sẽ ẩn các nút sửa/xóa. Bạn có thể mở khóa bất cứ lúc nào.")) return;
    setPlan(prev => ({ ...prev, mode_locked: true, force_prep: false }));
  };
  const unlockTrip = () => {
    setPlan(prev => ({ ...prev, mode_locked: false, force_prep: true }));
    setNotice("Đã mở khóa. Bạn có thể chỉnh sửa kế hoạch.");
  };
  const exportBackup = () => {
    const snapshot = { ...clone(plan), _travelPlanSavedAt: Date.now() };
    const blob = new Blob([JSON.stringify({ format: "travel-plan-backup-v1", exported_at: new Date().toISOString(), state: snapshot }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "travel-plan-backup-moc-chau.json";
    document.body.appendChild(a); a.click(); a.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("Đã xuất bản sao lưu JSON. File chỉ chứa dữ liệu Travel Plan.");
  };
  const readRestoreFile = async (file?: File) => {
    if (!file) return;
    setError(""); setRestorePreview(null);
    if (file.size > 15 * 1024 * 1024) { setError("File sao lưu vượt quá 15 MB."); return; }
    try {
      const raw = JSON.parse(await file.text());
      if (raw?.format !== "travel-plan-backup-v1" || !raw.state || !Array.isArray(raw.state.days)) throw new Error("Không phải file sao lưu Travel Plan hợp lệ.");
      setRestorePreview(normalizeState(raw.state));
    } catch (e: any) { setError("Không đọc được file: " + (e?.message || "JSON không hợp lệ.")); }
  };
  const applyRestore = () => {
    if (!restorePreview) return;
    if (!window.confirm("Khôi phục sẽ thay toàn bộ kế hoạch Travel Plan trên thiết bị này. Bản hiện tại được giữ để có thể hoàn tác. Tiếp tục?")) return;
    const restored = { ...normalizeState(restorePreview), welcomed: true, activeTab: "today" as const };
    setRestoreUndo(clone(plan));
    setRestoreUndoFingerprint(planFingerprint(restored));
    setPlan(restored); setActiveTab("today");
    setRestorePreview(null);
    setNotice("Đã khôi phục bản sao lưu. Có thể hoàn tác trong tab Chuẩn bị.");
  };
  const undoRestore = () => {
    if (!restoreUndo) return;
    setPlan(normalizeState(restoreUndo)); setRestoreUndo(null); setRestoreUndoFingerprint("");
    setNotice("Đã hoàn tác lần khôi phục gần nhất.");
  };
  const dayLabel = (date: string) => date ? new Date(date + "T12:00:00+07:00").toLocaleDateString("vi-VN", { weekday: "short", timeZone: "Asia/Ho_Chi_Minh" }) : "";
  const tabItems = [
    { id: "today" as const, label: "Hôm nay", icon: Sun },
    { id: "schedule" as const, label: "Lịch trình", icon: CalendarDays },
    { id: "content" as const, label: "Nội dung", icon: BookOpen },
    { id: "prep" as const, label: "Chuẩn bị", icon: Backpack },
  ];
  const weatherCurrent = selectedWeather?.current;
  const weatherUpdated = selectedWeather?.fetchedAt ? new Date(selectedWeather.fetchedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : selectedWeather?.updatedAtTimeOnly || "";
  const totalSpent = plan.budget.expenses.reduce((sum, e) => sum + e.amount, 0);
  const checklistDone = plan.checklist.filter(c => c.done).length;

  const renderActivityForm = () => activityDraft && (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-extrabold text-sm text-emerald-950">{activityDraft.title ? "Sửa hoạt động" : "Thêm hoạt động"}</h3>
        <button type="button" className={buttonClass} onClick={() => setActivityDraft(null)}><X className="w-4 h-4" /> Đóng</button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="text-xs font-bold text-stone-600">Ngày
          <select className={fieldClass + " mt-1"} value={activityDraft.day} onChange={e => setActivityDraft({ ...activityDraft, day: Number(e.target.value) })}>
            {plan.days.map(d => <option key={d.day} value={d.day}>{d.title}</option>)}
          </select>
        </label>
        <label className="text-xs font-bold text-stone-600">Giờ (nếu đã xác định)
          <input className={fieldClass + " mt-1"} type="time" value={activityDraft.time} onChange={e => setActivityDraft({ ...activityDraft, time: e.target.value })} />
        </label>
        <label className="text-xs font-bold text-stone-600">Nhóm hoạt động
          <select className={fieldClass + " mt-1"} value={activityDraft.category} onChange={e => setActivityDraft({ ...activityDraft, category: e.target.value })}>
            <option value="sightseeing">Tham quan</option><option value="food">Ăn uống</option><option value="travel">Di chuyển</option><option value="stay">Lưu trú</option><option value="other">Khác</option>
          </select>
        </label>
      </div>
      <label className="block text-xs font-bold text-stone-600">Tên hoạt động
        <input className={fieldClass + " mt-1"} value={activityDraft.title} onChange={e => setActivityDraft({ ...activityDraft, title: e.target.value })} placeholder="Ví dụ: Tham quan điểm đến…" />
      </label>
      <label className="block text-xs font-bold text-stone-600">Ghi chú / địa chỉ / nguồn
        <textarea className={fieldClass + " mt-1 min-h-20"} value={activityDraft.note} onChange={e => setActivityDraft({ ...activityDraft, note: e.target.value })} placeholder="Ghi chú cá nhân; không nhập thông tin chưa xác minh như giá hoặc giờ mở cửa." />
      </label>
      <label className="block text-xs font-bold text-stone-600">Chi phí dự kiến (để trống nếu chưa có nguồn)
        <input className={fieldClass + " mt-1"} type="number" min="0" value={activityDraft.cost ?? ""} onChange={e => setActivityDraft({ ...activityDraft, cost: e.target.value === "" ? null : safeAmount(e.target.value) })} placeholder="Chưa có dữ liệu" />
      </label>
      <div className="flex justify-end"><button type="button" className={primaryClass} onClick={saveActivity}><Check className="w-4 h-4" /> Lưu hoạt động</button></div>
    </div>
  );

  const renderHotelForm = () => hotelDraft && (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
      <div className="flex justify-between items-center"><h3 className="font-extrabold text-sm">Thông tin lưu trú</h3><button className={buttonClass} onClick={() => setHotelDraft(null)} type="button"><X className="w-4 h-4" /> Đóng</button></div>
      <label className="block text-xs font-bold text-stone-600">Tên nơi lưu trú<input className={fieldClass + " mt-1"} value={hotelDraft.name} onChange={e => setHotelDraft({ ...hotelDraft, name: e.target.value })} /></label>
      <label className="block text-xs font-bold text-stone-600">Địa chỉ đầy đủ<input className={fieldClass + " mt-1"} value={hotelDraft.address} onChange={e => setHotelDraft({ ...hotelDraft, address: e.target.value })} /></label>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="block text-xs font-bold text-stone-600">Điện thoại<input className={fieldClass + " mt-1"} value={hotelDraft.phone} onChange={e => setHotelDraft({ ...hotelDraft, phone: e.target.value })} /></label>
        <label className="block text-xs font-bold text-stone-600">Link bản đồ (nếu có)<input className={fieldClass + " mt-1"} value={hotelDraft.map} onChange={e => setHotelDraft({ ...hotelDraft, map: e.target.value })} placeholder="https://…" /></label>
      </div>
      <div className="flex justify-end"><button type="button" className={primaryClass} onClick={saveHotel}><Check className="w-4 h-4" /> Lưu nơi lưu trú</button></div>
    </div>
  );

  const renderOutfitForm = () => outfitDraft && (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
      <div className="flex justify-between items-center"><h3 className="font-extrabold text-sm">Gợi ý trang phục / hoạt động</h3><button className={buttonClass} type="button" onClick={() => setOutfitDraft(null)}><X className="w-4 h-4" /> Đóng</button></div>
      <div className="grid sm:grid-cols-3 gap-3">
        <label className="text-xs font-bold text-stone-600">Ngày<select className={fieldClass + " mt-1"} value={outfitDraft.day} onChange={e => setOutfitDraft({ ...outfitDraft, day: Number(e.target.value) })}>{plan.days.map(d => <option key={d.day} value={d.day}>{d.title}</option>)}</select></label>
        <label className="text-xs font-bold text-stone-600 sm:col-span-2">Tên trang phục / hoạt động<input className={fieldClass + " mt-1"} value={outfitDraft.title} onChange={e => setOutfitDraft({ ...outfitDraft, title: e.target.value })} /></label>
      </div>
      <label className="block text-xs font-bold text-stone-600">Ghi chú<textarea className={fieldClass + " mt-1 min-h-16"} value={outfitDraft.note} onChange={e => setOutfitDraft({ ...outfitDraft, note: e.target.value })} /></label>
      <div className="flex justify-end"><button type="button" className={primaryClass} onClick={saveOutfit}>Lưu</button></div>
    </div>
  );

  const renderExpenseForm = () => expenseDraft && (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
      <div className="flex justify-between items-center"><h3 className="font-extrabold text-sm">Khoản chi</h3><button className={buttonClass} type="button" onClick={() => setExpenseDraft(null)}><X className="w-4 h-4" /> Đóng</button></div>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-xs font-bold text-stone-600">Nội dung<input className={fieldClass + " mt-1"} value={expenseDraft.title} onChange={e => setExpenseDraft({ ...expenseDraft, title: e.target.value })} /></label>
        <label className="text-xs font-bold text-stone-600">Số tiền (đ)<input className={fieldClass + " mt-1"} type="number" min="0" value={expenseDraft.amount || ""} onChange={e => setExpenseDraft({ ...expenseDraft, amount: safeAmount(e.target.value) })} /></label>
        <label className="text-xs font-bold text-stone-600">Nhóm<select className={fieldClass + " mt-1"} value={expenseDraft.group} onChange={e => setExpenseDraft({ ...expenseDraft, group: e.target.value })}>{["Di chuyển", "Lưu trú", "Ăn uống", "Vé / trải nghiệm", "Mua sắm", "Khác"].map(x => <option key={x}>{x}</option>)}</select></label>
        <label className="text-xs font-bold text-stone-600">Ngày<input className={fieldClass + " mt-1"} type="date" value={expenseDraft.date} onChange={e => setExpenseDraft({ ...expenseDraft, date: e.target.value })} /></label>
      </div>
      <label className="block text-xs font-bold text-stone-600">Ghi chú<input className={fieldClass + " mt-1"} value={expenseDraft.when} onChange={e => setExpenseDraft({ ...expenseDraft, when: e.target.value })} /></label>
      <div className="flex justify-end"><button type="button" className={primaryClass} onClick={saveExpense}>Lưu khoản chi</button></div>
    </div>
  );

  const renderNoteForm = () => noteDraft && (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
      <div className="flex justify-between items-center"><h3 className="font-extrabold text-sm">Ghi chú nội dung</h3><button className={buttonClass} type="button" onClick={() => setNoteDraft(null)}><X className="w-4 h-4" /> Đóng</button></div>
      <label className="block text-xs font-bold text-stone-600">Tiêu đề<input className={fieldClass + " mt-1"} value={noteDraft.title} onChange={e => setNoteDraft({ ...noteDraft, title: e.target.value })} /></label>
      <label className="block text-xs font-bold text-stone-600">Nội dung<textarea className={fieldClass + " mt-1 min-h-28"} value={noteDraft.body} onChange={e => setNoteDraft({ ...noteDraft, body: e.target.value })} /></label>
      <div className="flex justify-end"><button type="button" className={primaryClass} onClick={saveNote}>Lưu ghi chú</button></div>
    </div>
  );

  return (
    <section id="travel_plan_v2" className="min-h-screen bg-[#f6faf7] px-3 py-5 text-left text-stone-800 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-7xl space-y-5">
        <header className="rounded-3xl bg-gradient-to-br from-[#153b2c] via-[#1b4332] to-[#27634a] p-5 text-white shadow-lg sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] font-black uppercase tracking-[0.15em] text-emerald-100"><Compass className="h-3.5 w-3.5" /> Mộc Châu Travel · Travel Plan V2</span>
              <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-4xl">Lên kế hoạch khám phá Mộc Châu</h1>
              <p className="mt-2 max-w-2xl text-xs leading-relaxed text-emerald-50/90 sm:text-sm">Tạo lịch trình theo ngày, lưu địa điểm từ bản đồ website, chuẩn bị hành lý và ghi lại nội dung chuyến đi trong một nơi.</p>
            </div>
            <div className="rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-xs text-emerald-50">
              <div className="flex items-center gap-2 font-bold"><ShieldCheck className="h-4 w-4" /> Kế hoạch cá nhân</div>
              <p className="mt-1 max-w-48 text-[11px] leading-relaxed text-white/75">Lưu trên thiết bị này; chưa đồng bộ nhiều thiết bị.</p>
            </div>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-2xl bg-black/15 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/80">Thời gian</p><p className="mt-1 text-sm font-extrabold">{fmtDate(plan.profile.startDate)}{plan.profile.endDate ? " – " + fmtDate(plan.profile.endDate) : ""}</p></div>
            <div className="rounded-2xl bg-black/15 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/80">Số ngày</p><p className="mt-1 text-xl font-black tabular-nums">{tripDays}</p></div>
            <div className="rounded-2xl bg-black/15 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/80">Số người</p><p className="mt-1 text-xl font-black tabular-nums">{plan.profile.people}</p></div>
            <div className="rounded-2xl bg-black/15 p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-emerald-100/80">Hoạt động</p><p className="mt-1 text-xl font-black tabular-nums">{allActivities}</p></div>
          </div>
        </header>

        <nav className="sticky top-0 z-20 -mx-1 flex gap-2 overflow-x-auto rounded-2xl border border-stone-200 bg-white/95 p-2 shadow-sm backdrop-blur">
          {tabItems.map(tab => {
            const Icon = tab.icon;
            return <button key={tab.id} type="button" onClick={() => setTab(tab.id)} className={"flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 text-xs font-extrabold transition-colors " + (activeTab === tab.id ? "bg-[#1b4332] text-white shadow-sm" : "text-stone-600 hover:bg-emerald-50 hover:text-emerald-900")}>
              <Icon className="h-4 w-4" /> {tab.label}
            </button>;
          })}
          <div className="ml-auto hidden items-center pr-2 text-[10px] font-semibold text-stone-400 sm:flex">{plan.mode_locked ? <><Lock className="mr-1 h-3.5 w-3.5" /> Đã chốt chuyến</> : storageInfo}</div>
        </nav>

        {notice && <div role="status" className="flex items-start justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs text-emerald-900"><span>{notice}</span><button type="button" onClick={() => setNotice("")} aria-label="Đóng thông báo"><X className="h-4 w-4" /></button></div>}
        {error && <div role="alert" className="flex items-start justify-between gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs text-red-800"><span>{error}</span><button type="button" onClick={() => setError("")} aria-label="Đóng lỗi"><X className="h-4 w-4" /></button></div>}

        {activeTab === "today" && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">Tổng quan chuyến đi</p><h2 className="mt-1 text-lg font-black text-[#1b4332]">{plan.profile.tripTitle || "Chuyến đi Mộc Châu"}</h2></div><button type="button" className={buttonClass} onClick={() => setTab("prep")}><Pencil className="h-3.5 w-3.5" /> Sửa thông tin</button></div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div className="rounded-xl bg-stone-50 p-3"><CalendarDays className="h-4 w-4 text-emerald-700" /><p className="mt-2 text-stone-500">Khởi hành</p><b>{fmtDate(plan.profile.startDate)}</b></div>
                  <div className="rounded-xl bg-stone-50 p-3"><Users className="h-4 w-4 text-emerald-700" /><p className="mt-2 text-stone-500">Số người</p><b>{plan.profile.people} người</b></div>
                  <div className="rounded-xl bg-stone-50 p-3"><MapPin className="h-4 w-4 text-emerald-700" /><p className="mt-2 text-stone-500">Điểm đã lưu</p><b>{plan.selectedPlaceIds.length} địa điểm</b></div>
                  <div className="rounded-xl bg-stone-50 p-3"><ListChecks className="h-4 w-4 text-emerald-700" /><p className="mt-2 text-stone-500">Chuẩn bị</p><b>{checklistDone}/{plan.checklist.length} mục</b></div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" className={primaryClass} onClick={() => setTab("schedule")}><CalendarDays className="h-4 w-4" /> Mở lịch trình</button>
                  <a href={MAP_URL} className={buttonClass}><MapPinned className="h-4 w-4" /> Mở bản đồ website</a>
                  <button type="button" className={buttonClass} onClick={() => setTab("content")}><BookOpen className="h-4 w-4" /> Cẩm nang & nội dung</button>
                  <button type="button" className={buttonClass} onClick={() => setTab("prep")}><Backpack className="h-4 w-4" /> Chuẩn bị</button>
                </div>
              </section>

              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">Dự báo thời tiết</p><h2 className="mt-1 text-lg font-black text-[#1b4332]">Trung tâm · Nông trường · Vân Hồ</h2></div><button type="button" className={buttonClass} onClick={() => void refreshPublicData()} disabled={weatherLoading}><RefreshCw className={"h-3.5 w-3.5 " + (weatherLoading ? "animate-spin" : "")} /> Cập nhật</button></div>
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {weather.map(p => <button key={p.location.id} type="button" onClick={() => setWeatherLocation(p.location.id)} className={"shrink-0 rounded-xl px-3 py-2 text-xs font-bold " + (weatherLocation === p.location.id ? "bg-emerald-900 text-white" : "bg-stone-100 text-stone-700")}>{p.location.shortName || p.location.name}</button>)}
                </div>
                {weatherLoading ? <p className="mt-4 text-xs text-stone-500">Đang tải dữ liệu dự báo…</p> : !selectedWeather?.success ? <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{weatherError || selectedWeather?.error || "Chưa có dữ liệu thời tiết cho khu vực này."}</p> : weatherCurrent ? <>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl bg-[#edf7f0] p-3"><CloudSun className="h-5 w-5 text-emerald-800" /><p className="mt-2 text-[11px] text-stone-600">{weatherCurrent.conditionText || "Hiện tại"}</p><b className="text-2xl text-[#1b4332]">{weatherCurrent.temperature ?? "—"}°C</b><p className="text-[10px] text-stone-500">Cảm giác {weatherCurrent.apparentTemperature ?? "—"}°C</p></div>
                    <div className="rounded-xl bg-stone-50 p-3"><p className="text-[11px] text-stone-500">Độ ẩm</p><b className="mt-2 block text-xl">{weatherCurrent.humidity ?? "—"}%</b></div>
                    <div className="rounded-xl bg-stone-50 p-3"><p className="text-[11px] text-stone-500">Tốc độ gió</p><b className="mt-2 block text-xl">{weatherCurrent.windSpeed ?? "—"} m/s</b></div>
                    <div className="rounded-xl bg-stone-50 p-3"><p className="text-[11px] text-stone-500">Xác suất mưa trong ngày</p><b className="mt-2 block text-xl">{weatherCurrent.rainProbabilityToday ?? "—"}%</b></div>
                  </div>
                  <p className="mt-3 text-[11px] text-stone-500">{selectedWeather.location.name} · Nguồn: {selectedWeather.source} · Lấy dữ liệu lúc {weatherUpdated || "chưa rõ"} {selectedWeather.cached ? "· dữ liệu cache" : ""}. {selectedWeather.sourceUrl && <a className="font-bold text-emerald-800 underline" href={selectedWeather.sourceUrl} target="_blank" rel="noreferrer">Xem nguồn</a>}</p>
                  {weatherError && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-900">{weatherError}</p>}
                  <div className="mt-4"><h3 className="text-xs font-extrabold text-stone-700">Dự báo 7 ngày</h3><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {dailyWeather.slice(0, 7).map((d, i) => <div key={d.date || i} className="rounded-xl border border-stone-100 p-3"><b className="text-xs">{d.dayLabel} · {d.dateLabel}</b><p className="mt-1 text-sm font-black text-emerald-900">{d.tempMin}° / {d.tempMax}°</p><p className="mt-1 text-[10px] text-stone-600">{d.conditionText}</p><p className="mt-1 text-[10px] text-stone-500">Mưa: {d.precipitationProbabilityMax ?? "—"}%{d.precipitationMm !== undefined ? " · " + d.precipitationMm + " mm" : ""}</p></div>)}
                  </div></div>
                  <div className="mt-4"><h3 className="text-xs font-extrabold text-stone-700">Dự báo theo giờ</h3><div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                    {weatherSlots.slice(0, 10).map((slot, i) => <div key={slot.time || i} className="min-w-24 rounded-xl bg-stone-50 p-3 text-center"><p className="text-[10px] text-stone-500">{slot.hourLabel}</p><b className="mt-1 block text-lg">{slot.temperature}°</b><p className="mt-1 text-[10px] text-stone-500">{slot.conditionText}</p><p className="text-[10px] text-stone-500">Mưa {slot.precipitationProbability}%</p></div>)}
                  </div></div>
                  {selectedWeather.travelAdvice?.summary && <div className="mt-4 rounded-xl bg-emerald-50 p-3"><p className="text-xs font-extrabold text-emerald-950">{selectedWeather.travelAdvice.suitabilityText}</p><p className="mt-1 text-xs leading-relaxed text-emerald-900">{selectedWeather.travelAdvice.summary}</p>{selectedWeather.travelAdvice.cautions?.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-emerald-900">{selectedWeather.travelAdvice.cautions.slice(0, 3).map((c, i) => <li key={i}>{c}</li>)}</ul>}</div>}
                  <p className="mt-3 rounded-xl bg-amber-50 p-3 text-[11px] leading-relaxed text-amber-900">Đây là dự báo mô hình, không phải quan trắc tại từng điểm. Dự báo hỗ trợ chọn thời điểm đi chơi; săn mây phụ thuộc địa hình và vi khí hậu, không thể cam kết chắc chắn có mây đẹp.</p>
                </> : <p className="mt-4 text-xs text-stone-500">Chưa có dữ liệu thời tiết.</p>}
              </section>
            </div>
            <aside className="space-y-4 lg:col-span-5">
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="font-black text-[#1b4332]">Việc cần làm tiếp theo</h2>
                <div className="mt-3 space-y-2">
                  {[
                    { text: "Hoàn thiện ngày đi và số người", done: !!plan.profile.startDate, tab: "prep" as const },
                    { text: "Thêm địa điểm vào từng ngày", done: allActivities > 0, tab: "schedule" as const },
                    { text: "Xác nhận nơi lưu trú", done: plan.hotels.length > 0 && plan.hotels.every(h => !!h.address.trim()), tab: "prep" as const },
                    { text: "Chuẩn bị hành lý", done: checklistDone === plan.checklist.length && plan.checklist.length > 0, tab: "prep" as const },
                  ].map((item, i) => <button key={i} type="button" onClick={() => setTab(item.tab)} className="flex w-full items-center gap-3 rounded-xl bg-stone-50 p-3 text-left"><span className={"grid h-7 w-7 shrink-0 place-items-center rounded-full " + (item.done ? "bg-emerald-100 text-emerald-800" : "bg-white text-stone-400")}>{item.done ? <Check className="h-4 w-4" /> : <span className="text-xs font-black">{i + 1}</span>}</span><span className="flex-1 text-xs font-semibold">{item.text}</span><ChevronRight className="h-4 w-4 text-stone-400" /></button>)}
                </div>
              </section>
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <h2 className="font-black text-[#1b4332]">Tóm tắt lịch trình</h2>
                {plan.days.map(d => <div key={d.day} className="mt-3 border-b border-stone-100 pb-3 last:border-0"><div className="flex items-center justify-between"><b className="text-xs">{d.title}</b><span className="text-[10px] text-stone-500">{d.items.length} hoạt động</span></div>{d.items.slice(0, 3).map(it => <p key={it.id} className="mt-1 text-xs text-stone-600">{it.time || "Chưa đặt giờ"} · {it.title}</p>)}</div>)}
                {allActivities === 0 && <p className="mt-2 text-xs text-stone-500">Chưa có hoạt động. Hãy chọn địa điểm từ bản đồ website để bắt đầu.</p>}
              </section>
              <section className="rounded-2xl bg-[#1b4332] p-4 text-white sm:p-5">
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-100">Đồng hành cùng QT Limousine</p>
                <h2 className="mt-1 text-lg font-black">Bạn đã sẵn sàng đến Mộc Châu?</h2>
                <p className="mt-1 text-xs text-white/75">Có thể chuyển ngày khởi hành trong kế hoạch sang biểu mẫu đặt xe.</p>
                <button type="button" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-black text-emerald-950" onClick={() => onBookLimousineWithDate(plan.profile.startDate || vietnamToday())}>Đặt xe theo ngày đi <ArrowUpRight className="h-4 w-4" /></button>
              </section>
            </aside>
          </div>
        )}

        {activeTab === "schedule" && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">Thiết kế chuyến đi</p><h2 className="mt-1 text-xl font-black text-[#1b4332]">Lịch trình theo ngày</h2><p className="mt-1 text-xs text-stone-500">Chọn điểm từ dữ liệu công khai trên bản đồ website; giờ và chi phí không có nguồn sẽ để trống.</p></div><a href={MAP_URL} className={buttonClass}><MapPinned className="h-4 w-4" /> Mở bản đồ website</a></div>
              <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
                {plan.days.map(d => <button key={d.day} type="button" onClick={() => setPlan(prev => ({ ...prev, selectedDay: d.day }))} className={"min-w-24 rounded-xl border px-3 py-2 text-left " + (plan.selectedDay === d.day ? "border-emerald-800 bg-emerald-900 text-white" : "border-stone-200 bg-white text-stone-700")}><b className="block text-xs">{d.title}</b><span className={"text-[10px] " + (plan.selectedDay === d.day ? "text-white/70" : "text-stone-400")}>{d.items.length} hoạt động</span></button>)}
                {!plan.mode_locked && <button type="button" className={softClass} onClick={addDay}><Plus className="h-4 w-4" /> Thêm ngày</button>}
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {[
                  { id: "days" as const, label: "Hoạt động trong ngày" },
                  { id: "places" as const, label: "Chọn địa điểm" },
                  { id: "reserve" as const, label: "Dự phòng (" + allReserved + ")" },
                ].map(s => <button key={s.id} type="button" onClick={() => setScheduleSection(s.id)} className={"rounded-xl px-3 py-2 text-xs font-bold " + (scheduleSection === s.id ? "bg-emerald-100 text-emerald-950" : "bg-stone-100 text-stone-600")}>{s.label}</button>)}
                {!plan.mode_locked && <button type="button" className={buttonClass} onClick={() => renameDay(plan.selectedDay)}><Pencil className="h-3.5 w-3.5" /> Đổi tên ngày</button>}
                {!plan.mode_locked && plan.days.length > 1 && <button type="button" className={buttonClass} onClick={() => deleteDay(plan.selectedDay)}><Trash2 className="h-3.5 w-3.5" /> Xóa ngày đang chọn</button>}
              </div>
            </section>

            {scheduleSection === "days" && (
              <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-black text-[#1b4332]">{selectedDay?.title || "Ngày đang chọn"}</h3>{!plan.mode_locked && <button type="button" className={primaryClass} onClick={addActivity}><Plus className="h-4 w-4" /> Thêm hoạt động</button>}</div>
                {renderActivityForm()}
                {(selectedDay?.items || []).slice().sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99")).map(it => <article key={it.id} className="rounded-2xl border border-stone-100 bg-stone-50 p-3 sm:p-4"><div className="flex items-start gap-3"><div className="min-w-14 rounded-xl bg-emerald-100 px-2 py-2 text-center text-xs font-black text-emerald-950">{it.time || "—:—"}</div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h4 className="font-extrabold text-sm text-stone-900">{it.title}</h4><span className="rounded-full bg-white px-2 py-1 text-[10px] font-bold text-stone-500">{it.category === "food" ? "Ăn uống" : it.category === "travel" ? "Di chuyển" : it.category === "stay" ? "Lưu trú" : it.category === "sightseeing" ? "Tham quan" : "Khác"}</span></div>{it.note && <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-stone-600">{it.note}</p>}<div className="mt-2 flex flex-wrap gap-3 text-[10px] text-stone-500">{it.cost !== undefined && it.cost !== null && <span>Chi phí dự kiến: {money(it.cost)}</span>}{it.lat !== undefined && it.lng !== undefined && <a className="font-bold text-emerald-800 underline" href={"https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(it.lat + "," + it.lng)} target="_blank" rel="noreferrer">Chỉ đường Google Maps</a>}</div></div></div>{!plan.mode_locked && <div className="mt-3 flex flex-wrap justify-end gap-2"><button type="button" className={buttonClass} onClick={() => editActivity(it, selectedDay.day)}><Pencil className="h-3.5 w-3.5" /> Sửa</button><button type="button" className={buttonClass} onClick={() => moveToReserve(it.id, selectedDay.day)}>Chuyển dự phòng</button><button type="button" className={buttonClass} onClick={() => deleteActivity(it.id, selectedDay.day)}><Trash2 className="h-3.5 w-3.5" /> Xóa</button></div>}</article>)}
                {(selectedDay?.items || []).length === 0 && <div className="rounded-2xl border border-dashed border-stone-300 p-7 text-center"><CalendarDays className="mx-auto h-8 w-8 text-stone-300" /><p className="mt-2 text-sm font-bold text-stone-700">Ngày này chưa có hoạt động</p><p className="mt-1 text-xs text-stone-500">Chọn địa điểm từ dữ liệu bản đồ hoặc tự thêm hoạt động.</p><button type="button" className={softClass + " mt-3"} onClick={() => setScheduleSection("places")}><MapPin className="h-4 w-4" /> Chọn địa điểm</button></div>}
              </section>
            )}

            {scheduleSection === "places" && (
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-black text-[#1b4332]">Địa điểm từ bản đồ website</h3><button type="button" className={buttonClass} onClick={() => void refreshPublicData()} disabled={placesLoading}><RefreshCw className={"h-3.5 w-3.5 " + (placesLoading ? "animate-spin" : "")} /> Tải lại</button></div>
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-stone-200 px-3"><Search className="h-4 w-4 text-stone-400" /><input className="min-h-11 w-full text-sm outline-none" value={placeSearch} onChange={e => setPlaceSearch(e.target.value)} placeholder="Tìm tên điểm, khu vực, trải nghiệm…" /></div>
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                  {[["all", "Tất cả"], ["sight", "Điểm du lịch"], ["food", "Ăn uống"], ["stay", "Lưu trú"], ["farm", "Farm"], ["cafe", "Cà phê"]].map(([id, label]) => <button key={id} type="button" onClick={() => setPlaceFilter(id)} className={"shrink-0 rounded-xl px-3 py-2 text-xs font-bold " + (placeFilter === id ? "bg-emerald-900 text-white" : "bg-stone-100 text-stone-600")}>{label}</button>)}
                </div>
                {placesError && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{placesError}{placesCached ? " Đang dùng bản lưu trên thiết bị; thông tin có thể cũ." : ""}</p>}{placesCached && !placesError && <p className="mt-2 text-[10px] text-stone-400">Đang có bản lưu cục bộ để dự phòng khi mất kết nối.</p>}
                {placesLoading ? <p className="mt-4 text-xs text-stone-500">Đang tải địa điểm công khai…</p> : filteredPlaces.length ? <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredPlaces.map(p => <article key={p.id} className="rounded-2xl border border-stone-100 bg-stone-50 p-3"><div className="flex gap-3">{p.photos?.[0]?.url && <img src={p.photos[0].url} alt={p.name} loading="lazy" className="h-20 w-24 rounded-xl object-cover" />}<div className="min-w-0 flex-1"><span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">{groupLabel(p.category)}</span><h4 className="mt-1 font-extrabold text-sm">{p.name}</h4><p className="mt-1 line-clamp-3 text-xs text-stone-600">{p.description || "Chưa có mô tả."}</p></div></div>
                    {p.condition && <p className="mt-2 text-xs text-stone-600"><b>Mùa / điều kiện:</b> {p.condition}</p>}
                    <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-stone-500"><span>Giá: {p.price || "Chưa có dữ liệu"}</span><span>Giờ: {p.hours || "Chưa có dữ liệu"}</span>{p.source && <a href={p.source} target="_blank" rel="noreferrer" className="font-bold text-emerald-800 underline">Nguồn</a>}</div>
                    <div className="mt-3 flex flex-wrap gap-2">{!plan.mode_locked && <button type="button" className={primaryClass} onClick={() => addPlaceToDay(p)}><Plus className="h-3.5 w-3.5" /> Thêm vào {selectedDay?.title || "ngày"}</button>}<button type="button" className={buttonClass} onClick={() => togglePlaceSaved(p.id)}>{plan.selectedPlaceIds.includes(p.id) ? "★ Đã lưu" : "☆ Lưu điểm"}</button>{Number.isFinite(p.lat) && Number.isFinite(p.lng) && <a className={buttonClass} href={"https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(p.lat + "," + p.lng)} target="_blank" rel="noreferrer"><MapPin className="h-3.5 w-3.5" /> Google Maps</a>}</div>
                  </article>)}
                </div> : <div className="mt-4 rounded-xl bg-stone-50 p-5 text-center text-xs text-stone-500">Không có địa điểm phù hợp trong dữ liệu công khai hiện tại. Không tự thêm tên quán hoặc điểm chưa được duyệt.</div>}
                <p className="mt-4 text-[11px] text-stone-500">Dữ liệu lấy từ API bản đồ hiện tại của xedimocchau.com. Các điểm đã được lọc theo trạng thái công khai, đối tác và thời gian mùa ở máy chủ.</p>
              </section>
            )}

            {scheduleSection === "reserve" && (
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <h3 className="font-black text-[#1b4332]">Hoạt động dự phòng · {selectedDay?.title}</h3>
                <p className="mt-1 text-xs text-stone-500">Giữ lại hoạt động chưa chắc thực hiện; có thể đưa lại vào lịch trình bất cứ lúc nào.</p>
                {selectedDay?.reserve.map(it => <div key={it.id} className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 p-3"><div><b className="text-sm">{it.title}</b><p className="text-xs text-stone-500">{it.time || "Chưa đặt giờ"} · {it.note}</p></div>{!plan.mode_locked && <button type="button" className={softClass} onClick={() => restoreReserve(it.id, selectedDay.day)}>Đưa lại lịch trình</button>}</div>)}
                {(!selectedDay || !selectedDay.reserve.length) && <p className="mt-4 rounded-xl bg-stone-50 p-5 text-center text-xs text-stone-500">Chưa có hoạt động dự phòng.</p>}
              </section>
            )}
            {plan.mode_locked && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">Kế hoạch đã chốt. Mở khóa trong tab Chuẩn bị nếu muốn chỉnh sửa.</p>}
          </div>
        )}

        {activeTab === "content" && (
          <div className="space-y-4">
            <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">Cẩm nang chuyến đi</p><h2 className="mt-1 text-xl font-black text-[#1b4332]">Nội dung Mộc Châu</h2>
              <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
                {[["articles", "Bài viết"], ["seasons", "Mùa & điểm đến"], ["ideas", "Ý tưởng ảnh / video"], ["notes", "Ghi chú cá nhân"]].map(([id, label]) => <button key={id} type="button" onClick={() => setContentSection(id as any)} className={"shrink-0 rounded-xl px-3 py-2 text-xs font-bold " + (contentSection === id ? "bg-emerald-900 text-white" : "bg-stone-100 text-stone-600")}>{label}</button>)}
              </div>
            </section>
            {contentSection === "articles" && <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex items-center justify-between gap-2"><h3 className="font-black text-[#1b4332]">Bài viết từ CMS website</h3><button type="button" className={buttonClass} onClick={() => void refreshPublicData()} disabled={articlesLoading}><RefreshCw className={"h-3.5 w-3.5 " + (articlesLoading ? "animate-spin" : "")} /> Tải lại</button></div>
              {articlesError && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">{articlesError}{articlesCached ? " Đang dùng bản lưu trên thiết bị; nội dung có thể cũ." : ""}</p>}{articlesCached && !articlesError && <p className="mt-2 text-[10px] text-stone-400">Có bản lưu cục bộ để đọc khi mất kết nối.</p>}
              {articlesLoading ? <p className="mt-4 text-xs text-stone-500">Đang tải bài viết…</p> : articles.length ? <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {articles.map(a => <button key={a.id} type="button" onClick={() => setArticleOpen(a)} className="rounded-2xl border border-stone-100 bg-stone-50 p-4 text-left transition-colors hover:border-emerald-200 hover:bg-emerald-50/50"><span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">{a.categoryLabel || a.category || "Cẩm nang"} {a.readTime ? " · " + a.readTime : ""}</span><b className="mt-2 block text-sm text-stone-900">{a.title}</b><p className="mt-2 line-clamp-3 text-xs leading-relaxed text-stone-600">{a.excerpt || "Mở bài viết để xem nội dung."}</p><span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-800">Đọc nội dung <ChevronRight className="h-3.5 w-3.5" /></span></button>)}
              </div> : <p className="mt-4 rounded-xl bg-stone-50 p-5 text-center text-xs text-stone-500">CMS hiện chưa trả về bài viết công khai cho Travel Plan.</p>}
              <p className="mt-4 text-[11px] text-stone-500">Bài viết được đọc từ CMS hiện tại; ghi chú cá nhân không tự đăng lên website.</p>
            </section>}
            {contentSection === "seasons" && <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
              <h3 className="font-black text-[#1b4332]">Mùa & điều kiện điểm đến</h3><p className="mt-1 text-xs text-stone-500">Chỉ hiển thị mô tả và khoảng mùa do quản trị website công khai; cần kiểm tra lại với chủ điểm trước khi đi.</p>
              {places.length ? <div className="mt-4 space-y-3">{places.filter(p => p.condition || p.start || p.end).map(p => <article key={p.id} className="rounded-xl border border-stone-100 p-3"><b className="text-sm">{p.name}</b><p className="mt-1 text-xs text-stone-600">{p.condition || "Chưa có mô tả điều kiện mùa."}</p><p className="mt-1 text-[10px] text-stone-500">Thời gian quản trị công khai: {p.start || "Chưa ghi ngày bắt đầu"} – {p.end || "Chưa ghi ngày kết thúc"}</p>{p.source && <a className="mt-2 inline-block text-[10px] font-bold text-emerald-800 underline" href={p.source} target="_blank" rel="noreferrer">Mở nguồn</a>}</article>)}</div> : <p className="mt-4 text-xs text-stone-500">Chưa có dữ liệu điểm đến để hiển thị.</p>}
            </section>}
            {contentSection === "ideas" && <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
              <h3 className="font-black text-[#1b4332]">Ý tưởng ghi hình</h3><p className="mt-1 text-xs text-stone-500">Đây là gợi ý sáng tạo, không phải thông tin xác thực về điểm đến.</p>
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">{plan.contentIdeas.map((idea, i) => <article key={i} className="rounded-xl bg-stone-50 p-4"><span className="text-[10px] font-black text-emerald-700">Ý TƯỞNG {i + 1}</span><b className="mt-1 block text-sm">{idea.title}</b><p className="mt-2 text-xs text-stone-600">{idea.hook}</p><p className="mt-2 text-xs leading-relaxed text-stone-500">{idea.shots}</p></article>)}</div>
              <div className="mt-4 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-900">Khi đăng ảnh/video, ghi rõ ngày ghi hình và kiểm tra giá, giờ, tình trạng điểm đến tại nguồn thực tế.</div>
            </section>}
            {contentSection === "notes" && <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-black text-[#1b4332]">Ghi chú & caption riêng</h3>{!plan.mode_locked && <button type="button" className={primaryClass} onClick={addNote}><Plus className="h-4 w-4" /> Thêm ghi chú</button>}</div>
              {renderNoteForm()}
              {plan.contentNotes.map(n => <article key={n.id} className="mt-3 rounded-xl bg-stone-50 p-3"><div className="flex items-start justify-between gap-2"><div><b className="text-sm">{n.title}</b><p className="mt-1 whitespace-pre-wrap text-xs text-stone-600">{n.body}</p><p className="mt-2 text-[10px] text-stone-400">Cập nhật: {n.updatedAt ? new Date(n.updatedAt).toLocaleString("vi-VN") : "—"}</p></div>{!plan.mode_locked && <div className="flex shrink-0 gap-1"><button type="button" className={buttonClass} onClick={() => setNoteDraft(clone(n))}><Pencil className="h-3.5 w-3.5" /></button><button type="button" className={buttonClass} onClick={() => setPlan(prev => ({ ...prev, contentNotes: prev.contentNotes.filter(x => x.id !== n.id) }))}><Trash2 className="h-3.5 w-3.5" /></button></div>}</div></article>)}
              {!plan.contentNotes.length && <p className="mt-4 rounded-xl bg-stone-50 p-5 text-center text-xs text-stone-500">Chưa có ghi chú cá nhân.</p>}
            </section>}
            {articleOpen && <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-2 sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={articleOpen.title}><div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7"><div className="flex items-start justify-between gap-3"><div><span className="text-[10px] font-bold uppercase text-emerald-700">{articleOpen.categoryLabel || articleOpen.category || "Cẩm nang"}</span><h2 className="mt-1 text-xl font-black text-[#1b4332]">{articleOpen.title}</h2><p className="mt-1 text-xs text-stone-500">{articleOpen.date || articleOpen.updatedAt || ""} {articleOpen.readTime ? " · " + articleOpen.readTime : ""}</p></div><button type="button" className={buttonClass} onClick={() => setArticleOpen(null)}><X className="h-4 w-4" /></button></div><p className="mt-4 text-sm text-stone-600">{articleOpen.excerpt}</p><div className="mt-4 space-y-3 text-sm leading-relaxed text-stone-700">{Array.isArray(articleOpen.content) ? articleOpen.content.map((line, i) => <p key={i} className="whitespace-pre-line">{line}</p>) : <p className="whitespace-pre-line">{articleOpen.content || "Bài viết chưa có nội dung hiển thị."}</p>}</div></div></div>}
          </div>
        )}

        {activeTab === "prep" && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-7">
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-[10px] font-black uppercase tracking-widest text-emerald-700">Hồ sơ chuyến đi</p><h2 className="mt-1 text-lg font-black text-[#1b4332]">Thông tin cơ bản</h2></div>{plan.mode_locked ? <button type="button" className={softClass} onClick={unlockTrip}><Unlock className="h-4 w-4" /> Mở khóa chỉnh sửa</button> : <button type="button" className={primaryClass} onClick={lockTrip}><Lock className="h-4 w-4" /> Chốt chuyến đi</button>}</div>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="text-xs font-bold text-stone-600 sm:col-span-2">Tên chuyến đi<input className={fieldClass + " mt-1"} disabled={plan.mode_locked} value={plan.profile.tripTitle} onChange={e => updateProfile("tripTitle", e.target.value)} /></label>
                  <label className="text-xs font-bold text-stone-600">Họ tên / người lập kế hoạch<input className={fieldClass + " mt-1"} disabled={plan.mode_locked} value={plan.profile.name} onChange={e => updateProfile("name", e.target.value)} /></label>
                  <label className="text-xs font-bold text-stone-600">Hình thức<select className={fieldClass + " mt-1"} disabled={plan.mode_locked} value={plan.profile.mode} onChange={e => updateProfile("mode", e.target.value === "tour" ? "tour" : "self")}><option value="self">Tự túc</option><option value="tour">Đi theo tour</option></select></label>
                  <label className="text-xs font-bold text-stone-600">Ngày khởi hành<input className={fieldClass + " mt-1"} type="date" disabled={plan.mode_locked} value={plan.profile.startDate} onChange={e => updateProfile("startDate", e.target.value)} /></label>
                  <label className="text-xs font-bold text-stone-600">Ngày kết thúc<input className={fieldClass + " mt-1"} type="date" disabled={plan.mode_locked} min={plan.profile.startDate || undefined} value={plan.profile.endDate} onChange={e => updateProfile("endDate", e.target.value)} /></label>
                  <label className="text-xs font-bold text-stone-600">Số người<input className={fieldClass + " mt-1"} type="number" min="1" max="99" disabled={plan.mode_locked} value={plan.profile.people} onChange={e => updateProfile("people", Math.max(1, Math.min(99, Number(e.target.value) || 1)))} /></label>
                  <label className="text-xs font-bold text-stone-600">Điểm xuất phát<input className={fieldClass + " mt-1"} disabled={plan.mode_locked} value={plan.profile.origin} onChange={e => updateProfile("origin", e.target.value)} /></label>
                  <label className="text-xs font-bold text-stone-600">Phương tiện<input className={fieldClass + " mt-1"} disabled={plan.mode_locked} value={plan.profile.vehicle} onChange={e => updateProfile("vehicle", e.target.value)} placeholder="Tự đi / xe khách / xe thuê…" /></label>
                  <label className="text-xs font-bold text-stone-600 sm:col-span-2">Lưu ý ăn uống<textarea className={fieldClass + " mt-1 min-h-16"} disabled={plan.mode_locked} value={plan.profile.foodNote} onChange={e => updateProfile("foodNote", e.target.value)} /></label>
                  <label className="text-xs font-bold text-stone-600 sm:col-span-2">Thông tin tour / ghi chú chung<textarea className={fieldClass + " mt-1 min-h-16"} disabled={plan.mode_locked} value={plan.profile.tourInfo} onChange={e => updateProfile("tourInfo", e.target.value)} /></label>
                </div>
              </section>

              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-black text-[#1b4332]">Nơi lưu trú</h2><p className="mt-1 text-xs text-stone-500">Lưu thông tin đặt chỗ cá nhân; dữ liệu này không gửi vào hệ thống vé.</p></div>{!plan.mode_locked && <button type="button" className={softClass} onClick={addHotel}><Plus className="h-4 w-4" /> Thêm nơi lưu trú</button>}</div>
                {renderHotelForm()}
                {plan.hotels.map(h => <article key={h.id} className="mt-3 rounded-xl border border-stone-100 bg-stone-50 p-3"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><b className="text-sm">{h.name}</b><p className="mt-1 whitespace-pre-line text-xs text-stone-600">{h.address || "Chưa nhập địa chỉ"}</p>{h.phone && <a href={"tel:" + h.phone} className="mt-1 inline-block text-xs font-bold text-emerald-800">{h.phone}</a>}</div>{!plan.mode_locked && <div className="flex gap-1"><button type="button" className={buttonClass} onClick={() => setHotelDraft(clone(h))}><Pencil className="h-3.5 w-3.5" /></button><button type="button" className={buttonClass} onClick={() => setPlan(prev => ({ ...prev, hotels: prev.hotels.filter(x => x.id !== h.id) }))}><Trash2 className="h-3.5 w-3.5" /></button></div>}</div><div className="mt-3 flex flex-wrap gap-2"><button type="button" className={buttonClass} onClick={() => { if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(h.address); setNotice("Đã sao chép địa chỉ lưu trú nếu trình duyệt cho phép."); }}>Sao chép địa chỉ</button><a className={buttonClass} target="_blank" rel="noreferrer" href={h.map && /^https:\/\/(www\.)?google\./i.test(h.map) ? h.map : "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(h.address)}>Mở bản đồ</a></div></article>)}
                {!plan.hotels.length && <p className="mt-3 rounded-xl bg-stone-50 p-4 text-xs text-stone-500">Chưa thêm nơi lưu trú.</p>}
              </section>

              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-black text-[#1b4332]">Số liên hệ khẩn cấp</h2><p className="mt-1 text-xs text-stone-500">Tự lưu số của người thân, nơi lưu trú, đơn vị vận chuyển hoặc cơ sở y tế đã xác minh. Không tự động điền số địa phương chưa kiểm chứng.</p></div>{!plan.mode_locked && <button type="button" className={softClass} onClick={addEmergencyContact}><Plus className="h-4 w-4" /> Thêm liên hệ</button>}</div>
                {emergencyDraft && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 space-y-2">
                  <label className="block text-xs font-bold text-stone-600">Tên liên hệ<input className={fieldClass + " mt-1"} value={emergencyDraft.name} onChange={e => setEmergencyDraft({ ...emergencyDraft, name: e.target.value })} placeholder="Ví dụ: Người thân / homestay / cơ sở y tế" /></label>
                  <div className="grid sm:grid-cols-2 gap-2"><label className="block text-xs font-bold text-stone-600">Số điện thoại<input className={fieldClass + " mt-1"} value={emergencyDraft.phone} onChange={e => setEmergencyDraft({ ...emergencyDraft, phone: e.target.value })} /></label><label className="block text-xs font-bold text-stone-600">Ghi chú<input className={fieldClass + " mt-1"} value={emergencyDraft.note} onChange={e => setEmergencyDraft({ ...emergencyDraft, note: e.target.value })} placeholder="Địa chỉ / thời điểm liên hệ" /></label></div>
                  <div className="flex justify-end gap-2"><button type="button" className={buttonClass} onClick={() => setEmergencyDraft(null)}>Hủy</button><button type="button" className={primaryClass} onClick={saveEmergencyContact}>Lưu liên hệ</button></div>
                </div>}
                {plan.emergencyContacts.map(c => <div key={c.id} className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-stone-50 p-3"><div className="min-w-0"><b className="text-xs">{c.name}</b><p className="text-xs text-stone-600">{c.note}</p><a className="text-xs font-bold text-emerald-800 underline" href={"tel:" + c.phone}>{c.phone}</a></div>{!plan.mode_locked && <div className="flex gap-1"><button type="button" className={buttonClass} onClick={() => setEmergencyDraft(clone(c))}><Pencil className="h-3.5 w-3.5" /></button><button type="button" className={buttonClass} onClick={() => setPlan(prev => ({ ...prev, emergencyContacts: prev.emergencyContacts.filter(x => x.id !== c.id) }))}><Trash2 className="h-3.5 w-3.5" /></button></div>}</div>)}
                {!plan.emergencyContacts.length && !emergencyDraft && <p className="mt-3 text-xs text-stone-500">Chưa lưu số liên hệ. Hãy tự thêm số đã xác minh trước chuyến đi.</p>}
              </section>

              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-black text-[#1b4332]">Hành lý & việc cần chuẩn bị</h2><p className="mt-1 text-xs text-stone-500">{checklistDone}/{plan.checklist.length} mục đã chuẩn bị</p></div><span className="text-xs font-black text-emerald-800">{plan.checklist.length ? Math.round(checklistDone / plan.checklist.length * 100) : 0}%</span></div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-emerald-700" style={{ width: (plan.checklist.length ? checklistDone / plan.checklist.length * 100 : 0) + "%" }} /></div>
                {(Object.entries(plan.checklist.reduce<Record<string, CheckItem[]>>((acc, item) => { (acc[item.group] ||= []).push(item); return acc; }, {})) as [string, CheckItem[]][]).map(([group, items]) => <div key={group} className="mt-4"><h3 className="text-xs font-extrabold text-stone-700">{group}</h3><div className="mt-2 space-y-1">{items.map(item => <div key={item.id} className="flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-stone-50"><input type="checkbox" className="h-4 w-4 accent-emerald-800" checked={item.done} onChange={() => toggleChecklist(item.id)} /><span className={"flex-1 text-xs " + (item.done ? "text-stone-400 line-through" : "text-stone-700")}>{item.text}</span>{!plan.mode_locked && <button type="button" className="text-stone-400 hover:text-red-600" onClick={() => removeChecklistItem(item.id)} aria-label="Xóa mục"><X className="h-3.5 w-3.5" /></button>}</div>)}</div></div>)}
                {!plan.mode_locked && <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_150px_auto]"><input className={fieldClass} value={newCheckText} onChange={e => setNewCheckText(e.target.value)} placeholder="Thêm việc cần chuẩn bị…" /><select className={fieldClass} value={newCheckGroup} onChange={e => setNewCheckGroup(e.target.value)}>{["Giấy tờ", "Quần áo", "Tiền & thanh toán", "Mạng & ứng dụng", "Quay chụp", "Thuốc & cá nhân", "Khác"].map(x => <option key={x}>{x}</option>)}</select><button type="button" className={primaryClass} onClick={addChecklistItem}><Plus className="h-4 w-4" /> Thêm</button></div>}
              </section>
            </div>

            <aside className="space-y-4 lg:col-span-5">
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-black text-[#1b4332]">Trang phục theo ngày</h2>{!plan.mode_locked && <button type="button" className={softClass} onClick={addOutfit}><Plus className="h-4 w-4" /> Thêm</button>}</div>
                {renderOutfitForm()}
                {plan.outfits.map(o => <div key={o.id} className="mt-3 rounded-xl bg-stone-50 p-3"><div className="flex items-start justify-between gap-2"><div><b className="text-xs">{plan.days.find(d => d.day === o.day)?.title || "Ngày " + o.day} · {o.title}</b><p className="mt-1 text-xs text-stone-500">{o.note}</p></div>{!plan.mode_locked && <button type="button" className={buttonClass} onClick={() => setOutfitDraft(clone(o))}><Pencil className="h-3.5 w-3.5" /></button>}</div></div>)}
                {!plan.outfits.length && <p className="mt-3 text-xs text-stone-500">Chưa có gợi ý trang phục.</p>}
              </section>

              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-black text-[#1b4332]">Ngân sách & chi tiêu</h2><p className="mt-1 text-xs text-stone-500">Ghi lại số tiền bạn tự nhập, không phải giá dịch vụ do website xác nhận.</p></div>{!plan.mode_locked && <button type="button" className={softClass} onClick={addExpense}><Plus className="h-4 w-4" /> Thêm khoản chi</button>}</div>
                <label className="mt-3 block text-xs font-bold text-stone-600">Ngân sách dự kiến (đ)<input className={fieldClass + " mt-1"} type="number" min="0" disabled={plan.mode_locked} value={plan.budget.planned || ""} onChange={e => setPlan(prev => ({ ...prev, budget: { ...prev.budget, planned: safeAmount(e.target.value) } }))} /></label>
                <div className="mt-3 grid grid-cols-2 gap-2"><div className="rounded-xl bg-stone-50 p-3"><p className="text-[10px] text-stone-500">Đã ghi chi</p><b className="text-lg text-emerald-900">{money(totalSpent)}</b></div><div className="rounded-xl bg-stone-50 p-3"><p className="text-[10px] text-stone-500">Còn lại so với dự kiến</p><b className="text-lg text-emerald-900">{money(Math.max(0, plan.budget.planned - totalSpent))}</b></div></div>
                {renderExpenseForm()}
                {plan.budget.expenses.map(e => <div key={e.id} className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-stone-50 p-3"><div><b className="text-xs">{e.title}</b><p className="text-[10px] text-stone-500">{e.group} · {e.date || "Chưa ghi ngày"}</p></div><div className="flex items-center gap-2"><b className="text-xs">{money(e.amount)}</b>{!plan.mode_locked && <button type="button" className={buttonClass} onClick={() => setExpenseDraft(clone(e))}><Pencil className="h-3.5 w-3.5" /></button>}</div></div>)}
                {!plan.budget.expenses.length && <p className="mt-3 text-xs text-stone-500">Chưa ghi khoản chi nào.</p>}
              </section>

              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-black text-[#1b4332]">Sao lưu & khôi phục</h2><FileJson className="h-5 w-5 text-emerald-700" /></div>
                <p className="mt-1 text-xs leading-relaxed text-stone-500">Dữ liệu kế hoạch được lưu trên thiết bị. Hãy xuất JSON để chuyển sang trình duyệt hoặc thiết bị khác. Khôi phục chỉ thay Travel Plan, không tác động vé xe, hội viên hay quản trị.</p>
                <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={primaryClass} onClick={exportBackup}><Download className="h-4 w-4" /> Xuất JSON</button><button type="button" className={buttonClass} onClick={() => restoreInput.current?.click()}><Upload className="h-4 w-4" /> Chọn file khôi phục</button>{restoreUndo && <button type="button" className={softClass} onClick={undoRestore}><RotateCcw className="h-4 w-4" /> Hoàn tác</button>}</div>
                <input ref={restoreInput} type="file" accept=".json,application/json" className="hidden" onChange={e => void readRestoreFile(e.target.files?.[0])} />
                {restorePreview && <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3"><b className="text-xs text-emerald-950">Đã đọc được bản sao lưu</b><p className="mt-1 text-xs text-emerald-900">{restorePreview.days.length} ngày · {restorePreview.days.reduce((n, d) => n + d.items.length + d.reserve.length, 0)} hoạt động · {restorePreview.hotels.length} nơi lưu trú · {restorePreview.checklist.length} mục chuẩn bị · {restorePreview.budget.expenses.length} khoản chi · {restorePreview.contentNotes.length} ghi chú</p><div className="mt-2 flex gap-2"><button type="button" className={primaryClass} onClick={applyRestore}>Xác nhận khôi phục</button><button type="button" className={buttonClass} onClick={() => setRestorePreview(null)}>Hủy</button></div></div>}
                <p className="mt-3 text-[10px] text-stone-400">{storageInfo}</p>
              </section>
              <section className="rounded-2xl bg-[#1b4332] p-4 text-white"><p className="text-[10px] font-black uppercase tracking-widest text-emerald-100">Đặt xe khi đã có ngày</p><h3 className="mt-1 font-black">QT Limousine Hà Nội – Mộc Châu</h3><p className="mt-1 text-xs text-white/75">Chuyển ngày khởi hành sang biểu mẫu đặt xe hiện tại.</p><button type="button" className="mt-3 min-h-11 rounded-xl bg-white px-4 py-2 text-xs font-black text-emerald-950" onClick={() => onBookLimousineWithDate(plan.profile.startDate || vietnamToday())}>Đặt xe theo lịch này</button></section>
            </aside>
          </div>
        )}
        <footer className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-[10px] text-stone-500"><span>{storageInfo}</span><span>Travel Plan V2 Premium · Dữ liệu cá nhân lưu trên thiết bị</span></footer>
      </div>
    </section>
  );
}
