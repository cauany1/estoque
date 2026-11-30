import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { exportarTabelaPDF } from "@/lib/exportar-pdf";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { api, type ItemLixeiraAPI } from "@/services/api";
import { useStock } from "@/store/stock-context";

export const Route = createFileRoute("/lixeira")({ component: Lixeira });
function dataValor(valor: unknown): number {
  if(typeof valor==="string"){const n=Date.parse(valor);return Number.isFinite(n)?n:0;}
  if (!valor || typeof valor !== "object") return 0;
  const obj = valor as { _seconds?: number; seconds?: number };
  return (obj._seconds ?? obj.seconds ?? 0) * 1000;
}
function Lixeira() {
  const { usuario, sessaoCarregada, atualizarDados } = useStock();
  const [itens, setItens] = useState<ItemLixeiraAPI[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState("");
  const trava=useRef(false); const [erro,setErro]=useState("");
  async function atualizar(inicial=false) { if(inicial)setCarregando(true);try{setItens(await api.listarLixeira());setErro("");}catch(e){setErro(e instanceof Error?e.message:"Erro ao carregar lixeira");}finally{setCarregando(false);}}
  useEffect(()=>{if(!usuario)return;void atualizar(true);const timer=setInterval(()=>{if(!trava.current&&document.visibilityState==="visible")void atualizar();},10000);return()=>clearInterval(timer);},[usuario?.id]);
  async function agir(item: ItemLixeiraAPI, acao: "restaurar" | "excluir") {
    if(trava.current)return;
    if (acao === "excluir" && !window.confirm(`Excluir permanentemente ${item.nome}? Esta ação não poderá ser desfeita.`)) return;
    trava.current=true;setOcupado(`${item.tipo}/${item.id}`);
    try {
      if (acao === "restaurar") await api.restaurarLixeira(item.tipo,item.id);
      else await api.excluirDefinitivo(item.tipo,item.id);
      setItens(atuais=>atuais.filter(i=>i.id!==item.id||i.tipo!==item.tipo));
      toast.success(acao === "restaurar" ? "Item restaurado." : "Item excluído permanentemente.");
      await atualizarDados();
      await atualizar();
    } catch(e) { toast.error(e instanceof Error ? e.message : "Não foi possível concluir a ação"); }
    finally { trava.current=false;setOcupado(""); }
  }
  return <AppShell titulo="Lixeira" sobretitulo="Recupere produtos e fornecedores excluídos durante 30 dias.">
    <section aria-labelledby="titulo-itens-lixeira" className="rounded-xl border bg-card p-5">
      <div className="flex justify-end"><Button variant="outline" onClick={() => exportarTabelaPDF("Itens na Lixeira", ["Nome","Código/CNPJ","Fornecedor","Tipo","Excluído em","Expira em"], itens.map(i=>[i.nome,i.codigo||i.cnpj,i.fornecedorNome,i.tipo === "produtos" ? "Produto" : "Fornecedor",new Date(dataValor(i.excluidoEm)).toLocaleDateString("pt-BR"),new Date(dataValor(i.expiraEm)).toLocaleDateString("pt-BR")]))}>Exportar PDF</Button></div>
      <h2 id="titulo-itens-lixeira" className="mb-2 text-lg font-semibold">Itens excluídos</h2>
      <p className="mb-4 text-sm text-muted-foreground">Após 30 dias, o servidor remove os itens que podem ser excluídos com segurança. Itens com saldo ou vínculos são protegidos.</p>
      {erro&&<div role="alert" className="mb-3 text-crit">{erro} <Button variant="outline" onClick={()=>void atualizar(true)}>Tentar novamente</Button></div>}
      {!sessaoCarregada || carregando ? <p role="status" aria-live="polite">Carregando...</p> : itens.length === 0 ? <p role="status">A lixeira está vazia.</p> :
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Produtos e fornecedores excluídos, com prazo e ações disponíveis</caption><thead><tr className="border-b"><th scope="col" className="p-3">Nome</th><th scope="col" className="p-3">Tipo</th><th scope="col" className="p-3">Excluído em</th><th scope="col" className="p-3">Prazo</th><th scope="col" className="p-3">Ações</th></tr></thead><tbody>
      {itens.map(item => { const fim = dataValor(item.expiraEm); const restante = Math.max(0, Math.ceil((fim - Date.now()) / 86400000)); return <tr className="border-b" key={`${item.tipo}/${item.id}`}><td className="p-3">{item.nome} · {item.codigo || item.cnpj || "—"}{item.fornecedorNome&&<span className="block text-xs text-muted-foreground">{item.fornecedorNome}</span>}</td><td className="p-3">{item.tipo === "produtos" ? "Produto" : "Fornecedor"}</td><td className="p-3">{new Date(dataValor(item.excluidoEm)).toLocaleDateString("pt-BR")}</td><td className="p-3">{item.protegido?"Protegido":`${restante} dia(s)`}</td><td className="flex flex-wrap gap-2 p-3"><Button size="sm" aria-label={`Restaurar ${item.nome}`} disabled={!!ocupado || (restante === 0&&!item.protegido)} onClick={() => agir(item,"restaurar")}>Restaurar</Button><Button size="sm" variant="destructive" aria-label={`Excluir definitivamente ${item.nome}`} title="Excluir" disabled={!!ocupado||item.protegido} onClick={() => agir(item,"excluir")}>Excluir definitivamente</Button></td></tr>; })}
      </tbody></table></div>}
    </section>
  </AppShell>;
}
