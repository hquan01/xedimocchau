import {isFutureBookingDeparture} from "../lib/newBookingAlert";
import {EXPLORE_SEO_GROUPS,exploreSeoPath,mapExploreGroup,editorialExploreGroup,categoryItems,indexableExploreGroups,type ExploreSeoItem} from "../lib/exploreSeo";
import {EXPLORE_DETAIL_KEYS,validExploreDetails} from "../lib/exploreDetails";
import {parseTrafficSnapshot} from "../lib/trafficSnapshot";
import {LOCAL_SEO_ORG,publicContentSeo,localSeoGraph,editorialSeo,editorialPath,editorialSlug} from "../lib/localSeo";
import {getLifecyclePageMetrics,getSearchConsoleReport,submitSearchConsoleSitemap,searchConsoleError,oauthConfigured,newOAuthState,validOAuthState,oauthAuthorizationUrl,exchangeOAuthCode,clearSearchConsoleCache} from "./searchConsole";
import {businessAnalytics} from "../lib/businessAnalytics";
import {normalizeMarketingAttribution,campaignSummary} from "../lib/marketingAttribution";
import {inspectBackupEnvelope} from "./verifiedBackup";
import {INITIAL_ARTICLES} from "../data/articles";
import {INITIAL_DESTINATIONS} from "../data/destinations";
import {INITIAL_ECOSYSTEM} from "../data/ecosystem";
import {NEW_TRAVEL_GUIDES} from "../data/travelGuides";
import {SEO_ARTICLE_SLUGS,articleSeoFields,conflictingArticlePath} from "../lib/articleSeo";
import {renderArticleStory} from "../lib/articleStoryHtml";
import {articleMedia} from "../lib/articleMedia";
import {contentPerformance} from "../lib/contentPerformance.js";
import {draftImportRows,sameDraftTitle} from "../lib/draftImport.js";
import {normalizeContentArticleId,articleBookingSummary,sourceTotals} from "../lib/contentAttribution.js";
import {MAGAZINE_PATH,magazineCollections} from "../lib/editorialMagazine.js";
import {collectArticleReferences} from "../lib/articleReferences.js";
import {publicManagedRows} from "../lib/managedVisibility";
import {universalRelated,publicSchemaType} from "../lib/universalSeo";
import {planAutoSeo,applyAutoSeo} from "../lib/autoArticleSeo";
import {selectRelatedArticles} from "../lib/relatedArticleSeo";
import {safeSearchHref,type TravelSearchItem} from "../lib/travelSearch";
import {auditSeoEntries,uniqueSitemapEntries,type SeoAuditEntry} from "../lib/seoAudit";
import {isFutureTripTime,validTripDay} from "../lib/bookingDraft";
import {FALLBACK_SOCIAL_IMAGE,isSocialImageRef,validSocialJpeg} from "../lib/siteAppearance";
import {MAP_CATEGORIES, MAP_BUSINESS, isPublicMapPlace, isIndexableMapPlace, mapPlaceSeoPath} from "../lib/mapSeo";
import {SEO_SERVICE_PAGES, SEO_EXTRA_PAGES} from "../data/seoPages";
import { Router, type Request, type Response, type NextFunction } from "express";
import fs from "node:fs";
import {gzipSync,gunzipSync} from "node:zlib";
import {ECOSYSTEM_KINDS,isEcosystemKind,validEcosystemRows,validPrivateTravelEdit} from "../lib/ecosystemArchive";
import path from "node:path";
import { randomBytes, createHmac, createCipheriv, createDecipheriv, createHash, timingSafeEqual } from "node:crypto";
import { getApps, initializeApp, applicationDefault, cert, type App } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import type {
  AdminAlertItem,
  AdminAuditLogEntry,
  Booking,
  Coupon,
  DebtCategory,
  DebtDirection,
  DebtGroup,
  DebtPaymentEntry,
  DebtRecord,
  Driver,
  FinancialTransaction,
  FinancialTransactionMethod,
  FinancialTransactionType,
  LimousineConfig,
  SharedCarConfig,
  MocChauZoneConfig,
  ReservedDepositCredit,
  TripOperationConfig,
  User,
  VehicleItem,
} from "../types";
import { DEFAULT_LIMOUSINE_CONFIG, DEFAULT_SHARED_CAR_CONFIG, INITIAL_VEHICLES } from "../data/config";
import { INITIAL_DRIVERS } from "../data/drivers";
import { resolveLimousinePrice, resolveSharedCarPrice } from "../lib/pricing";
import {
  appendStatusHistory,
  formatTicketCode,
  isHoldingSeats,
  normalizeBookingStatus,
  normalizeCharterVehicleLabel,
} from "../lib/bookingStatus";
import {
  DEFAULT_MOC_CHAU_ZONES,
  evaluateEndpointSurcharge,
  HANOI_FIXED_HUB,
  type EndpointSelection,
} from "../lib/surcharge";
import { evaluateCancelPolicy, toVietnamDateYYYYMMDD } from "../lib/cancelPolicy";
import { allocateDepositPayment, getRequiredDeposit } from "../lib/roundTripPayment";
import { normalizePhoneKey, type CustomerProfileNoteRecord } from "../lib/customerProfiles";
import { OWNER_EMAILS } from "../lib/simpleAuth";
import {couponDecision} from "../lib/couponEligibility";
import { STATIC_BANK_INFO } from "../lib/vietqrStatic";
import {
  buildRevenueSeries,
  buildTripReconciliationRows,
  computeBookingLedgerBreakdown,
  computeFinancialOverview,
  summarizeDebts,
  type FinanceFilterOptions,
  type ReportPeriodFilter,
} from "../lib/financialReconciliation";
import {
  parseCookies,
  hashAdminPassword,
  verifyScryptPassword,
  loadAdminAuthRecord,
  getCurrentSessionEpoch,
  type AdminAuthRecord,
  checkLoginRateLimit,
  clearAdminSessionCookie,
  clearLoginFailures,
  isAdminPasswordConfigured,
  recordLoginFailure,
  setAdminSessionCookie,
  setupInitialAdminPassword,
  signAdminSessionToken,
  verifyAdminCookieSession,
  verifyAdminPassword,
} from "./adminSecurity";
import type {AdminPushPayload} from "./pushService";
import {initializeWallet,reconcileWallet,redeemWalletVoucher,walletBalance,walletSummary,type MemberWallet} from "./memberWallet";
import {makePushKeys,makeSubscription,deliverPush,type DurablePushState,type PushKeys} from "./durablePush";
import {
  createVersionedBackup,
  getGitHubBackupConfig,
  hasDailyBackupForVnDate,
  listLocalBackups,
  previewBackupAgainstLive,
  readBackupSnapshot,
  validateRestorePayload,
} from "./backupService";

export const bookingRouter = Router();

const DEFAULT_SCHEDULES_HN_MC = [
  "06:00", "06:30", "07:00", "07:30", "08:00", "08:30", "09:00", "16:00", "17:00", "18:00", "19:00",
];
const DEFAULT_SCHEDULES_MC_HN = [
  "11:00", "13:00", "13:30", "14:00", "14:30", "15:00", "15:30", "16:00", "16:30", "17:00", "17:30", "18:00",
];

const HOLD_DURATION_MS = 10 * 60 * 1000;

function getStoreDir(): string {
  return process.env.QT_DATA_DIR?.trim() || path.join(process.cwd(), ".data");
}

function getStoreFile(): string {
  return path.join(getStoreDir(), "booking-engine.json");
}

export interface DailyWorkItem {id:string; title:string; detail:string; time:string; done:boolean; hidden?:boolean; manual?:boolean; updatedAt?:string}
type TicketPayer={name:string;kind:"ctv"|"homestay"|"other"};
interface BookingEngineStore {
  ticketPayers?:Record<string,TicketPayer>;
  ticketPayerDirectory?:Record<string,TicketPayer>;
  ticketAddressOverrides?:Record<string,{scope:string;name:string;hidden:boolean}>;
  bookingCreateReceipts?:Record<string,BookingCreateReceipt>;
  adminAuth?: AdminAuthRecord;
  durablePush: DurablePushState;
  dailyWork: Record<string,Record<string,DailyWorkItem>>;
  memberWallets: Record<string,MemberWallet>;
  pushScheduleSent:Record<string,string>;
  adminAlertState:Record<string,{read?:boolean;hidden?:boolean;at:string}>;
  serviceRequests:Record<string,ServiceOrder>;
  mapPlaces?: TravelMapPlace[];
  mapRevision?: number;
  managedTravel?: Record<string,Record<string,any>>;
  ticketSequences: Record<string, number>; // keyed by YYYYMMDD in VN time
  bookings: Record<string, Booking>;
  tripOps: Record<string, TripOperationConfig>;
  vehicles: Record<string, VehicleItem>;
  drivers: Record<string, Driver>;
  customerNotes: Record<string, CustomerProfileNoteRecord>;
  memberProfiles: Record<string, Partial<User>>;
  verifiedMemberPhones: Record<string,{phone:string;verifiedAt:string;verifiedBy:string}>;
  memberAccountStates:Record<string,{locked?:boolean;deletionRequestedAt?:string;passwordResetAt?:string}>;
  reservedCredits: Record<string, ReservedDepositCredit>;
  coupons: Record<string, Coupon>;
  couponsManaged?:boolean;
  limousineConfig: LimousineConfig;
  sharedCarConfig: SharedCarConfig;
  usedTransactionCodes: Record<string, string[]>; // normalized txCode -> bookingIds
  transactions: FinancialTransaction[];
  debts: DebtRecord[];
  auditLogs: AdminAuditLogEntry[];
}

function createInitialStore(): BookingEngineStore {
  const vehicles: Record<string, VehicleItem> = {};
  for (const v of INITIAL_VEHICLES) {
    vehicles[v.id] = { ...v };
  }
  const drivers: Record<string, Driver> = {};
  for (const d of INITIAL_DRIVERS) {
    drivers[d.id] = { ...d, isHidden: Boolean(d.isHidden) };
  }
  return {
    durablePush:{subscriptions:[]},
    dailyWork: {},
    memberWallets:{},
    pushScheduleSent:{},
    adminAlertState:{},
    serviceRequests:{},
    mapPlaces:[],
    mapRevision:0,
    managedTravel:{},
    ticketSequences: {},
    bookings: {},
    tripOps: {},
    vehicles,
    drivers,
    customerNotes: {},
    memberProfiles: {},
    verifiedMemberPhones: {},
    memberAccountStates:{},
    reservedCredits: {},
    coupons: {},
    limousineConfig: {
      ...DEFAULT_LIMOUSINE_CONFIG,
      mocChauZones: DEFAULT_MOC_CHAU_ZONES,
      staticQrUrl: STATIC_BANK_INFO.staticQrPath,
    },
    sharedCarConfig: { ...DEFAULT_SHARED_CAR_CONFIG },
    usedTransactionCodes: {},
    transactions: [],
    debts: [],
    auditLogs: [],
  };
}

let storeCache: BookingEngineStore | null = null;
let storeQueue: Promise<unknown> = Promise.resolve();

function loadStoreFromDisk(): BookingEngineStore {
  if (storeCache) return storeCache;
  const storeFile = getStoreFile();
  try {
    if (fs.existsSync(storeFile)) {
      const raw = fs.readFileSync(storeFile, "utf8");
      const parsed = JSON.parse(raw) as Partial<BookingEngineStore>;
      const base = createInitialStore();
      storeCache = {
        ...base,
        ...parsed,
        vehicles: parsed.vehicles && Object.keys(parsed.vehicles).length > 0 ? parsed.vehicles : base.vehicles,
        drivers: parsed.drivers && Object.keys(parsed.drivers).length > 0 ? parsed.drivers : base.drivers,
        limousineConfig: {
          ...base.limousineConfig,
          ...(parsed.limousineConfig || {}),
          mocChauZones: parsed.limousineConfig?.mocChauZones || DEFAULT_MOC_CHAU_ZONES,
        },
        sharedCarConfig: { ...base.sharedCarConfig, ...(parsed.sharedCarConfig || {}) },
        usedTransactionCodes: parsed.usedTransactionCodes || {},
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        debts: Array.isArray(parsed.debts) ? parsed.debts : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
      };
      return storeCache;
    }
  } catch (err) {
    console.warn("[BookingEngine] Failed reading store from disk, creating clean state:", err);
  }
  storeCache = createInitialStore();
  return storeCache;
}

function saveStoreToDisk(store: BookingEngineStore): void {
  // Vercel serverless filesystems are read-only outside /tmp. Production data is
  // persisted in the encrypted GitHub data repository below, not in the bundle.
  if (process.env.VERCEL) return;
  const storeDir = getStoreDir();
  const storeFile = getStoreFile();
  fs.mkdirSync(storeDir, { recursive: true });
  const tmpFile = `${storeFile}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmpFile, storeFile);
}

function appendAuditLog(
  store: BookingEngineStore,
  entry: Omit<AdminAuditLogEntry, "id" | "at">
): void {
  store.auditLogs.unshift({
    id: `audit_${Date.now()}_${randomBytes(3).toString("hex")}`,
    at: new Date().toISOString(),
    ...entry,
  });
  if (store.auditLogs.length > 500) {
    store.auditLogs = store.auditLogs.slice(0, 500);
  }
}

/**
 * In-process async mutex queue ensuring atomic check-and-lock operations
 * for concurrent seat holds, sequential ticket code numbering, and payment confirmation.
 */
export async function withStoreLock<T>(
  fn: (store: BookingEngineStore) => Promise<T> | T
): Promise<T> {
  const run = storeQueue.then(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      // Refresh the durable snapshot before every mutation so separate Vercel
      // instances do not allocate the same ticket sequence from stale memory.
      const snapshot = process.env.VERCEL ? await readEncryptedGitHubStore() : null;
      const store = snapshot ? snapshot.store : loadStoreFromDisk();
      const result = await fn(store);
      // Reconcile only migrated wallets. Every booking mutation and manual linkage is atomic with rewards.
      reconcileAllWallets(store);
      try {
        if (process.env.VERCEL) {
          await saveEncryptedGitHubStore(store, snapshot?.sha);
        } else {
          saveStoreToDisk(store);
        }
        storeCache = store;
        return result;
      } catch (err: any) {
        if (err?.code !== "GITHUB_STORE_CONFLICT" || attempt === 2) throw err;
      }
    }
    throw new Error("Không thể đồng bộ dữ liệu đặt vé. Vui lòng thử lại.");
  });
  storeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}


type BookingCreateReceipt={fingerprint:string;ids:string[];expiresAt:number};
const BOOKING_CREATE_RETRY_MS=60*60*1000;
// The unpredictable retry key is a bearer secret, never saved in plaintext.
// Bind it to the exact request and authenticated identity. The receipt and tickets
// are committed atomically by the existing optimistic GitHub store lock.
function bookingCreateRetry(req:Request,user:VerifiedAuthUser|null){
 const raw=req.header("Idempotency-Key");
 if(!raw)return null; // Legacy clients remain compatible.
 const m=/^(\d{13})\.([a-f0-9]{64})$/.exec(raw);
 const now=Date.now();
 if(!m||Number(m[1])>now+300000||Number(m[1])+BOOKING_CREATE_RETRY_MS<=now)throw Object.assign(Error("Mã gửi lại không hợp lệ hoặc hết hạn. Tra cứu vé trước khi tạo yêu cầu mới."),{statusCode:409});
 return {key:createHash("sha256").update(raw).digest("hex"),fingerprint:createHash("sha256").update(JSON.stringify([req.path,user?.uid||"",req.body])).digest("hex"),expiresAt:Number(m[1])+BOOKING_CREATE_RETRY_MS};
}
type BookingCreateRetry=ReturnType<typeof bookingCreateRetry>;
function readBookingCreateReceipt(store:BookingEngineStore,retry:BookingCreateRetry):Booking[]|null{
 if(!retry)return null;
 const row=store.bookingCreateReceipts?.[retry.key];
 if(!row)return null;
 if(row.fingerprint!==retry.fingerprint)throw Object.assign(Error("Yêu cầu gửi lại khác nội dung ban đầu. Kiểm tra vé trước khi đặt lại."),{statusCode:409});
 const bookings=row.ids.map(id=>store.bookings[id]);
 if(bookings.some(b=>!b))throw Object.assign(Error("Không tìm thấy đủ vé đã tạo. Vui lòng liên hệ nhà xe."),{statusCode:409});
 return bookings;
}
async function withBookingCreateRetry(retry:BookingCreateRetry,create:(store:BookingEngineStore)=>Booking[]){
 return withStoreLock(store=>{
  const existing=readBookingCreateReceipt(store,retry);
  if(existing)return {bookings:existing,replayed:true};
  if(retry){
   const rows=store.bookingCreateReceipts||={};
   for(const [id,row] of Object.entries(rows))if(row.expiresAt<=Date.now())delete rows[id];
   if(Object.keys(rows).length>=250)throw Object.assign(Error("Hệ thống đang xử lý nhiều yêu cầu. Tra cứu vé hoặc thử lại sau."),{statusCode:429});
  }
  const bookings=create(store);
  if(retry)store.bookingCreateReceipts![retry.key]={fingerprint:retry.fingerprint,ids:bookings.map(b=>b.id),expiresAt:retry.expiresAt};
  return {bookings,replayed:false};
 });
}

const GITHUB_STORE_FILE = "github-data/bookings/booking-engine.enc.json";


function getGitHubStoreConfig() {
  const token = process.env.GITHUB_DATA_TOKEN?.trim();
  const repo = process.env.GITHUB_DATA_REPO?.trim();
  const branch = process.env.GITHUB_DATA_BRANCH?.trim() || "main";
  const secret = process.env.GITHUB_DATA_ENCRYPTION_KEY?.trim();
  if (!token || !repo || !secret) throw new Error("Máy chủ chưa cấu hình kho dữ liệu đặt vé an toàn.");
  const key = /^[a-f0-9]{64}$/i.test(secret)
    ? Buffer.from(secret, "hex")
    : Buffer.from(secret, "base64").length === 32
      ? Buffer.from(secret, "base64")
      : createHash("sha256").update(secret).digest();
  return { token, repo, branch, key };
}

function encryptBookingStore(store: BookingEngineStore, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(store), "utf8"), cipher.final()]);
  return JSON.stringify({
    version: 1,
    algorithm: "aes-256-gcm",
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    data: encrypted.toString("base64"),
  });
}

function decryptBookingStore(payloadText: string, key: Buffer): BookingEngineStore {
  const payload = JSON.parse(payloadText) as { version?: number; iv?: string; tag?: string; data?: string };
  if (payload.version !== 1 || !payload.iv || !payload.tag || !payload.data) throw new Error("Dữ liệu đặt vé mã hóa không đúng định dạng.");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(payload.iv, "base64"));
  decipher.setAuthTag(Buffer.from(payload.tag, "base64"));
  const plain = Buffer.concat([decipher.update(Buffer.from(payload.data, "base64")), decipher.final()]).toString("utf8");
  const parsed = JSON.parse(plain) as Partial<BookingEngineStore>;
  const base = createInitialStore();
  return {
    ...base, ...parsed,
    bookings: parsed.bookings || {},
    ticketSequences: parsed.ticketSequences || {},
    tripOps: parsed.tripOps || {},
    vehicles: parsed.vehicles && Object.keys(parsed.vehicles).length ? parsed.vehicles : base.vehicles,
    drivers: parsed.drivers && Object.keys(parsed.drivers).length ? parsed.drivers : base.drivers,
    customerNotes: parsed.customerNotes || {},
    memberProfiles: parsed.memberProfiles || {},
    reservedCredits: parsed.reservedCredits || {},
    coupons: parsed.coupons || {},
    limousineConfig: { ...base.limousineConfig, ...(parsed.limousineConfig || {}), mocChauZones: parsed.limousineConfig?.mocChauZones || DEFAULT_MOC_CHAU_ZONES },
    sharedCarConfig: { ...base.sharedCarConfig, ...(parsed.sharedCarConfig || {}) },
    usedTransactionCodes: parsed.usedTransactionCodes || {},
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    debts: Array.isArray(parsed.debts) ? parsed.debts : [],
    auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
  };
}

async function githubStoreRequest(method: "GET" | "PUT", body?: unknown) {
  const cfg = getGitHubStoreConfig();
  const url = `https://api.github.com/repos/${cfg.repo}/contents/${GITHUB_STORE_FILE}${method === "GET" ? `?ref=${encodeURIComponent(cfg.branch)}` : ""}`;
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      Accept: method === "GET" ? "application/vnd.github.object+json" : "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      "User-Agent": "QT-Limousine-Booking-Engine",
    },
    signal: AbortSignal.timeout(method === "GET" ? 20000 : 12000),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { response, cfg };
}

// Cache only immutable, verified ciphertext; metadata and write locks are always refreshed.
let bookingBlobCache: {repo:string;sha:string;bytes:Buffer} | undefined;
async function decodeGitHubBookingFile(file: { content?: string; sha?: string; size?: number; encoding?: string; type?: string }, cfg: {repo:string;token:string}): Promise<{bytes:Buffer;sha:string}> {
  if (file.type !== 'file' || !file.sha || !/^[a-f0-9]{40}$/i.test(file.sha)) throw new Error('Kho dữ liệu đặt vé thiếu mã phiên bản hợp lệ.');
  let bytes: Buffer;
  if (file.encoding === 'base64' && file.content) {
    bytes = Buffer.from(file.content, 'base64');
  } else if (bookingBlobCache?.repo === cfg.repo && bookingBlobCache.sha === file.sha) {
    bytes = bookingBlobCache.bytes;
  } else {
    // Fetch the immutable blob, not the mutable branch, to preserve the optimistic write lock.
    const blob = await fetch(`https://api.github.com/repos/${cfg.repo}/git/blobs/${file.sha}`, {
      headers: { Authorization: `Bearer ${cfg.token}`, Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'QT-Limousine-Booking-Engine' },
      signal: AbortSignal.timeout(20000),
    });
    if (!blob.ok) throw Object.assign(new Error(`Không đọc được dữ liệu đặt vé (GitHub ${blob.status}).`),{githubStatus:blob.status});
    bytes = Buffer.from(await blob.arrayBuffer());
  }
  if (!bytes.length || (typeof file.size === 'number' && bytes.length !== file.size) || createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex') !== file.sha.toLowerCase()) {
    throw new Error('Kho dữ liệu đặt vé không khớp phiên bản hoặc nội dung bị thiếu.');
  }
  bookingBlobCache = {repo:cfg.repo,sha:file.sha,bytes};
  return { bytes, sha: file.sha };
}

async function readEncryptedGitHubStoreOnce(): Promise<{ store: BookingEngineStore; sha?: string }> {
  const { response, cfg } = await githubStoreRequest('GET');
  // Never initialize an empty production store on a missing/inaccessible data file.
  if (!response.ok) throw Object.assign(new Error(`Không đọc được kho dữ liệu đặt vé (GitHub ${response.status}).`),{githubStatus:response.status});
  const file = await response.json();
  const {bytes,sha} = await decodeGitHubBookingFile(file,cfg);
  return { store: decryptBookingStore(bytes.toString('utf8'), cfg.key), sha };
}
async function readEncryptedGitHubStore(): Promise<{ store: BookingEngineStore; sha?: string }> {
  // Only retry safe reads on transient transport/upstream failures; never repeat an uncertain write.
  try { return await readEncryptedGitHubStoreOnce(); } catch (err: any) {
    const transient = ['TimeoutError','AbortError','TypeError'].includes(err?.name) || [502,503,504].includes(err?.githubStatus);
    if (!transient) throw err;
    console.warn('[BookingEngine] Transient store read failed; retrying once');
    await new Promise(resolve=>setTimeout(resolve,350));
    return await readEncryptedGitHubStoreOnce();
  }
}
async function loadEncryptedGitHubStore(): Promise<BookingEngineStore> {
  return (await readEncryptedGitHubStore()).store;
}
async function saveEncryptedGitHubStore(store: BookingEngineStore, sha?: string): Promise<void> {
  const cfg = getGitHubStoreConfig();
  const content = Buffer.from(encryptBookingStore(store, cfg.key), "utf8").toString("base64");
  const { response } = await githubStoreRequest("PUT", {
    message: "chore(data): save encrypted booking engine state",
    branch: cfg.branch,
    content,
    ...(sha ? { sha } : {}),
  });
  if (!response.ok) {
    const error: any = new Error(`Không lưu được dữ liệu đặt vé an toàn (GitHub ${response.status}).`);
    if (response.status === 409 || response.status === 422) error.code = "GITHUB_STORE_CONFLICT";
    throw error;
  }

}


const requestAuthRecords = new WeakMap<Request, AdminAuthRecord | undefined>();
const requestBookingSnapshots = new WeakMap<Request, BookingEngineStore>();
function requestAdminRecord(req: Request): AdminAuthRecord | undefined {
  return requestAuthRecords.get(req);
}
function requestAdminEpoch(req:Request):number {
  return requestAdminRecord(req)?.sessionEpoch ?? getCurrentSessionEpoch();
}
function checkStoredAdminPassword(password:unknown,record?:AdminAuthRecord):boolean {
  return typeof password==="string" && password.length>0 && password.length<=256 &&
    (record?verifyScryptPassword(password,record.passwordHash):verifyAdminPassword(password));
}
function adminBearerAllowed(req:Request,authTime:unknown):boolean {
  const record=requestAdminRecord(req);
  if(!record)return true;
  return typeof authTime==="number" && Number.isFinite(authTime) &&
    authTime*1000>=Date.parse(record.updatedAt);
}
function backupWithoutCredentials(store:BookingEngineStore) {
  const {adminAuth: _adminAuth,durablePush: _push,...data}=store;
  return data;
}
bookingRouter.use(async (_req: Request, res: Response, next: NextFunction) => {
  try {
    if (process.env.VERCEL && _req.path!=="/cron/cms-migration" && /^\/(bookings|trips|locations|cron|members|admin|push|services|map)(\/|$)/.test(_req.path)) {
      const snapshot = await loadEncryptedGitHubStore();
      requestAuthRecords.set(_req,snapshot.adminAuth);
      requestBookingSnapshots.set(_req,snapshot);
      storeCache = snapshot;
    } else if (!process.env.VERCEL) requestAuthRecords.set(_req,loadStoreFromDisk().adminAuth);
    next();
  } catch (err: any) {
    console.error("[BookingEngine] Persistent store initialization failed:", err?.message || err);
    res.status(503).json({ error: err?.message || "Kho dữ liệu đặt vé hiện chưa sẵn sàng. Vui lòng thử lại." });
  }
});

export function resetStoreForTest(): void {
  storeCache = createInitialStore();
  const storeFile = getStoreFile();
  if (fs.existsSync(storeFile)) {
    try {
      fs.unlinkSync(storeFile);
    } catch {
      // ignore
    }
  }
}

// Optional Firebase Admin mirror when credentials exist
function getFirebaseAdminServices() {
  const secret = process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON?.trim();
  if (!secret && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    return null;
  }
  let app: App | undefined = getApps().find((a) => a.name === "mocchau-booking-engine");
  if (!app) {
    const credential = secret ? cert(JSON.parse(secret)) : applicationDefault();
    app = initializeApp({ credential, projectId: firebaseConfig.projectId }, "mocchau-booking-engine");
  }
  return {
    auth: getAuth(app),
    db: getFirestore(app, firebaseConfig.firestoreDatabaseId),
  };
}

// Separate, encrypted CMS snapshots. Never modify the booking store or overwrite unverified legacy data.
const cmsCache=new Map<string,{data:any,at:number}>();
const cmsPending=new Map<string,Promise<any>>();
const cmsCooldown=new Map<string,number>();
const cmsSiteKeys=["siteName","tagline","logoUrl","heroImageUrl","heroTitle","heroDescription","heroTarget","heroVisible","heroCtaLabel","heroAdvertising","linkVersion","hotline","zaloUrl","messengerUrl","tiles","stories","heroSlides","attractionTickets","featuredMode","featuredPinTarget","featuredPinUntil","featuredTrendingDays","tiktokProfileUrl","tiktokVideoLinks","socialImageUrl","exploreBanners"];
const cmsTravelKeys:Record<string,string[]>={articles:["id","title","excerpt","content","imageUrl","category","categoryLabel","readTime","date","views","likes","saves","isHot","albumImages","isPublished","isDeleted","seoTitle","metaDescription","slug","imageAlt","albumAlts","updatedAt"],destinations:["id","name","image","tag","distance","description","bestTime","tips","isPublished","isDeleted",...EXPLORE_DETAIL_KEYS]};
const cmsGroupKeys=["id","name","description","topic","zaloUrl","iconEmoji","order","isActive","isDeleted","memberCountNote","createdAt","updatedAt"];
function cmsPick(row:any,keys:string[]){return Object.fromEntries(keys.filter(k=>row[k]!==undefined).map(k=>[k,row[k]]));}
function decodeCms(v:any):any{
 if(v.stringValue!==undefined)return v.stringValue;
 if(v.booleanValue!==undefined)return v.booleanValue;
 if(v.integerValue!==undefined)return Number(v.integerValue);
 if(v.doubleValue!==undefined)return v.doubleValue;
 if(v.timestampValue!==undefined)return v.timestampValue;
 if(v.arrayValue)return (v.arrayValue.values||[]).map(decodeCms);
 if(v.mapValue)return decodeCmsFields(v.mapValue.fields);
 return null;
}
function decodeCmsFields(fields:any):any{return Object.fromEntries(Object.entries(fields||{}).map(([k,v])=>[k,decodeCms(v)]));}
async function cmsFileRequest(name:string,method:"GET"|"PUT",body?:any){
 if(!/^(site|community|articles|destinations|managed_articles_v1|managed_explore_v1|managed_destinations_v1|managed_article_part_[a-f0-9]{64}|private_content_lifecycle_v1|private_editorial_search_v1|cms_image_[a-f0-9]{64}|private_gsc_oauth_v1|private_auto_seo_v1)$/.test(name)&&!(name.startsWith("private_ecosystem_")&&isEcosystemKind(name.slice("private_ecosystem_".length))))throw Error("Unknown CMS file");
 const cfg=getGitHubStoreConfig();
 const url="https://api.github.com/repos/"+cfg.repo+"/contents/github-data/cms-v2/"+name+".json"+(method==="GET"?"?ref="+encodeURIComponent(cfg.branch):"");
 return fetch(url,{method,headers:{Authorization:"Bearer "+cfg.token,Accept:"application/vnd.github+json","Content-Type":"application/json","User-Agent":"QT-CMS"},signal:AbortSignal.timeout(10000),...(body?{body:JSON.stringify(body)}:{})});
}
function cmsEncrypt(data:any,compressed=false){
 const iv=randomBytes(12),cipher=createCipheriv("aes-256-gcm",getGitHubStoreConfig().key,iv);
 const raw=Buffer.from(JSON.stringify(data),"utf8");
 const payload=Buffer.concat([cipher.update(compressed?gzipSync(raw):raw),cipher.final()]);
 return JSON.stringify({v:compressed?2:1,iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64"),data:payload.toString("base64")});
}
function cmsDecrypt(raw:string){
 const v=JSON.parse(raw);
 if(v.v!==1&&v.v!==2)throw Error("Unknown CMS version");
 const decipher=createDecipheriv("aes-256-gcm",getGitHubStoreConfig().key,Buffer.from(v.iv,"base64"));
 decipher.setAuthTag(Buffer.from(v.tag,"base64"));
 const plain=Buffer.concat([decipher.update(Buffer.from(v.data,"base64")),decipher.final()]);
 return JSON.parse((v.v===2?gunzipSync(plain,{maxOutputLength:1400000}):plain).toString("utf8"));
}
async function readCmsFile(name:string):Promise<{data:any,sha:string}|null>{
 const r=await cmsFileRequest(name,"GET");if(r.status===404)return null;
 if(!r.ok)throw Error("CMS storage HTTP "+r.status);
 const j=await r.json();if(!j.sha||!j.content)throw Error("Invalid CMS file");
 return {data:cmsDecrypt(Buffer.from(j.content,"base64").toString("utf8")),sha:j.sha};
}
async function writeCmsFile(name:string,data:any,sha?:string){
 const encrypted=cmsEncrypt(data,name.startsWith("private_ecosystem_")||["managed_articles_v1","managed_explore_v1","managed_destinations_v1"].includes(name)||name.startsWith("managed_article_part_")||name==="private_content_lifecycle_v1"||name==="private_editorial_search_v1");
 if(Buffer.byteLength(encrypted)>950000)throw Object.assign(Error("Nội dung vượt giới hạn kho lưu trữ."),{statusCode:400});
 const cfg=getGitHubStoreConfig();
 const r=await cmsFileRequest(name,"PUT",{message:"chore(data): save CMS "+name,branch:cfg.branch,content:Buffer.from(encrypted).toString("base64"),...(sha?{sha}:{})});
 if(!r.ok)throw Object.assign(Error(r.status===409||r.status===422?"Nội dung vừa được thay đổi. Hãy tải lại trước khi lưu.":"Không lưu được kho nội dung."),{statusCode:r.status===409||r.status===422?409:503});
 const j=await r.json();if(!j.content?.sha)throw Error("CMS write not confirmed");return j.content.sha as string;
}
async function readLegacyCms(kind:string){
 const svc=getFirebaseAdminServices();
 if(svc){
  if(kind==="site"){
   const doc=await svc.db.collection("site_content").doc("public").get();
   return {content:doc.exists?cmsPick(doc.data(),cmsSiteKeys):null};
  }
  const collectionName=kind==="articles"?"guide_articles":kind==="destinations"?"destinations":"zalo_groups";
  const snapshot=await svc.db.collection(collectionName).limit(1001).get();
  if(snapshot.size>1000)throw Error("CMS migration exceeds safe document limit");
  const groups=snapshot.docs.map(doc=>cmsPick({...doc.data(),id:doc.id},cmsTravelKeys[kind]||cmsGroupKeys));
  return cmsTravelKeys[kind]?{items:groups}:{groups};
 }
 async function readPublicLegacy(url:string){
  const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
  if(response.status!==403)return response;
  // An API key restriction can reject an otherwise public read. Firestore rules
  // still apply to the keyless request; never grant or bypass access.
  const retry=new URL(url);retry.searchParams.delete("key");
  const fallback=await fetch(retry,{signal:AbortSignal.timeout(8000)});
  if(fallback.status===403||fallback.status===401)throw Error("Firestore từ chối đọc dữ liệu gốc; cần xác thực Firebase Admin");
  return fallback;
 }

 const root="https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(firebaseConfig.projectId)+"/databases/"+encodeURIComponent(firebaseConfig.firestoreDatabaseId||"(default)")+"/documents/";
 const key=encodeURIComponent(firebaseConfig.apiKey);
 if(kind==="site"){
  const r=await readPublicLegacy(root+"site_content/public?key="+key);
  if(r.status===404)return {content:null};
  if(!r.ok)throw Error("Firestore HTTP "+r.status);
  return {content:cmsPick(decodeCmsFields((await r.json()).fields),cmsSiteKeys)};
 }
 const groups:any[]=[];let token="",pages=0;
 const collectionName=kind==="articles"?"guide_articles":kind==="destinations"?"destinations":"zalo_groups";
 do{
  if(++pages>10)throw Error("Community limit");
  const r=await readPublicLegacy(root+collectionName+"?pageSize=100&key="+key+(token?"&pageToken="+encodeURIComponent(token):""));
  if(!r.ok)throw Error("Firestore HTTP "+r.status);
  const j=await r.json();for(const d of j.documents||[]){const g={...decodeCmsFields(d.fields),id:d.name.split("/").pop()};groups.push(cmsPick(g,cmsTravelKeys[kind]||cmsGroupKeys));}token=j.nextPageToken||"";
 }while(token);
 return cmsTravelKeys[kind]?{items:groups}:{groups};
}
// Owner-supplied public community links, recovered independently of Firestore.
const recoveredCommunityGroups=[
  {
    "id": "recovery-zalo-wnjpzwmzhyihnoud3tng",
    "name": "Hỏi Đáp Du Lịch Mộc Châu 24/7",
    "topic": "Hỏi đáp",
    "description": "Hỏi đáp, chia sẻ kinh nghiệm du lịch Mộc Châu.",
    "zaloUrl": "https://zalo.me/g/wnjpzwmzhyihnoud3tng",
    "iconEmoji": "💬",
    "order": 1,
    "isActive": true
  },
  {
    "id": "recovery-zalo-c7qfcn4vzmrhbln6bb8c",
    "name": "Thời Tiết & Mùa Hoa Mộc Châu",
    "topic": "Thời tiết & mùa hoa",
    "description": "Trao đổi thông tin thời tiết và mùa hoa Mộc Châu.",
    "zaloUrl": "https://zalo.me/g/c7qfcn4vzmrhbln6bb8c",
    "iconEmoji": "🌸",
    "order": 2,
    "isActive": true
  },
  {
    "id": "recovery-zalo-phklbjdhsd3fz5dupe5l",
    "name": "Homestay - Khách Sạn - Resort - Villa Mộc Châu",
    "topic": "Lưu trú",
    "description": "Trao đổi thông tin homestay, khách sạn, resort và villa.",
    "zaloUrl": "https://zalo.me/g/phklbjdhsd3fz5dupe5l",
    "iconEmoji": "🏡",
    "order": 3,
    "isActive": true
  },
  {
    "id": "recovery-zalo-83xpib8ldjfkhwd2jqgr",
    "name": "Nhà Hàng & Ăn Uống Mộc Châu",
    "topic": "Ăn uống",
    "description": "Chia sẻ thông tin nhà hàng và ăn uống tại Mộc Châu.",
    "zaloUrl": "https://zalo.me/g/83xpib8ldjfkhwd2jqgr",
    "iconEmoji": "🍲",
    "order": 4,
    "isActive": true
  }
];
function mergeRecoveredCommunity(legacy:any){
 const rows=Array.isArray(legacy?.groups)?[...legacy.groups]:[];
 const normalize=(v:any)=>String(v||"").trim().replace(/\/+$/,"");
 for(const group of recoveredCommunityGroups){
  const index=rows.findIndex(r=>normalize(r.zaloUrl)===normalize(group.zaloUrl));
  if(index>=0){const old=rows[index];rows[index]={...old,...group,id:old.id,isDeleted:false};}
  else rows.push(group);
 }
 return {...legacy,groups:rows};
}
async function loadCms(kind:string,allowLegacy=true){
 // In preview, use read-only legacy fallback; never seed production from preview.
 const production=process.env.VERCEL_ENV==="production";
 let existing:null|{data:any,sha:string}=null;
 try{existing=await readCmsFile(kind);}catch(e){if(production)throw e;}
 if(existing)return existing;
 if(!allowLegacy)throw Error("CMS migration pending");
 const original=await readLegacyCms(kind);
 const legacy=kind==="community"?mergeRecoveredCommunity(original):original;
 if(!production)return {data:legacy,sha:"legacy-readonly"};
 try{return {data:legacy,sha:await writeCmsFile(kind,legacy)};}
 catch(e){const winner=await readCmsFile(kind);if(winner)return winner;throw e;}
}
function validGroupLink(value:any){
 if(typeof value!=="string")return false;
 try{const u=new URL(value.trim());return u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&((u.hostname==="zalo.me"&&/^\/g\/[^/]+\/?$/.test(u.pathname))||(["facebook.com","www.facebook.com","m.facebook.com","web.facebook.com"].includes(u.hostname)&&(/^\/groups\/[^/]+\/?/.test(u.pathname)||/^\/share\/g\/[^/]+\/?$/.test(u.pathname))));}catch{return false;}
}
function safeCmsImage(value:any){return typeof value==="string"&&(value.startsWith("/")&&!value.startsWith("//")&&!value.includes("\\")||/^https:\/\//i.test(value)||/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(value)&&value.length<=170000);}
function validSiteCms(data:any){
 if(!data||typeof data!=="object"||!Array.isArray(data.tiles)||!Array.isArray(data.stories)||data.heroSlides!==undefined&&!Array.isArray(data.heroSlides))return false;
 if(!safeCmsImage(data.logoUrl)||!safeCmsImage(data.heroImageUrl)||data.socialImageUrl&&!safeCmsImage(data.socialImageUrl))return false;
 if(data.exploreBanners!==undefined&&(!Array.isArray(data.exploreBanners)||data.exploreBanners.length>8||data.exploreBanners.some((b:any)=>!b||!["food","play","stay","transport","combo","shopping","guide","trust"].includes(b.id)||typeof b.visible!=="boolean"||!Number.isInteger(b.order)||b.previewLimit!==undefined&&(!Number.isInteger(b.previewLimit)||b.previewLimit<2||b.previewLimit>8)||typeof b.image!=="string"||b.image&&!safeCmsImage(b.image))||new Set(data.exploreBanners.map((b:any)=>b.id)).size!==data.exploreBanners.length))return false;
 if([...data.stories,...(data.heroSlides||[])].some((r:any)=>!r||typeof r.id!=="string"||!safeCmsImage(r.imageUrl)))return false;
 if((data.heroSlides||[]).some((r:any)=>[r.startDate,r.endDate].some(d=>d!==undefined&&d!==""&&!validTripDay(d))||(r.startDate&&r.endDate&&r.startDate>r.endDate)))return false;
 return Buffer.byteLength(JSON.stringify(data))<=650000;
}
function publicCmsData(kind:string,raw:any){
 if(kind==="site")return {content:raw.content};
 if(cmsTravelKeys[kind])return {items:(raw.items||[]).map((r:any)=>r.isDeleted||r.isPublished===false?{id:r.id,isDeleted:true}:cmsPick(r,cmsTravelKeys[kind]))};
 return {groups:(raw.groups||[]).filter((g:any)=>g.isActive===true&&!g.isDeleted&&validGroupLink(g.zaloUrl)).map((g:any)=>cmsPick(g,["id","name","description","topic","zaloUrl","iconEmoji","order","isActive"]))};
}
async function servePublicCms(kind:string,res:Response){
 const hit=cmsCache.get(kind);
 const send=(data:any,stale=false)=>res.set("Cache-Control",stale?"public, max-age=30, s-maxage=120":"public, max-age=30, s-maxage=120, stale-while-revalidate=300, stale-if-error=86400").json({...data,...(stale?{stale:true}:{})});
 const fallback=kind==="site"?{content:null}:kind==="community"?{groups:recoveredCommunityGroups,recovered:true}:{items:[]};
 const fail=()=>hit?send(hit.data,true):res.set("Cache-Control","public, max-age=30, s-maxage=120").json({...fallback,stale:true,migrationPending:true});
 if(hit&&Date.now()-hit.at<120000)return send(hit.data);
 if((cmsCooldown.get(kind)||0)>Date.now())return fail();
 try{let p=cmsPending.get(kind);if(!p){p=loadCms(kind,false);cmsPending.set(kind,p);}const current=await p;const data=publicCmsData(kind,current.data);cmsCache.set(kind,{data,at:Date.now()});return send(data);}
 catch(e){console.warn("Public CMS read failed",kind,(e as Error).message);cmsCooldown.set(kind,Date.now()+300000);return fail();}
 finally{cmsPending.delete(kind);}
}
bookingRouter.get("/public-content/site",(_req,res)=>void servePublicCms("site",res));
bookingRouter.get("/public-content/community",(_req,res)=>void servePublicCms("community",res));
bookingRouter.get("/public-content/articles",(_req,res)=>void servePublicCms("articles",res));
bookingRouter.get("/public-content/destinations",(_req,res)=>void servePublicCms("destinations",res));
// Migrate once, with a verified source. Never fabricate or overwrite existing CMS snapshots.
bookingRouter.get("/cron/cms-migration",async(req,res)=>{
 res.set("Cache-Control","no-store");
 const secret=process.env.CRON_SECRET?.trim()||"",supplied=(req.header("authorization")||"").replace(/^Bearer\s+/i,"");
 if(!secret||Buffer.byteLength(secret)!==Buffer.byteLength(supplied)||!timingSafeEqual(Buffer.from(secret),Buffer.from(supplied)))return res.status(401).json({error:"Unauthorized"});
 if(process.env.VERCEL_ENV!=="production")return res.status(403).end();
 const results=await Promise.all(["site","community","articles","destinations"].map(async kind=>{
  try{const current=await loadCms(kind,true);cmsCache.delete(kind);cmsCooldown.delete(kind);return {kind,ok:true,revision:current.sha};}
  catch(e){console.warn("CMS migration pending",kind,(e as Error).message);return {kind,ok:false};}
 }));
 return res.json({complete:results.every(r=>r.ok),results:results.map(({kind,ok})=>({kind,ok}))});
});
// Owner-controlled, one-time restore from an authenticated Firestore export.
 // No access to bookings or private partner data; existing snapshots are never overwritten.
bookingRouter.get("/admin/cms-restore",async(req,res)=>{
 res.set("Cache-Control","no-store");
 const admin=await requireAdmin(req,res);if(!admin)return;
 if(!OWNER_EMAILS.includes(String(admin.email||"").trim().toLowerCase()))return res.status(403).json({error:"Chỉ chủ sở hữu được khôi phục nội dung."});
 if(process.env.VERCEL_ENV!=="production")return res.status(403).json({error:"Chỉ khôi phục trên Production."});
 try{
  const status=await Promise.all(["articles","destinations","community"].map(async kind=>{
   const existing=await readCmsFile(kind);
   return {kind,exists:!!existing,count:existing?(existing.data.items||existing.data.groups||[]).length:0};
  }));
  return res.json({status});
 }catch{return res.status(503).json({error:"Không kiểm tra được kho lưu trữ. Chưa thay đổi dữ liệu."});}
});
bookingRouter.post("/admin/cms-restore",async(req,res)=>{
 res.set("Cache-Control","no-store");
 const admin=await requireAdmin(req,res);if(!admin)return;
 if(!OWNER_EMAILS.includes(String(admin.email||"").trim().toLowerCase()))return res.status(403).json({error:"Chỉ chủ sở hữu được khôi phục nội dung."});
 if(process.env.VERCEL_ENV!=="production")return res.status(403).json({error:"Chỉ khôi phục trên Production."});
 const {kind,rows}=req.body||{};
 if(!["articles","destinations","community"].includes(kind)||!Array.isArray(rows)||!rows.length||rows.length>1000||Buffer.byteLength(JSON.stringify(rows))>650000)return res.status(400).json({error:"Bản sao lưu không hợp lệ hoặc quá lớn."});
 const keys=cmsTravelKeys[kind]||cmsGroupKeys, seen=new Set<string>();
 for(const row of rows){
  if(!row||typeof row!=="object"||Array.isArray(row)||typeof row.id!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(row.id)||["__proto__","constructor","prototype"].includes(row.id)||seen.has(row.id)||Object.keys(row).some(k=>!keys.includes(k)))return res.status(400).json({error:"Bản ghi không hợp lệ hoặc trùng ID."});
  seen.add(row.id);
  const name=kind==="articles"?row.title:row.name;
  if(typeof name!=="string"||!name.trim()||kind==="articles"&&(!Array.isArray(row.content)||row.content.some((p:any)=>typeof p!=="string"))||kind==="community"&&(!validGroupLink(row.zaloUrl)||typeof row.isActive!=="boolean"))return res.status(400).json({error:"Thiếu tên, nội dung hoặc liên kết nhóm không hợp lệ."});
  for(const key of ["image","imageUrl","albumImages"]){
   if(row[key]===undefined)continue;
   const images=Array.isArray(row[key])?row[key]:[row[key]];
   if(images.some((v:any)=>typeof v!=="string"||v&&(!safeCmsImage(v)||v.startsWith("data:"))))return res.status(400).json({error:"Ảnh cần được lưu vào kho ảnh trước."});
  }
 }
 try{
  const existing=await readCmsFile(kind);
  if(existing)return res.json({kind,status:"existing",count:(existing.data.items||existing.data.groups||[]).length});
  const data=kind==="community"?{groups:rows}:{items:rows};
  try{await writeCmsFile(kind,data);}
  catch(e){const winner=await readCmsFile(kind);if(winner)return res.json({kind,status:"existing",count:(winner.data.items||winner.data.groups||[]).length});throw e;}
  const verified=await readCmsFile(kind);
  if(!verified||JSON.stringify(verified.data)!==JSON.stringify(data))throw Error("Restore verification failed");
  cmsCache.delete(kind);cmsCooldown.delete(kind);
  return res.json({kind,status:"restored",count:rows.length});
 }catch{return res.status(503).json({error:"Không xác minh được khôi phục. Tải lại trạng thái trước khi thử lại; dữ liệu hiện có không bị ghi đè."});}
});

// Private restore: no public route, no booking mutation, no automatic publication.
async function requireEcosystemOwner(req:Request,res:Response){
 const admin=await requireAdmin(req,res);if(!admin)return false;
 if(!OWNER_EMAILS.includes(String(admin.email||"").trim().toLowerCase())){res.status(403).json({error:"Chỉ chủ sở hữu được truy cập kho riêng."});return false;}
 return true;
}
bookingRouter.get("/admin/ecosystem-archive",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireEcosystemOwner(req,res))return;
 try{const status=await Promise.all(ECOSYSTEM_KINDS.map(async kind=>{const file=await readCmsFile("private_ecosystem_"+kind);return {kind,exists:!!file,count:file?file.data.items.length:0};}));return res.json({status});}
 catch{return res.status(503).json({error:"Không kiểm tra được kho riêng. Không thay đổi dữ liệu."});}
});
bookingRouter.get("/admin/ecosystem-archive/:kind",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireEcosystemOwner(req,res))return;
 const kind=req.params.kind;if(!isEcosystemKind(kind))return res.status(404).end();
 try{const file=await readCmsFile("private_ecosystem_"+kind);if(!file)return res.status(404).json({error:"Kho này chưa được khôi phục. Mở Kho dữ liệu du lịch để nhập bản sao lưu."});return res.json({items:file.data.items,revision:file.sha,readOnly:process.env.VERCEL_ENV!=="production"});}
 catch{return res.status(503).json({error:"Không đọc được kho riêng. Tạm khóa chỉnh sửa."});}
});
bookingRouter.post("/admin/ecosystem-archive/:kind",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireEcosystemOwner(req,res))return;
 if(process.env.VERCEL_ENV!=="production")return res.status(403).json({error:"Chỉ ghi trên Production."});
 const kind=req.params.kind;if(!isEcosystemKind(kind))return res.status(404).end();
 const {items,action,revision}=req.body||{};
 if(!["restore","save"].includes(action)||!validEcosystemRows(kind,items)||action==="restore"&&!items.length)return res.status(400).json({error:"Dữ liệu không đúng định dạng hoặc vượt giới hạn."});
 const name="private_ecosystem_"+kind;
 try{
  const current=await readCmsFile(name);
  if(action==="restore"&&current)return res.json({status:"existing",count:current.data.items.length});
  if(action==="save"&&(!current||current.sha!==revision))return res.status(409).json({error:"Dữ liệu đã thay đổi hoặc chưa khôi phục. Tải lại trước khi lưu."});
  if(action==="save"&&(kind==="accommodations"||kind==="tour_combos")&&!validPrivateTravelEdit(kind,current?.data.items,items))return res.status(400).json({error:"Chỉ cho phép sửa thông tin cơ bản; giữ nguyên bản ghi, ảnh, phòng và liên kết."});
  let saved:string;
  try{saved=await writeCmsFile(name,{items},current?.sha);}
  catch(e){if(action==="restore"){const winner=await readCmsFile(name);if(winner)return res.json({status:"existing",count:winner.data.items.length});}throw e;}
  const confirmed=await readCmsFile(name);if(!confirmed||confirmed.sha!==saved||JSON.stringify(confirmed.data.items)!==JSON.stringify(items))throw Error("Archive write not verified");
  return res.json({status:action==="restore"?"restored":"saved",count:items.length,revision:confirmed.sha,items:action==="save"?confirmed.data.items:undefined});
 }catch(e:any){return res.status(e?.statusCode||503).json({error:e?.statusCode?e.message:"Không xác minh được dữ liệu đã lưu. Tải lại trước khi thử lại."});}
});

bookingRouter.get("/admin/cms/:kind",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireAdmin(req,res))return;
 const kind=String(req.params.kind);if(!["site","community","articles","destinations"].includes(kind))return res.status(404).end();
 try{const current=await loadCms(kind);return res.json({...current.data,revision:current.sha,readOnly:process.env.VERCEL_ENV!=="production"});}
 catch(e){const reason=e instanceof Error?e.message:"Lỗi không xác định";console.warn("Admin CMS load failed",kind,reason);return res.status(503).json({error:"Chưa đọc được dữ liệu gốc ("+reason+"). Tạm khóa chỉnh sửa để bảo toàn nội dung."});}
});
bookingRouter.post("/admin/cms/:kind",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireAdmin(req,res))return;
 if(process.env.VERCEL_ENV!=="production")return res.status(403).json({error:"Bản thử nghiệm không được ghi dữ liệu chính thức."});
 const kind=String(req.params.kind);if(kind!=="site"&&kind!=="community")return res.status(404).end();
 try{
  const current=await readCmsFile(kind);
  if(!current)return res.status(409).json({error:"Chưa chuyển được dữ liệu gốc. Không ghi đè."});
  if(typeof req.body?.revision!=="string"||req.body.revision!==current.sha)return res.status(409).json({error:"Nội dung vừa thay đổi. Hãy tải lại."});
  let data:any;
  if(kind==="site"){
   if(!validSiteCms(req.body?.content))return res.status(400).json({error:"Cấu hình hoặc ảnh không hợp lệ."});
   data={content:cmsPick(req.body.content,cmsSiteKeys)};
  }else{
   const changes=req.body?.changes;
   if(!Array.isArray(changes)||changes.length<1||changes.length>150||Buffer.byteLength(JSON.stringify(changes))>150000)return res.status(400).json({error:"Thay đổi nhóm không hợp lệ."});
   const rows=new Map<string,any>((current.data.groups||[]).map((g:any)=>[g.id,g]));
   for(const g of changes){
    if(!g||typeof g.id!=="string"||!/^[-a-zA-Z0-9_]{1,100}$/.test(g.id))return res.status(400).json({error:"Mã nhóm không hợp lệ."});
    const next={...rows.get(g.id),...cmsPick(g,cmsGroupKeys)};
    if(typeof next.name!=="string"||!next.name.trim()||!validGroupLink(next.zaloUrl)||typeof next.isActive!=="boolean")return res.status(400).json({error:"Thông tin nhóm không hợp lệ."});
    rows.set(g.id,next);
   }
   data={groups:[...rows.values()]};
  }
  const revision=await writeCmsFile(kind,data,current.sha);
  cmsCache.delete(kind);cmsCooldown.delete(kind);
  return res.json({...data,revision});
 }catch(e:any){return res.status(e?.statusCode||503).json({error:e?.statusCode?e.message:"Không lưu được dữ liệu. Dữ liệu cũ được giữ nguyên."});}
});
bookingRouter.post("/admin/cms-image",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireAdmin(req,res))return;
 if(process.env.VERCEL_ENV!=="production")return res.status(403).json({error:"Bản thử nghiệm chỉ đọc."});
 const image=req.body?.image;
 if(typeof image!=="string"||image.length>170000||!/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(image))return res.status(400).json({error:"Ảnh không hợp lệ hoặc quá lớn."});
 const id="cms_image_"+createHash("sha256").update(image).digest("hex");
 try{if(!await readCmsFile(id)){try{await writeCmsFile(id,{image});}catch(e){if(!await readCmsFile(id))throw e;}}return res.json({url:"/api/site-media/"+id});}
 catch{return res.status(503).json({error:"Không lưu được ảnh."});}
});

// Stable crawler-visible URL; never fetch arbitrary remote images.
bookingRouter.get("/social-preview",async(_req,res)=>{
 res.set("X-Content-Type-Options","nosniff");
 const fallback=()=>res.set("Cache-Control","public, max-age=0, s-maxage=60").redirect(302,FALLBACK_SOCIAL_IMAGE);
 try{
  const site=await loadCms("site",false);
  const source=site.data.content?.socialImageUrl;
  if(!isSocialImageRef(source))return fallback();
  const image=await readCmsFile(source.slice("/api/site-media/".length));
  const data=image?.data?.image;
  if(!validSocialJpeg(data))return fallback();
  const bytes=Buffer.from(data.slice("data:image/jpeg;base64,".length),"base64");
  if(bytes.length<4||bytes[0]!==0xff||bytes[1]!==0xd8||bytes[bytes.length-2]!==0xff||bytes[bytes.length-1]!==0xd9)return fallback();
  return res.set("Cache-Control","public, max-age=60, s-maxage=120").type("image/jpeg").send(bytes);
 }catch{return res.set("Cache-Control","no-store").redirect(302,FALLBACK_SOCIAL_IMAGE);}
});

// Serve public CMS images independently of the booking data store.
bookingRouter.get("/site-media/:id",async(req:Request,res:Response)=>{
 const id=req.params.id;
 if(typeof id!=="string"||!/^cms_image_[a-f0-9]{64}$/.test(id))return res.status(404).end();
 try{
  let data:unknown;
  if(process.env.VERCEL){try{const file=await readCmsFile(id);data=file?.data?.image;}catch{}}
  const svc=getFirebaseAdminServices();
  if(typeof data==="string"){}else if(svc){data=(await svc.db.collection("configs").doc(id).get()).data()?.image;}
  else{
   const url="https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(firebaseConfig.projectId)+"/databases/"+encodeURIComponent(firebaseConfig.firestoreDatabaseId||"(default)")+"/documents/configs/"+id;
   const response=await fetch(url,{signal:AbortSignal.timeout(8000)});
   if(response.status===404)return res.status(404).end();
   if(!response.ok)throw Error("Image storage unavailable");
   data=(await response.json()).fields?.image?.stringValue;
  }
  if(typeof data!=="string"||data.length>170000)return res.status(404).end();
  if(process.env.VERCEL_ENV==="production"&&createHash("sha256").update(data).digest("hex")===id.slice("cms_image_".length)){try{const existing=await readCmsFile(id);if(!existing)await writeCmsFile(id,{image:data});}catch(e){console.warn("Legacy CMS image archive unavailable",(e as Error).message);}}
  const match=/^data:image\/(webp|jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if(!match)return res.status(404).end();
  const body=Buffer.from(match[2],"base64");
  if(!body.length)return res.status(404).end();
  res.set("Cache-Control","public, max-age=86400, immutable");
  res.set("X-Content-Type-Options","nosniff");
  return res.type("image/"+match[1]).send(body);
 }catch{return res.status(503).set("Cache-Control","no-store").end();}
});

async function mirrorBookingToFirestore(booking: Booking): Promise<void> {
  try {
    const svc = getFirebaseAdminServices();
    if (!svc) return;
    await svc.db.collection("bookings").doc(booking.id).set(booking, { merge: true });
  } catch (err) {
    console.warn("[BookingEngine] Firestore mirror skipped:", (err as Error)?.message);
  }
}

interface VerifiedAuthUser {
  uid: string;
  email: string;
  isAdmin: boolean;
  verifiedPhone?: string;
  createdAt?:number;
  viaAdminCookie?: boolean;
}

async function verifyBearerUser(req: Request): Promise<VerifiedAuthUser | null> {
  const authHeader = req.header("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  try {
    const adminSvc = getFirebaseAdminServices();
    if (adminSvc) {
      const decoded = await adminSvc.auth.verifyIdToken(idToken,true);
      const email = String(decoded.email || "").trim().toLowerCase();
      const isAdmin =
        decoded.admin === true ||
        decoded.operator === true ||
        (decoded.email_verified === true && OWNER_EMAILS.includes(email));
      const verifiedPhone = decoded.phone_number ? normalizePhoneKey(decoded.phone_number) : undefined;
      const account=await adminSvc.auth.getUser(decoded.uid);
      return { uid: decoded.uid, email, isAdmin: isAdmin && adminBearerAllowed(req,decoded.auth_time), verifiedPhone,createdAt:Date.parse(account.metadata.creationTime) };
    }
  } catch {
    // A configured but failing Admin SDK must not bypass revoked or disabled accounts.
    if(process.env.FIREBASE_ADMIN_SERVICE_ACCOUNT_JSON?.trim()||process.env.GOOGLE_APPLICATION_CREDENTIALS)return null;
  }

  // Fallback verification via Firebase IdentityToolkit accounts:lookup (server-side token verification)
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; phoneNumber?: string; emailVerified?: boolean; disabled?:boolean; createdAt?:string; customAttributes?: string }>;
    };
    const u = data.users?.[0];
    if (!u?.localId || u.disabled===true) return null;
    const email = String(u.email || "").trim().toLowerCase();
    let customAdmin = false;
    if (u.customAttributes) {
      try {
        const claims = JSON.parse(u.customAttributes);
        customAdmin = claims?.admin === true || claims?.operator === true;
      } catch {
        // ignore
      }
    }
    const isAdmin = customAdmin || (u.emailVerified === true && OWNER_EMAILS.includes(email));
    const verifiedPhone = u.phoneNumber ? normalizePhoneKey(u.phoneNumber) : undefined;
    // accounts:lookup has validated the exact token; read only its authenticated sign-in timestamp.
    let authTime:unknown;
    try{authTime=JSON.parse(Buffer.from(idToken.split(".")[1],"base64url").toString("utf8")).auth_time;}catch{}
    return { uid: u.localId, email, isAdmin: isAdmin && adminBearerAllowed(req,authTime), verifiedPhone,createdAt:Number(u.createdAt) };
  } catch {
    return null;
  }
}

async function requireAdmin(req: Request, res: Response): Promise<VerifiedAuthUser | null> {
  // 1. Check persistent HttpOnly Admin Session Cookie first
  const cookieSession = verifyAdminCookieSession(req, res, requestAdminEpoch(req));
  if (cookieSession) {
    return {
      uid: "admin_session",
      email: cookieSession.email,
      isAdmin: true,
      viaAdminCookie: true,
    };
  }

  // 2. Fallback to Firebase Owner Bearer token
  const user = await verifyBearerUser(req);
  if (!user) {
    res.status(401).json({ error: "Vui lòng đăng nhập tài khoản quản trị." });
    return null;
  }
  if (!user.isAdmin) {
    res.status(403).json({ error: "Tài khoản này không có quyền quản trị Admin." });
    return null;
  }
  return user;
}

function resolveVerifiedGuestOwner(store:BookingEngineStore,phone:string):string {
  const key=normalizePhoneKey(phone);
  if(!isValidVnPhone(key))return "";
  const owners=Object.entries(store.verifiedMemberPhones||{}).filter(([uid,v])=>v.phone===key&&normalizePhoneKey(store.memberProfiles[uid]?.phone)===key);
  if(owners.length!==1)return "";
  const uid=owners[0][0];
  if(Object.entries(store.memberProfiles).some(([id,p])=>id!==uid&&normalizePhoneKey(p.phone)===key))return "";
  if(Object.values(store.bookings).some(b=>b.userId&&b.userId!==uid&&normalizePhoneKey(b.passengerPhone)===key))return "";
  return uid;
}

export function normalizeRouteLabel(route?: string): string {
  const raw = String(route || "Hà Nội ➔ Mộc Châu").trim();
  if (raw === "MC_HN") return "Mộc Châu ➔ Hà Nội";
  if (raw.includes("Mộc Châu") && raw.indexOf("Mộc Châu") < raw.indexOf("Hà Nội")) {
    return "Mộc Châu ➔ Hà Nội";
  }
  return "Hà Nội ➔ Mộc Châu";
}

export function buildTripKey(travelDate: string, routeSelection: string, departureTime: string): string {
  return `${travelDate.trim()}__${normalizeRouteLabel(routeSelection)}__${departureTime.trim()}`;
}

export function maskUnpublishedDriverInfo(booking: Booking): Booking {
  if (booking.driverPublished) {
    return booking;
  }
  const clone = { ...booking };
  delete clone.driverId;
  delete clone.driverName;
  delete clone.driverPhone;
  delete clone.vehicleId;
  delete clone.vehiclePlate;
  return clone;
}

function getTripDefaultCapacity(store: BookingEngineStore, op?: TripOperationConfig): number {
  if (op && typeof op.capacity === "number" && op.capacity > 0) {
    return op.capacity;
  }
  if (op?.vehicleId && store.vehicles[op.vehicleId]?.capacity) {
    return store.vehicles[op.vehicleId].capacity;
  }
  return 9;
}

export function computeTripSeatMetrics(
  store: BookingEngineStore,
  tripKey: string,
  nowMs = Date.now(),
  candidates?: Booking[]
): {
  tripKey: string;
  capacity: number;
  confirmedSeats: number;
  heldSeats: number;
  remainingSeats: number;
  tripStatus: TripOperationConfig["tripStatus"];
  op?: TripOperationConfig;
  bookings: Booking[];
} {
  const op = store.tripOps[tripKey];
  const capacity = getTripDefaultCapacity(store, op);
  const tripBookings: Booking[] = [];
  let confirmedSeats = 0;
  let heldSeats = 0;

  for (const bk of candidates ?? Object.values(store.bookings)) {
    if (bk.type !== "limousine") continue;
    const key = buildTripKey(
      bk.travelDate || "",
      bk.routeSelection || "Hà Nội ➔ Mộc Châu",
      bk.departureTime || "07:00"
    );
    if (key !== tripKey) continue;
    tripBookings.push(bk);

    const seats = Math.max(1, Number(bk.seatCount || bk.seatNumbers?.length || 1));
    const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
    if (canonical === "confirmed" || canonical === "completed") {
      confirmedSeats += seats;
    } else if (isHoldingSeats(bk, nowMs)) {
      heldSeats += seats;
    }
  }

  const remainingSeats = Math.max(0, capacity - confirmedSeats - heldSeats);
  let tripStatus: TripOperationConfig["tripStatus"] = op?.tripStatus || "open";
  if (tripStatus !== "cancelled" && tripStatus !== "departed") {
    tripStatus = remainingSeats === 0 ? "full" : "open";
  }

  return {
    tripKey,
    capacity,
    confirmedSeats,
    heldSeats,
    remainingSeats,
    tripStatus,
    op,
    bookings: tripBookings,
  };
}

function generateNextTicketCode(store: BookingEngineStore, nowMs = Date.now()): string {
  const vnDateKey = toVietnamDateYYYYMMDD(nowMs);
  const compact = vnDateKey.replace(/-/g, "");
  let currentMax = store.ticketSequences[compact] || 0;
  for (const bk of Object.values(store.bookings)) {
    if (bk.ticketCode && bk.ticketCode.startsWith(`QT${compact}`)) {
      const seqNum = parseInt(bk.ticketCode.slice(10), 10);
      if (Number.isFinite(seqNum) && seqNum > currentMax) {
        currentMax = seqNum;
      }
    }
  }
  const nextSeq = currentMax + 1;
  store.ticketSequences[compact] = nextSeq;
  return formatTicketCode(vnDateKey, nextSeq);
}

async function resolveHanoiRoadDistance(params: {
  address?: string;
  lat?: number;
  lng?: number;
}): Promise<{ distanceKm: number | null; verified: boolean; lat?: number; lng?: number; displayName?: string }> {
  let lat = typeof params.lat === "number" && Number.isFinite(params.lat) ? params.lat : undefined;
  let lng = typeof params.lng === "number" && Number.isFinite(params.lng) ? params.lng : undefined;
  let displayName: string | undefined;

  if ((lat === undefined || lng === undefined) && params.address?.trim()) {
    try {
      const q = `${params.address.trim()}, Hà Nội, Việt Nam`;
      const geoResp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=vn&q=${encodeURIComponent(q)}`,
        {
          headers: { "User-Agent": "QTLimousine-MocChau/1.0 (xedimocchau.com)" },
          signal: AbortSignal.timeout(4500),
        }
      );
      if (geoResp.ok) {
        const list = (await geoResp.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
        if (Array.isArray(list) && list.length > 0) {
          const parsedLat = Number(list[0].lat);
          const parsedLng = Number(list[0].lon);
          if (Number.isFinite(parsedLat) && Number.isFinite(parsedLng)) {
            lat = parsedLat;
            lng = parsedLng;
            displayName = list[0].display_name;
          }
        }
      }
    } catch {
      return { distanceKm: null, verified: false };
    }
  }

  // Ensure coordinates are plausibly inside Greater Hanoi
  if (
    lat === undefined ||
    lng === undefined ||
    lat < 20.65 ||
    lat > 21.45 ||
    lng < 105.3 ||
    lng > 106.15
  ) {
    return { distanceKm: null, verified: false, lat, lng, displayName };
  }

  try {
    const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${HANOI_FIXED_HUB.lng},${HANOI_FIXED_HUB.lat};${lng},${lat}?overview=false`;
    const osrmResp = await fetch(osrmUrl, {
      headers: { "User-Agent": "QTLimousine-MocChau/1.0" },
      signal: AbortSignal.timeout(4500),
    });
    if (!osrmResp.ok) {
      return { distanceKm: null, verified: false, lat, lng, displayName };
    }
    const osrmJson = (await osrmResp.json()) as {
      code?: string;
      routes?: Array<{ distance?: number }>;
    };
    const meters = osrmJson.routes?.[0]?.distance;
    if (osrmJson.code === "Ok" && typeof meters === "number" && Number.isFinite(meters) && meters >= 0) {
      return {
        distanceKm: Number((meters / 1000).toFixed(2)),
        verified: true,
        lat,
        lng,
        displayName,
      };
    }
  } catch {
    return { distanceKm: null, verified: false, lat, lng, displayName };
  }

  return { distanceKm: null, verified: false, lat, lng, displayName };
}

function isValidVnPhone(phone: string): boolean {
  const normalized = normalizePhoneKey(phone);
  return /^0[35789]\d{8}$/.test(normalized);
}

// =========================================================================
// 1. PUBLIC ENDPOINTS: Surcharge calculation, trip availability, booking creation, proof, lookup
// =========================================================================

bookingRouter.post("/locations/calculate-surcharge", async (req: Request, res: Response) => {
  try {
    const { endpoint, seatCount } = req.body as {
      endpoint?: EndpointSelection;
      seatCount?: number;
    };
    if (!endpoint || !endpoint.city || !endpoint.mode) {
      return res.status(400).json({ error: "Thiếu thông tin điểm đón/trả." });
    }
    const store = loadStoreFromDisk();
    const mocChauZone = store.limousineConfig.mocChauZones || DEFAULT_MOC_CHAU_ZONES;

    let verifiedRoadDistanceKm: number | null = null;
    let distanceVerified = false;
    let resolvedCoords: { lat: number; lng: number } | undefined =
      typeof endpoint.lat === "number" && typeof endpoint.lng === "number"
        ? { lat: endpoint.lat, lng: endpoint.lng }
        : undefined;
    let geocodedAddress: string | undefined;

    if (endpoint.city === "Hà Nội" && endpoint.mode === "hanoi_door") {
      const road = await resolveHanoiRoadDistance({
        address: endpoint.address,
        lat: endpoint.lat,
        lng: endpoint.lng,
      });
      verifiedRoadDistanceKm = road.distanceKm;
      distanceVerified = road.verified;
      if (road.lat !== undefined && road.lng !== undefined) {
        resolvedCoords = { lat: road.lat, lng: road.lng };
      }
      geocodedAddress = road.displayName;
    }

    const result = evaluateEndpointSurcharge({
      endpoint,
      seatCount: Math.max(1, Number(seatCount || 1)),
      verifiedRoadDistanceKm,
      distanceVerified,
      mocChauZone,
    });

    return res.json({
      ...result,
      resolvedCoords,
      geocodedAddress,
    });
  } catch (err) {
    console.error("[Surcharge API] Error:", err);
    return res.json({
      surcharge: 0,
      needsManualSurchargeCheck: true,
      reason: "Không thể xác minh tuyến đường tự động — Admin sẽ kiểm tra phụ phí.",
      distanceSource: "none",
    });
  }
});

bookingRouter.get("/trips/availability", async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const today = toVietnamDateYYYYMMDD();
  const date = req.query.date === undefined ? today : req.query.date;
  const rawRoute = req.query.route === undefined ? "HN_MC" : req.query.route;
  const service = req.query.service === undefined ? "limousine" : req.query.service;
  if (!validTripDay(date)) return res.status(400).json({error:"Ngày đi không hợp lệ."});
  if (typeof rawRoute !== "string" || !["HN_MC","MC_HN","Hà Nội ➔ Mộc Châu","Mộc Châu ➔ Hà Nội","Hà Nội → Mộc Châu","Mộc Châu → Hà Nội","Hà Nội - Mộc Châu","Mộc Châu - Hà Nội","Hà Nội – Mộc Châu","Mộc Châu – Hà Nội"].includes(rawRoute.trim())) return res.status(400).json({error:"Tuyến xe không hợp lệ."});
  if (service !== "limousine" && service !== "shared") return res.status(400).json({error:"Loại dịch vụ không hợp lệ."});
  const route = normalizeRouteLabel(rawRoute);
  const store = loadStoreFromDisk();
  const nowMs = Date.now();
  const isShared = service === "shared";
  // Index only this day's bookings once, rather than scanning the whole store for every departure.
  const byTime = new Map<string, Booking[]>();
  for (const b of Object.values(store.bookings)) {
    if (b.type !== (isShared ? "shared_car" : "limousine") || b.travelDate !== date || normalizeRouteLabel(b.routeSelection) !== route) continue;
    const time = b.departureTime || "07:00";
    const list = byTime.get(time) || [];
    list.push(b); byTime.set(time,list);
  }
  if (isShared) {
    const trips = Array.from({length:24}, (_, hour) => {
      const time = String(hour).padStart(2,"0") + ":00";
      const matches = byTime.get(time) || [];
      const confirmedSeats = matches.filter(b => ["confirmed","completed"].includes(normalizeBookingStatus(b.status,b.paymentReported))).reduce((sum,b)=>sum+Number(b.seatCount || 1),0);
      const heldSeats = matches.filter(b => !["confirmed","completed"].includes(normalizeBookingStatus(b.status,b.paymentReported)) && isHoldingSeats(b, nowMs)).reduce((sum,b)=>sum+Number(b.seatCount || 1),0);
      const remainingSeats = Math.max(0, 6 - confirmedSeats - heldSeats);
      return {tripKey: "shared__" + buildTripKey(date,route,time),travelDate:date,routeSelection:route,departureTime:time,capacity:6,confirmedSeats,heldSeats,remainingSeats,tripStatus:!isFutureTripTime(date,time,nowMs)?"departed":remainingSeats ? "open" : "full",driverPublished:false};
    });
    return res.json({date,route,trips,unitFare:resolveSharedCarPrice(date, store.sharedCarConfig),mocChauZones:store.limousineConfig.mocChauZones || DEFAULT_MOC_CHAU_ZONES,staticQrUrl:STATIC_BANK_INFO.staticQrPath});
  }
  const baseTimes = route === "Hà Nội ➔ Mộc Châu" ? DEFAULT_SCHEDULES_HN_MC : DEFAULT_SCHEDULES_MC_HN;
  const exceptions = store.limousineConfig.scheduleExceptions || [];
  const blocked = new Set(
    exceptions
      .filter((e) => e.date === date && normalizeRouteLabel(e.route) === route && e.type === "blocked")
      .map((e) => e.time)
  );
  const extras = exceptions
    .filter((e) => e.date === date && normalizeRouteLabel(e.route) === route && e.type === "extra")
    .map((e) => e.time);

  const times = Array.from(new Set([...baseTimes, ...extras])).filter(t=>!blocked.has(t)).sort();

  const trips = times.map((time) => {
    const tripKey = buildTripKey(date, route, time);
    const metrics = computeTripSeatMetrics(store, tripKey, nowMs, byTime.get(time) || []);
    const vehicle = metrics.op?.vehicleId ? store.vehicles[metrics.op.vehicleId] : undefined;
    const baseItem = {
      tripKey,
      travelDate: date,
      routeSelection: route,
      departureTime: time,
      capacity: metrics.capacity,
      confirmedSeats: metrics.confirmedSeats,
      heldSeats: metrics.heldSeats,
      remainingSeats: metrics.remainingSeats,
      tripStatus: metrics.tripStatus === "cancelled" || isFutureTripTime(date,time,nowMs) ? metrics.tripStatus : "departed",
      driverPublished: Boolean(metrics.op?.driverPublished),
    };
    if (metrics.op?.driverPublished) {
      return {
        ...baseItem,
        vehiclePlate: metrics.op.vehiclePlate || vehicle?.plate,
        vehicleModel: vehicle?.model,
        driverName: metrics.op.driverName,
        driverPhone: metrics.op.driverPhone,
      };
    }
    return baseItem;
  });

  return res.json({
    date,
    route,
    trips,
    unitFare: resolveLimousinePrice(date, store.limousineConfig, "standard"),
    mocChauZones: store.limousineConfig.mocChauZones || DEFAULT_MOC_CHAU_ZONES,
    staticQrUrl: store.limousineConfig.staticQrUrl || STATIC_BANK_INFO.staticQrPath,
  });
});

interface CreateLegPayload {
  travelDate: string;
  departureTime: string;
  routeSelection: string;
  seatCount: number;
  pickup: EndpointSelection;
  dropoff: EndpointSelection;
  pickupSurchargeVerified?: {
    surcharge: number;
    needsManualSurchargeCheck: boolean;
    distanceKm?: number;
    reason?: string;
  };
  dropoffSurchargeVerified?: {
    surcharge: number;
    needsManualSurchargeCheck: boolean;
    distanceKm?: number;
    reason?: string;
  };
}

bookingRouter.post("/bookings/create", async (req: Request, res: Response) => {
  try {
    const authUser = await verifyBearerUser(req);
    const retry=bookingCreateRetry(req,authUser);
    const {
      tripType = "one_way",
      passengerName,
      passengerPhone,
      passengerEmail = "",
      notes = "",
      couponCode,
      walletVoucherCode,
      usePoints = 0,
      useReservedCreditId,
      deviceId = "",
      outbound,
      returnLeg,
    } = req.body as {
      tripType?: "one_way" | "round_trip";
      passengerName?: string;
      passengerPhone?: string;
      passengerEmail?: string;
      notes?: string;
      couponCode?: string;
      walletVoucherCode?: string;
      usePoints?: number;
      useReservedCreditId?: string;
      deviceId?: string;
      outbound?: CreateLegPayload;
      returnLeg?: CreateLegPayload;
    };

    if (!passengerName?.trim()) {
      return res.status(400).json({ error: "Vui lòng nhập họ tên hành khách." });
    }
    if (!passengerPhone || !isValidVnPhone(passengerPhone)) {
      return res.status(400).json({ error: "Số điện thoại Việt Nam không hợp lệ (10 số, bắt đầu bằng 03/05/07/08/09)." });
    }
    if (!outbound || !outbound.travelDate || !outbound.departureTime) {
      return res.status(400).json({ error: "Thiếu thông tin chuyến đi." });
    }
    if (tripType === "round_trip" && (!returnLeg || !returnLeg.travelDate || !returnLeg.departureTime)) {
      return res.status(400).json({ error: "Vui lòng chọn đầy đủ ngày và giờ chuyến về." });
    }

    const legsToCreate: Array<{ legType: "single" | "outbound" | "return"; payload: CreateLegPayload }> =
      tripType === "round_trip" && returnLeg
        ? [
            { legType: "outbound", payload: outbound },
            { legType: "return", payload: returnLeg },
          ]
        : [{ legType: "single", payload: outbound }];

    for (const item of legsToCreate) {
      if (!isFutureTripTime(item.payload.travelDate,item.payload.departureTime)) return res.status(400).json({error:"Chuyến đã qua giờ khởi hành. Vui lòng chọn giờ khác."});
      const seatCount = Math.floor(Number(item.payload.seatCount || 0));
      if (!Number.isFinite(seatCount) || seatCount < 1) {
        return res.status(400).json({ error: "Số lượng ghế đặt phải tối thiểu 1 ghế." });
      }
      if (!item.payload.pickup?.address?.trim() || !item.payload.dropoff?.address?.trim()) {
        return res.status(400).json({ error: "Vui lòng chọn đầy đủ điểm đón và điểm trả." });
      }
    }

    if(tripType==="round_trip"&&returnLeg&&returnLeg.travelDate+"T"+returnLeg.departureTime<=outbound.travelDate+"T"+outbound.departureTime)return res.status(400).json({error:"Chiều về phải sau chiều đi."});

    // Pre-compute any OSRM road distance outside the lock if needed
    const storeSnapshot = process.env.VERCEL ? await loadEncryptedGitHubStore() : loadStoreFromDisk();
    const mocChauZone = storeSnapshot.limousineConfig.mocChauZones || DEFAULT_MOC_CHAU_ZONES;

    const evaluatedLegs = await Promise.all(
      legsToCreate.map(async ({ legType, payload }) => {
        const seatCount = Math.floor(Number(payload.seatCount));
        let pickupRes = evaluateEndpointSurcharge({
          endpoint: payload.pickup,
          seatCount,
          verifiedRoadDistanceKm: payload.pickupSurchargeVerified?.distanceKm ?? null,
          distanceVerified:
            payload.pickup.mode === "hanoi_door" &&
            typeof payload.pickupSurchargeVerified?.distanceKm === "number" &&
            !payload.pickupSurchargeVerified?.needsManualSurchargeCheck,
          mocChauZone,
        });
        if (payload.pickup.city === "Hà Nội" && payload.pickup.mode === "hanoi_door" && pickupRes.needsManualSurchargeCheck) {
          const road = await resolveHanoiRoadDistance({
            address: payload.pickup.address,
            lat: payload.pickup.lat,
            lng: payload.pickup.lng,
          });
          pickupRes = evaluateEndpointSurcharge({
            endpoint: payload.pickup,
            seatCount,
            verifiedRoadDistanceKm: road.distanceKm,
            distanceVerified: road.verified,
            mocChauZone,
          });
        }

        let dropoffRes = evaluateEndpointSurcharge({
          endpoint: payload.dropoff,
          seatCount,
          verifiedRoadDistanceKm: payload.dropoffSurchargeVerified?.distanceKm ?? null,
          distanceVerified:
            payload.dropoff.mode === "hanoi_door" &&
            typeof payload.dropoffSurchargeVerified?.distanceKm === "number" &&
            !payload.dropoffSurchargeVerified?.needsManualSurchargeCheck,
          mocChauZone,
        });
        if (payload.dropoff.city === "Hà Nội" && payload.dropoff.mode === "hanoi_door" && dropoffRes.needsManualSurchargeCheck) {
          const road = await resolveHanoiRoadDistance({
            address: payload.dropoff.address,
            lat: payload.dropoff.lat,
            lng: payload.dropoff.lng,
          });
          dropoffRes = evaluateEndpointSurcharge({
            endpoint: payload.dropoff,
            seatCount,
            verifiedRoadDistanceKm: road.distanceKm,
            distanceVerified: road.verified,
            mocChauZone,
          });
        }

        return { legType, payload, seatCount, pickupRes, dropoffRes };
      })
    );

    const {bookings:createdBookings,replayed} = await withBookingCreateRetry(retry,(store) => {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();

      // 1. STRICT CAPACITY LOCK CHECK FOR ALL REQUESTED LEGS BEFORE ANY WRITE
      for (const leg of evaluatedLegs) {
        const routeNorm = normalizeRouteLabel(leg.payload.routeSelection);
        if((store.limousineConfig.scheduleExceptions||[]).some(e=>e.type==="blocked"&&e.date===leg.payload.travelDate&&normalizeRouteLabel(e.route)===routeNorm&&e.time===leg.payload.departureTime))throw Object.assign(Error("Chuyến đã khóa nhận đặt vé mới."),{statusCode:409});
        const tripKey = buildTripKey(leg.payload.travelDate, routeNorm, leg.payload.departureTime);
        const metrics = computeTripSeatMetrics(store, tripKey, nowMs);
        if (metrics.tripStatus === "cancelled" || metrics.tripStatus === "departed") {
          throw Object.assign(
            new Error(`Chuyến ${leg.payload.departureTime} ngày ${leg.payload.travelDate} hiện không nhận khách.`),
            { statusCode: 409 }
          );
        }
        if (leg.seatCount > metrics.remainingSeats) {
          throw Object.assign(
            new Error(
              `Chuyến ${leg.payload.departureTime} ngày ${leg.payload.travelDate} chỉ còn ${metrics.remainingSeats} chỗ (không đủ ${leg.seatCount} chỗ).`
            ),
            { statusCode: 409 }
          );
        }
      }

      // Same trip requested twice in round-trip edge case
      if (evaluatedLegs.length === 2) {
        const k1 = buildTripKey(
          evaluatedLegs[0].payload.travelDate,
          evaluatedLegs[0].payload.routeSelection,
          evaluatedLegs[0].payload.departureTime
        );
        const k2 = buildTripKey(
          evaluatedLegs[1].payload.travelDate,
          evaluatedLegs[1].payload.routeSelection,
          evaluatedLegs[1].payload.departureTime
        );
        if (k1 === k2) {
          const metrics = computeTripSeatMetrics(store, k1, nowMs);
          if (evaluatedLegs[0].seatCount + evaluatedLegs[1].seatCount > metrics.remainingSeats) {
            throw Object.assign(
              new Error(`Chuyến ${evaluatedLegs[0].payload.departureTime} chỉ còn ${metrics.remainingSeats} chỗ trống.`),
              { statusCode: 409 }
            );
          }
        }
      }

      // Validate published offer, verified account and prior use on the server.
      const appliedCoupon=selectMemberCoupon(store,authUser,couponCode);

      // 3. Validate Reserved 6-month Deposit Credit (only if matching authenticated user or matching phone)
      let creditToConsume: ReservedDepositCredit | undefined;
      if (useReservedCreditId) {
        const cand = store.reservedCredits[useReservedCreditId];
        const normalizedPhone = normalizePhoneKey(passengerPhone);
        if (
          cand &&
          cand.status === "active" &&
          cand.remainingAmount > 0 &&
          Date.parse(cand.expiresAt) > nowMs &&
          (normalizePhoneKey(cand.passengerPhone) === normalizedPhone ||
            (authUser?.uid && cand.userId === authUser.uid))
        ) {
          creditToConsume = cand;
        }
      }

      const roundTripGroupId =
        evaluatedLegs.length === 2 ? `RT_${nowMs}_${randomBytes(3).toString("hex")}` : undefined;
      const holdExpiresAt = new Date(nowMs + HOLD_DURATION_MS).toISOString();
      const results: Booking[] = [];

      if(Number(usePoints)!==0)throw Object.assign(new Error("Vui lòng đổi điểm thành voucher trong tài khoản trước khi đặt vé."),{statusCode:400});
      if(walletVoucherCode&&couponCode?.trim())throw Object.assign(new Error("Chỉ áp dụng một voucher hoặc mã ưu đãi cho mỗi đơn."),{statusCode:400});
      if(authUser)ensureNewWallet(store,authUser);
      let appliedWalletVoucher=false;

      for (const leg of evaluatedLegs) {
        const routeNorm = normalizeRouteLabel(leg.payload.routeSelection);
        const tripKey = buildTripKey(leg.payload.travelDate, routeNorm, leg.payload.departureTime);
        const op = store.tripOps[tripKey];

        const unitFare = resolveLimousinePrice(leg.payload.travelDate, store.limousineConfig, "standard");
        const baseFareAmount = unitFare * leg.seatCount;
        const couponDiscount = appliedCoupon
          ? Math.min(baseFareAmount-1,Math.round((baseFareAmount * appliedCoupon.discountPercentage) / 100))
          : 0;
        const walletVoucher=!appliedWalletVoucher?getBookingWalletVoucher(store,authUser,walletVoucherCode,baseFareAmount):undefined;
        const pointsDiscount=walletVoucher?.value||0;

        const pickupSurcharge = leg.pickupRes.surcharge;
        const dropoffSurcharge = leg.dropoffRes.surcharge;
        const totalPrice = Math.max(0, baseFareAmount - couponDiscount - pointsDiscount + pickupSurcharge + dropoffSurcharge);
        let requiredDepositAmount = Math.round(totalPrice * 0.5);
        let reservedCreditUsedAmount = 0;

        if (creditToConsume && creditToConsume.remainingAmount > 0 && requiredDepositAmount > 0) {
          reservedCreditUsedAmount = Math.min(creditToConsume.remainingAmount, requiredDepositAmount);
          creditToConsume.remainingAmount -= reservedCreditUsedAmount;
          requiredDepositAmount -= reservedCreditUsedAmount;
          if (creditToConsume.remainingAmount <= 0) {
            creditToConsume.status = "used";
          }
        }

        const ticketCode = generateNextTicketCode(store, nowMs);
        const bookingId = `bk_${nowMs}_${randomBytes(4).toString("hex")}`;
        const lookupToken = randomBytes(16).toString("hex");
        if(walletVoucher){walletVoucher.status="used";walletVoucher.bookingId=bookingId;appliedWalletVoucher=true;}
        const needsManual = Boolean(
          leg.pickupRes.needsManualSurchargeCheck || leg.dropoffRes.needsManualSurchargeCheck
        );

        const booking: Booking = {
          id: bookingId,
          ticketCode,
          userId: authUser?.uid || resolveVerifiedGuestOwner(store,passengerPhone),
          type: "limousine",
          bookingChannel: "online",
          ...(normalizeMarketingAttribution(req.body?.marketingAttribution)?{marketingAttribution:normalizeMarketingAttribution(req.body?.marketingAttribution)!}:{}), ...(normalizeContentArticleId(req.body?.contentArticleId)?{contentArticleId:normalizeContentArticleId(req.body?.contentArticleId)!}:{}),
          bookingDate: nowIso,
          travelDate: leg.payload.travelDate,
          departureTime: leg.payload.departureTime,
          routeSelection: routeNorm,
          passengerName: passengerName.trim(),
          passengerPhone: normalizePhoneKey(passengerPhone),
          passengerEmail: passengerEmail.trim(),
          pickupPoint: leg.payload.pickup.address.trim(),
          dropoffPoint: leg.payload.dropoff.address.trim(),
          pickupMode: leg.payload.pickup.mode,
          dropoffMode: leg.payload.dropoff.mode,
          pickupCoords:
            typeof leg.payload.pickup.lat === "number" && typeof leg.payload.pickup.lng === "number"
              ? { lat: leg.payload.pickup.lat, lng: leg.payload.pickup.lng }
              : null,
          dropoffCoords:
            typeof leg.payload.dropoff.lat === "number" && typeof leg.payload.dropoff.lng === "number"
              ? { lat: leg.payload.dropoff.lat, lng: leg.payload.dropoff.lng }
              : null,
          baseFareAmount,
          pickupSurcharge,
          dropoffSurcharge,
          needsManualSurchargeCheck: needsManual,
          surchargeBreakdown: {
            pickupReason: leg.pickupRes.reason,
            dropoffReason: leg.dropoffRes.reason,
            pickupDistanceKm: leg.pickupRes.distanceKm,
            dropoffDistanceKm: leg.dropoffRes.distanceKm,
          },
          discountAmount: couponDiscount + pointsDiscount,
          pointsDeducted: 0,
          couponCode: walletVoucher?.code||appliedCoupon?.code,
          couponId: appliedCoupon?.id,
          totalPrice,
          requiredDepositAmount,
          depositAmount: 0,
          status: "awaiting_payment",
          holdExpiresAt,
          paymentReported: false,
          seatCount: leg.seatCount,
          seatNumbers: Array.from({ length: leg.seatCount }, (_, i) => `G${i + 1}`),
          roundTripGroupId,
          legType: leg.legType,
          driverId: op?.driverId,
          driverName: op?.driverName,
          driverPhone: op?.driverPhone,
          vehicleId: op?.vehicleId,
          vehiclePlate: op?.vehiclePlate,
          driverPublished: Boolean(op?.driverPublished),
          usedReservedCreditId: reservedCreditUsedAmount > 0 ? creditToConsume?.id : undefined,
          reservedCreditUsedAmount,
          notes: notes.trim(),
          deviceId,
          lookupToken,
          statusHistory: [
            {
              status: "awaiting_payment",
              at: nowIso,
              by: authUser?.uid || normalizePhoneKey(passengerPhone),
              note: `Tạo yêu cầu đặt vé ${ticketCode}, giữ chỗ 10 phút đến ${holdExpiresAt}`,
            },
          ],
        };

        store.bookings[bookingId] = booking;
        results.push(booking);
      }

      if (appliedCoupon) {
        appliedCoupon.usageCount = Number(appliedCoupon.usageCount || 0) + 1;
      }

      return results;
    });

    if(!replayed){
    for (const bk of createdBookings) {
      void mirrorBookingToFirestore(bk);
    }

    const firstBk = createdBookings[0];
    if (firstBk) {
      await sendAdminWebPush({
        title: `Đơn mới ${firstBk.ticketCode || ""}${createdBookings.length > 1 ? " (Khứ hồi)" : ""}`,
        message: `${firstBk.passengerName} (${firstBk.passengerPhone}) · ${createdBookings.reduce((s, b) => s + (b.seatCount || 1), 0)} ghế · Cọc ${createdBookings.reduce((s, b) => s + getRequiredDeposit(b), 0).toLocaleString("vi-VN")}đ`,
        tag: `booking-new-${firstBk.id}`,
        url: "/admin",
        metadata: { bookingId: firstBk.id, ticketCode: firstBk.ticketCode },
      });
    }

    await sendMemberBookingPush(createdBookings,"Đặt vé thành công","Vé mới đã được tạo. Mở tài khoản để xem chi tiết và thanh toán cọc.");
    }
    return res.status(replayed?200:201).json({
      success: true,
      bookings: createdBookings.map(maskUnpublishedDriverInfo),
      combinedDepositRequired: createdBookings.reduce(
        (sum, b) => sum + getRequiredDeposit(b),
        0
      ),
      holdExpiresAt: createdBookings[0]?.holdExpiresAt,
    });
  } catch (err: any) {
    const code = Number(err?.statusCode) || 500;
    return res.status(code).json({
      error: err?.message || "Không thể tạo đặt vé lúc này.",
    });
  }
});

// Shared-car inventory is separate from limousine seats.
bookingRouter.post("/bookings/create-shared", async (req: Request, res: Response) => {
  try {
    const { passengerName, passengerPhone, travelDate, departureTime, routeSelection, seatCount, pickupPoint, dropoffPoint, notes } = req.body || {};
    const name = String(passengerName || "").trim();
    const phone = normalizePhoneKey(String(passengerPhone || ""));
    const date = String(travelDate || "");
    const time = String(departureTime || "");
    const seats = Number(seatCount);
    const pickup = String(pickupPoint || "").trim();
    const dropoff = String(dropoffPoint || "").trim();
    const route = normalizeRouteLabel(routeSelection);
    if (!name || !isValidVnPhone(phone) || !pickup || !dropoff || !Number.isInteger(seats) || seats < 1 || seats > 6 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
        !Number.isFinite(Date.parse(date + "T" + time + ":00+07:00")) || Date.parse(date + "T" + time + ":00+07:00") <= Date.now()) {
      return res.status(400).json({ error: "Vui lòng kiểm tra họ tên, số điện thoại, địa chỉ, số ghế (1–6) và thời gian khởi hành." });
    }
    const authUser = await verifyBearerUser(req);
    const retry=bookingCreateRetry(req,authUser);
    const {bookings:[booking],replayed} = await withBookingCreateRetry(retry,(store) => {
      const now = Date.now();
      const occupied = Object.values(store.bookings).filter(b =>
        b.type === "shared_car" && b.travelDate === date && b.departureTime === time &&
        normalizeRouteLabel(b.routeSelection) === route &&
        (isHoldingSeats(b, now) || ["confirmed", "completed"].includes(normalizeBookingStatus(b.status, b.paymentReported)))
      ).reduce((sum, b) => sum + Number(b.seatCount || 1), 0);
      if (occupied + seats > 6) throw Object.assign(new Error("Khung giờ xe ghép không còn đủ chỗ. Vui lòng chọn giờ khác."), { statusCode: 409 });
      const baseFareAmount=resolveSharedCarPrice(date, store.sharedCarConfig)*seats;
      if(authUser)ensureNewWallet(store,authUser);
      if(req.body?.walletVoucherCode&&req.body?.couponCode)throw Object.assign(new Error("Chỉ áp dụng một voucher hoặc mã ưu đãi cho mỗi đơn."),{statusCode:400});
      const appliedCoupon=selectMemberCoupon(store,authUser,req.body?.couponCode);
      const walletVoucher=getBookingWalletVoucher(store,authUser,req.body?.walletVoucherCode,baseFareAmount);
      const discount=walletVoucher?.value||Math.min(baseFareAmount-1,Math.round(baseFareAmount*(appliedCoupon?.discountPercentage||0)/100));
      const totalPrice=baseFareAmount-discount;
      if(appliedCoupon)appliedCoupon.usageCount=Number(appliedCoupon.usageCount||0)+1;
      const id = `sh_${now}_${randomBytes(4).toString("hex")}`;
      if(walletVoucher){walletVoucher.status="used";walletVoucher.bookingId=id;}
      const booking: Booking = {
        id, ticketCode: generateNextTicketCode(store, now), type: "shared_car", bookingChannel:"online", ...(normalizeMarketingAttribution(req.body?.marketingAttribution)?{marketingAttribution:normalizeMarketingAttribution(req.body?.marketingAttribution)!}:{}), ...(normalizeContentArticleId(req.body?.contentArticleId)?{contentArticleId:normalizeContentArticleId(req.body?.contentArticleId)!}:{}),
        userId: authUser?.uid || resolveVerifiedGuestOwner(store,phone), bookingDate: new Date(now).toISOString(),
        travelDate: date, departureTime: time, routeSelection: route, passengerName: name,
        passengerPhone: phone, passengerEmail: "", pickupPoint: pickup, dropoffPoint: dropoff,
        totalPrice, baseFareAmount, discountAmount:discount,couponCode:walletVoucher?.code||appliedCoupon?.code,couponId:appliedCoupon?.id, requiredDepositAmount: Math.round(totalPrice * 0.5),
        depositAmount: 0, seatCount: seats, seatNumbers: Array.from({ length: seats }, (_, i) => `G${i+1}`),
        status: "awaiting_payment", legType: "single", notes: String(notes || "").trim(),
        lookupToken: randomBytes(16).toString("hex"), holdExpiresAt: new Date(now + HOLD_DURATION_MS).toISOString()
      };
      store.bookings[id] = booking;
      return [booking];
    });
    if(!replayed){
    await sendAdminWebPush({ title: `Đơn xe ghép mới ${booking.ticketCode}`, message: `${booking.travelDate} ${booking.departureTime} · ${booking.seatCount} ghế`, tag: `booking-new-${booking.id}`, url: "/admin", metadata: { bookingId: booking.id, ticketCode: booking.ticketCode } });
    await sendMemberBookingPush([booking],"Đặt vé xe ghép thành công","Mở tài khoản để xem vé và thanh toán cọc.");
    }
    return res.status(replayed?200:201).json({ success: true, bookings: [maskUnpublishedDriverInfo(booking)], combinedDepositRequired: booking.requiredDepositAmount, holdExpiresAt: booking.holdExpiresAt });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Không thể tạo vé xe ghép." });
  }
});

bookingRouter.post("/bookings/submit-proof", async (req: Request, res: Response) => {
  try {
    const authUser = await verifyBearerUser(req);
    const { bookingIds, paymentProofUrl, paymentProofNote, lookupToken, lookupTokens } = req.body as {
      bookingIds?: string[];
      paymentProofUrl?: string;
      paymentProofNote?: string;
      lookupToken?: string;
      lookupTokens?: Record<string, string>;
    };

    if (!Array.isArray(bookingIds) || bookingIds.length === 0) {
      return res.status(400).json({ error: "Thiếu mã vé cần gửi chứng từ." });
    }
    if (!paymentProofUrl?.trim() && !paymentProofNote?.trim()) {
      return res.status(400).json({ error: "Vui lòng đính kèm ảnh chứng từ chuyển khoản hoặc nhập ghi chú giao dịch." });
    }

    const result = await withStoreLock((store) => {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const updated: Booking[] = [];
      let expiredCount = 0;

      for (const id of bookingIds) {
        const bk = store.bookings[id];
        if (!bk) continue;
        // Authorization check: admin, owner UID, or matching lookupToken
        const authorized =
          authUser?.isAdmin ||
          (authUser?.uid && bk.userId === authUser.uid) ||
          (lookupToken && bk.lookupToken === lookupToken) ||
          (lookupTokens?.[id] && bk.lookupToken === lookupTokens[id]);
        if (!authorized) {
          throw Object.assign(new Error("Bạn không có quyền gửi chứng từ cho vé này."), {
            statusCode: 403,
          });
        }

        const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
        if (canonical === "confirmed" || canonical === "completed" || canonical === "cancelled") {
          updated.push(bk);
          continue;
        }

        const holdExp = bk.holdExpiresAt ? Date.parse(bk.holdExpiresAt) : NaN;
        const isExpired = Number.isFinite(holdExp) && nowMs > holdExp;

        bk.paymentReported = true;
        bk.paymentReportedAt = nowIso;
        if (paymentProofUrl?.trim()) bk.paymentProofUrl = paymentProofUrl.trim();
        if (paymentProofNote?.trim()) bk.paymentProofNote = paymentProofNote.trim();

        if (isExpired) {
          // Expired hold: MUST move to payment_invalid for Admin handling; NEVER auto-confirm or lock seats!
          expiredCount += 1;
          bk.status = "payment_invalid";
          bk.statusHistory = appendStatusHistory(bk.statusHistory, {
            status: "payment_invalid",
            at: nowIso,
            by: authUser?.uid || bk.passengerPhone,
            note: "Gửi chứng từ sau khi hết hạn giữ chỗ 10 phút — cần Admin kiểm tra xử lý",
          });
        } else {
          // On time: keep seat lock while awaiting Admin verification
          bk.status = "pending_admin_confirmation";
          bk.statusHistory = appendStatusHistory(bk.statusHistory, {
            status: "pending_admin_confirmation",
            at: nowIso,
            by: authUser?.uid || bk.passengerPhone,
            note: "Khách đã gửi chứng từ chuyển khoản đúng hạn — giữ chỗ chờ Admin đối chiếu",
          });
        }

        updated.push(bk);
      }

      if (updated.length === 0) {
        throw Object.assign(new Error("Không tìm thấy vé phù hợp để cập nhật."), { statusCode: 404 });
      }
      return { updated, expiredCount };
    });

    for (const bk of result.updated) {
      void mirrorBookingToFirestore(bk);
    }

    await sendMemberBookingPush(result.updated,"Đã tiếp nhận báo chuyển cọc","Nhà xe sẽ đối chiếu giao dịch. Mở tài khoản để theo dõi.");
    const leadProofBk = result.updated[0];
    if (leadProofBk) {
      await sendAdminWebPush({
        title:
          result.expiredCount > 0
            ? `⚠️ Chuyển muộn: ${leadProofBk.ticketCode}`
            : `💳 Khách báo đã chuyển cọc: ${leadProofBk.ticketCode}`,
        message:
          result.expiredCount > 0
            ? `${leadProofBk.passengerName} gửi chứng từ sau khi hết hạn giữ chỗ 10 phút — Cần Admin xử lý ngay.`
            : `${leadProofBk.passengerName} (${leadProofBk.passengerPhone}) đã gửi chứng từ chuyển khoản cọc. Bấm để đối chiếu.`,
        tag: `proof-${leadProofBk.id}`,
        requireInteraction: true,
        url: "/admin",
        metadata: { bookingId: leadProofBk.id, ticketCode: leadProofBk.ticketCode },
      });
    }

    return res.json({
      success: true,
      latePaymentFlagged: result.expiredCount > 0,
      message:
        result.expiredCount > 0
          ? "Chỗ giữ 10 phút đã hết hạn trước khi gửi chứng từ. Vé được chuyển vào danh sách cần Admin xử lý; vui lòng liên hệ Zalo 0971050324."
          : "Đã gửi chứng từ chuyển khoản! Chỗ của bạn đang được giữ nguyên để Admin đối chiếu ngân hàng và xác nhận vé.",
      bookings: result.updated.map(maskUnpublishedDriverInfo),
    });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({
      error: err?.message || "Không thể gửi chứng từ chuyển khoản.",
    });
  }
});

// Contact profile changes are durable even when Firestore quota is exhausted.
// Never import a client-writable Firestore balance as spendable credit.
const WALLET_CUTOVER=Date.parse("2026-12-02T03:00:00Z");
function reconcileAllWallets(store:BookingEngineStore){
  const byOwner=new Map<string,Booking[]>();
  for(const b of Object.values(store.bookings)){if(!b.userId)continue;const list=byOwner.get(b.userId)||[];list.push(b);byOwner.set(b.userId,list);}
  for(const w of Object.values(store.memberWallets||{})){
    reconcileWallet(w,byOwner.get(w.uid)||[],new Date().toISOString());
    for(const v of Object.values(w.vouchers)){
      if(v.status!=="used"||!v.bookingId)continue;
      const bk=store.bookings[v.bookingId];
      if(bk&&normalizeBookingStatus(bk.status,bk.paymentReported)==="cancelled"&&!Number(bk.depositAmount||bk.actualAmountReceived||0)){v.status="available";delete v.bookingId;}
    }
  }
}
function ensureNewWallet(store:BookingEngineStore,user:VerifiedAuthUser){
  if(user.isAdmin||OWNER_EMAILS.includes(user.email))return undefined;
  store.memberWallets||={};
  if(store.memberWallets[user.uid])return store.memberWallets[user.uid];
  if(!user.createdAt||user.createdAt<WALLET_CUTOVER||user.createdAt>Date.now())return undefined;
  const w=initializeWallet(user.uid,0,{},new Date().toISOString(),true);
  store.memberWallets[user.uid]=w;
  store.memberProfiles[user.uid] ||= {id:user.uid,email:user.email,role:"customer",name:"Thành viên"};
  return w;
}
function getBookingWalletVoucher(store:BookingEngineStore,user:VerifiedAuthUser|null,raw:unknown,fare:number){
  if(!raw)return undefined;
  if(typeof raw!=="string"||!user||user.isAdmin)throw Object.assign(new Error("Đăng nhập hội viên để sử dụng voucher."),{statusCode:401});
  const w=store.memberWallets[user.uid];
  const v=w?.vouchers[raw.trim().toUpperCase()];
  if(!v||v.status!=="available"||walletBalance(w)<0)throw Object.assign(new Error("Voucher không khả dụng hoặc số dư cần đối soát."),{statusCode:409});
  if(v.value>=fare)throw Object.assign(new Error("Giá vé phải lớn hơn mệnh giá voucher."),{statusCode:400});
  return v;
}
function couponMember(store:BookingEngineStore,user:VerifiedAuthUser):User {
  const w=store.memberWallets[user.uid];
  return {...store.memberProfiles[user.uid],id:user.uid,role:"customer",points:w?Math.max(0,walletBalance(w)):0,rewardedBookingIds:w?Object.keys(w.bookingAwards):[],usedCoupons:Object.values(store.bookings).filter(b=>b.userId===user.uid&&b.couponCode).map(b=>b.couponCode!)} as User;
}
function selectMemberCoupon(store:BookingEngineStore,user:VerifiedAuthUser|null,raw:unknown):Coupon|undefined {
  if(!raw)return undefined;
  if(typeof raw!=="string"||!user||user.isAdmin)throw Object.assign(new Error("Đăng nhập hội viên để dùng mã ưu đãi."),{statusCode:401});
  const coupon=Object.values(store.coupons).find(c=>c.code.toUpperCase()===raw.trim().toUpperCase());
  if(!coupon)throw Object.assign(new Error("Mã ưu đãi không tồn tại hoặc chưa đồng bộ."),{statusCode:400});
  const decision=couponDecision(coupon,couponMember(store,user));
  if(!decision.eligible||!Number.isFinite(coupon.discountPercentage)||coupon.discountPercentage<=0||coupon.discountPercentage>100)throw Object.assign(new Error(decision.eligible?"Mức giảm không hợp lệ.":decision.reason),{statusCode:400});
  return coupon;
}
bookingRouter.get("/members/coupons",async(req,res)=>{
  const user=await verifyBearerUser(req);if(!user||user.isAdmin)return res.status(401).json({error:"Đăng nhập hội viên."});
  const s=loadStoreFromDisk(),member=couponMember(s,user);
  res.set("Cache-Control","no-store");
  return res.json({coupons:Object.values(s.coupons).filter(c=>couponDecision(c,member).eligible).map(({assignedUserIds,...c})=>c)});
});
bookingRouter.post("/admin/coupons",async(req,res)=>{
  const admin=await requireAdmin(req,res);if(!admin)return;
  const incoming=req.body?.coupons;
  if(!Array.isArray(incoming)||incoming.length>500)return res.status(400).json({error:"Danh sách ưu đãi không hợp lệ."});
  try{
    const coupons=await withStoreLock(s=>{
      const next:Record<string,Coupon>={},codes=new Set<string>();
      for(const v of incoming){
        if(!v||typeof v.id!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(v.id)||!Number.isFinite(v.discountPercentage)||v.discountPercentage<=0||v.discountPercentage>100||typeof v.code!=="string"||!/^[A-Z0-9_-]{3,30}$/.test(v.code.toUpperCase())||v.code.startsWith("QTPOINT-")||codes.has(v.code.toUpperCase()))throw Object.assign(new Error("Mã ưu đãi trùng hoặc không hợp lệ."),{statusCode:400});
        const prior=s.coupons[v.id];
        if(prior?.usageCount&&prior.code!==v.code)throw Object.assign(new Error("Không đổi mã đã được sử dụng."),{statusCode:409});
        const code=v.code.toUpperCase();codes.add(code);
        next[v.id]={id:v.id,code,discountPercentage:v.discountPercentage,title:String(v.title||code).slice(0,90),isActive:v.isActive!==false,isPublished:v.isPublished===true,audience:v.audience,validFrom:v.validFrom,validUntil:v.validUntil,birthdayWindow:v.birthdayWindow,minAge:v.minAge,maxAge:v.maxAge,assignedUserIds:Array.isArray(v.assignedUserIds)?v.assignedUserIds.filter((id:unknown)=>typeof id==="string").slice(0,10000):undefined,usageLimit:v.usageLimit,usageCount:Math.max(0,Number(prior?.usageCount||0),Object.values(s.bookings).filter(b=>b.couponId===v.id).length)};
      }
      // Retain the historical counter for an offer that has been used, even if hidden.
      for(const prior of Object.values(s.coupons))if(!next[prior.id]&&prior.usageCount)next[prior.id]={...prior,isActive:false,isPublished:false};
      s.coupons=next;s.couponsManaged=true;
      return Object.values(next);
    });
    return res.json({coupons});
  }catch(e:any){return res.status(Number(e?.statusCode)||500).json({error:e?.message||"Không lưu được ưu đãi."});}
});

bookingRouter.get("/members/wallet",async(req,res)=>{
  const user=await verifyBearerUser(req);if(!user||user.isAdmin)return res.status(401).json({error:"Đăng nhập hội viên."});
  try{
    let w=loadStoreFromDisk().memberWallets[user.uid];
    if(!w&&user.createdAt&&user.createdAt>=WALLET_CUTOVER&&!OWNER_EMAILS.includes(user.email)){
      w=await withStoreLock(s=>ensureNewWallet(s,user));
    }
    res.set("Cache-Control","no-store");
    return res.json(w?{ready:true,...walletSummary(w)}:{ready:false,points:null,entries:[],vouchers:[],rewardedBookingIds:[]});
  }catch(e:any){return res.status(503).json({error:e?.message||"Không tải được ví điểm."});}
});
bookingRouter.post("/members/wallet/redeem",async(req,res)=>{
  const user=await verifyBearerUser(req);if(!user||user.isAdmin)return res.status(401).json({error:"Đăng nhập hội viên."});
  try{
    const result=await withStoreLock(s=>{
      const w=ensureNewWallet(s,user);
      if(!w)throw Object.assign(new Error("Ví điểm cũ cần nhà xe đối soát một lần."),{statusCode:409});
      reconcileWallet(w,Object.values(s.bookings),new Date().toISOString());
      const v=redeemWalletVoucher(w,req.body?.value,"QTPOINT-"+randomBytes(12).toString("hex").toUpperCase(),new Date().toISOString());
      return {voucher:v,ready:true,...walletSummary(w)};
    });
    await sendOwnerPush("member:"+user.uid,{title:"Đổi voucher thành công",message:"Voucher đã có trong ví hội viên.",url:"/member",tag:"voucher-"+result.voucher.code});
    return res.json(result);
  }catch(e:any){return res.status(Number(e?.statusCode)||500).json({error:e?.message||"Không đổi được voucher."});}
});
// Explicit legacy migration: the operator verifies the old balance and credited booking IDs.
bookingRouter.post("/admin/members/wallet-open",async(req,res)=>{
  const admin=await requireAdmin(req,res);if(!admin)return;
  const {uid,openingPoints,creditedBookingIds,currentAdminPassword}=req.body||{};
  if(!checkStoredAdminPassword(currentAdminPassword,requestAdminRecord(req)))return res.status(403).json({error:"Mật khẩu Admin không đúng."});
  if(typeof uid!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||!Number.isSafeInteger(openingPoints)||openingPoints<0||openingPoints>1000000||!Array.isArray(creditedBookingIds)||creditedBookingIds.length>5000)return res.status(400).json({error:"Số dư hoặc danh sách vé không hợp lệ."});
  try{
    const w=await withStoreLock(s=>{
      const p=s.memberProfiles[uid];
      if(!p||p.role==="operator"||OWNER_EMAILS.includes(String(p.email||"").toLowerCase()))throw Object.assign(new Error("Chưa có hồ sơ hội viên hợp lệ trên máy chủ."),{statusCode:404});
      if(s.memberWallets[uid])throw Object.assign(new Error("Ví đã mở, không mở lần thứ hai."),{statusCode:409});
      const awards:Record<string,number>={};
      for(const id of creditedBookingIds){const b=s.bookings[String(id)];if(!b||b.userId!==uid||!["confirmed","completed"].includes(normalizeBookingStatus(b.status,b.paymentReported)))throw Object.assign(new Error("Mã vé đã cộng điểm phải thuộc tài khoản này và còn hiệu lực tích điểm."),{statusCode:400});awards[b.id]=Number(b.rewardPointsAwarded||1);}
      const w=initializeWallet(uid,openingPoints,awards,new Date().toISOString(),false);
      s.memberWallets[uid]=w;
      appendAuditLog(s,{actor:admin.email||admin.uid,action:"Đối soát mở ví hội viên",target:uid,status:"success"});
      return w;
    });
    return res.json({ready:true,...walletSummary(w)});
  }catch(e:any){return res.status(Number(e?.statusCode)||500).json({error:e?.message||"Không mở được ví."});}
});

bookingRouter.get("/members/me", async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const user = await verifyBearerUser(req);
  if (!user) return res.status(401).json({error:"Vui lòng đăng nhập hội viên."});
  const store = loadStoreFromDisk();
  const profile = store.memberProfiles?.[user.uid] || {};
  const verified = store.verifiedMemberPhones?.[user.uid];
  return res.json({profile:{...profile,...store.memberAccountStates?.[user.uid],deletionRequestedAt:store.memberAccountStates?.[user.uid]?.deletionRequestedAt||null,phoneVerifiedAt:verified&&normalizePhoneKey(profile.phone)===verified.phone?verified.verifiedAt:null}});
});
bookingRouter.post("/members/me", async (req: Request, res: Response) => {
  const user = await verifyBearerUser(req);
  if (!user) return res.status(401).json({error:"Vui lòng đăng nhập hội viên."});
  try {
    const fields: Partial<User> = {};
    const body = req.body || {};
    const limits = {name:100,phone:30,birthDate:10,address:300,favPickup:300,favDropoff:300,gender:30,avatarDataUrl:85000} as const;
    for (const field of Object.keys(limits) as Array<keyof typeof limits>) {
      if (typeof body[field] !== "string") continue;
      const value = body[field].trim();
      if (value.length > limits[field]) return res.status(400).json({error:"Thông tin hồ sơ quá dài."});
      if (field === "avatarDataUrl" && value && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return res.status(400).json({error:"Ảnh đại diện không hợp lệ."});
      if (field === "phone" && value && !isValidVnPhone(value)) return res.status(400).json({error:"Số điện thoại không hợp lệ."});
      if (field === "birthDate" && value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || Date.parse(value) > Date.now())) return res.status(400).json({error:"Ngày sinh không hợp lệ."});
      if (field === "name" && !value) return res.status(400).json({error:"Vui lòng nhập họ tên."});
      if (field === "gender" && !["male","female","other","undisclosed"].includes(value)) return res.status(400).json({error:"Giới tính không hợp lệ."});
      (fields as Record<string, unknown>)[field] = value;
    }
    const profile = await withStoreLock(store => {
      store.memberProfiles ||= {};
      const previous = store.memberProfiles[user.uid] || {};
      const merged = {...previous, ...fields, id:user.uid, email:user.email,role:user.isAdmin?"operator" as const:"customer" as const};
      if (normalizePhoneKey(previous.phone)!==normalizePhoneKey(merged.phone)) delete store.verifiedMemberPhones[user.uid];
      store.memberProfiles[user.uid] = merged;
      ensureNewWallet(store,user);
      return {...merged,...store.memberAccountStates?.[user.uid],deletionRequestedAt:store.memberAccountStates?.[user.uid]?.deletionRequestedAt||null,phoneVerifiedAt:store.verifiedMemberPhones[user.uid]?.verifiedAt||null};
    });
    return res.json({profile});
  } catch (err: any) { return res.status(Number(err?.statusCode)||500).json({error:err?.message || "Không lưu được hồ sơ."}); }
});

bookingRouter.get("/bookings/my", async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const authUser = await verifyBearerUser(req);
  if (!authUser) {
    return res.status(401).json({ error: "Vui lòng đăng nhập để xem danh sách vé." });
  }
  const store = requestBookingSnapshots.get(req) || loadStoreFromDisk();

  // Strictly isolate customer records: match authenticated UID OR server-verified phone only.
  // Never trust an unverified ?phone= query parameter from the client.
  const bookings = Object.values(store.bookings)
    .filter((bk) => {
      if (authUser.isAdmin) return true;
      if (bk.userId) return bk.userId === authUser.uid;
      // Only unowned legacy records may be matched using a unique server-verified phone.
      return resolveVerifiedGuestOwner(store, bk.passengerPhone) === authUser.uid;
    })
    .map((booking) => maskUnpublishedDriverInfo({
      ...booking,
      ...(booking.type === "private_charter" && booking.charterVehicle
        ? { charterVehicle: normalizeCharterVehicleLabel(booking.charterVehicle) }
        : {}),
    }))
    .sort((a, b) => (b.bookingDate || "").localeCompare(a.bookingDate || ""));

  const nowMs = Date.now();
  const credits = Object.values(store.reservedCredits).filter(
    (c) =>
      c.status === "active" &&
      c.remainingAmount > 0 &&
      Date.parse(c.expiresAt) > nowMs &&
      (authUser.isAdmin ||
        (c.userId && c.userId === authUser.uid) ||
        (authUser.verifiedPhone && normalizePhoneKey(c.passengerPhone) === authUser.verifiedPhone))
  );

  return res.json({ bookings, reservedCredits: credits });
});


bookingRouter.post("/bookings/charter-request", async (req: Request, res: Response) => {
  try {
    const { passengerName, passengerPhone, travelDate, departureTime, routeSelection, charterVehicle, pickupPoint, dropoffPoint, notes = "" } = req.body as {
      passengerName?: string; passengerPhone?: string; travelDate?: string; departureTime?: string;
      routeSelection?: string; charterVehicle?: string; pickupPoint?: string; dropoffPoint?: string; notes?: string;
    };
    if (!passengerName?.trim() || !isValidVnPhone(passengerPhone || "")) return res.status(400).json({ error: "Vui lòng nhập họ tên và số điện thoại hợp lệ." });
    if (!travelDate || !/^\d{4}-\d{2}-\d{2}$/.test(travelDate) || !departureTime || !/^([01]\d|2[0-3]):[0-5]\d$/.test(departureTime)) return res.status(400).json({ error: "Vui lòng chọn ngày và giờ khởi hành." });
    if (!charterVehicle?.trim() || !pickupPoint?.trim() || !dropoffPoint?.trim()) return res.status(400).json({ error: "Vui lòng chọn loại xe và nhập đầy đủ điểm đón, điểm trả." });
    const authUser = await verifyBearerUser(req);
    const retry=bookingCreateRetry(req,authUser);
    const nowMs = Date.now(), nowIso = new Date(nowMs).toISOString();
    const {bookings:[booking],replayed} = await withBookingCreateRetry(retry,(store) => {
      const id = `charter_${nowMs}_${randomBytes(4).toString("hex")}`;
      const requestCode = `YC${toVietnamDateYYYYMMDD(nowMs).replace(/-/g, "")}${randomBytes(2).toString("hex").toUpperCase()}`;
      const seats = /limousine/i.test(charterVehicle)?11:Number((charterVehicle.match(/(16|11|9|7|4)/) || [])[1] || 4);
      const bk: Booking = {
        id, charterRequestCode: requestCode, type: "private_charter", bookingChannel:"online", ...(normalizeMarketingAttribution(req.body?.marketingAttribution)?{marketingAttribution:normalizeMarketingAttribution(req.body?.marketingAttribution)!}:{}), ...(normalizeContentArticleId(req.body?.contentArticleId)?{contentArticleId:normalizeContentArticleId(req.body?.contentArticleId)!}:{}), bookingDate: nowIso,
        travelDate, departureTime, routeSelection: "CUSTOM",
        passengerName: passengerName.trim(), passengerPhone: normalizePhoneKey(passengerPhone),
        passengerEmail: "", pickupPoint: pickupPoint.trim(), dropoffPoint: dropoffPoint.trim(),
        totalPrice: 0, requiredDepositAmount: 0, depositAmount: 0, status: "pending",
        charterVehicle: charterVehicle.trim().replace(/Limousine VIP 11 chỗ/i,"Limousine VIP 9–11 chỗ"), charterQuoteStatus: "pending_quote",
        notes: String(notes || "").trim(), seatCount: seats, legType: "single",
        userId: authUser?.uid || resolveVerifiedGuestOwner(store,passengerPhone), lookupToken: randomBytes(16).toString("hex"),
        statusHistory: [{ status: "pending", at: nowIso, by: authUser?.uid || normalizePhoneKey(passengerPhone), note: "Khách gửi yêu cầu báo giá bao xe riêng; chưa tạo vé và chưa giữ chỗ." }],
      };
      store.bookings[id] = bk;
      return [bk];
    });
    if(!replayed){
    void mirrorBookingToFirestore(booking);
    await sendAdminWebPush({ title: "Yêu cầu báo giá bao xe riêng mới", message: `${booking.passengerName} · ${booking.charterVehicle} · ${booking.travelDate} ${booking.departureTime}`, url: "/admin" });
    }
    return res.status(replayed?200:201).json({ success: true, booking });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Không gửi được yêu cầu báo giá." });
  }
});

bookingRouter.post("/admin/bookings/charter-quote", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const { bookingId, quoteAmount, quoteMessage = "" } = req.body as { bookingId?: string; quoteAmount?: number; quoteMessage?: string };
    const amount = Math.round(Number(quoteAmount));
    if (!bookingId || !Number.isFinite(amount) || amount <= 0) return res.status(400).json({ error: "Vui lòng nhập mức báo giá hợp lệ." });
    const updated = await withStoreLock((store) => {
      const bk = store.bookings[bookingId];
      if (!bk || bk.type !== "private_charter" || bk.ticketCode || bk.charterArchivedAt || !["pending_quote","quoted"].includes(String(bk.charterQuoteStatus||(!bk.ticketCode?"pending_quote":"")) ) || ["cancelled","completed","no_show"].includes(bk.status)) throw Object.assign(new Error("Không tìm thấy yêu cầu hoặc yêu cầu đã được khách xác nhận."), { statusCode: 404 });
      const nowIso = new Date().toISOString();
      bk.charterQuoteAmount = amount;
      bk.charterQuoteMessage = String(quoteMessage || "").trim();
      bk.charterQuoteStatus = "quoted";
      bk.charterQuoteSentAt = nowIso;
      bk.statusHistory = appendStatusHistory(bk.statusHistory, { status: bk.status, at: nowIso, by: admin.email || admin.uid, note: `Admin gửi báo giá bao xe: ${amount.toLocaleString("vi-VN")}đ` });
      return bk;
    });
    await mirrorBookingToFirestore(updated);
    try{await sendMemberBookingPush([updated],"Đã có báo giá bao xe","Mở tài khoản để xem mức giá và xác nhận yêu cầu.");}catch{}
    return res.json({ success: true, booking: updated });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Không lưu được báo giá." });
  }
});

// Manage the quote queue independently of financial ticket records.
bookingRouter.post("/admin/bookings/charter-manage",async(req:Request,res:Response)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const {bookingId,action,patch,expected}=req.body||{};
 if(typeof bookingId!=="string"||!bookingId||bookingId.length>200||!["edit","cancel","archive","restore"].includes(action))return res.status(400).json({error:"Thao tác không hợp lệ."});
 const fields=["passengerName","pickupPoint","dropoffPoint","travelDate","departureTime","charterVehicle","notes"] as const;
 const limits={passengerName:120,pickupPoint:500,dropoffPoint:500,travelDate:10,departureTime:5,charterVehicle:80,notes:2000};
 if(action==="edit"){
  if(!patch||typeof patch!=="object"||Array.isArray(patch)||!expected||typeof expected!=="object"||Object.keys(patch).some(k=>!fields.includes(k as typeof fields[number]))||!Object.keys(patch).length)return res.status(400).json({error:"Thông tin sửa không hợp lệ."});
  for(const k of fields)if(Object.hasOwn(patch,k)&&(typeof patch[k]!=="string"||patch[k].trim().length>limits[k]||(!patch[k].trim()&&k!=="notes")||typeof expected[k]!=="string"))return res.status(400).json({error:"Kiểm tra lại "+k});
  if(patch.travelDate&&!/^\d{4}-\d{2}-\d{2}$/.test(patch.travelDate)||patch.departureTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(patch.departureTime))return res.status(400).json({error:"Ngày giờ không hợp lệ."});
  if(patch.charterVehicle&&!["Xe 4 chỗ riêng","Xe 7 chỗ riêng","Limousine VIP 9–11 chỗ","Xe 16 chỗ riêng"].includes(patch.charterVehicle))return res.status(400).json({error:"Chọn loại xe hợp lệ."});
 }
 try{
 const booking=await withStoreLock(store=>{
  const b=Object.hasOwn(store.bookings,bookingId)?store.bookings[bookingId]:undefined;
  if(!b||b.type!=="private_charter")throw Object.assign(Error("Không tìm thấy yêu cầu bao xe."),{statusCode:404});
  const now=new Date().toISOString(),closed=["cancelled","completed","no_show"].includes(normalizeBookingStatus(b.status,b.paymentReported)),issued=Boolean(b.ticketCode);
  let note="";
  if(action==="restore"){if(!b.charterArchivedAt)return b;b.charterArchivedAt=null;note="Khôi phục hiển thị yêu cầu bao xe; không đổi trạng thái.";}
  else if(action==="archive"||action==="cancel"){
   if(action==="cancel"&&issued&&!closed)throw Object.assign(Error("Vé đã phát hành còn hiệu lực. Xử lý hủy/đối soát trong Quản lý vé trước."),{statusCode:409});
   if(!issued&&!closed){if(Number(b.depositAmount)>0||b.paymentReported)throw Object.assign(Error("Có thông tin thanh toán. Cần đối soát trước khi hủy."),{statusCode:409});b.status="cancelled";b.charterQuoteStatus="declined";note="Nhà xe hủy yêu cầu chưa phát hành vé.";}
   if(action==="archive"){b.charterArchivedAt=now;note+=(note?" ":"")+(issued?"Chuyển vé đã phát hành khỏi danh sách quản trị; giữ nguyên vé khách, trạng thái và lịch sử thanh toán.":"Chuyển yêu cầu vào lưu trữ.");}
   if(!note)return b;
  }else{
   if(closed||b.charterArchivedAt)throw Object.assign(Error("Không thể sửa yêu cầu đã kết thúc hoặc lưu trữ."),{statusCode:409});
   if(!issued&&(Number(b.depositAmount)>0||b.paymentReported))throw Object.assign(Error("Cần đối soát thanh toán trước khi sửa yêu cầu chưa phát hành."),{statusCode:409});
   const changed:string[]=[];
   for(const k of fields){if(!Object.hasOwn(patch,k))continue;if((b[k]||"")!==expected[k])throw Object.assign(Error("Dữ liệu đã thay đổi. Tải lại trước khi sửa."),{statusCode:409});const next=patch[k].trim();if((b[k]||"")!==next){b[k]=next;changed.push(k)}}
   if(!changed.length)return b;
   // Preserve passenger count for issued tickets when vehicle capacity changes.
   if(!issued&&changed.includes("charterVehicle"))b.seatCount=/limousine/i.test(b.charterVehicle||"")?11:Number(b.charterVehicle?.match(/(16|7|4)/)?.[1]||4);
   if(issued){
    // Keep issued-ticket status, agreed fare, deposit and payment ledger unchanged.
    note="Admin cập nhật thông tin vé bao xe đã phát hành ("+changed.join(", ")+"); không thay đổi giá vé, tiền cọc hoặc lịch sử thanh toán.";
   }else{
    // A changed pre-issue itinerary requires a fresh quote and customer consent.
    b.charterQuoteStatus="pending_quote";b.charterQuoteAmount=0;b.charterQuoteMessage="";b.charterQuoteSentAt="";b.charterQuoteAcceptedAt="";
    note="Nhà xe sửa yêu cầu ("+changed.join(", ")+"); báo giá cũ hết hiệu lực, cần gửi báo giá mới.";
   }
  }
  b.statusHistory=appendStatusHistory(b.statusHistory,{status:b.status,at:now,by:admin.email||admin.uid,note});
  appendAuditLog(store,{actor:admin.email||admin.uid,action:"Quản lý yêu cầu bao xe",target:b.charterRequestCode||b.id,status:"success",detail:note});
  return b;
 });
 await mirrorBookingToFirestore(booking);
 if(action==="edit"||action==="cancel"||action==="archive"&&!booking.ticketCode)try{await sendMemberBookingPush([booking],"Yêu cầu bao xe đã cập nhật","Mở Vé & Tài khoản để kiểm tra trạng thái mới.");}catch{}
 return res.json({success:true,booking});
 }catch(err:any){return res.status(Number(err?.statusCode)||500).json({error:err?.message||"Không cập nhật được yêu cầu."});}
});

bookingRouter.post("/bookings/charter-confirm", async (req: Request, res: Response) => {
  try {
    const {requestCode,passengerPhone,decision,quoteAmount,quoteSentAt}=req.body||{};
    if(typeof requestCode!=="string"||!requestCode.trim()||requestCode.length>100||typeof passengerPhone!=="string"||!isValidVnPhone(passengerPhone)||!["accept","decline"].includes(decision))return res.status(400).json({error:"Thiếu thông tin xác nhận báo giá."});
    const phone=normalizePhoneKey(passengerPhone),nowIso=new Date().toISOString();
    const booking=await withStoreLock(store=>{
      const b=Object.values(store.bookings).find(x=>x.type==="private_charter"&&x.charterRequestCode?.toUpperCase()===requestCode.trim().toUpperCase()&&normalizePhoneKey(x.passengerPhone)===phone);
      if(!b)throw Object.assign(Error("Không tìm thấy yêu cầu."),{statusCode:404});
      if(decision==="accept"&&["customer_accepted","accepted"].includes(String(b.charterQuoteStatus)))return b;
      if(decision==="decline"&&b.charterQuoteStatus==="declined")return b;
      if(b.charterQuoteStatus!=="quoted"||b.charterArchivedAt||b.ticketCode||b.status==="cancelled"||!Number(b.charterQuoteAmount))throw Object.assign(Error("Báo giá không còn chờ phản hồi."),{statusCode:409});
      if(Number(quoteAmount)!==b.charterQuoteAmount||String(quoteSentAt||"")!==String(b.charterQuoteSentAt||""))throw Object.assign(Error("Nhà xe đã cập nhật báo giá. Tải lại để xem giá mới."),{statusCode:409});
      b.charterQuoteStatus=decision==="accept"?"customer_accepted":"declined";
      if(decision==="accept"){b.charterQuoteAcceptedAt=nowIso;}else{b.status="cancelled";}
      b.statusHistory=appendStatusHistory(b.statusHistory,{status:b.status,at:nowIso,by:phone,note:decision==="accept"?"Khách đồng ý báo giá, chờ nhà xe xác nhận phát hành vé.":"Khách từ chối báo giá; chưa phát hành vé."});
      return b;
    });
    await mirrorBookingToFirestore(booking);
    try{await sendAdminWebPush({title:decision==="accept"?"Khách đồng ý báo giá":"Khách từ chối báo giá",message:booking.charterRequestCode+" · "+booking.passengerName,url:"/admin?module=charter_quotes&relatedId="+encodeURIComponent(booking.id)});}catch{}
    return res.json({success:true,booking:maskUnpublishedDriverInfo(booking)});
  }catch(err:any){return res.status(Number(err?.statusCode)||500).json({error:err?.message||"Không xử lý được báo giá."});}
});

bookingRouter.post("/admin/bookings/charter-issue",async(req:Request,res:Response)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const id=req.body?.bookingId;if(typeof id!=="string"||id.length>200)return res.status(400).json({error:"Mã yêu cầu không hợp lệ."});
 try{
  const booking=await withStoreLock(store=>{
   const b=Object.hasOwn(store.bookings,id)?store.bookings[id]:undefined;
   if(!b||b.type!=="private_charter")throw Object.assign(Error("Không tìm thấy yêu cầu."),{statusCode:404});
   if(b.charterQuoteStatus==="accepted"&&b.ticketCode)return b;
   if(b.charterQuoteStatus!=="customer_accepted"||b.charterArchivedAt||b.ticketCode||b.status==="cancelled"||!(Number(b.charterQuoteAmount)>0))throw Object.assign(Error("Khách chưa đồng ý báo giá hoặc yêu cầu đã hủy."),{statusCode:409});
   const now=Date.now(),iso=new Date(now).toISOString();
   // Link issued charter tickets only to a unique member with a server-verified phone.
   b.userId=b.userId||resolveVerifiedGuestOwner(store,b.passengerPhone)||undefined;
   b.ticketCode=generateNextTicketCode(store,now);b.totalPrice=Math.round(Number(b.charterQuoteAmount));b.baseFareAmount=b.totalPrice;
   b.requiredDepositAmount=Math.round(b.totalPrice*0.5);b.depositAmount=0;b.status="awaiting_payment";b.charterQuoteStatus="accepted";
   delete b.holdExpiresAt;b.lookupToken=b.lookupToken||randomBytes(16).toString("hex");
   b.statusHistory=appendStatusHistory(b.statusHistory,{status:b.status,at:iso,by:admin.email||admin.uid,note:"Admin xác nhận đơn bao xe và phát hành vé. Chờ thanh toán cọc."});
   appendAuditLog(store,{actor:admin.email||admin.uid,action:"Phát hành vé bao xe",target:b.ticketCode,status:"success",detail:"Giá khách đã đồng ý: "+b.totalPrice});
   return b;
  });
  await mirrorBookingToFirestore(booking);
  try{await sendMemberBookingPush([booking],"Nhà xe đã phát hành vé bao xe","Mở Vé & Tài khoản để xem vé và thanh toán cọc.");}catch{}
  return res.json({success:true,booking});
 }catch(err:any){return res.status(Number(err?.statusCode)||500).json({error:err?.message||"Không phát hành được vé."});}
});

// Private partner assignments are stored separately from customer-visible tickets.
function readTicketPayer(raw:unknown):TicketPayer|null{
 if(raw===null||raw===undefined)return null;
 if(!raw||typeof raw!=="object"||Array.isArray(raw))throw Object.assign(Error("Đối tác thanh toán không hợp lệ."),{statusCode:400});
 const v=raw as TicketPayer;
 if(typeof v.name!=="string"||!v.name.trim()||v.name.trim().length>150||!["ctv","homestay","other"].includes(v.kind))throw Object.assign(Error("Nhập tên và loại đối tác hợp lệ."),{statusCode:400});
 return {name:v.name.trim().replace(/\s+/g," "),kind:v.kind};
}
function assignTicketPayer(store:BookingEngineStore,b:Booking,payer:TicketPayer|null){
 const rows=store.ticketPayers||={};
 if(payer){
  const known=Object.values(rows).find(p=>p.kind===payer.kind&&p.name.toLocaleLowerCase("vi")===payer.name.toLocaleLowerCase("vi"));
  const directory=store.ticketPayerDirectory||={};
  const key=createHash("sha256").update(payer.kind+":"+payer.name.toLocaleLowerCase("vi")).digest("hex");
  rows[b.id]=directory[key]||known||payer;
  directory[key]=rows[b.id];
 }else delete rows[b.id];
}
// Private reusable address overrides never modify previously issued tickets or public pickup locations.
bookingRouter.get("/admin/ticket-addresses",async(req,res)=>{
 if(!await requireAdmin(req,res))return;res.set("Cache-Control","no-store");
 try{const store=loadStoreFromDisk();return res.json({items:Object.values(store.ticketAddressOverrides||{})});}
 catch{return res.status(503).json({error:"Không tải được danh mục địa chỉ."});}
});
bookingRouter.post("/admin/ticket-addresses",async(req,res)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const {scope,name,previous}=req.body||{};
 if(typeof scope!=="string"||! /^(limousine|shared_car|private_charter)\|(pickup|dropoff)\|[^|]{1,100}$/.test(scope)||typeof name!=="string"||!name.trim()||name.trim().length>300||previous!==undefined&&(typeof previous!=="string"||!previous.trim()||previous.trim().length>300))return res.status(400).json({error:"Địa chỉ không hợp lệ."});
 const norm=(v:string)=>v.trim().replace(/\s+/g," ").toLocaleLowerCase("vi");
 try{const items=await withStoreLock(store=>{
  const rows=store.ticketAddressOverrides||={};
  const key=(v:string)=>createHash("sha256").update(scope+":"+norm(v)).digest("hex");
  if(previous&&norm(previous)!==norm(name))rows[key(previous)]={scope,name:previous.trim(),hidden:true};
  rows[key(name)]={scope,name:name.trim(),hidden:false};
  appendAuditLog(store,{actor:admin.email||admin.uid,action:"Cập nhật địa chỉ gợi ý riêng",target:scope,status:"success",detail:"Không sửa địa chỉ vé đã phát hành."});
  return Object.values(rows);
 });return res.json({items});}catch(e:any){return res.status(Number(e?.statusCode)||500).json({error:e?.message||"Chưa lưu được địa chỉ."});}
});
bookingRouter.get("/admin/ticket-payers",async(req,res)=>{
 if(!await requireAdmin(req,res))return;res.set("Cache-Control","no-store");
 try{
 const store=process.env.VERCEL?await loadEncryptedGitHubStore():loadStoreFromDisk();
 const rows=Object.entries(store.ticketPayers||{}).flatMap(([id,payer])=>{
  const b=Object.hasOwn(store.bookings,id)?store.bookings[id]:undefined;if(!b)return [];
  const ledger=computeBookingLedgerBreakdown(b,store.transactions);
  return [{bookingId:id,payer,ticketCode:b.ticketCode||id,passengerName:b.passengerName,passengerPhone:b.passengerPhone,travelDate:b.travelDate,departureTime:b.departureTime,routeSelection:b.routeSelection,seatCount:b.seatCount||b.seatNumbers?.length||1,type:b.type,status:normalizeBookingStatus(b.status,b.paymentReported),totalPrice:b.totalPrice,paid:ledger.netCashCollected,remaining:ledger.remainingDue,overpaid:ledger.overpaidAmount,refundableCash:ledger.refundableCash}];
 });
 return res.json({rows,partners:[...new Map([...Object.values(store.ticketPayerDirectory||{}),...Object.values(store.ticketPayers||{})].map(p=>[p.kind+":"+p.name.toLocaleLowerCase("vi"),p])).values()]});
 }catch(e:any){return res.status(503).json({error:"Chưa đọc được dữ liệu đối soát."});}
});
bookingRouter.post("/admin/bookings/edit-details",async(req,res)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const {bookingId,patch,expected,payer,expectedPayer,seatEdit}=req.body||{};
 const fields=["passengerName","passengerPhone","passengerEmail","pickupPoint","dropoffPoint","travelDate","departureTime","routeSelection","notes","operatorNotes","charterVehicle"] as const;
 const limits:Record<string,number>={passengerName:120,passengerPhone:20,passengerEmail:200,pickupPoint:300,dropoffPoint:300,travelDate:10,departureTime:5,routeSelection:100,notes:2000,operatorNotes:2000,charterVehicle:100};
 const hasPayer=Object.hasOwn(req.body||{},"payer");
 if(typeof bookingId!=="string"||!bookingId||bookingId.length>200||!patch||typeof patch!=="object"||Array.isArray(patch)||!expected||typeof expected!=="object"||Array.isArray(expected)||Object.keys(patch).some(k=>!fields.includes(k as typeof fields[number]))||!Object.keys(patch).length&&!hasPayer&&!seatEdit)return res.status(400).json({error:"Thông tin sửa không hợp lệ."});
 for(const k of fields)if(Object.hasOwn(patch,k)&&(typeof patch[k]!=="string"||patch[k].trim().length>limits[k]||typeof expected[k]!=="string"||(["passengerName","passengerPhone","pickupPoint","dropoffPoint","travelDate","departureTime","routeSelection"].includes(k)&&!patch[k].trim())))return res.status(400).json({error:"Kiểm tra lại "+k});
 if(seatEdit!==undefined&&(!seatEdit||typeof seatEdit!=="object"||!Number.isSafeInteger(seatEdit.count)||seatEdit.count<1||seatEdit.count>20||!Number.isSafeInteger(seatEdit.totalPrice)||seatEdit.totalPrice<1||!Number.isSafeInteger(seatEdit.expectedCount)||!Number.isSafeInteger(seatEdit.expectedPrice)||!Array.isArray(seatEdit.expectedSeatNumbers)||seatEdit.expectedSeatNumbers.some((n:unknown)=>typeof n!=="string")||!Array.isArray(seatEdit.seatNumbers)||seatEdit.seatNumbers.length>20||seatEdit.seatNumbers.some((n:unknown)=>typeof n!=="string"||! /^[A-Z0-9_-]{1,12}$/i.test(n))))return res.status(400).json({error:"Số ghế, mã ghế hoặc tổng tiền mới không hợp lệ."});
 if(patch.passengerPhone&&!isValidVnPhone(patch.passengerPhone))return res.status(400).json({error:"Số điện thoại không hợp lệ."});
 try{
 const nextPayer=hasPayer?readTicketPayer(payer):null;
 const result=await withStoreLock(store=>{
  const b=Object.hasOwn(store.bookings,bookingId)?store.bookings[bookingId]:undefined;
  const fail=(message:string)=>{throw Object.assign(Error(message),{statusCode:409});};
  if(!b||!b.ticketCode||b.adminArchivedAt||b.type==="combo")throw Object.assign(Error("Không tìm thấy vé xe đang hiển thị."),{statusCode:404});
  const next={...b};const changed:string[]=[];
  for(const k of fields){if(!Object.hasOwn(patch,k))continue;if((b[k]||"")!==expected[k])fail("Vé vừa thay đổi, hãy tải lại.");const val=k==="passengerPhone"?normalizePhoneKey(patch[k]):patch[k].trim();if((b[k]||"")!==val){next[k]=val;changed.push(k);}}
  const oldCount=Math.max(1,b.seatCount||b.seatNumbers?.length||1),oldCodes=b.seatNumbers||[];
  const moving=changed.some(k=>["travelDate","departureTime","routeSelection"].includes(k));
  const resizing=!!seatEdit&&seatEdit.count!==oldCount;
  const status=normalizeBookingStatus(b.status,b.paymentReported);
  const generic=(codes:string[])=>codes.length===0||codes.every((n,i)=>String(n).toUpperCase()==="G"+(i+1));
  if(seatEdit){
   if(seatEdit.expectedCount!==oldCount||seatEdit.expectedPrice!==b.totalPrice||JSON.stringify(seatEdit.expectedSeatNumbers)!==JSON.stringify(oldCodes))fail("Số ghế hoặc giá vé vừa thay đổi. Hãy tải lại.");
   if(!resizing)fail("Số ghế mới phải khác số ghế hiện tại.");
   if(status!=="confirmed")fail("Chỉ sửa số ghế của vé đã xác nhận và chưa kết thúc.");
   if(b.roundTripGroupId)fail("Vé khứ hồi cần xử lý riêng để không sai tiền cọc chung.");
   // Keep actual collected funds intact; excess is derived in reconciliation from the new fare.
   const base=seatEdit.totalPrice-Number(b.pickupSurcharge||0)-Number(b.dropoffSurcharge||0)+Number(b.discountAmount||0);
   if(!Number.isSafeInteger(base)||base<0)fail("Tổng giá mới không đủ bù phụ phí hiện tại. Kiểm tra lại giá.");
   next.seatCount=seatEdit.count;
   if(b.type==="private_charter"){next.seatNumbers=[];next.charterQuoteAmount=seatEdit.totalPrice;}
   else if(generic(oldCodes)){next.seatNumbers=Array.from({length:seatEdit.count},(_,i)=>"G"+(i+1));}
   else{const codes=seatEdit.seatNumbers.map((v:string)=>v.toUpperCase());if(codes.length!==seatEdit.count||new Set(codes).size!==codes.length||codes.some((n:string)=>/^G\d+$/.test(n)))fail("Nhập đủ mã ghế riêng, không trùng, đúng số ghế mới.");next.seatNumbers=codes;}
   next.totalPrice=seatEdit.totalPrice;next.requiredDepositAmount=Math.round(next.totalPrice*0.5);
   if(b.baseFareAmount!==undefined)next.baseFareAmount=base;
   if(b.pickupSurcharge||b.dropoffSurcharge||b.pickupMode||b.dropoffMode)next.needsManualSurchargeCheck=true;
   changed.push("seatCount","seatNumbers","totalPrice","requiredDepositAmount");
   if(b.baseFareAmount!==undefined)changed.push("baseFareAmount");
   if(b.type==="private_charter")changed.push("charterQuoteAmount");
  }
  if(moving||resizing){
   if(!["confirmed","pending_admin_confirmation","awaiting_payment","payment_invalid"].includes(status))fail("Vé đã kết thúc không được đổi chuyến hoặc số ghế.");
   if(!validTripDay(next.travelDate)||!isFutureTripTime(next.travelDate,next.departureTime||""))fail("Chuyến phải chưa khởi hành.");
   if(b.roundTripGroupId)fail("Vé khứ hồi cần xử lý cả hai chiều theo quy trình đổi vé.");
   if(b.type!=="private_charter"){
    if(!["Hà Nội ➔ Mộc Châu","Mộc Châu ➔ Hà Nội","HN_MC","MC_HN","Hà Nội → Mộc Châu","Mộc Châu → Hà Nội"].includes(next.routeSelection||""))fail("Chỉ hỗ trợ hai tuyến chính; tuyến khác cần điều hành riêng.");
    const key=buildTripKey(next.travelDate,next.routeSelection||"",next.departureTime||"");
    const peers=Object.values(store.bookings).filter(x=>x.id!==b.id&&x.type===b.type&&buildTripKey(x.travelDate,x.routeSelection||"",x.departureTime||"")===key);
    const needed=Math.max(1,next.seatCount||next.seatNumbers?.length||1);
    const occupied=peers.filter(x=>isHoldingSeats(x)||["confirmed","completed"].includes(normalizeBookingStatus(x.status,x.paymentReported)));
    // G1..Gn are per-order quantity markers, not assigned vehicle seats.
    if(!generic(next.seatNumbers||[])&&occupied.some(x=>!generic(x.seatNumbers||[])&&x.seatNumbers?.some(n=>next.seatNumbers?.includes(String(n).toUpperCase()))))fail("Chuyến có mã ghế trùng. Hãy chọn mã ghế khác.");
    // Reducing an existing reservation releases capacity even when a trip is locked.
    if(moving||needed>oldCount){
     if(b.type==="limousine"){
      const m=computeTripSeatMetrics(store,key,Date.now(),peers);
      if(["cancelled","departed"].includes(m.tripStatus)||m.remainingSeats<needed||(store.limousineConfig.scheduleExceptions||[]).some(e=>e.type==="blocked"&&e.date===next.travelDate&&normalizeRouteLabel(e.route)===normalizeRouteLabel(next.routeSelection)&&e.time===next.departureTime))fail("Chuyến mới đã khóa hoặc không đủ chỗ. Vui lòng kiểm tra sức chứa.");
     }else if(occupied.reduce((n,x)=>n+Math.max(1,x.seatCount||x.seatNumbers?.length||1),0)+needed>6)fail("Chuyến xe ghép không đủ chỗ.");
    }
   }
   if(moving){next.driverPublished=false;next.driverId="";next.driverName="";next.driverPhone="";next.vehicleId="";next.vehiclePlate="";}
  }
  if(changed.includes("charterVehicle")&&b.type!=="private_charter")fail("Chỉ sửa loại xe trên vé bao xe.");
  if(changed.includes("pickupPoint")){next.pickupCoords=null;next.needsManualSurchargeCheck=true;}
  if(changed.includes("dropoffPoint")){next.dropoffCoords=null;next.needsManualSurchargeCheck=true;}
  if(hasPayer&&JSON.stringify(store.ticketPayers?.[bookingId]||null)!==JSON.stringify(expectedPayer||null))fail("Đơn vị thanh toán vừa thay đổi. Hãy tải lại.");
  const now=new Date().toISOString(),actor=admin.email||admin.uid;
  if(changed.length){next.statusHistory=appendStatusHistory(b.statusHistory,{status:b.status,at:now,by:actor,note:"Admin sửa vé: "+changed.join(", ")});next.changeAuditLog=[...(b.changeAuditLog||[]),{at:now,by:actor,action:"admin_edit_details",before:Object.fromEntries(changed.map(k=>[k,b[k as keyof Booking]])),after:Object.fromEntries(changed.map(k=>[k,next[k as keyof Booking]]))}];}
  store.bookings[b.id]=next;
  if(hasPayer)assignTicketPayer(store,next,nextPayer);
  appendAuditLog(store,{actor,action:"Chỉnh sửa thông tin vé",target:b.ticketCode||b.id,status:"success",detail:changed.join(", ")+(hasPayer?"; đơn vị thanh toán":"")+"; giữ nguyên sổ quỹ."});
  const ledger=computeBookingLedgerBreakdown(next,store.transactions);
  return {booking:next,remainingDue:ledger.remainingDue,overpaidAmount:ledger.overpaidAmount};
 });
 await mirrorBookingToFirestore(result.booking);return res.json({success:true,...result});
 }catch(e:any){return res.status(Number(e?.statusCode)||500).json({error:e?.message||"Không lưu được vé."});}
});

bookingRouter.post("/admin/bookings/manual-create", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const body = req.body || {};
    const type = body.type as "limousine" | "shared_car" | "private_charter";
    const ticketPayer=readTicketPayer(body.payer);
    const passengerName = String(body.passengerName || "").trim();
    const passengerPhone = normalizePhoneKey(String(body.passengerPhone || ""));
    const travelDate = String(body.travelDate || "").trim();
    const departureTime = String(body.departureTime || "").trim();
    const routeSelection = String(body.routeSelection || "").trim();
    const pickupPoint = String(body.pickupPoint || "").trim();
    const dropoffPoint = String(body.dropoffPoint || "").trim();
    const totalPrice = Math.round(Number(body.totalPrice));
    const depositAmount = Math.round(Number(body.depositAmount || 0));
    const seatCount = Math.floor(Number(body.seatCount || 1));
    const seatNumbers = Array.isArray(body.seatNumbers)
      ? body.seatNumbers.map((v: unknown) => String(v).trim().toUpperCase()).filter(Boolean).slice(0, 20)
      : String(body.seatNumbers || "").split(/[，,\s]+/).map((v: string) => v.trim().toUpperCase()).filter(Boolean).slice(0, 20);
    const notes = String(body.notes || "").trim().slice(0, 1000);
    const paymentMethod = body.paymentMethod === "bank_transfer" ? "bank_transfer" : "cash";
    const transactionCode = String(body.transactionCode || "").trim().toUpperCase();
    if (!["limousine", "shared_car", "private_charter"].includes(type)) return res.status(400).json({error:"Loại vé không hợp lệ."});
    if (!passengerName || passengerName.length > 100 || !isValidVnPhone(passengerPhone)) return res.status(400).json({error:"Vui lòng nhập họ tên và số điện thoại hợp lệ."});
    if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(departureTime)) return res.status(400).json({error:"Ngày đi hoặc giờ đi không hợp lệ."});
    if (!pickupPoint || !dropoffPoint || pickupPoint.length > 300 || dropoffPoint.length > 300) return res.status(400).json({error:"Vui lòng nhập điểm đón và điểm trả."});
    if (!Number.isSafeInteger(totalPrice) || totalPrice <= 0 || !Number.isSafeInteger(depositAmount) || depositAmount < 0 || depositAmount > totalPrice) return res.status(400).json({error:"Giá vé hoặc tiền cọc không hợp lệ."});
    if (!Number.isSafeInteger(seatCount) || seatCount < 1 || seatCount > 20) return res.status(400).json({error:"Số hành khách/ghế không hợp lệ."});
    if (type !== "private_charter" && seatNumbers.length && seatNumbers.length !== seatCount) return res.status(400).json({error:"Số ghế đã chọn phải khớp số lượng ghế."});
    if (paymentMethod === "bank_transfer" && depositAmount > 0 && !transactionCode) return res.status(400).json({error:"Vui lòng nhập mã giao dịch ngân hàng hoặc chọn tiền mặt."});
    const created = await withStoreLock((store) => {
      if (type !== "private_charter" && seatNumbers.length) {
        const conflict = Object.values(store.bookings).some((bk) =>
          bk.type === type && bk.travelDate === travelDate && bk.departureTime === departureTime &&
          (bk.routeSelection || "Hà Nội ➔ Mộc Châu") === (routeSelection || "Hà Nội ➔ Mộc Châu") &&
          isHoldingSeats(bk) && (bk.seatNumbers || []).some((seat) => seatNumbers.includes(String(seat).toUpperCase()))
        );
        if (conflict) throw Object.assign(new Error("Ghế đã có khách giữ hoặc đặt. Vui lòng kiểm tra lại sơ đồ ghế."), {statusCode:409});
      }
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const id = `bk_${nowMs}_${randomBytes(4).toString("hex")}`;
      const ticketCode = generateNextTicketCode(store, nowMs);
      const lookupToken = randomBytes(16).toString("hex");
      const isPaid = depositAmount > 0;
      const booking: Booking = {
        id, ticketCode, userId: resolveVerifiedGuestOwner(store, passengerPhone) || undefined, type, bookingChannel:"admin", bookingDate: nowIso, travelDate, departureTime,
        routeSelection: type === "private_charter" ? "CUSTOM" : routeSelection || "Hà Nội ➔ Mộc Châu",
        passengerName, passengerPhone, passengerEmail: "",
        pickupPoint, dropoffPoint, totalPrice,
        requiredDepositAmount: Math.round(totalPrice * 0.5),
        depositAmount, actualAmountReceived: depositAmount,
        status: "confirmed", confirmedAt: nowIso, confirmedBy: admin.email || admin.uid,
        paymentReported: isPaid, seatCount: type === "private_charter" ? seatCount : seatCount,
        seatNumbers: type === "private_charter" ? [] : (seatNumbers.length ? seatNumbers : Array.from({length:seatCount},(_,i)=>`G${i+1}`)),
        charterVehicle: type === "private_charter" ? String(body.charterVehicle || "Xe riêng").slice(0,100) : undefined,
        ...(type === "private_charter" ? { charterQuoteStatus: "accepted" as const, charterQuoteAmount: totalPrice } : {}),
        legType: "single", lookupToken, notes,
        statusHistory: [{status:"confirmed",at:nowIso,by:admin.email||admin.uid,note:"Admin tạo vé trực tiếp theo thông tin khách cung cấp."}],
      };
      store.bookings[id] = booking;
      if(ticketPayer)assignTicketPayer(store,booking,ticketPayer);
      if (depositAmount > 0) {
        const code = paymentMethod === "bank_transfer" ? transactionCode : `ADMIN-CASH-${ticketCode}`;
        if (paymentMethod === "bank_transfer") {
          const key = code.replace(/[^A-Z0-9]/g,"");
          if (store.usedTransactionCodes[key]?.length) throw Object.assign(new Error("Mã giao dịch ngân hàng đã được sử dụng."),{statusCode:409});
          store.usedTransactionCodes[key] = [id];
        }
        store.transactions.unshift({
          id:`tx_${nowMs}_${randomBytes(3).toString("hex")}`, bookingId:id, ticketCode,
          tripKey:buildTripKey(travelDate,booking.routeSelection||"",departureTime),
          travelDate,departureTime,routeSelection:normalizeRouteLabel(booking.routeSelection),
          transactionCode:code,type:"deposit",method:paymentMethod,amount:depositAmount,signedAmount:depositAmount,
          status:"confirmed",timestamp:nowIso,confirmedBy:admin.email||admin.uid,
          notes:"Tiền cọc ghi nhận khi Admin tạo vé trực tiếp.",immutable:true,
        });
      }
      appendAuditLog(store,{actor:admin.email||admin.uid,action:"Admin tạo vé trực tiếp",target:ticketCode,status:"success",detail:`${type} · ${passengerName} · ${totalPrice.toLocaleString("vi-VN")}đ`});
      return booking;
    });
    void mirrorBookingToFirestore(created);
    try { await sendMemberBookingPush([created],"Nhà xe đã tạo vé cho bạn","Mở trang chủ, chọn Tra cứu vé và nhập mã vé cùng số điện thoại để xem chi tiết."); } catch {}
    return res.status(201).json({success:true,booking:created});
  } catch (err:any) {
    return res.status(Number(err?.statusCode)||500).json({error:err?.message||"Không tạo được vé."});
  }
});

bookingRouter.post("/bookings/lookup", async (req: Request, res: Response) => {
  const { ticketCode, phone, lookupToken } = req.body || {};
  res.set("Cache-Control", "no-store");
  const codeUpper = typeof ticketCode === "string" ? ticketCode.normalize("NFKC").trim().replace(/^#/, "").replace(/\s+/g, "").toUpperCase() : "";
  const phoneKey = normalizePhoneKey(typeof phone === "string" ? phone : "");
  const validToken = typeof lookupToken === "string" && lookupToken.length >= 16 && lookupToken.length <= 128;
  if (!codeUpper && !phoneKey && !validToken) return res.status(400).json({error:"Nhập mã vé hoặc số điện thoại đặt vé."});
  if (phoneKey && !isValidVnPhone(phoneKey)) return res.status(400).json({error:"Số điện thoại đặt vé không hợp lệ."});
  if (codeUpper.length > 100) return res.status(400).json({error:"Mã vé không hợp lệ."});
  const store = requestBookingSnapshots.get(req)||loadStoreFromDisk();
  const matches = Object.values(store.bookings).filter(bk => {
    if (validToken && bk.lookupToken === lookupToken) return true;
    const codeMatch = Boolean(codeUpper && [bk.ticketCode,bk.charterRequestCode,bk.id].some(v=>v && v.toUpperCase() === codeUpper));
    const phoneMatch = Boolean(phoneKey && normalizePhoneKey(bk.passengerPhone) === phoneKey);
    return codeUpper && phoneKey ? codeMatch && phoneMatch : codeUpper ? codeMatch : phoneMatch;
  });
  if (!(codeUpper && phoneKey) && !validToken) return res.json({bookings:[],reservedCredits:[],lookupLimited:true,previews:[]});
  if (!matches.length) return res.status(404).json({error:"Thông tin tra cứu không chính xác. Vui lòng kiểm tra lại."});
  // An invalid token may never turn a single-identifier request into a full lookup.
  if (!(codeUpper && phoneKey)) {
    const authorized = matches.filter(b=>validToken && b.lookupToken === lookupToken);
    matches.splice(0,matches.length,...authorized);
    if (!matches.length) return res.status(404).json({error:"Không tìm thấy vé phù hợp."});
  }

  // Include round-trip sibling if matching same roundTripGroupId and same phone
  const groupIds = new Set(matches.map((m) => m.roundTripGroupId).filter(Boolean));
  const fullList = Object.values(store.bookings)
    .filter((bk) => {
      if (matches.some((m) => m.id === bk.id)) return true;
      return Boolean(bk.roundTripGroupId && groupIds.has(bk.roundTripGroupId) && matches.some(m=>m.roundTripGroupId===bk.roundTripGroupId && normalizePhoneKey(m.passengerPhone)===normalizePhoneKey(bk.passengerPhone)));
    })
    .map(b=>{const clean={...maskUnpublishedDriverInfo(b)}; delete clean.operatorNotes; return clean;});

  const nowMs = Date.now();
  const credits = Object.values(store.reservedCredits).filter(
    (c) =>
      c.status === "active" &&
      c.remainingAmount > 0 &&
      Date.parse(c.expiresAt) > nowMs &&
      phoneKey &&
      normalizePhoneKey(c.passengerPhone) === phoneKey
  );

  return res.json({ bookings: fullList, reservedCredits: credits });
});

bookingRouter.post("/bookings/request-passenger-change", async (req: Request, res: Response) => {
  try {
    const authUser = await verifyBearerUser(req);
    const { bookingId, requestedName, requestedPhone, note, lookupToken, verifyPhone } = req.body as {
      bookingId?: string;
      requestedName?: string;
      requestedPhone?: string;
      note?: string;
      lookupToken?: string;
      verifyPhone?: string;
    };

    if (!bookingId || !requestedName?.trim() || !requestedPhone || !isValidVnPhone(requestedPhone)) {
      return res.status(400).json({ error: "Vui lòng nhập đầy đủ tên và số điện thoại hợp lệ cho hành khách mới." });
    }

    const updated = await withStoreLock((store) => {
      const bk = store.bookings[bookingId];
      if (!bk) throw Object.assign(new Error("Không tìm thấy vé."), { statusCode: 404 });

      const authorized =
        authUser?.isAdmin ||
        (authUser?.uid && bk.userId === authUser.uid) ||
        (lookupToken && bk.lookupToken === lookupToken) ||
        (verifyPhone && normalizePhoneKey(verifyPhone) === normalizePhoneKey(bk.passengerPhone));
      if (!authorized) {
        throw Object.assign(new Error("Không đủ quyền gửi yêu cầu đổi thông tin vé này."), {
          statusCode: 403,
        });
      }

      const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
      if (canonical !== "confirmed" && canonical !== "pending_admin_confirmation") {
        throw Object.assign(new Error("Chỉ có thể gửi yêu cầu đổi người đi cho vé đang chờ duyệt hoặc đã xác nhận."), {
          statusCode: 400,
        });
      }

      const nowIso = new Date().toISOString();
      bk.passengerChangeRequest = {
        requestedName: requestedName.trim(),
        requestedPhone: normalizePhoneKey(requestedPhone),
        requestedAt: nowIso,
        requestedByUid: authUser?.uid || "",
        note: note?.trim() || "",
        status: "pending",
      };
      bk.changeAuditLog = [
        ...(bk.changeAuditLog || []),
        {
          at: nowIso,
          by: authUser?.uid || normalizePhoneKey(bk.passengerPhone),
          action: "request_passenger_change",
          before: { passengerName: bk.passengerName, passengerPhone: bk.passengerPhone },
          after: {
            requestedName: requestedName.trim(),
            requestedPhone: normalizePhoneKey(requestedPhone),
          },
        },
      ];
      // Important: old passengerName & passengerPhone remain valid until Admin approves!
      return bk;
    });

    void mirrorBookingToFirestore(updated);
    await sendAdminWebPush({
      title: `Yêu cầu đổi thông tin: ${updated.ticketCode}`,
      message: `Khách yêu cầu đổi sang ${updated.passengerChangeRequest?.requestedName} (${updated.passengerChangeRequest?.requestedPhone}) — Chờ Admin duyệt.`,
      tag: `change-req-${updated.id}`,
      url: "/admin",
      metadata: { bookingId: updated.id, ticketCode: updated.ticketCode },
    });
    return res.json({
      success: true,
      message: "Đã gửi yêu cầu đổi tên/SĐT hành khách. Thông tin cũ vẫn giữ hiệu lực cho đến khi Admin duyệt.",
      booking: maskUnpublishedDriverInfo(updated),
    });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({
      error: err?.message || "Không thể gửi yêu cầu đổi thông tin hành khách.",
    });
  }
});

// =========================================================================
// 2. ADMIN ENDPOINTS (Bearer Token Verified Against OWNER_EMAILS / Custom Claim)
// =========================================================================

interface ServiceOrder {id:string;kind:"taxi"|"motorbike"|"other";serviceName?:string;customerName:string;customerPhone:string;customerUid:string;status:"pending"|"contacted"|"confirmed"|"completed"|"cancelled";createdAt:string;travelDate?:string;departureTime?:string;pickupPoint?:string;dropoffPoint?:string;seats?:number;bikeType?:string;quantity?:number;startDate?:string;endDate?:string;deliveryLocation?:string;notes?:string;quotedPrice?:number;ticketCode?:string;confirmedAt?:string}
const serviceStatuses=["pending","contacted","confirmed","completed","cancelled"];
function serviceDate(v:unknown):v is string{return typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;}
function publicServiceOrder(o:ServiceOrder){const {customerUid,...rest}=o;return rest;}
bookingRouter.post("/services/request",async(req,res)=>{
  const input=req.body||{},kind=input.kind;
  const str=(key:string,max=500)=>typeof input[key]==="string"?input[key].trim().slice(0,max):"";
  const customerName=str("customerName",100),customerPhone=normalizePhoneKey(str("customerPhone",40));
  if(!["taxi","motorbike","other"].includes(kind)||customerName.length<2||!isValidVnPhone(customerPhone))return res.status(400).json({error:"Kiểm tra tên khách, SĐT và dịch vụ."});
  if(kind==="taxi"&&(!serviceDate(input.travelDate)||!str("pickupPoint")||!str("dropoffPoint")||![4,7,9,16].includes(Number(input.seats))))return res.status(400).json({error:"Nhập ngày sử dụng, điểm đón, điểm đến và loại xe."});
  if(kind==="motorbike"&&(!serviceDate(input.startDate)||!serviceDate(input.endDate)||input.endDate<input.startDate||!str("deliveryLocation")||!Number.isInteger(Number(input.quantity))||Number(input.quantity)<1||Number(input.quantity)>20))return res.status(400).json({error:"Nhập ngày nhận/trả, số lượng và nơi giao xe."});
  if(kind==="other"&&(!str("serviceName",120)||!serviceDate(input.travelDate)))return res.status(400).json({error:"Nhập dịch vụ và ngày sử dụng."});
  const user=await verifyBearerUser(req);
  try{
    const order=await withStoreLock(s=>{
      const id="DV-"+randomBytes(8).toString("hex").toUpperCase();
      const o:ServiceOrder={id,kind,serviceName:str("serviceName",120),customerName,customerPhone,customerUid:user?.uid||resolveVerifiedGuestOwner(s,customerPhone),status:"pending",createdAt:new Date().toISOString(),notes:str("notes",1500),quotedPrice:0};
      if(kind==="taxi"){Object.assign(o,{travelDate:input.travelDate,departureTime:str("departureTime",5),pickupPoint:str("pickupPoint"),dropoffPoint:str("dropoffPoint"),seats:Number(input.seats)});}
      else if(kind==="motorbike"){Object.assign(o,{startDate:input.startDate,endDate:input.endDate,bikeType:str("bikeType",60),quantity:Number(input.quantity),deliveryLocation:str("deliveryLocation")});}
      else Object.assign(o,{travelDate:input.travelDate,quantity:Math.max(1,Math.min(100,Number(input.quantity)||1))});
      s.serviceRequests[id]=o;return o;
    });
    await sendAdminWebPush({title:"Yêu cầu dịch vụ mới",message:"Mã "+order.id+" cần xử lý.",url:"/admin",tag:"service-"+order.id});
    if(order.customerUid)await sendOwnerPush("member:"+order.customerUid,{title:"Đã tiếp nhận yêu cầu dịch vụ",message:"Mở Hội viên để theo dõi báo giá.",url:"/member",tag:"service-"+order.id});
    return res.status(201).json({order:publicServiceOrder(order)});
  }catch(e:any){return res.status(503).json({error:e?.message||"Không lưu được yêu cầu dịch vụ."});}
});
bookingRouter.get("/admin/services",async(req,res)=>{if(!await requireAdmin(req,res))return;return res.json({orders:Object.values(loadStoreFromDisk().serviceRequests).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))});});
bookingRouter.get("/members/services",async(req,res)=>{const user=await verifyBearerUser(req);if(!user)return res.status(401).json({error:"Đăng nhập hội viên."});return res.json({orders:Object.values(loadStoreFromDisk().serviceRequests).filter(o=>o.customerUid===user.uid).map(publicServiceOrder)});});
bookingRouter.post("/services/lookup",async(req,res)=>{
  const code=typeof req.body?.code==="string"?req.body.code.trim().toUpperCase():"",phone=normalizePhoneKey(typeof req.body?.phone==="string"?req.body.phone:"");
  if(!code&&!isValidVnPhone(phone))return res.status(400).json({error:"Nhập mã dịch vụ hoặc SĐT."});
  const found=Object.values(loadStoreFromDisk().serviceRequests).filter(o=>(!code||o.id===code||o.ticketCode===code)&&(!phone||o.customerPhone===phone));
  // Full ticket details require both identifiers; one identifier only shows status.
  return res.json({orders:found.slice(0,20).map(o=>code&&isValidVnPhone(phone)?publicServiceOrder(o):{id:code?o.id:"••••"+o.id.slice(-4),kind:o.kind,serviceName:o.serviceName,status:o.status,ticketCode:code?o.ticketCode:undefined})});
});
bookingRouter.post("/admin/services/status",async(req,res)=>{
  const admin=await requireAdmin(req,res);if(!admin)return;
  const {id,status,quotedPrice}=req.body||{};
  if(typeof id!=="string"||!serviceStatuses.includes(status)||quotedPrice!==undefined&&(!Number.isSafeInteger(quotedPrice)||quotedPrice<0||quotedPrice>100000000))return res.status(400).json({error:"Trạng thái hoặc báo giá không hợp lệ."});
  try{
    const order=await withStoreLock(s=>{
      const o=s.serviceRequests[id];if(!o)throw Object.assign(new Error("Không tìm thấy đơn dịch vụ máy chủ."),{statusCode:404});
      if(o.status==="cancelled"||o.status==="completed")throw Object.assign(new Error("Đơn đã kết thúc."),{statusCode:409});
      if(quotedPrice!==undefined)o.quotedPrice=quotedPrice;
      if(status==="confirmed"){if(!o.quotedPrice||o.quotedPrice<=0)throw Object.assign(new Error("Nhập giá tiền đã thống nhất với khách trước khi xác nhận."),{statusCode:400});o.ticketCode||="DVV-"+randomBytes(8).toString("hex").toUpperCase();o.confirmedAt||=new Date().toISOString();}
      if(status==="completed"&&!o.ticketCode)throw Object.assign(new Error("Xác nhận đơn trước khi hoàn thành."),{statusCode:400});
      o.status=status;return o;
    });
    if(order.customerUid)await sendOwnerPush("member:"+order.customerUid,{title:status==="confirmed"?"Đơn dịch vụ đã xác nhận":"Đơn dịch vụ đã cập nhật",message:"Mở Hội viên để xem vé, giá và lịch sử dụng.",url:"/member",tag:"service-"+order.id});
    return res.json({order});
  }catch(e:any){return res.status(Number(e?.statusCode)||500).json({error:e?.message||"Không cập nhật được đơn."});}
});


const travelMapCategories = MAP_CATEGORIES;
const travelMapBusiness = MAP_BUSINESS;
interface TravelMapPlace {
  id:string; name:string; category:string; icon:string; iconMode:"auto"|"manual"; lat:number; lng:number;
  active:boolean; partner:boolean; start:string; end:string; description:string; highlights:string;
  price:string; hours:string; condition:string; photos:{url:string;caption:string;credit:string;source:string;license:string;date:string}[]; contact:string; source:string;
}
const mapText=(value:unknown,max:number)=>typeof value==="string"?value.trim().slice(0,max):"";
function mapHttps(value:unknown){const v=mapText(value,2048);if(!v)return "";try{const u=new URL(v);return u.protocol==="https:"&&!u.username&&!u.password?v:"";}catch{return "";}}
function mapDate(value:unknown){const v=mapText(value,10);if(v&&(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v+"T00:00:00Z").toISOString().slice(0,10)!==v))throw Error("Ngày không hợp lệ.");return v;}
function mapInRegion(p:{lat:number;lng:number}){return Number.isFinite(p.lat)&&Number.isFinite(p.lng)&&p.lat>=20.54&&p.lat<=21.18&&p.lng>=104.24&&p.lng<=105.10;}
function validateTravelMap(input:unknown):TravelMapPlace[]{
  if(!Array.isArray(input)||input.length>1000)throw Error("Danh sách tối đa 1.000 điểm.");
  if(Buffer.byteLength(JSON.stringify(input),"utf8")>350000)throw Error("Dữ liệu bản đồ quá lớn (350 KB). Dùng URL HTTPS cho ảnh hoặc giảm kích thước ảnh.");
  const ids=new Set<string>();
  return input.map((p:any)=>{
    if(!p||typeof p!=="object"||!mapText(p.name,120)||!travelMapCategories.has(p.category)||typeof p.lat!=="number"||typeof p.lng!=="number"||!mapInRegion(p))throw Error("Tên, loại hoặc tọa độ ngoài vùng Mộc Châu – Vân Hồ không hợp lệ.");
    const id=mapText(p.id,100)||randomBytes(12).toString("hex");if(ids.has(id))throw Error("Trùng mã địa điểm: "+id);ids.add(id);
    const start=mapDate(p.start),end=mapDate(p.end);if(start&&end&&start>end)throw Error("Ngày kết thúc trước ngày bắt đầu.");
    if(p.photos!==undefined&&(!Array.isArray(p.photos)||p.photos.length>8))throw Error("Mỗi điểm tối đa 8 ảnh.");
    const photos=(p.photos||[]).map((ph:any)=>{const raw=typeof ph?.url==="string"?ph.url:"";const url=/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)&&raw.length<=300000?raw:mapHttps(raw);if(!url)throw Error("Ảnh không hợp lệ: dùng URL HTTPS hoặc ảnh nén.");return {url,caption:mapText(ph.caption,250),credit:mapText(ph.credit,250),source:mapHttps(ph.source),license:mapHttps(ph.license),date:mapDate(ph.date)};});
    return {id,name:mapText(p.name,120),category:p.category,icon:mapText(p.icon,50),iconMode:p.iconMode==="manual"?"manual":"auto",lat:p.lat,lng:p.lng,active:p.active===true,partner:p.partner===true,start,end,description:mapText(p.description,4000),highlights:mapText(p.highlights,1200),price:mapText(p.price,200),hours:mapText(p.hours,200),condition:mapText(p.condition,500),photos,contact:mapText(p.contact,500),source:mapHttps(p.source)};
  });
}
bookingRouter.get("/map/places",(req,res)=>{
  res.set("Cache-Control","public, max-age=0, s-maxage=60");
  return res.json((requestBookingSnapshots.get(req)||loadStoreFromDisk()).mapPlaces?.filter(p=>isPublicMapPlace(p))||[]);
});
bookingRouter.get("/admin/map/places",async(req,res)=>{
  res.set("Cache-Control","no-store");if(!await requireAdmin(req,res))return;
  const s=loadStoreFromDisk();return res.json({places:s.mapPlaces||[],revision:s.mapRevision||0});
});
bookingRouter.post("/admin/map/places",async(req,res)=>{
  if(!await requireAdmin(req,res))return;
  let places:TravelMapPlace[];try{places=validateTravelMap(req.body?.places);}catch(e:any){return res.status(400).json({error:e.message});}
  try{
    const result=await withStoreLock(s=>{
      if(!Number.isSafeInteger(req.body?.revision)||req.body.revision!==(s.mapRevision||0))throw Object.assign(new Error("Bản đồ đã được thay đổi ở thiết bị khác. Tải lại dữ liệu trước khi lưu."),{statusCode:409});
      s.mapPlaces=places;s.mapRevision=(s.mapRevision||0)+1;return {places:s.mapPlaces,revision:s.mapRevision};
    });return res.json(result);
  }catch(e:any){return res.status(Number(e.statusCode)||503).json({error:e.message||"Không lưu được bản đồ."});}
});
const mapResolveRate=new Map<string,{at:number;count:number}>();
const mapShortUrl=(value:unknown)=>typeof value==="string"&&/^https:\/\/(?:maps\.app\.goo\.gl\/[A-Za-z0-9_-]{3,100}|goo\.gl\/maps\/[A-Za-z0-9_-]{3,100})\/?(?:\?[A-Za-z0-9_=&%.,+~-]{0,500})?$/.test(value);
function mapFullUrl(value:string){try{const u=new URL(value);return value.length<=16000&&u.protocol==="https:"&&!u.username&&!u.password&&!u.port&&["google.com","www.google.com","google.com.vn","www.google.com.vn","maps.google.com","maps.google.com.vn"].includes(u.hostname)&&(/^\/maps(?:\/|$)/.test(u.pathname)||u.hostname.startsWith("maps.google."));}catch{return false;}}
bookingRouter.post("/map/resolve",async(req,res)=>{
  res.set("Cache-Control","no-store");
  const origin=req.get("Origin"),site=req.get("Sec-Fetch-Site");
  if(site&&site!=="same-origin"&&site!=="none"||origin&&(()=>{try{return new URL(origin).host!==req.get("host");}catch{return true;}})())return res.status(403).json({error:"Yêu cầu khác nguồn bị từ chối."});
  let url=req.body?.url;if(!mapShortUrl(url))return res.status(400).json({error:"Chỉ chấp nhận link chia sẻ Google Maps hợp lệ."});
  const now=Date.now(),key=req.ip||"unknown";
  for(const [k,v] of mapResolveRate)if(now-v.at>=60000)mapResolveRate.delete(k);
  const r=mapResolveRate.get(key)||{at:now,count:0};if(r.count>=12){res.set("Retry-After","60");return res.status(429).json({error:"Quá nhiều yêu cầu, thử lại sau."});}r.count++;mapResolveRate.set(key,r);
  try{for(let i=0;i<3;i++){const response=await fetch(url,{redirect:"manual",signal:AbortSignal.timeout(6000),headers:{"User-Agent":"Mozilla/5.0 (compatible; MapsLinkResolver/1.0)"}});const next=response.headers.get("location");await response.body?.cancel().catch(()=>{});if(response.status<300||response.status>=400||!next)break;const target=new URL(next,url).href;if(mapFullUrl(target))return res.json({url:target});if(!mapShortUrl(target))break;url=target;}}
  catch{/* never fetch a destination outside the short-link allowlist */}
  return res.status(422).json({error:"Google chưa trả tọa độ đầy đủ. Hãy dán tọa độ ghim hoặc link đầy đủ."});
});

// Trust records are private to the admin directory; public clients receive exact lookup matches only.
const defaultTrustRecords=[{id:"tp1",code:"QT-OFFICIAL-01",category:"Nhà xe & Vé",name:"Mộc Châu Travel – QT Limousine (xedimocchau.com)",phone:"0971050324",page:"xedimocchau.com • Zalo 0971050324",bank:"MB Bank • 567866663456 • TRAN HONG QUAN",note:"Đơn vị vận hành chính chủ QT Limousine.",isPublished:true}];
const trustRecords=(store:BookingEngineStore)=>Object.values(store.managedTravel?.trust||Object.fromEntries(defaultTrustRecords.map(r=>[r.id,r])));
const trustNorm=(v:unknown)=>String(v||"").normalize("NFC").trim().toLowerCase().replace(/\s+/g," ");
const trustDigits=(v:unknown)=>String(v||"").replace(/[\s.()+-]/g,"").replace(/^84(?=\d{9}$)/,"0");
const trustUrl=(v:unknown)=>trustNorm(v).replace(/^https?:\/\//,"").replace(/^www\./,"").replace(/\/$/,"");
const trustRate=new Map<string,{at:number;count:number}>();
bookingRouter.post("/trust/lookup",(req,res)=>{
 res.set("Cache-Control","no-store");const q=trustNorm(req.body?.query);
 if(q.length<3||q.length>250)return res.status(400).json({error:"Nhập đầy đủ tên, số điện thoại, số tài khoản hoặc mã xác thực."});
 const now=Date.now(),key=req.ip||"unknown";for(const [k,v] of trustRate)if(now-v.at>60000)trustRate.delete(k);
 const rate=trustRate.get(key)||{at:now,count:0};if(rate.count>=20)return res.status(429).json({error:"Quá nhiều lượt tra cứu. Vui lòng thử lại sau."});rate.count++;trustRate.set(key,rate);
 const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
 const items=trustRecords(store).filter(r=>r.isPublished!==false&&(
 [r.name,r.code,r.page,...String(r.page||"").split("•")].some(v=>trustNorm(v)===q||trustUrl(v)===trustUrl(q))||
 (/^[+\d\s.()-]+$/.test(q)&&trustDigits(q).length>=8&&[r.phone,...String(r.bank||"").split("•")].some(v=>trustDigits(v)===trustDigits(q)))
 ));
 return res.json({items});
});
bookingRouter.get("/admin/trust-records",async(req,res)=>{
 res.set("Cache-Control","no-store");const admin=await requireAdmin(req,res);if(!admin)return;
 return res.json({items:trustRecords(requestBookingSnapshots.get(req)||loadStoreFromDisk())});
});
bookingRouter.post("/admin/trust-records",async(req,res)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const {action,row,id}=req.body||{};const key=action==="delete"?id:row?.id;
 if(typeof key!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(key)||["__proto__","constructor","prototype"].includes(key)||!["save","delete"].includes(action))return res.status(400).json({error:"Thao tác không hợp lệ."});
 const fields=["code","category","name","phone","page","bank","note"];
 if(action==="save"&&(!row||fields.some(k=>typeof row[k]!=="string"||row[k].length>1000)||!row.name.trim()||!row.code.trim()||typeof row.isPublished!=="boolean"))return res.status(400).json({error:"Nhập tên, mã xác thực và thông tin hợp lệ."});
 try{const items=await withStoreLock(s=>{const rows=Object.fromEntries(trustRecords(s).map(r=>[r.id,r]));if(action==="delete")delete rows[key];else rows[key]={id:key,...Object.fromEntries(fields.map(k=>[k,row[k].trim()])),isPublished:row.isPublished};s.managedTravel||={};s.managedTravel.trust=rows;appendAuditLog(s,{actor:admin.email||admin.uid,action:"Quản lý Check uy tín",target:key,status:"success",detail:action});return Object.values(rows)});return res.json({items});}catch(e:any){return res.status(503).json({error:e.message||"Không lưu được dữ liệu."});}
});

const seoBase="https://xedimocchau.com";
const seoEscape=(v:unknown)=>String(v??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]||ch));
const seoSlug=(a:any)=>typeof a.slug==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.slug)?a.slug:SEO_ARTICLE_SLUGS[a.id]||a.id;
function seoDate(value:unknown):string{
 const text=String(value??"").trim();if(!text)return "";
 const dmy=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
 const date=dmy?new Date(Date.UTC(Number(dmy[3]),Number(dmy[2])-1,Number(dmy[1]))):new Date(text);
 return Number.isNaN(date.getTime())?"":date.toISOString();
}
function seoBreadcrumb(items:Array<{name:string,url:string}>){
 return {"@type":"BreadcrumbList","itemListElement":items.map((item,index)=>({"@type":"ListItem",position:index+1,name:item.name,item:item.url}))};
}
type EditorialKind="articles"|"explore"|"destinations";
const editorialManifest=(kind:EditorialKind)=>kind==="articles"?"managed_articles_v1":kind==="explore"?"managed_explore_v1":"managed_destinations_v1";
async function managedArticleOverlay(store:BookingEngineStore,kind:EditorialKind="articles"):Promise<{rows:Record<string,any>;sha?:string}>{
 const legacy=store.managedTravel?.[kind]||{};
 if(!process.env.VERCEL)return {rows:{...legacy},sha:undefined as string|undefined};
 const saved=await readCmsFile(editorialManifest(kind));
 if(saved?.data?.version===2){
  const parts=saved.data.parts;
  if(!Array.isArray(parts)||parts.length>128||parts.some((p:any)=>typeof p!=="string"||!/^managed_article_part_[a-f0-9]{64}$/.test(p))||new Set(parts).size!==parts.length)throw Error("Danh mục kho bài viết không hợp lệ.");
  const rows:Record<string,any>={...legacy};
  for(let i=0;i<parts.length;i+=8){
   const batch=await Promise.all(parts.slice(i,i+8).map((p:string)=>readCmsFile(p)));
   for(const part of batch){if(!part?.data?.rows||typeof part.data.rows!=="object"||Array.isArray(part.data.rows))throw Error("Thiếu phân vùng bài viết; không ghi đè.");Object.assign(rows,part.data.rows);}
  }
  return {rows,sha:saved.sha};
 }
 if(saved&&(!saved.data||typeof saved.data.rows!=="object"||Array.isArray(saved.data.rows)||!saved.data.rows))throw Error("Kho bài viết không hợp lệ; không ghi đè.");
 return {rows:{...legacy,...(saved?.data.rows||{})},sha:saved?.sha};
}
function articleStorageParts(rows:Record<string,any>){
 const parts:Array<{name:string;data:{rows:Record<string,any>}}>=[];
 let group:Record<string,any>={},bytes=0;
 const flush=()=>{if(!Object.keys(group).length)return;const data={rows:group};const name="managed_article_part_"+createHash("sha256").update(JSON.stringify(data)).digest("hex");parts.push({name,data});group={};bytes=0;};
 for(const id of Object.keys(rows).sort()){
  const row=rows[id],size=Buffer.byteLength(JSON.stringify({[id]:row}));
  if(size>450000)throw Object.assign(Error("Một bài quá lớn; chuyển ảnh sang kho ảnh riêng."),{statusCode:400});
  if(bytes+size>450000)flush();group[id]=row;bytes+=size;
 }
 flush();if(parts.length>128)throw Object.assign(Error("Kho đã đạt 128 phân vùng an toàn."),{statusCode:400});return parts;
}
async function saveManagedArticleParts(parts:ReturnType<typeof articleStorageParts>,sha?:string,kind:EditorialKind="articles"){
 for(const part of parts){
  if(await readCmsFile(part.name))continue;
  try{await writeCmsFile(part.name,part.data);}catch(e){if(!await readCmsFile(part.name))throw e;}
 }
 // Only publish a manifest after every referenced immutable partition exists.
 await writeCmsFile(editorialManifest(kind),{version:2,parts:parts.map(p=>p.name)},sha);
}
async function seoArticles(req:Request,raw=false){
 const rows=new Map<string,any>([...INITIAL_ARTICLES,...NEW_TRAVEL_GUIDES].map(a=>[a.id,a]));
 let complete=true;
 try{const legacy=await loadCms("articles",false);for(const row of legacy.data.items||[])rows.set(row.id,{...rows.get(row.id),...row});}catch{complete=false;}
 const baseArticles=[...rows.values()];
 const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
 try{const overlay=await managedArticleOverlay(store);for(const [id,a] of Object.entries(overlay.rows))rows.set(id,{...rows.get(id),...(a as any),id});}catch{complete=false;for(const [id,a] of Object.entries(store.managedTravel?.articles||{}))rows.set(id,{...rows.get(id),...a,id});}
 const allArticles=[...rows.values()];
 let publicRows=allArticles;
 if(!raw){try{const saved=await readCmsFile("private_auto_seo_v1");if(saved?.data?.enabled!==false&&saved?.data?.patches)publicRows=allArticles.map(a=>applyAutoSeo(a,saved.data.patches[a.id]));}catch{/* Keep original published SEO if overlay unavailable. */}}
 return {complete,baseArticles,allArticles,articles:publicRows.filter(a=>!a.isDeleted&&a.isPublished!==false&&typeof a.title==="string"&&Array.isArray(a.content))};
}
function seoImage(a:any){const s=String(a.imageUrl||"");return /^https:\/\//i.test(s)?s:s.startsWith("/")&&!s.startsWith("//")&&!s.includes("\\")?seoBase+s:seoBase+"/og-mocchau-1200x630.jpg";}
function seoCategoryShell(args:{title:string;description:string;canonical:string;body:string;graph:any;image?:string;noindex?:boolean}){
 const json=JSON.stringify(args.graph).replace(/</g,"\\u003c");
 return '<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
 '<title>'+seoEscape(args.title)+'</title><meta name="description" content="'+seoEscape(args.description)+'"><meta name="robots" content="'+(args.noindex?"noindex,follow":"index,follow,max-image-preview:large")+'">'+
 '<link rel="canonical" href="'+seoEscape(args.canonical)+'"><meta property="og:type" content="website"><meta property="og:locale" content="vi_VN">'+
 '<meta property="og:site_name" content="Xe Đi Mộc Châu – QT Limousine"><meta property="og:url" content="'+seoEscape(args.canonical)+'">'+
 '<meta property="og:title" content="'+seoEscape(args.title)+'"><meta property="og:description" content="'+seoEscape(args.description)+'">'+
 '<meta property="og:image" content="'+seoEscape(args.image||seoBase+"/og-mocchau-1200x630.jpg")+'"><meta name="twitter:card" content="summary_large_image">'+
 '<script type="application/ld+json">'+json+'</script><style>body{font:16px/1.7 system-ui;color:#17382b;background:#f5f9f5;margin:0}header,footer{background:#fff;padding:16px max(18px,calc((100% - 1060px)/2));border-bottom:1px solid #e1eee5}header a{margin-right:16px;color:#176343;text-decoration:none;font-weight:700}main{max-width:1060px;margin:24px auto;padding:20px}h1{font-size:clamp(27px,5vw,40px);line-height:1.25}.lead{font-size:18px;color:#52675b}.crumb{font-size:13px;color:#66786e}.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:24px 0}.card{display:block;padding:18px;border:1px solid #dcebe1;border-radius:16px;background:white;color:inherit;text-decoration:none}.card h2{font-size:19px;margin:0 0 8px}.card p{margin:0;color:#52675b;font-size:14px}.meta{font-size:12px;color:#54715f;margin-bottom:7px}.cta{padding:20px;background:#e7f5eb;border-radius:16px;margin-top:26px}.cta a{display:inline-block;margin:6px 10px 0 0;background:#145b40;color:#fff;padding:10px 16px;border-radius:10px;text-decoration:none;font-weight:700}header{display:flex;align-items:center;gap:8px 14px;flex-wrap:wrap;font-size:14px}header a{margin-right:0}header a:first-child{font-size:18px;color:#123e2d}main{box-sizing:border-box}article{max-width:780px;margin:auto;padding:clamp(16px,3vw,32px);background:#fff;border-radius:20px;border:1px solid #dcebe1;overflow-wrap:anywhere}article h2{font-size:20px;margin-top:22px}article img{display:block;width:100%;max-height:420px;object-fit:contain;background:#f5f9f5} .explore-card{padding:0;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 3px 12px #17382b0b}.explore-photo{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;background:#edf4ef}.explore-card-body{padding:16px;display:flex;flex-direction:column;flex:1;gap:8px;overflow-wrap:anywhere}.explore-card-body h2{margin:0;line-height:1.35}.explore-card-body p{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.explore-read{margin-top:auto;padding-top:6px;color:#176343;font-weight:700;font-size:14px}.explore-card:hover,.explore-card:focus-visible{border-color:#176343}.cta{display:flex;flex-wrap:wrap;gap:8px}.cta a{margin:0} @media(max-width:650px){main{padding:14px;margin:12px auto}.cards{grid-template-columns:1fr;gap:12px}header{padding:12px 16px;gap:6px 12px}header a:first-child{flex-basis:100%}.lead{font-size:16px}.cta a{flex:1 1 100%;text-align:center}}</style><script defer src="/seo-traffic.js"></script></head><body>'+
 '<header><a href="/">Xe Đi Mộc Châu</a><a href="/dich-vu">Dịch vụ xe</a><a href="/cam-nang">Cẩm nang</a><a href="/tap-chi-du-lich">Tạp chí du lịch</a><a href="/ban-do-du-lich/">Bản đồ</a><a href="/dia-diem-ban-do">Điểm trên bản đồ</a><a href="/dia-diem-du-lich">Địa điểm</a><a href="/luu-tru">Lưu trú</a><a href="/an-uong">Ăn uống</a><a href="/lap-lich-trinh-moc-chau">Lập lịch trình</a><a href="/kham-pha/destinations">Điểm đến mới</a><a href="/kham-pha/explore">Dịch vụ &amp; đối tác</a><a href="/kham-pha/an-gi">Ăn gì?</a><a href="/kham-pha/choi-gi">Chơi gì?</a><a href="/kham-pha/o-dau">Ở đâu?</a><a href="/gioi-thieu">Giới thiệu</a></header><main>'+args.body+
 '</main><footer>Xe Đi Mộc Châu – QT Limousine · <a href="tel:0971050324">0971 050 324</a> · <a href="https://zalo.me/0971050324">Zalo</a></footer></body></html>';
}

// Public CMS SEO: only explicitly supported editorial collections, never private records.
const seoContentKinds=["destinations","explore"] as const;
type SeoContentKind=typeof seoContentKinds[number];
const seoText=(value:unknown)=>typeof value==="string"?value.trim():"";
const seoContentSlug=(name:string)=>name.normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/gi,"d").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,100).replace(/-$/,"")||"moc-chau";
function seoContentPath(kind:SeoContentKind,row:any){
 return editorialPath(kind,row);
}
async function seoContentRows(req:Request,kind:SeoContentKind){
 const defaults=kind==="destinations"?INITIAL_DESTINATIONS:INITIAL_ECOSYSTEM;
 const rows=new Map<string,any>();
 // Legacy destinations may contain unpublished overrides; do not index defaults until legacy is available.
 if(kind==="explore")for(const a of defaults)rows.set(a.id,a);
 let complete=true;
 if(kind==="destinations")try{const legacy=await loadCms(kind,false);for(const a of defaults)rows.set(a.id,a);for(const row of legacy.data.items||[])rows.set(row.id,{...rows.get(row.id),...row});}catch{complete=false;}
 const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
 try{const managed=await managedArticleOverlay(store,kind);for(const [id,row] of Object.entries(managed.rows))rows.set(id,{...rows.get(id),...(row as any),id});}catch{complete=false;for(const [id,row] of Object.entries(store.managedTravel?.[kind]||{}))rows.set(id,{...rows.get(id),...row,id});}
 return {complete,rows:[...rows.values()].filter(row=>!row.isDeleted&&row.isPublished!==false&&typeof row.id==="string"&&/^[A-Za-z0-9_-]{1,100}$/.test(row.id)&&seoText(row.name)&&seoText(row.description))};
}
let editorialSearchCache:{at:number;rows:Record<string,any>}|null=null;
async function readEditorialSearch(path:string){
 try{
  if(!editorialSearchCache||Date.now()-editorialSearchCache.at>300000){const file=await readCmsFile("private_editorial_search_v1");editorialSearchCache={at:Date.now(),rows:file?.data?.rows||{}};}
  const row=editorialSearchCache.rows[path];
  return row&&Date.now()-Date.parse(row.checkedAt)<30*86400000?row:null;
 }catch{return null;}
}
async function refreshEditorialSearch(entries:{kind:SeoContentKind;rows:any[]}[]){
 const saved=await readCmsFile("private_editorial_search_v1");
 const previous=saved?.data?.rows||{};
 const all=entries.flatMap(({kind,rows})=>rows.map(row=>({path:seoContentPath(kind,row),row,kind})));
 const next:Record<string,any>={};
 for(const item of all)if(previous[item.path])next[item.path]=previous[item.path];
 const due=all.filter(item=>!next[item.path]?.checkedAt||Date.now()-Date.parse(next[item.path].checkedAt)>7*86400000).sort((a,b)=>String(next[a.path]?.checkedAt||"").localeCompare(String(next[b.path]?.checkedAt||""))).slice(0,2);
 for(const item of due){
  try{const metrics=await getLifecyclePageMetrics(seoBase+item.path,readGscRefresh);next[item.path]={...metrics,checkedAt:new Date().toISOString(),score:editorialSeo(item.row,item.kind,metrics).score};}
  catch{/* Preserve existing measurement; never fabricate search metrics. */}
 }
 if(JSON.stringify(previous)!==JSON.stringify(next))await writeCmsFile("private_editorial_search_v1",{rows:next,updatedAt:new Date().toISOString()},saved?.sha);
 editorialSearchCache=null;
}
async function universalPublicLinks(req:Request,current:{name:string;description:string;path:string;group:string}){
 try{
 const [guides,destinations,explore]=await Promise.all([seoArticles(req,true),seoContentRows(req,"destinations"),seoContentRows(req,"explore")]);
 if(!guides.complete||!destinations.complete||!explore.complete)return "";
 const rows=[...exploreSeoItems([{kind:"destinations",rows:destinations.rows},{kind:"explore",rows:explore.rows}],seoMapPlaces(req)),...guides.articles.map(a=>({name:a.title,description:seoText(a.excerpt),path:"/cam-nang/"+seoSlug(a),group:"guide"}))];
 const links=universalRelated(current,rows);
 return links.length?'<section><h2>Khám phá liên quan</h2><ul>'+links.map(x=>'<li><a href="'+seoEscape(x.path)+'">'+seoEscape(x.name)+'</a></li>').join("")+'</ul></section>':"";
 }catch{return "";}
}
function editorialCard(name:string,description:string,path:string,rawImage?:unknown){
 const photo=typeof rawImage==="string"&&safeCmsImage(rawImage)?'<img class="explore-photo" loading="lazy" decoding="async" src="'+seoEscape(rawImage)+'" alt="'+seoEscape(name)+'" width="480" height="270">':'';
 return '<a class="card explore-card" href="'+seoEscape(path)+'">'+photo+'<div class="explore-card-body"><h2>'+seoEscape(name)+'</h2><p>'+seoEscape(description.slice(0,240))+'</p><span class="explore-read">Xem chi tiết ›</span></div></a>';
}
const seoContentLabel=(kind:SeoContentKind)=>kind==="destinations"?"Điểm đến Mộc Châu":"Dịch vụ và đối tác Mộc Châu";
bookingRouter.get("/map/seo-content/:kind/:slug?",async(req,res)=>{
 try{
 const kind=req.params.kind as SeoContentKind;
 if(!seoContentKinds.includes(kind))return res.status(404).set("X-Robots-Tag","noindex").send("Không tìm thấy danh mục");
 const {rows,complete}=await seoContentRows(req,kind);
 const hub="/kham-pha/"+kind, label=seoContentLabel(kind), slug=req.params.slug;
 if(!slug){
 const canonical=seoBase+hub,description="Khám phá "+label.toLowerCase()+". Xem thông tin đã xuất bản và xác nhận điều kiện thực tế trước chuyến đi.";
 const cards=rows.map(row=>editorialCard(row.name,row.description,seoContentPath(kind,row),row.imageUrl||row.image)).join("");
 const body='<h1>'+seoEscape(label)+'</h1><p class="lead">'+seoEscape(description)+'</p><div class="cards">'+cards+'</div><p><a href="/lap-lich-trinh-moc-chau">Lập lịch trình</a> · <a href="/dich-vu">Dịch vụ xe</a></p>';
 const graph={"@context":"https://schema.org","@type":"CollectionPage",name:label,url:canonical,description,mainEntity:{"@type":"ItemList",itemListElement:rows.map((row,i)=>({"@type":"ListItem",position:i+1,name:row.name,url:seoBase+seoContentPath(kind,row)}))}};
 return res.set("Cache-Control","public, max-age=0, s-maxage=60").type("html").send(seoCategoryShell({title:label,description,canonical,body,graph}));
 }
 const id=slug.includes("--")?slug.slice(slug.indexOf("--")+2):"";
 const row=rows.find(x=>x.id===id);
 if(!row)return res.status(complete?404:503).set("Cache-Control","no-store").set("X-Robots-Tag","noindex").send("Nội dung không khả dụng");
 const pathname=seoContentPath(kind,row),canonical=seoBase+pathname;
 if(hub+"/"+slug!==pathname)return res.redirect(301,canonical);
 const name=seoText(row.name);
 const search=await readEditorialSearch(pathname);
 const {description,title,imageAlt}=editorialSeo(row,kind,search||undefined);
 const image=seoImage({imageUrl:row.imageUrl||row.image});
 const details=(kind==="destinations"?[["Đặc điểm",row.tag],["Khoảng cách",row.distance],["Thời điểm",row.bestTime],["Lưu ý",row.tips]]:[["Danh mục",row.category],["Giá tham khảo / liên hệ",row.priceText]]).concat([["Khu vực",row.area],["Loại trải nghiệm",row.subcategory],["Giá tham khảo",typeof row.priceVnd==="number"&&row.priceUnit?row.priceVnd.toLocaleString("vi-VN")+"đ/"+row.priceUnit:""]]).filter(([,value])=>seoText(value)).map(([heading,value])=>'<h2>'+seoEscape(heading)+'</h2><p>'+seoEscape(value)+'</p>').join("");
 const relatedGroup=EXPLORE_SEO_GROUPS.find(g=>g.id===editorialExploreGroup(row,kind));
 const crossLinks=await universalPublicLinks(req,{name,description:row.description,path:pathname,group:editorialExploreGroup(row,kind)});
 const body='<nav class="crumb"><a href="/">Trang chủ</a> › <a href="'+hub+'">'+seoEscape(label)+'</a></nav><article><h1>'+seoEscape(name)+'</h1><img style="max-width:100%;height:auto;border-radius:12px" src="'+seoEscape(image)+'" alt="'+seoEscape(imageAlt)+'"><p>'+seoEscape(row.description)+'</p>'+details+(relatedGroup?'<p><a href="'+exploreSeoPath(relatedGroup.slug)+'">'+seoEscape(relatedGroup.title)+'</a></p>':'')+'<p>Giá, giờ hoạt động và khả năng phục vụ cần xác nhận trực tiếp trước chuyến đi.</p><div class="cta"><a href="/#booking">Tra cứu chuyến và đặt vé</a><a href="/lap-lich-trinh-moc-chau">Lập lịch trình</a><a href="/dich-vu">Xem dịch vụ xe</a></div></article>'+crossLinks;
 const graph={"@context":"https://schema.org","@graph":[LOCAL_SEO_ORG,{...localSeoGraph(kind==="destinations"?"destination":"explore",name,description,canonical,typeof (row.imageUrl||row.image)==="string"&&safeCmsImage(row.imageUrl||row.image)?image:undefined),"@type":publicSchemaType(row.category,kind==="destinations"?"destination":"explore"),...(typeof row.lat==="number"&&typeof row.lng==="number"&&Math.abs(row.lat)<=90&&Math.abs(row.lng)<=180?{geo:{"@type":"GeoCoordinates",latitude:row.lat,longitude:row.lng}}:{})},seoBreadcrumb([{name:"Trang chủ",url:seoBase+"/"},{name:label,url:seoBase+hub},{name,url:canonical}])]};
 return res.set("Cache-Control","public, max-age=0, s-maxage=60").type("html").send(seoCategoryShell({title,description,canonical,body,graph,image}));
 }catch{return res.status(503).set("Cache-Control","no-store").send("Content temporarily unavailable");}
});

function exploreSeoItems(cmsEntries:Array<{kind:SeoContentKind;rows:any[]}>,maps:ReturnType<typeof seoMapPlaces>):ExploreSeoItem[]{
 return [...cmsEntries.flatMap(({kind,rows})=>rows.map(row=>({name:seoText(row.name),description:seoText(row.description),path:seoContentPath(kind,row),group:editorialExploreGroup(row,kind)}))),
 ...maps.map(p=>({name:p.name,description:p.description,path:mapPlaceSeoPath(p),group:mapExploreGroup(p.category)})),
 ...SEO_SERVICE_PAGES.map(p=>({name:p.name,description:p.description,path:"/dich-vu/"+p.slug,group:"transport"}))];
}
bookingRouter.get("/map/seo-explore/:slug",async(req,res)=>{
 try{
 const g=EXPLORE_SEO_GROUPS.find(x=>x.slug===req.params.slug);
 if(!g)return res.status(404).set("X-Robots-Tag","noindex").send("Không tìm thấy danh mục.");
 const cmsEntries=await Promise.all(seoContentKinds.map(async kind=>({kind,...await seoContentRows(req,kind)})));
 if(!cmsEntries.every(x=>x.complete))return res.status(503).set("Cache-Control","no-store").set("X-Robots-Tag","noindex").send("Danh mục tạm thời chưa đồng bộ.");
 const all=exploreSeoItems(cmsEntries,seoMapPlaces(req)),items=categoryItems(all,g.id),canonical=seoBase+exploreSeoPath(g.slug);
 const photos=new Map(cmsEntries.flatMap(({kind,rows})=>rows.map(row=>[seoContentPath(kind,row),row.imageUrl||row.image] as const)));
 const cards=items.map(p=>editorialCard(p.name,p.description,p.path,photos.get(p.path))).join("");
 const related=indexableExploreGroups(all,true).filter(x=>x.id!==g.id).map(x=>'<a class="card" href="'+exploreSeoPath(x.slug)+'">'+seoEscape(x.title)+'</a>').join("");
 const body='<nav class="crumb"><a href="/">Trang chủ</a> › <a href="/#explore">Khám phá</a></nav><h1>'+seoEscape(g.title)+'</h1><p class="lead">'+seoEscape(g.description)+'</p>'+(items.length?'<div class="cards">'+cards+'</div>':'<p>Danh mục chưa có nội dung công khai phù hợp.</p>')+'<div class="cta"><a href="/?explore='+g.id+'#explore">Mở danh mục tương tác</a><a href="/#travel_plan">Lập lịch trình riêng</a><a href="/#booking">Kiểm tra chuyến xe</a></div><h2>Khám phá thêm</h2><div class="cards">'+related+'</div>';
 const graph={"@context":"https://schema.org","@graph":[{"@type":"CollectionPage",name:g.title,description:g.description,url:canonical,mainEntity:{"@type":"ItemList",itemListElement:items.map((p,i)=>({"@type":"ListItem",position:i+1,name:p.name,url:seoBase+p.path}))}},seoBreadcrumb([{name:"Trang chủ",url:seoBase+"/"},{name:g.title,url:canonical}])]};
 if(!items.length)res.set("X-Robots-Tag","noindex, follow");
 return res.set("Cache-Control","public, max-age=0, s-maxage=60").type("html").send(seoCategoryShell({title:g.title,description:g.description,canonical,body,graph,noindex:!items.length}));
 }catch{return res.status(503).set("Cache-Control","no-store").set("X-Robots-Tag","noindex").send("Danh mục tạm thời không khả dụng.");}
});

bookingRouter.get("/map/seo-not-found",(_req,res)=>res.status(404).set("Cache-Control","no-store").type("html").send('<!doctype html><html lang="vi"><meta charset="utf-8"><title>Không tìm thấy trang | Xe Đi Mộc Châu</title><meta name="robots" content="noindex"><h1>Không tìm thấy trang</h1><p><a href="/">Trang chủ</a> · <a href="/dich-vu">Dịch vụ xe</a> · <a href="/cam-nang">Cẩm nang</a></p></html>'));
// Render map locations from live data, without generating static files or deploying on each edit.
function seoMapPlaces(req:Request){return ((requestBookingSnapshots.get(req)||loadStoreFromDisk()).mapPlaces||[]).filter(p=>isIndexableMapPlace(p));}
bookingRouter.get("/map/seo-places/:slug?",async(req,res)=>{
 try{
 const rows=seoMapPlaces(req),hub="/dia-diem-ban-do",slug=req.params.slug;
 const label="Địa điểm trên bản đồ du lịch Mộc Châu – Vân Hồ";
 const cache="public, max-age=0, s-maxage=60";
 if(!slug){
  const canonical=seoBase+hub,description="Khám phá các địa điểm du lịch đã công bố trên bản đồ Mộc Châu – Vân Hồ, kèm thông tin tham quan và vị trí.";
  const body='<h1>'+seoEscape(label)+'</h1><p class="lead">'+seoEscape(description)+'</p><p><a href="/ban-do-du-lich/">Mở bản đồ tương tác</a> · <a href="/cam-nang">Cẩm nang du lịch</a></p><div class="cards">'+rows.map(p=>'<a class="card" href="'+seoEscape(mapPlaceSeoPath(p))+'"><h2>'+seoEscape(p.name)+'</h2><p>'+seoEscape(p.description.slice(0,180))+'</p></a>').join("")+'</div>';
  const graph={"@context":"https://schema.org","@type":"CollectionPage",name:label,url:canonical,description,mainEntity:{"@type":"ItemList",itemListElement:rows.map((p,i)=>({"@type":"ListItem",position:i+1,name:p.name,url:seoBase+mapPlaceSeoPath(p)}))}};
  return res.set("Cache-Control",cache).type("html").send(seoCategoryShell({title:label,description,canonical,body,graph}));
 }
 // Resolve by stable ID, even when the display name has changed.
 const id=slug.includes("--")?slug.slice(slug.indexOf("--")+2):"";
 const p=rows.find(row=>row.id===id);
 if(!p)return res.status(404).set("Cache-Control","no-store").set("X-Robots-Tag","noindex").send("Địa điểm không khả dụng hoặc chưa công bố.");
 const pathname=mapPlaceSeoPath(p),canonical=seoBase+pathname;
 if(hub+"/"+slug!==pathname)return res.redirect(301,canonical);
 const {title,description}=publicContentSeo(p.name,p.description,"map");
 const photo=p.photos?.find(ph=>!!mapHttps(ph.url));
 const image=seoImage({imageUrl:photo?.url});
 const details=[["Điểm nổi bật",p.highlights],["Giá tham khảo",p.price],["Giờ mở cửa",p.hours],["Lưu ý",p.condition]].filter(([,v])=>!!v?.trim()).map(([k,v])=>'<h2>'+seoEscape(k)+'</h2><p>'+seoEscape(v)+'</p>').join("");
 const crossLinks=await universalPublicLinks(req,{name:p.name,description:p.description,path:pathname,group:mapExploreGroup(p.category)});
 const mapsUrl="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(p.lat+","+p.lng);
 const gallery=photo?'<img style="max-width:100%;height:auto;border-radius:12px" src="'+seoEscape(image)+'" alt="'+seoEscape(photo.caption||p.name)+'">':"";
 const related=rows.filter(row=>row.id!==p.id).sort((a,b)=>((a.lat-p.lat)**2+(a.lng-p.lng)**2)-((b.lat-p.lat)**2+(b.lng-p.lng)**2)).slice(0,4);
 const body='<nav class="crumb"><a href="/">Trang chủ</a> › <a href="'+hub+'">Địa điểm trên bản đồ</a></nav><article><h1>'+seoEscape(p.name)+'</h1>'+gallery+'<p>'+seoEscape(p.description)+'</p>'+details+'<p><a href="'+seoEscape(mapsUrl)+'" rel="noopener noreferrer">Xem vị trí và chỉ đường</a> · <a href="/ban-do-du-lich/">Bản đồ Mộc Châu</a></p><p>Thông tin theo mùa và giá tham khảo có thể thay đổi; xác nhận trước khi đi.</p><div class="cta"><a href="/?dat-xe=1">Đặt xe đi Mộc Châu</a><a href="/lap-lich-trinh-moc-chau">Lập lịch trình</a></div></article><h2>Điểm đến lân cận</h2><div class="cards">'+related.map(row=>'<a class="card" href="'+seoEscape(mapPlaceSeoPath(row))+'">'+seoEscape(row.name)+'</a>').join("")+'</div>'+crossLinks;
 const graph={"@context":"https://schema.org","@graph":[LOCAL_SEO_ORG,{"@type":publicSchemaType(p.category,"map"),"@id":canonical+"#place",name:p.name,description,url:canonical,geo:{"@type":"GeoCoordinates",latitude:p.lat,longitude:p.lng},...(photo?{image}: {})},seoBreadcrumb([{name:"Trang chủ",url:seoBase+"/"},{name:label,url:seoBase+hub},{name:p.name,url:canonical}])]};
 return res.set("Cache-Control",cache).type("html").send(seoCategoryShell({title,description,canonical,body,graph,image}));
 }catch{return res.status(503).set("Cache-Control","no-store").send("Không tải được địa điểm.");}
});

// One public search catalog per session, no requests for each typed character.
bookingRouter.get("/map/search-catalog",async(req,res)=>{
 try{
  const [guides,destinations,explore]=await Promise.all([seoArticles(req),seoContentRows(req,"destinations"),seoContentRows(req,"explore")]);
  const items:TravelSearchItem[]=[
   ...(guides.complete?guides.articles:[]).map(a=>({kind:"article" as const,title:seoText(a.title),description:seoText(a.metaDescription||a.excerpt).slice(0,240),href:"/cam-nang/"+encodeURIComponent(seoSlug(a)),keywords:seoText(a.categoryLabel)})),
   ...(destinations.complete?destinations.rows:[]).map(p=>({kind:"place" as const,title:seoText(p.name),description:seoText(p.description).slice(0,240),href:seoContentPath("destinations",p),keywords:seoText(p.tag)})),
   ...explore.rows.map(p=>({kind:"partner" as const,title:seoText(p.name),description:seoText(p.description).slice(0,240),href:seoContentPath("explore",p),keywords:seoText(p.category)})),
   ...seoMapPlaces(req).map(p=>({kind:"map" as const,title:p.name,description:p.description.slice(0,240),href:mapPlaceSeoPath(p),keywords:({food:"nhà hàng ăn uống",cafe:"cà phê",stay:"homestay lưu trú",hotel:"khách sạn lưu trú",resort:"resort lưu trú",cloud:"săn mây",tea:"đồi chè",season:"mùa hoa",garden:"vườn hoa",sight:"tham quan"} as Record<string,string>)[p.category]||""})),
   ...SEO_SERVICE_PAGES.map(p=>({kind:"service" as const,title:p.name,description:p.description.slice(0,240),href:"/dich-vu/"+p.slug,keywords:p.serviceType}))
  ];
  const unique=new Map<string,TravelSearchItem>();for(const item of items){if(item.title&&safeSearchHref(item.href))unique.set(item.href,item);}
  const complete=guides.complete&&destinations.complete&&explore.complete;
  return res.set("Cache-Control",complete?"public, max-age=30, s-maxage=60":"no-store").json({items:[...unique.values()],complete});
 }catch{return res.status(503).set("Cache-Control","no-store").json({error:"Tìm kiếm tạm thời chưa sẵn sàng."});}
});

// The SEO report reads the same published sources and URL inventory as Sitemap.
async function seoInventory(req:Request){
 const [guideResult,cmsEntries]=await Promise.all([seoArticles(req),Promise.all(seoContentKinds.map(async kind=>({kind,...await seoContentRows(req,kind)})))]);
 const {articles}=guideResult;
 const maps=seoMapPlaces(req);
 const entries:Array<{path:string;lastmod?:string}>=[
   {path:"/"},{path:"/cam-nang"},{path:"/dich-vu"},
   ...(guideResult.complete&&magazineCollections(articles,seoSlug,true).some(g=>g.articles.length)?[{path:MAGAZINE_PATH}]:[]),{path:"/ban-do-du-lich/"},{path:"/dia-diem-ban-do"},
   ...maps.map(p=>({path:mapPlaceSeoPath(p)})),
   ...SEO_SERVICE_PAGES.map(page=>({path:"/dich-vu/"+page.slug})),
   ...SEO_EXTRA_PAGES.map(page=>({path:page.path})),
   ...cmsEntries.flatMap(({kind,rows})=>[{path:"/kham-pha/"+kind},...rows.map(row=>({path:seoContentPath(kind,row),lastmod:seoDate(row.updatedAt).slice(0,10)}))]),
   ...indexableExploreGroups(exploreSeoItems(cmsEntries,maps),cmsEntries.every(x=>x.complete)).map(g=>({path:exploreSeoPath(g.slug)})),
   ...articles.map(a=>({path:"/cam-nang/"+encodeURIComponent(seoSlug(a)),lastmod:seoDate(a.updatedAt).slice(0,10)}))
 ];
 return {articles,maps,cmsEntries,entries:uniqueSitemapEntries(entries),complete:guideResult.complete&&cmsEntries.every(x=>x.complete)};
}
bookingRouter.get("/map/seo-sitemap",async(req,res)=>{
 try{
  const {entries,complete}=await seoInventory(req);
  const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
   entries.map(item=>"<url><loc>"+seoEscape(seoBase+item.path)+"</loc>"+(item.lastmod?"<lastmod>"+item.lastmod+"</lastmod>":"")+"</url>").join("")+"</urlset>";
  return res.set("Cache-Control",complete?"public, max-age=0, s-maxage=60":"no-store").type("application/xml").send(xml);
 }catch{return res.status(503).set("Cache-Control","no-store").send("Sitemap temporarily unavailable");}
});
// Dedicated encrypted OAuth credential record. Not reachable through any public CMS endpoint.
const GSC_OAUTH_FILE="private_gsc_oauth_v1",GSC_STATE_COOKIE="qt_gsc_oauth_state";
const gscCookieOptions={httpOnly:true,secure:true,sameSite:"lax" as const,path:"/api/admin/search-console/oauth"};
async function readGscRefresh(){
 try{const file=await readCmsFile(GSC_OAUTH_FILE);return typeof file?.data?.refreshToken==="string"&&file.data.clientId===process.env.GSC_CLIENT_ID?.trim()?file.data.refreshToken:null;}
 catch{throw Error("oauth-storage");}
}
async function gscOwner(req:Request,res:Response){
 const admin=await requireAdmin(req,res);if(!admin)return null;
 if(!admin.viaAdminCookie||!OWNER_EMAILS.includes(String(admin.email||"").toLowerCase())){res.status(403).json({error:"Hãy đăng nhập bằng tài khoản chủ sở hữu qua phiên quản trị website."});return null;}
 return String(admin.email).toLowerCase();
}
bookingRouter.post("/admin/search-console/oauth/start",async(req,res)=>{
 res.set({"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer"});
 if(process.env.VERCEL_ENV!=="production"||req.get("origin")!=="https://xedimocchau.com")return res.status(403).json({error:"Chỉ kết nối từ website chính thức."});
 const owner=await gscOwner(req,res);if(!owner)return;
 try{const state=newOAuthState(owner);const url=oauthAuthorizationUrl(state);res.cookie(GSC_STATE_COOKIE,Buffer.from(cmsEncrypt(state),"utf8").toString("base64url"),{...gscCookieOptions,maxAge:600000});return res.json({url});}
 catch{return res.status(503).json({error:"Chưa cấu hình OAuth hoặc kho bảo mật."});}
});
bookingRouter.get("/admin/search-console/oauth/callback",async(req,res)=>{
 res.set({"Cache-Control":"private, no-store","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex, nofollow"});
 if(process.env.VERCEL_ENV!=="production")return res.status(403).end();
 const owner=await gscOwner(req,res);if(!owner)return;
 const raw=parseCookies(req)[GSC_STATE_COOKIE];res.clearCookie(GSC_STATE_COOKIE,gscCookieOptions);
 const redirect=(result:string)=>res.redirect(303,"/admin?gsc="+encodeURIComponent(result));
 try{
  const state=raw&&raw.length<4096?cmsDecrypt(Buffer.from(raw,"base64url").toString("utf8")):null;
  if(!validOAuthState(state,req.query.state,owner))return redirect("oauth-invalid-state");
  if(req.query.error||typeof req.query.code!=="string")return redirect("cancelled");
  const token=await exchangeOAuthCode(req.query.code,state);
  const current=await readCmsFile(GSC_OAUTH_FILE);
  await writeCmsFile(GSC_OAUTH_FILE,{refreshToken:token,clientId:process.env.GSC_CLIENT_ID?.trim(),connectedAt:new Date().toISOString()},current?.sha);
  clearSearchConsoleCache();return redirect("connected");
 }catch(e){return redirect(searchConsoleError(e));}
});
// Aggregated, read-only Vercel report written by the authorized daily task in the private data repository.
let trafficSnapshotCache:{at:number;value:ReturnType<typeof parseTrafficSnapshot>}|undefined;
bookingRouter.get("/admin/traffic-snapshot",async(req,res)=>{
 res.set("Cache-Control","private, no-store");if(!await requireAdmin(req,res))return;
 try{
  if(trafficSnapshotCache&&Date.now()-trafficSnapshotCache.at<300000)return res.json({snapshot:trafficSnapshotCache.value});
  const cfg=getGitHubStoreConfig();
  if(cfg.repo.toLowerCase()!=="hquan01/xedimocchau-data"||cfg.branch!=="main")return res.json({snapshot:null,reason:"storage-not-configured"});
  const r=await fetch("https://api.github.com/repos/"+cfg.repo+"/contents/github-data/analytics/traffic-summary-v1.json?ref="+encodeURIComponent(cfg.branch),{headers:{Authorization:"Bearer "+cfg.token,Accept:"application/vnd.github+json","User-Agent":"QT-Traffic"},signal:AbortSignal.timeout(8000)});
  if(r.status===404)return res.json({snapshot:null,reason:"not-synced"});
  if(!r.ok)throw Error("unavailable");
  const file=await r.json();if(typeof file.content!=="string"||file.content.length>120000)throw Error("invalid");
  const value=parseTrafficSnapshot(JSON.parse(Buffer.from(file.content,"base64").toString("utf8")));
  if(!value)throw Error("invalid");
  trafficSnapshotCache={at:Date.now(),value};return res.json({snapshot:value});
 }catch{return res.status(503).json({error:"Chưa đọc được báo cáo lưu lượng Vercel. Không hiển thị số liệu thay thế."});}
});
bookingRouter.get("/admin/search-console",async(req,res)=>{
 res.set("Cache-Control","private, no-store");if(!await requireAdmin(req,res))return;
 const days=Number(req.query.days);if(days!==7&&days!==28&&days!==90)return res.status(400).json({error:"Khoảng thời gian không hợp lệ."});
 try{return res.json(await getSearchConsoleReport(days,readGscRefresh));}catch(e){return res.json({enabled:false,reason:searchConsoleError(e)});}
});
bookingRouter.post("/admin/search-console/sitemap",async(req,res)=>{
 res.set("Cache-Control","private, no-store");if(!await requireAdmin(req,res))return;
 if(process.env.VERCEL_ENV!=="production")return res.status(403).json({error:"Chỉ gửi sitemap trên Production."});
 try{return res.json(await submitSearchConsoleSitemap());}catch(e){return res.status(503).json({error:"Chưa gửi được sitemap: "+searchConsoleError(e)});}
});
bookingRouter.get("/admin/seo-audit",async(req,res)=>{
 res.set("Cache-Control","no-store");
 if(!await requireAdmin(req,res))return;
 try{
 const {articles,maps,cmsEntries,entries,complete}=await seoInventory(req);
 const source:SeoAuditEntry[]=[
 ...articles.map(a=>({kind:"article" as const,id:String(a.id),path:"/cam-nang/"+encodeURIComponent(seoSlug(a)),title:articleSeoFields(a,a).seoTitle,description:articleSeoFields(a,a).metaDescription,body:a.content.filter((p:any)=>typeof p==="string").join(" "),image:seoText(a.imageUrl),imageAlt:seoText(a.imageAlt),relatedCount:articles.filter(x=>x.id!==a.id&&x.category===a.category).length,editor:"articles_guide"})),
 ...maps.map(p=>({kind:"map" as const,id:p.id,path:mapPlaceSeoPath(p),...publicContentSeo(p.name,p.description,"map"),image:p.photos?.find(ph=>!!mapHttps(ph.url))?.url,editor:"travel_map"})),
 ...cmsEntries.flatMap(({kind,rows})=>rows.map(row=>({kind:kind==="destinations"?"destination" as const:"explore" as const,id:row.id,path:seoContentPath(kind,row),...editorialSeo(row,kind),editor:"destinations"}))),
 ...indexableExploreGroups(exploreSeoItems(cmsEntries,maps),cmsEntries.every(x=>x.complete)).map(g=>({kind:"hub" as const,id:g.id,path:exploreSeoPath(g.slug),title:g.title,description:g.description,editor:""})),
 ...SEO_SERVICE_PAGES.map(p=>({kind:"service" as const,id:p.slug,path:"/dich-vu/"+p.slug,title:p.title,description:p.description,editor:""}))
 ];
 const rows=auditSeoEntries(source,entries.map(e=>e.path));
 const mapRows=(requestBookingSnapshots.get(req)||loadStoreFromDisk()).mapPlaces||[];
 const mapNeedsContent=mapRows.filter(p=>isPublicMapPlace(p)&&!isIndexableMapPlace(p)).map(p=>({id:p.id,name:p.name}));
 return res.json({complete,generatedAt:new Date().toISOString(),sitemapCount:entries.length,reviewedCount:rows.length,rows,mapNeedsContent});
 }catch{return res.status(503).json({error:"Không kiểm tra được dữ liệu SEO. Không thay đổi nội dung."});}
});
bookingRouter.get("/map/seo-magazine",async(req,res)=>{
 try{
  const {articles,complete}=await seoArticles(req);
  const groups=magazineCollections(articles,seoSlug,complete);
  const items=groups.flatMap(g=>g.articles);
  const indexable=complete&&items.length>0;
  const canonical=seoBase+MAGAZINE_PATH;
  const title="Tạp chí du lịch Mộc Châu – Vân Hồ | Ăn, chơi, ở và lịch trình";
  const description="Khám phá tám chuyên mục du lịch Mộc Châu – Vân Hồ: ăn uống, điểm đến, lưu trú, phương tiện, đặc sản, cẩm nang, lịch trình và review.";
  const nav='<nav class="cards" aria-label="Tám chuyên mục">'+groups.map(g=>'<a class="card" href="#'+g.id+'"><h2>'+seoEscape(g.title)+'</h2><p>'+seoEscape(g.description)+'</p></a>').join("")+'</nav>';
  const sections=groups.map(g=>'<section id="'+g.id+'" aria-labelledby="mag-'+g.id+'"><h2 id="mag-'+g.id+'">'+seoEscape(g.title)+'</h2><p>'+seoEscape(g.description)+'</p>'+(g.articles.length?'<div class="cards">'+g.articles.map(a=>'<a class="card" href="'+seoEscape(a.path)+'"><h3>'+seoEscape(a.title)+'</h3><p>'+seoEscape(a.description)+'</p></a>').join("")+'</div>':'<p>'+(complete?"Chưa có bài riêng đã xuất bản trong chuyên mục này.":"Chưa đồng bộ được danh mục bài viết.")+'</p>')+(g.links.length?'<ul>'+g.links.map(l=>'<li><a href="'+seoEscape(l.path)+'">'+seoEscape(l.title)+'</a></li>').join("")+'</ul>':'')+'</section>').join("");
  const body='<nav class="crumb"><a href="/">Trang chủ</a> › Tạp chí du lịch</nav><h1>Tạp chí du lịch Mộc Châu – Vân Hồ</h1><p class="lead">'+seoEscape(description)+'</p>'+nav+sections+'<div class="cta"><a href="/moc-chau-hom-nay">Kiểm tra thời tiết</a><a href="/lap-lich-trinh-moc-chau">Lập lịch và tính chi phí</a><a href="/dich-vu">Tra cứu dịch vụ xe</a></div>';
  const graph={"@context":"https://schema.org","@graph":[{"@type":"CollectionPage",name:title,description,url:canonical,inLanguage:"vi-VN",mainEntity:{"@type":"ItemList",itemListElement:items.map((a,i)=>({"@type":"ListItem",position:i+1,name:a.title,url:seoBase+a.path}))}},seoBreadcrumb([{name:"Trang chủ",url:seoBase+"/"},{name:"Tạp chí du lịch",url:canonical}])]};
  if(!indexable)res.set("X-Robots-Tag","noindex, follow");
  return res.set("Cache-Control",indexable?"public, max-age=0, s-maxage=60":"no-store").type("html").send(seoCategoryShell({title,description,canonical,body,graph,noindex:!indexable}));
 }catch{return res.status(503).set("Cache-Control","no-store").set("X-Robots-Tag","noindex").send("Tạp chí du lịch tạm thời chưa khả dụng.");}
});
bookingRouter.get("/map/seo-category/:kind",async(req,res)=>{
 try{
  const kind=String(req.params.kind||"");
  if(kind!=="guides"&&kind!=="services")return res.status(404).send("Không tìm thấy danh mục");
  // The editorial catalogue is self-contained; do not take the public hub offline during CMS migration.
  const {articles}=await seoArticles(req);
  const guides=kind==="guides";
  const canonical=seoBase+(guides?"/cam-nang":"/dich-vu");
  const title=guides?"Cẩm nang du lịch Mộc Châu | Kinh nghiệm, địa điểm và mùa hoa":"Dịch vụ xe đi Mộc Châu | Limousine, xe ghép và bao xe riêng";
  const description=guides?"Cẩm nang du lịch Mộc Châu: kinh nghiệm tự túc, địa điểm check-in, mùa hoa, săn mây, ẩm thực, lưu trú và lịch trình.":"Các lựa chọn di chuyển của Xe Đi Mộc Châu: Limousine, xe ghép, bao xe riêng, thuê xe máy và xe du lịch có lái.";
  const items=guides?articles.map(a=>({name:String(a.title),description:String(a.metaDescription||a.excerpt||""),path:"/cam-nang/"+seoSlug(a),category:String(a.categoryLabel||"Cẩm nang"),image:seoImage(a)})):
   SEO_SERVICE_PAGES.map(p=>({name:p.name,description:p.description,path:"/dich-vu/"+p.slug,category:"Dịch vụ xe",image:seoBase+"/og-mocchau-1200x630.jpg"}));
  const cards=items.map(item=>'<a class="card" href="'+seoEscape(item.path)+'">'+
   '<p class="meta">'+seoEscape(item.category)+'</p><h2>'+seoEscape(item.name)+'</h2><p>'+seoEscape(item.description)+'</p></a>').join("");
  const body='<p class="crumb"><a href="/">Trang chủ</a> › '+(guides?"Cẩm nang du lịch":"Dịch vụ xe")+'</p>'+
   '<h1>'+(guides?"Cẩm nang du lịch Mộc Châu":"Dịch vụ xe đi Mộc Châu")+'</h1><p class="lead">'+seoEscape(description)+'</p>'+
   '<p>'+(guides?"Chọn bài viết theo nhu cầu: chuẩn bị chuyến đi, tìm điểm tham quan, xem mùa hoa, chọn chỗ ở, ăn uống hoặc di chuyển an toàn. Thông tin theo mùa có thể thay đổi, hãy kiểm tra lại trước ngày đi.":"Chọn phương tiện theo số người, hành lý, điểm đón trả và lịch trình. Với dịch vụ cần báo giá hoặc kiểm tra phương tiện, hãy chờ QT Limousine xác nhận trước khi chốt.")+'</p>'+
   '<div class="cards">'+cards+'</div><div class="cta"><strong>'+(guides?"Đang lên kế hoạch đi Mộc Châu?":"Cần tư vấn phương tiện?")+'</strong><p>Tra cứu thông tin và liên hệ QT Limousine trước khi chốt lịch.</p><a href="/dich-vu/xe-limousine-ha-noi-moc-chau">Xe Limousine Hà Nội – Mộc Châu</a><a href="https://zalo.me/0971050324">Nhắn Zalo</a></div>';
  const graph={"@context":"https://schema.org","@graph":[
   {"@type":"CollectionPage","@id":canonical+"#page",name:title,description,url:canonical,inLanguage:"vi-VN",mainEntity:{"@type":"ItemList",itemListElement:items.map((item,index)=>({"@type":"ListItem",position:index+1,name:item.name,url:seoBase+item.path}))}},
   seoBreadcrumb([{name:"Trang chủ",url:seoBase+"/"},{name:guides?"Cẩm nang du lịch":"Dịch vụ xe",url:canonical}])
  ]};
  return res.set("Cache-Control","public, max-age=0, s-maxage=60").type("html").send(seoCategoryShell({title,description,canonical,body,graph}));
 }catch{return res.status(503).set("Cache-Control","no-store").send("Category temporarily unavailable");}
});
// Daily SEO overlay: stored separately from booking and editorial records.
bookingRouter.get("/cron/auto-seo",async(req,res)=>{
 res.set("Cache-Control","no-store");
 const secret=process.env.CRON_SECRET?.trim()||"",supplied=(req.header("authorization")||"").replace(/^Bearer\s+/i,"");
 if(!secret||Buffer.byteLength(secret)!==Buffer.byteLength(supplied)||!timingSafeEqual(Buffer.from(secret),Buffer.from(supplied)))return res.status(401).json({error:"Unauthorized"});
 if(process.env.VERCEL_ENV!=="production")return res.status(403).end();
 try{
  const existing=await readCmsFile("private_auto_seo_v1");
  if(existing?.data?.enabled===false)return res.json({enabled:false,changed:0});
  const [catalog,destinations,explore]=await Promise.all([seoArticles(req,true),seoContentRows(req,"destinations"),seoContentRows(req,"explore")]);
  if(!catalog.complete||!destinations.complete||!explore.complete)return res.status(503).json({error:"CMS catalog incomplete; no changes"});
  const patches=planAutoSeo(catalog.articles);
  // Bounded daily review: never infer zero traffic from missing data.
  try{await runArticleLifecycle(req,catalog.articles);}catch{/* SEO updates remain independent of lifecycle failures. */}
  try{await refreshEditorialSearch([{kind:"destinations",rows:destinations.rows},{kind:"explore",rows:explore.rows}]);}catch{/* Preserve original metadata if Search Console is unavailable. */}
  const before=existing?.data?.patches||{};
  const coverage={articles:catalog.articles.length,destinations:destinations.rows.length,explore:explore.rows.length,map:seoMapPlaces(req).length,services:SEO_SERVICE_PAGES.length};
  const changed=Object.keys(patches).filter(id=>JSON.stringify(patches[id])!==JSON.stringify(before[id])).length;
  if(existing&&JSON.stringify(before)===JSON.stringify(patches)&&JSON.stringify(existing.data.coverage)===JSON.stringify(coverage))return res.json({enabled:true,changed:0,eligible:Object.keys(patches).length});
  const data={enabled:true,patches,coverage,previous:before,updatedAt:new Date().toISOString(),changed,scanned:catalog.articles.length};
  const sha=await writeCmsFile("private_auto_seo_v1",data,existing?.sha);
  const verified=await readCmsFile("private_auto_seo_v1");
  if(verified?.sha!==sha)throw Error("SEO write not verified");
  return res.json({enabled:true,changed,scanned:data.scanned,eligible:Object.keys(patches).length});
 }catch{return res.status(503).json({error:"Auto SEO could not verify update"});}
});
async function runArticleLifecycle(req:Request,articles:any[]){
 const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
 const overlay=await managedArticleOverlay(store);
 const saved=await readCmsFile("private_content_lifecycle_v1");
 const prior:Record<string,any>=Object.fromEntries((saved?.data?.items||[]).map((x:any)=>[x.id,x]));
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10);
 const bookings=Object.values(store.bookings);
 const metricRows=Object.values(store.managedTravel?.articleMetrics||{});
 const observedDays=new Set(metricRows.filter((m:any)=>Number(m.view)>0&&m.day>=new Date(now-30*86400000).toISOString().slice(0,10)).map((m:any)=>m.day)).size;
 const searchReport=await getSearchConsoleReport(90,readGscRefresh).catch(()=>null);
 const healthySearch=searchReport?.enabled===true&&searchReport.totals.impressions>0&&searchReport.daily.filter(d=>d.impressions>0).length>=30;
 const archiveEnabled=saved?.data?.archiveEnabled!==false;
 const trackingHealthy=observedDays>=20&&healthySearch;
 const items=articles.map(a=>{
  const old=prior[a.id]||{};
  const age=seoDate(a.date),updated=seoDate(a.updatedAt);
  const mature=!!age&&now-Math.max(Date.parse(age),updated?Date.parse(updated):0)>180*86400000;
  const seasonal=/hoa|mùa|tet|tết|săn mây|lễ hội|tháng|xuân|đông|hè|thu hoạch/i.test(String(a.title)+" "+String(a.categoryLabel||""));
  const views=Object.values(store.managedTravel?.articleMetrics||{}).filter((m:any)=>m.id===a.id).reduce((n,m:any)=>n+(Number(m.view)||0),0);
  const engagement=Object.values(store.managedTravel?.articleMetrics||{}).some((m:any)=>m.id===a.id&&["view","like","save","share","booking_click"].some(e=>Number(m[e])>0));
  const converted=bookings.some((b:any)=>b.contentArticleId===a.id);
  const editorial=Object.prototype.hasOwnProperty.call(overlay.rows,a.id);
  const protectedReason=seasonal?"Theo mùa":!mature?"Bài mới hoặc chưa rõ tuổi":converted?"Có đơn liên kết":engagement?"Có tương tác":!editorial?"Bài gốc được bảo vệ":a.isHot?"Bài nổi bật":null;
  const fingerprint=createHash("sha256").update(JSON.stringify([a.title,a.content,a.updatedAt,a.slug,a.imageUrl,a.isPublished])).digest("hex");
  return {...(old.fingerprint===fingerprint?old:{}),id:a.id,title:a.title,slug:seoSlug(a),fingerprint,views,converted,protectedReason,status:protectedReason?"protected":"pending",score:null};
 });
 const due=items.filter(x=>!x.protectedReason&&(!x.checkedAt||now-Date.parse(x.checkedAt)>7*86400000)).sort((a,b)=>String(a.checkedAt||"").localeCompare(String(b.checkedAt||""))).slice(0,2);
 let available=false;
 for(const item of due){
  try{
   const m=await getLifecyclePageMetrics(seoBase+"/cam-nang/"+encodeURIComponent(item.slug),readGscRefresh);
   available=true;
   item.search=m;item.checkedAt=new Date(now).toISOString();
   item.score=Math.round(Math.min(25,m.clicks*2)+Math.min(20,m.impressions/10)+(m.position===null?0:m.position<=10?20:m.position<=30?12:4)+Math.min(15,item.views)+(item.converted?15:0)+5);
   item.status=m.clicks>0||m.impressions>0?"protected":"review";
   if(item.status==="protected"||!trackingHealthy){item.quietSince=null;item.quietChecks=0;}else if(item.lastQuietDay!==day){item.quietSince=item.quietSince||day;item.quietChecks=(Number(item.quietChecks)||0)+1;item.lastQuietDay=day;}
   item.reason=item.status==="protected"?"Có tín hiệu tìm kiếm":"Không ghi nhận tín hiệu tìm kiếm; tiếp tục theo dõi";
  }catch{item.status="pending";item.search=null;item.quietSince=null;item.quietChecks=0;item.reason="Không đọc được dữ liệu Google; giữ bài";}
 }
 for(const item of items){
  if(item.protectedReason){item.status="protected";item.reason=item.protectedReason;item.quietSince=null;item.quietChecks=0;}
  else if(item.search&&item.checkedAt&&now-Date.parse(item.checkedAt)<=8*86400000){item.score=Math.round(Math.min(25,item.search.clicks*2)+Math.min(20,item.search.impressions/10)+(item.search.position===null?0:item.search.position<=10?20:item.search.position<=30?12:4)+Math.min(15,item.views)+(item.converted?15:0)+5);item.status=item.search.impressions>0||item.search.clicks>0?"protected":"review";}
 }
 // Archive at most one freshly reviewed, mature editorial article per day; preserve its full record.
 const candidate=archiveEnabled&&trackingHealthy&&saved?.data?.lastArchiveDay!==day?due.find(item=>!item.protectedReason&&item.status==="review"&&item.checkedAt===new Date(now).toISOString()&&item.search&&item.search.clicks===0&&item.search.impressions===0&&Number(item.quietChecks)>=4&&item.quietSince&&now-Date.parse(item.quietSince)>=30*86400000):null;
 let lastArchiveDay=saved?.data?.lastArchiveDay||null;
 if(candidate){
  const latest=await readEncryptedGitHubStore();
  const current=await managedArticleOverlay(latest.store);
  const row=current.rows[candidate.id];
  const active=Object.values(latest.store.managedTravel?.articleMetrics||{}).some((m:any)=>m.id===candidate.id&&["view","like","save","share","booking_click"].some(e=>Number(m[e])>0))||Object.values(latest.store.bookings).some((b:any)=>b.contentArticleId===candidate.id);
  if(current.sha===overlay.sha&&row&&!row.isDeleted&&row.isPublished!==false&&!active){
   const rows={...current.rows,[candidate.id]:{...row,isPublished:false,lifecycleArchivedAt:new Date(now).toISOString()}};
   await saveManagedArticleParts(articleStorageParts(rows),current.sha);
   candidate.status="archived";candidate.reason="Lưu trữ sau nhiều lần kiểm tra; có thể khôi phục";lastArchiveDay=day;
  }
 }
 const archived=Object.values(overlay.rows).filter((a:any)=>a.lifecycleArchivedAt&&a.isPublished===false).map((a:any)=>({id:a.id,title:a.title,slug:seoSlug(a),archivedAt:a.lifecycleArchivedAt,status:"archived"}));
 const visibleItems=items.filter(x=>x.status!=="archived");
 if(candidate?.status==="archived")archived.push({id:candidate.id,title:candidate.title,slug:candidate.slug,archivedAt:new Date(now).toISOString(),status:"archived"});
 await writeCmsFile("private_content_lifecycle_v1",{updatedAt:new Date(now).toISOString(),day,searchDataAvailable:healthySearch,trackingHealthy,observedDays,mode:"guarded-archive",archiveEnabled,lastArchiveDay,storageBytes:Buffer.byteLength(JSON.stringify(overlay.rows)),partitions:articleStorageParts(overlay.rows).length,items:visibleItems.concat(archived as any)},saved?.sha);
}
bookingRouter.get("/admin/editorial-seo",async(req,res)=>{
 res.set("Cache-Control","private, no-store");if(!await requireAdmin(req,res))return;
 try{const [explore,destinations,saved]=await Promise.all([seoContentRows(req,"explore"),seoContentRows(req,"destinations"),readCmsFile("private_editorial_search_v1")]);
 if(!explore.complete||!destinations.complete)return res.status(503).json({error:"Kho nội dung chưa đồng bộ"});
 const rows=[{kind:"explore" as const,rows:explore.rows},{kind:"destinations" as const,rows:destinations.rows}].flatMap(({kind,rows})=>rows.map(row=>{const path=seoContentPath(kind,row),search=saved?.data?.rows?.[path]||null;return {id:row.id,name:row.name,kind,...editorialSeo(row,kind,search||undefined),search};}));
 return res.json({rows,updatedAt:saved?.data?.updatedAt||null});
 }catch{return res.status(503).json({error:"Không đọc được báo cáo SEO danh mục"});}
});
bookingRouter.get("/admin/content-lifecycle",async(req,res)=>{
 res.set("Cache-Control","private, no-store");if(!await requireAdmin(req,res))return;
 try{const saved=await readCmsFile("private_content_lifecycle_v1");return res.json(saved?.data||{mode:"advisory",items:[],updatedAt:null});}catch{return res.status(503).json({error:"Không đọc được báo cáo vòng đời nội dung."});}
});
bookingRouter.post("/admin/content-lifecycle",async(req,res)=>{
 res.set("Cache-Control","private, no-store");const admin=await requireAdmin(req,res);if(!admin)return;
 if(process.env.VERCEL_ENV!=="production")return res.status(403).end();
 const {action,id,enabled}=req.body||{};
 try{
  if(action==="settings"&&typeof enabled==="boolean"){
   const saved=await readCmsFile("private_content_lifecycle_v1");await writeCmsFile("private_content_lifecycle_v1",{...(saved?.data||{}),archiveEnabled:enabled},saved?.sha);return res.json({ok:true,archiveEnabled:enabled});
  }
  if(action!=="restore"||typeof id!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(id)||["__proto__","constructor","prototype"].includes(id))return res.status(400).json({error:"Yêu cầu không hợp lệ."});
  const snapshot=await readEncryptedGitHubStore(),overlay=await managedArticleOverlay(snapshot.store),row=overlay.rows[id];
  if(!row?.lifecycleArchivedAt||row.isPublished!==false||row.isDeleted)return res.status(409).json({error:"Bài không thuộc kho lưu trữ tự động."});
  const {lifecycleArchivedAt,...rest}=row;
  await saveManagedArticleParts(articleStorageParts({...overlay.rows,[id]:{...rest,isPublished:true,updatedAt:new Date().toISOString()}}),overlay.sha);
  return res.json({ok:true,id});
 }catch(e:any){return res.status(Number(e.statusCode)||503).json({error:"Không cập nhật được vòng đời bài viết; tải lại trước khi thử."});}
});
bookingRouter.get("/admin/auto-seo",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireAdmin(req,res))return;
 try{const s=await readCmsFile("private_auto_seo_v1");return res.json({enabled:s?.data?.enabled!==false,updatedAt:s?.data?.updatedAt||null,changed:s?.data?.changed||0,scanned:s?.data?.scanned||0,eligible:Object.keys(s?.data?.patches||{}).length,revision:s?.sha||null,coverage:s?.data?.coverage||null});}catch{return res.status(503).json({error:"Không đọc được trạng thái Auto SEO"});}
});
bookingRouter.post("/admin/auto-seo",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireAdmin(req,res))return;
 if(process.env.VERCEL_ENV!=="production")return res.status(403).end();
 if(typeof req.body?.enabled!=="boolean")return res.status(400).end();
 try{const s=await readCmsFile("private_auto_seo_v1");if((s?.sha||null)!==req.body.revision)return res.status(409).end();
 const data={...(s?.data||{patches:{}}),enabled:req.body.enabled};await writeCmsFile("private_auto_seo_v1",data,s?.sha);return res.json({ok:true});}catch{return res.status(503).end();}
});

bookingRouter.get("/map/seo-article/:slug",async(req,res)=>{
 try{
  const {articles,complete}=await seoArticles(req),slug=req.params.slug;
  const a=articles.find(x=>seoSlug(x)===slug)||articles.find(x=>SEO_ARTICLE_SLUGS[x.id]===slug||x.id===slug);
  if(!a)return res.status(complete?404:503).set("Cache-Control","no-store").send(complete?"Không tìm thấy bài viết":"Bài viết đang được đồng bộ");
  const canonical=seoBase+"/cam-nang/"+encodeURIComponent(seoSlug(a));
  if(slug!==seoSlug(a))return res.redirect(301,canonical);
  const media=articleMedia(a);
  const citations=collectArticleReferences(a.content);
  const fields=articleSeoFields(a,a),title=fields.seoTitle,desc=fields.metaDescription,image=media.socialImage,published=seoDate(a.date),modified=seoDate(a.updatedAt);
  const graph={"@context":"https://schema.org","@graph":[
   {"@type":"Article","@id":canonical+"#article",headline:a.title,name:title,description:desc,...(media.images.length?{image:media.images}:{}),...(citations.length?{citation:citations}:{}),mainEntityOfPage:canonical,inLanguage:"vi-VN",
    author:{"@type":"Organization",name:"Xe Đi Mộc Châu"},publisher:{"@type":"Organization",name:"Xe Đi Mộc Châu – QT Limousine",url:seoBase},
    ...(published?{datePublished:published}:{}),...(modified?{dateModified:modified}:{})},
   seoBreadcrumb([{name:"Trang chủ",url:seoBase+"/"},{name:"Cẩm nang du lịch",url:seoBase+"/cam-nang"},{name:a.title,url:canonical}])
  ]};
  const {body,toc}=renderArticleStory(a.content);
  const crossLinks=await universalPublicLinks(req,{name:a.title,description:seoText(a.excerpt),path:"/cam-nang/"+seoSlug(a),group:"guide"});
  const related=selectRelatedArticles(a,articles,seoSlug,4).map(x=>'<li><a href="/cam-nang/'+seoEscape(seoSlug(x))+'">'+seoEscape(x.title)+'</a></li>').join("");
  const publishedLabel=a.date?'<p class="meta">Ngày đăng: '+seoEscape(a.date)+'</p>':"";
  const html='<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
   '<title>'+seoEscape(title)+'</title><meta name="description" content="'+seoEscape(desc)+'"><meta name="robots" content="index,follow,max-image-preview:large">'+
   '<link rel="canonical" href="'+seoEscape(canonical)+'"><meta property="og:type" content="article"><meta property="og:locale" content="vi_VN">'+
   '<meta property="og:site_name" content="Xe Đi Mộc Châu – QT Limousine"><meta property="og:title" content="'+seoEscape(title)+'">'+
   '<meta property="og:description" content="'+seoEscape(desc)+'"><meta property="og:image" content="'+seoEscape(image)+'"><meta property="og:url" content="'+seoEscape(canonical)+'">'+
   '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="'+seoEscape(title)+'"><meta name="twitter:description" content="'+seoEscape(desc)+'"><meta name="twitter:image" content="'+seoEscape(image)+'">'+
   (published?'<meta property="article:published_time" content="'+published+'">':"")+(modified?'<meta property="article:modified_time" content="'+modified+'">':"")+
   '<script type="application/ld+json">'+JSON.stringify(graph).replace(/</g,"\\u003c")+'</script>'+
   '<style>body{font:17px/1.7 system-ui;color:#17382b;background:#f4f8f4;margin:0}header{background:#fff;padding:14px 20px;border-bottom:1px solid #e2eee5}header a{margin-right:14px;color:#075b42;text-decoration:none;font-weight:700}main{max-width:900px;margin:24px auto;padding:clamp(18px,4vw,36px);background:white;border-radius:18px}img{max-width:100%;height:auto;border-radius:12px}a{color:#075b42}h1{line-height:1.3}h2{margin-top:28px}p{overflow-wrap:anywhere;white-space:pre-line}.meta{font-size:13px;color:#65776b}.cta{display:inline-block;background:#064e3b;color:white;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:700}.related{background:#f4f8f4;padding:16px;border-radius:12px}.article-toc{background:#f4f8f4;padding:16px;border-radius:12px;margin:20px 0}.article-toc summary{cursor:pointer;font-weight:700}.article-toc .toc-sub{margin-left:1em}.article-reference{font-size:14px;overflow-wrap:anywhere;background:#f4f8f4;padding:12px;border-radius:10px}.article-cover{display:block;width:100%;max-height:480px;object-fit:contain;background:#f4f8f4}.article-gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.article-gallery img{display:block;width:100%;aspect-ratio:4/3;object-fit:contain;background:#f4f8f4}@media(max-width:600px){main{margin:12px}.article-gallery{grid-template-columns:1fr}}</style><script defer src="/seo-traffic.js"></script></head><body>'+
   '<header><a href="/">Trang chủ</a> · <a href="/cam-nang">Cẩm nang du lịch</a> · <a href="/dich-vu">Dịch vụ xe</a></header><main><nav class="meta" aria-label="Đường dẫn"><a href="/">Trang chủ</a> › <a href="/cam-nang">Cẩm nang du lịch</a> › '+seoEscape(a.title)+'</nav>'+
   '<article><h1>'+seoEscape(a.title)+'</h1>'+publishedLabel+'<p class="lead">'+seoEscape(a.excerpt)+'</p>'+media.coverHtml+toc+body+media.galleryHtml+
   '<p><a class="cta" href="/#booking" data-seo-booking-article="'+seoEscape(a.id)+'">Kiểm tra lịch xe và đặt vé</a> · <a href="/dich-vu/xe-limousine-ha-noi-moc-chau">Xem dịch vụ Limousine</a> · <a href="/dich-vu/xe-ghep-ha-noi-moc-chau">Xe ghép</a> · <a href="/dich-vu/bao-xe-rieng-ha-noi-moc-chau">Bao xe riêng</a></p>'+(related?'<h2>Bài viết liên quan</h2><ul>'+related+'</ul>':'')+'<p><a href="/lap-lich-trinh-moc-chau">Lập lịch trình riêng</a></p><p><a href="/cam-nang">Xem toàn bộ cẩm nang du lịch Mộc Châu</a></p></article>'+crossLinks+'</main><script type="module" src="/seo-article-engagement.js"></script></body></html>';
  return res.set("Cache-Control","public, max-age=0, s-maxage=60").type("html").send(html);
 }catch{return res.status(503).set("Cache-Control","no-store").send("Article temporarily unavailable");}
});
// Durable lightweight article counters using the existing encrypted store.
const contentEvents=["view","like","save","share","booking_click"];
const contentDay=()=>new Date().toISOString().slice(0,10);
bookingRouter.get("/admin/analytics/content",async(req,res)=>{
 res.set("Cache-Control","private, no-store");
 if(!await requireAdmin(req,res))return;
 const days=req.query.days==="7"?7:30;
 try{
  const catalog=await seoArticles(req);
  if(!catalog.complete)return res.status(503).json({error:"Chưa đồng bộ đầy đủ danh mục bài viết."});
  const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
  const report=contentPerformance(catalog.articles,store.managedTravel?.articleMetrics||{},days);
  const linked=articleBookingSummary(catalog.articles,Object.values(store.bookings),report.start,report.end);
  return res.json({...report,linked});
 }catch{return res.status(503).json({error:"Chưa tải được báo cáo nội dung."});}
});
bookingRouter.get("/map/article-metrics",(req,res)=>{
 const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
 const stats:Record<string,any>={};
 const start=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
 for(const row of Object.values(store.managedTravel?.articleMetrics||{})){
 if(!row||row.day<start)continue;
 const totals=stats[row.id]||={view:0,like:0,save:0,share:0,booking_click:0};
 for(const e of contentEvents)totals[e]+=Number(row[e])||0;
 }
 return res.set("Cache-Control","no-store").json({enabled:true,periodDays:30,stats});
});
bookingRouter.post("/map/article-metrics",async(req,res)=>{
 const {articleId,event}=req.body||{};
 if(typeof articleId!=="string"||!/^[A-Za-z0-9_-]{1,80}$/.test(articleId)||!contentEvents.includes(event))return res.status(400).json({error:"Invalid event"});
 const ua=String(req.headers["user-agent"]||"");
 if(/bot|crawler|spider|facebookexternalhit/i.test(ua))return res.status(204).end();
 const secret=process.env.GITHUB_SESSION_SECRET;
 if(!secret)return res.status(503).json({error:"Metrics unavailable"});
 const published=await seoArticles(req);
 if(!published.complete&&!published.articles.some(a=>a.id===articleId))return res.status(503).json({error:"Article catalog temporarily unavailable"});
 if(!published.articles.some(a=>a.id===articleId))return res.status(404).json({error:"Article not found"});
 const day=contentDay(),key=day+"_"+articleId;
 const visitor=createHmac("sha256",secret).update([day,articleId,event,req.ip||"",ua.slice(0,150)].join("|")).digest("hex").slice(0,20);
 try{
 const recorded=await withStoreLock(store=>{
 store.managedTravel||={};
 const custom=store.managedTravel.articles?.[articleId];
 if(custom?.isDeleted||custom?.isPublished===false)throw Object.assign(Error("Article not found"),{statusCode:404});
 const rows=store.managedTravel.articleMetrics||={};
 const cutoff=new Date(Date.now()-29*86400000).toISOString().slice(0,10);
 for(const [k,r] of Object.entries(rows)){if(r.day<cutoff)delete rows[k];else if(r.day!==day)delete r.seen;}
 const row=rows[key]||={day,id:articleId,view:0,like:0,save:0,share:0,booking_click:0,seen:[]};
 row.seen||=[];
 if(row.seen.includes(visitor))return false;
 if(row.seen.length>=1500||Buffer.byteLength(JSON.stringify(rows))>100000)throw Object.assign(Error("Metrics capacity reached"),{statusCode:429});
 row.seen.push(visitor);row[event]=(Number(row[event])||0)+1;return true;
 });
 return res.json({recorded});
 }catch(e:any){return res.status(e.statusCode||503).json({error:"Không ghi nhận được tương tác."});}
});
const managedKinds=["articles","destinations","explore"];
bookingRouter.get("/map/content", async(req,res)=>{
 res.set("Cache-Control","no-store");
 const kind=String(req.query.kind||"");
 if(!managedKinds.includes(kind))return res.status(400).json({error:"Danh mục không hợp lệ."});
 const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
 // Preserve hiding overrides for client-side merging, without sending draft contents.
 try{const rows=(await managedArticleOverlay(store,kind as EditorialKind)).rows;return res.json({items:publicManagedRows(Object.values(rows))});}catch{return res.status(503).json({error:"Kho bài viết tạm thời không đọc được."});}
});
bookingRouter.get("/admin/travel-content",async(req,res)=>{
 res.set("Cache-Control","private, no-store");
 if(!await requireAdmin(req,res))return;
 const kind=String(req.query.kind||"");
 if(!managedKinds.includes(kind))return res.status(400).json({error:"Danh mục không hợp lệ."});
 const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
 try{const rows=(await managedArticleOverlay(store,kind as EditorialKind)).rows;return res.json({items:Object.values(rows)});}catch{return res.status(503).json({error:"Kho bài viết tạm thời không đọc được; không ghi đè."});}
});
bookingRouter.post("/admin/travel-content",async(req,res)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const {kind,createOnly=false,previewOnly=false}=req.body||{};
 let changes=req.body?.changes;
 if((createOnly||previewOnly)&&kind!=="articles"||previewOnly&&!createOnly)return res.status(400).json({error:"Chỉ hỗ trợ nhập mới bản nháp."});
 if(createOnly){try{changes=draftImportRows(changes);}catch(e:any){return res.status(400).json({error:e.message});}}
 if(!managedKinds.includes(kind)||!Array.isArray(changes)||!changes.length||changes.length>50)return res.status(400).json({error:"Danh mục hoặc thay đổi không hợp lệ."});
 const allowed=kind==="articles"?["id","title","excerpt","content","imageUrl","category","categoryLabel","readTime","date","views","likes","saves","isHot","albumImages","isPublished","isDeleted","seoTitle","metaDescription","slug","imageAlt","albumAlts","updatedAt"]:kind==="destinations"?["id","name","image","tag","distance","description","bestTime","tips","isPublished","isDeleted",...EXPLORE_DETAIL_KEYS]:["id","category","name","priceText","description","featured","imageUrl","isPublished","isDeleted",...EXPLORE_DETAIL_KEYS];
 const clean=[];
 const existingArticles=kind==="articles"?await seoArticles(req):null;
 if(existingArticles&&!existingArticles.complete)return res.status(503).json({error:"Chưa đọc đủ nguồn bài viết để bảo vệ URL cũ. Tải lại trước khi lưu."});
 const occupied=new Map<string,any>((existingArticles?.allArticles||[]).map(a=>[a.id,a]));
 const batchIds=new Set<string>();
 for(const row of changes){
  if(!row||typeof row!=="object"||!/^[A-Za-z0-9_-]{1,100}$/.test(row.id||"")||["__proto__","constructor","prototype"].includes(row.id)||Object.keys(row).some(k=>!allowed.includes(k)))return res.status(400).json({error:"Dữ liệu nội dung không hợp lệ."});
  if(batchIds.has(row.id))return res.status(400).json({error:"Một mục xuất hiện nhiều lần trong cùng yêu cầu."});
  batchIds.add(row.id);
  if(kind!=="articles"&&!row.isDeleted&&!validExploreDetails(row))return res.status(400).json({error:"Kiểm tra khu vực, loại trải nghiệm, giá kèm đơn vị và cặp tọa độ."});
  if(JSON.stringify(row).length>120000)return res.status(400).json({error:"Ảnh hoặc nội dung quá lớn. Sử dụng URL ảnh HTTPS hoặc ảnh nhỏ hơn."});
  if(!row.isDeleted&&(typeof (kind==="articles"?row.title:row.name)!=="string"||!(kind==="articles"?row.title:row.name).trim()||kind==="articles"&&(!Array.isArray(row.content)||row.content.some(x=>typeof x!=="string"))))return res.status(400).json({error:"Nhập đầy đủ tên và nội dung."});
  for(const k of ["image","imageUrl","albumImages"]){if(row[k]===undefined)continue;const values=Array.isArray(row[k])?row[k]:[row[k]];if(values.some(v=>typeof v!=="string"||v&&!(v.startsWith("/")&&!v.startsWith("//")&&!v.includes("\\")||/^https:\/\//i.test(v)||/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v))))return res.status(400).json({error:"Ảnh không hợp lệ."});}
  if(kind==="articles"){
   const previous=occupied.get(row.id);
   if(createOnly&&(previous||[...occupied.values()].some(a=>sameDraftTitle(a.title,row.title))))return res.status(409).json({error:"ID hoặc tiêu đề bài đã tồn tại; không ghi đè: "+row.title});
   // Tombstones retain their canonical route; unpublished edits also preserve URLs.
   const next=row.isDeleted?{...row,...(previous?{slug:seoSlug(previous)}:{})}:{...row,...articleSeoFields(row,previous),updatedAt:new Date().toISOString()};
   if(!row.isDeleted&&conflictingArticlePath(next,[...occupied.values()]))return res.status(409).json({error:"Đường dẫn SEO hoặc đường dẫn cũ đã được sử dụng. Chọn đường dẫn khác cho bài mới."});
   occupied.set(row.id,next);
   clean.push(next);
  }else clean.push(row);
 }
 // All public editorial collections use separate revision-protected manifests, not booking storage.
 if((kind==="explore"||kind==="destinations")&&process.env.VERCEL){
  if(process.env.VERCEL_ENV!=="production")return res.status(403).json({error:"Bản thử nghiệm chỉ đọc."});
  try{
   const latest=await readEncryptedGitHubStore();
   const overlay=await managedArticleOverlay(latest.store,kind);
   const catalog=await seoContentRows(req,kind);
   if(!catalog.complete)throw Error("Không đọc đủ danh mục SEO");
   const existing=new Map(catalog.rows.map(row=>[row.id,row]));
   const rows={...overlay.rows};
   for(const row of clean){
    const prior=rows[row.id]||existing.get(row.id);
    rows[row.id]={...row,seoSlug:prior?.seoSlug||editorialSlug(prior?.name||row.name),updatedAt:new Date().toISOString()};
   }
   const parts=articleStorageParts(rows);
   await saveManagedArticleParts(parts,overlay.sha,kind);
   return res.json({items:Object.values(rows)});
  }catch(e:any){return res.status(Number(e.statusCode)||503).json({error:e.statusCode?e.message:"Không lưu được kho Khám phá. Nội dung cũ được giữ nguyên; hãy thử lại."});}
 }
 if(kind==="articles"&&process.env.VERCEL){
  if(process.env.VERCEL_ENV!=="production"&&!previewOnly)return res.status(403).json({error:"Bản thử nghiệm chỉ đọc."});
  try{
   const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
   const overlay=await managedArticleOverlay(store);
   const current=new Map<string,any>((existingArticles?.baseArticles||[]).map(a=>[a.id,a]));
   for(const [id,row] of Object.entries(overlay.rows))current.set(id,{...current.get(id),...(row as any),id});
   for(const row of clean){
    const previous=current.get(row.id);
    if(createOnly&&(previous||[...current.values()].some(a=>sameDraftTitle(a.title,row.title))))throw Object.assign(Error("Bài đã tồn tại; không ghi đè."),{statusCode:409});
    if(previous&&seoSlug(previous)!==seoSlug(row))throw Object.assign(Error("Đường dẫn bài đã thay đổi; tải lại."),{statusCode:409});
    if(!row.isDeleted&&conflictingArticlePath(row,[...current.values()]))throw Object.assign(Error("Đường dẫn SEO đã được sử dụng."),{statusCode:409});
    current.set(row.id,row);
   }
   const rows={...overlay.rows,...Object.fromEntries(clean.map(row=>[row.id,row]))};
   const bytes=Buffer.byteLength(JSON.stringify({rows}));
   const parts=articleStorageParts(rows);
   if(previewOnly)return res.set("Cache-Control","private, no-store").json({preview:true,count:clean.length,projectedBytes:bytes,projectedStoreBytes:Buffer.byteLength(JSON.stringify(store)),items:clean.map(r=>({id:r.id,title:r.title,slug:r.slug,isPublished:false}))});
   await saveManagedArticleParts(parts,overlay.sha);
   return res.json({items:Object.values(rows)});
  }catch(e:any){return res.status(Number(e.statusCode)||503).json({error:e.message||"Không lưu được kho bài viết riêng."});}
 }
 if(previewOnly){
  const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
  const projected={...(store.managedTravel||{}),articles:{...(store.managedTravel?.articles||{}),...Object.fromEntries(clean.map(row=>[row.id,row]))}};
  const bytes=Buffer.byteLength(JSON.stringify(projected)),total=Buffer.byteLength(JSON.stringify({...store,managedTravel:projected}));
  if(bytes>240000||total>650000)return res.status(400).json({error:"Gói vượt giới hạn kho hiện tại; không lưu hoặc tự xóa nội dung cũ."});
  return res.set("Cache-Control","private, no-store").json({preview:true,count:clean.length,projectedBytes:bytes,projectedStoreBytes:total,items:clean.map(r=>({id:r.id,title:r.title,slug:r.slug,isPublished:false}))});
 }
 try{const items=await withStoreLock(store=>{
  store.managedTravel||={};const rows=store.managedTravel[kind]||{};
  if(existingArticles){
   // Recheck against the latest managed snapshot inside the durable write lock.
   const current=new Map<string,any>(existingArticles.baseArticles.map(a=>[a.id,a]));
   for(const [id,row] of Object.entries(rows))current.set(id,{...current.get(id),...(row as any),id});
   for(const row of clean){
    const previous=current.get(row.id);
    if(createOnly&&(previous||[...current.values()].some(a=>sameDraftTitle(a.title,row.title))))throw Object.assign(Error("Bài vừa được tạo. Không ghi đè; tải lại danh sách."),{statusCode:409});
    if(previous&&seoSlug(previous)!==seoSlug(row))throw Object.assign(Error("Đường dẫn bài viết vừa thay đổi. Tải lại trước khi lưu."),{statusCode:409});
    if(!row.isDeleted&&conflictingArticlePath(row,[...current.values()]))throw Object.assign(Error("Đường dẫn SEO vừa được sử dụng. Tải lại trước khi lưu."),{statusCode:409});
    current.set(row.id,row);
   }
  }
  for(const row of clean)rows[row.id]=row;
  store.managedTravel[kind]=rows;
  if(Buffer.byteLength(JSON.stringify(store))>650000||Buffer.byteLength(JSON.stringify(store.managedTravel))>240000)throw Object.assign(Error("Kho nội dung nhúng đã đạt giới hạn. Hãy dùng liên kết ảnh HTTPS hoặc xóa bớt ảnh nhúng."),{statusCode:400});
  appendAuditLog(store,{actor:admin.email||admin.uid,action:"Quản lý nội dung du lịch",target:kind,status:"success",detail:clean.length+" thay đổi"});
  return Object.values(rows);
 });return res.json({items});}catch(e:any){return res.status(Number(e.statusCode)||503).json({error:e.message||"Không lưu được nội dung."});}
});
bookingRouter.get("/admin/members/directory",async(req,res)=>{
 res.set("Cache-Control","no-store");const admin=await requireAdmin(req,res);if(!admin)return;
 const store=requestBookingSnapshots.get(req)||loadStoreFromDisk();
 const svc=getFirebaseAdminServices();if(!svc)return res.json({members:[],warning:"Chưa cấu hình Firebase Admin để liệt kê toàn bộ tài khoản đăng nhập. Hồ sơ hiện có vẫn quản lý được tùy quyền."});
 try{
  const members:any[]=[];let token:string|undefined;let pages=0;
  do{const page=await svc.auth.listUsers(1000,token);for(const u of page.users){
   if(u.uid===admin.uid||OWNER_EMAILS.includes(String(u.email||"").toLowerCase())||u.customClaims?.admin===true||u.customClaims?.operator===true||store.memberProfiles[u.uid]?.role==="operator")continue;
   const p=store.memberProfiles[u.uid]||{},w=store.memberWallets[u.uid];
   members.push({id:u.uid,name:p.name||u.displayName||"Thành viên",email:u.email||p.email||"",phone:p.phone||u.phoneNumber||"",role:"customer",points:w?walletSummary(w).points:0,walletReady:!!w,walletPoints:w?walletSummary(w).points:null,...store.memberAccountStates[u.uid],locked:u.disabled,phoneVerifiedAt:store.verifiedMemberPhones[u.uid]?.verifiedAt||null});
  }token=page.pageToken;pages++;}while(token&&pages<10);
  return res.json({members,warning:token?"Danh sách vượt 10.000 tài khoản; cần phân trang thêm.":""});
 }catch{return res.json({members:[],warning:"Không đọc được danh sách đăng nhập từ Firebase. Kiểm tra quyền Firebase Admin."});}
});

bookingRouter.get("/admin/state", async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const store = requestBookingSnapshots.get(req)||loadStoreFromDisk();
  let adminBookings = Object.values(store.bookings);
  if (adminBookings.some((b) => b.type === "private_charter" && b.charterVehicle && normalizeCharterVehicleLabel(b.charterVehicle) !== b.charterVehicle)) {
    const migration = await withStoreLock((current) => {
      const changed: Booking[] = [];
      for (const booking of Object.values(current.bookings)) {
        if (booking.type !== "private_charter" || !booking.charterVehicle) continue;
        const canonical = normalizeCharterVehicleLabel(booking.charterVehicle);
        if (canonical !== booking.charterVehicle) {
          booking.charterVehicle = canonical;
          changed.push({ ...booking });
        }
      }
      return { bookings: Object.values(current.bookings).map((b) => ({ ...b })), changed };
    });
    adminBookings = migration.bookings;
    for (const booking of migration.changed) void mirrorBookingToFirestore(booking).catch((error) => console.warn("[BookingEngine] Could not mirror charter vehicle label:", error?.message));
  }
  return res.json({
    bookings: adminBookings.sort((a, b) =>
      (b.bookingDate || "").localeCompare(a.bookingDate || "")
    ),
    tripOps: store.tripOps,
    vehicles: Object.values(store.vehicles),
    drivers: Object.values(store.drivers),
    customerNotes: store.customerNotes,
    members:Object.entries(store.memberProfiles).filter(([,p])=>p.role!=="operator").map(([id,p])=>({id,name:p.name||"Thành viên",phone:p.phone||"",email:p.email||"",role:"customer",walletReady:Boolean(store.memberWallets[id]),walletPoints:store.memberWallets[id]?walletSummary(store.memberWallets[id]).points:null,...store.memberAccountStates?.[id],deletionRequestedAt:store.memberAccountStates?.[id]?.deletionRequestedAt||null,phoneVerifiedAt:store.verifiedMemberPhones[id]?.verifiedAt||null})),
    coupons:store.couponsManaged||Object.keys(store.coupons).length?Object.values(store.coupons):undefined,
    reservedCredits: Object.values(store.reservedCredits),
    limousineConfig: store.limousineConfig,
    sharedCarConfig: store.sharedCarConfig,
    transactions: store.transactions,
    debts: store.debts,
    auditLogs: store.auditLogs,
  });
});

bookingRouter.post("/admin/schedule-change",async(req,res)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const {route,dates,time,action}=req.body||{};
 if(!["Hà Nội - Mộc Châu","Mộc Châu - Hà Nội","Hà Nội ➔ Mộc Châu","Mộc Châu ➔ Hà Nội"].includes(route)||typeof time!=="string"||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!Array.isArray(dates)||!dates.length||dates.length>366||dates.some(d=>typeof d!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d)))||!["block","unblock","extra","remove_extra"].includes(action))return res.status(400).json({error:"Lịch xe không hợp lệ."});
 if(dates.some((d:unknown)=>!validTripDay(d)))return res.status(400).json({error:"Ngày lịch xe không tồn tại."});
 try{const limousineConfig=await withStoreLock(store=>{
 const normalized=normalizeRouteLabel(route);
 let exceptions=[...(store.limousineConfig.scheduleExceptions||[])];
 const baseTimes=normalized==="Hà Nội ➔ Mộc Châu"?DEFAULT_SCHEDULES_HN_MC:DEFAULT_SCHEDULES_MC_HN;
 for(const date of new Set<string>(dates)){
 const matches=(e:any)=>e.date===date&&normalizeRouteLabel(e.route)===normalized&&e.time===time;
 if(action==="remove_extra"){
 const metrics=computeTripSeatMetrics(store,buildTripKey(date,normalized,time));
 if(metrics.confirmedSeats+metrics.heldSeats>0)throw Object.assign(Error("Không thể xóa chuyến đã có khách."),{statusCode:409});
 exceptions=exceptions.filter(e=>!(matches(e)&&e.type==="extra"));
 }else if(action==="unblock"){exceptions=exceptions.filter(e=>!(matches(e)&&e.type==="blocked"));}
 else{
 const type=action==="extra"?"extra":"blocked";
 if(action==="extra"&&baseTimes.includes(time))throw Object.assign(Error("Giờ này đã có trong lịch chuẩn."),{statusCode:400});
 if(!exceptions.some(e=>matches(e)&&e.type===type))exceptions.push({id:"exc_"+randomBytes(8).toString("hex"),date,route:normalized.replace(" ➔ "," - "),time,type});
 }
 }
 store.limousineConfig={...store.limousineConfig,scheduleExceptions:exceptions};
 return store.limousineConfig;
 });return res.json({limousineConfig});}catch(e:any){return res.status(Number(e.statusCode)||503).json({error:e.message||"Không lưu được lịch xe."});}
});

bookingRouter.post("/admin/bootstrap-sync", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const { bookings, drivers, coupons, limousineConfig, sharedCarConfig } = req.body as {
    bookings?: Booking[];
    drivers?: Driver[];
    coupons?: Coupon[];
    limousineConfig?: LimousineConfig;
    sharedCarConfig?: SharedCarConfig;
  };

  const state = await withStoreLock((store) => {
    if (Array.isArray(bookings)) {
      for (const b of bookings) {
        if (!b?.id) continue;
        // Preserve authoritative engine fields if already present in store
        if (!store.bookings[b.id]) {
          store.bookings[b.id] = {
            ...b,
            ...((b.type==="private_charter"&&!b.ticketCode)?{}:{ticketCode:b.ticketCode||generateNextTicketCode(store)}),
            requiredDepositAmount:
              typeof b.requiredDepositAmount === "number"
                ? b.requiredDepositAmount
                : Math.round((b.totalPrice || 0) * 0.5),
          };
        }
      }
    }
    if (Array.isArray(drivers) && drivers.length > 0) {
      for (const d of drivers) {
        if (!d?.id) continue;
        if (!store.drivers[d.id]) {
          store.drivers[d.id] = d;
        }
      }
    }
    if (Array.isArray(coupons) && !store.couponsManaged) {
      for (const c of coupons) {
        if (c?.id) store.coupons[c.id] = c;
      }
    }
    if (limousineConfig) {
      store.limousineConfig = {
        ...store.limousineConfig,
        ...limousineConfig,
        mocChauZones: limousineConfig.mocChauZones || store.limousineConfig.mocChauZones || DEFAULT_MOC_CHAU_ZONES,
      };
    }
    if (sharedCarConfig) store.sharedCarConfig = { ...store.sharedCarConfig, ...sharedCarConfig };
    return {
      bookings: Object.values(store.bookings),
      tripOps: store.tripOps,
      vehicles: Object.values(store.vehicles),
      drivers: Object.values(store.drivers),
      customerNotes: store.customerNotes,
      reservedCredits: Object.values(store.reservedCredits),
      limousineConfig: store.limousineConfig,
      sharedCarConfig: store.sharedCarConfig,
      transactions: store.transactions,
      debts: store.debts,
      auditLogs: store.auditLogs,
    };
  });

  return res.json(state);
});

bookingRouter.post("/admin/bookings/update-operations", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  const body = req.body as {
    bookingId?: string;
    depositAmount?: number;
    operatorNotes?: string;
    driverName?: string;
    driverPhone?: string;
    vehiclePlate?: string;
    applyDriverToEntireTrip?: boolean;
  };
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  if (typeof body.bookingId !== "string" || !body.bookingId.trim() || body.bookingId.length > 200) {
    return res.status(400).json({ error: "Thiếu mã vé hợp lệ." });
  }
  const limits: Record<string, number> = { operatorNotes: 2000, driverName: 120, driverPhone: 40, vehiclePlate: 40 };
  for (const [key, limit] of Object.entries(limits)) {
    if (has(key) && (typeof (body as any)[key] !== "string" || (body as any)[key].length > limit)) {
      return res.status(400).json({ error: "Thông tin lái xe hoặc ghi chú không hợp lệ." });
    }
  }
  if (has("depositAmount") && (typeof body.depositAmount !== "number" || !Number.isFinite(body.depositAmount) || body.depositAmount < 0)) {
    return res.status(400).json({ error: "Số tiền cọc không hợp lệ." });
  }
  if (has("applyDriverToEntireTrip") && typeof body.applyDriverToEntireTrip !== "boolean") {
    return res.status(400).json({ error: "Tùy chọn áp dụng lái xe không hợp lệ." });
  }
  if (!["depositAmount", "operatorNotes", "driverName", "driverPhone", "vehiclePlate"].some(has)) {
    return res.status(400).json({ error: "Không có thông tin nào cần lưu." });
  }

  try {
    const result = await withStoreLock((store) => {
      const target = store.bookings[body.bookingId!];
      if (!target) throw Object.assign(new Error("Không tìm thấy vé trong kho dữ liệu máy chủ. Vé cũ sẽ được đồng bộ lại khi mở quản trị."), { statusCode: 404 });

      let amount = has("depositAmount") ? Math.round(Number(body.depositAmount)) : undefined;
      let depositUpdateWarning: string | undefined;
      if (amount !== undefined) {
        if (target.totalPrice > 0 && amount > target.totalPrice) {
          throw Object.assign(new Error("Tiền cọc không được lớn hơn tổng tiền vé."), { statusCode: 400 });
        }
        if (target.ticketCode) {
          const canonical = normalizeBookingStatus(target.status, target.paymentReported);
          if (["confirmed", "completed"].includes(canonical)) {
            const recorded = Math.round(Number(target.depositAmount || target.actualAmountReceived || 0));
            if (amount !== recorded) {
              // A locked deposit must never block unrelated operational notes or driver details.
              // Ignore the stale/unchanged form value and persist only the independently editable fields.
              const hasOtherChanges = ["operatorNotes", "driverName", "driverPhone", "vehiclePlate"].some(has);
              if (!hasOtherChanges) {
                throw Object.assign(new Error("Vé đã xác nhận. Không thể sửa số tiền cọc tại cửa sổ này; hãy dùng chức năng điều chỉnh tài chính để giữ đúng sổ thu."), { statusCode: 409 });
              }
              amount = undefined;
              depositUpdateWarning = "Số tiền cọc đã khóa và được giữ nguyên; các thông tin ghi chú/điều hành vẫn được lưu riêng.";
            }
          }
        }
      }

      const tripKey = buildTripKey(
        target.travelDate || "",
        target.routeSelection || "Hà Nội ➔ Mộc Châu",
        target.departureTime || "07:00"
      );
      const targets = body.applyDriverToEntireTrip
        ? Object.values(store.bookings).filter((booking) =>
            booking.type === target.type &&
            buildTripKey(
              booking.travelDate || "",
              booking.routeSelection || "Hà Nội ➔ Mộc Châu",
              booking.departureTime || "07:00"
            ) === tripKey
          )
        : [target];

      const now = new Date().toISOString();
      const actor = admin.email || admin.uid;
      const changedSummary: string[] = [];
      for (const booking of targets) {
        const changed: string[] = [];
        if (booking.id === target.id && amount !== undefined) {
          booking.depositAmount = amount;
          changed.push("tiền cọc");
        }
        if (booking.id === target.id && has("operatorNotes")) {
          booking.operatorNotes = String(body.operatorNotes || "").trim();
          changed.push("ghi chú điều hành");
        }
        if (has("driverName")) {
          booking.driverName = String(body.driverName || "").trim();
          changed.push("lái xe");
        }
        if (has("driverPhone")) {
          booking.driverPhone = String(body.driverPhone || "").trim();
          changed.push("số điện thoại lái xe");
        }
        if (has("vehiclePlate")) {
          booking.vehiclePlate = String(body.vehiclePlate || "").trim();
          changed.push("biển số xe");
        }
        if (changed.length) {
          booking.statusHistory = appendStatusHistory(booking.statusHistory, {
            status: booking.status,
            at: now,
            by: actor,
            note: "Admin cập nhật " + changed.join(", "),
          });
          changedSummary.push((booking.ticketCode || booking.id) + ": " + changed.join(", "));
        }
      }

      appendAuditLog(store, {
        actor,
        action: "Cập nhật tiền cọc, lái xe và ghi chú",
        target: target.ticketCode || target.id,
        status: "success",
        detail: changedSummary.join(" | ") || "Không có thay đổi",
      });
      return { booking: target, updatedBookings: targets, depositUpdateWarning };
    });

    for (const booking of result.updatedBookings) void mirrorBookingToFirestore(booking);
    return res.json({ success: true, booking: result.booking, updatedBookings: result.updatedBookings, ...(result.depositUpdateWarning ? { warning: result.depositUpdateWarning } : {}) });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({
      error: err?.message || "Không lưu được thông tin điều hành.",
    });
  }
});

bookingRouter.post("/admin/bookings/adjust-deposit", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const { bookingId, depositAmount, notes } = req.body as {
      bookingId?: string;
      depositAmount?: number;
      notes?: string;
    };
    if (!bookingId || typeof depositAmount !== "number" || !Number.isFinite(depositAmount) || depositAmount < 0 || !notes?.trim()) {
      return res.status(400).json({ error: "Vui lòng nhập số tiền cọc hợp lệ và lý do điều chỉnh." });
    }
    const nextAmount = Math.round(depositAmount);
    const result = await withStoreLock((store) => {
      const bk = store.bookings[bookingId];
      if (!bk || !bk.ticketCode) throw Object.assign(new Error("Không tìm thấy vé đã phát hành."), { statusCode: 404 });
      if (nextAmount > Number(bk.totalPrice || 0)) {
        throw Object.assign(new Error("Tiền cọc không được lớn hơn tổng tiền vé."), { statusCode: 400 });
      }
      const previousAmount = Math.max(0, Math.round(Number(bk.depositAmount || bk.actualAmountReceived || 0)));
      if (nextAmount === previousAmount) {
        throw Object.assign(new Error("Số tiền mới trùng với số tiền cọc hiện tại."), { statusCode: 400 });
      }
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const actor = admin.email || admin.uid;
      const delta = nextAmount - previousAmount;
      const originalDeposit = store.transactions.find((tx) => tx.bookingId === bk.id && tx.type === "deposit");
      const txCode = `DEPADJ_${bk.ticketCode || bk.id}_${nowMs}`;
      const entry: FinancialTransaction = {
        id: `tx_${nowMs}_${randomBytes(3).toString("hex")}`,
        bookingId: bk.id,
        ticketCode: bk.ticketCode,
        tripKey: buildTripKey(bk.travelDate || "", bk.routeSelection || "Hà Nội ➔ Mộc Châu", bk.departureTime || "07:00"),
        travelDate: bk.travelDate || "",
        departureTime: bk.departureTime || "07:00",
        routeSelection: normalizeRouteLabel(bk.routeSelection),
        vehicleId: bk.vehicleId,
        vehiclePlate: bk.vehiclePlate,
        transactionCode: txCode,
        type: "adjustment",
        method: "reserved_credit",
        amount: Math.abs(delta),
        signedAmount: delta,
        status: "confirmed",
        timestamp: nowIso,
        confirmedBy: actor,
        adjustmentOfTransactionId: originalDeposit?.id,
        notes: `Điều chỉnh tiền cọc từ ${previousAmount.toLocaleString("vi-VN")}đ thành ${nextAmount.toLocaleString("vi-VN")}đ. Lý do: ${notes.trim()}`,
        immutable: true,
      };
      store.transactions.unshift(entry);
      bk.depositAmount = nextAmount;
      bk.actualAmountReceived = nextAmount;
      bk.statusHistory = appendStatusHistory(bk.statusHistory, {
        status: bk.status,
        at: nowIso,
        by: actor,
        note: `Điều chỉnh tiền cọc: ${previousAmount.toLocaleString("vi-VN")}đ → ${nextAmount.toLocaleString("vi-VN")}đ. ${notes.trim()}`,
      });
      appendAuditLog(store, {
        actor,
        action: "Điều chỉnh tiền cọc vé đã xác nhận",
        target: bk.ticketCode,
        status: "warning",
        detail: `${previousAmount.toLocaleString("vi-VN")}đ → ${nextAmount.toLocaleString("vi-VN")}đ · ${notes.trim()}`,
      });
      return { booking: bk, transaction: entry };
    });
    void mirrorBookingToFirestore(result.booking);
    return res.json({ success: true, ...result });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Không thể điều chỉnh tiền cọc." });
  }
});

bookingRouter.post("/admin/bookings/confirm-payment", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;

  try {
    const { bookingIds, transactionCode, actualAmountReceived, bankReceivedAt, operatorNotes, manualVerified } = req.body as {
      bookingIds?: string[];
      transactionCode?: string;
      actualAmountReceived?: number;
      manualVerified?: boolean;
      bankReceivedAt?: string;
      operatorNotes?: string;
    };

    let txNormalized = String(transactionCode || "").trim().toUpperCase();
    const amount = Math.round(Number(actualAmountReceived || 0));
    if (!Array.isArray(bookingIds) || bookingIds.length === 0 || bookingIds.length>20 || new Set(bookingIds).size!==bookingIds.length || bookingIds.some(id=>typeof id!=="string"||!id||id.length>200)) {
      return res.status(400).json({ error: "Vui lòng chọn ít nhất 1 vé để đối chiếu." });
    }
    if(!txNormalized&&manualVerified===true)txNormalized="MANUAL-"+createHash("sha256").update([...bookingIds].sort().join("|")).digest("hex").slice(0,24).toUpperCase();
    if(!txNormalized)return res.status(400).json({error:"Nhập mã giao dịch hoặc xác nhận đã đối chiếu tiền thực nhận thủ công."});
    if(txNormalized.startsWith("MANUAL-")&&manualVerified!==true)return res.status(400).json({error:"Mã đối soát nội bộ cần xác nhận thủ công."});
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: "Số tiền thực nhận phải lớn hơn 0." });
    }

    const result = await withStoreLock((store) => {
      // Duplicate transactionCode guard
      if (store.usedTransactionCodes[txNormalized]) {
        throw Object.assign(
          new Error(`Mã giao dịch ${txNormalized} đã được sử dụng cho vé trước đó. Không thể dùng lại để xác nhận vé khác.`),
          { statusCode: 409 }
        );
      }

      const targets: Booking[] = [];
      for (const id of bookingIds) {
        const bk = store.bookings[id];
        if (!bk) {
          throw Object.assign(new Error(`Không tìm thấy vé ${id}.`), { statusCode: 404 });
        }
        const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
        if (canonical === "confirmed" || canonical === "completed") {
          throw Object.assign(
            new Error(`Vé ${bk.ticketCode || bk.id} đã được xác nhận trước đó (chống xác nhận trùng).`),
            { statusCode: 409 }
          );
        }
        if(!["awaiting_payment","pending_admin_confirmation","payment_invalid"].includes(canonical)||!bk.ticketCode||bk.type==="private_charter"&&bk.charterQuoteStatus!=="accepted")throw Object.assign(Error("Vé chưa được phát hành hoặc đã kết thúc."),{statusCode:409});
        targets.push(bk);
      }

      const allocation = allocateDepositPayment(targets, amount);
      // A private-charter quote may have an explicitly agreed deposit below the standard 50% guide.
      // Record the exact bank receipt as a partial deposit; never inflate it to the suggested amount.
      if (targets.length === 1 && targets[0].type === "private_charter" && amount > 0 && amount <= Number(targets[0].totalPrice || 0)) {
        allocation.confirmedIds = [targets[0].id];
        allocation.unconfirmedIds = [];
        allocation.allocations[targets[0].id] = amount;
        allocation.reason = `Đã ghi nhận đúng khoản cọc thực nhận ${amount.toLocaleString("vi-VN")}đ cho vé bao xe riêng.`;
      } else if(targets.length===1&&allocation.confirmedIds.length===1&&amount<=targets[0].totalPrice) {
        allocation.allocations[targets[0].id]=amount;
      }
      if(Object.values(allocation.allocations).reduce((n,v)=>n+v,0)!==amount)throw Object.assign(Error("Số tiền vượt tổng cọc các vé đã chọn. Đối soát riêng để tránh bỏ sót tiền."),{statusCode:400});
      if (allocation.confirmedIds.length === 0) {
        throw Object.assign(new Error(allocation.reason), { statusCode: 400 });
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const confirmedTime = bankReceivedAt?.trim() || nowIso;

      for (const bk of targets) {
        if (allocation.confirmedIds.includes(bk.id)) {
          const allocatedAmt = allocation.allocations[bk.id] || getRequiredDeposit(bk);
          bk.status = "confirmed";
          bk.depositAmount = allocatedAmt;
          bk.actualAmountReceived = allocatedAmt;
          bk.transactionCode = txNormalized;
          bk.bankReceivedAt = confirmedTime;
          bk.confirmedAt = nowIso;
          bk.confirmedBy = admin.email || admin.uid;
          if (typeof operatorNotes === "string") bk.operatorNotes = operatorNotes.trim();
          bk.statusHistory = appendStatusHistory(bk.statusHistory, {
            status: "confirmed",
            at: nowIso,
            by: admin.email || admin.uid,
            note: `Admin xác nhận cọc ${allocatedAmt.toLocaleString("vi-VN")}đ · GD: ${txNormalized}`,
          });

          // Record immutable ledger transaction for deposit
          store.transactions.unshift({
            id: `tx_${nowMs}_${randomBytes(3).toString("hex")}`,
            bookingId: bk.id,
            ticketCode: bk.ticketCode || bk.id,
            tripKey: buildTripKey(bk.travelDate || "", bk.routeSelection || "Hà Nội ➔ Mộc Châu", bk.departureTime || "07:00"),
            travelDate: bk.travelDate || "",
            departureTime: bk.departureTime || "07:00",
            routeSelection: normalizeRouteLabel(bk.routeSelection),
            vehicleId: bk.vehicleId,
            vehiclePlate: bk.vehiclePlate,
            transactionCode: txNormalized,
            type: "deposit",
            method: "bank_transfer",
            amount: allocatedAmt,
            signedAmount: allocatedAmt,
            status: "confirmed",
            timestamp: confirmedTime,
            confirmedBy: admin.email || admin.uid,
            proofUrl: bk.paymentProofUrl,
            notes: operatorNotes?.trim() || `Xác nhận cọc vé ${bk.ticketCode || bk.id}`,
            immutable: true,
          });
        } else {
          const partialAmt = allocation.allocations[bk.id] || 0;
          if (partialAmt > 0) {
            bk.actualAmountReceived = partialAmt;
          }
          bk.statusHistory = appendStatusHistory(bk.statusHistory, {
            status: bk.status,
            at: nowIso,
            by: admin.email || admin.uid,
            note: `Chuyển khoản gộp chỉ đủ cọc 1 chiều (${amount.toLocaleString("vi-VN")}đ) — chiều này chưa đủ cọc nên giữ nguyên trạng thái chưa xác nhận.`,
          });
        }
      }

      store.usedTransactionCodes[txNormalized] = [...allocation.confirmedIds];
      appendAuditLog(store, {
        actor: admin.email || admin.uid,
        action: "Xác nhận cọc chuyển khoản",
        target: `${targets.filter((b) => allocation.confirmedIds.includes(b.id)).map((b) => b.ticketCode || b.id).join(", ")} (${txNormalized})`,
        status: "success",
        detail: `Thực nhận ${amount.toLocaleString("vi-VN")}đ`,
      });
      return { allocation, bookings: targets };
    });

    for (const bk of result.bookings) {
      void mirrorBookingToFirestore(bk);
    }

    try{await sendMemberBookingPush(result.bookings.filter(b=>result.allocation.confirmedIds.includes(b.id)),"Vé đã được xác nhận","Nhà xe đã xác nhận tiền cọc. Mở tài khoản để kiểm tra vé.");}catch{}
    try{if(result.allocation.confirmedIds.length)await sendAdminWebPush({title:"Đã xác nhận cọc",message:"Đã xác nhận "+result.allocation.confirmedIds.length+" vé. Mở Quản lý để đối soát.",url:"/admin"});}catch{}
    return res.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({
      error: err?.message || "Lỗi xác nhận thanh toán.",
    });
  }
});

// Archiving is a reversible administrative list action, never a financial deletion.
bookingRouter.post("/admin/bookings/archive", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req,res);
  if(!admin)return;
  const ids:unknown=req.body?.bookingIds;
  const action:unknown=req.body?.action;
  if(!Array.isArray(ids)||ids.length<1||ids.length>200||ids.some(id=>typeof id!=="string"||!id.trim()||id.length>200)||!["archive","restore"].includes(String(action)))return res.status(400).json({error:"Chọn từ 1 đến 200 vé và thao tác hợp lệ."});
  const unique=[...new Set<string>(ids)];
  try{
    const rows=await withStoreLock(store=>{
      const tickets=unique.map(id=>{
        const b=Object.prototype.hasOwnProperty.call(store.bookings,id)?store.bookings[id]:undefined;
        if(!b)throw Object.assign(new Error("Không tìm thấy vé trên máy chủ. Đồng bộ vé cũ trước khi thao tác."),{statusCode:404});
        const status=normalizeBookingStatus(b.status,b.paymentReported);const unpaid=["awaiting_payment","payment_invalid"].includes(status)&&!b.paymentReported&&Number(b.depositAmount||0)===0&&Number(b.actualAmountReceived||0)===0;if(!["completed","no_show","cancelled"].includes(status)&&!(action==="archive"&&unpaid))throw Object.assign(new Error("Vé đang có giao dịch hoặc cần đối soát. Hãy xử lý thanh toán trước."),{statusCode:409});
        return b;
      });
      const now=new Date().toISOString();
      let count=0;
      for(const b of tickets){
        if(action==="archive"&&!b.adminArchivedAt){if(["awaiting_payment","payment_invalid"].includes(normalizeBookingStatus(b.status,b.paymentReported))){b.status="cancelled";b.statusHistory=appendStatusHistory(b.statusHistory,{status:"cancelled",at:now,by:admin.email||admin.uid,note:"Hủy đơn chưa thanh toán khi chuyển vào thùng rác"});}b.adminArchivedAt=now;count++;}
        if(action==="restore"&&b.adminArchivedAt){b.adminArchivedAt=null;count++;}
      }
      if(count)appendAuditLog(store,{actor:admin.email||admin.uid,action:action==="archive"?"Chuyển vé đã kết thúc vào thùng rác":"Khôi phục vé đã kết thúc",target:tickets.map(b=>b.ticketCode||b.id).join(", ").slice(0,4000),status:"success",detail:"Thay đổi danh sách quản trị: "+count+" vé. Giữ nguyên dữ liệu tài chính."});
      return tickets;
    });
    // The canonical store is authoritative. Mirror the flag without deleting bookings.
    await Promise.allSettled(rows.map(b=>mirrorBookingToFirestore(b)));
    return res.json({success:true,bookings:rows});
  }catch(err:any){return res.status(Number(err?.statusCode)||500).json({error:err?.message||"Không thể cập nhật thùng rác."});}
});

// Correct historical descriptive information without rewriting financial or identity keys.
bookingRouter.post("/admin/bookings/edit-history",async(req:Request,res:Response)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const id=req.body?.bookingId,patch=req.body?.patch,expected=req.body?.expected;
 const fields=["passengerName","pickupPoint","dropoffPoint","operatorNotes"] as const;
 const limits={passengerName:120,pickupPoint:500,dropoffPoint:500,operatorNotes:2000};
 if(typeof id!=="string"||!id.trim()||id.length>200||!patch||typeof patch!=="object"||Array.isArray(patch)||!expected||typeof expected!=="object"||Array.isArray(expected)||!Object.keys(patch).length||Object.keys(patch).some(k=>!fields.includes(k as typeof fields[number])))return res.status(400).json({error:"Thông tin chỉnh sửa không hợp lệ."});
 for(const k of fields){if(Object.hasOwn(patch,k)&&(typeof patch[k]!=="string"||patch[k].trim().length>limits[k]||(k==="passengerName"&&!patch[k].trim())||typeof expected[k]!=="string"))return res.status(400).json({error:"Kiểm tra lại tên, địa chỉ hoặc ghi chú."});}
 try{
  const booking=await withStoreLock(store=>{
   const b=Object.hasOwn(store.bookings,id)?store.bookings[id]:undefined;
   if(!b)throw Object.assign(new Error("Không tìm thấy vé trên máy chủ."),{statusCode:404});
   if(!["completed","no_show","cancelled"].includes(normalizeBookingStatus(b.status,b.paymentReported)))throw Object.assign(new Error("Chỉ sửa thông tin lịch sử của vé đã kết thúc."),{statusCode:409});
   if(b.adminArchivedAt)throw Object.assign(new Error("Khôi phục vé khỏi thùng rác trước khi sửa."),{statusCode:409});
   const changed:string[]=[];
   for(const k of fields){if(!Object.hasOwn(patch,k))continue;if((b[k]||"")!==expected[k])throw Object.assign(new Error("Vé đã được chỉnh sửa ở thiết bị khác. Mở lại để lấy dữ liệu mới."),{statusCode:409});const next=patch[k].trim();if((b[k]||"")!==next){b[k]=next;changed.push(k);}}
   if(changed.length){
    const now=new Date().toISOString();
    b.statusHistory=appendStatusHistory(b.statusHistory,{status:b.status,at:now,by:admin.email||admin.uid,note:"Chỉnh sửa thông tin vé cũ: "+changed.join(", ")});
    appendAuditLog(store,{actor:admin.email||admin.uid,action:"Chỉnh sửa thông tin vé cũ",target:b.ticketCode||b.id,status:"success",detail:"Các trường: "+changed.join(", ")+"; không thay đổi tiền hoặc trạng thái."});
   }
   return b;
  });
  await mirrorBookingToFirestore(booking);return res.json({success:true,booking});
 }catch(err:any){return res.status(Number(err?.statusCode)||500).json({error:err?.message||"Không lưu được vé cũ."});}
});

bookingRouter.post("/admin/bookings/set-status", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const { bookingId, status, note } = req.body as {
      bookingId?: string;
      status?: Booking["status"];
      note?: string;
    };
    if (!bookingId || !status) {
      return res.status(400).json({ error: "Thiếu mã vé hoặc trạng thái cần cập nhật." });
    }
    const allowed: Booking["status"][] = ["completed", "no_show", "payment_invalid", "confirmed"];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: "Trạng thái không hợp lệ cho thao tác này." });
    }

    const updated = await withStoreLock((store) => {
      const bk = store.bookings[bookingId];
      if (!bk) throw Object.assign(new Error("Không tìm thấy vé."), { statusCode: 404 });
      if(bk.type==="private_charter"&&!bk.ticketCode)throw Object.assign(Error("Đây là yêu cầu báo giá chưa phát hành vé. Xử lý tại Báo giá Bao xe riêng."),{statusCode:409});
      const nowIso = new Date().toISOString();
      const prev = bk.status;
      bk.status = status;
      if(!["completed","no_show","cancelled"].includes(normalizeBookingStatus(status,bk.paymentReported)))bk.adminArchivedAt=null;
      if (note?.trim()) {
        bk.operatorNotes = note.trim();
      }
      bk.statusHistory = appendStatusHistory(bk.statusHistory, {
        status,
        at: nowIso,
        by: admin.email || admin.uid,
        note: note?.trim() || `Chuyển trạng thái từ ${prev} sang ${status}`,
      });
      return bk;
    });

    void mirrorBookingToFirestore(updated);
    return res.json({ success: true, booking: updated });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Lỗi cập nhật trạng thái." });
  }
});

bookingRouter.post("/admin/bookings/process-cancel", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const { bookingId, action = "auto", newTravelDate, newDepartureTime, note } = req.body as {
      bookingId?: string;
      action?: "cancel_archive" | "auto" | "refund" | "reschedule_free" | "reserve_6_months" | "forfeit";
      newTravelDate?: string;
      newDepartureTime?: string;
      note?: string;
    };
    if (!bookingId) return res.status(400).json({ error: "Thiếu mã vé." });

    const updated = await withStoreLock((store) => {
      const bk = store.bookings[bookingId];
      if (!bk) throw Object.assign(new Error("Không tìm thấy vé."), { statusCode: 404 });

      if(bk.type==="private_charter"&&!bk.ticketCode)throw Object.assign(Error("Yêu cầu chưa phát hành vé. Hủy tại Báo giá Bao xe riêng."),{statusCode:409});
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      if(action==="cancel_archive"){
        const status=normalizeBookingStatus(bk.status,bk.paymentReported);
        if(bk.adminArchivedAt&&status==="cancelled")return bk;
        if(["completed","no_show","cancelled"].includes(status))throw Object.assign(Error("Vé đã kết thúc; dùng chức năng chuyển vào thùng rác."),{statusCode:409});
        bk.status="cancelled";bk.adminArchivedAt=nowIso;
        bk.statusHistory=appendStatusHistory(bk.statusHistory,{status:"cancelled",at:nowIso,by:admin.email||admin.uid,note:"Hủy và chuyển vào thùng rác; chưa xử lý tiền cọc."});
        appendAuditLog(store,{actor:admin.email||admin.uid,action:"Hủy và chuyển vé vào thùng rác",target:bk.ticketCode||bk.id,status:"warning",detail:"Giữ nguyên sổ quỹ; tiền cọc cần đối soát riêng."});
        return bk;
      }
      const depositPaid = Number(bk.depositAmount || bk.actualAmountReceived || 0);
      const policy = evaluateCancelPolicy({
        travelDate: bk.travelDate,
        depositPaid,
        confirmedAt: bk.confirmedAt || bk.bookingDate,
        actionDate: nowMs,
      });

      if (action === "reschedule_free") {
        if (!policy.canFreeRescheduleOnce) {
          throw Object.assign(
            new Error("Vé hủy/đổi dưới 5 ngày dương lịch không đủ điều kiện đổi miễn phí."),
            { statusCode: 400 }
          );
        }
        if ((bk.rescheduleCount || 0) >= 1) {
          throw Object.assign(new Error("Vé này đã sử dụng hết 01 lần đổi ngày/giờ miễn phí."), {
            statusCode: 400,
          });
        }
        if (!newTravelDate || !newDepartureTime) {
          throw Object.assign(new Error("Vui lòng chọn ngày và giờ chuyến mới."), { statusCode: 400 });
        }
        const targetKey = buildTripKey(newTravelDate, bk.routeSelection || "Hà Nội ➔ Mộc Châu", newDepartureTime);
        const metrics = computeTripSeatMetrics(store, targetKey, nowMs);
        const needed = bk.seatCount || bk.seatNumbers?.length || 1;
        if (metrics.remainingSeats < needed) {
          throw Object.assign(
            new Error(`Chuyến ${newDepartureTime} ngày ${newTravelDate} chỉ còn ${metrics.remainingSeats} chỗ.`),
            { statusCode: 409 }
          );
        }

        const before = { travelDate: bk.travelDate, departureTime: bk.departureTime };
        bk.travelDate = newTravelDate;
        bk.departureTime = newDepartureTime;
        bk.rescheduleCount = (bk.rescheduleCount || 0) + 1;
        bk.changeAuditLog = [
          ...(bk.changeAuditLog || []),
          {
            at: nowIso,
            by: admin.email || admin.uid,
            action: "reschedule_free",
            before,
            after: { travelDate: newTravelDate, departureTime: newDepartureTime },
          },
        ];
        bk.statusHistory = appendStatusHistory(bk.statusHistory, {
          status: bk.status,
          at: nowIso,
          by: admin.email || admin.uid,
          note: `Đổi ngày/giờ miễn phí 1 lần sang ${newDepartureTime} ngày ${newTravelDate}`,
        });
        return bk;
      }

      const resolvedTier =
        action === "refund"
          ? "refund_or_free_change"
          : action === "reserve_6_months"
            ? "reserve_6_months"
            : action === "forfeit"
              ? "forfeit"
              : policy.tier;

      bk.status = "cancelled";
      if (resolvedTier === "reserve_6_months" && depositPaid > 0) {
        const creditId = `cr_${nowMs}_${randomBytes(3).toString("hex")}`;
        const expiresAt = policy.reservedCreditExpiresAt || evaluateCancelPolicy({
          travelDate: bk.travelDate,
          depositPaid,
          confirmedAt: bk.confirmedAt || nowIso,
          actionDate: nowMs,
        }).reservedCreditExpiresAt!;

        bk.reservedCreditAmount = depositPaid;
        bk.reservedCreditExpiresAt = expiresAt;
        store.reservedCredits[creditId] = {
          id: creditId,
          sourceBookingId: bk.id,
          sourceTicketCode: bk.ticketCode || bk.id,
          passengerPhone: normalizePhoneKey(bk.passengerPhone),
          userId: bk.userId,
          amount: depositPaid,
          remainingAmount: depositPaid,
          confirmedAt: bk.confirmedAt || nowIso,
          expiresAt,
          status: "active",
          createdAt: nowIso,
        };
      } else if (resolvedTier === "refund_or_free_change" && depositPaid > 0) {
        // Record refund ledger entry automatically on explicit refund cancellation
        const alreadyRefunded = store.transactions.some(
          (t) => t.bookingId === bk.id && t.type === "refund" && t.status === "confirmed"
        );
        if (!alreadyRefunded) {
          store.transactions.unshift({
            id: `tx_${nowMs}_${randomBytes(3).toString("hex")}`,
            bookingId: bk.id,
            ticketCode: bk.ticketCode || bk.id,
            tripKey: buildTripKey(bk.travelDate || "", bk.routeSelection || "Hà Nội ➔ Mộc Châu", bk.departureTime || "07:00"),
            travelDate: bk.travelDate || "",
            departureTime: bk.departureTime || "07:00",
            routeSelection: normalizeRouteLabel(bk.routeSelection),
            vehicleId: bk.vehicleId,
            vehiclePlate: bk.vehiclePlate,
            transactionCode: `REFUND_${bk.ticketCode || bk.id}_${nowMs}`,
            type: "refund",
            method: "bank_transfer",
            amount: depositPaid,
            signedAmount: -depositPaid,
            status: "confirmed",
            timestamp: nowIso,
            confirmedBy: admin.email || admin.uid,
            notes: note?.trim() || "Hoàn cọc do hủy >= 5 ngày dương lịch",
            immutable: true,
          });
        }
      } else if (resolvedTier === "forfeit" && depositPaid > 0) {
        const alreadyForfeited = store.transactions.some(
          (t) => t.bookingId === bk.id && t.type === "forfeit" && t.status === "confirmed"
        );
        if (!alreadyForfeited) {
          store.transactions.unshift({
            id: `tx_${nowMs}_${randomBytes(3).toString("hex")}`,
            bookingId: bk.id,
            ticketCode: bk.ticketCode || bk.id,
            tripKey: buildTripKey(bk.travelDate || "", bk.routeSelection || "Hà Nội ➔ Mộc Châu", bk.departureTime || "07:00"),
            travelDate: bk.travelDate || "",
            departureTime: bk.departureTime || "07:00",
            routeSelection: normalizeRouteLabel(bk.routeSelection),
            vehicleId: bk.vehicleId,
            vehiclePlate: bk.vehiclePlate,
            transactionCode: `FORFEIT_${bk.ticketCode || bk.id}_${nowMs}`,
            type: "forfeit",
            method: "bank_transfer",
            amount: depositPaid,
            signedAmount: 0, // Cash was already counted when deposit was received; avoid double-counting
            status: "confirmed",
            timestamp: nowIso,
            confirmedBy: admin.email || admin.uid,
            notes: note?.trim() || "Mất cọc theo chính sách hủy < 3 ngày",
            immutable: true,
          });
        }
      }

      bk.statusHistory = appendStatusHistory(bk.statusHistory, {
        status: "cancelled",
        at: nowIso,
        by: admin.email || admin.uid,
        note:
          note?.trim() ||
          `${policy.title}${resolvedTier === "reserve_6_months" ? ` — Bảo lưu ${depositPaid.toLocaleString("vi-VN")}đ đến ${bk.reservedCreditExpiresAt?.slice(0, 10)}` : ""}`,
      });
      appendAuditLog(store, {
        actor: admin.email || admin.uid,
        action: `Xử lý hủy vé (${resolvedTier})`,
        target: bk.ticketCode || bk.id,
        status: "warning",
      });

      return bk;
    });

    await sendMemberBookingPush([updated],action==="reschedule_free"?"Đã thay đổi ngày giờ chạy":"Cập nhật hủy hoặc đổi vé","Mở tài khoản để xem tình trạng vé mới nhất.");
    await sendAdminWebPush({title:"Đã cập nhật hủy/đổi vé",message:"Mở Quản lý để kiểm tra thay đổi hành trình.",url:"/admin",tag:"cancel-"+updated.id});
    void mirrorBookingToFirestore(updated);
    return res.json({ success: true, booking: updated });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Lỗi xử lý hủy/đổi vé." });
  }
});

bookingRouter.post("/admin/bookings/approve-passenger-change", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const { bookingId, decision, rejectionReason } = req.body as {
      bookingId?: string;
      decision?: "approve" | "reject";
      rejectionReason?: string;
    };
    if (!bookingId || (decision !== "approve" && decision !== "reject")) {
      return res.status(400).json({ error: "Yêu cầu không hợp lệ." });
    }

    const updated = await withStoreLock((store) => {
      const bk = store.bookings[bookingId];
      if (!bk || !bk.passengerChangeRequest || bk.passengerChangeRequest.status !== "pending") {
        throw Object.assign(new Error("Không có yêu cầu đổi thông tin hành khách đang chờ duyệt."), {
          statusCode: 404,
        });
      }
      const nowIso = new Date().toISOString();
      const reqInfo = bk.passengerChangeRequest;

      if (decision === "approve") {
        const before = { passengerName: bk.passengerName, passengerPhone: bk.passengerPhone };
        bk.passengerName = reqInfo.requestedName;
        bk.passengerPhone = normalizePhoneKey(reqInfo.requestedPhone);
        bk.passengerChangeRequest = {
          ...reqInfo,
          status: "approved",
          reviewedAt: nowIso,
          reviewedBy: admin.email || admin.uid,
        };
        bk.changeAuditLog = [
          ...(bk.changeAuditLog || []),
          {
            at: nowIso,
            by: admin.email || admin.uid,
            action: "approve_passenger_change",
            before,
            after: { passengerName: bk.passengerName, passengerPhone: bk.passengerPhone },
          },
        ];
        bk.statusHistory = appendStatusHistory(bk.statusHistory, {
          status: bk.status,
          at: nowIso,
          by: admin.email || admin.uid,
          note: `Duyệt đổi thông tin người đi: ${bk.passengerName} (${bk.passengerPhone}) — giữ nguyên mã vé ${bk.ticketCode}`,
        });
      } else {
        bk.passengerChangeRequest = {
          ...reqInfo,
          status: "rejected",
          reviewedAt: nowIso,
          reviewedBy: admin.email || admin.uid,
          rejectionReason: rejectionReason?.trim() || "Không đủ điều kiện đổi",
        };
      }
      return bk;
    });

    await sendMemberBookingPush([updated],"Yêu cầu đổi thông tin đã được xử lý","Mở vé để kiểm tra kết quả duyệt.");
    void mirrorBookingToFirestore(updated);
    return res.json({ success: true, booking: updated });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Lỗi duyệt đổi hành khách." });
  }
});

bookingRouter.post("/admin/bookings/set-surcharge", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const { bookingId, pickupSurcharge, dropoffSurcharge, note } = req.body as {
      bookingId?: string;
      pickupSurcharge?: number;
      dropoffSurcharge?: number;
      note?: string;
    };
    if (!bookingId) return res.status(400).json({ error: "Thiếu mã vé." });

    const updated = await withStoreLock((store) => {
      const bk = store.bookings[bookingId];
      if (!bk) throw Object.assign(new Error("Không tìm thấy vé."), { statusCode: 404 });
      const nowIso = new Date().toISOString();
      const newPickup = Math.max(0, Math.round(Number(pickupSurcharge ?? bk.pickupSurcharge ?? 0)));
      const newDropoff = Math.max(0, Math.round(Number(dropoffSurcharge ?? bk.dropoffSurcharge ?? 0)));
      const baseFare =
        typeof bk.baseFareAmount === "number"
          ? bk.baseFareAmount
          : Math.max(0, bk.totalPrice - (bk.pickupSurcharge || 0) - (bk.dropoffSurcharge || 0));
      const discount = Number(bk.discountAmount || 0);

      bk.pickupSurcharge = newPickup;
      bk.dropoffSurcharge = newDropoff;
      bk.needsManualSurchargeCheck = false;
      bk.totalPrice = Math.max(0, baseFare - discount + newPickup + newDropoff);
      bk.requiredDepositAmount = Math.round(bk.totalPrice * 0.5);
      bk.surchargeBreakdown = {
        ...(bk.surchargeBreakdown || {}),
        manualOverrideBy: admin.email || admin.uid,
        manualOverrideAt: nowIso,
      };
      bk.statusHistory = appendStatusHistory(bk.statusHistory, {
        status: bk.status,
        at: nowIso,
        by: admin.email || admin.uid,
        note: `Admin xác minh phụ phí: Đón ${newPickup.toLocaleString("vi-VN")}đ + Trả ${newDropoff.toLocaleString("vi-VN")}đ${note ? ` (${note})` : ""}`,
      });
      return bk;
    });

    void mirrorBookingToFirestore(updated);
    return res.json({ success: true, booking: updated });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Lỗi cập nhật phụ phí." });
  }
});

bookingRouter.post("/admin/trips/config", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const {
      travelDate,
      departureTime,
      routeSelection,
      capacity,
      vehicleId,
      driverId,
      driverPublished,
      tripStatus,
    } = req.body as Partial<TripOperationConfig>;

    if (!travelDate || !departureTime || !routeSelection) {
      return res.status(400).json({ error: "Thiếu thông tin chuyến (ngày, giờ, chiều chạy)." });
    }

    const result = await withStoreLock((store) => {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const routeNorm = normalizeRouteLabel(routeSelection);
      const tripKey = buildTripKey(travelDate, routeNorm, departureTime);
      const currentMetrics = computeTripSeatMetrics(store, tripKey, nowMs);
      const previous = store.tripOps[tripKey];

      // Quick visibility action must not overwrite assignments or change capacity/status.
      if (typeof driverPublished === "boolean" && capacity === undefined && vehicleId === undefined && driverId === undefined && tripStatus === undefined) {
        const assigned = currentMetrics.bookings.find(b => b.driverId || b.driverName || b.vehicleId || b.vehiclePlate);
        if (driverPublished && !(previous?.driverName || previous?.vehiclePlate || assigned?.driverName || assigned?.vehiclePlate)) {
          throw Object.assign(new Error("Vui lòng phân công xe/tài xế và lưu điều phối trước khi công bố."), {statusCode:400});
        }
        const nextOp: TripOperationConfig = {
          ...(previous || {
            tripKey,travelDate,departureTime,routeSelection:routeNorm,capacity:currentMetrics.capacity,
            vehicleId:assigned?.vehicleId,vehiclePlate:assigned?.vehiclePlate,driverId:assigned?.driverId,
            driverName:assigned?.driverName,driverPhone:assigned?.driverPhone,tripStatus:currentMetrics.tripStatus
          }),
          driverPublished,updatedAt:nowIso,
        };
        store.tripOps[tripKey] = nextOp;
        const updatedBookings = currentMetrics.bookings.map(bk => {
          bk.driverPublished = driverPublished;
          return bk;
        });
        return {tripOp:nextOp,updatedBookings,notifyPublished:driverPublished&&!previous?.driverPublished,notifyAdmin:driverPublished!==Boolean(previous?.driverPublished)};
      }

      const vehicle = vehicleId ? store.vehicles[vehicleId] : undefined;
      const driver = driverId ? store.drivers[driverId] : undefined;
      if (vehicleId && !vehicle) throw Object.assign(new Error("Xe không còn trong danh sách máy chủ. Vui lòng đồng bộ lại."), {statusCode:400});
      if (driverId && !driver) throw Object.assign(new Error("Tài xế không còn trong danh sách máy chủ. Vui lòng đồng bộ lại."), {statusCode:400});
      if (tripStatus && !["open","full","departed","cancelled"].includes(tripStatus)) throw Object.assign(new Error("Trạng thái chuyến không hợp lệ."), {statusCode:400});

      const resolvedCapacity =
        typeof capacity === "number" && capacity > 0
          ? Math.floor(capacity)
          : vehicle?.capacity || currentMetrics.capacity;

      if (resolvedCapacity < currentMetrics.confirmedSeats + currentMetrics.heldSeats) {
        throw Object.assign(
          new Error(
            `Không thể giảm sức chứa xuống ${resolvedCapacity} chỗ vì đã có ${currentMetrics.confirmedSeats + currentMetrics.heldSeats} chỗ đang giữ/xác nhận.`
          ),
          { statusCode: 400 }
        );
      }

      const existingOp = store.tripOps[tripKey];
      const nextOp: TripOperationConfig = {
        tripKey,
        travelDate,
        departureTime,
        routeSelection: routeNorm,
        capacity: resolvedCapacity,
        vehicleId: vehicleId !== undefined ? vehicleId : existingOp?.vehicleId,
        vehiclePlate: vehicle ? vehicle.plate : vehicleId === "" ? "" : existingOp?.vehiclePlate,
        driverId: driverId !== undefined ? driverId : existingOp?.driverId,
        driverName: driver ? driver.name : driverId === "" ? "" : existingOp?.driverName,
        driverPhone: driver ? driver.phone : driverId === "" ? "" : existingOp?.driverPhone,
        driverPublished:
          typeof driverPublished === "boolean" ? driverPublished : Boolean(existingOp?.driverPublished),
        tripStatus: tripStatus || existingOp?.tripStatus || "open",
        updatedAt: nowIso,
      };
      store.tripOps[tripKey] = nextOp;

      // Propagate vehicle/driver assignment and publish toggle onto all bookings of this trip
      // WITHOUT modifying passenger manifest, ticketCode, depositAmount, or ticket status!
      const updatedBookings: Booking[] = [];
      for (const bk of Object.values(store.bookings)) {
        if (bk.type !== "limousine") continue;
        const bKey = buildTripKey(
          bk.travelDate || "",
          bk.routeSelection || "Hà Nội ➔ Mộc Châu",
          bk.departureTime || "07:00"
        );
        if (bKey !== tripKey) continue;
        bk.vehicleId = nextOp.vehicleId;
        bk.vehiclePlate = nextOp.vehiclePlate;
        bk.driverId = nextOp.driverId;
        bk.driverName = nextOp.driverName;
        bk.driverPhone = nextOp.driverPhone;
        bk.driverPublished = nextOp.driverPublished;
        updatedBookings.push(bk);
      }

      const changedAssignment=existingOp?.driverId!==nextOp.driverId||existingOp?.vehicleId!==nextOp.vehicleId;
      return {tripOp:nextOp,updatedBookings,notifyPublished:nextOp.driverPublished&&(!existingOp?.driverPublished||changedAssignment),notifyAdmin:changedAssignment||existingOp?.driverPublished!==nextOp.driverPublished||existingOp?.tripStatus!==nextOp.tripStatus};
    });

    for (const bk of result.updatedBookings) {
      void mirrorBookingToFirestore(bk);
    }

    if(result.notifyPublished)await sendMemberBookingPush(result.updatedBookings.filter(b=>b.driverPublished&&!["cancelled","completed","no_show"].includes(normalizeBookingStatus(b.status,b.paymentReported))),"Thông tin xe và tài xế đã được công bố","Mở vé trong tài khoản để xem thông tin xe và tài xế.");
    if(result.notifyAdmin)await sendAdminWebPush({title:"Đã cập nhật điều phối chuyến",message:"Thông tin điều phối đã được lưu. Mở Quản lý để kiểm tra.",url:"/admin",tag:"dispatch-"+result.tripOp.tripKey});
    return res.json({success:true,tripOp:result.tripOp,updatedBookings:result.updatedBookings});
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Lỗi cấu hình chuyến xe." });
  }
});

bookingRouter.post("/admin/vehicles", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const { action, vehicle } = req.body as {
    action?: "save" | "delete" | "toggle_hide";
    vehicle?: Partial<VehicleItem>;
  };
  if (!vehicle?.id && action !== "save") {
    return res.status(400).json({ error: "Thiếu mã phương tiện." });
  }
  const vehicles = await withStoreLock((store) => {
    if (action === "delete" && vehicle?.id) {
      delete store.vehicles[vehicle.id];
    } else if (action === "toggle_hide" && vehicle?.id && store.vehicles[vehicle.id]) {
      store.vehicles[vehicle.id].isHidden = !store.vehicles[vehicle.id].isHidden;
    } else if (vehicle) {
      const id = vehicle.id || `veh_${Date.now()}`;
      store.vehicles[id] = {
        id,
        plate: String(vehicle.plate || "").trim(),
        model: String(vehicle.model || "").trim(),
        capacity: Math.max(1, Math.floor(Number(vehicle.capacity || 9))),
        seatLayout: vehicle.seatLayout,
        status: vehicle.status || "active",
        isHidden: Boolean(vehicle.isHidden),
        note: vehicle.note || "",
      };
    }
    return Object.values(store.vehicles);
  });
  return res.json({ success: true, vehicles });
});

bookingRouter.post("/admin/drivers", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const { action, driver } = req.body as {
    action?: "save" | "delete" | "toggle_hide";
    driver?: Partial<Driver>;
  };
  if (!driver?.id && action !== "save") {
    return res.status(400).json({ error: "Thiếu mã tài xế." });
  }
  const drivers = await withStoreLock((store) => {
    if (action === "delete" && driver?.id) {
      delete store.drivers[driver.id];
    } else if (action === "toggle_hide" && driver?.id && store.drivers[driver.id]) {
      store.drivers[driver.id].isHidden = !store.drivers[driver.id].isHidden;
    } else if (driver) {
      const id = driver.id || `dr_${Date.now()}`;
      store.drivers[id] = {
        id,
        name: String(driver.name || "").trim(),
        phone: String(driver.phone || "").trim(),
        plate: String(driver.plate || "").trim(),
        carType: driver.carType || "",
        note: driver.note || "",
        status: driver.status || "active",
        isHidden: Boolean(driver.isHidden),
        defaultVehicleId: driver.defaultVehicleId,
        experienceYears: driver.experienceYears,
      };
    }
    return Object.values(store.drivers);
  });
  return res.json({ success: true, drivers });
});

// Administrative password resets never expose or persist the plaintext password.
bookingRouter.post("/admin/members/reset-password", async (req:Request,res:Response)=>{
  const admin=await requireAdmin(req,res);if(!admin)return;
  const {uid,newPassword,currentAdminPassword}=req.body||{};
  if(typeof uid!=="string"||!uid||uid.length>128||typeof newPassword!=="string"||newPassword.length<8||newPassword.length>128)return res.status(400).json({error:"Chọn tài khoản và nhập mật khẩu mới từ 8 đến 128 ký tự."});
  if(typeof currentAdminPassword!=="string"||!checkStoredAdminPassword(currentAdminPassword,requestAdminRecord(req)))return res.status(403).json({error:"Mật khẩu quản trị không đúng."});
  try {
    const svc=getFirebaseAdminServices();
    if(!svc)return res.status(503).json({error:"Chưa cấu hình Firebase Admin SDK trên máy chủ. Có thể dùng chức năng gửi email đặt lại mật khẩu."});
    const target=await svc.auth.getUser(uid);
    const email=String(target.email||"").trim().toLowerCase();
    if(target.uid===admin.uid||OWNER_EMAILS.includes(email)||target.customClaims?.admin===true||target.customClaims?.operator===true)return res.status(403).json({error:"Không được đặt lại mật khẩu tài khoản quản trị tại mục hội viên."});
    await svc.auth.updateUser(uid,{password:newPassword});
    let warning="";
    try{await svc.auth.revokeRefreshTokens(uid);}catch{warning="Đã đổi mật khẩu, nhưng chưa xác nhận thu hồi phiên cũ.";}
    try{await withStoreLock(store=>{store.memberAccountStates[uid]={...store.memberAccountStates[uid],passwordResetAt:new Date().toISOString()};appendAuditLog(store,{actor:admin.email||admin.uid,action:"Cấp lại mật khẩu hội viên",target:uid,status:"success"});});}catch{warning=(warning+" Chưa ghi được nhật ký quản trị.").trim();}
    return res.json({success:true,warning});
  }catch(err:any){return res.status(500).json({error:err?.code==="auth/user-not-found"?"Không tìm thấy tài khoản đăng nhập.":"Không thể đặt lại mật khẩu. Kiểm tra cấu hình Firebase Admin."});}
});

// A customer may request or withdraw account deletion. Tickets and financial records
// are never removed by a request or by an account lock.
bookingRouter.post("/members/deletion-request",async(req:Request,res:Response)=>{
  const user=await verifyBearerUser(req);
  if(!user||user.isAdmin||OWNER_EMAILS.includes(user.email))return res.status(403).json({error:"Chỉ hội viên được gửi yêu cầu này."});
  if(typeof req.body?.requested!=="boolean")return res.status(400).json({error:"Thiếu xác nhận yêu cầu."});
  try{
    const state=await withStoreLock(store=>{
      store.memberProfiles[user.uid] ||= {id:user.uid,email:user.email,role:"customer",name:"Thành viên"};
      const next={...store.memberAccountStates[user.uid]};
      if(req.body.requested)next.deletionRequestedAt ||= new Date().toISOString();else delete next.deletionRequestedAt;
      store.memberAccountStates[user.uid]=next;return next;
    });
    if(req.body.requested)await sendAdminWebPush({title:"Hội viên yêu cầu xóa tài khoản",message:"Có yêu cầu mới trong Khách hàng & Hội viên.",url:"/admin"});
    return res.json({success:true,deletionRequestedAt:state.deletionRequestedAt||null});
  }catch(e:any){return res.status(503).json({error:e?.message||"Không lưu được yêu cầu."});}
});
// Delete login identity, not tickets or financial ledger.
bookingRouter.post("/admin/members/delete",async(req:Request,res:Response)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const {uid,currentAdminPassword}=req.body||{};
 if(typeof uid!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||uid===admin.uid)return res.status(400).json({error:"Tài khoản không hợp lệ."});
 if(typeof currentAdminPassword!=="string"||!checkStoredAdminPassword(currentAdminPassword,requestAdminRecord(req)))return res.status(403).json({error:"Mật khẩu quản trị không đúng."});
 try{
  const svc=getFirebaseAdminServices();if(!svc)return res.status(503).json({error:"Cần cấu hình Firebase Admin SDK."});
  const ref=svc.db.collection("users").doc(uid),profile=(await ref.get()).data();
  const target=await svc.auth.getUser(uid).catch((e:any)=>{if(e?.code==="auth/user-not-found")return null;throw e;});
  const store=requestBookingSnapshots.get(req)||loadStoreFromDisk(),p=store.memberProfiles[uid];
  if([profile?.role,p?.role].some(r=>r==="admin"||r==="operator")||[target?.email,profile?.email,p?.email].some(e=>OWNER_EMAILS.includes(String(e||"").trim().toLowerCase()))||target?.customClaims?.admin===true||target?.customClaims?.operator===true)return res.status(403).json({error:"Không được xóa tài khoản quản trị."});
  if(target){await svc.auth.updateUser(uid,{disabled:true});await svc.auth.revokeRefreshTokens(uid);await svc.auth.deleteUser(uid);}
  const aliases=await svc.db.collection("phone_login_aliases").where("uid","==",uid).get();
  for(const alias of aliases.docs)await svc.db.runTransaction(async tx=>{const current=await tx.get(alias.ref);if(current.data()?.uid===uid)tx.delete(alias.ref);});
  await ref.delete();
  await withStoreLock(s=>{delete s.memberProfiles[uid];delete s.verifiedMemberPhones[uid];delete s.memberAccountStates[uid];s.durablePush.subscriptions=s.durablePush.subscriptions.filter(x=>x.owner!=="member:"+uid);appendAuditLog(s,{actor:admin.email||admin.uid,action:"Xóa tài khoản hội viên",target:uid,status:"success",detail:"Giữ nguyên lịch sử vé và sổ giao dịch."});});
  return res.json({success:true});
 }catch(e:any){return res.status(500).json({error:"Chưa hoàn tất xóa tài khoản. Kiểm tra quyền máy chủ và thử lại."});}
});

bookingRouter.post("/admin/members/account-status",async(req:Request,res:Response)=>{
  const admin=await requireAdmin(req,res);if(!admin)return;
  const {uid,locked,currentAdminPassword}=req.body||{};
  if(typeof uid!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||typeof locked!=="boolean")return res.status(400).json({error:"Tài khoản hoặc thao tác không hợp lệ."});
  if(!checkStoredAdminPassword(currentAdminPassword,requestAdminRecord(req)))return res.status(403).json({error:"Mật khẩu quản trị không đúng."});
  try{
    const svc=getFirebaseAdminServices();
    if(!svc)return res.status(503).json({error:"Cần cấu hình Firebase Admin SDK để khóa hoặc mở khóa tài khoản đăng nhập."});
    const target=await svc.auth.getUser(uid);
    if(target.uid===admin.uid||OWNER_EMAILS.includes(String(target.email||"").toLowerCase())||target.customClaims?.admin===true||target.customClaims?.operator===true)return res.status(403).json({error:"Không thao tác tài khoản quản trị tại mục hội viên."});
    await svc.auth.updateUser(uid,{disabled:locked});
    let warning="";
    if(locked)try{await svc.auth.revokeRefreshTokens(uid);}catch{warning="Chưa xác nhận thu hồi toàn bộ phiên cũ.";}
    try{await withStoreLock(store=>{
      store.memberAccountStates[uid]={...store.memberAccountStates[uid],locked};
      if(locked)store.durablePush.subscriptions=store.durablePush.subscriptions.filter(s=>s.owner!=="member:"+uid);
      appendAuditLog(store,{actor:admin.email||admin.uid,action:locked?"Khóa tài khoản hội viên":"Mở khóa tài khoản hội viên",target:uid,status:"success"});
    });}catch{warning=(warning+" Chưa đồng bộ nhật ký quản trị; kiểm tra trạng thái Firebase.").trim();}
    return res.json({success:true,locked,warning});
  }catch(e:any){return res.status(500).json({error:e?.code==="auth/user-not-found"?"Không tìm thấy tài khoản.":"Không thực hiện được. Kiểm tra quyền Firebase Admin."});}
});

// Manual phone ownership check: only attach previously unowned tickets after an explicit operator review.
bookingRouter.post("/admin/members/verify-phone",async(req:Request,res:Response)=>{
  const admin=await requireAdmin(req,res);if(!admin)return;
  const {uid,phone,reviewed}=req.body||{};
  const key=normalizePhoneKey(typeof phone==="string"?phone:"");
  if(typeof uid!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(uid)||!isValidVnPhone(key)||reviewed!==true)return res.status(400).json({error:"Chọn hội viên, kiểm tra SĐT và xác nhận đã liên hệ khách."});
  try{
    const count=await withStoreLock(store=>{
      const profile=store.memberProfiles[uid];
      if(!Object.hasOwn(store.memberProfiles,uid)||!profile||profile.role==="operator"||normalizePhoneKey(profile.phone)!==key)throw Object.assign(new Error("Hội viên cần lưu đúng số điện thoại trong hồ sơ trước."),{statusCode:409});
      if(Object.entries(store.memberProfiles).some(([id,p])=>id!==uid&&normalizePhoneKey(p.phone)===key))throw Object.assign(new Error("SĐT đang trùng với tài khoản khác. Cần xử lý thủ công trước khi liên kết."),{statusCode:409});
      const matches=Object.values(store.bookings).filter(b=>normalizePhoneKey(b.passengerPhone)===key);
      if(matches.some(b=>b.userId&&b.userId!==uid))throw Object.assign(new Error("Có vé đã gắn với tài khoản khác. Không tự động chuyển quyền sở hữu."),{statusCode:409});
      let linked=0;
      for(const b of matches){if(!b.userId){b.userId=uid;linked++;}}
      for(const o of Object.values(store.serviceRequests||{})){if(o.customerPhone===key&&!o.customerUid)o.customerUid=uid;}
      store.verifiedMemberPhones ||= {};
      store.verifiedMemberPhones[uid]={phone:key,verifiedAt:new Date().toISOString(),verifiedBy:admin.email||admin.uid};
      appendAuditLog(store,{actor:admin.email||admin.uid,action:"Xác minh SĐT thủ công và liên kết "+linked+" vé",target:uid,status:"success"});
      return linked;
    });
    return res.json({success:true,linked:count});
  }catch(err:any){return res.status(Number(err?.statusCode)||500).json({error:err?.message||"Không liên kết được vé."});}
});

bookingRouter.post("/admin/customer-notes", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const { phoneKey, note, conflictResolved, resolvedPrimaryName } = req.body as CustomerProfileNoteRecord;
  const normalized = normalizePhoneKey(phoneKey);
  if (!normalized) return res.status(400).json({ error: "Số điện thoại không hợp lệ." });

  const customerNotes = await withStoreLock((store) => {
    const prev = store.customerNotes[normalized] || { phoneKey: normalized, note: "" };
    store.customerNotes[normalized] = {
      phoneKey: normalized,
      note: typeof note === "string" ? note : prev.note,
      conflictResolved:
        typeof conflictResolved === "boolean" ? conflictResolved : prev.conflictResolved,
      resolvedPrimaryName:
        typeof resolvedPrimaryName === "string" ? resolvedPrimaryName : prev.resolvedPrimaryName,
      updatedAt: new Date().toISOString(),
    };
    return store.customerNotes;
  });

  return res.json({ success: true, customerNotes });
});

bookingRouter.post("/admin/moc-chau-zones", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const { mocChauZones, staticQrUrl } = req.body as {
    mocChauZones?: MocChauZoneConfig;
    staticQrUrl?: string;
  };
  const config = await withStoreLock((store) => {
    if (mocChauZones) {
      store.limousineConfig.mocChauZones = mocChauZones;
    }
    if (typeof staticQrUrl === "string" && staticQrUrl.trim()) {
      store.limousineConfig.staticQrUrl = staticQrUrl.trim();
    }
    return store.limousineConfig;
  });
  return res.json({ success: true, limousineConfig: config });
});

// =========================================================================
// 3. FINANCIAL LEDGER, RECONCILIATION & DEBT MANAGEMENT ENDPOINTS
// =========================================================================

bookingRouter.get("/admin/analytics/business",async(req:Request,res:Response)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const days=Number(req.query.days);if(![7,30,90].includes(days))return res.status(400).json({error:"Khoảng thời gian không hợp lệ."});
 const store=loadStoreFromDisk();res.set("Cache-Control","private, no-store");
 return res.json(businessAnalytics(Object.values(store.bookings),store.transactions,days));
});
bookingRouter.get("/admin/marketing/campaigns",async(req:Request,res:Response)=>{
 const admin=await requireAdmin(req,res);if(!admin)return;
 const days=Number(req.query.days);if(![7,30,90].includes(days))return res.status(400).json({error:"Khoảng thời gian không hợp lệ."});
 const store=loadStoreFromDisk();
 res.set("Cache-Control","private, no-store");
 const report=campaignSummary(Object.values(store.bookings),store.transactions,days);
 return res.json({...report,sources:sourceTotals(report.groups)});
});
bookingRouter.get("/admin/finance/report", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const store = loadStoreFromDisk();
  const period = (String(req.query.period || "all") as ReportPeriodFilter) || "all";
  const referenceDate = req.query.referenceDate ? String(req.query.referenceDate) : undefined;
  const routeSelection = req.query.routeSelection ? String(req.query.routeSelection) : "all";
  const vehicleId = req.query.vehicleId ? String(req.query.vehicleId) : "all";
  const status = req.query.status ? String(req.query.status) : "all";
  const granularity = req.query.granularity === "month" ? "month" : "day";

  const filters: FinanceFilterOptions = {
    period,
    referenceDate,
    routeSelection,
    vehicleId,
    status,
  };

  const bookings = Object.values(store.bookings);
  const reservedCredits = Object.values(store.reservedCredits);
  const overview = computeFinancialOverview({
    bookings,
    transactions: store.transactions,
    reservedCredits,
    debts: store.debts,
    filters,
  });
  const tripRows = buildTripReconciliationRows({
    bookings,
    transactions: store.transactions,
    tripOps: store.tripOps,
    filters,
  });
  const series = buildRevenueSeries({
    bookings,
    transactions: store.transactions,
    granularity,
    filters,
  });
  const debtSummary = summarizeDebts(store.debts);

  return res.json({
    overview,
    tripRows,
    series,
    transactions: store.transactions,
    debts: store.debts,
    debtSummary,
  });
});

bookingRouter.post("/admin/finance/record-payment", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const {
      bookingId,
      amount,
      method = "cash",
      type = "remaining_on_boarding",
      transactionCode,
      timestamp,
      proofUrl,
      notes,
    } = req.body as {
      bookingId?: string;
      amount?: number;
      method?: FinancialTransactionMethod;
      type?: "remaining_on_boarding" | "extra_surcharge";
      transactionCode?: string;
      timestamp?: string;
      proofUrl?: string;
      notes?: string;
    };

    const amt = Math.round(Number(amount || 0));
    if (!bookingId) return res.status(400).json({ error: "Thiếu mã vé." });
    if (!Number.isFinite(amt) || amt <= 0) {
      return res.status(400).json({ error: "Số tiền thu phải lớn hơn 0." });
    }
    if (method !== "cash" && method !== "bank_transfer") {
      return res.status(400).json({ error: "Hình thức thanh toán chỉ hỗ trợ chuyển khoản hoặc tiền mặt." });
    }
    if (method === "bank_transfer" && !transactionCode?.trim()) {
      return res.status(400).json({ error: "Thanh toán chuyển khoản bắt buộc nhập mã giao dịch ngân hàng." });
    }

    const result = await withStoreLock((store) => {
      const bk = store.bookings[bookingId];
      if (!bk) throw Object.assign(new Error("Không tìm thấy vé."), { statusCode: 404 });
      const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
      if (canonical === "cancelled" || canonical === "no_show") {
        throw Object.assign(
          new Error("Không thể thu tiền lên xe cho vé đã hủy hoặc không đến."),
          { statusCode: 400 }
        );
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const txCodeNorm = transactionCode?.trim()
        ? transactionCode.trim().toUpperCase()
        : `CASH_${bk.ticketCode || bk.id}_${nowMs}`;

      if (
        store.usedTransactionCodes[txCodeNorm] ||
        store.transactions.some((t) => t.transactionCode.toUpperCase() === txCodeNorm)
      ) {
        throw Object.assign(
          new Error(`Mã giao dịch ${txCodeNorm} đã tồn tại trong sổ quỹ (chống ghi nhận trùng).`),
          { statusCode: 409 }
        );
      }

      const breakdown = computeBookingLedgerBreakdown(bk, store.transactions);
      if (type === "remaining_on_boarding" && amt > breakdown.remainingDue) {
        throw Object.assign(
          new Error(
            `Số tiền thu (${amt.toLocaleString("vi-VN")}đ) vượt quá số tiền còn phải thu (${breakdown.remainingDue.toLocaleString("vi-VN")}đ). Nếu thu thêm phụ phí phát sinh, hãy chọn loại Thu thêm phụ phí.`
          ),
          { statusCode: 400 }
        );
      }

      const tx: FinancialTransaction = {
        id: `tx_${nowMs}_${randomBytes(3).toString("hex")}`,
        bookingId: bk.id,
        ticketCode: bk.ticketCode || bk.id,
        tripKey: buildTripKey(bk.travelDate || "", bk.routeSelection || "Hà Nội ➔ Mộc Châu", bk.departureTime || "07:00"),
        travelDate: bk.travelDate || "",
        departureTime: bk.departureTime || "07:00",
        routeSelection: normalizeRouteLabel(bk.routeSelection),
        vehicleId: bk.vehicleId,
        vehiclePlate: bk.vehiclePlate,
        transactionCode: txCodeNorm,
        type,
        method,
        amount: amt,
        signedAmount: amt,
        status: "confirmed",
        timestamp: timestamp?.trim() || nowIso,
        confirmedBy: admin.email || admin.uid,
        proofUrl: proofUrl?.trim() || undefined,
        notes:
          notes?.trim() ||
          (type === "extra_surcharge"
            ? "Thu thêm phụ phí khi lên xe"
            : "Thu phần còn lại khi khách lên xe"),
        immutable: true,
      };

      store.transactions.unshift(tx);
      if (method === "bank_transfer") {
        store.usedTransactionCodes[txCodeNorm] = [bk.id];
      }

      bk.statusHistory = appendStatusHistory(bk.statusHistory, {
        status: bk.status,
        at: nowIso,
        by: admin.email || admin.uid,
        note: `Thu ${amt.toLocaleString("vi-VN")}đ (${method === "cash" ? "Tiền mặt" : `CK: ${txCodeNorm}`})`,
      });
      appendAuditLog(store, {
        actor: admin.email || admin.uid,
        action: type === "extra_surcharge" ? "Thu phụ phí lên xe" : "Thu phần còn lại lên xe",
        target: `${bk.ticketCode || bk.id} (${txCodeNorm})`,
        status: "success",
        detail: `${amt.toLocaleString("vi-VN")}đ (${method})`,
      });

      return { transaction: tx, booking: bk };
    });

    void mirrorBookingToFirestore(result.booking);
    return res.status(201).json({ success: true, ...result });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Lỗi ghi nhận thanh toán." });
  }
});

bookingRouter.post("/admin/finance/adjust", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const { bookingId, type, method = "bank_transfer", amount, transactionCode, adjustmentOfTransactionId, notes, expectedRefundDue } =
      req.body as {
        bookingId?: string;
        type?: Extract<FinancialTransactionType, "refund" | "adjustment">;
        method?: FinancialTransactionMethod;
        amount?: number; // positive for refund (stored as -amount) or signed for adjustment
        transactionCode?: string;
        adjustmentOfTransactionId?: string;
        notes?: string;
        expectedRefundDue?:number;
      };

    if (!bookingId || !notes?.trim()) {
      return res.status(400).json({ error: "Vui lòng chọn vé và nhập lý do điều chỉnh / hoàn tiền." });
    }
    const rawAmt = Math.round(Number(amount || 0));
    if (!Number.isFinite(rawAmt) || rawAmt === 0) {
      return res.status(400).json({ error: "Số tiền điều chỉnh phải khác 0." });
    }
    if (type !== "refund" && type !== "adjustment") {
      return res.status(400).json({ error: "Loại bút toán chỉ hỗ trợ refund hoặc adjustment." });
    }

    const tx = await withStoreLock((store) => {
      const bk = store.bookings[bookingId];
      if (!bk) throw Object.assign(new Error("Không tìm thấy vé."), { statusCode: 404 });

      if(expectedRefundDue!==undefined){
        const ledger=computeBookingLedgerBreakdown(bk,store.transactions);
        if(type!=="refund"||!Number.isSafeInteger(expectedRefundDue)||expectedRefundDue<=0||ledger.refundableCash!==expectedRefundDue||rawAmt<=0||rawAmt>ledger.refundableCash)throw Object.assign(Error("Khoản hoàn đã thay đổi. Hãy đồng bộ lại đối soát."),{statusCode:409});
        if(!["cash","bank_transfer"].includes(method)||method==="bank_transfer"&&!transactionCode?.trim())throw Object.assign(Error("Chọn hình thức đã hoàn và nhập mã chuyển khoản nếu có."),{statusCode:400});
      }
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const absAmt = Math.abs(rawAmt);
      const signed = type === "refund" ? -absAmt : rawAmt;
      const codeNorm = transactionCode?.trim()
        ? transactionCode.trim().toUpperCase()
        : `ADJ_${bk.ticketCode || bk.id}_${nowMs}`;

      if (store.transactions.some((t) => t.transactionCode.toUpperCase() === codeNorm)) {
        throw Object.assign(new Error(`Mã giao dịch ${codeNorm} đã tồn tại.`), { statusCode: 409 });
      }

      const entry: FinancialTransaction = {
        id: `tx_${nowMs}_${randomBytes(3).toString("hex")}`,
        bookingId: bk.id,
        ticketCode: bk.ticketCode || bk.id,
        tripKey: buildTripKey(bk.travelDate || "", bk.routeSelection || "Hà Nội ➔ Mộc Châu", bk.departureTime || "07:00"),
        travelDate: bk.travelDate || "",
        departureTime: bk.departureTime || "07:00",
        routeSelection: normalizeRouteLabel(bk.routeSelection),
        vehicleId: bk.vehicleId,
        vehiclePlate: bk.vehiclePlate,
        transactionCode: codeNorm,
        type,
        method,
        amount: absAmt,
        signedAmount: signed,
        status: "confirmed",
        timestamp: nowIso,
        confirmedBy: admin.email || admin.uid,
        adjustmentOfTransactionId,
        notes: notes.trim(),
        immutable: true,
      };
      store.transactions.unshift(entry);
      appendAuditLog(store, {
        actor: admin.email || admin.uid,
        action: type === "refund" ? "Hoàn tiền cọc / vé" : "Bút toán điều chỉnh sổ quỹ",
        target: `${bk.ticketCode || bk.id} (${codeNorm})`,
        status: "warning",
        detail: `${signed.toLocaleString("vi-VN")}đ · ${notes.trim()}`,
      });
      return entry;
    });

    return res.status(201).json({ success: true, transaction: tx });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Lỗi tạo bút toán điều chỉnh." });
  }
});

bookingRouter.get("/admin/debts", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const store = loadStoreFromDisk();
  return res.json({
    debts: store.debts,
    summary: summarizeDebts(store.debts),
  });
});

bookingRouter.post("/admin/debts", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const body = req.body as Partial<DebtRecord>;
    if (!body.partyName?.trim()) {
      return res.status(400).json({ error: "Vui lòng nhập tên đối tác / đại lý / khách hàng." });
    }
    const totalAmount = Math.round(Number(body.totalAmount || 0));
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      return res.status(400).json({ error: "Số tiền công nợ phải lớn hơn 0." });
    }
    const validGroups: DebtGroup[] = ["agent", "sale", "partner", "affiliate", "customer"];
    const group: DebtGroup = validGroups.includes(body.group as DebtGroup)
      ? (body.group as DebtGroup)
      : "partner";
    const direction: DebtDirection = body.direction === "payable" ? "payable" : "receivable";
    const category: DebtCategory = body.category || (body.isPartnerCollectedOnBehalf ? "partner_collected_on_behalf" : "qt_commission");

    const result = await withStoreLock((store) => {
      const nowIso = new Date().toISOString();
      const todayYmd = toVietnamDateYYYYMMDD();
      const existingIdx = body.id ? store.debts.findIndex((d) => d.id === body.id) : -1;

      if (existingIdx >= 0) {
        const existing = store.debts[existingIdx];
        const remaining = Math.max(0, totalAmount - existing.paidAmount);
        const updated: DebtRecord = {
          ...existing,
          group,
          partyName: body.partyName!.trim(),
          partyPhone: body.partyPhone?.trim() || "",
          direction,
          category,
          serviceReference: body.serviceReference?.trim() || "",
          isPartnerCollectedOnBehalf: Boolean(body.isPartnerCollectedOnBehalf),
          totalAmount,
          remainingAmount: remaining,
          incurredDate: body.incurredDate || existing.incurredDate,
          dueDate: body.dueDate || existing.dueDate,
          status:
            remaining === 0
              ? "settled"
              : body.dueDate && body.dueDate < todayYmd
                ? "overdue"
                : existing.paidAmount > 0
                  ? "partial"
                  : "pending",
          proofNotes: body.proofNotes?.trim() || existing.proofNotes,
          notes: body.notes?.trim() || existing.notes,
          updatedAt: nowIso,
        };
        store.debts[existingIdx] = updated;
        appendAuditLog(store, {
          actor: admin.email || admin.uid,
          action: "Cập nhật công nợ",
          target: updated.partyName,
          status: "success",
        });
        return { debt: updated, debts: store.debts };
      }

      const created: DebtRecord = {
        id: `debt_${Date.now()}_${randomBytes(3).toString("hex")}`,
        group,
        partyName: body.partyName!.trim(),
        partyPhone: body.partyPhone?.trim() || "",
        direction,
        category,
        serviceReference: body.serviceReference?.trim() || "",
        bookingIds: Array.isArray(body.bookingIds) ? body.bookingIds : [],
        ticketCodes: Array.isArray(body.ticketCodes) ? body.ticketCodes : [],
        totalAmount,
        paidAmount: 0,
        remainingAmount: totalAmount,
        isPartnerCollectedOnBehalf: Boolean(body.isPartnerCollectedOnBehalf),
        incurredDate: body.incurredDate || todayYmd,
        dueDate: body.dueDate || todayYmd,
        status: body.dueDate && body.dueDate < todayYmd ? "overdue" : "pending",
        payments: [],
        proofNotes: body.proofNotes?.trim() || "",
        notes: body.notes?.trim() || "",
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      store.debts.unshift(created);
      appendAuditLog(store, {
        actor: admin.email || admin.uid,
        action: "Tạo khoản công nợ mới",
        target: `${created.partyName} (${created.totalAmount.toLocaleString("vi-VN")}đ)`,
        status: "success",
      });
      return { debt: created, debts: store.debts };
    });

    return res.status(201).json({
      success: true,
      ...result,
      summary: summarizeDebts(result.debts),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Lỗi lưu khoản công nợ." });
  }
});

bookingRouter.post("/admin/debts/:id/pay", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const debtId = String(req.params.id || "");
    const { amount, method = "bank_transfer", transactionCode, note, proofUrl } = req.body as {
      amount?: number;
      method?: "bank_transfer" | "cash";
      transactionCode?: string;
      note?: string;
      proofUrl?: string;
    };
    const amt = Math.round(Number(amount || 0));
    if (!Number.isFinite(amt) || amt <= 0) {
      return res.status(400).json({ error: "Số tiền thanh toán công nợ phải lớn hơn 0." });
    }

    const result = await withStoreLock((store) => {
      const debt = store.debts.find((d) => d.id === debtId);
      if (!debt) throw Object.assign(new Error("Không tìm thấy khoản công nợ."), { statusCode: 404 });
      if (amt > debt.remainingAmount) {
        throw Object.assign(
          new Error(`Số tiền thanh toán vượt quá số nợ còn lại (${debt.remainingAmount.toLocaleString("vi-VN")}đ).`),
          { statusCode: 400 }
        );
      }

      const nowIso = new Date().toISOString();
      const payment: DebtPaymentEntry = {
        id: `dpay_${Date.now()}_${randomBytes(2).toString("hex")}`,
        amount: amt,
        method: method === "cash" ? "cash" : "bank_transfer",
        paidAt: nowIso,
        confirmedBy: admin.email || admin.uid,
        transactionCode: transactionCode?.trim() || undefined,
        note: note?.trim() || undefined,
        proofUrl: proofUrl?.trim() || undefined,
      };
      debt.payments.push(payment);
      debt.paidAmount += amt;
      debt.remainingAmount = Math.max(0, debt.totalAmount - debt.paidAmount);
      debt.status =
        debt.remainingAmount === 0
          ? "settled"
          : debt.dueDate < toVietnamDateYYYYMMDD()
            ? "overdue"
            : "partial";
      debt.updatedAt = nowIso;

      appendAuditLog(store, {
        actor: admin.email || admin.uid,
        action: "Thanh toán công nợ",
        target: debt.partyName,
        status: "success",
        detail: `${amt.toLocaleString("vi-VN")}đ · Còn lại ${debt.remainingAmount.toLocaleString("vi-VN")}đ`,
      });

      return { debt, debts: store.debts };
    });

    return res.json({
      success: true,
      ...result,
      summary: summarizeDebts(result.debts),
    });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Lỗi thanh toán công nợ." });
  }
});

bookingRouter.delete("/admin/debts/:id", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const debtId = String(req.params.id || "");
    const debts = await withStoreLock((store) => {
      const idx = store.debts.findIndex((d) => d.id === debtId);
      if (idx < 0) throw Object.assign(new Error("Không tìm thấy khoản công nợ."), { statusCode: 404 });
      const target = store.debts[idx];
      if (target.paidAmount > 0) {
        throw Object.assign(
          new Error("Không được xóa khoản công nợ đã phát sinh thanh toán để đảm bảo đối soát."),
          { statusCode: 400 }
        );
      }
      store.debts.splice(idx, 1);
      appendAuditLog(store, {
        actor: admin.email || admin.uid,
        action: "Xóa khoản công nợ chưa phát sinh thu chi",
        target: target.partyName,
        status: "warning",
      });
      return store.debts;
    });
    return res.json({ success: true, debts, summary: summarizeDebts(debts) });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Không xóa được công nợ." });
  }
});

// =========================================================================
// 4. ADMIN SECURITY AUTH, PUSH NOTIFICATIONS, ALERTS, AUDIT & BACKUPS
// =========================================================================

bookingRouter.get("/admin/auth/status", async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const cookieSession = verifyAdminCookieSession(req, res, requestAdminEpoch(req));
  const user = cookieSession ? null : await verifyBearerUser(req);
  return res.json({
    passwordConfigured: Boolean(requestAdminRecord(req) || isAdminPasswordConfigured()),
    authenticated: Boolean(cookieSession || user?.isAdmin),
    email: cookieSession?.email || (user?.isAdmin ? user.email : null),
    persistentDays: 30,
  });
});


const SITE_ANALYTICS_DAY_MS = 24 * 60 * 60 * 1000;
let siteAnalyticsCleanupAt = 0;

function siteAnalyticsDayKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const value = (type: string) => parts.find(part => part.type === type)?.value || "00";
  return value("year") + "-" + value("month") + "-" + value("day");
}
function shiftSiteAnalyticsDay(day: string, offset: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + offset)).toISOString().slice(0, 10);
}
function normalizeSiteAnalyticsPath(value: unknown): string {
  const raw = String(value || "").slice(0, 300);
  const path = (raw.split(/[?#]/, 1)[0] || "/").replace(/\/{2,}/g, "/").replace(/\/+$/, "") || "/";
  if (!path.startsWith("/") || /^\/(admin|member|api|legacy|tai-khoan)(\/|$)/i.test(path)) return "";
  return path.slice(0, 120);
}
function siteAnalyticsSource(value: unknown): string {
  const raw = String(value || "").trim().slice(0, 255);
  if (!raw) return "direct";
  let host = "";
  try { host = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : "https://" + raw).hostname.toLowerCase(); } catch { return "other"; }
  if (!host || host === "xedimocchau.com" || host === "www.xedimocchau.com") return "direct";
  if (/(^|\.)google\./i.test(host)) return "google";
  if (/(facebook|fb\.com|instagram)/i.test(host)) return "facebook";
  if (/tiktok/i.test(host)) return "tiktok";
  if (/zalo/i.test(host)) return "zalo";
  return "other";
}
function siteAnalyticsDevice(userAgent: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet|playbook|silk/i.test(userAgent)) return "tablet";
  if (/mobile|android|iphone|ipod|opera mini|iemobile/i.test(userAgent)) return "mobile";
  return "desktop";
}
function siteAnalyticsSalt(): string {
  return process.env.SITE_ANALYTICS_HASH_SALT?.trim() || process.env.CONTENT_METRICS_HASH_SALT?.trim() || process.env.ADMIN_SESSION_SECRET?.trim() || process.env.GITHUB_SESSION_SECRET?.trim() || "";
}
async function cleanupExpiredSiteAnalytics(db: any): Promise<void> {
  if (Date.now() - siteAnalyticsCleanupAt < 6 * 60 * 60 * 1000) return;
  siteAnalyticsCleanupAt = Date.now();
  try {
    const now = new Date();
    const oldVisitors = await db.collection("site_analytics_visitor_days").where("expiresAt", "<=", now).limit(100).get();
    const batch = db.batch();
    let count = 0;
    for (const doc of oldVisitors.docs) { batch.delete(doc.ref); count++; }
    if (count) await batch.commit();
  } catch (error) {
    console.warn("[SiteAnalytics] Cleanup deferred:", error instanceof Error ? error.message : "unknown");
  }
}

// Public page-view collector. Stores only aggregated counters and salted HMAC identifiers;
// raw IP addresses, user-agent strings, referrer URLs, query strings and cookies are never persisted.
bookingRouter.post("/site-analytics/track", async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  const userAgent = String(req.headers["user-agent"] || "").slice(0, 300);
  if (/googlebot|bingbot|slurp|facebookexternalhit|tiktokbot|bytespider|crawler|spider|headless/i.test(userAgent)) return res.status(204).end();
  const page = normalizeSiteAnalyticsPath(req.body?.path);
  if (!page) return res.status(204).end();

  const services = getFirebaseAdminServices();
  const salt = siteAnalyticsSalt();
  if (!services?.db || !salt) return res.status(503).json({ recorded: false, reason: "analytics-not-configured" });

  const forwarded = req.headers["x-vercel-forwarded-for"] || req.headers["x-forwarded-for"];
  const ip = (typeof forwarded === "string" ? forwarded.split(",")[0] : Array.isArray(forwarded) ? forwarded[0] : req.ip || "unknown").trim().slice(0, 100);
  const visitorHash = createHmac("sha256", salt).update("site-analytics:v1|" + ip + "|" + userAgent).digest("hex");
  const day = siteAnalyticsDayKey();
  const source = siteAnalyticsSource(req.body?.referrerHost);
  const device = siteAnalyticsDevice(userAgent);
  const dailyRef = services.db.collection("site_analytics_daily").doc(day);
  const visitorRef = services.db.collection("site_analytics_visitor_days").doc(day + "_" + visitorHash);
  try {
    await services.db.runTransaction(async (tx: any) => {
      const [visitorSnapshot, dailySnapshot] = await Promise.all([tx.get(visitorRef), tx.get(dailyRef)]);
      const current = dailySnapshot.data() || {};
      const isNewVisitor = !visitorSnapshot.exists;
      const pages: Record<string, number> = { ...(current.pages || {}) };
      if (Object.prototype.hasOwnProperty.call(pages, page)) pages[page] = Math.max(0, Number(pages[page]) || 0) + 1;
      else if (Object.keys(pages).length < 100) pages[page] = 1;
      else pages["__other__"] = Math.max(0, Number(pages["__other__"]) || 0) + 1;
      const sources: Record<string, number> = { ...(current.sources || {}) };
      const devices: Record<string, number> = { ...(current.devices || {}) };
      const now = Date.now();
      const activeVisitors: Record<string, number> = {};
      for (const [key, value] of Object.entries(current.activeVisitors || {})) {
        const lastSeen = Number(value) || 0;
        if (lastSeen >= now - 5 * 60 * 1000) activeVisitors[key] = lastSeen;
      }
      activeVisitors[visitorHash] = now;
      const cappedActiveVisitors = Object.fromEntries(
        Object.entries(activeVisitors).sort((a, b) => b[1] - a[1]).slice(0, 1500)
      );
      if (isNewVisitor) {
        sources[source] = Math.max(0, Number(sources[source]) || 0) + 1;
        devices[device] = Math.max(0, Number(devices[device]) || 0) + 1;
        tx.create(visitorRef, { day, createdAt: new Date(), expiresAt: new Date(Date.now() + 35 * SITE_ANALYTICS_DAY_MS) });
      }
      tx.set(dailyRef, {
        day,
        pageViews: Math.max(0, Number(current.pageViews) || 0) + 1,
        uniqueVisitors: Math.max(0, Number(current.uniqueVisitors) || 0) + (isNewVisitor ? 1 : 0),
        pages, sources, devices, activeVisitors: cappedActiveVisitors, updatedAt: new Date().toISOString()
      }, { merge: true });
    });
    void cleanupExpiredSiteAnalytics(services.db);
    return res.status(204).end();
  } catch (error) {
    console.warn("[SiteAnalytics] Could not record page view:", error instanceof Error ? error.message : "unknown");
    return res.status(503).json({ recorded: false, reason: "temporarily-unavailable" });
  }
});

// Admin-only aggregate dashboard; the public collector never exposes these records.
bookingRouter.get("/admin/site-analytics", async (req: Request, res: Response) => {
  res.set("Cache-Control", "no-store");
  if (!await requireAdmin(req, res)) return;
  const days = req.query.days === "30" ? 30 : req.query.days === "90" ? 90 : 7;
  const services = getFirebaseAdminServices();
  if (!services?.db || !siteAnalyticsSalt()) {
    return res.json({ enabled: false, periodDays: days, reason: "server-not-configured" });
  }
  try {
    const today = siteAnalyticsDayKey();
    const start = shiftSiteAnalyticsDay(today, -(days - 1));
    const dailySnapshot = await services.db.collection("site_analytics_daily").where("day", ">=", start).orderBy("day", "asc").limit(days).get();
    const stored = new Map<string, any>(dailySnapshot.docs.map((doc: any) => [doc.id, doc.data()]));
    const daily = Array.from({ length: days }, (_, index) => {
      const day = shiftSiteAnalyticsDay(start, index);
      const row = stored.get(day) || {};
      return { day, pageViews: Math.max(0, Number(row.pageViews) || 0), uniqueVisitors: Math.max(0, Number(row.uniqueVisitors) || 0), googleVisitors: Math.max(0, Number(row.sources?.google) || 0), recorded:stored.has(day) };
    });
    const totals = daily.reduce((sum, row) => ({
      pageViews: sum.pageViews + row.pageViews,
      uniqueVisitors: sum.uniqueVisitors + row.uniqueVisitors
    }), { pageViews: 0, uniqueVisitors: 0 });
    const sources: Record<string, number> = {};
    const devices: Record<string, number> = {};
    const pages: Record<string, number> = {};
    for (const row of stored.values()) {
      for (const [key, value] of Object.entries(row.sources || {})) sources[key] = (sources[key] || 0) + Math.max(0, Number(value) || 0);
      for (const [key, value] of Object.entries(row.devices || {})) devices[key] = (devices[key] || 0) + Math.max(0, Number(value) || 0);
      for (const [key, value] of Object.entries(row.pages || {})) pages[key] = (pages[key] || 0) + Math.max(0, Number(value) || 0);
    }
    const todayRow = daily.find(row => row.day === today) || { day: today, pageViews: 0, uniqueVisitors: 0 };
    const todayStored = stored.get(today) || {};
    const onlineNow = Object.values(todayStored.activeVisitors || {}).filter((lastSeen: any) => Number(lastSeen) >= Date.now() - 5 * 60 * 1000).length;
    const topPages = Object.entries(pages).filter(([path]) => path !== "__other__")
      .map(([path, views]) => ({ path, views })).sort((a, b) => b.views - a.views).slice(0, 10);
    void cleanupExpiredSiteAnalytics(services.db);
    return res.json({
      enabled: true, periodDays: days, timezone: "Asia/Ho_Chi_Minh", today,
      todayStats: { pageViews: todayRow.pageViews, uniqueVisitors: todayRow.uniqueVisitors },
      totals, onlineNow, daily, sources, devices, topPages,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.warn("[SiteAnalytics] Admin dashboard unavailable:", error instanceof Error ? error.message : "unknown");
    return res.status(503).json({ error: "Chưa tải được thống kê truy cập. Vui lòng thử lại." });
  }
});

bookingRouter.post("/admin/auth/setup", async (req: Request, res: Response) => {
  try {
    const { password, email } = req.body as { password?: string; email?: string };
    const firebaseUser = await verifyBearerUser(req);
    if (!firebaseUser?.isAdmin) return res.status(403).json({ error: "Chỉ chủ tài khoản quản trị đã xác thực mới được thiết lập mật khẩu." });
    if (process.env.VERCEL) return res.status(403).json({ error: "Mật khẩu Production được quản lý trong cấu hình máy chủ." });
    if (isAdminPasswordConfigured() && !firebaseUser?.isAdmin) {
      return res.status(403).json({
        error: "Mật khẩu Admin đã được thiết lập. Vui lòng đăng nhập và dùng mục Đổi mật khẩu.",
      });
    }
    const actor = firebaseUser?.email || email?.trim() || "nhaxe@mocchau.vn";
    setupInitialAdminPassword(String(password || ""), actor);
    const token = signAdminSessionToken(actor);
    setAdminSessionCookie(req, res, token);

    await withStoreLock((store) => {
      appendAuditLog(store, {
        actor,
        action: "Thiết lập mật khẩu Admin lần đầu",
        target: "Admin Auth",
        status: "success",
      });
    });

    return res.json({
      success: true,
      authenticated: true,
      email: actor,
    });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Lỗi thiết lập mật khẩu Admin." });
  }
});

bookingRouter.post("/admin/auth/login", async (req: Request, res: Response) => {
  const ipKey = String(req.ip || "local");
  const limit = checkLoginRateLimit(ipKey);
  if (!limit.allowed) {
    return res.status(429).json({
      error: `Thử sai quá nhiều lần. Vui lòng thử lại sau ${Math.ceil((limit.retryAfterSec || 60) / 60)} phút.`,
    });
  }

  const { password } = req.body as { password?: string };
  if (!(requestAdminRecord(req) || isAdminPasswordConfigured())) {
    return res.status(400).json({
      error: "Chưa thiết lập mật khẩu Admin trên máy chủ.",
      needsSetup: true,
    });
  }
  if (!checkStoredAdminPassword(password,requestAdminRecord(req))) {
    recordLoginFailure(ipKey);
    await withStoreLock((store) => {
      appendAuditLog(store, {
        actor: ipKey,
        action: "Đăng nhập Admin thất bại",
        target: "/admin",
        status: "denied",
      });
    });
    return res.status(401).json({ error: "Mật khẩu Quản trị không chính xác." });
  }

  clearLoginFailures(ipKey);
  const email = "hquansl001@gmail.com";
  const token = signAdminSessionToken(email,requestAdminEpoch(req));
  setAdminSessionCookie(req, res, token);

  await withStoreLock((store) => {
    appendAuditLog(store, {
      actor: email,
      action: "Đăng nhập Quản trị viên (phiên bền vững 30 ngày)",
      target: "/admin",
      status: "success",
    });
  });

  return res.json({
    success: true,
    authenticated: true,
    email,
    persistentDays: 30,
  });
});

bookingRouter.post("/admin/auth/change-password", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  try {
    const { currentPassword, newPassword } = req.body as {
      currentPassword?: string;
      newPassword?: string;
    };
    if(typeof newPassword!=="string"||newPassword.length<8||newPassword.length>128)
      return res.status(400).json({error:"Mật khẩu mới cần 8–128 ký tự."});
    if(typeof currentPassword!=="string"||currentPassword.length>256)
      return res.status(400).json({error:"Nhập mật khẩu quản trị hiện tại."});
    const record=await withStoreLock(store=>{
      const previous=store.adminAuth || loadAdminAuthRecord();
      if(!previous || !checkStoredAdminPassword(currentPassword,previous))
        throw Object.assign(new Error("Mật khẩu hiện tại không chính xác."),{statusCode:401});
      const next:AdminAuthRecord={passwordHash:hashAdminPassword(newPassword),sessionEpoch:previous.sessionEpoch+1,updatedAt:new Date().toISOString(),updatedBy:admin.email||admin.uid};
      store.adminAuth=next;
      appendAuditLog(store,{actor:admin.email||admin.uid,action:"Đổi mật khẩu Admin & thu hồi toàn bộ phiên cũ",target:"Admin Auth",status:"warning"});
      return next;
    });
    // Issue a new cookie only after durable persistence succeeds.
    const freshToken=signAdminSessionToken(admin.email||"hquansl001@gmail.com",record.sessionEpoch);
    setAdminSessionCookie(req,res,freshToken);

    return res.json({
      success: true,
      message: "Đã đổi mật khẩu Quản trị và tự động thu hồi toàn bộ phiên đăng nhập cũ trên các thiết bị khác.",
    });
  } catch (err: any) {
    return res.status(Number(err?.statusCode) || 500).json({ error: err?.message || "Không thể đổi mật khẩu Admin." });
  }
});

bookingRouter.post("/admin/auth/logout", async (req: Request, res: Response) => {
  const cookieSession = verifyAdminCookieSession(req, undefined, requestAdminEpoch(req));
  clearAdminSessionCookie(req, res);
  if (cookieSession) {
    await withStoreLock((store) => {
      appendAuditLog(store, {
        actor: cookieSession.email,
        action: "Đăng xuất Admin thủ công",
        target: "/admin",
        status: "success",
      });
    });
  }
  return res.json({ success: true });
});

// Durable VAPID keys and subscriptions. Credentials are never included in
// ordinary backups or returned to the browser.
function readPushKeys(store:BookingEngineStore):PushKeys|undefined {
  const publicKey=process.env.VAPID_PUBLIC_KEY?.trim(),privateKey=process.env.VAPID_PRIVATE_KEY?.trim();
  if(publicKey&&privateKey)return {publicKey,privateKey,subject:process.env.VAPID_SUBJECT?.trim()||"mailto:hquansl001@gmail.com"};
  return store.durablePush?.keys;
}
async function latestStore(){return process.env.VERCEL?loadEncryptedGitHubStore():loadStoreFromDisk();}
async function ensurePushKeys(){
  const existing=readPushKeys(await latestStore());if(existing)return existing;
  return withStoreLock(store=>{store.durablePush ||= {subscriptions:[]};return store.durablePush.keys ||= makePushKeys();});
}
async function sendOwnerPush(owner:string,payload:AdminPushPayload){
  const empty={attempted:0,sent:0,failed:0,removedExpired:0,pruned:0};
  try{
    const store=await latestStore(),keys=readPushKeys(store);
    const subs=(store.durablePush?.subscriptions||[]).filter(s=>s.owner===owner);
    if(!keys||!subs.length)return empty;
    const result=await deliverPush(keys,subs,payload);
    if(result.expiredIds.length)await withStoreLock(s=>{s.durablePush.subscriptions=s.durablePush.subscriptions.filter(v=>!result.expiredIds.includes(v.id));});
    return {...result,pruned:result.removedExpired};
  }catch(e){console.warn("[Push] Delivery not completed");return {...empty,failed:1};}
}
async function sendAdminWebPush(payload:AdminPushPayload){return sendOwnerPush("admin",payload);}
async function sendMemberBookingPush(bookings:Booking[],title:string,message:string){
  const owners=[...new Set(bookings.map(b=>b.userId).filter(Boolean))];
  await Promise.all(owners.map(uid=>sendOwnerPush("member:"+uid,{title,message,url:"/member",tag:"booking-"+(bookings.find(b=>b.userId===uid)?.id||"update")})));
}
function publicPushSubscriptions(store:BookingEngineStore,owner:string){
  return (store.durablePush?.subscriptions||[]).filter(s=>s.owner===owner).map(({keys,owner:_owner,...s})=>s);
}
bookingRouter.get("/push/vapid-public-key",async(_req:Request,res:Response)=>{
  try{const keys=await ensurePushKeys();res.set("Cache-Control","no-store");return res.json({publicKey:keys.publicKey,configured:true});}
  catch{return res.status(503).json({error:"Không tải được khóa thông báo."});}
});
async function registerPush(req:Request,res:Response,owner:string){
  try{
    await ensurePushKeys();
    const result=await withStoreLock(store=>{
      store.durablePush ||= {subscriptions:[]};
      const subscription=makeSubscription(owner,req.body?.subscription,req.body?.deviceLabel,store.durablePush.subscriptions);
      store.durablePush.subscriptions=[...store.durablePush.subscriptions.filter(s=>s.id!==subscription.id),subscription];
      return {subscription:publicPushSubscriptions(store,owner).find(s=>s.id===subscription.id),subscriptions:publicPushSubscriptions(store,owner)};
    });return res.status(201).json({success:true,...result});
  }catch(e:any){return res.status(Number(e?.statusCode)||503).json({error:e?.message||"Không đăng ký được thông báo."});}
}
async function unregisterPush(req:Request,res:Response,owner:string){
  const target=String(req.body?.endpoint||req.body?.id||req.query.id||"");
  if(!target)return res.status(400).json({error:"Thiếu mã thiết bị."});
  const subscriptions=await withStoreLock(store=>{store.durablePush.subscriptions=store.durablePush.subscriptions.filter(s=>s.owner!==owner||(s.endpoint!==target&&s.id!==target));return publicPushSubscriptions(store,owner);});
  return res.json({success:true,subscriptions});
}
bookingRouter.get("/admin/push/subscriptions",async(req,res)=>{if(!await requireAdmin(req,res))return;return res.json({subscriptions:publicPushSubscriptions(await latestStore(),"admin")});});
bookingRouter.post("/admin/push/subscribe",async(req,res)=>{if(!await requireAdmin(req,res))return;return registerPush(req,res,"admin");});
bookingRouter.delete("/admin/push/unsubscribe",async(req,res)=>{if(!await requireAdmin(req,res))return;return unregisterPush(req,res,"admin");});
bookingRouter.post("/admin/push/test",async(req,res)=>{if(!await requireAdmin(req,res))return;return res.json({success:true,...await sendAdminWebPush({title:"QT Limousine – Kiểm tra thông báo",message:"Thông báo thử từ nhà xe.",url:"/admin",tag:"test-"+Date.now()})});});
bookingRouter.get("/members/push/subscriptions",async(req,res)=>{const u=await verifyBearerUser(req);if(!u)return res.status(401).json({error:"Vui lòng đăng nhập."});return res.json({subscriptions:publicPushSubscriptions(await latestStore(),"member:"+u.uid)});});
bookingRouter.post("/members/push/subscribe",async(req,res)=>{const u=await verifyBearerUser(req);if(!u)return res.status(401).json({error:"Vui lòng đăng nhập."});return registerPush(req,res,"member:"+u.uid);});
bookingRouter.delete("/members/push/unsubscribe",async(req,res)=>{const u=await verifyBearerUser(req);if(!u)return res.status(401).json({error:"Vui lòng đăng nhập."});return unregisterPush(req,res,"member:"+u.uid);});
bookingRouter.post("/members/push/test",async(req,res)=>{const u=await verifyBearerUser(req);if(!u)return res.status(401).json({error:"Vui lòng đăng nhập."});return res.json({success:true,...await sendOwnerPush("member:"+u.uid,{title:"QT Limousine – Kiểm tra thông báo",message:"Thông báo thử dành cho hội viên.",url:"/member",tag:"test-"+Date.now()})});});

// Editable daily checklist: separate from bookings, payments and dispatch records.
function validWorkDate(value:unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value;
}
function dailyWorkItems(store:BookingEngineStore,date:string):DailyWorkItem[] {
  const items:DailyWorkItem[]=[];
  for(const o of Object.values(store.serviceRequests||{}))if(o.status==="pending"&&(date===toVietnamDateYYYYMMDD(Date.now())||date===o.travelDate||date===o.startDate))items.push({id:"service_"+o.id,title:"Xử lý đơn dịch vụ "+o.id,detail:o.customerName+" · "+o.customerPhone+" · "+(o.serviceName||o.kind),time:o.departureTime||"",done:false});
  const trips=new Map<string,Booking[]>();
  for (const b of Object.values(store.bookings)) {
    const status=normalizeBookingStatus(b.status,b.paymentReported);
    if (["completed","cancelled","no_show"].includes(status)) continue;
    if (b.travelDate===date && (b.type==="limousine" || b.type==="shared_car")) {
      const key=b.type+"__"+buildTripKey(date,b.routeSelection||"",b.departureTime||"07:00");
      const list=trips.get(key)||[];list.push(b);trips.set(key,list);
    }
    if (date===toVietnamDateYYYYMMDD(Date.now()) || b.travelDate===date) {
      if(status==="pending_admin_confirmation" || status==="payment_invalid") items.push({id:"proof_"+b.id,title:"Đối chiếu tiền cọc · "+(b.ticketCode||b.id),detail:b.passengerName+" · "+b.passengerPhone+" · Cọc yêu cầu "+getRequiredDeposit(b).toLocaleString("vi-VN")+"đ",time:b.departureTime||"",done:false});
      if(b.passengerChangeRequest?.status==="pending") items.push({id:"change_"+b.id,title:"Xử lý đổi thông tin vé · "+(b.ticketCode||b.id),detail:b.passengerName,time:"",done:false});
      if(b.type==="private_charter" && ["pending_quote","customer_accepted"].includes(String(b.charterQuoteStatus))) items.push({id:"quote_"+b.id,title:(b.charterQuoteStatus==="customer_accepted"?"Xác nhận vé bao xe · ":"Gửi báo giá bao xe · ")+(b.charterRequestCode||b.id),detail:b.passengerName+" · "+b.passengerPhone,time:"",done:false});
    }
  }
  for (const [key,list] of trips) {
    const first=list[0], time=first.departureTime||"07:00", route=normalizeRouteLabel(first.routeSelection);
    const op=first.type==="limousine"?store.tripOps[buildTripKey(date,route,time)]:undefined;
    if(["departed","cancelled","completed"].includes(String(op?.tripStatus)))continue;
    const seats=list.reduce((n,b)=>n+Math.max(1,Number(b.seatCount||1)),0);
    const detail=route+" · "+list.length+" đơn · "+seats+" ghế · "+(first.type==="shared_car"?"Xe ghép":"Limousine")+" · "+list.map(b=>(b.ticketCode||b.id)+" "+b.passengerName+" ("+(b.seatCount||1)+" ghế)").join("; ");
    items.push({id:"manifest_"+key,title:"Kiểm tra danh sách khách",detail,time,done:false});
    items.push({id:"dispatch_"+key,title:"Phân công xe và tài xế",detail,time,done:Boolean(op?.driverName&&op?.vehiclePlate)});
    items.push({id:"publish_"+key,title:"Công bố thông tin xe cho khách",detail,time,done:Boolean(op?.driverPublished)});
  }
  const overrides=store.dailyWork?.[date]||{};
  const merged=new Map(items.map(x=>[x.id,x]));
  for (const item of Object.values(overrides)) merged.set(item.id,{...merged.get(item.id),...item});
  return [...merged.values()].filter(x=>!x.hidden).sort((a,b)=>Number(a.done)-Number(b.done)||(a.time||"99:99").localeCompare(b.time||"99:99")||a.title.localeCompare(b.title));
}
bookingRouter.get("/admin/daily-work",async(req:Request,res:Response)=>{
  if(!await requireAdmin(req,res))return;
  const date=req.query.date;
  if(!validWorkDate(date))return res.status(400).json({error:"Ngày không hợp lệ."});
  res.set("Cache-Control","no-store");return res.json({items:dailyWorkItems(loadStoreFromDisk(),date)});
});
bookingRouter.post("/admin/daily-work",async(req:Request,res:Response)=>{
  const admin=await requireAdmin(req,res);if(!admin)return;
  const {date,action,item}=req.body||{};
  if(!validWorkDate(date)||!["save","delete","restore"].includes(action)||!item||typeof item.id!=="string"||item.id.length>350||!/^(manual_|proof_|change_|quote_|manifest_|dispatch_|publish_|service_)/.test(item.id))return res.status(400).json({error:"Thông tin công việc không hợp lệ."});
  try {
    const items=await withStoreLock(store=>{
      store.dailyWork ||= {};const bucket=store.dailyWork[date] ||= {};
      const previous=dailyWorkItems(store,date).find(x=>x.id===item.id)||bucket[item.id];
      if(action==="restore"){delete bucket[item.id];return dailyWorkItems(store,date);}
      if(action==="delete"){if(previous?.manual)delete bucket[item.id];else if(previous)bucket[item.id]={...previous,hidden:true};return dailyWorkItems(store,date);}
      const title=String(item.title||"").trim(),detail=String(item.detail||"").trim(),time=String(item.time||"");
      if(!title||title.length>200||detail.length>1500||(time&&!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)))throw Object.assign(new Error("Kiểm tra tên, giờ và nội dung công việc."),{statusCode:400});
      if(!previous&&!item.id.startsWith("manual_"))throw Object.assign(new Error("Không tìm thấy công việc."),{statusCode:404});
      if(!previous&&Object.keys(bucket).length>=400)throw Object.assign(new Error("Đã đạt giới hạn công việc trong ngày."),{statusCode:400});
      bucket[item.id]={id:item.id,title,detail,time,done:Boolean(item.done),manual:previous?.manual||item.id.startsWith("manual_"),updatedAt:new Date().toISOString()};
      return dailyWorkItems(store,date);
    });
    return res.json({items});
  }catch(err:any){return res.status(Number(err?.statusCode)||500).json({error:err?.message||"Không lưu được công việc."});}
});

bookingRouter.get("/admin/alerts", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const store = loadStoreFromDisk();
  const nowMs = Date.now();
  const todayVn = toVietnamDateYYYYMMDD(nowMs);
  const tomorrowVn = toVietnamDateYYYYMMDD(nowMs + 24 * 3600_000);
  const sevenDaysVn = toVietnamDateYYYYMMDD(nowMs + 7 * 24 * 3600_000);

  const alerts: AdminAlertItem[] = [];
  for(const o of Object.values(store.serviceRequests||{}))if(o.status==="pending")alerts.push({id:"alert_service_"+o.id,type:"booking_new",severity:"info",title:"Yêu cầu dịch vụ "+o.id,message:o.customerName+" · "+(o.serviceName||o.kind),timestamp:o.createdAt,relatedId:o.id,targetModule:"service_orders"});

  for (const bk of Object.values(store.bookings)) {
    const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
    if(bk.adminArchivedAt||bk.charterArchivedAt)continue;
    if(bk.type==="private_charter"&&!bk.ticketCode){
      if(isFutureBookingDeparture(bk,nowMs)&&["pending_quote","customer_accepted"].includes(String(bk.charterQuoteStatus)))alerts.push({id:"alert_charter_"+bk.id+"_"+bk.charterQuoteStatus,type:"booking_new",severity:"info",title:(bk.charterQuoteStatus==="customer_accepted"?"Khách đồng ý giá · ":"Yêu cầu báo giá · ")+(bk.charterRequestCode||bk.id),message:bk.passengerName+" · "+bk.travelDate+" "+(bk.departureTime||""),timestamp:bk.charterQuoteAcceptedAt||bk.bookingDate,relatedId:bk.id,targetModule:"charter_quotes"});
      continue;
    }
    if (canonical === "pending_admin_confirmation") {
      alerts.push({
        id: `alert_proof_${bk.id}`,
        type: "payment_proof",
        severity: "urgent",
        title: `Khách gửi chứng từ cọc: ${bk.ticketCode || bk.id}`,
        message: `${bk.passengerName} (${bk.passengerPhone}) · Cần đối chiếu ngân hàng ${getRequiredDeposit(bk).toLocaleString("vi-VN")}đ`,
        timestamp: bk.paymentReportedAt || bk.bookingDate,
        relatedId: bk.id,
        targetModule: "limousine_bookings",
      });
    } else if (canonical === "awaiting_payment" && isFutureBookingDeparture(bk,nowMs) && bk.bookingChannel!=="admin") {
      alerts.push({
        id: `alert_new_${bk.id}`,
        type: "booking_new",
        severity: "info",
        title: `Đơn đặt vé mới: ${bk.ticketCode || bk.id}`,
        message: `${bk.passengerName} · ${bk.seatCount || 1} ghế · ${bk.travelDate} ${bk.departureTime || ""}`,
        timestamp: bk.bookingDate,
        relatedId: bk.id,
        targetModule: "limousine_bookings",
      });
    }

    if (canonical === "payment_invalid" || bk.needsManualSurchargeCheck) {
      alerts.push({
        id: `alert_exc_${bk.id}`,
        type: "exception_ticket",
        severity: "urgent",
        title: `Vé ngoại lệ cần xử lý: ${bk.ticketCode || bk.id}`,
        message:
          canonical === "payment_invalid"
            ? `${bk.passengerName} chuyển muộn sau khi hết hạn giữ chỗ 10 phút`
            : `${bk.passengerName} có điểm đón/trả cần Admin kiểm tra phụ phí thủ công`,
        timestamp: bk.paymentReportedAt || bk.bookingDate,
        relatedId: bk.id,
        targetModule: "limousine_bookings",
      });
    }

    if (bk.passengerChangeRequest?.status === "pending") {
      alerts.push({
        id: `alert_chg_${bk.id}`,
        type: "passenger_change",
        severity: "warning",
        title: `Yêu cầu đổi tên/SĐT: ${bk.ticketCode || bk.id}`,
        message: `Đổi sang ${bk.passengerChangeRequest.requestedName} (${bk.passengerChangeRequest.requestedPhone})`,
        timestamp: bk.passengerChangeRequest.requestedAt,
        relatedId: bk.id,
        targetModule: "limousine_bookings",
      });
    }
  }

  // Trips departing within next 24h
  const upcomingTrips = new Map<string, { count: number; seats: number; date: string; time: string; route: string }>();
  for (const bk of Object.values(store.bookings)) {
    const canonical = normalizeBookingStatus(bk.status, bk.paymentReported);
    if (canonical !== "confirmed" && canonical !== "pending_admin_confirmation") continue;
    const departure=Date.parse(bk.travelDate+"T"+(bk.departureTime||"07:00")+":00+07:00");
    if (["limousine","shared_car"].includes(bk.type) && departure>nowMs && departure<=nowMs+24*3600000) {
      const k = buildTripKey(bk.travelDate, bk.routeSelection || "Hà Nội ➔ Mộc Châu", bk.departureTime || "07:00");
      const entry = upcomingTrips.get(k) || {
        count: 0,
        seats: 0,
        date: bk.travelDate,
        time: bk.departureTime || "07:00",
        route: normalizeRouteLabel(bk.routeSelection),
      };
      entry.count += 1;
      entry.seats += Math.max(1, Number(bk.seatCount || 1));
      upcomingTrips.set(k, entry);
    }
  }
  for (const [k, t] of upcomingTrips.entries()) {
    alerts.push({
      id: `alert_trip_${k}`,
      type: "trip_upcoming_24h",
      severity: "warning",
      title: `Chuyến sắp chạy (${t.date} ${t.time})`,
      message: `${t.route} · ${t.seats} ghế (${t.count} vé) cần sẵn sàng điều xe/tài xế.`,
      timestamp: new Date(nowMs).toISOString(),
      relatedId: k,
      targetModule: "limousine_bookings",
    });
  }

  // Coupons expiring within 7 days
  for (const cp of Object.values(store.coupons)) {
    if (cp.isActive === false || !cp.validUntil) continue;
    if (cp.validUntil >= todayVn && cp.validUntil <= sevenDaysVn) {
      alerts.push({
        id: `alert_coupon_${cp.id}`,
        type: "coupon_expiring",
        severity: "info",
        title: `Voucher sắp hết hạn: ${cp.code}`,
        message: `Giảm ${cp.discountPercentage}% · Hết hạn ngày ${cp.validUntil}`,
        timestamp: new Date(nowMs).toISOString(),
        relatedId: cp.id,
        targetModule: "limousine_coupons",
      });
    }
  }

  alerts.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
  const state=store.adminAlertState||{};
  return res.json({alerts:alerts.filter(a=>!state[a.id]?.hidden).map(a=>({...a,isRead:Boolean(state[a.id]?.read)}))});
});

bookingRouter.post("/admin/alerts/state",async(req,res)=>{
  if(!await requireAdmin(req,res))return;
  const {ids,action}=req.body||{};
  if(!Array.isArray(ids)||ids.length>1000||!["read","delete"].includes(action)||ids.some((id:unknown)=>typeof id!=="string"||!/^alert_[A-Za-z0-9_:-]/.test(id)||id.length>400))return res.status(400).json({error:"Thông báo không hợp lệ."});
  try{await withStoreLock(s=>{s.adminAlertState||={};for(const id of ids)s.adminAlertState[id]={...s.adminAlertState[id],read:true,hidden:action==="delete"||s.adminAlertState[id]?.hidden,at:new Date().toISOString()};});return res.json({success:true});}catch(e:any){return res.status(503).json({error:e?.message||"Không lưu được thông báo."});}
});
bookingRouter.get("/admin/audit-logs", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const store = loadStoreFromDisk();
  return res.json({ auditLogs: store.auditLogs });
});


type DurableBackupInfo={id:string;verified:boolean;bytes:number;sha256:string;createdDay:string};
async function durableBackupRequest(method:"GET"|"PUT",file:string,body?:unknown){
 const cfg=getGitHubStoreConfig();
 const headers={Authorization:"Bearer "+cfg.token,Accept:"application/vnd.github+json","Content-Type":"application/json","User-Agent":"QT-Limousine-Verified-Backup","X-GitHub-Api-Version":"2022-11-28"};
 const check=await fetch("https://api.github.com/repos/"+cfg.repo,{headers,signal:AbortSignal.timeout(8000)});
 if(!check.ok||!(await check.json()).private)throw Error("Kho sao lưu chưa được xác minh là riêng tư.");
 const response=await fetch("https://api.github.com/repos/"+cfg.repo+"/contents/"+file+(method==="GET"?"?ref="+encodeURIComponent(cfg.branch):""),{method,headers,signal:AbortSignal.timeout(12000),...(body?{body:JSON.stringify(body)}:{})});
 return {response,cfg};
}
const durableBackupFile=(id:string)=>"github-data/verified-backups/"+id+".enc.json";
async function verifyDurableBackup(id:string):Promise<DurableBackupInfo|null>{
 if(!/^(daily-\d{4}-\d{2}-\d{2}|manual-\d{4}-\d{2}-\d{2}-[a-f0-9]{12})$/.test(id))throw Error("Mã sao lưu không hợp lệ.");
 const {response,cfg}=await durableBackupRequest("GET",durableBackupFile(id));
 if(response.status===404)return null;if(!response.ok)throw Error("Không đọc được kho sao lưu.");
 const file=await response.json();if(typeof file.content!=="string"||!file.sha)throw Error("Bản sao lưu rỗng.");
 const bytes=Buffer.from(file.content,"base64");const inspected=inspectBackupEnvelope(bytes,cfg.key);
 return {id,verified:true,...inspected,createdDay:id.slice(id.startsWith("daily-")?6:7,id.startsWith("daily-")?16:17)};
}
async function createDurableBackup(id:string):Promise<DurableBackupInfo>{
 if(process.env.VERCEL_ENV!=="production")throw Error("Chỉ tạo bản sao lưu trên Production.");
 const existing=await verifyDurableBackup(id);if(existing)return existing;
 const source=await readEncryptedGitHubStore();if(!source.sha)throw Error("Không có kho dữ liệu gốc đã xác minh.");
 const cfg=getGitHubStoreConfig();
 const ciphertext=encryptBookingStore(backupWithoutCredentials(source.store) as BookingEngineStore,cfg.key);
 const bytes=Buffer.from(ciphertext,"utf8");if(bytes.length>950000)throw Error("Bản sao lưu vượt giới hạn kho; chưa ghi dữ liệu.");
 const digest=createHash("sha256").update(bytes).digest("hex");
 const {response}=await durableBackupRequest("PUT",durableBackupFile(id),{branch:cfg.branch,message:"chore(backup): encrypted snapshot "+id,content:bytes.toString("base64")});
 if(!response.ok){if(response.status===409||response.status===422){const winner=await verifyDurableBackup(id);if(winner)return winner;}throw Error("Chưa tạo được bản sao lưu mã hóa.");}
 const verified=await verifyDurableBackup(id);if(!verified||verified.sha256!==digest)throw Error("Chưa xác minh được bản sao lưu sau ghi.");
 return verified;
}
bookingRouter.get("/admin/verified-backups",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireEcosystemOwner(req,res))return;
 try{const days=Array.from({length:3},(_,i)=>toVietnamDateYYYYMMDD(Date.now()-i*86400000));const snapshots=await Promise.all(days.map(d=>verifyDurableBackup("daily-"+d)));return res.json({snapshots:snapshots.filter(Boolean),checkedDays:days,readOnly:process.env.VERCEL_ENV!=="production"});}
 catch{return res.status(503).json({error:"Không xác minh được kho sao lưu. Chưa kết luận có bản sao lưu."});}
});
bookingRouter.post("/admin/verified-backups",async(req,res)=>{
 res.set("Cache-Control","no-store");if(!await requireEcosystemOwner(req,res))return;
 if(process.env.VERCEL_ENV!=="production")return res.status(403).json({error:"Chỉ tạo bản sao lưu trên Production."});
 if(req.body?.confirm!==true)return res.status(400).json({error:"Cần xác nhận tạo bản sao lưu."});
 try{const day=toVietnamDateYYYYMMDD(Date.now());const snapshot=await createDurableBackup("daily-"+day);return res.json({snapshot});}catch{return res.status(503).json({error:"Chưa xác minh được bản sao lưu mã hóa; không thay đổi vé."});}
});

bookingRouter.get("/admin/backups", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  return res.json({
    backups: listLocalBackups(),
    github: getGitHubBackupConfig(),
  });
});

bookingRouter.post("/admin/backups/create", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  if(process.env.VERCEL)return res.status(409).json({error:"Dùng bảng Sao lưu mã hóa đã xác minh ở trên; kho cục bộ không bền vững trên Vercel."});
  try {
    const store = loadStoreFromDisk();
    const snapshot = await createVersionedBackup({
      storeData: backupWithoutCredentials(store),
      reason: "manual",
      createdBy: admin.email || admin.uid,
      syncToGitHub: true,
    });
    await withStoreLock((s) => {
      appendAuditLog(s, {
        actor: admin.email || admin.uid,
        action: "Tạo bản sao lưu thủ công",
        target: snapshot.metadata.id,
        status: snapshot.metadata.githubSynced ? "success" : "warning",
        detail: snapshot.metadata.githubSynced ? `GitHub: ${snapshot.metadata.githubPath}` : "Lưu cục bộ trên server",
      });
    });
    return res.status(201).json({
      success: true,
      snapshot: snapshot.metadata,
      backups: listLocalBackups(),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Lỗi tạo bản sao lưu." });
  }
});

bookingRouter.get("/admin/backups/:id/preview", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const snap = readBackupSnapshot(String(req.params.id || ""));
  if (!snap) return res.status(404).json({ error: "Không tìm thấy bản sao lưu." });
  const liveStore = loadStoreFromDisk();
  return res.json(previewBackupAgainstLive(snap, liveStore));
});

bookingRouter.get("/admin/backups/:id/download", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  const snap = readBackupSnapshot(String(req.params.id || ""));
  if (!snap) return res.status(404).json({ error: "Không tìm thấy bản sao lưu." });
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${snap.metadata.id}.json"`);
  return res.send(JSON.stringify(snap, null, 2));
});

async function applyRestoreFromData(params: {
  restoredData: Record<string, any>;
  sourceLabel: string;
  actor: string;
}) {
  const liveSnapshot = loadStoreFromDisk();
  // MANDATORY PRE-RESTORE SAFETY SNAPSHOT BEFORE ANY OVERWRITE
  const safetySnap = await createVersionedBackup({
    storeData: backupWithoutCredentials(liveSnapshot),
    reason: "pre_restore",
    createdBy: params.actor,
    syncToGitHub: true,
  });

  await withStoreLock((store) => {
    const base = createInitialStore();
    const d = params.restoredData;
    store.ticketSequences = d.ticketSequences || {};
    store.bookings = d.bookings || {};
    store.ticketPayers = d.ticketPayers && typeof d.ticketPayers==="object"&&!Array.isArray(d.ticketPayers)?d.ticketPayers:{};
    store.ticketPayerDirectory = d.ticketPayerDirectory && typeof d.ticketPayerDirectory==="object"&&!Array.isArray(d.ticketPayerDirectory)?d.ticketPayerDirectory:{};
    store.ticketAddressOverrides = d.ticketAddressOverrides && typeof d.ticketAddressOverrides==="object"&&!Array.isArray(d.ticketAddressOverrides)?d.ticketAddressOverrides:{};
    store.tripOps = d.tripOps || {};
    store.vehicles = d.vehicles && Object.keys(d.vehicles).length > 0 ? d.vehicles : base.vehicles;
    store.drivers = d.drivers && Object.keys(d.drivers).length > 0 ? d.drivers : base.drivers;
    store.customerNotes = d.customerNotes || {};
    store.reservedCredits = d.reservedCredits || {};
    store.coupons = d.coupons || {};
    store.limousineConfig = {
      ...base.limousineConfig,
      ...(d.limousineConfig || {}),
      mocChauZones: d.limousineConfig?.mocChauZones || DEFAULT_MOC_CHAU_ZONES,
    };
    store.usedTransactionCodes = d.usedTransactionCodes || {};
    store.transactions = Array.isArray(d.transactions) ? d.transactions : [];
    store.debts = Array.isArray(d.debts) ? d.debts : [];
    store.auditLogs = Array.isArray(d.auditLogs) ? d.auditLogs : store.auditLogs;

    appendAuditLog(store, {
      actor: params.actor,
      action: "Khôi phục dữ liệu từ bản sao lưu",
      target: params.sourceLabel,
      status: "warning",
      detail: `Đã tự động sao lưu trước khôi phục: ${safetySnap.metadata.id}`,
    });
  });

  return safetySnap.metadata;
}

bookingRouter.post("/admin/backups/:id/restore", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  if(process.env.VERCEL)return res.status(409).json({error:"Tạm khóa khôi phục ghi đè trên Vercel cho đến khi có quy trình kiểm tra bản sao lưu bền vững. Không thay đổi dữ liệu."});
  try {
    const { confirmRestore } = req.body as { confirmRestore?: boolean };
    if (confirmRestore !== true) {
      return res.status(400).json({
        error: "Vui lòng xác nhận rõ ràng trước khi khôi phục dữ liệu (confirmRestore: true).",
      });
    }
    const snap = readBackupSnapshot(String(req.params.id || ""));
    if (!snap) return res.status(404).json({ error: "Không tìm thấy bản sao lưu." });

    const validated = validateRestorePayload(snap);
    if (!validated.valid || !validated.data) {
      return res.status(400).json({ error: validated.error || "Dữ liệu bản sao lưu không hợp lệ." });
    }

    const preRestoreBackup = await applyRestoreFromData({
      restoredData: validated.data,
      sourceLabel: snap.metadata.id,
      actor: admin.email || admin.uid,
    });

    return res.json({
      success: true,
      restoredFrom: snap.metadata.id,
      preRestoreBackup,
      backups: listLocalBackups(),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Lỗi khôi phục dữ liệu." });
  }
});

bookingRouter.post("/admin/backups/import", async (req: Request, res: Response) => {
  const admin = await requireAdmin(req, res);
  if (!admin) return;
  if(process.env.VERCEL)return res.status(409).json({error:"Tạm khóa khôi phục ghi đè trên Vercel cho đến khi có quy trình kiểm tra bản sao lưu bền vững. Không thay đổi dữ liệu."});
  try {
    const { payload, confirmRestore } = req.body as { payload?: any; confirmRestore?: boolean };
    if (confirmRestore !== true) {
      return res.status(400).json({ error: "Cần xác nhận khôi phục trước khi nạp file sao lưu." });
    }
    const validated = validateRestorePayload(payload);
    if (!validated.valid || !validated.data) {
      return res.status(400).json({ error: validated.error || "File JSON không đúng định dạng sao lưu." });
    }

    const preRestoreBackup = await applyRestoreFromData({
      restoredData: validated.data,
      sourceLabel: payload?.metadata?.id || "uploaded_json",
      actor: admin.email || admin.uid,
    });

    return res.json({
      success: true,
      restoredFrom: payload?.metadata?.id || "uploaded_json",
      preRestoreBackup,
      backups: listLocalBackups(),
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Lỗi khôi phục từ file JSON." });
  }
});

// One daily invocation works within the once-per-day scheduling limit.
function scheduledEvents(store:BookingEngineStore,now:number){
  const events:{id:string;owner:string;payload:AdminPushPayload}[]=[];
  const date=toVietnamDateYYYYMMDD(now);
  const owners=new Set((store.durablePush?.subscriptions||[]).map(s=>s.owner));
  const push=(id:string,owner:string,title:string,message:string,url="/member")=>{if(owners.has(owner)&&!store.pushScheduleSent?.[id])events.push({id,owner,payload:{title,message,url,tag:id}})};
  let count=0;
  for(const b of Object.values(store.bookings)){
    if(normalizeBookingStatus(b.status,b.paymentReported)!=="confirmed")continue;
    const departure=Date.parse(b.travelDate+"T"+(b.departureTime||"07:00")+":00+07:00");
    if(!Number.isFinite(departure)||departure<=now||departure>now+26*3600000)continue;
    count++;
    if(b.userId)push("trip:"+b.id+":"+b.travelDate+":"+b.departureTime,"member:"+b.userId,"Nhắc lịch khởi hành", "Bạn có chuyến xe sắp tới. Mở vé để kiểm tra ngày, giờ và điểm đón.");
  }
  if(count)push("admin-trip:"+date,"admin","Nhắc điều phối chuyến xe","Có "+count+" vé đã xác nhận sắp khởi hành trong 26 giờ. Mở danh sách công việc để kiểm tra.","/admin");
  for(const [uid,p] of Object.entries(store.memberProfiles)){
    if(p.role==="operator"||store.memberAccountStates[uid]?.locked||store.memberAccountStates[uid]?.deletionRequestedAt)continue;
    const owner="member:"+uid;
    if(!owners.has(owner))continue;
    if(p.birthDate&&/^\d{4}-\d{2}-\d{2}$/.test(p.birthDate)&&p.birthDate.slice(5)===date.slice(5))push("birthday:"+uid+":"+date,owner,"Chúc mừng sinh nhật!","QT Limousine chúc bạn sinh nhật vui vẻ. Mở Hội viên để xem ưu đãi hiện có.");
    const w=store.memberWallets[uid];
    const user={...p,id:uid,role:"customer",points:w?Math.max(0,walletBalance(w)):0,rewardedBookingIds:w?Object.keys(w.bookingAwards):[],usedCoupons:Object.values(store.bookings).filter(b=>b.userId===uid&&b.couponCode).map(b=>b.couponCode!)} as User;
    for(const coupon of Object.values(store.coupons)){
      if(couponDecision(coupon,user,{now:new Date(now)}).eligible)push("offer:"+uid+":"+coupon.id,owner,"Có ưu đãi hội viên", "Bạn có ưu đãi được công bố. Mở tài khoản để xem điều kiện.");
    }
    if(w){
      const earned=w.entries.filter(e=>e.delta>0&&e.id!=="opening"&&Date.parse(e.at)>=now-48*3600000);
      const pending=earned.filter(e=>!store.pushScheduleSent?.["points:"+uid+":"+e.id]);
      for(const e of pending)push("points:"+uid+":"+e.id,owner,"Điểm thưởng đã cập nhật","Ví hội viên đã được cộng "+e.delta+" điểm. Mở tài khoản để xem số dư.");
    }
  }
  return events;
}
bookingRouter.get("/cron/member-reminders",async(req,res)=>{
  const secret=process.env.CRON_SECRET?.trim()||"";
  const supplied=(req.header("authorization")||"").replace(/^Bearer\s+/i,"");
  if(!secret||Buffer.byteLength(secret)!==Buffer.byteLength(supplied)||!timingSafeEqual(Buffer.from(secret),Buffer.from(supplied)))return res.status(401).json({error:"Unauthorized"});
  try{
    const now=Date.now(),snapshot=await latestStore(),keys=readPushKeys(snapshot);
    if(!keys)return res.json({success:true,attempted:0,sent:0});
    const events=scheduledEvents(snapshot,now);
    // Claim events before sending; a retried cron invocation cannot double-send.
    const claims=await withStoreLock(s=>{
      s.pushScheduleSent||={};
      for(const [id,at] of Object.entries(s.pushScheduleSent))if(Date.parse(at)<now-400*86400000)delete s.pushScheduleSent[id];
      const claimed=events.filter(e=>!s.pushScheduleSent[e.id]);
      for(const e of claimed)s.pushScheduleSent[e.id]=new Date(now).toISOString();
      return claimed;
    });
    let sent=0,failed=0;const expiredIds:string[]=[];
    for(let offset=0;offset<claims.length;offset+=20){
      const batch=await Promise.all(claims.slice(offset,offset+20).map(async e=>{
        const subs=snapshot.durablePush.subscriptions.filter(s=>s.owner===e.owner);
        const r=await deliverPush(keys,subs,e.payload);return r;
      }));
      for(const result of batch){sent+=result.sent;failed+=result.failed;expiredIds.push(...result.expiredIds);}
    }
    if(expiredIds.length)await withStoreLock(s=>{s.durablePush.subscriptions=s.durablePush.subscriptions.filter(x=>!expiredIds.includes(x.id));});
    return res.json({success:true,events:claims.length,sent,failed});
  }catch(e){return res.status(503).json({error:"Không hoàn tất được lịch nhắc tự động."});}
});

bookingRouter.post("/cron/daily-backup", async (req: Request, res: Response) => {
  const cronSecret = process.env.CRON_SECRET?.trim();
  const bearer = (req.header("authorization") || "").replace(/^Bearer\s+/i, "").trim();
  const hasCronSecret = Boolean(cronSecret && bearer && bearer === cronSecret);

  if (!hasCronSecret) {
    if(process.env.VERCEL){if(!await requireEcosystemOwner(req,res))return;}
    else {const admin=await requireAdmin(req,res);if(!admin)return;}
  }

  try {
    if(process.env.VERCEL){const snapshot=await createDurableBackup("daily-"+toVietnamDateYYYYMMDD(Date.now()));return res.status(201).json({success:true,snapshot});}
    const store = loadStoreFromDisk();
    const snapshot = await createVersionedBackup({
      storeData: backupWithoutCredentials(store),
      reason: "daily_scheduled",
      createdBy: hasCronSecret ? "cron:daily-backup" : "admin:manual-cron",
      syncToGitHub: true,
    });
    return res.status(201).json({
      success: true,
      snapshot: snapshot.metadata,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || "Lỗi chạy tác vụ sao lưu định kỳ." });
  }
});

export async function runDailyBackupIfDue(): Promise<void> {
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "test") return;
  const nowVn = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const vnYmd = nowVn.toISOString().slice(0, 10);
  const vnHour = nowVn.getUTCHours();
  if (vnHour < 3) return;
  if (hasDailyBackupForVnDate(vnYmd)) return;

  const store = loadStoreFromDisk();
  const hasRealData =
    Object.keys(store.bookings).length > 0 ||
    store.transactions.length > 0 ||
    store.debts.length > 0;
  if (!hasRealData) return;

  await createVersionedBackup({
    storeData: backupWithoutCredentials(store),
    reason: "daily_scheduled",
    createdBy: "system:daily-scheduler",
    syncToGitHub: true,
  });
}


