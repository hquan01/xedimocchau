import React from "react";
import { createRoot } from "react-dom/client";
import { ExternalLink, MapPinned, ShieldCheck, Smartphone } from "lucide-react";
import TravelPlanStudio from "../../src/components/TravelPlanStudio";
import "./styles.css";

const MAIN_SITE = "https://xedimocchau.com";

function DemoApp() {
  return (
    <div className="demo-shell min-h-screen">
      <header className="demo-header sticky top-0 z-40">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <a href="/" className="flex min-w-0 items-center gap-2.5 no-underline">
            <span className="demo-logo"><MapPinned size={21} /></span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-black tracking-tight text-[#17382b] sm:text-base">TRAVEL PLAN MỘC CHÂU</span>
              <span className="block text-[10px] font-bold tracking-[.12em] text-emerald-800">BẢN DEMO ĐỘC LẬP</span>
            </span>
          </a>
          <div className="flex shrink-0 items-center gap-2">
            <a className="demo-map-link hidden sm:inline-flex" href={MAIN_SITE + "/ban-do-du-lich/"} target="_blank" rel="noreferrer">
              <MapPinned size={15} /> Bản đồ chính
            </a>
            <a className="demo-site-link" href={MAIN_SITE} target="_blank" rel="noreferrer">
              <span className="hidden sm:inline">Website chính</span><ExternalLink size={15} />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-2 pb-10 pt-3 sm:px-6 sm:pt-6">
        <section className="demo-intro mb-4 rounded-2xl p-3 sm:mb-5 sm:p-4">
          <div className="flex items-start gap-3">
            <span className="demo-intro-icon"><Smartphone size={19} /></span>
            <div className="min-w-0">
              <h1 className="text-sm font-black text-[#17382b] sm:text-base">Không gian thử nghiệm riêng</h1>
              <p className="mt-1 text-xs leading-relaxed text-stone-600 sm:text-sm">
                Bạn có thể thêm, sửa, xóa và thử các chức năng. Dữ liệu demo được lưu riêng trong trình duyệt này,
                không ghi vào dữ liệu đặt xe, hội viên hoặc quản trị của website chính.
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-[10px] font-bold text-emerald-800 sm:text-xs">
                <ShieldCheck size={13} /> Bản đồ lấy từ dữ liệu công khai hiện có của xedimocchau.com
              </p>
            </div>
          </div>
        </section>

        <TravelPlanStudio
          embedded
          mapPlacesEndpoint="/api/map/places"
          mapBaseUrl={MAIN_SITE}
        />

        <footer className="demo-footer mt-5 rounded-2xl px-4 py-4 text-center">
          <p className="text-xs font-bold text-[#17382b]">Travel Plan Mộc Châu · Bản Demo Độc Lập</p>
          <p className="mt-1 text-[10px] text-stone-500">Dữ liệu thử nghiệm lưu trên thiết bị đang sử dụng. Chưa đồng bộ giữa nhiều thiết bị.</p>
          <a href={MAIN_SITE} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-800">
            Trở về Xe Đi Mộc Châu <ExternalLink size={12} />
          </a>
        </footer>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <DemoApp />
  </React.StrictMode>
);
