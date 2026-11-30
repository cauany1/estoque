import type { Notificacao } from "@/types";
import { auth } from "@/lib/firebase";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:3001/api";

async function requisicao<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Faça login para acessar os dados do estoque.");
  const resposta = await fetch(`${API_URL}${caminho}`, {
    signal: AbortSignal.timeout(20000),
    ...opcoes,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...opcoes.headers },
  });
  if (!resposta.ok) {
    const erro = await resposta.json().catch(() => ({}));
    throw new Error(erro.erro || `Erro na API: ${resposta.status}`);
  }
  if (resposta.status === 204) return undefined as T;
  return resposta.json() as Promise<T>;
}

export interface ProdutoAPI {
  id: string; nome: string; categoria?: string; quantidade?: number; estoque?: number;
  preco?: number; codigo?: string; fornecedorId?: string; unidade?: string;
  estoqueAtual?: number; estoqueMinimo?: number; criadoEm?: unknown; atualizadoEm?: unknown;
}
export type ProdutoPayload = Omit<ProdutoAPI, "id" | "criadoEm" | "atualizadoEm">;
export interface FornecedorAPI {
  id: string; nome: string; cnpj: string; telefone: string; email: string; endereco: string;
}
export interface MovimentacaoAPI {
  id: string; produtoId: string; tipo: "Entrada" | "Saída"; quantidade: number;
  data: string; usuario: string; observacao?: string; produtoNome?:string; produtoCodigo?:string; fornecedorNome?:string; unidade?:string; categoria?:string; registradoEm?:string;
}

export interface ItemLixeiraAPI { id:string; tipo:"produtos" | "fornecedores"; nome:string; codigo?:string; cnpj?:string; fornecedorNome?:string; protegido?:boolean; excluidoEm?: { _seconds?:number; seconds?:number }; expiraEm?: { _seconds?:number; seconds?:number }; }

const idCategoria = (nome: string) => (["epi","epis"].includes(nome.trim().toLowerCase())?"EPIs":nome).trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const api = {
  revisao: () => requisicao<{revisao:string;alertasSistema:boolean}>("/notificacoes/revisao"),
  listarNotificacoes: () => requisicao<{alertasSistema:boolean;notificacoes:Notificacao[]}>("/notificacoes"),
  salvarAlertas: (alertasSistema:boolean) => requisicao<{ok:boolean}>("/notificacoes/preferencias",{method:"PUT",body:JSON.stringify({alertasSistema})}),
  marcarLidas: (id?:string) => requisicao<{ok:boolean}>("/notificacoes/lidas",{method:"PUT",body:JSON.stringify({id})}),
  listarCategorias: () => requisicao<string[]>("/categorias"),
  criarCategoria: (nome: string) => requisicao<{nome:string}>("/categorias", {method:"POST",body:JSON.stringify({nome})}),
  editarCategoria: (nomeAntigo: string, nome: string) => requisicao<{nome:string}>(`/categorias/${encodeURIComponent(idCategoria(nomeAntigo))}`, {method:"PUT",body:JSON.stringify({nome})}),
  excluirCategoria: (nome: string) => requisicao<{mensagem:string}>(`/categorias/${encodeURIComponent(idCategoria(nome))}`, {method:"DELETE"}),
  registrarDispositivo: (token: string) => requisicao<{ok:boolean}>("/notificacoes/dispositivo", { method: "POST", body: JSON.stringify({token}) }),
  removerDispositivo: (token: string) => requisicao<{ok:boolean}>("/notificacoes/dispositivo", { method: "DELETE", body: JSON.stringify({token}) }),
  listarLixeira: () => requisicao<ItemLixeiraAPI[]>("/lixeira"),
  restaurarLixeira: (tipo: string, id: string) => requisicao<{mensagem:string}>(`/lixeira/${tipo}/${encodeURIComponent(id)}/restaurar`, { method:"POST" }),
  excluirDefinitivo: (tipo: string, id: string) => requisicao<{mensagem:string}>(`/lixeira/${tipo}/${encodeURIComponent(id)}`, { method:"DELETE" }),
  listarProdutos: () => requisicao<ProdutoAPI[]>("/produtos"),
  buscarProduto: (id: string) => requisicao<ProdutoAPI>(`/produtos/${encodeURIComponent(id)}`),
  criarProduto: (produto: ProdutoPayload) => requisicao<ProdutoAPI>("/produtos", {
    method: "POST", headers: {"Idempotency-Key": crypto.randomUUID()}, body: JSON.stringify(produto),
  }),
  editarProduto: (id: string, produto: Partial<ProdutoPayload>) => requisicao<ProdutoAPI>(`/produtos/${encodeURIComponent(id)}`, {
    method: "PUT", body: JSON.stringify(produto),
  }),
  excluirProduto: (id: string) => requisicao<{ mensagem: string }>(`/produtos/${encodeURIComponent(id)}`, { method: "DELETE" }),

  listarFornecedores: () => requisicao<FornecedorAPI[]>("/fornecedores"),
  criarFornecedor: (dados: Omit<FornecedorAPI, "id">) => requisicao<FornecedorAPI>("/fornecedores", {
    method: "POST", headers: {"Idempotency-Key": crypto.randomUUID()}, body: JSON.stringify(dados),
  }),
  editarFornecedor: (id: string, dados: Partial<Omit<FornecedorAPI, "id">>) => requisicao<FornecedorAPI>(`/fornecedores/${encodeURIComponent(id)}`, {
    method: "PUT", body: JSON.stringify(dados),
  }),
  excluirFornecedor: (id: string) => requisicao<{ mensagem: string }>(`/fornecedores/${encodeURIComponent(id)}`, { method: "DELETE" }),

  listarMovimentacoes: () => requisicao<MovimentacaoAPI[]>("/movimentacoes"),
  registrarMovimentacao: (dados: Omit<MovimentacaoAPI, "id"> & { chaveIdempotencia?: string }) => requisicao<{ produto: ProdutoAPI | null; movimentacao: MovimentacaoAPI }>("/movimentacoes", {
    method: "POST", headers: {"Idempotency-Key": crypto.randomUUID()}, body: JSON.stringify(dados),
  }),
};
