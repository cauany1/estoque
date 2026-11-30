import db from "../config/firebase.js";
import { getMessaging } from "firebase-admin/messaging";
import { ehAlertaEstoque } from "./regras.js";

const dispositivos = db.collection("dispositivosPush");

export async function registrarDispositivo(uid, token) {
  if (typeof token !== "string" || token.length < 30 || token.length > 4096) {
    const erro = new Error("Token de dispositivo inválido."); erro.status = 400; throw erro;
  }
  // Um token não deve ficar associado a duas contas.
  const id = (await import("node:crypto")).createHash("sha256").update(token).digest("hex");
  await dispositivos.doc(id).set({ uid, token, atualizadoEm: new Date() });
}

export async function removerDispositivo(uid, token) {
  const id = (await import("node:crypto")).createHash("sha256").update(token).digest("hex");
  const ref = dispositivos.doc(id);
  const doc = await ref.get();
  if (doc.exists && doc.data().uid === uid) await ref.delete();
}

export async function enviarAvisoEvento(evento) {
  if (!ehAlertaEstoque(evento.tipo)) return;
  const snap=await dispositivos.get();
  const destinos=snap.docs.filter(d=>d.data().uid!==evento.autorUid);
  const title="StockPro — "+evento.tipo;
  const unidade=evento.unidade||"";
  const body=[evento.produtoNome, "Saldo: "+evento.quantidadeAtual+" "+unidade, "Mínimo: "+evento.estoqueMinimo+" "+unidade, evento.autor].filter(Boolean).join(" · ");
  await Promise.allSettled(destinos.map(async destino=>{
    try {
      await getMessaging().send({token:destino.data().token,data:{title,body,id:evento.id,url:"/notificacoes"},webpush:{headers:{TTL:"86400",Urgency:"high"}}});
      console.info("[PUSH] Envio aceito pelo Firebase.");
    } catch(error) {
      if(["messaging/registration-token-not-registered","messaging/invalid-registration-token"].includes(error.code)) await destino.ref.delete();
      else console.warn("[PUSH] Falha:",error.code||error.message);
    }
  }));
}
