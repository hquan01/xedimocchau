import React, { useState } from "react";
import { ShieldCheck, Lock, KeyRound, Eye, EyeOff, ArrowRight } from "lucide-react";
import { loginAdminPasswordApi, setupAdminPasswordApi } from "../lib/bookingApi";
import type { AdminSessionState } from "../hooks/useFirebaseSync";

interface AdminLoginScreenProps {
  adminSessionAuth: AdminSessionState;
  onAuthenticated: (email: string) => Promise<void> | void;
  onOpenGoogleAuth: () => void;
}

export default function AdminLoginScreen({
  adminSessionAuth,
  onAuthenticated,
  onOpenGoogleAuth,
}: AdminLoginScreenProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("hquansl001@gmail.com");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!adminSessionAuth.checked) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 bg-white rounded-3xl border border-stone-200 shadow-lg text-center">
        <div className="w-10 h-10 border-4 border-emerald-700 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm font-bold text-stone-700">Đang kiểm tra phiên đăng nhập Quản trị...</p>
      </div>
    );
  }

  const isFirstSetup = !adminSessionAuth.passwordConfigured;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (isFirstSetup) {
      if (password.trim().length < 8) {
        setError("Mật khẩu Quản trị phải có tối thiểu 8 ký tự.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Mật khẩu xác nhận không khớp.");
        return;
      }
    }

    setLoading(true);
    try {
      if (isFirstSetup) {
        const res = await setupAdminPasswordApi({
          password: password.trim(),
          email: ownerEmail.trim() || undefined,
        });
        setPassword("");
        setConfirmPassword("");
        await onAuthenticated(res.email);
      } else {
        const res = await loginAdminPasswordApi(password);
        setPassword("");
        await onAuthenticated(res.email);
      }
    } catch (err: any) {
      setError(err?.message || "Đăng nhập Quản trị không thành công.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-8 sm:my-12 p-6 sm:p-8 bg-white rounded-3xl border border-stone-200 shadow-xl text-left">
      <div className="text-center">
        <div className="w-14 h-14 bg-emerald-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
          {isFirstSetup ? (
            <KeyRound className="w-7 h-7 text-emerald-800" />
          ) : (
            <ShieldCheck className="w-7 h-7 text-emerald-800" />
          )}
        </div>
        <span className="inline-block text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
          Khu Vực Quản Trị · /admin
        </span>
        <h2 className="text-xl font-black text-stone-900 mt-2">
          {isFirstSetup ? "Thiết Lập Mật Khẩu Chủ Xe Lần Đầu" : "Đăng Nhập Điều Hành QT Limousine"}
        </h2>
        <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
          {isFirstSetup
            ? "Tạo mật khẩu Quản trị trên máy chủ (mã hóa scrypt). Phiên đăng nhập được duy trì bền vững 30 ngày trên điện thoại của bạn."
            : "Xác thực bằng mật khẩu máy chủ qua cookie bảo mật HttpOnly. Giữ đăng nhập 30 ngày trên thiết bị cá nhân cho tới khi bạn bấm Đăng xuất."}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {isFirstSetup && (
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Email Quản trị viên
            </label>
            <input
              type="email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="hquansl001@gmail.com"
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-stone-700 mb-1">
            {isFirstSetup ? "Mật khẩu Quản trị mới (>= 8 ký tự)" : "Mật khẩu Quản trị"}
          </label>
          <div className="relative">
            <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
            <input
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              name="qt-admin-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isFirstSetup ? "Nhập tối thiểu 8 ký tự..." : "Nhập mật khẩu Admin..."}
              className="w-full pl-10 pr-10 py-3 bg-stone-50 border border-stone-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              className="absolute right-3 top-3 text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {isFirstSetup && (
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Nhập lại mật khẩu Quản trị
            </label>
            <input
              type={showPassword ? "text" : "password"}
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Xác nhận mật khẩu..."
              className="w-full px-3.5 py-3 bg-stone-50 border border-stone-300 rounded-xl text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        )}

        {error && (
          <div role="alert" className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 p-3 rounded-xl">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3.5 bg-[#1b4332] hover:bg-emerald-900 text-white rounded-xl font-bold text-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <span>{loading ? "Đang xác thực..." : isFirstSetup ? "Lưu Mật Khẩu & Vào Quản Trị" : "Đăng Nhập Quản Trị"}</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      <div className="mt-5 pt-4 border-t border-stone-100 space-y-2 text-center">
        <p className="text-[11px] text-stone-500 font-medium">
          Hoặc dùng tài khoản Google / Firebase Chủ xe:
        </p>
        <button
          type="button"
          onClick={onOpenGoogleAuth}
          className="w-full py-2.5 bg-emerald-50 text-emerald-900 border border-emerald-200 rounded-xl font-bold text-xs hover:bg-emerald-100 transition cursor-pointer"
        >
          Đăng nhập Tài khoản Google / Email Admin
        </button>
      </div>
    </div>
  );
}
