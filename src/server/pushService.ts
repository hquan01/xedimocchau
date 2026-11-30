import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { generateVAPIDKeys, setVapidDetails, sendNotification } from "web-push";
import type { PushSubscriptionRecord } from "../types";

function getDataDir(): string {
  return process.env.QT_DATA_DIR?.trim() || path.join(process.cwd(), ".data");
}

function getVapidFile(): string {
  return path.join(getDataDir(), "vapid-keys.json");
}

function getSubsFile(): string {
  return path.join(getDataDir(), "push-subscriptions.json");
}

interface VapidKeyPair {
  publicKey: string;
  privateKey: string;
  subject: string;
}

let cachedVapid: VapidKeyPair | null = null;
let cachedSubs: PushSubscriptionRecord[] | null = null;

export function getVapidConfig(): VapidKeyPair {
  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  const subject = process.env.VAPID_SUBJECT?.trim() || "mailto:hquansl001@gmail.com";

  if (envPub && envPriv) {
    return { publicKey: envPub, privateKey: envPriv, subject };
  }
  if (cachedVapid) return cachedVapid;

  const vapidFile = getVapidFile();
  try {
    if (fs.existsSync(vapidFile)) {
      const parsed = JSON.parse(fs.readFileSync(vapidFile, "utf8")) as VapidKeyPair;
      if (parsed?.publicKey && parsed?.privateKey) {
        cachedVapid = { ...parsed, subject: parsed.subject || subject };
        return cachedVapid;
      }
    }
    const generated = generateVAPIDKeys();
    const pair: VapidKeyPair = {
      publicKey: generated.publicKey,
      privateKey: generated.privateKey,
      subject,
    };
    fs.mkdirSync(getDataDir(), { recursive: true });
    fs.writeFileSync(vapidFile, JSON.stringify(pair, null, 2), { encoding: "utf8", mode: 0o600 });
    cachedVapid = pair;
    return pair;
  } catch {
    const generated = generateVAPIDKeys();
    cachedVapid = {
      publicKey: generated.publicKey,
      privateKey: generated.privateKey,
      subject,
    };
    return cachedVapid;
  }
}

export function loadPushSubscriptions(): PushSubscriptionRecord[] {
  if (cachedSubs) return cachedSubs;
  try {
    const subsFile = getSubsFile();
    if (fs.existsSync(subsFile)) {
      const parsed = JSON.parse(fs.readFileSync(subsFile, "utf8"));
      if (Array.isArray(parsed)) {
        cachedSubs = parsed;
        return cachedSubs;
      }
    }
  } catch {
    // ignore
  }
  cachedSubs = [];
  return cachedSubs;
}

function savePushSubscriptions(list: PushSubscriptionRecord[]): void {
  cachedSubs = list;
  try {
    fs.mkdirSync(getDataDir(), { recursive: true });
    const subsFile = getSubsFile();
    const tmp = `${subsFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(list, null, 2), { encoding: "utf8", mode: 0o600 });
    fs.renameSync(tmp, subsFile);
  } catch (err) {
    console.warn("[PushService] Failed saving subscriptions:", (err as Error)?.message);
  }
}

export function resetPushServiceForTest(): void {
  cachedSubs = [];
  cachedVapid = null;
  try {
    if (fs.existsSync(getSubsFile())) fs.unlinkSync(getSubsFile());
  } catch {
    // ignore
  }
}

export function upsertPushSubscription(params: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  deviceLabel?: string;
  userAgent?: string;
}): PushSubscriptionRecord {
  const list = [...loadPushSubscriptions()];
  const nowIso = new Date().toISOString();
  const idx = list.findIndex((s) => s.endpoint === params.endpoint);

  if (idx >= 0) {
    const updated: PushSubscriptionRecord = {
      ...list[idx],
      keys: params.keys,
      deviceLabel: params.deviceLabel?.trim() || list[idx].deviceLabel,
      userAgent: params.userAgent || list[idx].userAgent,
      disabledReason: undefined,
    };
    list[idx] = updated;
    savePushSubscriptions(list);
    return updated;
  }

  const record: PushSubscriptionRecord = {
    id: `push_${Date.now()}_${randomBytes(3).toString("hex")}`,
    endpoint: params.endpoint,
    keys: params.keys,
    deviceLabel: params.deviceLabel?.trim() || "Thiết bị Admin",
    userAgent: params.userAgent,
    createdAt: nowIso,
  };
  list.push(record);
  savePushSubscriptions(list);
  return record;
}

export function removePushSubscription(endpointOrId: string): boolean {
  const list = loadPushSubscriptions();
  const next = list.filter((s) => s.endpoint !== endpointOrId && s.id !== endpointOrId);
  if (next.length === list.length) return false;
  savePushSubscriptions(next);
  return true;
}

export interface AdminPushPayload {
  title: string;
  message: string;
  tag?: string;
  requireInteraction?: boolean;
  url?: string;
  metadata?: Record<string, unknown>;
}

export async function sendAdminWebPush(payload: AdminPushPayload): Promise<{
  attempted: number;
  sent: number;
  failed: number;
  removedExpired: number;
}> {
  const subs = loadPushSubscriptions();
  if (subs.length === 0) {
    return { attempted: 0, sent: 0, failed: 0, removedExpired: 0 };
  }

  const vapid = getVapidConfig();
  setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey);

  const body = JSON.stringify({
    title: payload.title,
    message: payload.message,
    tag: payload.tag || "qt-admin-alert",
    requireInteraction: Boolean(payload.requireInteraction),
    url: payload.url || "/admin",
    metadata: payload.metadata || {},
  });

  let sent = 0;
  let failed = 0;
  let removedExpired = 0;
  const remaining: PushSubscriptionRecord[] = [];
  const nowIso = new Date().toISOString();

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: sub.keys,
          },
          body,
          { TTL: 3600 }
        );
        sent += 1;
        remaining.push({ ...sub, lastSuccessAt: nowIso, disabledReason: undefined });
      } catch (err: any) {
        const statusCode = Number(err?.statusCode || 0);
        if (statusCode === 404 || statusCode === 410) {
          removedExpired += 1;
        } else {
          failed += 1;
          remaining.push({
            ...sub,
            disabledReason: String(err?.message || `HTTP ${statusCode || "error"}`).slice(0, 120),
          });
        }
      }
    })
  );

  savePushSubscriptions(remaining);
  return { attempted: subs.length, sent, failed, removedExpired };
}
