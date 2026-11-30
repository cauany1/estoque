import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";

import { api } from "@/services/api";
import { exportarTabelaPDF } from "@/lib/exportar-pdf";
import { AppShell } from "@/components/layout/app-shell";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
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
import { StatusBadge, TipoBadge } from "@/components/ui/status-badge";
import { CATEGORIAS, UNIDADES } from "@/data/mock";
import { formatarData, statusDoProduto } from "@/lib/estoque";
import { useStock } from "@/store/stock-context";
import type { NovoProduto, Produto, StatusEstoque } from "@/types";

const buscaSchema = z.object({
  id: z.string().optional(),
  novo: z.boolean().optional(),
  status: z.enum(["Normal", "Estoque baixo", "Estoque mínimo", "Sem estoque"]).optional(),
});

export const Route = createFileRoute("/produtos")({
  validateSearch: (s) => buscaSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Produtos — StockPro" },
      {
        name: "description",
        content: "Cadastro e consulta de produtos com estoque atual, estoque mínimo e status.",
      },
      { property: "og:title", content: "Produtos — StockPro" },
      {
        property: "og:description",
        content: "Cadastro e consulta de produtos com estoque atual, estoque mínimo e status.",
      },
    ],
  }),
  component: ProdutosPage,
});

const FORM_VAZIO: NovoProduto = {
  codigo: "",
  nome: "",
  categoria: "",
  fornecedorId: "",
  unidade: "un",
  estoqueMinimo: 1,
  estoqueInicial: 0,
};

function ProdutosPage() {
  const {
    produtos,
    fornecedores,
    movimentacoes,
    nomeFornecedor,
    criarProduto,
    atualizarProduto,
    excluirProduto,
    pode,
    sessaoCarregada,
  } = useStock();

  const [categorias, setCategorias] = useState<string[]>([]);
  useEffect(() => { let ativo=true; const buscar=()=>api.listarCategorias().then(lista=>{if(ativo)setCategorias(lista);}).catch(()=>{}); if(sessaoCarregada){void buscar();const timer=setInterval(buscar,5000);window.addEventListener("stockpro-atualizar",buscar);return()=>{ativo=false;clearInterval(timer);window.removeEventListener("stockpro-atualizar",buscar);};} return()=>{ativo=false;}; }, [sessaoCarregada]);
  const [gerenciarCategorias, setGerenciarCategorias] = useState(false);
  const categoriaOcupada=useRef(false);const [salvandoCategoria,setSalvandoCategoria]=useState(false);
  const [nomeCategoria, setNomeCategoria] = useState("");
  const [categoriaEditando, setCategoriaEditando] = useState<string | null>(null);
  const atualizarCategorias = (lista: string[]) => setCategorias(lista);
  const [busca, setBusca] = useState("");
  const [filtroCategoria, setFiltroCategoria] = useState("todas");
  const [filtroStatus, setFiltroStatus] = useState("todos");

  const [formAberto, setFormAberto] = useState(false);
  const [editando, setEditando] = useState<Produto | null>(null);
  const [form, setForm] = useState<NovoProduto>(FORM_VAZIO);
  const [erros, setErros] = useState<Record<string, string>>({});

  const [detalheId, setDetalheId] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState<Produto | null>(null);
  const detalhe = detalheId ? (produtos.find((p) => p.id === detalheId) ?? null) : null;
  const setDetalhe = (p: Produto | null) => setDetalheId(p?.id ?? null);

  const search = Route.useSearch();
  const navigate = useNavigate();

  // Ações vindas de outras telas (Dashboard, Notificações) via parâmetros de URL.
  useEffect(() => {
    if (!sessaoCarregada) return;
    if (!search.id && !search.novo && !search.status) return;
    if (search.status) setFiltroStatus(search.status);
    if (search.id) setDetalheId(search.id);
    if (search.novo && pode("produtos:criar")) {if(!categorias.length)return;abrirNovo();}
    navigate({ to: "/produtos", search: {}, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.id, search.novo, search.status, sessaoCarregada,categorias.length]);

  const categoriasAtivas = useMemo(() => [...new Set(produtos.map(p=>p.categoria).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt-BR")), [produtos]);
  const categoriasCadastro=[...categorias].sort((a,b)=>a.localeCompare(b,"pt-BR"));

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return produtos.filter((p) => {
      const casaBusca =
        !termo ||
        p.nome.toLowerCase().includes(termo) ||
        p.codigo.toLowerCase().includes(termo) ||
        p.categoria.toLowerCase().includes(termo);
      const casaCategoria = filtroCategoria === "todas" || p.categoria === filtroCategoria;
      const casaStatus = filtroStatus === "todos" || statusDoProduto(p) === (filtroStatus as StatusEstoque);
      return casaBusca && casaCategoria && casaStatus;
    });
  }, [busca, filtroCategoria, filtroStatus, produtos]);

  const historicoDetalhe = useMemo(
    () =>
      detalhe
        ? movimentacoes
            .filter((m) => m.produtoId === detalhe.id)
            .sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())
        : [],
    [detalhe, movimentacoes],
  );

  function abrirNovo() {
    setEditando(null);
    setForm({ ...FORM_VAZIO, categoria: categoriasCadastro[0]??"", fornecedorId: fornecedores[0]?.id ?? "" });
    setErros({});
    setFormAberto(true);
  }

  function abrirEdicao(p: Produto) {
    setEditando(p);
    setForm({
      codigo: p.codigo,
      nome: p.nome,
      categoria: p.categoria,
      fornecedorId: p.fornecedorId,
      unidade: p.unidade,
      estoqueMinimo: p.estoqueMinimo,
      estoqueInicial: p.estoqueAtual,
    });
    setErros({});
    setFormAberto(true);
  }

  function validar() {
    const novos: Record<string, string> = {};
    if (!form.nome.trim()) novos["nome"] = "Informe o nome do produto.";
    if (!form.categoria) novos["categoria"] = "Selecione uma categoria.";
    if (!form.unidade) novos["unidade"] = "Selecione a unidade.";
    if (!form.fornecedorId) novos["fornecedorId"] = "Selecione um fornecedor.";
    if (!Number.isFinite(form.estoqueMinimo) || form.estoqueMinimo < 0)
      novos["estoqueMinimo"] = "O estoque mínimo não pode ser negativo.";
    if (form.estoqueInicial < 0) novos["estoqueInicial"] = "O estoque inicial não pode ser negativo.";
    setErros(novos);
    if (Object.keys(novos).length > 0) toast.error("Preencha os campos obrigatórios corretamente.");
    return Object.keys(novos).length === 0;
  }

  const envioEmAndamento = useRef(false);
  const [salvandoFormulario, setSalvandoFormulario] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (envioEmAndamento.current) return;
    if (!validar()) return;

    envioEmAndamento.current = true;
    setSalvandoFormulario(true);
    try {
    const resultado = editando
      ? await atualizarProduto(editando.id, {
          nome: form.nome,
          categoria: form.categoria,
          fornecedorId: form.fornecedorId,
          unidade: form.unidade,
          estoqueMinimo: form.estoqueMinimo,
        })
      : await criarProduto(form);

    if (!resultado.ok) {
      toast.error(resultado.erro);
      return;
    }
    toast.success(editando ? "Produto atualizado com sucesso." : "Produto cadastrado com sucesso.");
    setFormAberto(false);
    } finally { envioEmAndamento.current = false; setSalvandoFormulario(false); }
  }

  return (
    <AppShell
      sobretitulo="Cadastro"
      titulo="Produtos"
      acoes={
        pode("produtos:criar") ? (
          <Button onClick={abrirNovo} className="shrink-0">
            <Plus className="size-4" aria-hidden />
            <span className="hidden sm:inline">Novo produto</span>
          </Button>
        ) : null
      }
    >
      <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => setGerenciarCategorias(true)}>Gerenciar categorias</Button><Button variant="outline" onClick={() => exportarTabelaPDF("Produtos cadastrados", ["Código","Nome","Categoria","Fornecedor","Estoque","Mínimo","Unidade","Status"], filtrados.map(p=>[p.codigo,p.nome,p.categoria,nomeFornecedor(p.fornecedorId),p.estoqueAtual,p.estoqueMinimo,p.unidade,statusDoProduto(p)]))}>Exportar PDF</Button></div>
      <Dialog open={gerenciarCategorias} onOpenChange={setGerenciarCategorias}>
        <DialogContent><DialogHeader><DialogTitle>Gerenciar categorias</DialogTitle><DialogDescription>Adicione, renomeie ou exclua categorias. Categorias vinculadas não podem ser excluídas. Renomear atualiza todos os produtos vinculados.</DialogDescription></DialogHeader>
        <div className="flex gap-2"><Input aria-label="Nome da categoria" placeholder="Nome da categoria" value={nomeCategoria} onChange={e => setNomeCategoria(e.target.value)} /><Button type="button" disabled={salvandoCategoria} onClick={async () => {
          if(categoriaOcupada.current)return;const nome = nomeCategoria.trim(); if (!nome) { toast.error("Informe o nome da categoria."); return; }
          if (categoriasCadastro.some(c => c.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR") && c !== categoriaEditando)) { toast.error("Categoria já cadastrada."); return; }

          categoriaOcupada.current=true;setSalvandoCategoria(true);try { if(categoriaEditando) await api.editarCategoria(categoriaEditando,nome); else await api.criarCategoria(nome);
            atualizarCategorias(await api.listarCategorias()); window.dispatchEvent(new Event("stockpro-atualizar")); setCategoriaEditando(null); setNomeCategoria(""); toast.success("Categoria salva.");
          } catch(e) { toast.error(e instanceof Error ? e.message : "Erro ao salvar categoria."); }finally{categoriaOcupada.current=false;setSalvandoCategoria(false);}
        }}>{categoriaEditando ? "Salvar" : "Adicionar"}</Button></div>
        <div className="max-h-60 space-y-2 overflow-y-auto">{categoriasCadastro.map(c => <div key={c} className="flex items-center justify-between gap-2 rounded-md border p-2"><span>{c}</span><div className="flex gap-2"><Button size="sm" variant="outline" onClick={() => { setCategoriaEditando(c); setNomeCategoria(c); }}>Editar</Button><Button size="sm" variant="outline" onClick={async () => { if (produtos.some(p => p.categoria === c)) { toast.error("Existem produtos vinculados a esta categoria."); return; } try { await api.excluirCategoria(c); atualizarCategorias(await api.listarCategorias()); window.dispatchEvent(new Event("stockpro-atualizar")); toast.success("Categoria excluída."); } catch(e) { toast.error(e instanceof Error ? e.message : "Erro ao excluir categoria."); } }}>Excluir</Button></div></div>)}</div>
        <p className="text-xs text-muted-foreground">Categorias personalizadas são sincronizadas com o Firestore.</p>
      </DialogContent></Dialog>
      <section className="glass-panel rounded-2xl p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto_auto]">
          <div className="relative min-w-0">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome ou código"
              aria-label="Buscar produtos"
              className="bg-white/80 pl-9"
            />
          </div>
          <Select value={filtroCategoria} onValueChange={setFiltroCategoria}>
            <SelectTrigger className="bg-white/80 md:w-48" aria-label="Filtrar por categoria">
              <SelectValue placeholder="Categoria" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as categorias</SelectItem>
              {categoriasAtivas.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={filtroStatus} onValueChange={setFiltroStatus}>
            <SelectTrigger className="bg-white/80 md:w-44" aria-label="Filtrar por status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os status</SelectItem>
              <SelectItem value="Normal">Normal</SelectItem>
              <SelectItem value="Estoque baixo">Estoque baixo</SelectItem>
              <SelectItem value="Estoque mínimo">Estoque mínimo</SelectItem>
              <SelectItem value="Sem estoque">Sem estoque</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </section>

      <section className="glass-panel overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-3xl text-left text-sm">
            <thead>
              <tr className="border-b border-white/60 text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground/80">
                <th className="px-4 py-2.5 font-semibold sm:px-5">Código</th>
                <th className="px-4 py-2.5 font-semibold">Nome</th>
                <th className="px-4 py-2.5 font-semibold">Categoria</th>
                <th className="px-4 py-2.5 font-semibold">Fornecedor</th>
                <th className="px-4 py-2.5 font-semibold">Un.</th>
                <th className="px-4 py-2.5 text-right font-semibold">Estoque</th>
                <th className="px-4 py-2.5 text-right font-semibold">Mínimo</th>
                <th className="px-4 py-2.5 font-semibold">Status</th>
                <th className="px-4 py-2.5 text-right font-semibold sm:px-5">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {filtrados.map((p) => (
                <tr key={p.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-700/65">
                  <td className="px-4 py-3 font-mono text-[0.8125rem] text-muted-foreground sm:px-5">
                    {p.codigo}
                  </td>
                  <td className="px-4 py-3 font-medium">{p.nome}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.categoria}</td>
                  <td className="px-4 py-3 text-muted-foreground">{nomeFornecedor(p.fornecedorId)}</td>
                  <td className="px-4 py-3 text-muted-foreground">{p.unidade}</td>
                  <td className="px-4 py-3 text-right font-mono text-[0.8125rem]">{p.estoqueAtual}</td>
                  <td className="px-4 py-3 text-right font-mono text-[0.8125rem] text-muted-foreground">
                    {p.estoqueMinimo}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={statusDoProduto(p)} />
                  </td>
                  <td className="px-4 py-3 sm:px-5">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        aria-label={`Visualizar ${p.nome}`} title="Visualizar"
                        onClick={() => setDetalhe(p)}
                        className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      >
                        <Eye className="size-4" aria-hidden />
                      </button>
                      {pode("produtos:editar") && (
                        <button
                          type="button"
                          aria-label={`Editar ${p.nome}`} title="Editar"
                          onClick={() => abrirEdicao(p)}
                          className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                        >
                          <Pencil className="size-4" aria-hidden />
                        </button>
                      )}
                      {pode("produtos:excluir") && (
                        <button
                          type="button"
                          aria-label={`Excluir ${p.nome}`} title="Excluir"
                          onClick={() => {if(p.estoqueAtual!==0){toast.error("O produto precisa estar com estoque zerado para ser movido à Lixeira.");return;}setExcluindo(p);}}
                          className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-crit/10 hover:text-crit"
                        >
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtrados.length === 0 && (
          <p className="px-5 py-10 text-center text-[0.8125rem] text-muted-foreground">
            Nenhum produto encontrado com os filtros atuais.
          </p>
        )}
      </section>

      {/* Formulário */}
      <Dialog open={formAberto} onOpenChange={setFormAberto}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar produto" : "Novo produto"}</DialogTitle>
            <DialogDescription>
              Campos marcados são obrigatórios. Não é permitido cadastrar produtos duplicados.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="nome">Nome *</Label>
                <Input
                  id="nome"
                  aria-required="true"
                  aria-invalid={!!erros["nome"]}
                  aria-describedby={erros["nome"] ? "nome-erro" : undefined}
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                />
                {erros["nome"] && <p id="nome-erro" role="alert" className="text-[0.75rem] text-crit">{erros["nome"]}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="codigo">Código</Label>
                <Input id="codigo" value={editando ? form.codigo : "Gerado automaticamente"} readOnly aria-describedby="codigo-ajuda" />
                <p id="codigo-ajuda" className="text-xs text-muted-foreground">{editando ? "O código não pode ser alterado." : "O sistema atribuirá um código numérico de 6 dígitos ao salvar."}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="categoria">Categoria *</Label>
                <Select
                  value={form.categoria}
                  onValueChange={(v) => setForm({ ...form, categoria: v })}
                >
                  <SelectTrigger id="categoria" aria-required="true" aria-label="Categoria">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categoriasCadastro.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fornecedor">Fornecedor *</Label>
                <Select
                  value={form.fornecedorId}
                  onValueChange={(v) => setForm({ ...form, fornecedorId: v })}
                >
                  <SelectTrigger id="fornecedor" aria-required="true" aria-label="Fornecedor" aria-invalid={!!erros["fornecedorId"]} aria-describedby={erros["fornecedorId"] ? "fornecedor-erro" : undefined}>
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    {fornecedores.map((f) => (
                      <SelectItem key={f.id} value={f.id}>
                        {f.nome}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {erros["fornecedorId"] && <p id="fornecedor-erro" role="alert" className="text-[0.75rem] text-crit">{erros["fornecedorId"]}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="unidade">Unidade de medida *</Label>
                <Select value={form.unidade} onValueChange={(v) => setForm({ ...form, unidade: v })}>
                  <SelectTrigger id="unidade" aria-required="true" aria-label="Unidade de medida">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {UNIDADES.map((u) => (
                      <SelectItem key={u} value={u}>
                        {u}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="minimo">Estoque mínimo *</Label>
                <Input
                  id="minimo"
                  aria-required="true"
                  aria-invalid={!!erros["estoqueMinimo"]}
                  aria-describedby={erros["estoqueMinimo"] ? "minimo-erro" : undefined}
                  type="number"
                  min={0}
                  value={form.estoqueMinimo}
                  onChange={(e) => setForm({ ...form, estoqueMinimo: Number(e.target.value) })}
                />
                {erros["estoqueMinimo"] && <p id="minimo-erro" role="alert" className="text-[0.75rem] text-crit">{erros["estoqueMinimo"]}</p>}
              </div>
              {editando && (
                <div className="space-y-1.5">
                  <Label htmlFor="atual">Estoque atual</Label>
                  <Input id="atual" value={`${editando.estoqueAtual} ${editando.unidade}`} readOnly className="bg-secondary" />
                  <p className="text-[0.6875rem] text-muted-foreground">Alterado apenas por entradas e saídas.</p>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setFormAberto(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={salvandoFormulario}>{salvandoFormulario ? "Salvando..." : editando ? "Salvar alterações" : "Cadastrar produto"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Detalhes */}
      <Dialog open={detalhe !== null} onOpenChange={(aberto) => !aberto && setDetalhe(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          {detalhe && (
            <>
              <DialogHeader>
                <DialogTitle>{detalhe.nome}</DialogTitle>
                <DialogDescription>
                  Código {detalhe.codigo} · {detalhe.categoria} · {nomeFornecedor(detalhe.fornecedorId)}
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-secondary p-3">
                  <p className="text-[0.6875rem] text-muted-foreground">Estoque atual</p>
                  <p className="mt-1 font-mono text-xl font-semibold">
                    {detalhe.estoqueAtual} {detalhe.unidade}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary p-3">
                  <p className="text-[0.6875rem] text-muted-foreground">Estoque mínimo</p>
                  <p className="mt-1 font-mono text-xl font-semibold">
                    {detalhe.estoqueMinimo} {detalhe.unidade}
                  </p>
                </div>
                <div className="rounded-xl bg-secondary p-3">
                  <p className="text-[0.6875rem] text-muted-foreground">Diferença</p>
                  <p className="mt-1 font-mono text-xl font-semibold">
                    {detalhe.estoqueAtual - detalhe.estoqueMinimo}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[0.8125rem] text-muted-foreground">Situação atual:</span>
                <StatusBadge status={statusDoProduto(detalhe)} />
                {pode("movimentacoes:registrar") && (
                  <div className="ml-auto flex gap-2">
                    <Button asChild size="sm">
                      <Link to="/movimentacoes" search={{ nova: "Entrada", produto: detalhe.id }}>
                        Nova entrada
                      </Link>
                    </Button>
                    <Button asChild size="sm" variant="outline">
                      <Link to="/movimentacoes" search={{ nova: "Saída", produto: detalhe.id }}>
                        Nova saída
                      </Link>
                    </Button>
                  </div>
                )}
              </div>

              <div>
                <h3 className="mb-2 text-sm font-semibold">Histórico de movimentações</h3>
                {historicoDetalhe.length === 0 ? (
                  <p className="rounded-xl bg-secondary p-4 text-[0.8125rem] text-muted-foreground">
                    Este produto ainda não possui movimentações registradas.
                  </p>
                ) : (
                  <div className="max-h-64 overflow-y-auto rounded-xl border border-border">
                    <table className="w-full text-left text-sm">
                      <thead className="sticky top-0 bg-secondary">
                        <tr className="text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground">
                          <th className="px-3 py-2 font-semibold">Data</th>
                          <th className="px-3 py-2 font-semibold">Tipo</th>
                          <th className="px-3 py-2 text-right font-semibold">Qtd</th>
                          <th className="px-3 py-2 font-semibold">Usuário</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {historicoDetalhe.map((m) => (
                          <tr key={m.id}>
                            <td className="px-3 py-2 text-[0.8125rem] text-muted-foreground">
                              {formatarData(m.data)}
                            </td>
                            <td className="px-3 py-2">
                              <TipoBadge tipo={m.tipo} />
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-[0.8125rem]">
                              {m.tipo === "Entrada" ? "+" : "-"}
                              {m.quantidade}
                            </td>
                            <td className="px-3 py-2 text-[0.8125rem] text-muted-foreground">{m.usuario}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Exclusão */}
      <AlertDialog open={excluindo !== null} onOpenChange={(a) => !a && setExcluindo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mover produto para a Lixeira</AlertDialogTitle>
            <AlertDialogDescription>
              Deseja mover “{excluindo?.nome}” para a Lixeira?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (excluindo) {
                  const resultado = await excluirProduto(excluindo.id);
                  if (resultado.ok) toast.success("Produto movido para a Lixeira.");
                  else toast.error(resultado.erro);
                }
                setExcluindo(null);
              }}
            >
              Mover para a Lixeira
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppShell>
  );
}
