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
  ImagePlus,
  ListChecks,
  MapPin,
  Minus,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Users,
  Wallet,
} from "lucide-react";
import { getVietnamToday } from "../lib/bookingTime";

export interface TravelPlanStudioProps {
  onBookLimousineWithDate: (departureDate: string) => void;
  embedded?: boolean;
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
  cost: number;
  note: string;
  done: boolean;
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

const QUICK_SPOTS: Omit<PlanMilestone, "id" | "done">[] = [
  {
    time: "08:00",
    title: "Đồi chè Trái Tim",
    location: "Nông trường Mộc Châu",
    cost: 0,
    note: "Đi sớm trước 8h30 nắng dịu, mặc đồ trắng hoặc be cực nổi.",
  },
  {
    time: "09:30",
    title: "Rừng thông Bản Áng & Vườn dâu Chimi",
    location: "Xã Đông Sang, Mộc Châu",
    cost: 80000,
    note: "Dạo hồ thông, hái dâu tươi tại vườn và chụp ảnh phong cách Đà Lạt.",
  },
  {
    time: "14:00",
    title: "Thác Dải Yếm",
    location: "Xã Mường Sang, Mộc Châu",
    cost: 80000,
    note: "Mang giày bám đường tốt, kết hợp check-in cầu kính Tình Yêu.",
  },
  {
    time: "15:30",
    title: "Cầu kính Bạch Long",
    location: "Mộc Châu Island",
    cost: 650000,
    note: "Trải nghiệm cầu kính dài nhất thế giới, đẹp nhất tầm 15h30–17h.",
  },
  {
    time: "07:30",
    title: "Thung lũng mận Nà Ka",
    location: "Đường đi Tân Lập, Mộc Châu",
    cost: 30000,
    note: "Mùa xuân ngắm hoa mận trắng, mùa hè hái mận hậu chín giòn.",
  },
  {
    time: "09:00",
    title: "Bản Tà Số / Hang Táu",
    location: "Xã Chiềng Hắc, Mộc Châu",
    cost: 50000,
    note: "Làng nguyên thủy bình yên, chuẩn bị tiền mặt vì sóng yếu.",
  },
  {
    time: "19:00",
    title: "Lẩu cá hồi tươi",
    location: "Khu Vườn Đào / Chiềng Đi",
    cost: 250000,
    note: "Cá hồi suối tươi 5 món ăn kèm rau cải mèo Mộc Châu.",
  },
  {
    time: "12:00",
    title: "Mẹt lợn bản",
    location: "Trung tâm Mộc Châu",
    cost: 180000,
    note: "Thịt lợn bản nướng mắc khén, chả cuốn lá bưởi và xôi nếp nương.",
  },
  {
    time: "19:30",
    title: "Tiệc nướng BBQ ngoài trời",
    location: "Sân vườn Homestay",
    cost: 220000,
    note: "Đốt lửa trại trong tiết trời se lạnh cao nguyên.",
  },
  {
    time: "11:30",
    title: "Bê chao",
    location: "Quốc lộ 6, Mộc Châu",
    cost: 160000,
    note: "Đặc sản trứ danh Mộc Châu, ăn nóng kèm tương bần và cải mèo.",
  },
  {
    time: "05:45",
    title: "Cà phê săn mây",
    location: "Đồi chè / Điểm cao Mộc Châu",
    cost: 55000,
    note: "Dậy sớm đón bình minh ngắm biển mây bồng bềnh.",
  },
];

const DEFAULT_CHECKLIST: ChecklistItem[] = [
  { id: "ck1", label: "Áo khoác gió / cardigan mỏng (tối Mộc Châu se lạnh)", category: "Outfit", done: false },
  { id: "ck2", label: "Váy/áo tông trắng, be, nâu đất hợp đồi chè & hoa mận", category: "Outfit", done: false },
  { id: "ck3", label: "Giày thể thao đế bám tốt (đi thác & bản Hang Táu)", category: "Giày dép", done: false },
  { id: "ck4", label: "Sạc dự phòng 10.000mAh+ & gậy chụp ảnh", category: "Thiết bị", done: false },
  { id: "ck5", label: "CCCD bản chính + tiền mặt lẻ (~500k) vào bản", category: "Giấy tờ", done: false },
  { id: "ck6", label: "Kem chống nắng, kính râm & thuốc say xe nhẹ", category: "Cá nhân", done: false },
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
    title: "Team mình đi Mộc Châu",
    departureDate,
    members: 4,
    style: "Sống ảo",
    days: [
      {
        id: uid("day"),
        title: "Chào cao nguyên · Đồi chè & Bản Áng",
        items: [
          {
            id: uid("item"),
            time: "07:00",
            title: "Lên xe QT Limousine Hà Nội ➔ Mộc Châu",
            location: "Đón tận nơi tại Hà Nội",
            cost: 280000,
            note: "Ngủ một giấc trên xe ghế ngả VIP, có nước suối & wifi.",
            done: false,
          },
          {
            id: uid("item"),
            time: "11:30",
            title: "Bê chao & đặc sản trưa",
            location: "Thị trấn Mộc Châu",
            cost: 160000,
            note: "Ăn trưa nhẹ, nhận phòng Homestay nghỉ ngơi.",
            done: false,
          },
          {
            id: uid("item"),
            time: "14:30",
            title: "Rừng thông Bản Áng & Vườn dâu Chimi",
            location: "Đông Sang, Mộc Châu",
            cost: 80000,
            note: "Chụp góc hồ thông và thưởng thức sữa chua dâu tươi.",
            done: false,
          },
          {
            id: uid("item"),
            time: "19:30",
            title: "Tiệc nướng BBQ ngoài trời",
            location: "Sân vườn Homestay",
            cost: 220000,
            note: "Chill cùng hội bạn dưới trời se lạnh Mộc Châu.",
            done: false,
          },
        ],
      },
      {
        id: uid("day"),
        title: "Săn mây · Đồi chè Trái Tim & Về Hà Nội",
        items: [
          {
            id: uid("item"),
            time: "06:00",
            title: "Cà phê săn mây bình minh",
            location: "Đồi cao Mộc Châu",
            cost: 55000,
            note: "Check giờ nắng mọc để săn lớp sương sớm.",
            done: false,
          },
          {
            id: uid("item"),
            time: "08:00",
            title: "Đồi chè Trái Tim",
            location: "Nông trường Mộc Châu",
            cost: 0,
            note: "Chụp toàn cảnh đồi chè xanh mướt, mua chè ô long làm quà.",
            done: false,
          },
          {
            id: uid("item"),
            time: "11:30",
            title: "Lẩu cá hồi tươi",
            location: "Chiềng Đi, Mộc Châu",
            cost: 250000,
            note: "Ăn trưa trước khi lên xe chiều về.",
            done: false,
          },
          {
            id: uid("item"),
            time: "14:00",
            title: "Lên xe QT Limousine Mộc Châu ➔ Hà Nội",
            location: "Đón tại Homestay / Khách sạn",
            cost: 280000,
            note: "Về tới Hà Nội khoảng 18h30.",
            done: false,
          },
        ],
      },
    ],
    checklist: DEFAULT_CHECKLIST,
    poses: [],
    extraExpenses: [
      { id: uid("exp"), label: "Homestay / Phòng nghỉ (chia nhóm)", amount: 900000 },
    ],
  };
}

function createTemplate3N2D(departureDate: string): TravelPlanState {
  const base = createTemplate2N1D(departureDate);
  return {
    ...base,
    title: "Mộc Châu 3N2Đ Trọn Vẹn",
    style: "Săn mây",
    days: [
      base.days[0],
      {
        id: uid("day"),
        title: "Thung lũng Nà Ka · Hang Táu & Cầu kính Bạch Long",
        items: [
          {
            id: uid("item"),
            time: "07:30",
            title: "Thung lũng mận Nà Ka",
            location: "Tân Lập, Mộc Châu",
            cost: 30000,
            note: "Chụp vườn mận trải dài giữa thung lũng.",
            done: false,
          },
          {
            id: uid("item"),
            time: "10:00",
            title: "Bản Tà Số / Hang Táu",
            location: "Chiềng Hắc, Mộc Châu",
            cost: 50000,
            note: "Trải nghiệm làng nguyên thủy giữa núi rừng.",
            done: false,
          },
          {
            id: uid("item"),
            time: "15:00",
            title: "Cầu kính Bạch Long & Thác Dải Yếm",
            location: "Mường Sang, Mộc Châu",
            cost: 650000,
            note: "Đón hoàng hôn trên cầu kính Bạch Long.",
            done: false,
          },
          {
            id: uid("item"),
            time: "19:30",
            title: "Mẹt lợn bản & Lẩu cá hồi tươi",
            location: "TT Mộc Châu",
            cost: 250000,
            note: "No căng bụng đặc sản Tây Bắc.",
            done: false,
          },
        ],
      },
      {
        id: uid("day"),
        title: "Mua đặc sản sữa tươi & Lên xe về Hà Nội",
        items: [
          {
            id: uid("item"),
            time: "08:30",
            title: "Đồi chè Trái Tim & Farm sữa bò",
            location: "Thị trấn Nông trường",
            cost: 100000,
            note: "Mua bánh sữa, chè xanh, mận sấy dẻo làm quà.",
            done: false,
          },
          {
            id: uid("item"),
            time: "13:30",
            title: "Lên xe QT Limousine về Hà Nội",
            location: "Đón tận cửa Homestay",
            cost: 280000,
            note: "Kết thúc hành trình 3N2Đ trọn vẹn.",
            done: false,
          },
        ],
      },
    ],
    extraExpenses: [
      { id: uid("exp"), label: "Homestay 2 đêm (cả nhóm)", amount: 1800000 },
    ],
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
}: TravelPlanStudioProps) {
  const [plan, setPlan] = useState<TravelPlanState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as TravelPlanState;
        if (parsed && Array.isArray(parsed.days) && parsed.days.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback cleanly to default template
    }
    return createTemplate2N1D(defaultDepartureDate());
  });

  const [subTab, setSubTab] = useState<StudioSubTab>("itinerary");
  const [activeDayIndex, setActiveDayIndex] = useState<number>(0);
  const [toastMsg, setToastMsg] = useState<string>("");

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
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(plan));
    } catch {
      // Ignore quota exceeded on large pose uploads
    }
  }, [plan]);

  useEffect(() => {
    if (activeDayIndex >= plan.days.length) {
      setActiveDayIndex(Math.max(0, plan.days.length - 1));
    }
  }, [plan.days.length, activeDayIndex]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(""), 2400);
  };

  const currentDay = plan.days[activeDayIndex] || plan.days[0];
  const countdownText = getCountdownLabel(plan.departureDate);

  // Totals for expense splitter
  const totalScheduleCostPerPerson = useMemo(
    () =>
      plan.days.reduce(
        (sum, day) =>
          sum + day.items.reduce((s, item) => s + (Number(item.cost) || 0), 0),
        0
      ),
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
      showToast("Đã nạp Mẫu 2N1Đ chuẩn Mộc Châu");
    } else if (kind === "3n2d") {
      setPlan((prev) => ({
        ...createTemplate3N2D(depDate),
        poses: prev.poses,
      }));
      setActiveDayIndex(0);
      showToast("Đã nạp Mẫu 3N2Đ đầy đủ");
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
    setFormCost("0");
    setFormNote("");
    setShowMilestoneForm(true);
  };

  const openEditMilestone = (item: PlanMilestone) => {
    setEditingItemId(item.id);
    setFormTime(item.time);
    setFormTitle(item.title);
    setFormLocation(item.location);
    setFormCost(String(item.cost || 0));
    setFormNote(item.note || "");
    setShowMilestoneForm(true);
  };

  const saveMilestone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    const costVal = Math.max(0, Number(formCost) || 0);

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
                    time: formTime || "08:00",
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
              time: formTime || "08:00",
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
            ctx.fillText(item.time || "08:00", 112, innerY);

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
        `Dự kiến chi phí: ~${costPerPerson.toLocaleString("vi-VN")}đ / người`,
        134,
        footerBoxY + 51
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
              Lưu tự động trên máy · Xem offline khi sóng yếu
            </p>
            <h1 className="text-xl sm:text-3xl font-black text-[#17382b] tracking-tight mt-1">
              Travel Plan & Xuất Ảnh Story 9:16
            </h1>
            <p className="text-xs sm:text-sm text-stone-600 mt-1">
              Tự sắp xếp lịch trình Mộc Châu, quản lý hành lý, chia tiền nhóm và xuất ảnh Story cực chất.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onBookLimousineWithDate(plan.departureDate || getVietnamToday())}
            className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#1b4332] hover:bg-emerald-800 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md transition-colors cursor-pointer shrink-0"
          >
            <Bus className="w-4 h-4 shrink-0" />
            <span>Đặt xe QT Limousine theo lịch này</span>
          </button>
        </div>

        {/* 3 Quick-Start Buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyTemplate("2n1d")}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1b4332] border border-emerald-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            Mẫu 2N1Đ chuẩn
          </button>
          <button
            type="button"
            onClick={() => applyTemplate("3n2d")}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1b4332] border border-emerald-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            Mẫu 3N2Đ đầy đủ
          </button>
          <button
            type="button"
            onClick={() => applyTemplate("blank")}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
          >
            + Tự tạo lịch trình mới (Trống)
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
                          placeholder="Ví dụ: Check-in Đồi chè Trái Tim"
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
                          Chi phí dự kiến / người (VNĐ)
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
                                {item.time}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5" />
                                {item.location}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-bold text-stone-800">
                                {item.cost > 0
                                  ? `${item.cost.toLocaleString("vi-VN")}đ/người`
                                  : "Miễn phí"}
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
                Chạm để thêm ngay vào Ngày {activeDayIndex + 1} cùng mẹo & giá dự kiến.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2">
              {QUICK_SPOTS.map((spot) => (
                <button
                  key={spot.title}
                  type="button"
                  onClick={() => quickDropSpot(spot)}
                  className="min-h-[48px] w-full text-left p-3 rounded-2xl border border-stone-200 bg-stone-50 hover:border-emerald-400 hover:bg-emerald-50 transition-colors flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="text-xs sm:text-sm font-extrabold text-stone-900 block truncate">
                      {spot.title}
                    </span>
                    <span className="text-[11px] text-stone-600 block truncate">
                      {spot.time} · {spot.cost > 0 ? `${(spot.cost / 1000).toFixed(0)}k/người` : "Miễn phí"}
                    </span>
                  </div>
                  <span className="w-8 h-8 rounded-xl bg-white border border-stone-200 text-emerald-800 flex items-center justify-center shrink-0">
                    <Plus className="w-4 h-4" />
                  </span>
                </button>
              ))}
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
              Tổng hợp từ chi phí từng mốc trong lịch trình + các khoản chi chung (phòng ở, thuê xe).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-2xl border border-stone-200 bg-stone-50">
              <span className="text-xs text-stone-600 block">
                Chi phí lịch trình / người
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

            <button
              type="button"
              onClick={() => onBookLimousineWithDate(plan.departureDate || getVietnamToday())}
              className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-[#1b4332] border border-emerald-200 font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Bus className="w-4 h-4" />
              <span>Đặt xe QT Limousine theo lịch này</span>
            </button>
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
