import React,{lazy,Suspense} from "react";
import JourneyLoading from "./components/JourneyLoading";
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
    let pending = false;
    let refreshAgain = false;
    const refresh = async () => {
      if (!alive) return;
      if (pending) { refreshAgain = true; return; }
      pending = true;
      try {
        const result = await fetchAdminAuthStatusApi();
        if (alive) setRole(result.authenticated ? "admin" : auth.currentUser ? "member" : "guest");
      } catch { if (alive) setRole(auth.currentUser ? "member" : "guest"); }
      finally {
        pending = false;
        if (alive && refreshAgain) { refreshAgain = false; void refresh(); }
      }
    };
    const unsub = onAuthStateChanged(auth, () => { void refresh(); });
    void refresh();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void refresh(); }, 60000);
    let lastFocus=0;
    const onVisible=()=>{if(document.visibilityState==="visible"&&Date.now()-lastFocus>=3000){lastFocus=Date.now();void refresh();}};
    window.addEventListener("focus",onVisible);
    document.addEventListener("visibilitychange",onVisible);
    return () => {alive=false;unsub();window.clearInterval(timer);window.removeEventListener("focus",onVisible);document.removeEventListener("visibilitychange",onVisible);};
  },[]);
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/legacy") return <Suspense fallback={<PortalLoading/>}><ExistingApp /></Suspense>;
  return (
    <Suspense fallback={<JourneyLoading/>}>
      <QTMocChauStandalone role={role} ownerLoginHint={isOwnerEmail(auth.currentUser?.email)} onLogout={async () => { try {await logoutAdminApi();} catch {} await signOut(auth); setRole("guest"); }} renderPortal={(tab: string, navigate: (tab: string) => void) => <Suspense fallback={<PortalLoading/>}><ExistingApp key={tab} embedded portalMode={tab} onNavigatePortal={navigate} onSessionChange={setRole}/></Suspense>} />
    </Suspense>
  );
}
