import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin, Plane, Navigation, CheckCircle2, AlertTriangle, Loader2, LocateFixed } from "lucide-react";
import type { MocChauZoneConfig } from "../types";
import {
  DEFAULT_MOC_CHAU_ZONES,
  HANOI_FIXED_HUB,
  NOI_BAI_AIRPORT,
  type EndpointMode,
  type EndpointSelection,
  type EndpointSurchargeResult,
} from "../lib/surcharge";
import { calculateEndpointSurchargeApi } from "../lib/bookingApi";

interface LocationPinPickerProps {
  label: string;
  city: "Hà Nội" | "Mộc Châu";
  seatCount: number;
  value: EndpointSelection;
  surchargeResult?: EndpointSurchargeResult;
  mocChauZones?: MocChauZoneConfig;
  onChange: (next: EndpointSelection, surcharge: EndpointSurchargeResult) => void;
}

const MOC_CHAU_CENTER = { lat: 20.8439, lng: 104.6423 };

export const LocationPinPicker: React.FC<LocationPinPickerProps> = ({
  label,
  city,
  seatCount,
  value,
  surchargeResult,
  mocChauZones = DEFAULT_MOC_CHAU_ZONES,
  onChange,
}) => {
  const [showMap, setShowMap] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [addressDraft, setAddressDraft] = useState(value.address || "");
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const homestays = mocChauZones.freeHomestayWhitelist?.length
    ? mocChauZones.freeHomestayWhitelist
    : DEFAULT_MOC_CHAU_ZONES.freeHomestayWhitelist;

  useEffect(() => {
    setAddressDraft(value.address || "");
  }, [value.address]);

  const evaluateAndEmit = async (nextSelection: EndpointSelection) => {
    setCalculating(true);
    try {
      const res = await calculateEndpointSurchargeApi(nextSelection, seatCount);
      const updatedSelection: EndpointSelection = {
        ...nextSelection,
        lat: res.resolvedCoords?.lat ?? nextSelection.lat,
        lng: res.resolvedCoords?.lng ?? nextSelection.lng,
      };
      onChange(updatedSelection, res);
    } catch {
      onChange(nextSelection, {
        surcharge: 0,
        needsManualSurchargeCheck: true,
        reason: "Chưa kết nối được máy chủ đo khoảng cách — Admin sẽ kiểm tra phụ phí.",
        distanceSource: "none",
      });
    } finally {
      setCalculating(false);
    }
  };

  // Re-evaluate when seatCount changes so Hanoi door / Noi Bai tier updates automatically
  useEffect(() => {
    if (!value.address) return;
    const timer = setTimeout(() => {
      void evaluateAndEmit(value);
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seatCount]);

  // Initialize Leaflet interactive map when toggled open
  useEffect(() => {
    if (!showMap || !mapContainerRef.current) return;

    const initialCenter: [number, number] =
      typeof value.lat === "number" && typeof value.lng === "number"
        ? [value.lat, value.lng]
        : city === "Hà Nội"
          ? [HANOI_FIXED_HUB.lat, HANOI_FIXED_HUB.lng]
          : [MOC_CHAU_CENTER.lat, MOC_CHAU_CENTER.lng];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: city === "Hà Nội" ? 12 : 13,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: "qt-leaflet-pin",
      html: `<div style="width:26px;height:26px;border-radius:9999px;background:#059669;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.35);"></div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13],
    });

    // Show fixed Hanoi hub reference marker when in Hanoi
    if (city === "Hà Nội") {
      const hubIcon = L.divIcon({
        className: "qt-leaflet-hub",
        html: `<div style="padding:2px 6px;border-radius:6px;background:#1c1917;color:#fff;font-size:10px;font-weight:700;white-space:nowrap;border:1px solid #fff;">Ngõ 90 Nguyễn Tuân</div>`,
        iconSize: [120, 22],
        iconAnchor: [60, 11],
      });
      L.marker([HANOI_FIXED_HUB.lat, HANOI_FIXED_HUB.lng], { icon: hubIcon }).addTo(map);
    }

    const marker = L.marker(initialCenter, { icon: pinIcon, draggable: true }).addTo(map);
    markerRef.current = marker;
    mapInstanceRef.current = map;

    const applyCoordinates = (lat: number, lng: number) => {
      const mode: EndpointMode = city === "Hà Nội" ? "hanoi_door" : "moc_chau_pin";
      const nextAddr =
        addressDraft.trim() ||
        `Ghim bản đồ (${lat.toFixed(5)}, ${lng.toFixed(5)}) - ${city}`;
      setAddressDraft(nextAddr);
      void evaluateAndEmit({
        city,
        mode,
        address: nextAddr,
        lat,
        lng,
      });
    };

    map.on("click", (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      applyCoordinates(e.latlng.lat, e.latlng.lng);
    });

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      applyCoordinates(pos.lat, pos.lng);
    });

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showMap, city]);

  const selectMode = (mode: EndpointMode, defaultAddress: string, lat?: number, lng?: number, homestayName?: string) => {
    setAddressDraft(defaultAddress);
    if (mode === "hanoi_fixed" || mode === "noibai" || mode === "moc_chau_center") {
      setShowMap(false);
    }
    void evaluateAndEmit({
      city,
      mode,
      address: defaultAddress,
      lat,
      lng,
      homestayName,
    });
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setShowMap(true);
        const mode: EndpointMode = city === "Hà Nội" ? "hanoi_door" : "moc_chau_pin";
        const addr = addressDraft.trim() || `Vị trí hiện tại (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
        setAddressDraft(addr);
        if (markerRef.current && mapInstanceRef.current) {
          markerRef.current.setLatLng([lat, lng]);
          mapInstanceRef.current.setView([lat, lng], 14);
        }
        void evaluateAndEmit({ city, mode, address: addr, lat, lng });
      },
      () => {
        // User denied GPS — keep map pin option open
        setShowMap(true);
      },
      { enableHighAccuracy: true, timeout: 6000 }
    );
  };

  return (
    <div className="rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50/70 dark:bg-stone-900/60 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wide text-stone-600 dark:text-stone-300 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-emerald-600" />
          {label} ({city})
        </span>
        {calculating && (
          <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
            <Loader2 className="w-3 h-3 animate-spin" /> Đang tính cự ly...
          </span>
        )}
      </div>

      {city === "Hà Nội" ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() => selectMode("hanoi_fixed", HANOI_FIXED_HUB.name, HANOI_FIXED_HUB.lat, HANOI_FIXED_HUB.lng)}
            className={`min-h-[44px] px-2.5 py-2 rounded-lg text-left text-xs font-semibold border transition-all ${
              value.mode === "hanoi_fixed"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:border-emerald-400"
            }`}
          >
            <div>Ngõ 90 Nguyễn Tuân</div>
            <div className={`text-[10px] ${value.mode === "hanoi_fixed" ? "text-emerald-100" : "text-emerald-600"}`}>
              Điểm cố định · 0đ
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectMode("noibai", NOI_BAI_AIRPORT.name, NOI_BAI_AIRPORT.lat, NOI_BAI_AIRPORT.lng)}
            className={`min-h-[44px] px-2.5 py-2 rounded-lg text-left text-xs font-semibold border transition-all ${
              value.mode === "noibai"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:border-emerald-400"
            }`}
          >
            <div className="flex items-center gap-1">
              <Plane className="w-3 h-3" /> Sân bay Nội Bài
            </div>
            <div className={`text-[10px] ${value.mode === "noibai" ? "text-emerald-100" : "text-amber-600"}`}>
              Phụ phí cố định theo số ghế
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowMap(true);
              onChange(
                { ...value, city: "Hà Nội", mode: "hanoi_door" },
                surchargeResult || {
                  surcharge: 0,
                  needsManualSurchargeCheck: true,
                  reason: "Nhập địa chỉ cụ thể hoặc ghim bản đồ để tính khoảng cách từ Ngõ 90 Nguyễn Tuân.",
                }
              );
            }}
            className={`min-h-[44px] px-2.5 py-2 rounded-lg text-left text-xs font-semibold border transition-all ${
              value.mode === "hanoi_door"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:border-emerald-400"
            }`}
          >
            <div>Đón / trả tận nơi</div>
            <div className={`text-[10px] ${value.mode === "hanoi_door" ? "text-emerald-100" : "text-stone-500"}`}>
              Tính km từ Ngõ 90 Nguyễn Tuân
            </div>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={() =>
              selectMode(
                "moc_chau_center",
                "Trung tâm Thị trấn Mộc Châu / Thị trấn Nông Trường",
                MOC_CHAU_CENTER.lat,
                MOC_CHAU_CENTER.lng
              )
            }
            className={`min-h-[44px] px-2.5 py-2 rounded-lg text-left text-xs font-semibold border transition-all ${
              value.mode === "moc_chau_center"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:border-emerald-400"
            }`}
          >
            <div>Trung tâm 2 thị trấn</div>
            <div className={`text-[10px] ${value.mode === "moc_chau_center" ? "text-emerald-100" : "text-emerald-600"}`}>
              Đón/trả tận nơi · 0đ
            </div>
          </button>

          <button
            type="button"
            onClick={() => selectMode("moc_chau_homestay", homestays[0] || "Nhà Ta Homestay", undefined, undefined, homestays[0])}
            className={`min-h-[44px] px-2.5 py-2 rounded-lg text-left text-xs font-semibold border transition-all ${
              value.mode === "moc_chau_homestay"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:border-emerald-400"
            }`}
          >
            <div>Khách sạn / Homestay</div>
            <div className={`text-[10px] ${value.mode === "moc_chau_homestay" ? "text-emerald-100" : "text-emerald-600"}`}>
              Chọn điểm thuộc vùng miễn phí
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setShowMap(true);
              onChange(
                { ...value, city: "Mộc Châu", mode: "moc_chau_pin" },
                surchargeResult || {
                  surcharge: 0,
                  needsManualSurchargeCheck: true,
                  reason: "Ghim vị trí hoặc nhập tên điểm ngoài trung tâm để Admin kiểm tra.",
                }
              );
            }}
            className={`min-h-[44px] px-2.5 py-2 rounded-lg text-left text-xs font-semibold border transition-all ${
              value.mode === "moc_chau_pin"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                : "bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 border-stone-200 dark:border-stone-700 hover:border-emerald-400"
            }`}
          >
            <div>Điểm khác / Ghim bản đồ</div>
            <div className={`text-[10px] ${value.mode === "moc_chau_pin" ? "text-emerald-100" : "text-stone-500"}`}>
              Ngoài vùng kiểm tra lại
            </div>
          </button>
        </div>
      )}

      {/* Homestay quick selector */}
      {city === "Mộc Châu" && value.mode === "moc_chau_homestay" && (
        <select
          value={value.homestayName || value.address || ""}
          onChange={(e) => selectMode("moc_chau_homestay", e.target.value, undefined, undefined, e.target.value)}
          className="w-full min-h-[44px] px-3 py-2 text-xs font-medium rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100"
        >
          {homestays.map((h) => (
            <option key={h} value={h}>
              {h} (Miễn phí đón/trả)
            </option>
          ))}
        </select>
      )}

      {/* Custom address input + map pin actions */}
      {(value.mode === "hanoi_door" || value.mode === "moc_chau_pin" || value.mode === "moc_chau_center") && (
        <div className="space-y-2">
          <div className="flex flex-col sm:flex-row gap-1.5">
            <input
              type="text"
              value={addressDraft}
              onChange={(e) => setAddressDraft(e.target.value)}
              placeholder={
                city === "Hà Nội"
                  ? "Nhập số nhà, ngõ, phố Hà Nội (VD: 120 Hoàng Quốc Việt)..."
                  : "Nhập tên Homestay, khách sạn hoặc bản/xã tại Mộc Châu..."
              }
              className="flex-1 min-h-[44px] px-3 py-2 text-xs rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-900 dark:text-stone-100"
            />
            <button
              type="button"
              onClick={() =>
                void evaluateAndEmit({
                  ...value,
                  city,
                  address: addressDraft.trim() || value.address,
                })
              }
              className="min-h-[44px] px-3 py-2 rounded-lg bg-stone-900 dark:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90"
            >
              <Navigation className="w-3.5 h-3.5" />
              Kiểm tra phí
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-[11px] font-semibold flex items-center gap-1.5"
            >
              <MapPin className="w-3.5 h-3.5 text-emerald-600" />
              {showMap ? "Ẩn bản đồ" : "Ghim vị trí trên bản đồ"}
            </button>
            <button
              type="button"
              onClick={handleUseCurrentGps}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-800 text-stone-700 dark:text-stone-200 text-[11px] font-semibold flex items-center gap-1.5"
            >
              <LocateFixed className="w-3.5 h-3.5 text-blue-600" />
              Lấy vị trí hiện tại
            </button>
          </div>
        </div>
      )}

      {showMap && (
        <div className="space-y-1">
          <div
            ref={mapContainerRef}
            className="w-full h-56 rounded-xl overflow-hidden border border-stone-300 dark:border-stone-700 z-0"
          />
          <p className="text-[11px] text-stone-500 dark:text-stone-400">
            Chạm vào bản đồ hoặc kéo ghim xanh để chọn chính xác điểm đón/trả.
          </p>
        </div>
      )}

      {/* Surcharge evaluation badge */}
      {surchargeResult && (
        <div
          className={`rounded-lg px-2.5 py-2 text-[11px] flex items-start gap-2 ${
            surchargeResult.needsManualSurchargeCheck
              ? "bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border border-amber-200 dark:border-amber-800"
              : "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800"
          }`}
        >
          {surchargeResult.needsManualSurchargeCheck ? (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
          ) : (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
          )}
          <div className="flex-1">
            <div className="font-bold">
              {surchargeResult.needsManualSurchargeCheck
                ? "Cần Admin kiểm tra phụ phí (tạm tính 0đ)"
                : `Phụ phí điểm này: ${surchargeResult.surcharge.toLocaleString("vi-VN")}đ`}
            </div>
            <div className="opacity-90">{surchargeResult.reason}</div>
          </div>
        </div>
      )}
    </div>
  );
};
