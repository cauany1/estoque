/**
 * Camada de persistência local (localStorage).
 * Ponto único a ser substituído por chamadas de API/banco de dados no futuro.
 */
const PREFIXO = "stockpro:";

export function carregar<T>(chave: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const bruto = window.localStorage.getItem(PREFIXO + chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

export function salvar<T>(chave: string, valor: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
  } catch {
    /* armazenamento indisponível: mantém apenas em memória */
  }
}

export function remover(chave: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PREFIXO + chave);
}
