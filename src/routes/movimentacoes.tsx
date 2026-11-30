import { CampoData } from "@/components/ui/campo-data";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";

import { exportarTabelaPDF } from "@/lib/exportar-pdf";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TipoBadge } from "@/components/ui/status-badge";
import { Textarea } from "@/components/ui/textarea";
import { formatarData } from "@/lib/estoque";
import { useStock } from "@/store/stock-context";
import type { Movimentacao, TipoMovimentacao } from "@/types";

const buscaSchema = z.object({
  nova: z.enum(["Entrada", "Saída"]).optional(),
  produto: z.string().optional(),
  id: z.string().optional(),
});

export const Route = createFileRoute("/movimentacoes")({
  validateSearch: (s) => buscaSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Movimentações — StockPro" },
      {
        name: "description",
        content: "Registro de entradas e saídas de estoque com histórico completo de operações.",
      },
      { property: "og:title", content: "Movimentações — StockPro" },
      {
        property: "og:description",
        content: "Registro de entradas e saídas de estoque com histórico completo de operações.",
      },
    ],
  }),
  component: MovimentacoesPage,
});

function hojeLocal() {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}

function MovimentacoesPage() {
  const { produtos, movimentacoes, registrarMovimentacao, pode, nomeFornecedor, sessaoCarregada } = useStock();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [detalhe, setDetalhe] = useState<Movimentacao | null>(null);
  const [filtroProduto, setFiltroProduto] = useState("todos");
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");

  const [aberto, setAberto] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const salvandoRef = useRef(false);
  const chaveOperacao = useRef("");
  const [tipo, setTipo] = useState<TipoMovimentacao>("Entrada");
  const [produtoId, setProdutoId] = useState("");
  const [quantidade, setQuantidade] = useState("");
  const [data, setData] = useState(hojeLocal());
  const [observacao, setObservacao] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const [filtroTipo, setFiltroTipo] = useState("todos");

  const historico = useMemo(
    () =>
      [...movimentacoes]
        .filter((m) => {
          if (filtroTipo !== "todos" && m.tipo !== filtroTipo) return false;
          if (filtroProduto !== "todos" && m.produtoId !== filtroProduto) return false;
          const t = new Date(m.data).getTime();
          if (inicio && fim && inicio > fim) return false;
          if (inicio && t < new Date(`${inicio}T00:00`).getTime()) return false;
          if (fim && t > new Date(`${fim}T23:59:59.999`).getTime()) return false;
          return true;
        })
        .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()),
    [filtroTipo, filtroProduto, inicio, fim, movimentacoes],
  );

  const produtoSelecionado = produtos.find((p) => p.id === produtoId);
  const podeRegistrar = pode("movimentacoes:registrar");

  // Ações rápidas vindas do Dashboard/Produtos via parâmetros de URL.
  useEffect(() => {
    if (!sessaoCarregada) return;
    if (!search.nova && !search.id) return;
    if (search.nova && podeRegistrar) abrir(search.nova, search.produto);
    if (search.id) {const existente=movimentacoes.find(m=>m.id===search.id);if(!existente)return;setDetalhe(existente);}
    navigate({ to: "/movimentacoes", search: {}, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.nova, search.id, sessaoCarregada,movimentacoes]);

  function abrir(t: TipoMovimentacao, produtoInicial?: string) {
    chaveOperacao.current=crypto.randomUUID();
    setTipo(t);
    setProdutoId(produtoInicial ?? produtos[0]?.id ?? "");
    setQuantidade("");
    setData(hojeLocal());
    setObservacao("");
    setErro(null);
    setAberto(true);
  }

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (salvandoRef.current) return;
    setErro(null);
    const qtd = Number(quantidade);
    if (!produtoId) return setErro("Selecione um produto.");
    if (!quantidade || Number.isNaN(qtd) || qtd <= 0)
      return setErro("Informe uma quantidade maior que zero.");
    if (!data||data>hojeLocal()) return setErro("Informe uma data válida, não futura.");
    salvandoRef.current = true;
    setSalvando(true);
    try {
      const resultado = await registrarMovimentacao({
        produtoId,
        chaveIdempotencia:chaveOperacao.current || (chaveOperacao.current=crypto.randomUUID()),
        tipo,
        quantidade: qtd,
        data: new Date(`${data}T${new Date().toTimeString().slice(0, 5)}`).toISOString(),
        observacao: observacao.trim() || undefined,
      });
      if (!resultado.ok) {
        setErro(resultado.erro);
        toast.error(resultado.erro);
        return;
      }
      toast.success(tipo === "Entrada" ? "Entrada registrada com sucesso." : "Saída registrada com sucesso.");
      setAberto(false);
    } catch {
      setErro("Não foi possível registrar a movimentação.");
    } finally {
      salvandoRef.current = false;
      setSalvando(false);
    }
  }

  return (
    <AppShell
      sobretitulo="Operação"
      titulo="Movimentações"
      acoes={
        podeRegistrar ? (
          <div className="flex shrink-0 items-center gap-2">
            <Button onClick={() => abrir("Entrada")} className="shrink-0">
              <ArrowDownLeft className="size-4" aria-hidden />
              <span className="hidden sm:inline">Registrar entrada</span>
            </Button>
            <Button onClick={() => abrir("Saída")} variant="outline" className="shrink-0 bg-white/70">
              <ArrowUpRight className="size-4" aria-hidden />
              <span className="hidden sm:inline">Registrar saída</span>
            </Button>
          </div>
        ) : null
      }
    >
      <div className="flex justify-end"><Button variant="outline" onClick={() => exportarTabelaPDF("Histórico de movimentações", ["Data","Código","Produto","Fornecedor","Tipo","Quantidade","Responsável","Observação"], historico.map(m=>[formatarData(m.data),m.produtoCodigo||produtos.find(p=>p.id===m.produtoId)?.codigo,m.produtoNome||produtos.find(p=>p.id===m.produtoId)?.nome||"Produto removido",m.fornecedorNome||nomeFornecedor(produtos.find(p=>p.id===m.produtoId)?.fornecedorId||""),m.tipo,`${m.quantidade} ${m.unidade||produtos.find(p=>p.id===m.produtoId)?.unidade||""}`,m.usuario,m.observacao]))}>Exportar PDF</Button></div>
      {!podeRegistrar && (
        <p className="rounded-xl bg-warn/10 px-4 py-3 text-[0.8125rem] font-medium text-warn">
          Seu perfil permite apenas consultar o histórico de movimentações.
        </p>
      )}

      <section className="glass-panel rounded-2xl p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1.5">
            <Label className="text-[0.75rem]">Tipo</Label>
            <Select value={filtroTipo} onValueChange={setFiltroTipo}>
              <SelectTrigger className="bg-white/80" aria-label="Filtrar por tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas</SelectItem>
                <SelectItem value="Entrada">Somente entradas</SelectItem>
                <SelectItem value="Saída">Somente saídas</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[0.75rem]">Produto</Label>
            <Select value={filtroProduto} onValueChange={setFiltroProduto}>
              <SelectTrigger className="bg-white/80" aria-label="Filtrar por produto">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os produtos</SelectItem>
                {[...new Map([...movimentacoes.filter(m=>!produtos.some(p=>p.id===m.produtoId)).map(m=>[m.produtoId,m] as const)]).values()].map(m=><SelectItem key={m.produtoId} value={m.produtoId}>{m.produtoNome||"Produto removido"} · {m.produtoCodigo||m.produtoId}</SelectItem>)}
                {produtos.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nome} · {p.codigo} · {nomeFornecedor(p.fornecedorId)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mf-inicio" className="text-[0.75rem]">De</Label>
            <CampoData id="mf-inicio" value={inicio} onChange={setInicio} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="mf-fim" className="text-[0.75rem]">Até</Label>
            <CampoData id="mf-fim" value={fim} onChange={setFim} />
          </div>
        </div>
        {inicio&&fim&&inicio>fim&&<p role="alert" className="mt-2 text-crit">A data inicial deve ser anterior ou igual à final.</p>}
      </section>

      <section className="glass-panel overflow-hidden rounded-2xl">
        <div className="border-b border-white/60 px-4 py-3.5 sm:px-5">
          <h2 className="text-sm font-semibold tracking-tight">Histórico de movimentações</h2>
          <p className="text-[0.6875rem] text-muted-foreground">
            Todas as operações registradas no sistema
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-2xl text-left text-sm">
            <thead>
              <tr className="border-b border-white/60 text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground/80">
                <th className="px-4 py-2.5 font-semibold sm:px-5">Data</th>
                <th className="px-4 py-2.5 font-semibold">Produto</th>
                <th className="px-4 py-2.5 font-semibold">Tipo</th>
                <th className="px-4 py-2.5 text-right font-semibold">Quantidade</th>
                <th className="px-4 py-2.5 font-semibold">Usuário</th>
                <th className="px-4 py-2.5 font-semibold sm:px-5">Observação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {historico.map((m) => {
                const produto = produtos.find((p) => p.id === m.produtoId);
                return (
                  <tr
                    key={m.id}
                    tabIndex={0}
                    onClick={() => setDetalhe(m)}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setDetalhe(m); } }}
                    className="cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-700/65 focus-visible:bg-secondary"
                    aria-label={`Ver detalhes da movimentação de ${m.produtoNome||produto?.nome||"produto"}`}
                  >
                    <td className="px-4 py-3 text-[0.8125rem] text-muted-foreground sm:px-5">
                      {formatarData(m.data)}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {m.produtoNome ?? produto?.nome ?? "Produto removido"}
                      <span className="block text-xs text-muted-foreground">{m.produtoCodigo||produto?.codigo||"—"} · {m.fornecedorNome||nomeFornecedor(produto?.fornecedorId||"")}</span>
                    </td>
                    <td className="px-4 py-3">
                      <TipoBadge tipo={m.tipo} />
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono text-[0.8125rem] font-semibold ${
                        m.tipo === "Entrada" ? "text-ok" : "text-foreground"
                      }`}
                    >
                      {m.tipo === "Entrada" ? "+" : "-"}
                      {m.quantidade} {m.unidade||produto?.unidade}
                    </td>
                    <td className="px-4 py-3 text-[0.8125rem] text-muted-foreground">{m.usuario}</td>
                    <td className="px-4 py-3 text-[0.8125rem] text-muted-foreground sm:px-5">
                      {m.observacao ?? "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {historico.length === 0 && (
          <p className="px-5 py-10 text-center text-[0.8125rem] text-muted-foreground">
            Nenhuma movimentação encontrada para os filtros atuais.
          </p>
        )}
      </section>

      <Dialog open={aberto} onOpenChange={(valor) => { if (!salvandoRef.current) setAberto(valor); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{tipo === "Entrada" ? "Registrar entrada" : "Registrar saída"}</DialogTitle>
            <DialogDescription>
              A movimentação atualiza o saldo do produto e fica registrada no histórico.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="mov-produto">Produto *</Label>
              <Select value={produtoId} onValueChange={setProdutoId}>
                <SelectTrigger id="mov-produto" aria-required="true" aria-label="Produto">
                  <SelectValue placeholder="Selecione o produto" />
                </SelectTrigger>
                <SelectContent>
                  {produtos.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nome} · {p.codigo} · {nomeFornecedor(p.fornecedorId)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {produtoSelecionado && (
                <p className="text-[0.75rem] text-muted-foreground">
                  Estoque disponível: {produtoSelecionado.estoqueAtual} {produtoSelecionado.unidade}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="mov-tipo">Tipo de movimentação *</Label>
              <Select value={tipo} onValueChange={(v) => setTipo(v as TipoMovimentacao)}>
                <SelectTrigger id="mov-tipo" aria-required="true" aria-label="Tipo de movimentação">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Entrada">Entrada</SelectItem>
                  <SelectItem value="Saída">Saída</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="qtd">Quantidade *</Label>
                <Input
                  id="qtd"
                  aria-required="true"
                  type="number"
                  min={1}
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="data">Data *</Label>
                <CampoData id="data" required value={data} max={hojeLocal()} onChange={setData} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="obs">Observação</Label>
              <Textarea
                id="obs"
                rows={3}
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex.: ordem de serviço, nota fiscal…"
              />
            </div>

            {erro && (
              <p role="alert" className="rounded-lg bg-crit/10 px-3 py-2 text-[0.8125rem] font-medium text-crit">
                {erro}
              </p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" disabled={salvando} onClick={() => setAberto(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={salvando}>{salvando ? "Registrando..." : `Registrar ${tipo.toLowerCase()}`}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={detalhe !== null} onOpenChange={(a) => !a && setDetalhe(null)}>
        <DialogContent className="sm:max-w-md">
          {detalhe && (() => {
            const produto = produtos.find((p) => p.id === detalhe.produtoId);
            return (
              <>
                <DialogHeader>
                  <DialogTitle>Detalhes da movimentação</DialogTitle>
                  <DialogDescription>Registro #{detalhe.id}</DialogDescription>
                </DialogHeader>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-[0.8125rem]">
                  <dt className="text-muted-foreground">Tipo</dt>
                  <dd><TipoBadge tipo={detalhe.tipo} /></dd>
                  <dt className="text-muted-foreground">Produto</dt>
                  <dd className="font-medium">{`${detalhe.produtoCodigo||produto?.codigo||"—"} · ${detalhe.produtoNome||produto?.nome||"Produto removido"}`}</dd>
                  <dt className="text-muted-foreground">Fornecedor</dt>
                  <dd>{detalhe.fornecedorNome|| (produto?nomeFornecedor(produto.fornecedorId):"Não registrado")}</dd>
                  <dt className="text-muted-foreground">Quantidade</dt>
                  <dd className="font-mono font-semibold">
                    {detalhe.tipo === "Entrada" ? "+" : "-"}
                    {detalhe.quantidade} {detalhe.unidade||produto?.unidade}
                  </dd>
                  <dt className="text-muted-foreground">Data</dt>
                  <dd>{formatarData(detalhe.data)}</dd>{detalhe.registradoEm&&<><dt className="text-muted-foreground">Registrado em</dt><dd>{formatarData(detalhe.registradoEm)}</dd></>}
                  <dt className="text-muted-foreground">Usuário</dt>
                  <dd>{detalhe.usuario}</dd>
                  <dt className="text-muted-foreground">Observação</dt>
                  <dd className="break-words">{detalhe.observacao ?? "—"}</dd>
                  {produto && (
                    <>
                      <dt className="text-muted-foreground">Estoque atual</dt>
                      <dd className="font-mono">{produto.estoqueAtual} {produto.unidade}</dd>
                    </>
                  )}
                </dl>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
