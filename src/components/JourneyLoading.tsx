import React from "react";
export default function JourneyLoading({compact=false}:{compact?:boolean}){
 return <div role="status" aria-live="polite" className={(compact?"min-h-[35vh]":"min-h-[75vh]")+" flex items-center justify-center px-5 bg-[#fafaf7]"} data-journey-loading>
  <div className="w-full max-w-[260px] text-center space-y-3"><div className="qt-journey-bob"><img src="/qt-journey.svg" alt="" width={320} height={174} className="w-full rounded-3xl"/></div><p className="text-lg font-black text-emerald-950">Mộc Châu, mình đi thôi!</p><p className="text-xs text-stone-600">Đang chuẩn bị hành trình…</p><div aria-hidden="true" className="qt-journey-dots flex justify-center gap-1.5"><i/><i/><i/></div></div>
 </div>
}
