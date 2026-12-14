import React,{lazy,Suspense} from "react";
import {auth} from "./firebase";
import {onAuthStateChanged,signOut} from "firebase/auth";
import {isOwnerEmail} from "./lib/simpleAuth";
import {fetchAdminAuthStatusApi,logoutAdminApi} from "./lib/bookingApi";
function PortalLoading(){return <div role="status" className="min-h-[50vh] grid place-items-center text-sm text-stone-600">Đang tải tài khoản / quản trị…</div>;}
// Public shell: legacy portal code loads only when requested.
const ExistingApp = lazy(() => import("./ExistingApp"));
const QTMocChauStandalone = lazy(() => import("./standalone/QTMocChauStandalone"));

export default function App() {
  const [role,setRole] = React.useState("guest");
  React.useEffect(() => {
    let alive = true;
    const refresh = async () => {
      try {
        const result = await fetchAdminAuthStatusApi();
        if (alive) setRole(result.authenticated ? "admin" : auth.currentUser ? "member" : "guest");
      } catch { if (alive) setRole(auth.currentUser ? "member" : "guest"); }
    };
    const unsub = onAuthStateChanged(auth, () => { void refresh(); });
    void refresh();
    const timer = window.setInterval(refresh, 20000);
    window.addEventListener("focus",refresh);
    return () => {alive=false;unsub();window.clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[]);
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/legacy") return <Suspense fallback={<PortalLoading/>}><ExistingApp /></Suspense>;
  return (
    <Suspense fallback={<div className="min-h-screen grid place-items-center">Đang tải QT Limousine…</div>}>
      <QTMocChauStandalone role={role} ownerLoginHint={isOwnerEmail(auth.currentUser?.email)} onLogout={async () => { try {await logoutAdminApi();} catch {} await signOut(auth); setRole("guest"); }} renderPortal={(tab: string, navigate: (tab: string) => void) => <Suspense fallback={<PortalLoading/>}><ExistingApp key={tab} embedded portalMode={tab} onNavigatePortal={navigate} onSessionChange={setRole}/></Suspense>} />
    </Suspense>
  );
}
