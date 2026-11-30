import db from "../config/firebase.js";
import { FieldValue } from "firebase-admin/firestore";
import { falha, saldo, iso } from "./regras.js";
// A retenção é aplicada pelo servidor para não perder o histórico ou quebrar vínculos.
export async function apagarItem(tx,ref,tipo,apenasVencido=false,agora=Date.now()){
 const doc=await tx.get(ref);
 if(!doc.exists||!doc.data().excluidoEm){if(apenasVencido)return false;throw falha(404,"Item não encontrado na Lixeira.");}
 const d=doc.data(), expira=Date.parse(iso(d.prazoLixeira??d.expiraEm)||"");
 if(apenasVencido&&(!Number.isFinite(expira)||expira>agora))return false;
 if(tipo==="produtos"){
   if(saldo(d)!==0)throw falha(409,"Produto com saldo precisa ser restaurado e zerado por movimentação.");
   const ms=await tx.get(db.collection("movimentacoes").where("produtoId","==",ref.id));
   const f=d.fornecedorId?await tx.get(db.collection("fornecedores").doc(d.fornecedorId)):null;
   for(const m of ms.docs){const a=m.data(),patch={};for(const [k,v] of Object.entries({produtoNome:d.nome,produtoCodigo:d.codigo,fornecedorNome:f?.data()?.nome,unidade:d.unidade,categoria:d.categoria}))if(!a[k]&&v)patch[k]=v;if(Object.keys(patch).length)tx.update(m.ref,patch);}
 }else{
   const ps=await tx.get(db.collection("produtos").where("fornecedorId","==",ref.id).limit(1));
   if(!ps.empty)throw falha(409,"Existem produtos vinculados, inclusive na Lixeira.");
 }
 tx.delete(ref);return true;
}
export async function migrarPrazosLixeira(){
 for(const tipo of ["produtos","fornecedores"]){
   const snap=await db.collection(tipo).get();
   for(const d of snap.docs)if(d.data().expiraEm)await db.runTransaction(async tx=>{
     const atual=await tx.get(d.ref), a=atual.data();if(a?.expiraEm)tx.update(d.ref,{prazoLixeira:a.excluidoEm?(a.prazoLixeira??a.expiraEm):null,expiraEm:FieldValue.delete()});
   });
 }
}
export async function limparLixeiraVencida(agora=new Date()){
 let removidos=0,protegidos=0;
 for(const tipo of ["produtos","fornecedores"]){
   const snap=await db.collection(tipo).get();
   for(const doc of snap.docs){
     const d=doc.data();if(!d.excluidoEm||Date.parse(iso(d.prazoLixeira??d.expiraEm)||"")>agora.getTime())continue;
     try{if(await db.runTransaction(tx=>apagarItem(tx,doc.ref,tipo,true,agora.getTime())))removidos++;}
     catch(e){if(e.status===409)protegidos++;else throw e;}
   }
 }
 return {removidos,protegidos};
}
