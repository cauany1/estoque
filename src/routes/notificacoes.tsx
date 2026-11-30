import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BellOff, Check, ExternalLink } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { corDoStatus } from "@/lib/estoque";
import { useStock } from "@/store/stock-context";
export const Route=createFileRoute("/notificacoes")({head:()=>({meta:[{title:"Notificações — StockPro"}]}),component:NotificacoesPage});
function NotificacoesPage(){
 const {notificacoes,produtoPorId,marcarNotificacaoLida,marcarTodasLidas,alertasSistema}=useStock();
 const [filtro,setFiltro]=useState("todas"),[ocupado,setOcupado]=useState(false);
 const naoLidas=notificacoes.filter(n=>!n.lida).length;
 const lista=notificacoes.filter(n=>filtro==="todas"||(filtro==="lidas"?n.lida:!n.lida)).sort((a,b)=>(b.data||"").localeCompare(a.data||"")||b.id.localeCompare(a.id));
 async function ler(id?:string){if(ocupado)return;setOcupado(true);try{if(id)await marcarNotificacaoLida(id);else await marcarTodasLidas();}finally{setOcupado(false);}}
 return <AppShell sobretitulo="Alertas" titulo="Notificações" acoes={naoLidas>0?<Button variant="outline" disabled={ocupado} onClick={()=>void ler()}><Check aria-hidden className="size-4"/>Marcar todas como lidas</Button>:null}>
 <section className="glass-panel rounded-2xl p-4 space-y-3">
 <p className="text-sm text-muted-foreground">{alertasSistema?"Alertas internos ativos. Avisos de estoque mínimo, abaixo do mínimo e zerado.":"Alertas internos pausados. O histórico anterior continua disponível; novos eventos não serão acrescentados enquanto a preferência estiver desativada."}</p>
 <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar notificações">{([["todas","Todas"],["nao-lidas","Não lidas"],["lidas","Lidas"]] as const).map(([v,n])=><Button key={v} aria-pressed={filtro===v} variant={filtro===v?"default":"outline"} onClick={()=>setFiltro(v)}>{n}</Button>)}</div>
 </section>
 {lista.length===0?<section className="glass-panel flex flex-col items-center gap-2 rounded-2xl px-6 py-14 text-center"><BellOff aria-hidden/><p role="status">Nenhuma notificação para este filtro.</p></section>:
 <section className="space-y-2" aria-label="Histórico de notificações">{lista.map(n=>{
  const produto=n.produtoId?produtoPorId(n.produtoId):undefined;
  const cor=n.tipo==="Produto sem estoque"?corDoStatus("Sem estoque"):n.tipo==="Produto atingiu o estoque mínimo"?corDoStatus("Estoque mínimo"):n.tipo==="Estoque baixo"?corDoStatus("Estoque baixo"):corDoStatus("Estoque baixo");
  const descricao=n.origem==="diagnostico"?"Situação identificada na atualização do sistema. Data original da ocorrência indisponível.":n.mensagem|| (n.tipo==="Produto sem estoque"?"Produto zerado. Reposição necessária.":n.tipo==="Produto atingiu o estoque mínimo"?"O produto atingiu o mínimo. Planeje a reposição.":n.tipo==="Estoque baixo"?"Estoque abaixo do mínimo.": "");
  return <article key={n.id} className="glass-panel flex flex-wrap items-center gap-3 rounded-2xl p-4">
   <span className={`size-2.5 rounded-full ${cor.ponto}`} aria-hidden/>
   <div className="min-w-0 flex-1 [overflow-wrap:anywhere]"><div className="flex flex-wrap items-center gap-2"><p className="font-semibold">{n.produtoNome||produto?.nome||"StockPro"}</p><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cor.fundo} ${cor.texto}`}>{n.tipo}</span><span className="text-xs text-muted-foreground">{n.lida?"Lida":"Não lida"}</span></div>
    <p className="mt-1 text-xs text-muted-foreground">{n.quantidadeAtual!==undefined?`Quantidade atual: ${n.quantidadeAtual} · Mínimo: ${n.estoqueMinimo} · `:""}{n.origem==="diagnostico"?"Identificado em ":""}{n.data?new Date(n.data).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit"}):"Data indisponível"}{n.autor?` · ${n.autor}`:""}</p>
    {descricao&&<p className={`mt-1 text-sm ${cor.texto}`}>{descricao}</p>}
   </div>
   <div className="flex flex-wrap gap-2">{produto&&<Button variant="ghost" size="sm" asChild><Link to="/produtos" search={{id:produto.id}}><ExternalLink aria-hidden className="size-4"/>Ver produto</Link></Button>}{!n.lida&&<Button variant="outline" size="sm" disabled={ocupado} onClick={()=>void ler(n.id)}><Check aria-hidden className="size-4"/>Marcar como lida</Button>}</div>
  </article>;
 })}</section>}
 </AppShell>;
}
