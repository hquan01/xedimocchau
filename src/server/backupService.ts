import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import type { BackupSnapshotMetadata } from "../types";

function getDataDir(): string {
  return process.env.QT_DATA_DIR?.trim() || path.join(process.cwd(), ".data");
}

function getBackupDir(): string {
  return path.join(getDataDir(), "backups");
}

export interface BackupSnapshotFile {
  schemaVersion: 2;
  metadata: BackupSnapshotMetadata;
  data: Record<string, any>;
}

export interface BackupPreviewDiff {
  snapshot: BackupSnapshotMetadata;
  liveCounts: BackupSnapshotMetadata["counts"];
  snapshotCounts: BackupSnapshotMetadata["counts"];
  warnings: string[];
}

export function getGitHubBackupConfig() {
  const token = process.env.GITHUB_BACKUP_TOKEN?.trim() || "";
  const repo = process.env.GITHUB_BACKUP_REPO?.trim() || "";
  const branch = process.env.GITHUB_BACKUP_BRANCH?.trim() || "backups";
  return {
    configured: Boolean(token && repo),
    repo,
    branch,
    hasToken: Boolean(token),
  };
}

function countStoreEntities(data: Record<string, any>): BackupSnapshotMetadata["counts"] {
  const objCount = (v: unknown) => (v && typeof v === "object" ? Object.keys(v as object).length : 0);
  const arrOrObjCount = (v: unknown) => (Array.isArray(v) ? v.length : objCount(v));
  return {
    bookings: objCount(data.bookings),
    transactions: arrOrObjCount(data.transactions),
    debts: arrOrObjCount(data.debts),
    tripOps: objCount(data.tripOps),
    vehicles: objCount(data.vehicles),
    drivers: objCount(data.drivers),
    coupons: objCount(data.coupons),
    customerNotes: objCount(data.customerNotes),
    reservedCredits: objCount(data.reservedCredits),
  };
}

function sanitizeSnapshotId(rawId: string): string {
  return rawId.replace(/[^a-zA-Z0-9_\-.]/g, "");
}

async function pushSnapshotToGitHub(
  snapshot: BackupSnapshotFile
): Promise<{ synced: boolean; path?: string; error?: string }> {
  const token = process.env.GITHUB_BACKUP_TOKEN?.trim();
  const repo = process.env.GITHUB_BACKUP_REPO?.trim();
  const branch = process.env.GITHUB_BACKUP_BRANCH?.trim() || "backups";
  if (!token || !repo) {
    return {
      synced: false,
      error: "Chưa cấu hình GITHUB_BACKUP_TOKEN / GITHUB_BACKUP_REPO trên máy chủ (đang lưu bản cục bộ).",
    };
  }

  const ym = snapshot.metadata.createdAt.slice(0, 7);
  const filePath = `backups/${ym}/${snapshot.metadata.id}.json`;
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}`;

  try {
    const contentBase64 = Buffer.from(JSON.stringify(snapshot, null, 2), "utf8").toString("base64");
    const resp = await fetch(url, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "User-Agent": "QT-Limousine-Backup-Service/1.0",
      },
      body: JSON.stringify({
        message: `chore(backup): ${snapshot.metadata.reason} snapshot ${snapshot.metadata.id}`,
        content: contentBase64,
        branch,
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      return {
        synced: false,
        path: filePath,
        error: `GitHub API HTTP ${resp.status}: ${errText.slice(0, 140)}`,
      };
    }

    return { synced: true, path: filePath };
  } catch (err: any) {
    return {
      synced: false,
      path: filePath,
      error: String(err?.message || "Lỗi kết nối GitHub API").slice(0, 140),
    };
  }
}

export async function createVersionedBackup(params: {
  storeData: Record<string, any>;
  reason: BackupSnapshotMetadata["reason"];
  createdBy: string;
  syncToGitHub?: boolean;
}): Promise<BackupSnapshotFile> {
  const { storeData, reason, createdBy, syncToGitHub = true } = params;
  const nowIso = new Date().toISOString();
  const safeStamp = nowIso.replace(/[:.]/g, "-");
  const prefix = reason === "pre_restore" ? "pre-restore" : reason === "daily_scheduled" ? "daily" : "manual";
  const id = `${prefix}-${safeStamp}-${randomBytes(3).toString("hex")}`;

  const clonedData = JSON.parse(JSON.stringify(storeData));
  const metadata: BackupSnapshotMetadata = {
    id,
    createdAt: nowIso,
    createdBy,
    reason,
    githubSynced: false,
    counts: countStoreEntities(clonedData),
  };

  const snapshot: BackupSnapshotFile = {
    schemaVersion: 2,
    metadata,
    data: clonedData,
  };

  if (syncToGitHub) {
    const gh = await pushSnapshotToGitHub(snapshot);
    snapshot.metadata.githubSynced = gh.synced;
    snapshot.metadata.githubPath = gh.path;
    snapshot.metadata.githubError = gh.error;
  }

  const backupDir = getBackupDir();
  fs.mkdirSync(backupDir, { recursive: true });
  const filePath = path.join(backupDir, `${id}.json`);
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), { encoding: "utf8", mode: 0o600 });
  fs.renameSync(tmpPath, filePath);

  return snapshot;
}

export function listLocalBackups(): BackupSnapshotMetadata[] {
  const backupDir = getBackupDir();
  if (!fs.existsSync(backupDir)) return [];
  const files = fs.readdirSync(backupDir).filter((f) => f.endsWith(".json"));
  const list: BackupSnapshotMetadata[] = [];

  for (const file of files) {
    try {
      const raw = JSON.parse(fs.readFileSync(path.join(backupDir, file), "utf8")) as BackupSnapshotFile;
      if (raw?.metadata?.id) {
        list.push(raw.metadata);
      }
    } catch {
      // skip invalid file
    }
  }

  return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function readBackupSnapshot(rawId: string): BackupSnapshotFile | null {
  const id = sanitizeSnapshotId(rawId);
  if (!id) return null;
  const filePath = path.join(getBackupDir(), `${id}.json`);
  if (!fs.existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as BackupSnapshotFile;
    if (!parsed || !parsed.data || !parsed.metadata) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function previewBackupAgainstLive(
  snapshot: BackupSnapshotFile,
  liveStoreData: Record<string, any>
): BackupPreviewDiff {
  const liveCounts = countStoreEntities(liveStoreData);
  const snapshotCounts = countStoreEntities(snapshot.data);
  const warnings: string[] = [];

  if (snapshotCounts.bookings < liveCounts.bookings) {
    warnings.push(
      `Bản sao lưu có ${snapshotCounts.bookings} vé, ít hơn dữ liệu hiện tại (${liveCounts.bookings} vé). Khôi phục sẽ đưa danh sách vé về mốc này.`
    );
  }
  if (snapshotCounts.transactions < liveCounts.transactions) {
    warnings.push(
      `Bản sao lưu có ${snapshotCounts.transactions} giao dịch tài chính, ít hơn hiện tại (${liveCounts.transactions} giao dịch).`
    );
  }
  if (snapshotCounts.debts < liveCounts.debts) {
    warnings.push(
      `Bản sao lưu có ${snapshotCounts.debts} khoản công nợ, ít hơn hiện tại (${liveCounts.debts} khoản).`
    );
  }
  warnings.push(
    "Hệ thống sẽ tự động tạo bản sao lưu an toàn (pre-restore snapshot) cho dữ liệu hiện tại ngay trước khi ghi đè."
  );

  return {
    snapshot: snapshot.metadata,
    liveCounts,
    snapshotCounts,
    warnings,
  };
}

export function validateRestorePayload(candidate: any): { valid: boolean; data?: Record<string, any>; error?: string } {
  const data = candidate?.data && typeof candidate.data === "object" ? candidate.data : candidate;
  if (!data || typeof data !== "object") {
    return { valid: false, error: "File sao lưu không phải JSON hợp lệ." };
  }
  if (typeof data.bookings !== "object" || data.bookings === null) {
    return { valid: false, error: "File sao lưu thiếu trường dữ liệu vé (bookings)." };
  }
  if (typeof data.limousineConfig !== "object" || data.limousineConfig === null) {
    return { valid: false, error: "File sao lưu thiếu cấu hình giá/vận hành (limousineConfig)." };
  }
  return { valid: true, data };
}

export function hasDailyBackupForVnDate(vnYmd: string): boolean {
  const backups = listLocalBackups();
  return backups.some(
    (b) => b.reason === "daily_scheduled" && b.createdAt.slice(0, 10) === vnYmd
  );
}
