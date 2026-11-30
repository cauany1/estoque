import type { PerfilUsuario, Permissao, Produto, StatusEstoque } from "@/types";

export function statusDoProduto(p: Pick<Produto, "estoqueAtual" | "estoqueMinimo">): StatusEstoque {
  if (p.estoqueAtual <= 0) return "Sem estoque";
  if (p.estoqueAtual === p.estoqueMinimo) return "Estoque mínimo";
  if (p.estoqueAtual < p.estoqueMinimo) return "Estoque baixo";
  return "Normal";
}

export function corDoStatus(status: StatusEstoque) {
  switch (status) {
    case "Sem estoque":
      return { texto: "text-crit", fundo: "bg-crit/10", ponto: "bg-crit", anel: "ring-crit/15" };
    case "Estoque baixo":
      return { texto: "text-orange-800 dark:text-orange-300", fundo: "bg-orange-500/10", ponto: "bg-orange-500", anel: "ring-orange-500/15" };
    case "Estoque mínimo":
      return { texto: "text-yellow-800 dark:text-yellow-300", fundo: "bg-yellow-500/10", ponto: "bg-yellow-500", anel: "ring-yellow-500/15" };
    default:
      return {
        texto: "text-green-800 dark:text-green-300",
        fundo: "bg-green-500/10",
        ponto: "bg-green-500",
        anel: "ring-green-500/15",
      };
  }
}

export const PERMISSOES_POR_PERFIL: Record<PerfilUsuario, Permissao[]> = {
  Administrador: [
    "produtos:criar",
    "produtos:editar",
    "produtos:excluir",
    "fornecedores:gerenciar",
    "movimentacoes:registrar",
    "estoque-minimo:definir",
    "relatorios:ver",
    "admin:ver",
  ],
  "Gestor de Estoque": [
    "produtos:criar",
    "produtos:editar",
    "fornecedores:gerenciar",
    "movimentacoes:registrar",
    "estoque-minimo:definir",
    "relatorios:ver",
  ],
  "Operador de Estoque": ["movimentacoes:registrar"],
};

export function formatarData(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatarDataCurta(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

export function apenasDigitos(v: string) {
  return v.replace(/\D/g, "");
}

export function formatarCnpj(v: string) {
  const d = apenasDigitos(v).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

export function formatarTelefone(v:string){const d=apenasDigitos(v).slice(0,11);if(d.length<=2)return d;const corpo=d.slice(2),n=d.length===11?5:4;return "("+d.slice(0,2)+") "+corpo.slice(0,n)+(corpo.length>n?"-"+corpo.slice(n):"");}
