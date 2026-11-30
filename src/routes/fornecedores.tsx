import { createFileRoute } from "@tanstack/react-router";
import { Eye, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";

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
import { apenasDigitos, formatarCnpj, formatarTelefone } from "@/lib/estoque";
import { useStock } from "@/store/stock-context";
import type { Fornecedor } from "@/types";

export const Route = createFileRoute("/fornecedores")({
  head: () => ({
    meta: [
      { title: "Fornecedores — StockPro" },
      {
        name: "description",
        content: "Cadastro de fornecedores com CNPJ, contato e produtos vinculados.",
      },
      { property: "og:title", content: "Fornecedores — StockPro" },
      {
        property: "og:description",
        content: "Cadastro de fornecedores com CNPJ, contato e produtos vinculados.",
      },
    ],
  }),
  component: FornecedoresPage,
});

const VAZIO = { nome: "", cnpj: "", telefone: "", email: "", endereco: "" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function FornecedoresPage() {
  const { fornecedores, produtos, criarFornecedor, atualizarFornecedor, excluirFornecedor, pode } =
    useStock();

  const [aberto, setAberto] = useState(false);
  const [editando, setEditando] = useState<Fornecedor | null>(null);
  const [form, setForm] = useState(VAZIO);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [detalhe, setDetalhe] = useState<Fornecedor | null>(null);
  const [excluindo, setExcluindo] = useState<Fornecedor | null>(null);

  const podeGerenciar = pode("fornecedores:gerenciar");
  const [busca, setBusca] = useState("");
  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    const digitos = apenasDigitos(busca);
    if (!termo) return fornecedores;
    return fornecedores.filter(
      (f) => f.nome.toLowerCase().includes(termo) || (digitos.length > 0 && apenasDigitos(f.cnpj).includes(digitos)),
    );
  }, [busca, fornecedores]);

  function vinculados(idFornecedor: string) {
    return produtos.filter((p) => p.fornecedorId === idFornecedor);
  }

  function abrirNovo() {
    setEditando(null);
    setForm(VAZIO);
    setErros({});
    setAberto(true);
  }

  function abrirEdicao(f: Fornecedor) {
    setEditando(f);
    setForm({ nome: f.nome, cnpj: f.cnpj, telefone: f.telefone, email: f.email, endereco: f.endereco });
    setErros({});
    setAberto(true);
  }

  const envioEmAndamento = useRef(false);
  const [salvandoFormulario, setSalvandoFormulario] = useState(false);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (envioEmAndamento.current) return;
    const novos: Record<string, string> = {};
    if (!form.nome.trim()) novos["nome"] = "Informe o nome do fornecedor.";
    if (apenasDigitos(form.cnpj).length !== 14) novos["cnpj"] = "Informe um CNPJ com 14 dígitos.";
    if (![10,11].includes(apenasDigitos(form.telefone).length)) novos["telefone"] = "Informe telefone com DDD e 10 ou 11 dígitos.";
    if (!EMAIL_RE.test(form.email.trim())) novos["email"] = "Informe um e-mail válido.";
    const digitos = apenasDigitos(form.cnpj);
    if (digitos.length === 14 && fornecedores.some((f) => f.id !== editando?.id && apenasDigitos(f.cnpj) === digitos))
      novos["cnpj"] = "CNPJ já cadastrado.";
    setErros(novos);
    if (Object.keys(novos).length > 0) {
      toast.error(novos["cnpj"] === "CNPJ já cadastrado." ? "CNPJ já cadastrado." : "Preencha os campos obrigatórios.");
      return;
    }

    envioEmAndamento.current = true;
    setSalvandoFormulario(true);
    try {
    const dados = {
      nome: form.nome.trim(),
      cnpj: formatarCnpj(form.cnpj),
      telefone: form.telefone.trim(),
      email: form.email.trim().toLowerCase(),
      endereco: form.endereco.trim(),
    };
    const resultado = editando ? await atualizarFornecedor(editando.id, dados) : await criarFornecedor(dados);
    if (!resultado.ok) {
      toast.error(resultado.erro);
      return;
    }
    toast.success(
      editando ? "Fornecedor atualizado com sucesso." : "Fornecedor cadastrado com sucesso.",
    );
    setAberto(false);
    } finally { envioEmAndamento.current = false; setSalvandoFormulario(false); }
  }

  return (
    <AppShell
      sobretitulo="Cadastro"
      titulo="Fornecedores"
      acoes={
        podeGerenciar ? (
          <Button onClick={abrirNovo} className="shrink-0">
            <Plus className="size-4" aria-hidden />
            <span className="hidden sm:inline">Novo fornecedor</span>
          </Button>
        ) : null
      }
    >
      <div className="flex justify-end"><Button variant="outline" onClick={() => exportarTabelaPDF("Fornecedores cadastrados", ["Nome","CNPJ","Telefone","E-mail","Endereço","Produtos vinculados"], filtrados.map(f=>[f.nome,f.cnpj,f.telefone,f.email,f.endereco,vinculados(f.id).length]))}>Exportar PDF</Button></div>
      <section className="glass-panel rounded-2xl p-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar por nome/razão social ou CNPJ"
            aria-label="Buscar fornecedores"
            className="bg-white/80 pl-9"
          />
        </div>
      </section>

      <section className="glass-panel overflow-hidden rounded-2xl">
        <div className="overflow-x-auto">
          <table className="w-full min-w-3xl text-left text-sm">
            <thead>
              <tr className="border-b border-white/60 text-[0.6875rem] uppercase tracking-[0.08em] text-muted-foreground/80">
                <th className="px-4 py-2.5 font-semibold sm:px-5">Nome</th>
                <th className="px-4 py-2.5 font-semibold">CNPJ</th>
                <th className="px-4 py-2.5 font-semibold">Telefone</th>
                <th className="px-4 py-2.5 font-semibold">E-mail</th>
                <th className="px-4 py-2.5 text-right font-semibold">Produtos vinculados</th>
                <th className="px-4 py-2.5 text-right font-semibold sm:px-5">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {filtrados.map((f) => (
                <tr key={f.id} className="hover:bg-slate-100/80 dark:hover:bg-slate-700/65">
                  <td className="px-4 py-3 font-medium sm:px-5">{f.nome}</td>
                  <td className="px-4 py-3 font-mono text-[0.8125rem] text-muted-foreground">{f.cnpj}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{f.telefone}</td>
                  <td className="px-4 py-3 text-muted-foreground">{f.email}</td>
                  <td className="px-4 py-3 text-right font-mono text-[0.8125rem]">
                    {vinculados(f.id).length}
                  </td>
                  <td className="px-4 py-3 sm:px-5">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        aria-label={`Visualizar ${f.nome}`} title="Visualizar"
                        onClick={() => setDetalhe(f)}
                        className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      >
                        <Eye className="size-4" aria-hidden />
                      </button>
                      {podeGerenciar && (
                        <>
                          <button
                            type="button"
                            aria-label={`Editar ${f.nome}`} title="Editar"
                            onClick={() => abrirEdicao(f)}
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                          >
                            <Pencil className="size-4" aria-hidden />
                          </button>
                          <button
                            type="button"
                            aria-label={`Excluir ${f.nome}`} title="Excluir"
                            onClick={() => setExcluindo(f)}
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-crit/10 hover:text-crit"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </>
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
            {fornecedores.length === 0 ? "Nenhum fornecedor cadastrado." : "Nenhum fornecedor encontrado."}
          </p>
        )}
      </section>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar fornecedor" : "Novo fornecedor"}</DialogTitle>
            <DialogDescription>
              Não é permitido cadastrar dois fornecedores com o mesmo CNPJ.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="fnome">Nome / Razão social *</Label>
              <Input
                id="fnome"
                aria-required="true"
                aria-invalid={!!erros["nome"]}
                aria-describedby={erros["nome"] ? "fnome-erro" : undefined}
                value={form.nome}
                onChange={(e) => setForm({ ...form, nome: e.target.value })}
              />
              {erros["nome"] && <p id="fnome-erro" role="alert" className="text-[0.75rem] text-crit">{erros["nome"]}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fcnpj">CNPJ *</Label>
              <Input
                id="fcnpj"
                aria-required="true"
                aria-invalid={!!erros["cnpj"]}
                aria-describedby={erros["cnpj"] ? "fcnpj-erro" : undefined}
                value={form.cnpj}
                inputMode="numeric"
                placeholder="00.000.000/0000-00"
                onChange={(e) => setForm({ ...form, cnpj: formatarCnpj(e.target.value) })}
              />
              {erros["cnpj"] && <p id="fcnpj-erro" role="alert" className="text-[0.75rem] text-crit">{erros["cnpj"]}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ftel">Telefone *</Label>
                <Input
                  id="ftel"
                  inputMode="tel" maxLength={15}
                aria-required="true"
                aria-invalid={!!erros["telefone"]}
                aria-describedby={erros["telefone"] ? "ftel-erro" : undefined}
                  type="tel"
                  value={form.telefone}
                  placeholder="(11) 0000-0000"
                  onChange={(e) => setForm({ ...form, telefone: formatarTelefone(e.target.value) })}
                />
                {erros["telefone"] && <p id="ftel-erro" role="alert" className="text-[0.75rem] text-crit">{erros["telefone"]}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="femail">E-mail *</Label>
                <Input
                  id="femail"
                aria-required="true"
                aria-invalid={!!erros["email"]}
                aria-describedby={erros["email"] ? "femail-erro" : undefined}
                  type="email"
                  value={form.email}
                  placeholder="contato@empresa.com.br"
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
                {erros["email"] && <p id="femail-erro" role="alert" className="text-[0.75rem] text-crit">{erros["email"]}</p>}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fend">Endereço</Label>
              <Input
                id="fend"
                value={form.endereco}
                placeholder="Rua, número, cidade/UF"
                onChange={(e) => setForm({ ...form, endereco: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAberto(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={salvandoFormulario}>{salvandoFormulario ? "Salvando..." : editando ? "Salvar alterações" : "Cadastrar fornecedor"}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={detalhe !== null} onOpenChange={(a) => !a && setDetalhe(null)}>
        <DialogContent className="sm:max-w-lg">
          {detalhe && (
            <>
              <DialogHeader>
                <DialogTitle>{detalhe.nome}</DialogTitle>
                <DialogDescription>
                  CNPJ {detalhe.cnpj}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 text-[0.8125rem]">
                <dt className="text-muted-foreground">Telefone</dt>
                <dd>{detalhe.telefone || "—"}</dd>
                <dt className="text-muted-foreground">E-mail</dt>
                <dd className="break-all">{detalhe.email || "—"}</dd>
                <dt className="text-muted-foreground">Endereço</dt>
                <dd>{detalhe.endereco || "—"}</dd>
              </dl>
              <h3 className="text-sm font-semibold">Produtos vinculados</h3>
              {vinculados(detalhe.id).length === 0 ? (
                <p className="rounded-xl bg-secondary p-4 text-[0.8125rem] text-muted-foreground">
                  Nenhum produto vinculado a este fornecedor.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {vinculados(detalhe.id).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
                      <span className="min-w-0 truncate text-[0.8125rem] font-medium">{p.nome}</span>
                      <span className="shrink-0 font-mono text-[0.75rem] text-muted-foreground">
                        {p.estoqueAtual} {p.unidade}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={excluindo !== null} onOpenChange={(a) => !a && setExcluindo(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mover fornecedor para a Lixeira</AlertDialogTitle>
            <AlertDialogDescription>
              Deseja mover “{excluindo?.nome}” para a Lixeira?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={async () => {
                if (excluindo) {
                  const resultado = await excluirFornecedor(excluindo.id);
                  if (resultado.ok) toast.success("Fornecedor movido para a Lixeira.");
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
