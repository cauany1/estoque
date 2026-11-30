import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, Plus } from "lucide-react";
import { useMemo } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { Button } from "@/components/ui/button";
import { StatusBadge, TipoBadge } from "@/components/ui/status-badge";
import { formatarData, statusDoProduto } from "@/lib/estoque";
import { useStock } from "@/store/stock-context";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard de estoque — StockPro" },
      {
        name: "description",
        content:
          "Visão geral do estoque: totais, alertas críticos, entradas e saídas e movimentações recentes.",
      },
      { property: "og:title", content: "Dashboard de estoque — StockPro" },
      {
        property: "og:description",
        content: "Visão geral do estoque com totais, alertas críticos e movimentações recentes.",
      },
    ],
  }),
  component: DashboardPage,
});

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function DashboardPage() {
  const { produtos, fornecedores, movimentacoes, nomeFornecedor, pode } = useStock();
  const navigate = useNavigate();

  const criticos = produtos.filter((p) => statusDoProduto(p) !== "Normal");
  const baixo = produtos.filter((p) => statusDoProduto(p) === "Estoque baixo");
  const minimo = produtos.filter(p=>statusDoProduto(p)==="Estoque mínimo");
  const semEstoque = produtos.filter((p) => statusDoProduto(p) === "Sem estoque");

  const trintaDias = useMemo(() => {
    const limite = Date.now() - 30 * 86400000;
    const recentes = movimentacoes.filter((m) => new Date(m.data).getTime() >= limite);
    return {
      entradas: recentes.filter((m) => m.tipo === "Entrada").length,
      saidas: recentes.filter((m) => m.tipo === "Saída").length,
    };
  }, [movimentacoes]);

  const serieSemanal = useMemo(() => {
    const dias = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (6 - i));
      return { data: d, rotulo: DIAS[d.getDay()], entradas: 0, saidas: 0 };
    });
    for (const m of movimentacoes) {
      const dm = new Date(m.data);
      dm.setHours(0, 0, 0, 0);
      const alvo = dias.find((d) => d.data.getTime() === dm.getTime());
      if (!alvo) continue;
      if (m.tipo === "Entrada") alvo.entradas += 1;
      else alvo.saidas += 1;
    }
    const maximo = Math.max(1, ...dias.flatMap((d) => [d.entradas, d.saidas]));
    return { dias, maximo };
  }, [movimentacoes]);

  const maisMovimentados = useMemo(() => {
    const total = new Map<string, number>();
    for (const m of movimentacoes) {
      total.set(m.produtoId, (total.get(m.produtoId) ?? 0) + 1);
    }
    const lista = produtos
      .map((p) => ({ produto: p, total: total.get(p.id) ?? 0 }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
    const maximo = Math.max(1, ...lista.map((l) => l.total));
    return { lista, maximo };
  }, [movimentacoes, produtos]);

  const recentes = useMemo(
    () =>
      [...movimentacoes]
        .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())
        .slice(0, 6),
    [movimentacoes],
  );

  const totalProdutos = produtos.length || 1;
  const situacao = [
    { rotulo: "Normal", qtd: produtos.length - criticos.length, cor: "bg-ok" },
    { rotulo: "Estoque baixo", qtd: baixo.length, cor: "bg-orange-500" },
    { rotulo: "Estoque mínimo", qtd: minimo.length, cor: "bg-yellow-500" },
    { rotulo: "Sem estoque", qtd: semEstoque.length, cor: "bg-crit" },
  ];

  return (
    <AppShell
      sobretitulo="Visão geral"
      titulo="Dashboard de estoque"
    >
      <section className="glass-panel flex flex-wrap items-center gap-2 rounded-2xl p-3">
        <span className="px-1 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground/80">
          Ações rápidas
        </span>
        {pode("produtos:criar") && (
          <Button asChild size="sm" variant="outline" className="bg-white/70">
            <Link to="/produtos" search={{ novo: true }}>
              <Plus className="size-4" aria-hidden />
              Novo produto
            </Link>
          </Button>
        )}
        {pode("movimentacoes:registrar") && (
          <>
            <Button asChild size="sm" variant="outline" className="bg-white/70">
              <Link to="/movimentacoes" search={{ nova: "Entrada" }}>
                <ArrowDownLeft className="size-4 text-ok" aria-hidden />
                Nova entrada
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline" className="bg-white/70">
              <Link to="/movimentacoes" search={{ nova: "Saída" }}>
                <ArrowUpRight className="size-4 text-crit" aria-hidden />
                Nova saída
              </Link>
            </Button>
          </>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-8">
        <KpiCard rotulo="Produtos" valor={produtos.length} nota="cadastrados no sistema" />
        <KpiCard rotulo="Estoque baixo" valor={baixo.length} nota="abaixo do mínimo" tom="orange" />
        <KpiCard rotulo="Estoque mínimo" valor={minimo.length} nota="no limite mínimo" tom="yellow" />
        <KpiCard rotulo="Sem estoque" valor={semEstoque.length} nota="ação imediata" tom="crit" />
        <KpiCard rotulo="Movimentações" valor={movimentacoes.length} nota="registradas no total" />
        <KpiCard rotulo="Fornecedores" valor={fornecedores.length} nota="ativos" />
        <KpiCard
          rotulo="Entradas"
          valor={trintaDias.entradas.toLocaleString("pt-BR")}
          nota="registros · 30 dias"
          tom="ok"
        />
        <KpiCard
          rotulo="Saídas"
          valor={trintaDias.saidas.toLocaleString("pt-BR")}
          nota="registros · 30 dias"
        />
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="glass-panel rounded-2xl p-4 xl:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold tracking-tight">Alertas de estoque crítico</h2>
            <Link
              to="/produtos"
              search={{}}
              className="shrink-0 rounded-full bg-crit/10 px-2 py-0.5 text-[0.6875rem] font-semibold text-crit hover:underline"
            >
              {criticos.length} itens
            </Link>
          </div>
          {criticos.length === 0 ? (
            <p className="rounded-xl bg-white/60 p-4 text-[0.8125rem] text-muted-foreground">
              Nenhum produto em situação crítica no momento.
            </p>
          ) : (
            <div className="space-y-2">
              {criticos.slice(0, 5).map((p) => {
                const status = statusDoProduto(p);
                const critico = status === "Sem estoque";
                return (
                  <Link
                    key={p.id}
                    to="/produtos"
                    search={{ id: p.id }}
                    className={`flex items-center gap-3 rounded-xl p-2.5 ring-1 transition-colors hover:bg-slate-100/80 dark:hover:bg-slate-700/65 ${
                      critico ? "bg-crit/5 ring-crit/15" : status==="Estoque mínimo" ? "bg-yellow-500/5 ring-yellow-500/15" : "bg-orange-500/5 ring-orange-500/15"
                    }`}
                  >
                    <span
                      className={`size-2 shrink-0 rounded-full ${critico ? "bg-crit" : status==="Estoque mínimo" ? "bg-yellow-500" : "bg-orange-500"}`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.8125rem] font-medium">{p.nome}</p>
                      <p className="text-[0.6875rem] text-muted-foreground">
                        Código {p.codigo} · {p.estoqueAtual} {p.unidade}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-[0.6875rem] font-semibold ${critico ? "text-crit" : status==="Estoque mínimo" ? "text-yellow-800 dark:text-yellow-300" : "text-orange-800 dark:text-orange-300"}`}
                    >
                      {status}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-panel rounded-2xl p-4 xl:col-span-3">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Entradas x Saídas</h2>
              <p className="text-[0.6875rem] text-muted-foreground">Últimos 7 dias · registros</p>
            </div>
            <div className="flex items-center gap-4 text-[0.6875rem] font-medium">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-[2px] bg-brand" />
                Entradas
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-[2px] bg-muted-foreground/30" />
                Saídas
              </span>
            </div>
          </div>
          <div className="flex h-44 items-end gap-2 sm:gap-3">
            {serieSemanal.dias.map((d) => (
              <div key={d.rotulo + d.data.toISOString()} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-32 w-full items-end gap-1">
                  <div
                    className="sp-bar flex-1 rounded-t-[3px] bg-brand"
                    style={{ height: `${Math.max(2, (d.entradas / serieSemanal.maximo) * 100)}%` }}
                    title={`${d.entradas} entradas`}
                  />
                  <div
                    className="sp-bar flex-1 rounded-t-[3px] bg-muted-foreground/30"
                    style={{ height: `${Math.max(2, (d.saidas / serieSemanal.maximo) * 100)}%` }}
                    title={`${d.saidas} saídas`}
                  />
                </div>
                <span className="text-[0.625rem] font-medium text-muted-foreground">{d.rotulo}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="glass-panel rounded-2xl p-4 xl:col-span-3">
          <h2 className="text-sm font-semibold tracking-tight">Produtos mais movimentados</h2>
          <p className="text-[0.6875rem] text-muted-foreground">Volume total de entradas e saídas</p>
          <div className="mt-4 space-y-3">
            {maisMovimentados.lista.map(({ produto, total }) => (
              <div key={produto.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[0.8125rem] font-medium">{produto.nome}</p>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-brand"
                      style={{ width: `${(total / maisMovimentados.maximo) * 100}%` }}
                    />
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[0.8125rem] font-semibold">{total}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-4 xl:col-span-2">
          <h2 className="text-sm font-semibold tracking-tight">Situação geral do estoque</h2>
          <p className="text-[0.6875rem] text-muted-foreground">Distribuição dos produtos por status</p>
          <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-secondary">
            {situacao.map((s) => (
              <div
                key={s.rotulo}
                className={s.cor}
                style={{ width: `${(s.qtd / totalProdutos) * 100}%` }}
              />
            ))}
          </div>
          <div className="mt-4 space-y-2">
            {situacao.map((s) => (
              <div key={s.rotulo} className="flex items-center gap-2 text-[0.8125rem]">
                <span className={`size-2.5 shrink-0 rounded-[3px] ${s.cor}`} />
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{s.rotulo}</span>
                <span className="font-mono font-semibold">{s.qtd}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="glass-panel overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/60 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight">Movimentações recentes</h2>
            <p className="text-[0.6875rem] text-muted-foreground">Últimas operações de entrada e saída</p>
          </div>
          <Link to="/movimentacoes" className="shrink-0 text-[0.8125rem] font-medium text-brand hover:underline">
            Ver todas
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-white/60 text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground/80">
                <th className="px-4 py-2.5 font-semibold sm:px-5">Produto</th>
                <th className="px-4 py-2.5 font-semibold">Código</th>
                <th className="px-4 py-2.5 font-semibold">Tipo</th>
                <th className="px-4 py-2.5 text-right font-semibold">Qtd</th>
                <th className="px-4 py-2.5 font-semibold">Data</th>
                <th className="px-4 py-2.5 font-semibold">Usuário</th>
                <th className="px-4 py-2.5 font-semibold sm:px-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {recentes.map((m) => {
                const produto = produtos.find((p) => p.id === m.produtoId);

                return (
                  <tr
                    key={m.id}
                    tabIndex={0}
                    onClick={() => navigate({ to: "/movimentacoes", search: { id: m.id } })}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); navigate({ to: "/movimentacoes", search: { id: m.id } }); } }}
                    className="cursor-pointer hover:bg-slate-100/80 dark:hover:bg-slate-700/65 focus-visible:bg-secondary"
                  >
                    <td className="px-4 py-3 font-medium sm:px-5">
                      <span className="block max-w-56 truncate">{m.produtoNome||produto?.nome||"Produto removido"}</span>
                      <span className="block text-[0.6875rem] font-normal text-muted-foreground">
                        {m.fornecedorNome||nomeFornecedor(produto?.fornecedorId||"")}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[0.8125rem] text-muted-foreground">
                      {m.produtoCodigo||produto?.codigo||"—"}
                    </td>
                    <td className="px-4 py-3">
                      <TipoBadge tipo={m.tipo} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-[0.8125rem]">
                      {m.tipo === "Entrada" ? "+" : "-"}
                      {m.quantidade}
                    </td>
                    <td className="px-4 py-3 text-[0.8125rem] text-muted-foreground">
                      {formatarData(m.data)}
                    </td>
                    <td className="px-4 py-3 text-[0.8125rem] text-muted-foreground">{m.usuario}</td>
                    <td className="px-4 py-3 sm:px-5">
                      {produto?<StatusBadge status={statusDoProduto(produto)} />:"Inativo/removido"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </AppShell>
  );
}
