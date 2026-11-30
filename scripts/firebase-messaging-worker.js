import { initializeApp } from "firebase/app";
import { getMessaging, onBackgroundMessage } from "firebase/messaging/sw";
self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("notificationclick",event=>{
 event.notification.close();
 event.waitUntil((async()=>{
   const url=new URL("/notificacoes",self.location.origin).href;
   const pages=await self.clients.matchAll({type:"window",includeUncontrolled:true});
   const page=pages.find(c=>new URL(c.url).origin===self.location.origin);
   if(page){await page.navigate(url);await page.focus();}
   else await self.clients.openWindow(url);
 })());
});
const cfg=Object.fromEntries(new URL(self.location.href).searchParams);
if(cfg.apiKey&&cfg.projectId&&cfg.messagingSenderId&&cfg.appId){
 const messaging=getMessaging(initializeApp(cfg));
 onBackgroundMessage(messaging,async payload=>{
   const data=payload.data||payload.notification||{};
   if(!["StockPro — Produto atingiu o estoque mínimo","StockPro — Estoque baixo","StockPro — Produto sem estoque"].includes(data.title))return;
   await self.registration.showNotification(data.title||"StockPro",{body:data.body||"Há uma atualização no estoque.",tag:data.id||undefined,icon:"/favicon.ico",data:{url:"/notificacoes"}});
 });
}
