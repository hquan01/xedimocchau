import React, { useState } from "react";
import { LimousineConfig, LocationPoint, MocChauZoneConfig } from "../../types";
import { Plus, Trash2, MapPin, ShieldCheck, QrCode, Save } from "lucide-react";
import { DEFAULT_MOC_CHAU_ZONES } from "../../lib/surcharge";
import { adminSaveMocChauZonesApi } from "../../lib/bookingApi";

type EditableMocChauZoneConfig = MocChauZoneConfig & { mocChauCenterRadiusKm?: number; nongTruongCenterRadiusKm?: number; };

interface LocationManagementProps {
  locations: LocationPoint[];
  onUpdateLocations: (updated: LocationPoint[]) => void;
  limousineConfig?: LimousineConfig;
  onUpdateLimousineConfig?: (updated: LimousineConfig) => void;
  onRefreshServerState?: () => Promise<void> | void;
}

export default function LocationManagement({
  locations,
  onUpdateLocations,
  limousineConfig,
  onUpdateLimousineConfig,
  onRefreshServerState,
}: LocationManagementProps) {
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<"pickup" | "dropoff">("pickup");
  const [newCity, setNewCity] = useState<"Hà Nội" | "Mộc Châu">("Hà Nội");
  const [newService, setNewService] = useState<"limousine" | "shared" | "both">("both");

  const [zones, setZones] = useState<EditableMocChauZoneConfig>(
    () => limousineConfig?.mocChauZones || DEFAULT_MOC_CHAU_ZONES
  );
  const [staticQrUrl, setStaticQrUrl] = useState<string>(
    () => limousineConfig?.staticQrUrl || "/assets/mb-bank-qr-static.png"
  );
  const [newWhitelistPlace, setNewWhitelistPlace] = useState("");
  const [savingZones, setSavingZones] = useState(false);
  const [zoneNotice, setZoneNotice] = useState("");

  const handleSaveZones = async () => {
    setSavingZones(true);
    setZoneNotice("");
    try {
      const res = await adminSaveMocChauZonesApi({
        mocChauZones: zones,
        staticQrUrl: staticQrUrl.trim() || "/assets/mb-bank-qr-static.png",
      });
      if (onUpdateLimousineConfig && limousineConfig) {
        onUpdateLimousineConfig({
          ...limousineConfig,
          mocChauZones: res.limousineConfig.mocChauZones,
          staticQrUrl: res.limousineConfig.staticQrUrl,
        });
      }
      await onRefreshServerState?.();
      setZoneNotice("Đã lưu cấu hình vùng miễn phí Mộc Châu, danh sách homestay miễn phí và QR tĩnh MB Bank.");
    } catch (err: any) {
      setZoneNotice("Lỗi lưu cấu hình: " + (err?.message || "Thử lại"));
    } finally {
      setSavingZones(false);
    }
  };

  const handleAdd = () => {
    try {
      if (!newName.trim()) {
        alert("Vui lòng nhập tên điểm!");
        return;
      }
      
      const next: LocationPoint = {
        id: `loc_${Date.now()}`,
        name: newName.trim(),
        type: newType,
        city: newCity,
        serviceType: newService
      };
      
      const currentLocations = Array.isArray(locations) ? locations : [];
      onUpdateLocations([...currentLocations, next]);
      setNewName("");
      alert("Đã thêm điểm mới thành công!");
    } catch (error) {
      console.error("Error adding location:", error);
      alert("Có lỗi xảy ra khi thêm điểm!");
    }
  };

  const handleDelete = (id: string) => {
    if (!id) return;
    const currentLocations = Array.isArray(locations) ? locations : [];
    onUpdateLocations(currentLocations.filter(l => l.id !== id));
    alert("Đã xóa điểm thành công!");
  };

  return (
    <div className="space-y-6 text-left">
      <h3 className="text-xl font-black text-[#1b4332]">Quản lý Điểm đón & trả khách · Vùng miễn phí Mộc Châu</h3>

      {/* Mộc Châu Free Zone & Whitelist + Static QR */}
      <div className="bg-stone-50 border border-stone-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <div>
              <h4 className="text-sm font-black text-[#1b4332]">
                Cấu hình 2 Thị trấn Trung tâm Mộc Châu (0đ) & Danh sách Homestay miễn phụ phí
              </h4>
              <p className="text-[11px] text-stone-500">
                Các điểm nằm trong bán kính trung tâm hoặc có tên trong whitelist được tự động tính phụ phí 0đ. Điểm ngoài vùng để Cần nhà xe xác nhận.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={savingZones}
            onClick={handleSaveZones}
            className="px-4 py-2 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-xl text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{savingZones ? "Đang lưu..." : "Lưu cấu hình Vùng & QR"}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="text-[10px] font-bold text-stone-600 uppercase block mb-1">
              Bán kính TT Mộc Châu (km)
            </label>
            <input
              type="number"
              step={0.5}
              min={1}
              value={zones.mocChauCenterRadiusKm ?? 4}
              onChange={(e) => setZones({ ...zones, mocChauCenterRadiusKm: Number(e.target.value) || 4 })}
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl font-mono font-bold"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-stone-600 uppercase block mb-1">
              Bán kính TT Nông Trường (km)
            </label>
            <input
              type="number"
              step={0.5}
              min={1}
              value={zones.nongTruongCenterRadiusKm ?? 4}
              onChange={(e) => setZones({ ...zones, nongTruongCenterRadiusKm: Number(e.target.value) || 4 })}
              className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl font-mono font-bold"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold text-stone-600 uppercase block mb-1">
              Đường dẫn ảnh QR tĩnh MB Bank (567866663456)
            </label>
            <div className="flex items-center gap-1.5">
              <QrCode className="w-4 h-4 text-emerald-700 shrink-0" />
              <input
                type="text"
                value={staticQrUrl}
                onChange={(e) => setStaticQrUrl(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-stone-300 rounded-xl font-mono text-xs"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[11px] font-bold text-stone-700 block">
            Danh sách Homestay / Khách sạn / Địa danh được Admin xác nhận miễn phí tại Mộc Châu:
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={newWhitelistPlace}
              onChange={(e) => setNewWhitelistPlace(e.target.value)}
              placeholder="VD: Mộc Châu Eco Garden, Đồi Chè Trái Tim..."
              className="flex-1 px-3 py-2 bg-white border border-stone-300 rounded-xl text-xs"
            />
            <button
              type="button"
              onClick={() => {
                if (!newWhitelistPlace.trim()) return;
                setZones((prev) => ({
                  ...prev,
                  freeHomestayWhitelist: Array.from(new Set([...(prev.freeHomestayWhitelist || []), newWhitelistPlace.trim()])),
                }));
                setNewWhitelistPlace("");
              }}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              + Thêm vào Whitelist
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {(zones.freeHomestayWhitelist || []).map((place) => (
              <span
                key={place}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-emerald-200 text-emerald-900 rounded-lg text-[11px] font-semibold"
              >
                {place}
                <button
                  type="button"
                  onClick={() =>
                    setZones((prev) => ({
                      ...prev,
                      freeHomestayWhitelist: prev.freeHomestayWhitelist.filter((p) => p !== place),
                    }))
                  }
                  className="text-red-500 hover:text-red-700 font-black cursor-pointer"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        </div>

        {zoneNotice && (
          <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-xl">
            {zoneNotice}
          </p>
        )}
      </div>
      
      <div className="bg-emerald-50 p-6 rounded-2xl border border-emerald-100 flex flex-wrap gap-4 items-end">
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Tên điểm mới</label>
          <input 
            type="text" 
            placeholder="VD: Cổng BigC Thăng Long" 
            className="w-64 p-2 border border-emerald-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            value={newName}
            onChange={e => setNewName(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Loại điểm</label>
          <select 
            className="w-32 p-2 border border-emerald-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            value={newType}
            onChange={e => setNewType(e.target.value as "pickup" | "dropoff")}
          >
            <option value="pickup">Điểm Đón</option>
            <option value="dropoff">Điểm Trả</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Thành phố</label>
          <select 
            className="w-32 p-2 border border-emerald-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            value={newCity}
            onChange={e => setNewCity(e.target.value as "Hà Nội" | "Mộc Châu")}
          >
            <option value="Hà Nội">Hà Nội</option>
            <option value="Mộc Châu">Mộc Châu</option>
          </select>
        </div>
        <div className="space-y-1">
          <label className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider">Dành cho xe</label>
          <select 
            className="w-36 p-2 border border-emerald-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            value={newService}
            onChange={e => setNewService(e.target.value as "limousine" | "shared" | "both")}
          >
            <option value="both">Tất cả (Cả 2)</option>
            <option value="limousine">Xe Limousine</option>
            <option value="shared">Xe Ghép</option>
          </select>
        </div>
        <button 
          onClick={handleAdd}
          className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 hover:bg-emerald-700 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" /> Thêm Điểm
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Hanoi Points */}
        <div className="space-y-4">
          <h4 className="font-bold text-sm text-stone-500 uppercase tracking-widest flex items-center gap-2">
            <span className="w-2 h-4 bg-blue-500 rounded-full" />
            Điểm Đón & Trả tại Hà Nội
          </h4>
          <div className="space-y-2">
            {(Array.isArray(locations) ? locations : []).filter(l => l.city === "Hà Nội" || !l.city).map(loc => (
              <div key={loc.id} className="bg-white p-3 rounded-xl border border-stone-200 flex justify-between items-center group">
                <div className="flex items-center gap-2">
                  <MapPin className={`w-4 h-4 ${loc.type === 'pickup' ? 'text-blue-500' : 'text-orange-500'}`} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-stone-800 tracking-tight">{loc.name}</span>
                      {loc.serviceType === "limousine" && <span className="text-[8px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-sm font-bold">LIMO</span>}
                      {loc.serviceType === "shared" && <span className="text-[8px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-sm font-bold">GHÉP</span>}
                      {(!loc.serviceType || loc.serviceType === "both") && <span className="text-[8px] bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded-sm font-bold">ALL</span>}
                    </div>
                    <span className={`block text-[10px] font-bold uppercase ${loc.type === 'pickup' ? 'text-blue-400' : 'text-orange-400'}`}>
                      {loc.type === 'pickup' ? 'Điểm Đón' : 'Điểm Trả'} {!loc.city && "(Chưa phân vùng)"}
                    </span>
                  </div>
                </div>
                <button 
                  onClick={() => handleDelete(loc.id)}
                  className="p-1.5 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Moc Chau Points */}
        <div className="space-y-4">
          <h4 className="font-bold text-sm text-stone-500 uppercase tracking-widest flex items-center gap-2">
            <span className="w-2 h-4 bg-emerald-500 rounded-full" />
            Điểm Đón & Trả tại Mộc Châu
          </h4>
          <div className="space-y-2">
            {(Array.isArray(locations) ? locations : []).filter(l => l.city === "Mộc Châu").map(loc => (
              <div key={loc.id} className="bg-white p-3 rounded-xl border border-stone-200 flex justify-between items-center group">
                <div className="flex items-center gap-2">
                  <MapPin className={`w-4 h-4 ${loc.type === 'pickup' ? 'text-blue-500' : 'text-orange-500'}`} />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-stone-800 tracking-tight">{loc.name}</span>
                      {loc.serviceType === "limousine" && <span className="text-[8px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded-sm font-bold">LIMO</span>}
                      {loc.serviceType === "shared" && <span className="text-[8px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded-sm font-bold">GHÉP</span>}
                      {(!loc.serviceType || loc.serviceType === "both") && <span className="text-[8px] bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded-sm font-bold">ALL</span>}
                    </div>
                    <span className={`block text-[10px] font-bold uppercase ${loc.type === 'pickup' ? 'text-blue-400' : 'text-orange-400'}`}>
                      {loc.type === 'pickup' ? 'Điểm Đón' : 'Điểm Trả'}
                    </span>
                  </div>
                </div>
                <button 
                  onClick={() => handleDelete(loc.id)}
                  className="p-1.5 text-stone-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
