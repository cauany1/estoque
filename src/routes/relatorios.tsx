import { CampoData } from "@/components/ui/campo-data";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Printer } from "lucide-react";
import { baixarCsv } from "@/lib/csv";
import { calcularConsumo, sugerirEstoqueMinimo } from "@/lib/consumo";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { exportarTabelaPDF } from "@/lib/exportar-pdf";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge, TipoBadge } from "@/components/ui/status-badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatarData, statusDoProduto } from "@/lib/estoque";
import { useStock } from "@/store/stock-context";

export const Route = createFileRoute("/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios — StockPro" },
      {
        name: "description",
        content:
          "Relatórios gerenciais: estoque crítico, produtos sem estoque, giro e histórico de movimentações.",
      },
      { property: "og:title", content: "Relatórios — StockPro" },
      {
        property: "og:description",
        content: "Relatórios gerenciais de estoque crítico, giro e histórico de movimentações.",
      },
    ],
  }),
  component: RelatoriosPage,
});

function RelatoriosPage() {
  const { produtos, movimentacoes, nomeFornecedor, definirEstoqueMinimo, pode } = useStock();

  const [prazoReposicao, setPrazoReposicao] = useState(7);
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [categoria, setCategoria] = useState("todas");
  const [produtoFiltro, setProdutoFiltro] = useState("todos");
  const [tipoFiltro, setTipoFiltro] = useState("todos");
  const [aba, setAba] = useState("criticos");

  const movimentacoesFiltradas = useMemo(() => {
    return movimentacoes
      .filter((m) => {
        const produto = produtos.find((p) => p.id === m.produtoId);
        const dataM = new Date(m.data).getTime();
        if (inicio && fim && inicio > fim) return false;
          if (inicio && dataM < new Date(`${inicio}T00:00`).getTime()) return false;
        if (fim && dataM > new Date(`${fim}T23:59:59.999`).getTime()) return false;
        if (categoria !== "todas" && (m.categoria||produto?.categoria) !== categoria) return false;
        if (produtoFiltro !== "todos" && m.produtoId !== produtoFiltro) return false;
        if (tipoFiltro !== "todos" && m.tipo !== tipoFiltro) return false;
        return true;
      })
      .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime());
  }, [categoria, fim, inicio, movimentacoes, produtoFiltro, produtos, tipoFiltro]);

  const produtosFiltrados = produtos.filter(
    (p) =>
      (categoria === "todas" || p.categoria === categoria) &&
      (produtoFiltro === "todos" || p.id === produtoFiltro),
  );
  const criticos = produtosFiltrados.filter((p) => ["Estoque baixo","Estoque mínimo"].includes(statusDoProduto(p)));
  const semEstoque = produtosFiltrados.filter((p) => statusDoProduto(p) === "Sem estoque");

  const giro = useMemo(() => {
    return produtosFiltrados
      .map((p) => {
        const saidas = movimentacoesFiltradas
          .filter((m) => m.produtoId === p.id && m.tipo === "Saída")
          .reduce((s, m) => s + m.quantidade, 0);
        const entradas = movimentacoesFiltradas
          .filter((m) => m.produtoId === p.id && m.tipo === "Entrada")
          .reduce((s, m) => s + m.quantidade, 0);
        const base = Math.max(1, p.estoqueAtual);
        return { produto: p, saidas, entradas, indice: Number((saidas / base).toFixed(2)) };
      })
      .sort((a, b) => b.saidas + b.entradas - (a.saidas + a.entradas));
  }, [movimentacoesFiltradas, produtosFiltrados]);

  function exportar(formato:"csv"|"pdf"="csv") {
    const data = new Date().toISOString().slice(0, 10);
    const linhaProduto = (p: (typeof produtos)[number]) => [
      p.codigo, p.nome, p.categoria, nomeFornecedor(p.fornecedorId), p.unidade,
      p.estoqueAtual, p.estoqueMinimo, p.estoqueAtual - p.estoqueMinimo, statusDoProduto(p),
    ];
    const cabProduto = ["Código", "Produto", "Categoria", "Fornecedor", "Unidade", "Estoque atual", "Estoque mínimo", "Diferença", "Status"];
    let linhas: Array<Array<string | number>>;
    let cab: string[];
    if (aba === "criticos") { cab = cabProduto; linhas = criticos.map(linhaProduto); }
    else if (aba === "sem-estoque") { cab = cabProduto; linhas = semEstoque.map(linhaProduto); }
    else if (aba === "minimo") { cab = cabProduto; linhas = produtosFiltrados.map(linhaProduto); }
    else if (aba === "giro") {
      cab = ["Código", "Produto", "Entradas", "Saídas", "Estoque atual", "Índice de giro"];
      linhas = giro.map((g) => [g.produto.codigo, g.produto.nome, g.entradas, g.saidas, g.produto.estoqueAtual, g.indice]);
    } else {
      cab = ["Data", "Código", "Produto", "Fornecedor", "Tipo", "Quantidade", "Unidade", "Usuário", "Observação"];
      linhas = movimentacoesFiltradas.map((m) => [
        formatarData(m.data), m.produtoCodigo ?? produtos.find(p=>p.id===m.produtoId)?.codigo ?? "", m.produtoNome ?? produtos.find((p) => p.id === m.produtoId)?.nome ?? "Produto removido",
        m.fornecedorNome ?? nomeFornecedor(produtos.find(p=>p.id===m.produtoId)?.fornecedorId??""), m.tipo, m.quantidade, m.unidade??produtos.find(p=>p.id===m.produtoId)?.unidade??"", m.usuario, m.observacao ?? "",
      ]);
    }
    if(inicio&&fim&&inicio>fim){toast.error("Corrija o período selecionado.");return;}
    if(formato==="pdf"){const titulos:Record<string,string>={criticos:"Estoque crítico", "sem-estoque":"Sem estoque",minimo:"Estoque mínimo",giro:"Giro de estoque",historico:"Histórico de movimentações"};exportarTabelaPDF(titulos[aba]??"Relatório",cab,linhas,`Categoria: ${categoria} · Produto: ${produtoFiltro==="todos"?"Todos":produtos.find(p=>p.id===produtoFiltro)?.nome||"Produto removido"} · ${aba==="historico"||aba==="giro"?`Período: ${inicio||"sem início"} a ${fim||"sem fim"} · Tipo: ${tipoFiltro}`:"Situação atual do estoque"}`);return;}
    if (linhas.length === 0) {
      toast.error("Não há dados para exportar com os filtros atuais.");
      return;
    }
    baixarCsv(`stockpro-${aba}-${data}`, cab, linhas);
    toast.success("Relatório exportado em CSV.");
  }

  function limparFiltros() {
    setInicio(""); setFim(""); setCategoria("todas"); setProdutoFiltro("todos"); setTipoFiltro("todos");
    toast.success("Filtros limpos.");
  }

  if (!pode("relatorios:ver")) {
    return (
      <AppShell sobretitulo="Gestão" titulo="Relatórios">
        <p className="rounded-xl bg-warn/10 px-4 py-3 text-[0.8125rem] font-medium text-warn">
          Seu perfil não tem acesso aos relatórios.
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell
      sobretitulo="Gestão"
      titulo="Relatórios"
      acoes={
        <div className="flex shrink-0 gap-2">
        <Button onClick={()=>exportar("pdf")} variant="outline" className="shrink-0 bg-white/70">
          <Printer className="size-4" aria-hidden />
          <span className="hidden sm:inline">Exportar PDF</span>
        </Button>
        <Button onClick={()=>exportar("csv")} className="shrink-0">
          <Download className="size-4" aria-hidden />
          <span className="hidden sm:inline">Exportar CSV</span>
        </Button>
        </div>
      }
    >
      {inicio&&fim&&inicio>fim&&<p role="alert" className="text-crit">A data inicial deve ser anterior ou igual à final.</p>}
      <section className="glass-panel rounded-2xl p-4 mb-4" aria-labelledby="consumo-titulo">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="consumo-titulo" className="text-sm font-semibold">Consumo médio e estoque mínimo sugerido</h2><Button variant="outline" size="sm" onClick={()=>exportarTabelaPDF("Consumo médio e estoque mínimo sugerido",["Código","Produto","Fornecedor","Unidade","Saídas 30 dias","Média/dia","Mínimo sugerido","Mínimo atual"],produtosFiltrados.map(p=>{const c=calcularConsumo(movimentacoes,p.id);return [p.codigo,p.nome,nomeFornecedor(p.fornecedorId),p.unidade,c.total,c.mediaDiaria.toFixed(2),sugerirEstoqueMinimo(c.mediaDiaria,prazoReposicao),p.estoqueMinimo];}),`Prazo de reposição: ${prazoReposicao} dias · Margem de segurança: 20%`)}>Exportar consumo em PDF</Button></div>
        <p className="mt-1 text-xs text-muted-foreground">Cálculo estimado com as saídas dos últimos 30 dias, prazo de reposição e margem de segurança de 20%. Não altera automaticamente o estoque mínimo.</p>
        <div className="mt-3 flex items-center gap-2">
          <Label htmlFor="prazo-reposicao">Prazo de reposição (dias)</Label>
          <Input id="prazo-reposicao" className="w-24" type="number" min="1" max="365" value={prazoReposicao} onChange={e => setPrazoReposicao(Math.max(1, Math.min(365, Number(e.target.value) || 1)))} />
        </div>
        <div className="mt-3 max-h-64 overflow-auto">
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b"><th className="p-2">Produto</th><th className="p-2">Saídas (30 dias)</th><th className="p-2">Média/dia</th><th className="p-2">Mínimo sugerido</th><th className="p-2">Mínimo atual</th></tr></thead>
            <tbody>{produtosFiltrados.map(p => {
              const consumo = calcularConsumo(movimentacoes, p.id);
              const sugestao = sugerirEstoqueMinimo(consumo.mediaDiaria, prazoReposicao);
              return <tr key={p.id} className="border-b"><td className="p-2">{p.nome}</td><td className="p-2">{consumo.total}</td><td className="p-2">{consumo.mediaDiaria.toFixed(2)}</td><td className="p-2">{sugestao}</td><td className="p-2">{p.estoqueMinimo}</td></tr>;
            })}</tbody>
          </table>
        </div>
      </section>
      <section className="glass-panel print-hide rounded-2xl p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight">Filtros</h2>
          <Button variant="ghost" size="sm" onClick={limparFiltros}>Limpar filtros</Button>
        </div>
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-5">
          <div className="space-y-1.5">
            <Label htmlFor="inicio" className="text-[0.75rem]">
              Início do período
            </Label>
            <CampoData id="inicio" value={inicio} onChange={setInicio} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="fim" className="text-[0.75rem]">
              Fim do período
            </Label>
            <CampoData id="fim" value={fim} onChange={setFim} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-[0.75rem]">Categoria</Label>
            <Select value={categoria} onValueChange={setCategoria}>
              <SelectTrigger className="bg-white/80" aria-label="Categoria">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas</SelectItem>
                {[...new Set(produtos.map(p=>p.categoria).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR")).map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[0.75rem]">Produto</Label>
            <Select value={produtoFiltro} onValueChange={setProdutoFiltro}>
              <SelectTrigger className="bg-white/80" aria-label="Produto">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                {produtos.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label className="text-[0.75rem]">Tipo de movimentação</Label>
            <Select value={tipoFiltro} onValueChange={setTipoFiltro}>
              <SelectTrigger className="bg-white/80" aria-label="Tipo de movimentação">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas</SelectItem>
                <SelectItem value="Entrada">Entradas</SelectItem>
                <SelectItem value="Saída">Saídas</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </section>

      <Tabs value={aba} onValueChange={setAba}>
        <TabsList className="flex-wrap bg-white/70">
          <TabsTrigger value="criticos">Estoque crítico</TabsTrigger>
          <TabsTrigger value="sem-estoque">Sem estoque</TabsTrigger>
          <TabsTrigger value="giro">Giro de estoque</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
          <TabsTrigger value="minimo">Estoque mínimo</TabsTrigger>
        </TabsList>

        <TabsContent value="criticos" className="mt-4">
          <ListaProdutos
            titulo="Produtos com estoque crítico"
            descricao="Itens com estoque atual menor ou igual ao estoque mínimo"
            produtos={criticos}
            nomeFornecedor={nomeFornecedor}
          />
        </TabsContent>

        <TabsContent value="sem-estoque" className="mt-4">
          <ListaProdutos
            titulo="Produtos sem estoque"
            descricao="Itens zerados que exigem reposição imediata"
            produtos={semEstoque}
            nomeFornecedor={nomeFornecedor}
          />
        </TabsContent>

        <TabsContent value="giro" className="mt-4">
          <section className="glass-panel overflow-hidden rounded-2xl">
            <div className="border-b border-white/60 px-4 py-3.5 sm:px-5">
              <h2 className="text-sm font-semibold tracking-tight">
                Giro de estoque e produtos mais movimentados
              </h2>
              <p className="text-[0.6875rem] text-muted-foreground">
                Índice calculado por saídas sobre o estoque atual no período filtrado
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-2xl text-left text-sm">
                <thead>
                  <tr className="border-b border-white/60 text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground/80">
                    <th className="px-4 py-2.5 font-semibold sm:px-5">Produto</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Entradas</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Saídas</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Estoque atual</th>
                    <th className="px-4 py-2.5 text-right font-semibold sm:px-5">Índice de giro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {giro.map(({ produto, entradas, saidas, indice }) => (
                    <tr key={produto.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-700/65">
                      <td className="px-4 py-3 font-medium sm:px-5">{produto.nome}</td>
                      <td className="px-4 py-3 text-right font-mono text-[0.8125rem] text-ok">{entradas}</td>
                      <td className="px-4 py-3 text-right font-mono text-[0.8125rem]">{saidas}</td>
                      <td className="px-4 py-3 text-right font-mono text-[0.8125rem]">
                        {produto.estoqueAtual}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[0.8125rem] font-semibold sm:px-5">
                        {indice}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </TabsContent>

        <TabsContent value="historico" className="mt-4">
          <section className="glass-panel overflow-hidden rounded-2xl">
            <div className="border-b border-white/60 px-4 py-3.5 sm:px-5">
              <h2 className="text-sm font-semibold tracking-tight">Histórico de movimentações</h2>
              <p className="text-[0.6875rem] text-muted-foreground">
                {movimentacoesFiltradas.length} registro(s) no período filtrado
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-2xl text-left text-sm">
                <thead>
                  <tr className="border-b border-white/60 text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground/80">
                    <th className="px-4 py-2.5 font-semibold sm:px-5">Data</th>
                    <th className="px-4 py-2.5 font-semibold">Produto</th>
                    <th className="px-4 py-2.5 font-semibold">Tipo</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Qtd</th>
                    <th className="px-4 py-2.5 font-semibold sm:px-5">Usuário</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {movimentacoesFiltradas.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-700/65">
                      <td className="px-4 py-3 text-[0.8125rem] text-muted-foreground sm:px-5">
                        {formatarData(m.data)}
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {m.produtoNome ?? produtos.find((p) => p.id === m.produtoId)?.nome ?? "Produto removido"}
                      </td>
                      <td className="px-4 py-3">
                        <TipoBadge tipo={m.tipo} />
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[0.8125rem]">{m.quantidade} {m.unidade||produtos.find(p=>p.id===m.produtoId)?.unidade}</td>
                      <td className="px-4 py-3 text-[0.8125rem] text-muted-foreground sm:px-5">
                        {m.usuario}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {movimentacoesFiltradas.length === 0 && (
              <p className="px-5 py-10 text-center text-[0.8125rem] text-muted-foreground">
                Nenhuma movimentação encontrada para os filtros selecionados.
              </p>
            )}
          </section>
        </TabsContent>

        <TabsContent value="minimo" className="mt-4">
          <section className="glass-panel overflow-hidden rounded-2xl">
            <div className="border-b border-white/60 px-4 py-3.5 sm:px-5">
              <h2 className="text-sm font-semibold tracking-tight">Configuração de estoque mínimo</h2>
              <p className="text-[0.6875rem] text-muted-foreground">
                Compare estoque atual, mínimo e diferença. Produtos com diferença menor ou igual a
                zero são considerados críticos.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-2xl text-left text-sm">
                <thead>
                  <tr className="border-b border-white/60 text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground/80">
                    <th className="px-4 py-2.5 font-semibold sm:px-5">Produto</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Estoque atual</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Estoque mínimo</th>
                    <th className="px-4 py-2.5 text-right font-semibold">Diferença</th>
                    <th className="px-4 py-2.5 font-semibold sm:px-5">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/5">
                  {produtosFiltrados.map((p) => {
                    const diferenca = p.estoqueAtual - p.estoqueMinimo;
                    return (
                      <tr key={p.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-700/65">
                        <td className="px-4 py-3 font-medium sm:px-5">{p.nome}</td>
                        <td className="px-4 py-3 text-right font-mono text-[0.8125rem]">
                          {p.estoqueAtual}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {pode("estoque-minimo:definir") ? (
                            <Input
                              type="number"
                              min={0}
                              key={p.id+":"+p.estoqueMinimo}
                              defaultValue={p.estoqueMinimo}
                              aria-label={`Estoque mínimo de ${p.nome}`}
                              className="ml-auto h-8 w-24 bg-white/80 text-right font-mono text-[0.8125rem]"
                              onBlur={async (e) => {
                                const campo = e.currentTarget;
                                const valor = Number(campo.value);
                                if (valor === p.estoqueMinimo) return;
                                const r = await definirEstoqueMinimo(p.id, valor);
                                if (r.ok) toast.success("Estoque mínimo atualizado com sucesso.");
                                else {
                                  toast.error(r.erro);
                                  campo.value = String(p.estoqueMinimo);
                                }
                              }}
                            />
                          ) : (
                            <span className="font-mono text-[0.8125rem]">{p.estoqueMinimo}</span>
                          )}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono text-[0.8125rem] font-semibold ${
                            diferenca <= 0 ? "text-crit" : "text-foreground"
                          }`}
                        >
                          {diferenca}
                        </td>
                        <td className="px-4 py-3 sm:px-5">
                          <StatusBadge status={statusDoProduto(p)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </TabsContent>
      </Tabs>
    </AppShell>
  );
}

function ListaProdutos({
  titulo,
  descricao,
  produtos,
  nomeFornecedor,
}: {
  titulo: string;
  descricao: string;
  produtos: Array<{
    id: string;
    nome: string;
    codigo: string;
    unidade: string;
    estoqueAtual: number;
    estoqueMinimo: number;
    fornecedorId: string;
  }>;
  nomeFornecedor: (id: string) => string;
}) {
  return (
    <section className="glass-panel overflow-hidden rounded-2xl">
      <div className="border-b border-white/60 px-4 py-3.5 sm:px-5">
        <h2 className="text-sm font-semibold tracking-tight">{titulo}</h2>
        <p className="text-[0.6875rem] text-muted-foreground">{descricao}</p>
      </div>
      {produtos.length === 0 ? (
        <p className="px-5 py-10 text-center text-[0.8125rem] text-muted-foreground">
          Nenhum produto nesta condição no momento.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-2xl text-left text-sm">
            <thead>
              <tr className="border-b border-white/60 text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground/80">
                <th className="px-4 py-2.5 font-semibold sm:px-5">Código</th>
                <th className="px-4 py-2.5 font-semibold">Produto</th>
                <th className="px-4 py-2.5 font-semibold">Fornecedor</th>
                <th className="px-4 py-2.5 text-right font-semibold">Atual</th>
                <th className="px-4 py-2.5 text-right font-semibold">Mínimo</th>
                <th className="px-4 py-2.5 font-semibold sm:px-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {produtos.map((p) => (
                <tr key={p.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-700/65">
                  <td className="px-4 py-3 font-mono text-[0.8125rem] text-muted-foreground sm:px-5">
                    {p.codigo}
                  </td>
                  <td className="px-4 py-3 font-medium">{p.nome}</td>
                  <td className="px-4 py-3 text-muted-foreground">{nomeFornecedor(p.fornecedorId)}</td>
                  <td className="px-4 py-3 text-right font-mono text-[0.8125rem]">{p.estoqueAtual}</td>
                  <td className="px-4 py-3 text-right font-mono text-[0.8125rem] text-muted-foreground">
                    {p.estoqueMinimo}
                  </td>
                  <td className="px-4 py-3 sm:px-5">
                    <StatusBadge status={statusDoProduto(p)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
