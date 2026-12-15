import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {Analytics} from '@vercel/analytics/react';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Analytics beforeSend={event=>{try{const u=new URL(event.url);if(/^\/(admin|member|api|legacy|tai-khoan)(\/|$)/i.test(u.pathname)||["#account","#admin"].includes(u.hash))return null;u.search="";u.hash="";return {...event,url:u.href};}catch{return null;}}} />
  </StrictMode>,
);
