import React from "react";
import { Menu, RefreshCw, Bell, LogOut } from "lucide-react";
import { ALL_ADMIN_MODULES, ADMIN_NAV_GROUPS } from "./AdminNavStructure";

interface AdminTopBarProps {
  activeModuleId: string;
  onOpenMobileDrawer: () => void;
  pendingBookingsCount: number;
  pendingServiceOrdersCount: number;
  onRefresh?: () => void;
  onSelectModule?: (moduleId: string) => void;
  onSignOut?: () => Promise<void> | void;
}

export default function AdminTopBar({
  activeModuleId,
  onOpenMobileDrawer,
  pendingBookingsCount,
  pendingServiceOrdersCount,
  onRefresh,
  onSelectModule,
  onSignOut
}: AdminTopBarProps) {
  const currentModule = ALL_ADMIN_MODULES.find(m => m.id === activeModuleId) || ALL_ADMIN_MODULES[0];
  const currentGroup = ADMIN_NAV_GROUPS.find(g => g.id === currentModule.group);

  return (
    <header className="bg-white border-b border-stone-200 px-4 py-3 flex items-center justify-between sticky top-0 z-20 shadow-2xs text-left">
      {/* Left: Mobile hamburger + Breadcrumbs */}
      <div className="flex items-center space-x-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileDrawer}
          className="md:hidden p-2 text-stone-700 hover:text-emerald-800 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0"
          title="Mở menu quản trị" aria-label="Mở menu quản trị"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <div className="hidden sm:flex items-center space-x-1.5 text-[11px] text-stone-400 font-sans truncate">
            <span>Mộc Châu Travel 3.0</span>
            <span>/</span>
            <span className="text-stone-600 font-semibold truncate">{currentGroup?.title.replace(/^\d+\.\s*/, "")}</span>
            <span>/</span>
            <span className="text-emerald-800 font-bold truncate">{currentModule.name}</span>
          </div>
          <h2 className="text-sm sm:text-base font-black text-stone-900 tracking-tight truncate">
            {currentModule.name}
          </h2>
        </div>
      </div>

      {/* Right: Actions */}
      <div className="flex items-center space-x-2 shrink-0">
        {pendingBookingsCount > 0 && onSelectModule && (
          <button
            onClick={() => onSelectModule("limousine_bookings")}
            className="flex items-center space-x-1.5 px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            title="Đơn đặt xe mới cần gọi điện xác nhận"
          >
            <Bell className="w-3.5 h-3.5 text-amber-600 animate-bounce" />
            <span className="hidden sm:inline">Chờ xử lý:</span>
            <span className="font-mono">{pendingBookingsCount}</span>
          </button>
        )}

        {pendingServiceOrdersCount > 0 && onSelectModule && (
          <button type="button" onClick={() => onSelectModule("service_orders")}
            className="flex items-center space-x-1.5 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 border border-red-300 text-red-900 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            title="Yêu cầu taxi / thuê xe máy mới cần xử lý">
            <Bell className="w-3.5 h-3.5 text-red-600 animate-pulse" />
            <span className="hidden sm:inline">Đơn dịch vụ:</span>
            <span className="font-mono">{pendingServiceOrdersCount}</span>
          </button>
        )}

        {onRefresh && (
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 text-stone-600 hover:text-emerald-700 hover:bg-stone-100 rounded-xl transition-colors cursor-pointer"
            title="Làm mới dữ liệu từ máy chủ"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}

        {onSignOut && (
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="flex items-center gap-1 px-2.5 py-1.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            title="Đăng xuất phiên Quản trị"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Đăng xuất</span>
          </button>
        )}
      </div>
    </header>
  );
}
