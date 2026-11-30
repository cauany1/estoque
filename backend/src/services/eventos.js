import db from "../config/firebase.js";
import { nivel, saldo, ehAlertaEstoque } from "./regras.js";
import { enviarAvisoEvento } from "./notificacoesPush.js";
export const eventos = db.collection("eventosStock");
export function evento(tx, usuario, tipo, dados = {}) {
  const ref=eventos.doc();
  const item={...dados,tipo,data:new Date().toISOString(),autor:usuario?.name||usuario?.email||"Sistema",autorUid:usuario?.uid||""};
  tx.create(ref,item);
  return {id:ref.id,...item};
}
export function eventoProduto(tx, usuario, tipo, id, p, anterior=null, mensagem="") {
  const info={produtoId:id,produtoNome:p.nome,quantidadeAtual:saldo(p),estoqueMinimo:Number(p.estoqueMinimo??0),unidade:p.unidade||"un",mensagem};
  // Eventos operacionais continuam sustentando a revisão/sincronização de todas as telas.
  // Eles não são exibidos como alertas nem enviados por push.
  const lista=[evento(tx,usuario,tipo,info)];
  const atual=nivel(p), antes=anterior?nivel(anterior):null;
  // Uma ocorrência por alteração relevante que resulte em saldo crítico:
  // inclusive uma nova retirada que deixe o saldo ainda abaixo do mínimo.
  const saldoMudou=anterior!==null && saldo(p)!==saldo(anterior);
  if(ehAlertaEstoque(atual) && (atual!==antes || saldoMudou)) {
    const descricao=atual==="Produto sem estoque"?"Produto zerado. Reposição necessária.":atual==="Produto atingiu o estoque mínimo"?"O produto atingiu o mínimo. Planeje a reposição.":"Estoque abaixo do mínimo. Reposição necessária.";
    lista.push(evento(tx,usuario,atual,{...info,mensagem:descricao}));
  }
  return lista;
}
export function enviarEventos(lista=[]) {
  for(const e of lista.filter(e=>ehAlertaEstoque(e.tipo))) {
    void enviarAvisoEvento(e).catch(err=>console.warn("[PUSH]",err.code||err.message));
  }
}
