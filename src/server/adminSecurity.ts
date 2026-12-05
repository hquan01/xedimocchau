import fs from "node:fs";
import path from "node:path";
import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";

export const ADMIN_SESSION_COOKIE = "qt_admin_session";
export const ADMIN_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days persistent login on personal device
const RENEW_THRESHOLD_MS = 12 * 60 * 60 * 1000; // Refresh cookie if older than 12h

function getDataDir(): string {
  const configured = process.env.QT_DATA_DIR?.trim();
  if (configured) return configured;
  // Vercel's /var/task is read-only. Use ephemeral /tmp only for the local
  // cache; durable Admin credentials/session epoch remain in the encrypted store.
  return process.env.VERCEL ? path.join("/tmp", "qt-data") : path.join(process.cwd(), ".data");
}

function getAuthFile(): string {
  return path.join(getDataDir(), "admin-auth.json");
}

function getSecretFile(): string {
  return path.join(getDataDir(), "session-secret.key");
}

export interface AdminAuthRecord {
  passwordHash: string; // scrypt$<hexSalt>$<hexKey>
  sessionEpoch: number;
  updatedAt: string;
  updatedBy: string;
}

export interface AdminSessionPayload {
  sub: "admin";
  email: string;
  epoch: number;
  iat: number;
  exp: number;
}

let memorySecret: string | null = null;
let memoryAuthRecord: AdminAuthRecord | null = null;

// In-memory brute-force protection for Admin password login
const loginFailures = new Map<string, { count: number; resetAt: number }>();
const MAX_LOGIN_FAILURES = 8;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;

export function getSessionSecret(): string {
  const fromEnv = (process.env.ADMIN_SESSION_SECRET || process.env.GITHUB_SESSION_SECRET)?.trim();
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (process.env.VERCEL) throw new Error('Máy chủ chưa cấu hình khóa phiên Admin an toàn.');
  if (memorySecret) return memorySecret;

  const secretFile = getSecretFile();
  try {
    if (fs.existsSync(secretFile)) {
      const existing = fs.readFileSync(secretFile, "utf8").trim();
      if (existing.length >= 32) {
        memorySecret = existing;
        return existing;
      }
    }
    fs.mkdirSync(getDataDir(), { recursive: true });
    const generated = randomBytes(32).toString("hex");
    fs.writeFileSync(secretFile, generated, { encoding: "utf8", mode: 0o600 });
    memorySecret = generated;
    return generated;
  } catch {
    memorySecret = randomBytes(32).toString("hex");
    return memorySecret;
  }
}

export function hashAdminPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyScryptPassword(password: string, storedHash: string): boolean {
  const parts = String(storedHash || "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const actual = scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (actual.length !== expected.length) return false;
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function loadAdminAuthRecord(): AdminAuthRecord | null {
  if (memoryAuthRecord) return memoryAuthRecord;
  const authFile = getAuthFile();
  try {
    if (fs.existsSync(authFile)) {
      const parsed = JSON.parse(fs.readFileSync(authFile, "utf8")) as AdminAuthRecord;
      if (parsed?.passwordHash && typeof parsed.sessionEpoch === "number") {
        memoryAuthRecord = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore corrupt read
  }

  // Bootstrap from server-side environment variable if provided
  const envPass = (process.env.ADMIN_PASSWORD || process.env.GITHUB_ADMIN_PASSWORD)?.trim();
  if (envPass && envPass.length >= 8) {
    const bootstrapped: AdminAuthRecord = {
      passwordHash: hashAdminPassword(envPass),
      sessionEpoch: 1,
      updatedAt: new Date().toISOString(),
      updatedBy: "env:ADMIN_PASSWORD",
    };
    saveAdminAuthRecord(bootstrapped);
    return bootstrapped;
  }
  return null;
}

export function saveAdminAuthRecord(record: AdminAuthRecord): void {
  memoryAuthRecord = record;
  try {
    fs.mkdirSync(getDataDir(), { recursive: true });
    const authFile = getAuthFile();
    const tmp = `${authFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(record, null, 2), { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tmp, authFile);
  } catch (err) {
    console.warn("[AdminSecurity] Could not persist admin-auth.json:", (err as Error)?.message);
  }
}

export function resetAdminSecurityForTest(): void {
  memoryAuthRecord = null;
  memorySecret = null;
  loginFailures.clear();
  try {
    if (fs.existsSync(getAuthFile())) fs.unlinkSync(getAuthFile());
  } catch {
    // ignore
  }
}

export function isAdminPasswordConfigured(): boolean {
  return Boolean(loadAdminAuthRecord() || ((process.env.ADMIN_PASSWORD || process.env.GITHUB_ADMIN_PASSWORD)?.trim().length || 0) >= 8);
}

export function getCurrentSessionEpoch(): number {
  return loadAdminAuthRecord()?.sessionEpoch ?? 1;
}

export function setupInitialAdminPassword(password: string, actorEmail = "owner@local"): AdminAuthRecord {
  if (loadAdminAuthRecord()) {
    throw Object.assign(new Error("Mật khẩu Admin đã được thiết lập trước đó."), { statusCode: 409 });
  }
  if (!password || password.length < 8) {
    throw Object.assign(new Error("Mật khẩu Admin phải có ít nhất 8 ký tự."), { statusCode: 400 });
  }
  const record: AdminAuthRecord = {
    passwordHash: hashAdminPassword(password),
    sessionEpoch: 1,
    updatedAt: new Date().toISOString(),
    updatedBy: actorEmail,
  };
  saveAdminAuthRecord(record);
  return record;
}

export function changeAdminPassword(params: {
  currentPassword?: string;
  newPassword: string;
  bypassCurrentCheck?: boolean; // Only true when verified Firebase Owner resets
  actorEmail: string;
}): AdminAuthRecord {
  const { currentPassword, newPassword, bypassCurrentCheck, actorEmail } = params;
  if (!newPassword || newPassword.length < 8) {
    throw Object.assign(new Error("Mật khẩu mới phải có ít nhất 8 ký tự."), { statusCode: 400 });
  }
  const existing = loadAdminAuthRecord();
  if (!bypassCurrentCheck) {
    if (!existing) {
      throw Object.assign(new Error("Chưa thiết lập mật khẩu Admin."), { statusCode: 400 });
    }
    if (!currentPassword || !verifyAdminPassword(currentPassword)) {
      throw Object.assign(new Error("Mật khẩu hiện tại không chính xác."), { statusCode: 401 });
    }
  }
  const nextEpoch = (existing?.sessionEpoch || 1) + 1;
  const nextRecord: AdminAuthRecord = {
    passwordHash: hashAdminPassword(newPassword),
    sessionEpoch: nextEpoch,
    updatedAt: new Date().toISOString(),
    updatedBy: actorEmail,
  };
  saveAdminAuthRecord(nextRecord);
  return nextRecord;
}

export function verifyAdminPassword(candidate: string): boolean {
  if (!candidate) return false;
  const record = loadAdminAuthRecord();
  if (record && verifyScryptPassword(candidate, record.passwordHash)) {
    return true;
  }
  // Fallback if running on ephemeral FS with ADMIN_PASSWORD env var
  const envPass = (process.env.ADMIN_PASSWORD || process.env.GITHUB_ADMIN_PASSWORD)?.trim();
  if (!record && envPass && envPass.length >= 8) {
    try {
      const a = Buffer.from(candidate, "utf8");
      const b = Buffer.from(envPass, "utf8");
      return a.length === b.length && timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }
  return false;
}

export function checkLoginRateLimit(ipKey: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  const entry = loginFailures.get(ipKey);
  if (!entry || now > entry.resetAt) return { allowed: true };
  if (entry.count >= MAX_LOGIN_FAILURES) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  return { allowed: true };
}

export function recordLoginFailure(ipKey: string): void {
  const now = Date.now();
  const entry = loginFailures.get(ipKey);
  if (!entry || now > entry.resetAt) {
    loginFailures.set(ipKey, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

export function clearLoginFailures(ipKey: string): void {
  loginFailures.delete(ipKey);
}

export function signAdminSessionToken(email = "admin@xedimocchau.com", epoch = getCurrentSessionEpoch()): string {
  const now = Date.now();
  const payload: AdminSessionPayload = {
    sub: "admin",
    email,
    epoch,
    iat: now,
    exp: now + ADMIN_SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(token: string, epoch = getCurrentSessionEpoch()): AdminSessionPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  try {
    const expectedSig = createHmac("sha256", getSessionSecret()).update(encoded).digest("base64url");
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as AdminSessionPayload;
    if (payload.sub !== "admin") return null;
    if (typeof payload.exp !== "number" || Date.now() > payload.exp) return null;
    if (payload.epoch !== epoch) return null; // Revoked by password change!
    return payload;
  } catch {
    return null;
  }
}

export function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie || "";
  const map: Record<string, string> = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      map[k] = decodeURIComponent(v);
    } catch {
      map[k] = v;
    }
  }
  return map;
}

function isSecureRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
  return proto.includes("https");
}

export function setAdminSessionCookie(req: Request, res: Response, token: string): void {
  const secure = isSecureRequest(req);
  const maxAge = Math.floor(ADMIN_SESSION_TTL_MS / 1000);
  const attrs = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    `Max-Age=${maxAge}`,
    "HttpOnly",
    secure ? "SameSite=None" : "SameSite=Lax",
  ];
  if (secure) {
    attrs.push("Secure");
    attrs.push("Partitioned");
  }
  res.setHeader("Set-Cookie", attrs.join("; "));
}

export function clearAdminSessionCookie(req: Request, res: Response): void {
  const secure = isSecureRequest(req);
  const attrs = [
    `${ADMIN_SESSION_COOKIE}=`,
    "Path=/",
    "Max-Age=0",
    "HttpOnly",
    secure ? "SameSite=None" : "SameSite=Lax",
  ];
  if (secure) {
    attrs.push("Secure");
    attrs.push("Partitioned");
  }
  res.setHeader("Set-Cookie", attrs.join("; "));
}

/**
 * Verifies Admin session cookie with CSRF protection on state-changing requests.
 * Also performs sliding renewal if session is older than 12h so owner device stays signed in.
 */
export function verifyAdminCookieSession(
  req: Request,
  res?: Response,
  epoch = getCurrentSessionEpoch()
): AdminSessionPayload | null {
  const cookies = parseCookies(req);
  const token = cookies[ADMIN_SESSION_COOKIE];
  if (!token) return null;

  const payload = verifyAdminSessionToken(token, epoch);
  if (!payload) return null;

  // CSRF defense on cookie-authenticated mutations
  const method = req.method.toUpperCase();
  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const hasCustomHeader = req.header("x-admin-session") === "1";
    const origin = req.header("origin");
    const host = req.header("host");
    let originMatchesHost = false;
    if (origin && host) {
      try {
        originMatchesHost = new URL(origin).host === host;
      } catch {
        originMatchesHost = false;
      }
    }
    if (!hasCustomHeader && !originMatchesHost) {
      return null;
    }
  }

  // Sliding renewal so owner stays signed in persistently across days/weeks
  if (res && Date.now() - payload.iat > RENEW_THRESHOLD_MS) {
    const fresh = signAdminSessionToken(payload.email, epoch);
    setAdminSessionCookie(req, res, fresh);
  }

  return payload;
}
