import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bus,
  Camera,
  Check,
  CheckSquare,
  Clock,
  Download,
  FileDown,
  FileUp,
  ImagePlus,
  ListChecks,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  Users,
  Wallet,
} from "lucide-react";
import { getVietnamToday } from "../lib/bookingTime";

export interface TravelPlanStudioProps {
  onBookLimousineWithDate?: (departureDate: string) => void;
  embedded?: boolean;
  mapPlacesEndpoint?: string;
  mapBaseUrl?: string;
}

type TravelStyle = "Sống ảo" | "Săn mây" | "Ăn sập đặc sản" | "Nghỉ dưỡng";
type StudioSubTab = "itinerary" | "checklist" | "poses" | "expenses" | "story";
type StoryLayout = "itinerary" | "boarding_pass";
type StoryPalette = "tea_green" | "plum_white" | "highland_sunset";

interface PlanMilestone {
  id: string;
  time: string;
  title: string;
  location: string;
  cost: number | null;
  note: string;
  done: boolean;
  placeId?: string;
  lat?: number;
  lng?: number;
  category?: string;
  priceLabel?: string;
  hoursLabel?: string;
  source?: string;
}

interface PublicTravelMapPlace {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  description?: string;
  highlights?: string;
  price?: string;
  hours?: string;
  condition?: string;
  photos?: { url: string; caption?: string }[];
  source?: string;
}

const MAP_CATEGORY_LABELS: Record<string, string> = {
  sight: "Điểm tham quan",
  season: "Điểm theo mùa",
  stay: "Homestay",
  hotel: "Khách sạn",
  farm: "Farm / nông trại",
  food: "Nhà hàng / quán ăn",
  cafe: "Cà phê",
  resort: "Resort",
  camp: "Camping",
  village: "Bản làng",
  cloud: "Săn mây",
  orchard: "Vườn quả",
  garden: "Vườn hoa",
  nightmarket: "Chợ đêm",
  walk: "Phố đi bộ",
  tourpark: "Khu du lịch",
  cave: "Hang động",
  viewpoint: "Ngắm cảnh",
  culture: "Văn hóa / di tích",
  forest: "Rừng thông",
  waterfall: "Thác nước",
  tea: "Đồi chè",
  bridge: "Cầu kính",
};

function getMapPlaceUrl(placeId?: string, mapBaseUrl?: string): string {
  const baseUrl = mapBaseUrl || window.location.origin;
  if (!placeId) return new URL("/ban-do-du-lich/", baseUrl).toString();
  const url = new URL("/ban-do-du-lich/", baseUrl);
  url.searchParams.set("place", placeId);
  return url.toString();
}

interface PlanDay {
  id: string;
  title: string;
  items: PlanMilestone[];
}

interface ChecklistItem {
  id: string;
  label: string;
  category: string;
  done: boolean;
}

interface PoseItem {
  id: string;
  title: string;
  dataUrl: string;
  createdAt: string;
}

interface ExtraExpense {
  id: string;
  label: string;
  amount: number;
}

interface TravelPlanState {
  title: string;
  departureDate: string;
  members: number;
  style: TravelStyle;
  days: PlanDay[];
  checklist: ChecklistItem[];
  poses: PoseItem[];
  extraExpenses: ExtraExpense[];
}

const STORAGE_KEY = "mocchau_travel_plan_studio_v1";

const TRAVEL_STYLES: TravelStyle[] = [
  "Sống ảo",
  "Săn mây",
  "Ăn sập đặc sản",
  "Nghỉ dưỡng",
];

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: "ck1", label: "Áo khoác phù hợp dự báo thời tiết trước ngày đi", category: "Outfit", done: false },
  { id: "ck2", label: "Trang phục phù hợp với điểm đến và hoạt động đã chọn", category: "Outfit", done: false },
  { id: "ck3", label: "Giày dép phù hợp địa hình các điểm trong lịch trình", category: "Giày dép", done: false },
  { id: "ck4", label: "Điện thoại, sạc và pin dự phòng", category: "Thiết bị", done: false },
  { id: "ck5", label: "Giấy tờ tùy thân và phương thức thanh toán", category: "Giấy tờ", done: false },
  { id: "ck6", label: "Đồ dùng cá nhân và thuốc đang sử dụng (nếu có)", category: "Cá nhân", done: false },
];

const uid = (prefix: string) =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

function defaultDepartureDate(): string {
  const vnToday = getVietnamToday();
  const ms = Date.parse(`${vnToday}T12:00:00+07:00`) + 3 * 86400000;
  return new Date(ms + 7 * 3600000).toISOString().slice(0, 10);
}

function createTemplate2N1D(departureDate: string): TravelPlanState {
  return {
    title: "Mộc Châu 2N1Đ",
    departureDate,
    members: 2,
    style: "Nghỉ dưỡng",
    days: [
      { id: uid("day"), title: "Ngày 1 · Khám phá theo lựa chọn của bạn", items: [] },
      { id: uid("day"), title: "Ngày 2 · Hoàn tất hành trình", items: [] },
    ],
    checklist: DEFAULT_CHECKLIST.map((item) => ({ ...item, done: false })),
    poses: [],
    extraExpenses: [],
  };
}

function createTemplate3N2D(departureDate: string): TravelPlanState {
  return {
    title: "Mộc Châu 3N2Đ",
    departureDate,
    members: 2,
    style: "Nghỉ dưỡng",
    days: [
      { id: uid("day"), title: "Ngày 1 · Khám phá theo lựa chọn của bạn", items: [] },
      { id: uid("day"), title: "Ngày 2 · Khám phá theo lựa chọn của bạn", items: [] },
      { id: uid("day"), title: "Ngày 3 · Hoàn tất hành trình", items: [] },
    ],
    checklist: DEFAULT_CHECKLIST.map((item) => ({ ...item, done: false })),
    poses: [],
    extraExpenses: [],
  };
}

function createBlankPlan(departureDate: string): TravelPlanState {
  return {
    title: "Chuyến đi Mộc Châu của tôi",
    departureDate,
    members: 2,
    style: "Nghỉ dưỡng",
    days: [
      {
        id: uid("day"),
        title: "Ngày khởi hành khám phá Mộc Châu",
        items: [],
      },
    ],
    checklist: DEFAULT_CHECKLIST.map((c) => ({ ...c, id: uid("ck"), done: false })),
    poses: [],
    extraExpenses: [],
  };
}

const BACKUP_FORMAT = "travel-plan-backup-v1";
const MAX_BACKUP_BYTES = 25 * 1024 * 1024;
const RECOVERY_STORAGE_KEY = `${STORAGE_KEY}_recovery_v1`;

function isRecord(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isValidTravelPlanState(value: unknown): value is TravelPlanState {
  if (!isRecord(value)) return false;
  if (typeof value.title !== "string" || value.title.length > 160) return false;
  if (typeof value.departureDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value.departureDate)) return false;
  const departureDateCheck = new Date(`${value.departureDate}T00:00:00Z`);
  if (Number.isNaN(departureDateCheck.getTime()) || departureDateCheck.toISOString().slice(0, 10) !== value.departureDate) return false;
  if (!Number.isInteger(value.members) || value.members < 1 || value.members > 50) return false;
  if (!TRAVEL_STYLES.includes(value.style)) return false;
  if (!Array.isArray(value.days) || value.days.length < 1 || value.days.length > 5) return false;
  if (!value.days.every((day: any) =>
    isRecord(day) &&
    typeof day.id === "string" &&
    typeof day.title === "string" &&
    Array.isArray(day.items) &&
    day.items.length <= 200 &&
    day.items.every((item: any) =>
      isRecord(item) &&
      typeof item.id === "string" &&
      typeof item.time === "string" &&
      (item.time === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)) &&
      typeof item.title === "string" && item.title.length <= 200 &&
      typeof item.location === "string" && item.location.length <= 500 &&
      (item.cost == null || (typeof item.cost === "number" && Number.isFinite(item.cost) && item.cost >= 0)) &&
      typeof item.note === "string" && item.note.length <= 5000 &&
      typeof item.done === "boolean" &&
      (item.placeId === undefined || typeof item.placeId === "string") &&
      (item.category === undefined || typeof item.category === "string") &&
      (item.priceLabel === undefined || typeof item.priceLabel === "string") &&
      (item.hoursLabel === undefined || typeof item.hoursLabel === "string") &&
      (item.source === undefined || typeof item.source === "string") &&
      (item.lat === undefined || (typeof item.lat === "number" && Number.isFinite(item.lat))) &&
      (item.lng === undefined || (typeof item.lng === "number" && Number.isFinite(item.lng)))
    )
  )) return false;
  if (!Array.isArray(value.checklist) || value.checklist.length > 300) return false;
  if (!value.checklist.every((item: any) =>
    isRecord(item) &&
    typeof item.id === "string" &&
    typeof item.label === "string" &&
    typeof item.category === "string" &&
    typeof item.done === "boolean"
  )) return false;
  if (!Array.isArray(value.poses) || value.poses.length > 100) return false;
  if (!value.poses.every((pose: any) =>
    isRecord(pose) &&
    typeof pose.id === "string" &&
    typeof pose.title === "string" &&
    typeof pose.dataUrl === "string" &&
    /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(pose.dataUrl) &&
    pose.dataUrl.length <= 4 * 1024 * 1024 &&
    typeof pose.createdAt === "string"
  )) return false;
  if (!Array.isArray(value.extraExpenses) || value.extraExpenses.length > 200) return false;
  if (!value.extraExpenses.every((expense: any) =>
    isRecord(expense) &&
    typeof expense.id === "string" &&
    typeof expense.label === "string" &&
    typeof expense.amount === "number" &&
    Number.isFinite(expense.amount) &&
    expense.amount >= 0
  )) return false;
  return true;
}

interface StoredPlanRead {
  plan: TravelPlanState;
  warning: string;
  invalidRaw: string;
}

function readStoredTravelPlan(): StoredPlanRead {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { plan: createTemplate2N1D(defaultDepartureDate()), warning: "", invalidRaw: "" };
    const parsed: unknown = JSON.parse(raw);
    if (isValidTravelPlanState(parsed)) {
      return { plan: parsed, warning: "", invalidRaw: "" };
    }
    return {
      plan: createTemplate2N1D(defaultDepartureDate()),
      warning: "Dữ liệu lưu cũ không đúng cấu trúc. Hệ thống đang giữ nguyên bản cũ để tránh ghi đè; hãy thử khôi phục từ file JSON.",
      invalidRaw: raw,
    };
  } catch {
    return {
      plan: createTemplate2N1D(defaultDepartureDate()),
      warning: "Không đọc được dữ liệu lưu trên trình duyệt. Hệ thống chưa ghi đè dữ liệu cũ; hãy khôi phục từ file sao lưu nếu có.",
      invalidRaw: "",
    };
  }
}

function cloneTravelPlan(plan: TravelPlanState): TravelPlanState {
  return JSON.parse(JSON.stringify(plan)) as TravelPlanState;
}

function appendTravelPlan(current: TravelPlanState, incoming: TravelPlanState): TravelPlanState {
  if (current.days.length + incoming.days.length > 5) {
    throw new Error("Không thể thêm vì tổng số ngày vượt quá giới hạn 5 ngày. Hãy dùng “Thay lịch hiện tại” hoặc giảm số ngày trong bản sao lưu.");
  }
  const importedDays = incoming.days.map((day) => ({
    ...day,
    id: uid("day"),
    items: day.items.map((item) => ({ ...item, id: uid("item") })),
  }));
  const checklist = [...current.checklist];
  const checklistKeys = new Set(checklist.map((item) => `${item.category.toLocaleLowerCase("vi")}::${item.label.toLocaleLowerCase("vi")}`));
  incoming.checklist.forEach((item) => {
    const key = `${item.category.toLocaleLowerCase("vi")}::${item.label.toLocaleLowerCase("vi")}`;
    if (!checklistKeys.has(key)) {
      checklistKeys.add(key);
      checklist.push({ ...item, id: uid("ck") });
    }
  });
  return {
    ...current,
    days: [...current.days, ...importedDays],
    checklist,
    poses: [...current.poses, ...incoming.poses.map((pose) => ({ ...pose, id: uid("pose") }))],
    extraExpenses: [...current.extraExpenses, ...incoming.extraExpenses.map((expense) => ({ ...expense, id: uid("expense") }))],
  };
}

function getCountdownLabel(departureDate: string): string {
  const today = getVietnamToday();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(departureDate)) return "Chưa chọn ngày";
  const todayMs = Date.parse(`${today}T00:00:00+07:00`);
  const depMs = Date.parse(`${departureDate}T00:00:00+07:00`);
  const diffDays = Math.round((depMs - todayMs) / 86400000);
  if (diffDays > 0) return `Còn ${diffDays} ngày`;
  if (diffDays === 0) return "Khởi hành hôm nay!";
  return `Đã qua ${Math.abs(diffDays)} ngày`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export default function TravelPlanStudio({
  onBookLimousineWithDate,
  embedded = false,
  mapPlacesEndpoint = "/api/map/places",
  mapBaseUrl,
}: TravelPlanStudioProps) {
  const [initialStoredPlan] = useState<StoredPlanRead>(() => readStoredTravelPlan());
  const [plan, setPlan] = useState<TravelPlanState>(initialStoredPlan.plan);
  const initialPlanRef = useRef(initialStoredPlan.plan);
  const preserveInvalidStoredPlanRef = useRef(Boolean(initialStoredPlan.warning));
  const [storageStatus, setStorageStatus] = useState<"saved" | "error">(initialStoredPlan.warning ? "error" : "saved");
  const [storageError, setStorageError] = useState(initialStoredPlan.warning);
  const [backupPreview, setBackupPreview] = useState<{ state: TravelPlanState; fileName: string; exportedAt: string } | null>(null);
  const [backupError, setBackupError] = useState("");
  const [lastImportUndo, setLastImportUndo] = useState<{ before: TravelPlanState; after: TravelPlanState } | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const [subTab, setSubTab] = useState<StudioSubTab>("itinerary");
  const [activeDayIndex, setActiveDayIndex] = useState<number>(0);
  const [toastMsg, setToastMsg] = useState<string>("");
  const [mapPlaces, setMapPlaces] = useState<PublicTravelMapPlace[]>([]);
  const [mapPlacesLoading, setMapPlacesLoading] = useState(true);
  const [mapPlacesError, setMapPlacesError] = useState("");
  const [mapRefreshToken, setMapRefreshToken] = useState(0);
  const [mapSearch, setMapSearch] = useState("");
  const [mapCategory, setMapCategory] = useState("all");

  // Milestone form state
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [showMilestoneForm, setShowMilestoneForm] = useState<boolean>(false);
  const [formTime, setFormTime] = useState("08:30");
  const [formTitle, setFormTitle] = useState("");
  const [formLocation, setFormLocation] = useState("");
  const [formCost, setFormCost] = useState("0");
  const [formNote, setFormNote] = useState("");

  // Checklist input
  const [newChecklistLabel, setNewChecklistLabel] = useState("");
  const [newChecklistCat, setNewChecklistCat] = useState("Outfit");

  // Extra expense input
  const [newExpenseLabel, setNewExpenseLabel] = useState("");
  const [newExpenseAmount, setNewExpenseAmount] = useState("");

  // Story 9:16 state
  const [storyLayout, setStoryLayout] = useState<StoryLayout>("itinerary");
  const [storyPalette, setStoryPalette] = useState<StoryPalette>("tea_green");
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    // Do not overwrite a malformed legacy value during initial recovery.
    if (preserveInvalidStoredPlanRef.current && plan === initialPlanRef.current) return;
    try {
      if (preserveInvalidStoredPlanRef.current && initialStoredPlan.invalidRaw) {
        try {
          localStorage.setItem(RECOVERY_STORAGE_KEY, initialStoredPlan.invalidRaw);
        } catch {
          // Keep the original key untouched if the recovery copy cannot be written.
        }
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
      preserveInvalidStoredPlanRef.current = false;
      setStorageStatus("saved");
      setStorageError("");
    } catch {
      setStorageStatus("error");
      setStorageError("Trình duyệt không lưu được dữ liệu (có thể đã đầy bộ nhớ hoặc đang chặn lưu trữ). Hãy tải bản sao lưu JSON ngay.");
    }
  }, [plan, initialStoredPlan]);

  useEffect(() => {
    setLastImportUndo((current) => current && current.after !== plan ? null : current);
  }, [plan]);

  // Read the same public place feed used by the existing Mộc Châu website map.
  // Travel Plan never creates or maintains a second destination catalogue.
  useEffect(() => {
    const controller = new AbortController();
    let requestVersion = 0;
    const loadMapPlaces = async () => {
      const version = ++requestVersion;
      setMapPlacesLoading(true);
      setMapPlacesError("");
      try {
        const response = await fetch(mapPlacesEndpoint, {
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Máy chủ bản đồ trả về HTTP " + response.status);
        const payload: unknown = await response.json();
        if (!Array.isArray(payload)) throw new Error("Dữ liệu bản đồ không đúng định dạng.");
        const valid = payload.filter((place: any) =>
          place &&
          typeof place.id === "string" &&
          typeof place.name === "string" &&
          typeof place.category === "string" &&
          typeof place.lat === "number" &&
          typeof place.lng === "number" &&
          Number.isFinite(place.lat) &&
          Number.isFinite(place.lng)
        ) as PublicTravelMapPlace[];
        if (version === requestVersion) setMapPlaces(valid);
      } catch (error) {
        if (!controller.signal.aborted && version === requestVersion) {
          setMapPlacesError(error instanceof Error ? error.message : "Không tải được dữ liệu bản đồ.");
        }
      } finally {
        if (!controller.signal.aborted && version === requestVersion) setMapPlacesLoading(false);
      }
    };
    const refreshWhenReturning = () => {
      if (document.visibilityState === "visible") setMapRefreshToken((value) => value + 1);
    };
    window.addEventListener("focus", refreshWhenReturning);
    document.addEventListener("visibilitychange", refreshWhenReturning);
    void loadMapPlaces();
    return () => {
      window.removeEventListener("focus", refreshWhenReturning);
      document.removeEventListener("visibilitychange", refreshWhenReturning);
      controller.abort();
    };
  }, [mapRefreshToken]);

  useEffect(() => {
    if (activeDayIndex >= plan.days.length) {
      setActiveDayIndex(Math.max(0, plan.days.length - 1));
    }
  }, [plan.days.length, activeDayIndex]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(""), 2400);
  };

  const handleExportBackup = () => {
    try {
      const backup = {
        format: BACKUP_FORMAT,
        exported_at: new Date().toISOString(),
        state: plan,
      };
      const backupJson = JSON.stringify(backup, null, 2);
      const blob = new Blob([backupJson], { type: "application/json;charset=utf-8" });
      if (blob.size > MAX_BACKUP_BYTES) {
        setBackupError("Bản sao lưu vượt quá 25 MB. Hãy giảm số ảnh trong Kho Pose rồi thử tải lại.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `travel-plan-backup-moc-chau-${plan.departureDate || getVietnamToday()}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("Đã tạo file sao lưu JSON. Hãy giữ file ở nơi an toàn.");
    } catch {
      setBackupError("Không thể tạo file sao lưu. Hãy thử lại trên trình duyệt khác.");
    }
  };

  const handleBackupFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBackupError("");
    if (file.size > MAX_BACKUP_BYTES) {
      setBackupError("File sao lưu vượt quá 25 MB. Hãy kiểm tra file hoặc giảm dung lượng ảnh trong Kho Pose.");
      return;
    }
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!isRecord(parsed) || parsed.format !== BACKUP_FORMAT || !isValidTravelPlanState(parsed.state)) {
        throw new Error("File không đúng định dạng Travel Plan backup v1 hoặc dữ liệu bên trong không hợp lệ.");
      }
      setBackupPreview({
        state: cloneTravelPlan(parsed.state),
        fileName: file.name,
        exportedAt: typeof parsed.exported_at === "string" ? parsed.exported_at : "Không có thông tin",
      });
      showToast("Đã đọc file sao lưu. Hãy kiểm tra nội dung trước khi khôi phục.");
    } catch (error) {
      setBackupError(error instanceof Error ? error.message : "Không đọc được file sao lưu JSON.");
      setBackupPreview(null);
    }
  };

  const applyBackup = (mode: "replace" | "append") => {
    if (!backupPreview) return;
    if (mode === "replace" && !window.confirm("Thay toàn bộ lịch trình hiện tại bằng dữ liệu trong file sao lưu? Nên tải bản sao lưu hiện tại trước khi tiếp tục.")) return;
    try {
      const previous = cloneTravelPlan(plan);
      const next = mode === "replace"
        ? cloneTravelPlan(backupPreview.state)
        : appendTravelPlan(plan, backupPreview.state);
      setLastImportUndo({ before: previous, after: next });
      setPlan(next);
      setActiveDayIndex(mode === "append" ? plan.days.length : 0);
      setBackupPreview(null);
      setBackupError("");
      showToast(mode === "replace" ? "Đã khôi phục bản sao lưu." : "Đã thêm dữ liệu sao lưu vào lịch hiện tại.");
    } catch (error) {
      setBackupError(error instanceof Error ? error.message : "Không thể nhập bản sao lưu.");
    }
  };

  const undoLastImport = () => {
    if (!lastImportUndo) return;
    setPlan(lastImportUndo.before);
    setLastImportUndo(null);
    setActiveDayIndex(0);
    showToast("Đã hoàn tác lần nhập bản sao lưu gần nhất.");
  };



  const currentDay = plan.days[activeDayIndex] || plan.days[0];
  const countdownText = getCountdownLabel(plan.departureDate);
  const mapCategories = useMemo(
    () => [...new Set(mapPlaces.map((place) => place.category))].sort(),
    [mapPlaces]
  );
  const filteredMapPlaces = useMemo(() => {
    const query = mapSearch.trim().toLocaleLowerCase("vi");
    return mapPlaces.filter((place) => {
      const matchesCategory = mapCategory === "all" || place.category === mapCategory;
      const matchesSearch = !query || place.name.toLocaleLowerCase("vi").includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [mapPlaces, mapSearch, mapCategory]);

  // Totals for expense splitter
  const totalScheduleCostPerPerson = useMemo(
    () =>
      plan.days.reduce(
        (sum, day) =>
          sum + day.items.reduce((s, item) => s + (item.cost == null ? 0 : Number(item.cost) || 0), 0),
        0
      ),
    [plan.days]
  );
  const unknownScheduleCostCount = useMemo(
    () => plan.days.reduce((sum, day) => sum + day.items.filter((item) => item.cost == null).length, 0),
    [plan.days]
  );

  const totalExtraGroupCost = useMemo(
    () =>
      plan.extraExpenses.reduce(
        (sum, exp) => sum + (Number(exp.amount) || 0),
        0
      ),
    [plan.extraExpenses]
  );

  const membersCount = Math.max(1, plan.members || 1);
  const totalGroupCost =
    totalScheduleCostPerPerson * membersCount + totalExtraGroupCost;
  const costPerPerson = Math.round(totalGroupCost / membersCount);

  // Checklist metrics
  const doneChecklistCount = plan.checklist.filter((c) => c.done).length;
  const checklistProgress =
    plan.checklist.length > 0
      ? Math.round((doneChecklistCount / plan.checklist.length) * 100)
      : 0;

  // Template switchers
  const applyTemplate = (kind: "2n1d" | "3n2d" | "blank") => {
    const depDate = plan.departureDate || defaultDepartureDate();
    if (kind === "2n1d") {
      setPlan((prev) => ({
        ...createTemplate2N1D(depDate),
        poses: prev.poses,
      }));
      setActiveDayIndex(0);
      showToast("Đã tạo khung 2N1Đ trống. Chọn điểm từ bản đồ để thêm vào lịch.");
    } else if (kind === "3n2d") {
      setPlan((prev) => ({
        ...createTemplate3N2D(depDate),
        poses: prev.poses,
      }));
      setActiveDayIndex(0);
      showToast("Đã tạo khung 3N2Đ trống. Chọn điểm từ bản đồ để thêm vào lịch.");
    } else {
      setPlan((prev) => ({
        ...createBlankPlan(depDate),
        poses: prev.poses,
      }));
      setActiveDayIndex(0);
      showToast("Đã tạo lịch trình trống mới");
    }
  };

  // Day management
  const handleAddDay = () => {
    if (plan.days.length >= 5) {
      showToast("Tối đa 5 ngày cho mỗi lịch trình gọn nhẹ.");
      return;
    }
    const nextNum = plan.days.length + 1;
    setPlan((prev) => ({
      ...prev,
      days: [
        ...prev.days,
        {
          id: uid("day"),
          title: `Khám phá Mộc Châu · Ngày ${nextNum}`,
          items: [],
        },
      ],
    }));
    setActiveDayIndex(plan.days.length);
  };

  const handleDeleteDay = (idx: number) => {
    if (plan.days.length <= 1) return;
    setPlan((prev) => ({
      ...prev,
      days: prev.days.filter((_, i) => i !== idx),
    }));
    setActiveDayIndex((prevIdx) => Math.max(0, Math.min(prevIdx, plan.days.length - 2)));
  };

  const handleRenameDay = (idx: number, newTitle: string) => {
    setPlan((prev) => ({
      ...prev,
      days: prev.days.map((d, i) => (i === idx ? { ...d, title: newTitle } : d)),
    }));
  };

  // Milestone CRUD
  const openAddMilestone = () => {
    setEditingItemId(null);
    setFormTime("09:00");
    setFormTitle("");
    setFormLocation("");
    setFormCost("");
    setFormNote("");
    setShowMilestoneForm(true);
  };

  const openEditMilestone = (item: PlanMilestone) => {
    setEditingItemId(item.id);
    setFormTime(item.time);
    setFormTitle(item.title);
    setFormLocation(item.location);
    setFormCost(item.cost == null ? "" : String(item.cost));
    setFormNote(item.note || "");
    setShowMilestoneForm(true);
  };

  const saveMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const costVal = formCost.trim() === "" ? null : Math.max(0, Number(formCost) || 0);

    setPlan((prev) => ({
      ...prev,
      days: prev.days.map((d, idx) => {
        if (idx !== activeDayIndex) return d;
        if (editingItemId) {
          return {
            ...d,
            items: d.items.map((it) =>
              it.id === editingItemId
                ? {
                    ...it,
                    time: formTime || "",
                    title: formTitle.trim(),
                    location: formLocation.trim() || "Mộc Châu",
                    cost: costVal,
                    note: formNote.trim(),
                  }
                : it
            ),
          };
        }
        return {
          ...d,
          items: [
            ...d.items,
            {
              id: uid("item"),
              time: formTime || "",
              title: formTitle.trim(),
              location: formLocation.trim() || "Mộc Châu",
              cost: costVal,
              note: formNote.trim(),
              done: false,
            },
          ],
        };
      }),
    }));

    setShowMilestoneForm(false);
    setEditingItemId(null);
    showToast(editingItemId ? "Đã cập nhật mốc lịch trình" : "Đã thêm mốc mới");
  };

  const quickDropSpot = (spot: Omit<PlanMilestone, "id" | "done">) => {
    setPlan((prev) => ({
      ...prev,
      days: prev.days.map((d, idx) =>
        idx === activeDayIndex
          ? {
              ...d,
              items: [...d.items, { ...spot, id: uid("item"), done: false }],
            }
          : d
      ),
    }));
    showToast(`Đã thả "${spot.title}" vào Ngày ${activeDayIndex + 1}`);
  };

  const toggleMilestoneDone = (itemId: string) => {
    setPlan((prev) => ({
      ...prev,
      days: prev.days.map((d, idx) =>
        idx === activeDayIndex
          ? {
              ...d,
              items: d.items.map((it) =>
                it.id === itemId ? { ...it, done: !it.done } : it
              ),
            }
          : d
      ),
    }));
  };

  const moveMilestone = (index: number, direction: -1 | 1) => {
    setPlan((prev) => ({
      ...prev,
      days: prev.days.map((d, idx) => {
        if (idx !== activeDayIndex) return d;
        const target = index + direction;
        if (target < 0 || target >= d.items.length) return d;
        const copy = [...d.items];
        const [moved] = copy.splice(index, 1);
        copy.splice(target, 0, moved);
        return { ...d, items: copy };
      }),
    }));
  };

  const deleteMilestone = (itemId: string) => {
    setPlan((prev) => ({
      ...prev,
      days: prev.days.map((d, idx) =>
        idx === activeDayIndex
          ? { ...d, items: d.items.filter((it) => it.id !== itemId) }
          : d
      ),
    }));
  };

  // Checklist handlers
  const addChecklistItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChecklistLabel.trim()) return;
    setPlan((prev) => ({
      ...prev,
      checklist: [
        ...prev.checklist,
        {
          id: uid("ck"),
          label: newChecklistLabel.trim(),
          category: newChecklistCat,
          done: false,
        },
      ],
    }));
    setNewChecklistLabel("");
  };

  // Pose image upload with offscreen resize so localStorage stays lightweight
  const handleUploadPose = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 720;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = c.toDataURL("image/jpeg", 0.78);
          setPlan((prev) => ({
            ...prev,
            poses: [
              {
                id: uid("pose"),
                title: file.name.replace(/\.[^.]+$/, "").slice(0, 40) || "Ảnh tham khảo",
                dataUrl: compressed,
                createdAt: new Date().toLocaleDateString("vi-VN"),
              },
              ...prev.poses,
            ].slice(0, 12),
          }));
          showToast("Đã lưu ảnh pose vào máy để xem offline");
        }
      };
      if (typeof reader.result === "string") {
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  // Extra expense handlers
  const handleAddExtraExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(newExpenseAmount) || 0;
    if (!newExpenseLabel.trim() || amount <= 0) return;
    setPlan((prev) => ({
      ...prev,
      extraExpenses: [
        ...prev.extraExpenses,
        { id: uid("exp"), label: newExpenseLabel.trim(), amount },
      ],
    }));
    setNewExpenseLabel("");
    setNewExpenseAmount("");
  };

  // Draw Story 9:16 (1080 x 1920)
  useEffect(() => {
    if (subTab !== "story") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1920;

    const palettes: Record<
      StoryPalette,
      {
        bgTop: string;
        bgBottom: string;
        cardBg: string;
        cardBorder: string;
        textPrimary: string;
        textSecondary: string;
        accent: string;
        accentText: string;
        chipBg: string;
      }
    > = {
      tea_green: {
        bgTop: "#0f2e22",
        bgBottom: "#1b543c",
        cardBg: "rgba(255, 255, 255, 0.96)",
        cardBorder: "#a7f3d0",
        textPrimary: "#123d2a",
        textSecondary: "#4b5563",
        accent: "#1b4332",
        accentText: "#ffffff",
        chipBg: "#e9f8ef",
      },
      plum_white: {
        bgTop: "#eef6f1",
        bgBottom: "#fdf2f8",
        cardBg: "#ffffff",
        cardBorder: "#cbd5e1",
        textPrimary: "#17382b",
        textSecondary: "#475569",
        accent: "#be185d",
        accentText: "#ffffff",
        chipBg: "#fce7f3",
      },
      highland_sunset: {
        bgTop: "#2c1624",
        bgBottom: "#b45309",
        cardBg: "rgba(255, 251, 245, 0.96)",
        cardBorder: "#fcd34d",
        textPrimary: "#29180f",
        textSecondary: "#57534e",
        accent: "#b45309",
        accentText: "#ffffff",
        chipBg: "#fef3c7",
      },
    };

    const pal = palettes[storyPalette];

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, pal.bgTop);
    bgGrad.addColorStop(1, pal.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Soft organic highland hills silhouette at bottom
    ctx.save();
    ctx.fillStyle =
      storyPalette === "plum_white"
        ? "rgba(27, 67, 50, 0.08)"
        : "rgba(255, 255, 255, 0.08)";
    ctx.beginPath();
    ctx.moveTo(0, 1740);
    ctx.quadraticCurveTo(280, 1620, 560, 1710);
    ctx.quadraticCurveTo(840, 1790, W, 1660);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const headerInk = storyPalette === "plum_white" ? "#123d2a" : "#ffffff";
    const subInk =
      storyPalette === "plum_white" ? "#334155" : "rgba(255,255,255,0.85)";

    if (storyLayout === "itinerary") {
      // Kicker
      ctx.fillStyle = subInk;
      ctx.font = "700 28px Inter, system-ui, sans-serif";
      ctx.fillText("MỘC CHÂU TRAVEL PLAN", 76, 118);

      // Main Trip Title
      ctx.fillStyle = headerInk;
      ctx.font = "900 62px Inter, system-ui, sans-serif";
      const titleLines = wrapCanvasText(ctx, plan.title || "Mộc Châu Trip", 928).slice(0, 2);
      let yCursor = 195;
      for (const line of titleLines) {
        ctx.fillText(line, 76, yCursor);
        yCursor += 74;
      }

      // Summary Metadata line
      ctx.fillStyle = subInk;
      ctx.font = "600 30px Inter, system-ui, sans-serif";
      ctx.fillText(
        `${plan.departureDate || "Sắp khởi hành"} · ${membersCount} thành viên · Gu: ${plan.style}`,
        76,
        yCursor + 12
      );

      // Main white/cream Itinerary Card
      const cardY = yCursor + 58;
      const cardH = 1320 - (cardY - 340);
      drawRoundedRect(ctx, 64, cardY, W - 128, cardH, 42);
      ctx.fillStyle = pal.cardBg;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = pal.cardBorder;
      ctx.stroke();

      let innerY = cardY + 72;
      const maxCardY = cardY + cardH - 130;

      for (let dIdx = 0; dIdx < plan.days.length; dIdx++) {
        if (innerY > maxCardY - 70) break;
        const day = plan.days[dIdx];

        // Day Header Banner
        drawRoundedRect(ctx, 108, innerY - 38, 165, 52, 14);
        ctx.fillStyle = pal.accent;
        ctx.fill();
        ctx.fillStyle = pal.accentText;
        ctx.font = "800 26px Inter, system-ui, sans-serif";
        ctx.fillText(`NGÀY ${dIdx + 1}`, 136, innerY - 3);

        ctx.fillStyle = pal.textPrimary;
        ctx.font = "800 32px Inter, system-ui, sans-serif";
        const dayHeading = wrapCanvasText(ctx, day.title, 650)[0] || "";
        ctx.fillText(dayHeading, 294, innerY - 2);
        innerY += 56;

        const itemsToShow = day.items.slice(0, 4);
        if (itemsToShow.length === 0) {
          ctx.fillStyle = pal.textSecondary;
          ctx.font = "500 26px Inter, system-ui, sans-serif";
          ctx.fillText("Lịch trình tự do khám phá cao nguyên", 120, innerY);
          innerY += 52;
        } else {
          for (const item of itemsToShow) {
            if (innerY > maxCardY - 40) break;
            ctx.fillStyle = pal.accent;
            ctx.font = "800 27px JetBrains Mono, monospace";
            ctx.fillText(item.time || "Chưa xếp", 112, innerY);

            ctx.fillStyle = pal.textPrimary;
            ctx.font = "700 29px Inter, system-ui, sans-serif";
            const itemTitle = wrapCanvasText(ctx, item.title, 690)[0] || "";
            ctx.fillText(itemTitle, 232, innerY);

            ctx.fillStyle = pal.textSecondary;
            ctx.font = "500 23px Inter, system-ui, sans-serif";
            ctx.fillText(item.location || "Mộc Châu", 232, innerY + 33);
            innerY += 80;
          }
        }
        innerY += 22;
      }

      // Cost estimate strip inside card bottom
      const footerBoxY = cardY + cardH - 116;
      drawRoundedRect(ctx, 100, footerBoxY, W - 200, 82, 20);
      ctx.fillStyle = pal.chipBg;
      ctx.fill();
      ctx.fillStyle = pal.textPrimary;
      ctx.font = "700 28px Inter, system-ui, sans-serif";
      ctx.fillText(
        `Chi phí đã nhập: ${costPerPerson.toLocaleString("vi-VN")}đ / người`,
        134,
        footerBoxY + 43
      );
      ctx.font = "500 19px Inter, system-ui, sans-serif";
      ctx.fillText(
        unknownScheduleCostCount > 0 ? `Chưa gồm ${unknownScheduleCostCount} mốc chưa có giá` : "Theo các khoản đã nhập",
        134,
        footerBoxY + 68
      );
    } else {
      // Boarding Pass Layout: Hà Nội -> Mộc Châu
      ctx.fillStyle = subInk;
      ctx.font = "700 28px Inter, system-ui, sans-serif";
      ctx.fillText("BOARDING PASS · HÀ NỘI ➔ MỘC CHÂU", 76, 118);

      ctx.fillStyle = headerInk;
      ctx.font = "900 54px Inter, system-ui, sans-serif";
      ctx.fillText(wrapCanvasText(ctx, plan.title, 920)[0] || "QT LIMOUSINE PASS", 76, 188);

      // Ticket Card
      const passX = 68;
      const passY = 250;
      const passW = W - 136;
      const passH = 1410;

      drawRoundedRect(ctx, passX, passY, passW, passH, 46);
      ctx.fillStyle = pal.cardBg;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = pal.cardBorder;
      ctx.stroke();

      // Route codes
      ctx.fillStyle = pal.textSecondary;
      ctx.font = "700 26px Inter, system-ui, sans-serif";
      ctx.fillText("ĐIỂM XUẤT PHÁT", 124, passY + 88);
      ctx.fillText("ĐIỂM ĐẾN", 660, passY + 88);

      ctx.fillStyle = pal.textPrimary;
      ctx.font = "900 84px JetBrains Mono, monospace";
      ctx.fillText("HAN", 124, passY + 182);
      ctx.fillText("MC", 660, passY + 182);

      ctx.fillStyle = pal.accent;
      ctx.font = "900 56px Inter, system-ui, sans-serif";
      ctx.fillText("➔", 460, passY + 174);

      ctx.fillStyle = pal.textSecondary;
      ctx.font = "600 28px Inter, system-ui, sans-serif";
      ctx.fillText("Hà Nội (Đón tận nơi)", 124, passY + 230);
      ctx.fillText("Cao nguyên Mộc Châu", 660, passY + 230);

      // Perforation divider with cutouts
      const perfY = passY + 300;
      ctx.save();
      ctx.setLineDash([14, 14]);
      ctx.strokeStyle = pal.cardBorder;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(passX + 36, perfY);
      ctx.lineTo(passX + passW - 36, perfY);
      ctx.stroke();
      ctx.restore();

      // Metadata grid on pass
      const metaY = perfY + 78;
      ctx.fillStyle = pal.textSecondary;
      ctx.font = "700 24px Inter, system-ui, sans-serif";
      ctx.fillText("NGÀY KHỞI HÀNH", 124, metaY);
      ctx.fillText("THÀNH VIÊN", 480, metaY);
      ctx.fillText("GU CHUYẾN ĐI", 730, metaY);

      ctx.fillStyle = pal.textPrimary;
      ctx.font = "800 32px Inter, system-ui, sans-serif";
      ctx.fillText(plan.departureDate || "Hôm nay", 124, metaY + 46);
      ctx.fillText(`${membersCount} khách`, 480, metaY + 46);
      ctx.fillText(plan.style, 730, metaY + 46);

      // Highlights section
      const hlY = metaY + 135;
      ctx.fillStyle = pal.accent;
      ctx.font = "800 28px Inter, system-ui, sans-serif";
      ctx.fillText("ĐIỂM HẸN CHÍNH TRONG CHUYẾN ĐI", 124, hlY);

      const flatSpots = plan.days.flatMap((d, di) =>
        d.items.map((it) => ({ ...it, dayNum: di + 1 }))
      ).slice(0, 7);

      let rowY = hlY + 66;
      if (flatSpots.length === 0) {
        ctx.fillStyle = pal.textSecondary;
        ctx.font = "600 28px Inter, system-ui, sans-serif";
        ctx.fillText("• Tự do check-in Đồi chè Trái Tim, Bản Áng, Nà Ka", 124, rowY);
      } else {
        for (const sp of flatSpots) {
          drawRoundedRect(ctx, 124, rowY - 34, passW - 112, 84, 18);
          ctx.fillStyle = pal.chipBg;
          ctx.fill();

          ctx.fillStyle = pal.accent;
          ctx.font = "800 24px JetBrains Mono, monospace";
          ctx.fillText(`N${sp.dayNum} · ${sp.time}`, 150, rowY + 14);

          ctx.fillStyle = pal.textPrimary;
          ctx.font = "700 28px Inter, system-ui, sans-serif";
          ctx.fillText(wrapCanvasText(ctx, sp.title, 560)[0] || "", 340, rowY + 14);

          rowY += 102;
        }
      }

      // Ticket QR-like visual bar + seat info
      drawRoundedRect(ctx, 124, passY + passH - 138, passW - 112, 92, 22);
      ctx.fillStyle = pal.accent;
      ctx.fill();
      ctx.fillStyle = pal.accentText;
      ctx.font = "800 30px Inter, system-ui, sans-serif";
      ctx.fillText(
        `QT LIMOUSINE VIP · ${countdownText.toUpperCase()}`,
        164,
        passY + passH - 81
      );
    }

    // Footer Branding required by specification
    ctx.fillStyle = headerInk;
    ctx.font = "900 42px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("QT limousine", W / 2, 1790);

    ctx.fillStyle = subInk;
    ctx.font = "700 28px Inter, system-ui, sans-serif";
    ctx.fillText("xedimocchau.com • 0971.050.324", W / 2, 1842);
    ctx.textAlign = "left";
  }, [subTab, plan, storyLayout, storyPalette, membersCount, costPerPerson, countdownText]);

  const handleDownloadStoryPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = `travel-plan-moc-chau-${plan.departureDate || "story"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
    showToast("Đã tải ảnh Story 9:16 về máy!");
  };

  return (
    <section
      id="travel_plan_studio"
      className={`${embedded ? "" : "max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8"} pb-24 space-y-6 text-left`}
    >
      {/* Toast Notification */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-24 sm:bottom-6 left-1/2 -translate-x-1/2 z-50 bg-[#1b4332] text-white px-4 py-2.5 rounded-2xl shadow-lg text-xs font-bold flex items-center gap-2 border border-emerald-400/30"
        >
          <Check className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header & Quick-Start Templates */}
      <div className="bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
              Tự động lưu trên trình duyệt · Có sao lưu và khôi phục JSON
            </p>
            <h1 className="text-xl sm:text-3xl font-black text-[#17382b] tracking-tight mt-1">
              Travel Plan & Xuất Ảnh Story 9:16
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              Tự sắp xếp lịch trình Mộc Châu, quản lý hành lý, chia tiền nhóm và xuất ảnh Story cực chất.
            </p>
          </div>

          {onBookLimousineWithDate && (
            <button
              type="button"
              onClick={() => onBookLimousineWithDate(plan.departureDate || getVietnamToday())}
              className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#1b4332] hover:bg-emerald-800 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer shrink-0"
            >
              <Bus className="w-4 h-4 shrink-0" />
              <span>Đặt xe QT Limousine theo lịch này</span>
            </button>
          )}
        </div>

        {/* Local persistence and portable backup controls */}
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-3 sm:p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              {storageStatus === "saved"
                ? <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                : <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />}
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[#17382b]">
                  {storageStatus === "saved" ? "Đã lưu trên trình duyệt này" : "Chưa xác nhận lưu thành công"}
                </p>
                <p className="text-[11px] text-stone-600">
                  Lịch trình tự lưu khi thay đổi. File JSON dùng để sao lưu hoặc chuyển dữ liệu sang thiết bị khác.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportBackup}
                className="min-h-[40px] px-3 rounded-xl bg-white border border-emerald-200 text-emerald-900 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <FileDown className="w-4 h-4" /> Tải sao lưu JSON
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="min-h-[40px] px-3 rounded-xl bg-[#1b4332] text-white text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <FileUp className="w-4 h-4" /> Khôi phục JSON
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleBackupFile}
              />
            </div>
          </div>
          {storageError && (
            <p role="alert" className="text-xs text-amber-900 bg-amber-100/80 rounded-xl p-3">{storageError}</p>
          )}
          {backupError && (
            <p role="alert" className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-xl p-3">{backupError}</p>
          )}
          {lastImportUndo && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-xl bg-white border border-emerald-200 p-3">
              <p className="text-xs text-stone-700">Có thể hoàn tác lần nhập sao lưu gần nhất nếu bạn chưa chỉnh sửa lịch.</p>
              <button
                type="button"
                onClick={undoLastImport}
                className="min-h-[38px] px-3 rounded-lg border border-stone-200 text-xs font-bold text-stone-800 inline-flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Hoàn tác lần nhập
              </button>
            </div>
          )}
          {backupPreview && (
            <div className="rounded-xl bg-white border border-emerald-200 p-3 sm:p-4 space-y-3">
              <div>
                <p className="text-sm font-extrabold text-[#17382b]">Xem trước bản sao lưu</p>
                <p className="text-[11px] text-stone-500 break-all">{backupPreview.fileName} · Xuất lúc: {backupPreview.exportedAt}</p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="rounded-lg bg-stone-50 p-2"><p className="text-[10px] text-stone-500">Tên chuyến</p><p className="text-xs font-bold text-stone-800 break-words">{backupPreview.state.title}</p></div>
                <div className="rounded-lg bg-stone-50 p-2"><p className="text-[10px] text-stone-500">Ngày khởi hành</p><p className="text-xs font-bold text-stone-800">{backupPreview.state.departureDate}</p></div>
                <div className="rounded-lg bg-stone-50 p-2"><p className="text-[10px] text-stone-500">Thành viên</p><p className="text-xs font-bold text-stone-800">{backupPreview.state.members} người</p></div>
                <div className="rounded-lg bg-stone-50 p-2"><p className="text-[10px] text-stone-500">Lịch trình</p><p className="text-xs font-bold text-stone-800">{backupPreview.state.days.length} ngày · {backupPreview.state.days.reduce((sum, day) => sum + day.items.length, 0)} mốc</p></div>
                <div className="rounded-lg bg-stone-50 p-2"><p className="text-[10px] text-stone-500">Hành lý</p><p className="text-xs font-bold text-stone-800">{backupPreview.state.checklist.length} mục</p></div>
                <div className="rounded-lg bg-stone-50 p-2"><p className="text-[10px] text-stone-500">Kho Pose / chi phí</p><p className="text-xs font-bold text-stone-800">{backupPreview.state.poses.length} ảnh · {backupPreview.state.extraExpenses.length} khoản</p></div>
              </div>
              <p className="text-[11px] text-amber-800 bg-amber-50 rounded-lg p-2">Chưa có dữ liệu nào bị thay đổi. “Thay lịch hiện tại” sẽ thay toàn bộ kế hoạch; “Thêm vào lịch hiện tại” sẽ nối các ngày và cộng thêm mục hành lý, ảnh, chi phí mà không trùng mục hành lý.</p>
              {plan.days.length + backupPreview.state.days.length > 5 && (
                <p className="text-[11px] text-amber-900 bg-amber-100 rounded-lg p-2">Không thể thêm vì tổng số ngày sẽ vượt quá giới hạn 5 ngày. Bạn vẫn có thể thay lịch hiện tại.</p>
              )}
              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => applyBackup("replace")}
                  className="min-h-[42px] flex-1 rounded-xl bg-[#1b4332] text-white text-xs font-extrabold"
                >
                  Thay lịch hiện tại
                </button>
                <button
                  type="button"
                  onClick={() => applyBackup("append")}
                  disabled={plan.days.length + backupPreview.state.days.length > 5}
                  className="min-h-[42px] flex-1 rounded-xl border border-emerald-300 text-emerald-900 text-xs font-extrabold disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  Thêm vào lịch hiện tại
                </button>
                <button
                  type="button"
                  onClick={() => { setBackupPreview(null); setBackupError(""); }}
                  className="min-h-[42px] px-4 rounded-xl border border-stone-200 text-stone-700 text-xs font-bold"
                >
                  Hủy
                </button>
              </div>
            </div>
          )}
          <p className="text-[10px] leading-relaxed text-stone-500">Lưu trữ hiện tại nằm trong trình duyệt và thiết bị đang dùng; không tự đồng bộ giữa các thiết bị hoặc tài khoản. Nếu đổi máy, hãy tải file JSON rồi khôi phục ở máy mới.</p>
        </div>

        {/* 3 Quick-Start Buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyTemplate("2n1d")}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1b4332] border border-emerald-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            Khung 2N1Đ
          </button>
          <button
            type="button"
            onClick={() => applyTemplate("3n2d")}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1b4332] border border-emerald-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            Khung 3N2Đ
          </button>
          <button
            type="button"
            onClick={() => applyTemplate("blank")}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            + Lịch trình trống
          </button>
        </div>

        {/* Trip Settings Editor */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t border-stone-200">
          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700 block">
              Tên chuyến đi
            </label>
            <input
              type="text"
              value={plan.title}
              onChange={(e) => setPlan({ ...plan, title: e.target.value })}
              placeholder="Team mình đi Mộc Châu"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold text-stone-900 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-bold text-stone-700">
                Ngày khởi hành
              </label>
              <span className="text-xs font-extrabold text-emerald-700 tabular-nums">
                {countdownText}
              </span>
            </div>
            <input
              type="date"
              value={plan.departureDate}
              onChange={(e) =>
                setPlan({ ...plan, departureDate: e.target.value })
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold text-stone-900 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700 block">
              Số thành viên
            </label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Giảm số thành viên"
                onClick={() =>
                  setPlan({ ...plan, members: Math.max(1, membersCount - 1) })
                }
                className="min-w-[44px] min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 flex items-center justify-center text-stone-800 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="flex-1 text-center font-mono font-black text-sm text-stone-900 tabular-nums">
                {membersCount} người
              </span>
              <button
                type="button"
                aria-label="Tăng số thành viên"
                onClick={() =>
                  setPlan({ ...plan, members: Math.min(50, membersCount + 1) })
                }
                className="min-w-[44px] min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 flex items-center justify-center text-stone-800 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-stone-700 block">
              Gu chuyến đi
            </label>
            <select
              value={plan.style}
              onChange={(e) =>
                setPlan({ ...plan, style: e.target.value as TravelStyle })
              }
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm font-bold text-stone-900 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              {TRAVEL_STYLES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Sub-navigation tabs inside Travel Plan Studio */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 hide-scrollbar">
        {[
          { id: "itinerary" as const, label: "Lịch trình", icon: ListChecks },
          {
            id: "checklist" as const,
            label: `Hành lý (${checklistProgress}%)`,
            icon: CheckSquare,
          },
          { id: "poses" as const, label: `Kho Pose (${plan.poses.length})`, icon: Camera },
          { id: "expenses" as const, label: "Chia tiền nhóm", icon: Wallet },
          { id: "story" as const, label: "Xuất Story 9:16", icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[44px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? "bg-[#1b4332] text-white shadow-sm"
                  : "bg-white text-stone-700 border border-stone-200 hover:bg-emerald-50"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ITINERARY BUILDER */}
      {subTab === "itinerary" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left / Main: Days & Milestones */}
          <div className="lg:col-span-8 space-y-4">
            {/* Day switcher */}
            <div className="bg-white border border-stone-200 rounded-2xl p-3 flex flex-wrap items-center gap-2">
              {plan.days.map((d, idx) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setActiveDayIndex(idx)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                    activeDayIndex === idx
                      ? "bg-[#1b4332] text-white"
                      : "bg-stone-100 text-stone-700 hover:bg-emerald-50"
                  }`}
                >
                  Ngày {idx + 1} ({d.items.length})
                </button>
              ))}
              {plan.days.length < 5 && (
                <button
                  type="button"
                  onClick={handleAddDay}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-dashed border-emerald-400 text-emerald-800 hover:bg-emerald-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Thêm ngày</span>
                </button>
              )}
            </div>

            {/* Active Day Card */}
            {currentDay && (
              <div className="bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 space-y-4 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 justify-between pb-3 border-b border-stone-200">
                  <div className="flex-1">
                    <label className="text-[11px] font-bold text-stone-500 block mb-1">
                      Tiêu đề Ngày {activeDayIndex + 1}
                    </label>
                    <input
                      type="text"
                      value={currentDay.title}
                      onChange={(e) =>
                        handleRenameDay(activeDayIndex, e.target.value)
                      }
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm sm:text-base font-extrabold text-stone-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0 pt-2 sm:pt-5">
                    <button
                      type="button"
                      onClick={openAddMilestone}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1b4332] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Thêm mốc</span>
                    </button>
                    {plan.days.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteDay(activeDayIndex)}
                        aria-label={`Xóa Ngày ${activeDayIndex + 1}`}
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-stone-200 text-stone-600 hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Add / Edit Milestone Form */}
                {showMilestoneForm && (
                  <form
                    onSubmit={saveMilestone}
                    className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50 space-y-3"
                  >
                    <h4 className="text-sm font-extrabold text-[#17382b]">
                      {editingItemId ? "Sửa mốc lịch trình" : "Thêm mốc mới"}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="text-xs font-bold text-stone-700 block mb-1">
                          Giờ dự kiến
                        </label>
                        <input
                          type="time"
                          value={formTime}
                          onChange={(e) => setFormTime(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm font-bold text-stone-900"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="text-xs font-bold text-stone-700 block mb-1">
                          Tên hoạt động / Điểm đến *
                        </label>
                        <input
                          type="text"
                          required
                          value={formTitle}
                          onChange={(e) => setFormTitle(e.target.value)}
                          placeholder="Nhập hoạt động hoặc chọn một điểm đã công bố trên bản đồ"
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm font-semibold text-stone-900"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-bold text-stone-700 block mb-1">
                          Địa điểm
                        </label>
                        <input
                          type="text"
                          value={formLocation}
                          onChange={(e) => setFormLocation(e.target.value)}
                          placeholder="Khu vực tại Mộc Châu"
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm text-stone-900"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-stone-700 block mb-1">
                          Chi phí / người (VNĐ) · để trống nếu chưa có giá
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={10000}
                          value={formCost}
                          onChange={(e) => setFormCost(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm font-mono text-stone-900"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-stone-700 block mb-1">
                        Ghi chú / Mẹo chụp ảnh
                      </label>
                      <input
                        type="text"
                        value={formNote}
                        onChange={(e) => setFormNote(e.target.value)}
                        placeholder="Gợi ý trang phục, góc chụp hoặc món nên gọi"
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-300 bg-white text-sm text-stone-900"
                      />
                    </div>
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setShowMilestoneForm(false);
                          setEditingItemId(null);
                        }}
                        className="min-h-[44px] px-4 py-2 rounded-xl border border-stone-300 bg-white text-xs font-bold text-stone-700 cursor-pointer"
                      >
                        Hủy
                      </button>
                      <button
                        type="submit"
                        className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1b4332] text-white text-xs font-bold cursor-pointer"
                      >
                        Lưu mốc
                      </button>
                    </div>
                  </form>
                )}

                {/* Milestone Items List */}
                {currentDay.items.length === 0 ? (
                  <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-stone-200 bg-stone-50 space-y-2">
                    <p className="text-sm font-bold text-stone-700">
                      Ngày {activeDayIndex + 1} chưa có điểm dừng nào
                    </p>
                    <p className="text-xs text-stone-500">
                      Nhấn "+ Thêm mốc" hoặc thả nhanh điểm nổi bật ở bảng bên cạnh.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {currentDay.items.map((item, idx) => (
                      <div
                        key={item.id}
                        className={`p-3.5 sm:p-4 rounded-2xl border transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                          item.done
                            ? "border-emerald-200 bg-emerald-50/70"
                            : "border-stone-200 bg-stone-50"
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => toggleMilestoneDone(item.id)}
                            aria-label={`Đánh dấu hoàn thành ${item.title}`}
                            className={`mt-0.5 min-w-[36px] min-h-[36px] rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                              item.done
                                ? "bg-[#1b4332] border-[#1b4332] text-white"
                                : "bg-white border-stone-300 text-transparent hover:border-emerald-500"
                            }`}
                          >
                            <Check className="w-4 h-4" />
                          </button>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600 tabular-nums">
                              <span className="font-mono font-extrabold text-emerald-800 inline-flex items-center gap-1">
                                <Clock className="w-3.5 h-3.5" />
                                {item.time || "Chưa xếp giờ"}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {item.location}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-bold text-stone-800">
                                {item.cost == null
                                  ? item.priceLabel || "Chưa có dữ liệu giá"
                                  : item.cost > 0
                                    ? `${item.cost.toLocaleString("vi-VN")}đ/người`
                                    : "0đ · đã nhập"}
                              </span>
                            </div>

                            <h4
                              className={`text-sm sm:text-base font-extrabold ${
                                item.done
                                  ? "line-through text-stone-500"
                                  : "text-[#17382b]"
                              }`}
                            >
                              {item.title}
                            </h4>

                            {item.note && (
                              <p className="text-xs text-stone-600 leading-relaxed">
                                {item.note}
                              </p>
                            )}
                            {item.hoursLabel && (
                              <p className="text-xs text-stone-500">Giờ hoạt động theo dữ liệu bản đồ: {item.hoursLabel}</p>
                            )}
                            {item.placeId && (
                              <a
                                href={getMapPlaceUrl(item.placeId, mapBaseUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex min-h-[36px] items-center text-xs font-bold text-emerald-800 underline underline-offset-2"
                              >
                                Xem đúng điểm trên bản đồ website ↗
                              </a>
                            )}
                            {item.source && (
                              <a
                                href={item.source}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="ml-3 inline-flex min-h-[36px] items-center text-xs text-stone-500 underline underline-offset-2"
                              >
                                Nguồn thông tin ↗
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => moveMilestone(idx, -1)}
                            disabled={idx === 0}
                            aria-label="Di chuyển lên"
                            className="min-w-[38px] min-h-[38px] rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                          >
                            <ArrowUp className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveMilestone(idx, 1)}
                            disabled={idx === currentDay.items.length - 1}
                            aria-label="Di chuyển xuống"
                            className="min-w-[38px] min-h-[38px] rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-100 disabled:opacity-35 flex items-center justify-center cursor-pointer"
                          >
                            <ArrowDown className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditMilestone(item)}
                            aria-label="Sửa mốc"
                            className="min-w-[38px] min-h-[38px] rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-emerald-50 flex items-center justify-center cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMilestone(item.id)}
                            aria-label="Xóa mốc"
                            className="min-w-[38px] min-h-[38px] rounded-lg border border-stone-200 bg-white text-stone-700 hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: 1-Tap Quick-Add Drawer */}
          <div className="lg:col-span-4 bg-white border border-stone-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
            <div>
              <h3 className="text-base font-black text-[#17382b]">
                Thả nhanh 1 chạm
              </h3>
              <p className="text-xs text-stone-600 mt-0.5">
                Chọn điểm đã công khai trên bản đồ website để thêm vào Ngày {activeDayIndex + 1}. Giá và giờ không có dữ liệu sẽ không tự suy đoán.
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => setMapRefreshToken((value) => value + 1)}
                  disabled={mapPlacesLoading}
                  className="self-start min-h-[36px] px-3 rounded-lg border border-stone-200 bg-white text-[11px] font-bold text-emerald-900 disabled:opacity-50"
                >
                  {mapPlacesLoading ? "Đang cập nhật…" : "↻ Cập nhật dữ liệu bản đồ"}
                </button>
                <input
                  type="search"
                  value={mapSearch}
                  onChange={(e) => setMapSearch(e.target.value)}
                  placeholder="Tìm địa điểm trên bản đồ website…"
                  aria-label="Tìm địa điểm từ bản đồ website"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900"
                />
                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => setMapCategory("all")}
                    className={`min-h-[36px] px-3 rounded-full border text-[11px] font-bold whitespace-nowrap ${mapCategory === "all" ? "bg-[#1b4332] text-white border-[#1b4332]" : "bg-white text-stone-700 border-stone-200"}`}
                  >
                    Tất cả ({mapPlaces.length})
                  </button>
                  {mapCategories.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setMapCategory(category)}
                      className={`min-h-[36px] px-3 rounded-full border text-[11px] font-bold whitespace-nowrap ${mapCategory === category ? "bg-[#1b4332] text-white border-[#1b4332]" : "bg-white text-stone-700 border-stone-200"}`}
                    >
                      {MAP_CATEGORY_LABELS[category] || category}
                    </button>
                  ))}
                </div>
              </div>
              {mapPlacesLoading && (
                <p className="text-xs text-stone-500 p-3 rounded-xl bg-stone-50">Đang tải các địa điểm được công khai từ bản đồ website…</p>
              )}
              {mapPlacesError && (
                <div className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900 space-y-2">
                  <p>Chưa tải được dữ liệu bản đồ: {mapPlacesError}</p>
                  <button type="button" onClick={() => window.location.reload()} className="min-h-[40px] px-3 rounded-lg border border-amber-300 font-bold">Tải lại trang</button>
                </div>
              )}
              {!mapPlacesLoading && !mapPlacesError && mapPlaces.length === 0 && (
                <p className="text-xs text-stone-500 p-3 rounded-xl bg-stone-50">Hiện chưa có địa điểm nào được công khai trên bản đồ. Travel Plan không tự tạo thêm địa điểm.</p>
              )}
              {!mapPlacesLoading && !mapPlacesError && filteredMapPlaces.length === 0 && mapPlaces.length > 0 && (
                <p className="text-xs text-stone-500 p-3 rounded-xl bg-stone-50">Không tìm thấy địa điểm phù hợp với bộ lọc.</p>
              )}
              <div className="space-y-2">
                {filteredMapPlaces.map((place) => {
                  const photo = place.photos?.[0]?.url;
                  const note = [place.highlights, place.description, place.condition ? "Lưu ý: " + place.condition : ""].filter(Boolean).join(" · ");
                  const priceLabel = place.price ? "Giá theo bản đồ: " + place.price : "Chưa có dữ liệu giá trên bản đồ";
                  return (
                    <article key={place.id} className="rounded-2xl border border-stone-200 bg-stone-50 p-3 space-y-2">
                      <div className="flex items-start gap-3">
                        {photo && <img src={photo} alt="" loading="lazy" className="w-16 h-16 rounded-xl object-cover shrink-0 bg-stone-200" />}
                        <div className="min-w-0 flex-1">
                          <h4 className="text-sm font-extrabold text-stone-900">{place.name}</h4>
                          <p className="text-[11px] text-emerald-800 font-bold">{MAP_CATEGORY_LABELS[place.category] || place.category}</p>
                          {place.highlights && <p className="text-xs text-stone-600 mt-1 line-clamp-2">{place.highlights}</p>}
                          <p className="text-[11px] text-stone-500 mt-1">{priceLabel}</p>
                          {place.hours && <p className="text-[11px] text-stone-500">Giờ theo bản đồ: {place.hours}</p>}
                        </div>
                      </div>
                      {place.description && !place.highlights && <p className="text-xs text-stone-600 line-clamp-3">{place.description}</p>}
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => quickDropSpot({
                            time: "",
                            title: place.name,
                            location: `Tọa độ: ${place.lat.toFixed(5)}, ${place.lng.toFixed(5)}`,
                            cost: null,
                            note: note || "Chưa có mô tả được công bố trên bản đồ.",
                            placeId: place.id,
                            lat: place.lat,
                            lng: place.lng,
                            category: place.category,
                            priceLabel,
                            hoursLabel: place.hours || "",
                            source: place.source || "",
                          })}
                          className="min-h-[42px] flex-1 px-3 rounded-xl bg-[#1b4332] text-white text-xs font-bold"
                        >
                          + Thêm vào Ngày {activeDayIndex + 1}
                        </button>
                        <a
                          href={getMapPlaceUrl(place.id, mapBaseUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[42px] px-3 rounded-xl border border-emerald-800 bg-white text-emerald-900 text-xs font-bold inline-flex items-center justify-center"
                        >
                          Xem bản đồ ↗
                        </a>
                      </div>
                    </article>
                  );
                })}
              </div>
              <p className="text-[10px] leading-relaxed text-stone-500">Danh sách này lấy từ API công khai của bản đồ hiện tại. Điểm bị ẩn, hết hạn hoặc chưa được duyệt sẽ không xuất hiện. Giá và giờ chỉ hiển thị khi Admin đã nhập; khoảng trống không được hiểu là miễn phí hoặc đang mở cửa.</p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PACKING & OUTFIT CHECKLIST */}
      {subTab === "checklist" && (
        <div className="bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#17382b]">
                Checklist Hành lý & Outfit
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">
                Đã chuẩn bị {doneChecklistCount}/{plan.checklist.length} món ({checklistProgress}%).
              </p>
            </div>
            <div className="w-full sm:w-56 h-3 bg-stone-100 rounded-full overflow-hidden border border-stone-200">
              <div
                className="h-full bg-[#1b4332] transition-[width] duration-300"
                style={{ width: `${checklistProgress}%` }}
              />
            </div>
          </div>

          <form onSubmit={addChecklistItem} className="flex flex-col sm:flex-row gap-2">
            <select
              value={newChecklistCat}
              onChange={(e) => setNewChecklistCat(e.target.value)}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-900"
            >
              <option value="Outfit">Outfit</option>
              <option value="Giày dép">Giày dép</option>
              <option value="Thiết bị">Thiết bị</option>
              <option value="Giấy tờ">Giấy tờ</option>
              <option value="Cá nhân">Cá nhân</option>
            </select>
            <input
              type="text"
              value={newChecklistLabel}
              onChange={(e) => setNewChecklistLabel(e.target.value)}
              placeholder="Thêm món đồ cần mang..."
              className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm text-stone-900"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1b4332] text-white text-xs font-bold cursor-pointer shrink-0"
            >
              + Thêm mục
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {plan.checklist.map((item) => (
              <div
                key={item.id}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 ${
                  item.done
                    ? "bg-emerald-50 border-emerald-200"
                    : "bg-stone-50 border-stone-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    setPlan((prev) => ({
                      ...prev,
                      checklist: prev.checklist.map((c) =>
                        c.id === item.id ? { ...c, done: !c.done } : c
                      ),
                    }))
                  }
                  className="flex items-center gap-3 text-left flex-1 min-w-0 min-h-[40px] cursor-pointer"
                >
                  <span
                    className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                      item.done
                        ? "bg-[#1b4332] border-[#1b4332] text-white"
                        : "bg-white border-stone-300 text-transparent"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <span
                      className={`text-sm font-bold block truncate ${
                        item.done ? "line-through text-stone-500" : "text-stone-900"
                      }`}
                    >
                      {item.label}
                    </span>
                    <span className="text-[11px] text-stone-500">{item.category}</span>
                  </div>
                </button>
                <button
                  type="button"
                  aria-label="Xóa mục"
                  onClick={() =>
                    setPlan((prev) => ({
                      ...prev,
                      checklist: prev.checklist.filter((c) => c.id !== item.id),
                    }))
                  }
                  className="min-w-[38px] min-h-[38px] rounded-lg text-stone-500 hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: POSE & PHOTO VAULT */}
      {subTab === "poses" && (
        <div className="bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#17382b]">
                Kho Pose & Ảnh tham khảo
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">
                Tải sẵn ảnh dáng chụp hoặc outfit yêu thích từ máy để mở xem nhanh ngay cả khi lên đồi chè sóng yếu (tối đa 12 ảnh).
              </p>
            </div>
            <label className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1b4332] hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shrink-0">
              <ImagePlus className="w-4 h-4" />
              <span>Tải ảnh từ máy</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleUploadPose}
                className="sr-only"
              />
            </label>
          </div>

          {plan.poses.length === 0 ? (
            <div className="py-12 px-4 rounded-2xl border border-dashed border-stone-200 bg-stone-50 text-center space-y-2">
              <Camera className="w-10 h-10 text-stone-400 mx-auto" />
              <p className="text-sm font-bold text-stone-700">
                Chưa có ảnh pose tham khảo nào
              </p>
              <p className="text-xs text-stone-500 max-w-md mx-auto">
                Hãy lưu các dáng chụp ảnh đẹp ở đồi chè Trái Tim, thung lũng mận hoặc góc quán cà phê săn mây để cả nhóm dễ tạo dáng.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {plan.poses.map((pose) => (
                <div
                  key={pose.id}
                  className="rounded-2xl border border-stone-200 bg-stone-50 overflow-hidden flex flex-col"
                >
                  <div className="aspect-[3/4] bg-stone-200 relative overflow-hidden">
                    <img
                      src={pose.dataUrl}
                      alt={pose.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-stone-900 truncate">
                        {pose.title}
                      </p>
                      <p className="text-[10px] text-stone-500">{pose.createdAt}</p>
                    </div>
                    <button
                      type="button"
                      aria-label="Xóa ảnh"
                      onClick={() =>
                        setPlan((prev) => ({
                          ...prev,
                          poses: prev.poses.filter((p) => p.id !== pose.id),
                        }))
                      }
                      className="min-w-[34px] min-h-[34px] rounded-lg text-stone-500 hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: GROUP EXPENSE SPLITTER */}
      {subTab === "expenses" && (
        <div className="bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#17382b]">
              Chia tiền nhóm tự động
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Tổng hợp các khoản bạn đã nhập. Những địa điểm chưa có giá được để trống, không tự tính là miễn phí.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl border border-stone-200 bg-stone-50">
              <span className="text-xs text-stone-600 block">
                Chi phí đã nhập trong lịch trình / người
              </span>
              <strong className="text-lg sm:text-xl font-black font-mono text-stone-900 tabular-nums">
                {totalScheduleCostPerPerson.toLocaleString("vi-VN")}đ
              </strong>
            </div>
            <div className="p-4 rounded-2xl border border-stone-200 bg-stone-50">
              <span className="text-xs text-stone-600 block">
                Tổng ngân sách nhóm ({membersCount} người)
              </span>
              <strong className="text-lg sm:text-xl font-black font-mono text-stone-900 tabular-nums">
                {totalGroupCost.toLocaleString("vi-VN")}đ
              </strong>
            </div>
            <div className="p-4 rounded-2xl border border-emerald-200 bg-emerald-50">
              <span className="text-xs font-bold text-emerald-800 block">
                Bình quân mỗi người đóng
              </span>
              <strong className="text-lg sm:text-2xl font-black font-mono text-[#1b4332] tabular-nums">
                {costPerPerson.toLocaleString("vi-VN")}đ
              </strong>
            </div>
          </div>
          {unknownScheduleCostCount > 0 && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
              Chưa tính giá cho {unknownScheduleCostCount} mốc trong lịch trình. Tổng tiền hiện tại chỉ cộng các khoản đã nhập, không phải tổng chi phí cuối cùng.
            </p>
          )}

          <form onSubmit={handleAddExtraExpense} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={newExpenseLabel}
              onChange={(e) => setNewExpenseLabel(e.target.value)}
              placeholder="Khoản chi chung (VD: Homestay 1 đêm, Thuê loa, Đồ nướng)"
              className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm text-stone-900"
            />
            <input
              type="number"
              min={1000}
              step={10000}
              value={newExpenseAmount}
              onChange={(e) => setNewExpenseAmount(e.target.value)}
              placeholder="Số tiền (VNĐ)"
              className="sm:w-44 min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm font-mono text-stone-900"
            />
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1b4332] text-white text-xs font-bold cursor-pointer shrink-0"
            >
              + Thêm khoản chung
            </button>
          </form>

          <div className="space-y-2">
            {plan.extraExpenses.map((exp) => (
              <div
                key={exp.id}
                className="p-3 rounded-2xl border border-stone-200 bg-stone-50 flex items-center justify-between gap-2"
              >
                <div>
                  <span className="text-sm font-bold text-stone-900 block">
                    {exp.label}
                  </span>
                  <span className="text-xs text-stone-600 font-mono tabular-nums">
                    {exp.amount.toLocaleString("vi-VN")}đ ·{" "}
                    {Math.round(exp.amount / membersCount).toLocaleString("vi-VN")}đ/người
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Xóa khoản chi"
                  onClick={() =>
                    setPlan((prev) => ({
                      ...prev,
                      extraExpenses: prev.extraExpenses.filter(
                        (e) => e.id !== exp.id
                      ),
                    }))
                  }
                  className="min-w-[38px] min-h-[38px] rounded-lg text-stone-500 hover:text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: VIRAL STORY 9:16 PNG GENERATOR */}
      {subTab === "story" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-5">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#17382b]">
                Xuất ảnh Story 9:16 (1080×1920)
              </h2>
              <p className="text-xs text-stone-600 mt-1">
                Chọn mẫu thẻ và bảng màu Mộc Châu để tải ảnh PNG nét căng đăng TikTok / Facebook Story.
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-extrabold text-stone-700 block">
                1. Chọn kiểu bố cục Story
              </label>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  onClick={() => setStoryLayout("itinerary")}
                  className={`min-h-[48px] p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                    storyLayout === "itinerary"
                      ? "bg-emerald-50 border-emerald-600 text-[#17382b]"
                      : "bg-stone-50 border-stone-200 text-stone-700"
                  }`}
                >
                  <span className="text-sm font-extrabold block">
                    Thẻ Lịch Trình Của Tôi
                  </span>
                  <span className="text-xs text-stone-600">
                    Hiển thị chi tiết từng ngày, khung giờ & chi phí dự kiến
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStoryLayout("boarding_pass")}
                  className={`min-h-[48px] p-3 rounded-2xl border text-left transition-colors cursor-pointer ${
                    storyLayout === "boarding_pass"
                      ? "bg-emerald-50 border-emerald-600 text-[#17382b]"
                      : "bg-stone-50 border-stone-200 text-stone-700"
                  }`}
                >
                  <span className="text-sm font-extrabold block">
                    Vé Boarding Pass (Hà Nội ➔ Mộc Châu)
                  </span>
                  <span className="text-xs text-stone-600">
                    Phong cách thẻ lên xe HAN ➔ MC siêu viral cho hội bạn
                  </span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-extrabold text-stone-700 block">
                2. Chọn bảng màu Mộc Châu
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "tea_green" as const, label: "Đồi chè xanh" },
                  { id: "plum_white" as const, label: "Hoa mận trắng" },
                  { id: "highland_sunset" as const, label: "Hoàng hôn" },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setStoryPalette(p.id)}
                    className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                      storyPalette === p.id
                        ? "bg-[#1b4332] text-white border-[#1b4332]"
                        : "bg-stone-50 text-stone-700 border-stone-200 hover:bg-emerald-50"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadStoryPng}
              className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#1b4332] hover:bg-emerald-800 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Tải ảnh Story 9:16 (PNG)</span>
            </button>

            {onBookLimousineWithDate && (
              <button
                type="button"
                onClick={() => onBookLimousineWithDate(plan.departureDate || getVietnamToday())}
                className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-[#1b4332] border border-emerald-200 font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Bus className="w-4 h-4" />
                <span>Đặt xe QT Limousine theo lịch này</span>
              </button>
            )}
          </div>

          <div className="lg:col-span-7 bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm flex flex-col items-center">
            <p className="text-xs font-bold text-stone-600 mb-3">
              Xem trước Story 9:16 (kích thước xuất thực 1080×1920px)
            </p>
            <canvas
              ref={canvasRef}
              width={1080}
              height={1920}
              className="w-full max-w-[330px] aspect-[9/16] rounded-2xl shadow-xl border border-stone-200"
            />
          </div>
        </div>
      )}
    </section>
  );
}
