import React, { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Database,
  Download,
  Eye,
  Key,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  Shield,
  Smartphone,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  AdminAuditLogEntry,
  BackupSnapshotMetadata,
  PushSubscriptionRecord,
} from "../../types";
import {
  changeAdminPasswordApi,
  createBackupApi,
  fetchAuditLogsApi,
  fetchBackupsApi,
  fetchPushSubscriptionsApi,
  getBackupDownloadUrl,
  importBackupJsonApi,
  previewBackupApi,
  restoreBackupApi,
  testAdminPushApi,
  unsubscribeAdminPushApi,
  type BackupPreviewResponse,
} from "../../lib/bookingApi";
import {
  disableCurrentDeviceWebPush,
  enableAdminWebPush,
  getCurrentPushEndpoint,
  isIosStandaloneWarning,
} from "../../lib/webPushClient";

interface SecurityConfigManagementProps {
  initialAuditLogs?: AdminAuditLogEntry[];
  onRefreshAll?: () => Promise<void> | void;
  onAdminSignOut?: () => Promise<void> | void;
}

export default function SecurityConfigManagement({
  initialAuditLogs,
  onRefreshAll,
  onAdminSignOut,
}: SecurityConfigManagementProps) {
  // Password management
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwLoading, setPwLoading] = useState(false);
  const [pwMessage, setPwMessage] = useState("");
  const [pwError, setPwError] = useState("");

  // Web Push management
  const [subscriptions, setSubscriptions] = useState<PushSubscriptionRecord[]>([]);
  const [currentEndpoint, setCurrentEndpoint] = useState<string | null>(null);
  const [deviceLabel, setDeviceLabel] = useState("");
  const [pushLoading, setPushLoading] = useState(false);
  const [pushStatusMsg, setPushStatusMsg] = useState("");
  const [pushError, setPushError] = useState("");

  // Backups & Safe Restore
  const [backups, setBackups] = useState<BackupSnapshotMetadata[]>([]);
  const [githubStatus, setGithubStatus] = useState<{
    configured: boolean;
    repo: string;
    branch: string;
  }>({ configured: false, repo: "", branch: "backups" });
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupMsg, setBackupMsg] = useState("");
  const [backupError, setBackupError] = useState("");
  const [previewData, setPreviewData] = useState<BackupPreviewResponse | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  // Audit logs
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogEntry[]>(initialAuditLogs || []);

  const loadAll = useCallback(async () => {
    try {
      const [subsRes, bkpRes, logsRes, endpoint] = await Promise.all([
        fetchPushSubscriptionsApi().catch(() => ({ subscriptions: [] })),
        fetchBackupsApi().catch(() => ({ backups: [], github: { configured: false, repo: "", branch: "backups", hasToken: false } })),
        fetchAuditLogsApi().catch(() => ({ auditLogs: initialAuditLogs || [] })),
        getCurrentPushEndpoint(),
      ]);
      setSubscriptions(subsRes.subscriptions || []);
      setBackups(bkpRes.backups || []);
      setGithubStatus(bkpRes.github);
      setAuditLogs(logsRes.auditLogs || []);
      setCurrentEndpoint(endpoint && (subsRes.subscriptions || []).some(s=>s.endpoint===endpoint) ? endpoint : null);
    } catch {
      // ignore
    }
  }, [initialAuditLogs]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMessage("");
    setPwError("");
    if (!currentPassword) { setPwError("Nhập mật khẩu quản trị hiện tại để đổi mật khẩu."); return; }
    if (newPassword.length < 8 || newPassword.length > 128 || newPassword !== newPassword.trim()) {
      setPwError("Mật khẩu Quản trị mới phải có ít nhất 8 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("Mật khẩu xác nhận không khớp.");
      return;
    }
    setPwLoading(true);
    try {
      const res = await changeAdminPasswordApi({
        currentPassword,
        newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwMessage(res.message);
      await loadAll();
    } catch (err: any) {
      setPwError(err?.message || "Không đổi được mật khẩu Admin.");
    } finally {
      setPwLoading(false);
    }
  };

  const handleEnablePush = async () => {
    setPushLoading(true);
    setPushError("");
    setPushStatusMsg("");
    try {
      const { endpoint } = await enableAdminWebPush(deviceLabel);
      setCurrentEndpoint(endpoint);
      setDeviceLabel("");
      setPushStatusMsg("Đã bật Web Push cho thiết bị này!");
      await loadAll();
    } catch (err: any) {
      setPushError(err?.message || "Không thể bật Web Push trên trình duyệt này.");
    } finally {
      setPushLoading(false);
    }
  };

  const handleDisablePush = async () => {
    setPushLoading(true);
    setPushError("");
    setPushStatusMsg("");
    try {
      await disableCurrentDeviceWebPush();
      setCurrentEndpoint(null);
      setPushStatusMsg("Đã tắt Web Push trên thiết bị này.");
      await loadAll();
    } catch (err: any) {
      setPushError(err?.message || "Lỗi tắt Web Push.");
    } finally {
      setPushLoading(false);
    }
  };

  const handleTestPush = async () => {
    setPushLoading(true);
    setPushError("");
    setPushStatusMsg("");
    try {
      const res = await testAdminPushApi();
      setPushStatusMsg(`Đã gửi thử Web Push tới ${res.sent} thiết bị (thất bại ${res.failed}, dọn ${res.pruned} cũ).`);
      await loadAll();
    } catch (err: any) {
      setPushError(err?.message || "Lỗi gửi Web Push thử.");
    } finally {
      setPushLoading(false);
    }
  };

  const handleCreateBackup = async () => {
    setBackupLoading(true);
    setBackupError("");
    setBackupMsg("");
    try {
      const res = await createBackupApi();
      setBackups(res.backups);
      setBackupMsg(
        res.snapshot.githubSynced
          ? `Đã tạo bản sao lưu ${res.snapshot.id} và đẩy lên GitHub (${res.snapshot.githubPath}).`
          : `Đã tạo bản sao lưu cục bộ ${res.snapshot.id}. (Chưa cấu hình GitHub token hoặc đồng bộ từ xa).`
      );
      await loadAll();
    } catch (err: any) {
      setBackupError(err?.message || "Không tạo được bản sao lưu.");
    } finally {
      setBackupLoading(false);
    }
  };

  const handlePreviewBackup = async (id: string) => {
    setBackupError("");
    try {
      const preview = await previewBackupApi(id);
      setPreviewData(preview);
    } catch (err: any) {
      setBackupError(err?.message || "Không xem trước được bản sao lưu.");
    }
  };

  const handleConfirmRestore = async (id: string) => {
    setRestoringId(id);
    setBackupError("");
    setBackupMsg("");
    try {
      const res = await restoreBackupApi(id);
      setBackups(res.backups);
      setPreviewData(null);
      setBackupMsg(
        `Đã khôi phục dữ liệu từ ${res.restoredFrom}. Bản sao lưu an toàn trước khôi phục: ${res.preRestoreBackup.id}.`
      );
      await loadAll();
      if (onRefreshAll) await onRefreshAll();
    } catch (err: any) {
      setBackupError(err?.message || "Lỗi khôi phục dữ liệu.");
    } finally {
      setRestoringId(null);
    }
  };

  const handleUploadJsonRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBackupLoading(true);
    setBackupError("");
    setBackupMsg("");
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = await importBackupJsonApi(parsed);
      setBackups(res.backups);
      setBackupMsg(
        `Đã khôi phục từ file ${file.name}. Bản dự phòng an toàn trước khôi phục: ${res.preRestoreBackup.id}.`
      );
      await loadAll();
      if (onRefreshAll) await onRefreshAll();
    } catch (err: any) {
      setBackupError(err?.message || "File JSON sao lưu không hợp lệ hoặc bị lỗi.");
    } finally {
      setBackupLoading(false);
      e.target.value = "";
    }
  };

  return (
    <div className="space-y-6 text-left">
      {/* Top Banner */}
      <div className="bg-white p-5 rounded-2xl border border-stone-200 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <Shield className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-black text-stone-900">Bảo Mật Admin, Web Push & Sao Lưu Phiên Bản</h3>
          </div>
          <p className="text-xs text-stone-500 mt-0.5">
            Xác thực máy chủ qua cookie HttpOnly bền vững 30 ngày, Web Push VAPID miễn phí, sao lưu bất biến theo phiên bản & khôi phục an toàn.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCreateBackup()}
            disabled={backupLoading}
            className="px-4 py-2.5 bg-[#1b4332] hover:bg-emerald-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Database className="w-4 h-4" />
            <span>{backupLoading ? "Đang sao lưu..." : "Tạo Snapshot Sao Lưu Ngay"}</span>
          </button>
          {onAdminSignOut && (
            <button
              type="button"
              onClick={() => void onAdminSignOut()}
              className="px-4 py-2.5 bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất Admin</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid: Server Admin Password + Real Web Push */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Server Password Card */}
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-stone-900">
            <Lock className="w-4 h-4 text-emerald-700" />
            <h4 className="font-black text-sm">Đổi Mật Khẩu Quản Trị & Thu Hồi Phiên Cũ</h4>
          </div>
          <p className="text-xs text-stone-500">
            Mật khẩu lưu trên máy chủ dưới dạng hash bảo mật (scrypt). Đổi mật khẩu sẽ tự động vô hiệu hóa toàn bộ phiên đăng nhập cũ trên các thiết bị khác.
          </p>

          <form onSubmit={handleChangePassword} className="space-y-3">
            <div>
              <label className="text-xs font-bold text-stone-700 block mb-1">
                Mật khẩu quản trị hiện tại (bắt buộc)
              </label>
              <input
                type="password"
                required autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Nhập mật khẩu hiện tại..."
                className="w-full px-3 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Mật khẩu mới (&gt;= 8 ký tự) *</label>
                <input
                  type="password"
                  required
                  autoComplete="new-password" maxLength={128}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 8 ký tự..."
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-stone-700 block mb-1">Xác nhận mật khẩu mới *</label>
                <input
                  type="password"
                  required
                  autoComplete="new-password" maxLength={128}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu..."
                  className="w-full px-3 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
                />
              </div>
            </div>

            {pwError && <p className="text-xs font-bold text-red-700 bg-red-50 p-2.5 rounded-xl">{pwError}</p>}
            {pwMessage && <p className="text-xs font-bold text-emerald-800 bg-emerald-50 p-2.5 rounded-xl">{pwMessage}</p>}

            <button
              type="submit"
              disabled={pwLoading}
              className="px-4 py-2.5 bg-[#1b4332] hover:bg-emerald-800 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
            >
              {pwLoading ? "Đang cập nhật..." : "Đổi Mật Khẩu & Thu Hồi Phiên Cũ"}
            </button>
          </form>
        </div>

        {/* Real Web Push Notifications Card */}
        <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-stone-900">
              <Bell className="w-4 h-4 text-emerald-700" />
              <h4 className="font-black text-sm">Thông Báo Đẩy Web Push (Miễn Phí VAPID)</h4>
            </div>
            <span
              className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                currentEndpoint ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-600"
              }`}
            >
              {currentEndpoint ? "Đã bật trên máy này" : "Chưa bật trên máy này"}
            </span>
          </div>

          <p className="text-xs text-stone-500">
            Nhận cảnh báo tức thì khi có khách đặt vé mới, gửi chứng từ cọc 50%, chuyển khoản muộn hoặc yêu cầu đổi thông tin (kể cả khi thu nhỏ trình duyệt).
          </p>

          {isIosStandaloneWarning() && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-950">
              <strong>Lưu ý iPhone / iPad (iOS):</strong> Safari yêu cầu bấm <em>Chia sẻ ➔ Thêm vào Màn hình chính</em> (PWA), sau đó mở từ biểu tượng trên màn hình chính để cấp quyền Web Push.
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={deviceLabel}
              onChange={(e) => setDeviceLabel(e.target.value)}
              placeholder="Tên thiết bị (VD: iPhone Chủ xe)"
              className="flex-1 px-3 py-2 bg-stone-50 border border-stone-300 rounded-xl text-xs text-stone-900"
            />
            {!currentEndpoint ? (
              <button
                type="button"
                onClick={() => void handleEnablePush()}
                disabled={pushLoading}
                className="px-4 py-2 bg-[#1b4332] text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Bật Web Push
              </button>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void handleTestPush()}
                  disabled={pushLoading}
                  className="px-3.5 py-2 bg-emerald-50 text-emerald-800 border border-emerald-300 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Gửi thử
                </button>
                <button
                  type="button"
                  onClick={() => void handleDisablePush()}
                  disabled={pushLoading}
                  className="px-3.5 py-2 bg-stone-100 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Tắt máy này
                </button>
              </div>
            )}
          </div>

          {pushError && <p className="text-xs font-bold text-red-700 bg-red-50 p-2.5 rounded-xl">{pushError}</p>}
          {pushStatusMsg && <p className="text-xs font-bold text-emerald-800 bg-emerald-50 p-2.5 rounded-xl">{pushStatusMsg}</p>}

          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] font-bold uppercase text-stone-400 block">
              Thiết bị đang đăng ký nhận thông báo ({subscriptions.length})
            </span>
            {subscriptions.length === 0 ? (
              <p className="text-xs text-stone-400">Chưa có thiết bị nào đăng ký.</p>
            ) : (
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {subscriptions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between bg-stone-50 border border-stone-200 px-3 py-2 rounded-xl text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Smartphone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span className="font-bold text-stone-800 truncate">{sub.deviceLabel}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void unsubscribeAdminPushApi(sub.id).then((res) => setSubscriptions(res.subscriptions))
                      }
                      className="text-red-600 hover:text-red-800 p-1 cursor-pointer"
                      title="Xóa thiết bị này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Daily Backups & Safe Restore Section */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="font-black text-stone-900 text-sm flex items-center gap-2">
              <Database className="w-4 h-4 text-emerald-700" />
              <span>Sao Lưu Định Kỳ & Khôi Phục An Toàn (Không Ghi Đè Lịch Sử Cũ)</span>
            </h4>
            <p className="text-xs text-stone-500 mt-0.5">
              Mỗi bản sao lưu là một snapshot độc lập theo ngày/giờ. Khi khôi phục, hệ thống luôn tự động chụp bản <strong>pre-restore</strong> cho dữ liệu hiện tại trước khi nạp lại.
            </p>
          </div>

          <label className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
            <Upload className="w-3.5 h-3.5" />
            <span>Nạp & Khôi Phục File JSON</span>
            <input type="file" accept=".json,application/json" onChange={handleUploadJsonRestore} className="hidden" />
          </label>
        </div>

        {/* GitHub Sync Status + Risk Assessment */}
        <div className="p-3.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-stone-800">
              Trạng thái đồng bộ GitHub:{" "}
              {githubStatus.configured ? (
                <span className="text-emerald-700">
                  Đã cấu hình ({githubStatus.repo} · nhánh {githubStatus.branch})
                </span>
              ) : (
                <span className="text-amber-700">
                  Chưa gắn GITHUB_BACKUP_TOKEN / GITHUB_BACKUP_REPO (đang lưu bản cục bộ trên máy chủ & tải JSON thủ công)
                </span>
              )}
            </span>
          </div>
          <p className="text-[11px] text-stone-600 leading-relaxed">
            <strong>Đánh giá rủi ro nếu chỉ sao lưu qua GitHub:</strong> (1) GitHub cần repo <strong>Private</strong> riêng và token tối thiểu quyền để tránh lộ SĐT/vé khách; (2) Nếu chạy trên Vercel Serverless không có ổ đĩa bền vững, dữ liệu giữa ngày dễ mất trước 03h00 sáng nếu chỉ dựa vào cron — nên kết hợp giữ biến môi trường Firebase Admin / Supabase free-tier hoặc tải JSON cuối ngày; (3) Giới hạn 100MB/file & tốc độ API GitHub không phù hợp nếu lưu ảnh base64 lớn trong JSON.
          </p>
        </div>

        {backupError && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-xl text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{backupError}</span>
          </div>
        )}
        {backupMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-700" />
            <span>{backupMsg}</span>
          </div>
        )}

        {/* Preview Diff Box before Confirm Restore */}
        {previewData && (
          <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <strong className="text-amber-950 text-sm">Xem trước đối chiếu trước khi khôi phục: {previewData.snapshot.id}</strong>
              <button type="button" onClick={() => setPreviewData(null)} className="font-bold text-amber-800 cursor-pointer">
                Đóng
              </button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-white/80 p-3 rounded-xl border border-amber-200">
              <div>Vé hiện tại: <strong>{previewData.liveCounts.bookings}</strong> ➔ Bản lưu: <strong>{previewData.snapshotCounts.bookings}</strong></div>
              <div>Giao dịch: <strong>{previewData.liveCounts.transactions}</strong> ➔ <strong>{previewData.snapshotCounts.transactions}</strong></div>
              <div>Công nợ: <strong>{previewData.liveCounts.debts}</strong> ➔ <strong>{previewData.snapshotCounts.debts}</strong></div>
              <div>Bảo lưu 6T: <strong>{previewData.liveCounts.reservedCredits}</strong> ➔ <strong>{previewData.snapshotCounts.reservedCredits}</strong></div>
            </div>
            <ul className="list-disc pl-5 text-amber-900 space-y-1">
              {previewData.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPreviewData(null)}
                className="px-3.5 py-2 bg-white border border-stone-300 text-stone-700 rounded-xl font-bold cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={restoringId === previewData.snapshot.id}
                onClick={() => void handleConfirmRestore(previewData.snapshot.id)}
                className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-xl font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{restoringId === previewData.snapshot.id ? "Đang khôi phục..." : "Xác Nhận Khôi Phục (Đã Chụp Pre-Restore)"}</span>
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[10px] uppercase font-bold">
              <tr>
                <th className="p-3">Snapshot ID & Thời gian</th>
                <th className="p-3">Loại</th>
                <th className="p-3">Thống kê dữ liệu</th>
                <th className="p-3">GitHub</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {backups.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-stone-500">
                    Chưa có snapshot sao lưu nào. Bấm &quot;Tạo Snapshot Sao Lưu Ngay&quot; để tạo bản đầu tiên.
                  </td>
                </tr>
              ) : (
                backups.map((b) => (
                  <tr key={b.id} className="hover:bg-stone-50/50">
                    <td className="p-3">
                      <div className="font-mono font-bold text-stone-900">{b.id}</div>
                      <div className="text-[10px] text-stone-500">
                        {new Date(b.createdAt).toLocaleString("vi-VN")} · {b.createdBy}
                      </div>
                    </td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          b.reason === "pre_restore"
                            ? "bg-amber-100 text-amber-800"
                            : b.reason === "daily_scheduled"
                              ? "bg-sky-100 text-sky-800"
                              : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {b.reason === "pre_restore" ? "Pre-restore" : b.reason === "daily_scheduled" ? "Tự động ngày" : "Thủ công"}
                      </span>
                    </td>
                    <td className="p-3 text-[11px] text-stone-700 font-mono">
                      {b.counts.bookings} vé · {b.counts.transactions} GD · {b.counts.debts} nợ
                    </td>
                    <td className="p-3 text-[11px]">
                      {b.githubSynced ? (
                        <span className="text-emerald-700 font-bold">Đã đồng bộ</span>
                      ) : (
                        <span className="text-stone-500">Cục bộ</span>
                      )}
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handlePreviewBackup(b.id)}
                          className="px-2.5 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Xem & Khôi phục</span>
                        </button>
                        <a
                          href={getBackupDownloadUrl(b.id)}
                          className="px-2.5 py-1 bg-stone-100 text-stone-700 rounded-lg text-[11px] font-bold flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          <span>JSON</span>
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Real Server Audit Logs Table */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-stone-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-emerald-700" />
            <h4 className="font-black text-stone-900 text-sm">Nhật Ký Thao Tác Quản Trị Thực Tế (Server Audit Logs)</h4>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="text-xs font-bold text-emerald-800 flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Làm mới</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 text-[10px] uppercase font-bold">
              <tr>
                <th className="p-3">Thời gian</th>
                <th className="p-3">Tài khoản</th>
                <th className="p-3">Hành động</th>
                <th className="p-3">Đối tượng</th>
                <th className="p-3 text-right">Trạng thái</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 font-sans">
              {auditLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-stone-500">
                    Chưa có nhật ký thao tác nào.
                  </td>
                </tr>
              ) : (
                auditLogs.slice(0, 40).map((log) => (
                  <tr key={log.id} className="hover:bg-stone-50/50">
                    <td className="p-3 font-mono text-stone-500 whitespace-nowrap">
                      {new Date(log.at).toLocaleString("vi-VN")}
                    </td>
                    <td className="p-3 font-medium text-stone-800">{log.actor}</td>
                    <td className="p-3 font-bold text-stone-900">
                      <div>{log.action}</div>
                      {log.detail && <div className="text-[11px] font-normal text-stone-500">{log.detail}</div>}
                    </td>
                    <td className="p-3 font-mono text-emerald-800">{log.target}</td>
                    <td className="p-3 text-right">
                      <span
                        className={`inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          log.status === "denied"
                            ? "text-red-700 bg-red-50 border-red-200"
                            : log.status === "warning"
                              ? "text-amber-800 bg-amber-50 border-amber-200"
                              : "text-emerald-700 bg-emerald-50 border-emerald-200"
                        }`}
                      >
                        {log.status === "denied" ? "Từ chối" : log.status === "warning" ? "Cảnh báo" : "Thành công"}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
