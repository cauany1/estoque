import { getMessaging, getToken, deleteToken, isSupported, onMessage } from "firebase/messaging";
import { getApp } from "firebase/app";
import { api } from "@/services/api";
import { auth } from "@/lib/firebase";
import { toast } from "sonner";
const desativado = "stockpro-push-desativado";
const tokenKey = () => "stockpro-push-token:"+auth.currentUser?.uid;
async function workerAtivo() {
  const options=getApp().options;
  const query=new URLSearchParams(Object.entries(options).filter(([,v])=>typeof v==="string") as [string,string][]);
  const worker=await navigator.serviceWorker.register("/firebase-messaging-sw.js?"+query.toString(),{scope:"/",updateViaCache:"none"});
  await worker.update().catch(()=>{});
  if(worker.installing||worker.waiting){
    const installing=worker.installing||worker.waiting!;
    await new Promise<void>((resolve,reject)=>{
      const timer=window.setTimeout(()=>reject(new Error("O serviço de notificações demorou para iniciar. Tente novamente.")),15000);
      const conferir=()=>{if(installing.state==="activated"){clearTimeout(timer);resolve();}else if(installing.state==="redundant"){clearTimeout(timer);reject(new Error("Não foi possível atualizar o serviço de notificações."));}};
      installing.addEventListener("statechange",conferir);conferir();
    });
  }
  if(!worker.active)await navigator.serviceWorker.ready;
  return worker;
}
async function inscrever() {
  const vapidKey=import.meta.env.VITE_FIREBASE_VAPID_KEY;
  if(!vapidKey)throw new Error("Configure VITE_FIREBASE_VAPID_KEY no .env.local.");
  if(!await isSupported()||!("serviceWorker" in navigator))throw new Error("Este navegador não suporta notificações push.");
  const worker=await workerAtivo();
  const token=await getToken(getMessaging(getApp()),{vapidKey,serviceWorkerRegistration:worker});
  if(!token)throw new Error("Não foi possível gerar o token de notificações.");
  const anterior=localStorage.getItem(tokenKey());
  await api.registrarDispositivo(token);
  if(anterior&&anterior!==token)await api.removerDispositivo(anterior).catch(()=>{});
  localStorage.setItem(tokenKey(),token);
  return token;
}
export async function ativarPush() {
  if(typeof Notification==="undefined"||!await isSupported())throw new Error("Este navegador não suporta push.");
  if(await Notification.requestPermission()!=="granted")throw new Error("Permita notificações nas configurações do navegador.");
  const token=await inscrever();
  localStorage.removeItem(desativado);
  return token;
}
export async function desativarPush(guardarPreferencia=true) {
  if(guardarPreferencia)localStorage.setItem(desativado,"1");
  const token=localStorage.getItem(tokenKey());
  if(token)await api.removerDispositivo(token);
  if(await isSupported()){
    const messaging=getMessaging(getApp());
    if(!token&&typeof Notification!=="undefined"&&Notification.permission==="granted"&&import.meta.env.VITE_FIREBASE_VAPID_KEY){
      const antigo=await getToken(messaging,{vapidKey:import.meta.env.VITE_FIREBASE_VAPID_KEY,serviceWorkerRegistration:await workerAtivo()});
      if(antigo)await api.removerDispositivo(antigo);
    }
    await deleteToken(messaging);
  }
  localStorage.removeItem(tokenKey());
}
export async function verificarPushAtivo(): Promise<boolean>{
  if(localStorage.getItem(desativado)==="1"||typeof Notification==="undefined"||Notification.permission!=="granted"||!import.meta.env.VITE_FIREBASE_VAPID_KEY||!await isSupported())return false;
  await inscrever();return true;
}
export async function ouvirPush(atualizar:()=>void){
  if(!await isSupported())return ()=>{};
  return onMessage(getMessaging(getApp()),payload=>{
    const data=payload.data||payload.notification||{};
    const title=data.title||"StockPro", body=data.body||"Há uma atualização no estoque.";
    atualizar();
    if(!["StockPro — Produto atingiu o estoque mínimo","StockPro — Estoque baixo","StockPro — Produto sem estoque"].includes(title))return;
    if(localStorage.getItem(desativado)==="1")return;
    toast.info(title,{description:body});
    // Em primeiro plano o SDK entrega à página, não ao onBackgroundMessage.
    void navigator.serviceWorker.ready.then(worker=>worker.showNotification(title,{body,icon:"/favicon.ico",tag:payload.data?.["id"]||"stockpro"})).catch(()=>{});
  });
}
