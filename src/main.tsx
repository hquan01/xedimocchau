import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {Analytics} from '@vercel/analytics/react';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Analytics beforeSend={event=>{try{const u=new URL(event.url);if(/^\/(admin|member|api|legacy|tai-khoan)(\/|$)/i.test(u.pathname)||["#account","#admin"].includes(u.hash))return null;// Map only known public SPA screens to aggregate paths; never send query values or user data.
    if(u.pathname==="/"){
      const paths:Record<string,string>={"#booking":"/dat-ve","#explore":"/kham-pha","#travel_plan":"/travel-plan","#guide":"/cam-nang","#map":"/ban-do-du-lich","#review":"/review","#trust_check":"/check-uy-tin"};
      const categories:Record<string,string>={food:"an-gi",play:"choi-gi",stay:"o-dau",transport:"di-bang-gi",shopping:"mua-gi",combo:"combo-du-lich"};
      const cat=u.searchParams.get("explore")||"";
      if(u.hash==="#explore"&&Object.hasOwn(categories,cat))u.pathname="/kham-pha/"+categories[cat];else if(Object.hasOwn(paths,u.hash))u.pathname=paths[u.hash];
    }
    u.search="";u.hash="";return {...event,url:u.href};}catch{return null;}}} />
  </StrictMode>,
);
