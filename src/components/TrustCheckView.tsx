import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  MessageCircle,
  Phone,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

type EntityCategory =
  | "all"
  | "homestay"
  | "hotel_resort"
  | "sale_ctv"
  | "fanpage_bus";

type TrustStatus = "all" | "verified" | "caution" | "warning";

interface TrustRecord {
  id: string;
  name: string;
  category: Exclude<EntityCategory, "all">;
  status: Exclude<TrustStatus, "all">;
  fanpage?: string;
  phone?: string;
  bankAccount?: string;
  location?: string;
  summary: string;
  verificationNotes: string;
  updatedAt: string;
}

interface RadarSignal {
  id: string;
  label: string;
  weight: number;
  hint: string;
}

const REPORT_STORAGE_KEY = "mocchau_trust_check_reports_v1";

const SAMPLE_TRUST_RECORDS: TrustRecord[] = [
  {
    id: "tr_qt_limousine",
    name: "QT Limousine (Nhà xe chính chủ)",
    category: "fanpage_bus",
    status: "verified",
    fanpage: "tiktok.com/@limousinemocchau · xedimocchau.com",
    phone: "0971050324 · 0855368889",
    bankAccount: "Đối chiếu trực tiếp hotline 0971.050.324 khi chuyển cọc",
    location: "Hà Nội ⇌ Thị trấn Mộc Châu, Sơn La",
    summary:
      "Nhà xe Limousine VIP 10–12 chỗ & xe ghép 7 chỗ chính chủ tuyến Hà Nội – Mộc Châu.",
    verificationNotes:
      "Giá công bố minh bạch (280k–300k Limousine, 320k–350k Xe ghép). Xác nhận vé thủ công trực tiếp qua tổng đài chính thức.",
    updatedAt: "Đã xác thực",
  },
  {
    id: "tr_muong_thanh",
    name: "Mường Thanh Luxury Mộc Châu",
    category: "hotel_resort",
    status: "verified",
    fanpage: "Mường Thanh Luxury Mộc Châu Hotel",
    phone: "Kiểm tra số tổng đài công bố chính thức",
    location: "Đường Hoàng Quốc Việt, Nông trường Mộc Châu",
    summary:
      "Khách sạn tiêu chuẩn 5 sao trung tâm thị trấn Nông Trường Mộc Châu, thuận tiện xe Limousine đón trả tận sảnh.",
    verificationNotes:
      "Khi đặt phòng qua trung gian/CTV, cần đối chiếu mã xác nhận đặt phòng trực tiếp với lễ tân khách sạn.",
    updatedAt: "Đã xác thực",
  },
  {
    id: "tr_phoenix",
    name: "Phoenix Mộc Châu Resort",
    category: "hotel_resort",
    status: "verified",
    fanpage: "Phoenix Mộc Châu Resort · Rừng thông Bản Áng",
    phone: "Xác minh qua website/tổng đài khu nghỉ dưỡng",
    location: "Rừng thông Bản Áng, Đông Sang, Mộc Châu",
    summary:
      "Khu nghỉ dưỡng liền kề rừng thông Bản Áng với nhiều hạng phòng bungalow và sân vườn.",
    verificationNotes:
      "Cảnh giác fanpage giả mạo chạy quảng cáo combo giá siêu rẻ. Luôn kiểm tra dấu hiệu trang chính chủ trước khi chuyển khoản.",
    updatedAt: "Đã xác thực",
  },
  {
    id: "tr_doi_che_homestay",
    name: "The Đồi Chè Homestay",
    category: "homestay",
    status: "verified",
    fanpage: "The Đồi Chè Homestay Mộc Châu",
    location: "Khu vực Đồi chè, Thị trấn Nông trường Mộc Châu",
    summary:
      "Homestay phong cách nhà gỗ ấm cúng, gần các điểm check-in đồi chè và quán đặc sản.",
    verificationNotes:
      "Khuyến nghị gọi video call xem phòng thực tế và kiểm tra khớp chủ tài khoản trước khi đặt cọc.",
    updatedAt: "Đã xác thực",
  },
  {
    id: "tr_sample_caution_sale",
    name: "CTV Combo giá rẻ bất thường (Mẫu kiểm chứng)",
    category: "sale_ctv",
    status: "caution",
    phone: "Không công khai địa chỉ cố định",
    bankAccount: "STK cá nhân không trùng tên cơ sở lưu trú",
    summary:
      "Chào bán combo xe + khách sạn 5 sao Mộc Châu giá thấp hơn mặt bằng 40–50% vào cuối tuần.",
    verificationNotes:
      "Cần yêu cầu gửi mã booking từ khách sạn hoặc gọi trực tiếp lễ tân xác nhận trước khi chuyển tiền.",
    updatedAt: "Cần kiểm chứng",
  },
  {
    id: "tr_sample_warning_page",
    name: "Fanpage giả mạo đổi tên gần đây (Mẫu cảnh báo)",
    category: "fanpage_bus",
    status: "warning",
    fanpage: "Trang lập mới / đổi tên từ lĩnh vực khác",
    bankAccount: "Ép chuyển khoản 100% trong 15 phút giữ suất",
    summary:
      "Dấu hiệu nhận biết trang lừa đảo: bình luận bị ẩn/tắt, dùng ảnh cắt ghép, thúc giục chuyển 100% tiền qua STK cá nhân lạ.",
    verificationNotes:
      "TUYỆT ĐỐI dừng chuyển cọc nếu gặp các dấu hiệu trên. Gửi link fanpage hoặc STK cho Admin QT kiểm tra miễn phí.",
    updatedAt: "Cảnh báo rủi ro",
  },
];

const RADAR_SIGNALS: RadarSignal[] = [
  {
    id: "sig_price",
    label: "Giá phòng/combo rẻ hơn thị trường trên 35–40% dù là cuối tuần",
    weight: 22,
    hint: "Ví dụ: rao combo xe + resort cao cấp chỉ 399k–499k/người.",
  },
  {
    id: "sig_full_deposit",
    label: "Thúc giục chuyển khoản cọc 100% ngay lập tức kẻo mất suất",
    weight: 22,
    hint: "Đơn vị uy tín chỉ nhận cọc theo quy định rõ ràng, không ép chuyển 100% gấp.",
  },
  {
    id: "sig_bank_mismatch",
    label: "Tên chủ tài khoản ngân hàng không khớp tên Homestay / Nhà xe",
    weight: 20,
    hint: "Thường đổi liên tục nhiều STK cá nhân khác nhau qua mỗi lần chat.",
  },
  {
    id: "sig_page_history",
    label: "Fanpage mới tạo gần đây hoặc vừa đổi tên từ bán hàng khác",
    weight: 18,
    hint: "Kiểm tra mục 'Tính minh bạch của trang' trên Facebook trước khi cọc.",
  },
  {
    id: "sig_no_videocall",
    label: "Từ chối gọi video xem phòng thực tế hoặc không có địa chỉ Maps rõ",
    weight: 10,
    hint: "Homestay thật tại Mộc Châu luôn sẵn sàng quay video khuôn viên/phòng.",
  },
  {
    id: "sig_locked_comments",
    label: "Bài đăng khóa bình luận hoặc nhiều icon phẫn nộ bị ẩn",
    weight: 8,
    hint: "Trang giả mạo thường ẩn phản hồi tố cáo của người từng bị lừa.",
  },
];

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function categoryLabel(cat: TrustRecord["category"]): string {
  switch (cat) {
    case "homestay":
      return "Homestay";
    case "hotel_resort":
      return "Khách sạn & Resort";
    case "sale_ctv":
      return "Sale & CTV";
    case "fanpage_bus":
      return "Fanpage & Nhà xe";
  }
}

export default function TrustCheckView() {
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<EntityCategory>("all");
  const [statusFilter, setStatusFilter] = useState<TrustStatus>("all");

  const [userReports, setUserReports] = useState<TrustRecord[]>(() => {
    try {
      const raw = localStorage.getItem(REPORT_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as TrustRecord[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(REPORT_STORAGE_KEY, JSON.stringify(userReports));
    } catch {
      // Ignore storage quota issues
    }
  }, [userReports]);

  const allRecords = useMemo(
    () => [...userReports, ...SAMPLE_TRUST_RECORDS],
    [userReports]
  );

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allRecords.filter((rec) => {
      if (categoryFilter !== "all" && rec.category !== categoryFilter) {
        return false;
      }
      if (statusFilter !== "all" && rec.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return [
        rec.name,
        rec.fanpage || "",
        rec.phone || "",
        rec.bankAccount || "",
        rec.location || "",
        rec.summary,
      ]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [allRecords, searchQuery, categoryFilter, statusFilter]);

  // Scam Radar 30s self-scoring
  const [selectedSignals, setSelectedSignals] = useState<string[]>([]);
  const [radarSubjectName, setRadarSubjectName] = useState(
    "Page / Homestay đang kiểm tra"
  );

  const riskScore = useMemo(
    () =>
      Math.min(
        100,
        RADAR_SIGNALS.filter((s) => selectedSignals.includes(s.id)).reduce(
          (sum, s) => sum + s.weight,
          0
        )
      ),
    [selectedSignals]
  );

  const radarVerdict = useMemo(() => {
    if (riskScore >= 60) {
      return {
        level: "warning" as const,
        title: "Cảnh báo rủi ro cao — Dừng chuyển cọc ngay",
        colorText: "text-red-700",
        colorBg: "bg-red-50 border-red-200",
        advice:
          "Có nhiều dấu hiệu giả mạo. Không chuyển tiền đặt cọc và gửi thông tin cho Admin QT kiểm tra đối chiếu.",
      };
    }
    if (riskScore >= 30) {
      return {
        level: "caution" as const,
        title: "Cần kiểm chứng kỹ trước khi đặt cọc",
        colorText: "text-amber-800",
        colorBg: "bg-amber-50 border-amber-200",
        advice:
          "Yêu cầu gọi video call xem phòng thực tế, đối chiếu số điện thoại & tên chủ STK chính thức.",
      };
    }
    return {
      level: "verified" as const,
      title: "Mức rủi ro thấp · Vẫn nên lưu biên lai chuyển khoản",
      colorText: "text-emerald-800",
      colorBg: "bg-emerald-50 border-emerald-200",
      advice:
        "Chưa thấy dấu hiệu rủi ro lớn. Hãy giữ ảnh chụp giao dịch và xác nhận lại thông tin đặt phòng/vé xe.",
    };
  }, [riskScore]);

  // Report / Verification Form
  const [reportName, setReportName] = useState("");
  const [reportCategory, setReportCategory] =
    useState<Exclude<EntityCategory, "all">>("homestay");
  const [reportContact, setReportContact] = useState("");
  const [reportBank, setReportBank] = useState("");
  const [reportNote, setReportNote] = useState("");
  const [reportType, setReportType] = useState<"caution" | "warning">("caution");
  const [reportSubmittedMsg, setReportSubmittedMsg] = useState("");

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportName.trim()) return;
    const newEntry: TrustRecord = {
      id: `user_rep_${Date.now()}`,
      name: reportName.trim(),
      category: reportCategory,
      status: reportType,
      fanpage: reportContact.trim() || undefined,
      phone: reportContact.trim() || undefined,
      bankAccount: reportBank.trim() || undefined,
      summary:
        reportNote.trim() ||
        "Hồ sơ do người dùng gửi chờ đối chiếu thông tin thực tế tại Mộc Châu.",
      verificationNotes:
        "Đã lưu ghi nhận trên thiết bị. Nhấn nút Zalo bên dưới để Admin QT hỗ trợ đối chiếu nhanh.",
      updatedAt: "Vừa gửi",
    };
    setUserReports((prev) => [newEntry, ...prev]);
    setReportName("");
    setReportContact("");
    setReportBank("");
    setReportNote("");
    setReportSubmittedMsg(
      "Đã lưu thông tin kiểm chứng! Bạn có thể nhắn Zalo Admin QT để xác minh trực tiếp trong vài phút."
    );
    window.setTimeout(() => setReportSubmittedMsg(""), 5000);
  };

  // Export PNG 1080x1350 card
  const [selectedRecordForCard, setSelectedRecordForCard] =
    useState<TrustRecord | null>(null);
  const cardCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = cardCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1350;

    const targetStatus = selectedRecordForCard
      ? selectedRecordForCard.status
      : radarVerdict.level;
    const targetName = selectedRecordForCard
      ? selectedRecordForCard.name
      : radarSubjectName || "Kết quả tự chấm điểm Scam Radar";
    const targetSummary = selectedRecordForCard
      ? selectedRecordForCard.summary
      : radarVerdict.advice;
    const targetSub = selectedRecordForCard
      ? `${categoryLabel(selectedRecordForCard.category)} · ${selectedRecordForCard.updatedAt}`
      : `Điểm rủi ro Scam Radar: ${riskScore}/100`;

    const theme =
      targetStatus === "verified"
        ? {
            bg1: "#102e22",
            bg2: "#1b4d38",
            badgeBg: "#d1fae5",
            badgeText: "#065f46",
            badgeLabel: "UY TÍN · ĐÃ XÁC THỰC",
          }
        : targetStatus === "caution"
        ? {
            bg1: "#45230a",
            bg2: "#92400e",
            badgeBg: "#fef3c7",
            badgeText: "#92400e",
            badgeLabel: "CẦN KIỂM CHỨNG KỸ",
          }
        : {
            bg1: "#450a0a",
            bg2: "#991b1b",
            badgeBg: "#fee2e2",
            badgeText: "#991b1b",
            badgeLabel: "CẢNH BÁO RỦI RO CAO",
          };

    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, theme.bg1);
    grad.addColorStop(1, theme.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "800 28px Inter, system-ui, sans-serif";
    ctx.fillText("THẺ KẾT QUẢ CHECK UY TÍN MỘC CHÂU", 76, 110);

    // Card surface
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.roundRect(68, 168, W - 136, 980, 40);
    ctx.fill();

    // Status pill inside generated PNG
    ctx.fillStyle = theme.badgeBg;
    ctx.beginPath();
    ctx.roundRect(114, 224, 430, 60, 18);
    ctx.fill();
    ctx.fillStyle = theme.badgeText;
    ctx.font = "900 25px Inter, system-ui, sans-serif";
    ctx.fillText(theme.badgeLabel, 142, 263);

    // Entity name
    ctx.fillStyle = "#17382b";
    ctx.font = "900 50px Inter, system-ui, sans-serif";
    const nameLines = wrapText(ctx, targetName, 840).slice(0, 2);
    let y = 368;
    for (const ln of nameLines) {
      ctx.fillText(ln, 114, y);
      y += 64;
    }

    ctx.fillStyle = "#4b5563";
    ctx.font = "700 28px Inter, system-ui, sans-serif";
    ctx.fillText(targetSub, 114, y + 14);

    // Divider
    ctx.fillStyle = "#e5e7eb";
    ctx.fillRect(114, y + 54, W - 228, 3);

    // Summary & Advice
    ctx.fillStyle = "#1f2937";
    ctx.font = "600 31px Inter, system-ui, sans-serif";
    const sumLines = wrapText(ctx, targetSummary, 840).slice(0, 5);
    let sy = y + 120;
    for (const ln of sumLines) {
      ctx.fillText(ln, 114, sy);
      sy += 46;
    }

    // Checklist reminder block
    ctx.fillStyle = "#f4f7f5";
    ctx.beginPath();
    ctx.roundRect(114, 880, W - 228, 210, 24);
    ctx.fill();
    ctx.fillStyle = "#1b4332";
    ctx.font = "800 26px Inter, system-ui, sans-serif";
    ctx.fillText("NGUYÊN TẮC AN TOÀN KHI ĐẶT CỌC", 148, 938);
    ctx.fillStyle = "#374151";
    ctx.font = "600 24px Inter, system-ui, sans-serif";
    ctx.fillText("• Gọi video call xem phòng thực tế & check Google Maps", 148, 988);
    ctx.fillText("• Đối chiếu STK trùng tên chủ đơn vị trước khi chuyển khoản", 148, 1028);
    ctx.fillText("• Nhắn Zalo 0971.050.324 nếu cần QT Limousine xác minh hộ", 148, 1068);

    // Footer Branding
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.font = "900 38px Inter, system-ui, sans-serif";
    ctx.fillText("QT limousine • xedimocchau.com", W / 2, 1235);
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "600 26px Inter, system-ui, sans-serif";
    ctx.fillText("Hotline xác minh hỗ trợ du khách: 0971.050.324", W / 2, 1284);
    ctx.textAlign = "left";
  }, [selectedRecordForCard, radarVerdict, radarSubjectName, riskScore]);

  const handleDownloadTrustCard = () => {
    const canvas = cardCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    link.download = "check-uy-tin-moc-chau-qt-limousine.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  return (
    <section
      id="trust_check_view"
      className="max-w-6xl mx-auto px-3 sm:px-6 py-6 sm:py-8 pb-24 space-y-6 text-left"
    >
      {/* Hero Intro */}
      <div className="bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
            Bảo vệ du khách trước khi chuyển khoản cọc
          </p>
          <h1 className="text-xl sm:text-3xl font-black text-[#17382b] tracking-tight">
            Check Uy Tín · Page · Homestay · Sale
          </h1>
          <p className="text-xs sm:text-sm text-stone-600 max-w-2xl">
            Tra cứu nhanh thông tin Fanpage, Homestay, Khách sạn, Sale/CTV, Số điện thoại hoặc Số tài khoản và tự chấm điểm rủi ro trong 30 giây.
          </p>
        </div>

        <a
          href="https://zalo.me/0971050324"
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[48px] px-5 py-3 rounded-2xl bg-[#1b4332] hover:bg-emerald-800 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-md transition-colors shrink-0"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>Nhờ Admin QT kiểm tra hộ</span>
        </a>
      </div>

      {/* Search & Filter Directory */}
      <div className="bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên Fanpage, Homestay, SĐT, hoặc STK..."
              className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-2xl border border-stone-200 bg-stone-50 text-sm font-medium text-stone-900 focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as EntityCategory)
              }
              aria-label="Lọc theo nhóm dịch vụ"
              className="w-full min-h-[46px] px-3 py-2.5 rounded-2xl border border-stone-200 bg-stone-50 text-xs sm:text-sm font-bold text-stone-900 cursor-pointer"
            >
              <option value="all">Tất cả nhóm</option>
              <option value="homestay">Homestay</option>
              <option value="hotel_resort">Khách sạn & Resort</option>
              <option value="sale_ctv">Sale & CTV</option>
              <option value="fanpage_bus">Fanpage & Nhà xe</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as TrustStatus)}
              aria-label="Lọc theo trạng thái uy tín"
              className="w-full min-h-[46px] px-3 py-2.5 rounded-2xl border border-stone-200 bg-stone-50 text-xs sm:text-sm font-bold text-stone-900 cursor-pointer"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="verified">Uy tín - Đã xác thực</option>
              <option value="caution">Cần kiểm chứng</option>
              <option value="warning">Cảnh báo rủi ro</option>
            </select>
          </div>
        </div>

        {/* Records Grid */}
        {filteredRecords.length === 0 ? (
          <div className="py-10 px-4 rounded-2xl border border-dashed border-stone-200 bg-stone-50 text-center space-y-2">
            <p className="text-sm font-bold text-stone-800">
              Chưa có dữ liệu trùng khớp trong danh mục công khai
            </p>
            <p className="text-xs text-stone-600 max-w-md mx-auto">
              Hãy dùng công cụ "Scam Radar 30 giây" ngay bên dưới hoặc gửi thông tin để Admin QT xác minh giúp bạn trước khi chuyển cọc.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredRecords.map((rec) => {
              const isVerified = rec.status === "verified";
              const isCaution = rec.status === "caution";
              return (
                <article
                  key={rec.id}
                  className="p-4 sm:p-5 rounded-2xl border border-stone-200 bg-stone-50 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
                      <span>{categoryLabel(rec.category)}</span>
                      <span
                        className={`inline-flex items-center gap-1 font-extrabold ${
                          isVerified
                            ? "text-emerald-800"
                            : isCaution
                            ? "text-amber-800"
                            : "text-red-700"
                        }`}
                      >
                        {isVerified ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : isCaution ? (
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                        ) : (
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                        )}
                        {rec.updatedAt}
                      </span>
                    </div>

                    <h3 className="text-base font-extrabold text-[#17382b]">
                      {rec.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
                      {rec.summary}
                    </p>

                    <div className="text-xs text-stone-600 space-y-1 pt-1">
                      {rec.fanpage && (
                        <p>
                          <strong>Kênh / Fanpage:</strong> {rec.fanpage}
                        </p>
                      )}
                      {rec.phone && (
                        <p>
                          <strong>Điện thoại:</strong> {rec.phone}
                        </p>
                      )}
                      {rec.bankAccount && (
                        <p>
                          <strong>Lưu ý STK:</strong> {rec.bankAccount}
                        </p>
                      )}
                    </div>

                    <div
                      className={`p-3 rounded-xl border text-xs leading-relaxed ${
                        isVerified
                          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                          : isCaution
                          ? "bg-amber-50 border-amber-200 text-amber-900"
                          : "bg-red-50 border-red-200 text-red-900"
                      }`}
                    >
                      {rec.verificationNotes}
                    </div>
                  </div>

                  <div className="pt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRecordForCard(rec);
                        document
                          .getElementById("trust_card_export")
                          ?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-stone-200 hover:border-emerald-500 text-xs font-bold text-[#17382b] cursor-pointer"
                    >
                      Tạo thẻ PNG chia sẻ
                    </button>
                    <a
                      href="https://zalo.me/0971050324"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 inline-flex items-center gap-1"
                    >
                      Hỏi Admin <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Scam Radar 30s + Card Export */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Scam Radar */}
        <div className="lg:col-span-7 bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#17382b]">
                Scam Radar — Tự chấm điểm rủi ro 30 giây
              </h2>
              <p className="text-xs text-stone-600 mt-0.5">
                Tick các dấu hiệu bạn đang gặp với Fanpage / Sale / Homestay định chuyển cọc.
              </p>
            </div>
            <span className="font-mono font-black text-xl text-[#17382b] tabular-nums">
              {riskScore}/100
            </span>
          </div>

          <div>
            <label className="text-xs font-bold text-stone-700 block mb-1">
              Tên Page / Homestay / Sale bạn đang kiểm tra (hiện trên thẻ PNG)
            </label>
            <input
              type="text"
              value={radarSubjectName}
              onChange={(e) => {
                setSelectedRecordForCard(null);
                setRadarSubjectName(e.target.value);
              }}
              placeholder="Ví dụ: Homestay XYZ hoặc Combo 2N1Đ..."
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm font-semibold text-stone-900"
            />
          </div>

          <div className="space-y-2">
            {RADAR_SIGNALS.map((sig) => {
              const checked = selectedSignals.includes(sig.id);
              return (
                <button
                  key={sig.id}
                  type="button"
                  onClick={() => {
                    setSelectedRecordForCard(null);
                    setSelectedSignals((prev) =>
                      prev.includes(sig.id)
                        ? prev.filter((x) => x !== sig.id)
                        : [...prev, sig.id]
                    );
                  }}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-colors flex items-start gap-3 cursor-pointer ${
                    checked
                      ? "bg-amber-50 border-amber-300"
                      : "bg-stone-50 border-stone-200 hover:bg-stone-100"
                  }`}
                >
                  <span
                    className={`mt-0.5 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 ${
                      checked
                        ? "bg-[#1b4332] border-[#1b4332] text-white"
                        : "bg-white border-stone-300 text-transparent"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <div>
                    <span className="text-xs sm:text-sm font-bold text-stone-900 block">
                      {sig.label}
                    </span>
                    <span className="text-[11px] text-stone-600 block mt-0.5">
                      {sig.hint}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className={`p-4 rounded-2xl border space-y-1.5 ${radarVerdict.colorBg}`}>
            <div className={`flex items-center gap-2 font-black text-sm ${radarVerdict.colorText}`}>
              {radarVerdict.level === "verified" ? (
                <ShieldCheck className="w-5 h-5 shrink-0" />
              ) : radarVerdict.level === "caution" ? (
                <AlertTriangle className="w-5 h-5 shrink-0" />
              ) : (
                <ShieldAlert className="w-5 h-5 shrink-0" />
              )}
              <span>{radarVerdict.title}</span>
            </div>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed">
              {radarVerdict.advice}
            </p>
          </div>
        </div>

        {/* Shareable Card Export (1080x1350) */}
        <div
          id="trust_card_export"
          className="lg:col-span-5 bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4 flex flex-col items-center"
        >
          <div className="w-full flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-[#17382b]">
                Thẻ Kết Quả Check Uy Tín
              </h3>
              <p className="text-xs text-stone-600">
                {selectedRecordForCard
                  ? `Đang hiển thị: ${selectedRecordForCard.name}`
                  : "Đang hiển thị kết quả Scam Radar của bạn"}
              </p>
            </div>
            {selectedRecordForCard && (
              <button
                type="button"
                onClick={() => setSelectedRecordForCard(null)}
                className="text-xs font-bold text-emerald-800 underline cursor-pointer"
              >
                Dùng Scam Radar
              </button>
            )}
          </div>

          <canvas
            ref={cardCanvasRef}
            width={1080}
            height={1350}
            className="w-full max-w-[300px] aspect-[4/5] rounded-2xl shadow-lg border border-stone-200"
          />

          <button
            type="button"
            onClick={handleDownloadTrustCard}
            className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#1b4332] hover:bg-emerald-800 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Tải thẻ Check Uy Tín (PNG)</span>
          </button>
        </div>
      </div>

      {/* Report / Verify Form */}
      <div className="bg-white border border-stone-200 rounded-3xl p-4 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#17382b]">
              Gửi yêu cầu kiểm chứng hoặc báo cáo nghi vấn
            </h2>
            <p className="text-xs text-stone-600 mt-0.5">
              Lưu ghi chú kiểm tra trên máy bạn hoặc gửi thẳng qua Zalo Admin QT để đối chiếu thực tế tại Mộc Châu.
            </p>
          </div>
          <a
            href="tel:0971050324"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5 shrink-0"
          >
            <Phone className="w-3.5 h-3.5" />
            <span>Hotline: 0971.050.324</span>
          </a>
        </div>

        <form onSubmit={handleSubmitReport} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-bold text-stone-700 block mb-1">
              Tên Fanpage / Homestay / Sale *
            </label>
            <input
              type="text"
              required
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              placeholder="Nhập tên trang hoặc tên người giao dịch"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm text-stone-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1">
                Phân loại
              </label>
              <select
                value={reportCategory}
                onChange={(e) =>
                  setReportCategory(
                    e.target.value as Exclude<EntityCategory, "all">
                  )
                }
                className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-900"
              >
                <option value="homestay">Homestay</option>
                <option value="hotel_resort">Khách sạn / Resort</option>
                <option value="sale_ctv">Sale & CTV</option>
                <option value="fanpage_bus">Fanpage & Nhà xe</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1">
                Mục đích
              </label>
              <select
                value={reportType}
                onChange={(e) =>
                  setReportType(e.target.value as "caution" | "warning")
                }
                className="w-full min-h-[44px] px-2.5 py-2 rounded-xl border border-stone-200 bg-stone-50 text-xs font-bold text-stone-900"
              >
                <option value="caution">Cần kiểm chứng</option>
                <option value="warning">Cảnh báo nghi lừa đảo</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-stone-700 block mb-1">
              Link Fanpage / Số điện thoại
            </label>
            <input
              type="text"
              value={reportContact}
              onChange={(e) => setReportContact(e.target.value)}
              placeholder="facebook.com/... hoặc 09xxxxxxxx"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm text-stone-900"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-stone-700 block mb-1">
              Số tài khoản nhận cọc (nếu có)
            </label>
            <input
              type="text"
              value={reportBank}
              onChange={(e) => setReportBank(e.target.value)}
              placeholder="Ngân hàng + Số tài khoản + Tên chủ TK"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm text-stone-900"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="text-xs font-bold text-stone-700 block mb-1">
              Chi tiết vấn đề cần xác minh
            </label>
            <textarea
              rows={2}
              value={reportNote}
              onChange={(e) => setReportNote(e.target.value)}
              placeholder="Mô tả báo giá, yêu cầu đặt cọc hoặc dấu hiệu bất thường..."
              className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-stone-50 text-sm text-stone-900"
            />
          </div>

          <div className="sm:col-span-2 flex flex-wrap gap-2.5">
            <button
              type="submit"
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1b4332] hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Lưu hồ sơ kiểm chứng</span>
            </button>

            <a
              href="https://zalo.me/0971050324"
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[46px] px-5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#1b4332] border border-emerald-200 text-xs sm:text-sm font-bold inline-flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Gửi ảnh chụp màn hình qua Zalo Admin</span>
            </a>
          </div>
        </form>

        {reportSubmittedMsg && (
          <p
            role="status"
            className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800"
          >
            {reportSubmittedMsg}
          </p>
        )}
      </div>
    </section>
  );
}
