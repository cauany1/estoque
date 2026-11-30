export type PerfilUsuario = "Administrador" | "Gestor de Estoque" | "Operador de Estoque";

export type Permissao =
  | "produtos:criar"
  | "produtos:editar"
  | "produtos:excluir"
  | "fornecedores:gerenciar"
  | "movimentacoes:registrar"
  | "estoque-minimo:definir"
  | "relatorios:ver"
  | "admin:ver";

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  perfil: PerfilUsuario;
  iniciais: string;
}

export type StatusEstoque = "Normal" | "Estoque baixo" | "Estoque mínimo" | "Sem estoque";

export interface Fornecedor {
  id: string;
  nome: string;
  cnpj: string;
  telefone: string;
  email: string;
  endereco: string;
}

export interface Produto {
  id: string;
  codigo: string;
  nome: string;
  categoria: string;
  fornecedorId: string;
  unidade: string;
  estoqueAtual: number;
  estoqueMinimo: number;
}

export type TipoMovimentacao = "Entrada" | "Saída";

export interface Movimentacao {
  produtoNome?:string | undefined; produtoCodigo?:string | undefined; fornecedorNome?:string | undefined; unidade?:string | undefined; categoria?:string | undefined; registradoEm?:string | undefined;
  id: string;
  produtoId: string;
  tipo: TipoMovimentacao;
  quantidade: number;
  data: string; // ISO
  usuario: string;
  observacao?: string | undefined;
}

export type TipoAlerta = "Estoque baixo" | "Produto sem estoque" | "Produto atingiu o estoque mínimo";

export interface Notificacao {
  id: string;
  produtoId?: string;
  produtoNome?: string;
  mensagem?: string;
  autor?: string;
  tipo: TipoAlerta;
  origem?: "diagnostico" | "evento";
  unidade?: string;
  quantidadeAtual?: number;
  estoqueMinimo?: number;
  data: string | null; // ISO, ou desconhecida para registros legados
  lida: boolean;
}

export interface NovoProduto {
  codigo: string;
  nome: string;
  categoria: string;
  fornecedorId: string;
  unidade: string;
  estoqueMinimo: number;
  estoqueInicial: number;
}
