import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, BarChart3, Download, Eye, Globe2, Monitor, RefreshCw,
  Smartphone, Tablet, Users
} from "lucide-react";
import { fetchAdminSiteAnalyticsApi, type SiteAnalyticsDashboard } from "../../lib/bookingApi";

type Period = 7 | 30 | 90;
const number = (value: number) => Math.max(0, Number(value) || 0).toLocaleString("vi-VN");
const SOURCE_LABELS: Record<string, string> = {
  direct: "Truy cập trực tiếp",
  google: "Google",
  facebook: "Facebook / Instagram",
  tiktok: "TikTok",
  zalo: "Zalo",
  other: "Nguồn khác"
};
const DEVICE_LABELS: Record<string, string> = { mobile: "Điện thoại", desktop: "Máy tính", tablet: "Máy tính bảng" };

export default function SiteTrafficAnalytics() {
  const [period, setPeriod] = useState<Period>(7);
  const [data, setData] = useState<SiteAnalyticsDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchAdminSiteAnalyticsApi(period);
      setData(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được thống kê truy cập.");
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if(!document.hidden)void load(); }, 300_000);
    return () => window.clearInterval(timer);
  }, [load]);

  const daily = data?.daily || [];
  const maxViews = Math.max(1, ...daily.map(row => row.pageViews));
  const sourceRows = useMemo(() => Object.entries(data?.sources || {})
    .map(([key, count]) => ({ key, label: SOURCE_LABELS[key] || key, count: Number(count) || 0 }))
    .sort((a, b) => b.count - a.count), [data?.sources]);
  const deviceRows = useMemo(() => Object.entries(data?.devices || {})
    .map(([key, count]) => ({ key, label: DEVICE_LABELS[key] || key, count: Number(count) || 0 }))
    .sort((a, b) => b.count - a.count), [data?.devices]);

  const exportCsv = () => {
    if (!data?.enabled || !daily.length) return;
    const rows = [
      ["Ngày", "Lượt xem trang", "Khách truy cập ước tính","Khách từ Google ước tính","Có bản ghi"],
      ...daily.map(row => [row.day, row.recorded===false?"":row.pageViews, row.recorded===false?"":row.uniqueVisitors,row.recorded===false?"":row.googleVisitors??"",row.recorded===false?"Chưa có bản ghi":"Có"]),
      [],
      ["Nguồn truy cập", "Lượt khách ước tính theo ngày"],
      ...sourceRows.map(row => [row.label, row.count]),
      [],
      ["Thiết bị", "Lượt khách ước tính theo ngày"],
      ...deviceRows.map(row => [row.label, row.count])
    ];
    const csv = "\uFEFF" + rows.map(row => row.map(cell => '"' + String(cell ?? "").replace(/"/g, '""') + '"').join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "thong-ke-truy-cap-xedimocchau-" + period + "-ngay.csv";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };

  const totalSourceVisitors = sourceRows.reduce((sum, row) => sum + row.count, 0);
  const today = data?.todayStats || { pageViews: 0, uniqueVisitors: 0 };
  const totals = data?.totals || { pageViews: 0, uniqueVisitors: 0 };

  return (
    <section className="rounded-3xl border border-emerald-100 bg-white p-4 sm:p-6 shadow-sm space-y-5 text-left">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-emerald-700" />
            <h3 className="text-base font-black text-stone-900">Lưu lượng truy cập website</h3>
          </div>
          <p className="mt-1 text-xs text-stone-500">Thống kê lượt xem trang, khách truy cập ước tính, nguồn khách và thiết bị</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-stone-200 bg-stone-50 p-1">
            {([7, 30, 90] as Period[]).map(value => (
              <button key={value} type="button" onClick={() => setPeriod(value)}
                className={"rounded-lg px-3 py-2 text-xs font-bold " + (period === value ? "bg-emerald-800 text-white" : "text-stone-600 hover:bg-white")}>
                {value} ngày
              </button>
            ))}
          </div>
          <button type="button" onClick={() => void load()} disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-stone-700 disabled:opacity-50">
            <RefreshCw className={"h-4 w-4 " + (loading ? "animate-spin" : "")} /> Làm mới
          </button>
          <button type="button" onClick={exportCsv} disabled={!data?.enabled || !daily.length}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 px-3 py-2 text-xs font-bold text-emerald-800 disabled:opacity-40">
            <Download className="h-4 w-4" /> Xuất Excel / CSV
          </button>
        </div>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {loading && !data && <div className="rounded-xl bg-stone-50 p-6 text-sm text-stone-500">Đang tải dữ liệu truy cập…</div>}
      {data && !data.enabled && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-1">
          <p className="font-bold">Máy chủ chưa bật lưu trữ thống kê truy cập.</p>
          <p>Kho thống kê riêng chưa cấu hình. Website đang dùng Vercel Web Analytics; xem số khách, lượt xem và nguồn truy cập thực tế trong báo cáo Vercel hoặc báo cáo hằng ngày qua ChatGPT. Không cần bật Firebase hay mua dịch vụ bổ sung.</p><a className="inline-block underline font-bold min-h-[44px] py-2" href="https://vercel.com/quans-projects-358de7a3/xedimocchau/analytics" target="_blank" rel="noreferrer">Mở Vercel Web Analytics</a>
        </div>
      )}
      {data?.enabled && <>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center justify-between text-stone-500"><span className="text-[11px] font-bold">Lượt xem hôm nay</span><Eye className="h-4 w-4 text-emerald-700" /></div>
            <p className="mt-2 text-2xl font-black tabular-nums text-stone-900">{number(today.pageViews)}</p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center justify-between text-stone-500"><span className="text-[11px] font-bold">Khách hôm nay (ước tính)</span><Users className="h-4 w-4 text-emerald-700" /></div>
            <p className="mt-2 text-2xl font-black tabular-nums text-stone-900">{number(today.uniqueVisitors)}</p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-center justify-between text-stone-500"><span className="text-[11px] font-bold">Lượt xem {period} ngày</span><BarChart3 className="h-4 w-4 text-emerald-700" /></div>
            <p className="mt-2 text-2xl font-black tabular-nums text-stone-900">{number(totals.pageViews)}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
            <div className="flex items-center justify-between text-emerald-800"><span className="text-[11px] font-bold">Đang hoạt động 5 phút gần đây</span><Globe2 className="h-4 w-4" /></div>
            <p className="mt-2 text-2xl font-black tabular-nums text-emerald-900">{number(data.onlineNow || 0)}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-sm font-black text-stone-900">Lượt truy cập theo ngày</h4>
            <span className="text-[10px] text-stone-500">Múi giờ Việt Nam</span>
          </div>
          {daily.every(row => row.pageViews === 0) ? (
            <p className="py-8 text-center text-sm text-stone-500">Chưa có lượt truy cập được ghi nhận trong khoảng thời gian này.</p>
          ) : (
            <div className="flex h-48 items-end gap-1 sm:gap-2 overflow-x-auto pb-1">
              {daily.map((row, index) => {
                const height = row.pageViews ? Math.max(3, row.pageViews / maxViews * 100) : 0;
                const showLabel = period === 7 || index === 0 || index === daily.length - 1 || index % (period === 30 ? 5 : 15) === 0;
                return (
                  <div key={row.day} className="flex h-full min-w-[9px] flex-1 flex-col items-center justify-end gap-1" title={row.day + ": " + number(row.pageViews) + " lượt xem"}>
                    <div className="w-full rounded-t-md bg-emerald-600 hover:bg-emerald-700" style={{ height: height + "%", minHeight: row.pageViews ? "3px" : "0" }} />
                    <span className="h-3 whitespace-nowrap text-[9px] text-stone-500">{showLabel ? row.day.slice(8, 10) + "/" + row.day.slice(5, 7) : ""}</span>
                  </div>
                );
              })}
            </div>
          )}
          <div className="flex justify-between text-[10px] text-stone-500"><span>Lượt khách duy nhất theo ngày (cộng dồn): {number(totals.uniqueVisitors)}</span><span>Tự làm mới mỗi 5 phút khi mở trang</span></div>
        </div>

        <div className="rounded-xl border p-3 space-y-2"><h4 className="font-black text-sm">Báo cáo từng ngày · giờ Việt Nam</h4><p className="text-xs text-stone-600">Google là nguồn giới thiệu được ghi nhận, không phải số lượt nhấp Search Console. Ngày chưa có bản ghi hiển thị —, không giả định có dữ liệu.</p><div className="overflow-x-auto"><table className="w-full text-xs whitespace-nowrap"><thead><tr>{["Ngày","Lượt xem","Khách ước tính","Từ Google"].map(h=><th key={h} className="text-left p-2 border-b">{h}</th>)}</tr></thead><tbody>{[...daily].reverse().map(row=><tr key={row.day} className="border-b"><td className="p-2">{row.day}</td>{[row.pageViews,row.uniqueVisitors,row.googleVisitors].map((v,i)=><td key={i} className="p-2">{row.recorded===false||v===undefined?"—":number(v)}</td>)}</tr>)}</tbody></table></div></div>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-stone-200 p-4 space-y-3">
            <h4 className="text-sm font-black text-stone-900">Nguồn khách truy cập</h4>
            {sourceRows.length ? sourceRows.map(row => (
              <div key={row.key} className="space-y-1">
                <div className="flex justify-between gap-2 text-xs"><span className="font-semibold text-stone-700">{row.label}</span><span className="font-mono text-stone-600">{number(row.count)}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-emerald-600" style={{ width: (totalSourceVisitors ? row.count / totalSourceVisitors * 100 : 0) + "%" }} /></div>
              </div>
            )) : <p className="text-xs text-stone-500">Chưa có dữ liệu nguồn khách.</p>}
            <p className="text-[10px] text-stone-500">Số khách ước tính được cộng theo từng ngày trong kỳ.</p>
          </div>
          <div className="rounded-2xl border border-stone-200 p-4 space-y-3">
            <h4 className="text-sm font-black text-stone-900">Thiết bị truy cập</h4>
            {deviceRows.length ? deviceRows.map(row => {
              const Icon = row.key === "mobile" ? Smartphone : row.key === "tablet" ? Tablet : Monitor;
              return <div key={row.key} className="flex items-center justify-between rounded-xl bg-stone-50 p-3"><span className="flex items-center gap-2 text-xs font-semibold text-stone-700"><Icon className="h-4 w-4 text-emerald-700" />{row.label}</span><span className="text-sm font-black tabular-nums">{number(row.count)}</span></div>;
            }) : <p className="text-xs text-stone-500">Chưa có dữ liệu thiết bị.</p>}
            <p className="text-[10px] text-stone-500">Số khách ước tính được cộng theo từng ngày trong kỳ.</p>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 p-4">
          <h4 className="mb-3 text-sm font-black text-stone-900">Trang được xem nhiều nhất</h4>
          {(data.topPages || []).length ? <div className="space-y-2">
            {data.topPages!.map((page, index) => <div key={page.path} className="flex items-center justify-between gap-3 border-b border-stone-100 pb-2 last:border-0 last:pb-0">
              <span className="min-w-0 truncate text-xs text-stone-700"><span className="mr-2 font-bold text-emerald-700">{index + 1}.</span>{page.path}</span>
              <span className="shrink-0 font-mono text-xs font-bold text-stone-900">{number(page.views)} lượt</span>
            </div>)}
          </div> : <p className="text-xs text-stone-500">Chưa có trang nào được ghi nhận.</p>}
        </div>

        <p className="text-[10px] leading-relaxed text-stone-500">Khách truy cập riêng biệt là số ước tính, được khử trùng lặp theo ngày bằng mã HMAC từ IP và trình duyệt; máy chủ không lưu IP, user-agent gốc, cookie, số điện thoại hay nội dung biểu mẫu. Số liệu chỉ bắt đầu ghi nhận từ ngày bật tính năng, không hồi tố dữ liệu cũ.</p>
      </>}
    </section>
  );
}
