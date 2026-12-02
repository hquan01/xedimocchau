import {
  fetchVapidPublicKeyApi,
  subscribeAdminPushApi,
  unsubscribeAdminPushApi,
  fetchPushSubscriptionsApi,
  fetchMemberPushSubscriptionsApi,
  subscribeMemberPushApi,
  unsubscribeMemberPushApi,
} from "./bookingApi";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "Notification" in window &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

export function isIosStandaloneWarning(): boolean {
  if (typeof navigator === "undefined" || typeof window === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    Boolean((navigator as any).standalone);
  return isIos && !isStandalone;
}

export async function getCurrentPushEndpoint(): Promise<string | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return null;
    const sub = await reg.pushManager.getSubscription();
    return sub?.endpoint || null;
  } catch {
    return null;
  }
}

async function enableWebPush(deviceLabel: string | undefined, owner: "admin" | "member"): Promise<{
  endpoint: string;
}> {
  if (!isWebPushSupported()) {
    throw new Error(
      isIosStandaloneWarning()
        ? "Trên iPhone/iPad (iOS Safari), bạn cần bấm Chia sẻ ➔ Thêm vào Màn hình chính rồi mở lại từ biểu tượng ứng dụng để bật Web Push."
        : "Trình duyệt hiện tại không hỗ trợ Web Push."
    );
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Bạn đã chặn quyền thông báo trên trình duyệt. Hãy mở Cài đặt trang web (biểu tượng ổ khóa cạnh thanh địa chỉ) và chuyển Thông báo sang Cho phép."
        : "Chưa được cấp quyền hiển thị thông báo trên thiết bị này."
    );
  }

  const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;

  const { publicKey } = await fetchVapidPublicKeyApi();
  let subscription = await reg.pushManager.getSubscription();
  const serverKey=urlBase64ToUint8Array(publicKey);
  if(subscription){
    const old=subscription.options.applicationServerKey;
    const sameKey=old&&new Uint8Array(old).length===serverKey.length&&new Uint8Array(old).every((v,i)=>v===serverKey[i]);
    const own=await (owner==="admin"?fetchPushSubscriptionsApi():fetchMemberPushSubscriptionsApi());
    if(!sameKey||!own.subscriptions.some(s=>s.endpoint===subscription!.endpoint)){
      await subscription.unsubscribe();subscription=null;
    }
  }
  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: serverKey,
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error("Không lấy được khóa PushSubscription từ trình duyệt.");
  }

  const defaultLabel =
    deviceLabel?.trim() ||
    `${/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? "Điện thoại" : "Máy tính"} ${owner==="admin"?"Admin":"Hội viên"}`;

  await (owner==="admin"?subscribeAdminPushApi:subscribeMemberPushApi)({
    subscription: {
      endpoint: json.endpoint,
      keys: {
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
    },
    deviceLabel: defaultLabel,
  });

  return { endpoint: json.endpoint };
}

export function enableAdminWebPush(deviceLabel?:string){return enableWebPush(deviceLabel,"admin");}
export function enableMemberWebPush(deviceLabel?:string){return enableWebPush(deviceLabel,"member");}
export async function disableCurrentDeviceWebPush(owner:"admin"|"member"="admin"): Promise<void> {
  if (!isWebPushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    await (owner==="admin"?unsubscribeAdminPushApi(endpoint):unsubscribeMemberPushApi(endpoint));
    await sub.unsubscribe();
  }
}
